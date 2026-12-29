import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Clock, Play, Plus } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { BOOK_STATUS_LABELS } from "@/lib/validations/book";
import { BookCover } from "@/components/books/book-cover";
import { BookDetailActions } from "@/components/books/book-detail-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

export const metadata: Metadata = {
  title: "Detalhes do livro",
};

function formatSimpleDuration(totalSeconds: number) {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  if (hours > 0) {
    return `${hours}h ${minutes}min`;
  }
  return `${Math.max(1, minutes)} min`;
}

export default async function BookDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const { id } = await params;

  const book = await prisma.book.findFirst({
    where: { id, userId: user.id },
    include: {
      sessions: {
        orderBy: { startedAt: "desc" },
        take: 25,
      },
    },
  });

  if (!book) {
    notFound();
  }

  const percentage =
    book.totalPages && book.totalPages > 0
      ? Math.min(100, Math.round((book.currentPage / book.totalPages) * 100))
      : null;

  const totalSecondsRead = book.sessions.reduce(
    (sum, s) => sum + s.durationSeconds,
    0
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="icon" aria-label="Voltar">
          <Link href="/books">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <span className="text-sm text-muted-foreground">Estante</span>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-5 p-5 sm:flex-row">
          <BookCover
            title={book.title}
            coverUrl={book.coverUrl}
            size="lg"
            className="mx-auto sm:mx-0"
          />

          <div className="flex flex-1 flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge>{BOOK_STATUS_LABELS[book.status]}</Badge>
                {book.isbn && (
                  <span className="text-xs text-muted-foreground">
                    ISBN {book.isbn}
                  </span>
                )}
              </div>

              <h1 className="text-2xl font-bold tracking-tight">{book.title}</h1>
              <p className="text-sm text-muted-foreground">{book.author}</p>
            </div>

            {percentage !== null ? (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs tabular-nums">
                  <span className="text-muted-foreground">
                    Página {book.currentPage} de {book.totalPages}
                  </span>
                  <span className="font-semibold">{percentage}%</span>
                </div>
                <Progress value={percentage} />
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                Página atual: {book.currentPage} · Total de páginas não
                informado
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button asChild>
                <Link href={`/read?bookId=${book.id}`}>
                  <Play className="h-4 w-4 fill-current" />
                  Iniciar leitura
                </Link>
              </Button>
              <Button asChild variant="outline">
                <Link href={`/sessions/new?bookId=${book.id}`}>
                  <Plus className="h-4 w-4" />
                  Registrar manual
                </Link>
              </Button>
            </div>

            <BookDetailActions
              book={{
                id: book.id,
                title: book.title,
                author: book.author,
                isbn: book.isbn,
                coverUrl: book.coverUrl,
                totalPages: book.totalPages,
                currentPage: book.currentPage,
                status: book.status,
              }}
            />
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-3">
        <Card>
          <CardHeader className="p-4 pb-1">
            <CardDescription className="text-xs">
              Sessões registradas
            </CardDescription>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <p className="text-xl font-bold tabular-nums">
              {book.sessions.length}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="p-4 pb-1">
            <CardDescription className="text-xs">
              Tempo total neste livro
            </CardDescription>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <p className="text-xl font-bold tabular-nums">
              {totalSecondsRead > 0 ? formatSimpleDuration(totalSecondsRead) : "0 min"}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Histórico neste livro</CardTitle>
          <CardDescription>
            Suas sessões mais recentes para {book.title}.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {book.sessions.length === 0 ? (
            <p className="py-4 text-sm text-muted-foreground">
              Nenhuma sessão registrada para este livro ainda.
            </p>
          ) : (
            <div className="divide-y">
              {book.sessions.map((session) => (
                <Link
                  key={session.id}
                  href={`/sessions/${session.id}`}
                  className="flex items-center justify-between gap-3 py-3 transition-colors hover:text-primary"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">
                      {session.title || "Sessão de leitura"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {new Intl.DateTimeFormat("pt-BR", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      }).format(session.startedAt)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3 text-xs font-medium tabular-nums">
                    <span className="flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5 text-primary" />
                      {formatSimpleDuration(session.durationSeconds)}
                    </span>
                    {session.pagesRead !== null && (
                      <Badge variant="secondary">
                        +{session.pagesRead} págs
                      </Badge>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
