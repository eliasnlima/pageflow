"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { BookStatus, SessionSource } from "@prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  createManualSessionSchema,
  resolvePagesRead,
  updateSessionSchema,
} from "@/lib/validations/session";

export type SessionActionState = {
  error?: string;
  success?: string;
  fieldErrors?: Record<string, string[] | undefined>;
};

export async function createManualSessionAction(
  _prevState: SessionActionState,
  formData: FormData
): Promise<SessionActionState> {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Sessão expirada. Faça login novamente." };
  }

  const parsed = createManualSessionSchema.safeParse({
    bookId: formData.get("bookId"),
    startedAt: formData.get("startedAt"),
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
      error: "Corrija os campos destacados antes de salvar.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const data = parsed.data;
  const userId = session.user.id;

  const book = await prisma.book.findFirst({
    where: { id: data.bookId, userId },
    select: {
      id: true,
      currentPage: true,
      totalPages: true,
      status: true,
    },
  });

  if (!book) {
    return { error: "Livro não encontrado na sua estante." };
  }

  const durationSeconds = data.durationHours * 3600 + data.durationMinutes * 60;
  const startedAt = new Date(data.startedAt);
  const endedAt = new Date(startedAt.getTime() + durationSeconds * 1000);
  const pagesRead = resolvePagesRead(data);

  const created = await prisma.$transaction(async (tx) => {
    const newSession = await tx.readingSession.create({
      data: {
        userId,
        bookId: book.id,
        title: data.title,
        notes: data.notes,
        startedAt,
        endedAt,
        durationSeconds,
        startPage: data.startPage,
        endPage: data.endPage,
        pagesRead,
        source: SessionSource.MANUAL,
      },
      select: { id: true },
    });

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

    return newSession;
  });

  revalidatePath("/dashboard");
  revalidatePath("/books");
  revalidatePath(`/books/${book.id}`);
  redirect(`/sessions/${created.id}`);
}

export async function updateSessionAction(
  _prevState: SessionActionState,
  formData: FormData
): Promise<SessionActionState> {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Sessão expirada. Faça login novamente." };
  }

  const parsed = updateSessionSchema.safeParse({
    sessionId: formData.get("sessionId"),
    durationHours: formData.get("durationHours"),
    durationMinutes: formData.get("durationMinutes"),
    startPage: formData.get("startPage"),
    endPage: formData.get("endPage"),
    pagesRead: formData.get("pagesRead"),
    title: formData.get("title"),
    notes: formData.get("notes"),
  });

  if (!parsed.success) {
    return {
      error: "Verifique os campos destacados.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const data = parsed.data;
  const existing = await prisma.readingSession.findFirst({
    where: { id: data.sessionId, userId: session.user.id },
    select: { id: true, bookId: true, startedAt: true },
  });

  if (!existing) {
    return { error: "Sessão de leitura não encontrada." };
  }

  const durationSeconds = data.durationHours * 3600 + data.durationMinutes * 60;
  const endedAt = new Date(
    existing.startedAt.getTime() + durationSeconds * 1000
  );
  const pagesRead = resolvePagesRead(data);

  await prisma.readingSession.update({
    where: { id: existing.id },
    data: {
      title: data.title,
      notes: data.notes,
      durationSeconds,
      endedAt,
      startPage: data.startPage,
      endPage: data.endPage,
      pagesRead,
    },
  });

  revalidatePath("/dashboard");
  revalidatePath(`/sessions/${existing.id}`);
  revalidatePath(`/books/${existing.bookId}`);

  return { success: "Sessão atualizada com sucesso!" };
}

export async function deleteSessionAction(
  sessionId: string
): Promise<SessionActionState> {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Sessão expirada. Faça login novamente." };
  }

  const existing = await prisma.readingSession.findFirst({
    where: { id: sessionId, userId: session.user.id },
    select: { id: true, bookId: true },
  });

  if (!existing) {
    return { error: "Sessão não encontrada." };
  }

  await prisma.readingSession.delete({
    where: { id: existing.id },
  });

  revalidatePath("/dashboard");
  revalidatePath(`/books/${existing.bookId}`);
  redirect("/dashboard");
}
