"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { BookStatus, SessionSource, TimerStatus } from "@prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { computeElapsedSeconds } from "@/lib/domain/timer";
import { resolvePagesRead } from "@/lib/validations/session";
import { finishTimerSchema } from "@/lib/validations/timer";

export interface SerializedActiveTimer {
  id: string;
  bookId: string;
  status: TimerStatus;
  startedAt: string | null;
  accumulatedSeconds: number;
  serverNowMs: number;
  book: {
    id: string;
    title: string;
    author: string;
    coverUrl: string | null;
    currentPage: number;
    totalPages: number | null;
    status: BookStatus;
  };
}

export type TimerActionResult = {
  error?: string;
  timer?: SerializedActiveTimer | null;
  fieldErrors?: Record<string, string[] | undefined>;
};

function serializeTimer(
  timer: {
    id: string;
    bookId: string;
    status: TimerStatus;
    startedAt: Date | null;
    accumulatedSeconds: number;
    book: {
      id: string;
      title: string;
      author: string;
      coverUrl: string | null;
      currentPage: number;
      totalPages: number | null;
      status: BookStatus;
    };
  },
  serverNowMs: number
): SerializedActiveTimer {
  return {
    id: timer.id,
    bookId: timer.bookId,
    status: timer.status,
    startedAt: timer.startedAt ? timer.startedAt.toISOString() : null,
    accumulatedSeconds: timer.accumulatedSeconds,
    serverNowMs,
    book: timer.book,
  };
}

const BOOK_SELECT = {
  id: true,
  title: true,
  author: true,
  coverUrl: true,
  currentPage: true,
  totalPages: true,
  status: true,
} as const;

export async function startTimerAction(
  bookId: string
): Promise<TimerActionResult> {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Sessão expirada. Faça login novamente." };
  }

  const userId = session.user.id;
  const now = new Date();

  const existingTimer = await prisma.activeTimer.findUnique({
    where: { userId },
    include: { book: { select: BOOK_SELECT } },
  });

  if (existingTimer) {
    return {
      timer: serializeTimer(existingTimer, now.getTime()),
    };
  }

  const book = await prisma.book.findFirst({
    where: { id: bookId, userId },
    select: { id: true, status: true },
  });

  if (!book) {
    return { error: "Livro não encontrado na sua estante." };
  }

  const timer = await prisma.$transaction(async (tx) => {
    if (book.status === BookStatus.WANT_TO_READ) {
      await tx.book.update({
        where: { id: book.id },
        data: { status: BookStatus.READING },
      });
    }

    return tx.activeTimer.create({
      data: {
        userId,
        bookId: book.id,
        status: TimerStatus.RUNNING,
        startedAt: now,
        accumulatedSeconds: 0,
      },
      include: { book: { select: BOOK_SELECT } },
    });
  });

  revalidatePath("/read");
  revalidatePath("/dashboard");

  return { timer: serializeTimer(timer, now.getTime()) };
}

export async function pauseTimerAction(): Promise<TimerActionResult> {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Sessão expirada. Faça login novamente." };
  }

  const userId = session.user.id;
  const now = new Date();

  const existing = await prisma.activeTimer.findUnique({
    where: { userId },
    include: { book: { select: BOOK_SELECT } },
  });

  if (!existing) {
    return { error: "Nenhum cronômetro ativo encontrado.", timer: null };
  }

  if (existing.status === TimerStatus.PAUSED) {
    return { timer: serializeTimer(existing, now.getTime()) };
  }

  const elapsed = computeElapsedSeconds(existing, now.getTime());

  const updated = await prisma.activeTimer.update({
    where: { userId },
    data: {
      status: TimerStatus.PAUSED,
      accumulatedSeconds: elapsed,
      startedAt: null,
    },
    include: { book: { select: BOOK_SELECT } },
  });

  revalidatePath("/read");
  revalidatePath("/dashboard");

  return { timer: serializeTimer(updated, now.getTime()) };
}

export async function resumeTimerAction(): Promise<TimerActionResult> {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Sessão expirada. Faça login novamente." };
  }

  const userId = session.user.id;
  const now = new Date();

  const existing = await prisma.activeTimer.findUnique({
    where: { userId },
    include: { book: { select: BOOK_SELECT } },
  });

  if (!existing) {
    return { error: "Nenhum cronômetro ativo encontrado.", timer: null };
  }

  if (existing.status === TimerStatus.RUNNING) {
    return { timer: serializeTimer(existing, now.getTime()) };
  }

  const updated = await prisma.activeTimer.update({
    where: { userId },
    data: {
      status: TimerStatus.RUNNING,
      startedAt: now,
    },
    include: { book: { select: BOOK_SELECT } },
  });

  revalidatePath("/read");
  revalidatePath("/dashboard");

  return { timer: serializeTimer(updated, now.getTime()) };
}

export async function discardTimerAction(): Promise<TimerActionResult> {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Sessão expirada. Faça login novamente." };
  }

  await prisma.activeTimer.deleteMany({
    where: { userId: session.user.id },
  });

  revalidatePath("/read");
  revalidatePath("/dashboard");

  return { timer: null };
}

export async function finishTimerAction(
  _prevState: TimerActionResult,
  formData: FormData
): Promise<TimerActionResult> {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Sessão expirada. Faça login novamente." };
  }

  const parsed = finishTimerSchema.safeParse({
    durationHours: formData.get("durationHours"),
    durationMinutes: formData.get("durationMinutes"),
    startPage: formData.get("startPage"),
    endPage: formData.get("endPage"),
    pagesRead: formData.get("pagesRead"),
    title: formData.get("title"),
    notes: formData.get("notes"),
    markBookFinished: formData.get("markBookFinished"),
  });

  if (!parsed.success) {
    return {
      error: "Revise os campos antes de salvar a sessão.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const userId = session.user.id;
  const data = parsed.data;
  const durationSeconds = data.durationHours * 3600 + data.durationMinutes * 60;
  const pagesRead = resolvePagesRead(data);
  const now = new Date();
  const startedAt = new Date(now.getTime() - durationSeconds * 1000);

  let createdSessionId: string;
  let bookIdForRevalidate: string;

  try {
    const result = await prisma.$transaction(async (tx) => {
      const activeTimer = await tx.activeTimer.findUnique({
        where: { userId },
        include: {
          book: {
            select: {
              id: true,
              currentPage: true,
              totalPages: true,
              status: true,
            },
          },
        },
      });

      if (!activeTimer) {
        throw new Error("NO_ACTIVE_TIMER");
      }

      const created = await tx.readingSession.create({
        data: {
          userId,
          bookId: activeTimer.bookId,
          title: data.title,
          notes: data.notes,
          startedAt,
          endedAt: now,
          durationSeconds,
          startPage: data.startPage,
          endPage: data.endPage,
          pagesRead,
          source: SessionSource.TIMER,
        },
        select: { id: true },
      });

      const book = activeTimer.book;
      const nextPage =
        data.endPage !== null && data.endPage > book.currentPage
          ? data.endPage
          : data.markBookFinished && book.totalPages
            ? Math.max(book.currentPage, book.totalPages)
            : book.currentPage;

      const nextStatus = data.markBookFinished
        ? BookStatus.FINISHED
        : book.status === BookStatus.WANT_TO_READ
          ? BookStatus.READING
          : book.status;

      if (nextPage !== book.currentPage || nextStatus !== book.status) {
        await tx.book.update({
          where: { id: book.id },
          data: {
            currentPage: nextPage,
            status: nextStatus,
          },
        });
      }

      await tx.activeTimer.delete({
        where: { id: activeTimer.id },
      });

      return { sessionId: created.id, bookId: book.id };
    });

    createdSessionId = result.sessionId;
    bookIdForRevalidate = result.bookId;
  } catch (err) {
    if (err instanceof Error && err.message === "NO_ACTIVE_TIMER") {
      return {
        error: "Nenhum cronômetro ativo foi encontrado para finalizar.",
      };
    }
    throw err;
  }

  revalidatePath("/dashboard");
  revalidatePath("/books");
  revalidatePath(`/books/${bookIdForRevalidate}`);
  revalidatePath("/read");
  redirect(`/sessions/${createdSessionId}/share?justFinished=1`);
}
