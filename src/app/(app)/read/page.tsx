import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { SerializedActiveTimer } from "@/actions/timer.actions";
import { LiveTimer } from "@/components/timer/live-timer";

export const metadata: Metadata = {
  title: "Cronômetro de leitura",
};

export default async function ReadPage({
  searchParams,
}: {
  searchParams: Promise<{ bookId?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const params = await searchParams;

  const [activeTimer, books] = await Promise.all([
    prisma.activeTimer.findUnique({
      where: { userId: user.id },
      include: {
        book: {
          select: {
            id: true,
            title: true,
            author: true,
            coverUrl: true,
            currentPage: true,
            totalPages: true,
            status: true,
          },
        },
      },
    }),
    prisma.book.findMany({
      where: { userId: user.id },
      orderBy: [{ updatedAt: "desc" }],
      select: {
        id: true,
        title: true,
        author: true,
        coverUrl: true,
        currentPage: true,
        totalPages: true,
        status: true,
      },
    }),
  ]);

  const serializedTimer: SerializedActiveTimer | null = activeTimer
    ? {
        id: activeTimer.id,
        bookId: activeTimer.bookId,
        status: activeTimer.status,
        startedAt: activeTimer.startedAt
          ? activeTimer.startedAt.toISOString()
          : null,
        accumulatedSeconds: activeTimer.accumulatedSeconds,
        serverNowMs: Date.now(),
        book: activeTimer.book,
      }
    : null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Cronômetro de Leitura
        </h1>
        <p className="text-sm text-muted-foreground">
          Registre sua sessão ao vivo e acompanhe seu ritmo de leitura.
        </p>
      </div>

      <LiveTimer
        initialTimer={serializedTimer}
        books={books}
        initialBookId={params.bookId}
      />
    </div>
  );
}
