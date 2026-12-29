import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { SessionSource } from "@prisma/client";
import { ArrowLeft, Quote, Share2, Timer } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  calculateBookProgress,
  calculatePace,
  formatDuration,
} from "@/lib/domain/metrics";
import { BookCover } from "@/components/books/book-cover";
import { SessionDetailActions } from "@/components/sessions/session-detail-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

export const metadata: Metadata = {
  title: "Detalhes da leitura",
};

export default async function SessionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const { id } = await params;

  const session = await prisma.readingSession.findFirst({
    where: { id, userId: user.id },
    include: {
      book: {
        select: {
          id: true,
          title: true,
          author: true,
          coverUrl: true,
          currentPage: true,
          totalPages: true,
        },
      },
    },
  });

  if (!session) {
    notFound();
  }

  const pace = calculatePace(session.pagesRead, session.durationSeconds);
  const bookProgress = calculateBookProgress(
    session.book.currentPage,
    session.book.totalPages
  );

  const formattedDate = new Intl.DateTimeFormat("pt-BR", {
    timeZone: user.timezone,
    dateStyle: "full",
    timeStyle: "short",
  }).format(session.startedAt);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="icon" aria-label="Voltar">
            <Link href="/dashboard">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <span className="text-sm text-muted-foreground">Atividades</span>
        </div>

        <SessionDetailActions
          session={{
            id: session.id,
            title: session.title,
            notes: session.notes,
            durationSeconds: session.durationSeconds,
            startPage: session.startPage,
            endPage: session.endPage,
            pagesRead: session.pagesRead,
          }}
        />
      </div>

      <Card>
        <CardHeader className="space-y-2 pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary" className="gap-1">
              {session.source === SessionSource.TIMER && (
                <Timer className="h-3 w-3 text-primary" />
              )}
              {session.source === SessionSource.TIMER
                ? "Gravado com cronômetro"
                : "Registro manual"}
            </Badge>
            <span className="text-xs capitalize text-muted-foreground">
              {formattedDate}
            </span>
          </div>

          <h1 className="text-2xl font-bold tracking-tight">
            {session.title || `Leitura de ${session.book.title}`}
          </h1>
        </CardHeader>

        <CardContent className="space-y-6">
          {/* CTA principal de compartilhamento */}
          <Button asChild size="lg" className="w-full gap-2">
            <Link href={`/sessions/${session.id}/share`}>
              <Share2 className="h-4 w-4" />
              Gerar Card / Sticker para Instagram
            </Link>
          </Button>

          {/* Métricas principais */}
          <div className="grid grid-cols-3 divide-x rounded-xl border bg-muted/20 py-4 text-center">
            <div className="px-2">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">
                Tempo
              </p>
              <p className="mt-1 text-2xl font-bold tabular-nums">
                {formatDuration(session.durationSeconds)}
              </p>
            </div>

            <div className="px-2">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">
                Páginas
              </p>
              <p className="mt-1 text-2xl font-bold tabular-nums">
                {session.pagesRead !== null ? session.pagesRead : "—"}
              </p>
              {session.startPage !== null && session.endPage !== null && (
                <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                  {session.startPage} → {session.endPage}
                </p>
              )}
            </div>

            <div className="px-2">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">
                Ritmo
              </p>
              <p className="mt-1 text-2xl font-bold tabular-nums">
                {pace !== null ? `${pace}` : "—"}
              </p>
              {pace !== null && (
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  pág/hora
                </p>
              )}
            </div>
          </div>

          {session.notes && (
            <blockquote className="flex gap-3 rounded-xl border-l-4 border-primary bg-accent/35 p-4 text-sm italic text-foreground">
              <Quote className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
              <p className="whitespace-pre-line">{session.notes}</p>
            </blockquote>
          )}

          {/* Card do livro vinculado */}
          <Link
            href={`/books/${session.book.id}`}
            className="flex items-center gap-4 rounded-xl border p-4 transition-colors hover:border-primary/40"
          >
            <BookCover
              title={session.book.title}
              coverUrl={session.book.coverUrl}
              size="md"
            />
            <div className="min-w-0 flex-1 space-y-2">
              <div>
                <p className="line-clamp-1 font-semibold">
                  {session.book.title}
                </p>
                <p className="line-clamp-1 text-xs text-muted-foreground">
                  {session.book.author}
                </p>
              </div>
              {bookProgress !== null && (
                <div className="space-y-1">
                  <div className="flex justify-between text-xs text-muted-foreground tabular-nums">
                    <span>
                      Pág. {session.book.currentPage} de{" "}
                      {session.book.totalPages}
                    </span>
                    <span className="font-medium text-foreground">
                      {bookProgress}%
                    </span>
                  </div>
                  <Progress value={bookProgress} className="h-1.5" />
                </div>
              )}
            </div>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
