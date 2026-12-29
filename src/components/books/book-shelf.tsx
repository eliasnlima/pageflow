"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { BookStatus } from "@prisma/client";
import { BookPlus, Play, Search } from "lucide-react";
import { BOOK_STATUS_LABELS } from "@/lib/validations/book";
import { BookCover } from "@/components/books/book-cover";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export interface ShelfBookItem {
  id: string;
  title: string;
  author: string;
  coverUrl: string | null;
  totalPages: number | null;
  currentPage: number;
  status: BookStatus;
  sessionsCount: number;
}

type ShelfFilter = "ALL" | BookStatus;

const STATUS_BADGE_VARIANT: Record<
  BookStatus,
  "default" | "secondary" | "outline"
> = {
  READING: "default",
  WANT_TO_READ: "secondary",
  FINISHED: "outline",
  ABANDONED: "secondary",
};

export function BookShelf({ books }: { books: ShelfBookItem[] }) {
  const [filter, setFilter] = useState<ShelfFilter>("READING");
  const [query, setQuery] = useState("");

  const counts = useMemo(() => {
    return {
      ALL: books.length,
      READING: books.filter((b) => b.status === BookStatus.READING).length,
      WANT_TO_READ: books.filter((b) => b.status === BookStatus.WANT_TO_READ)
        .length,
      FINISHED: books.filter((b) => b.status === BookStatus.FINISHED).length,
      ABANDONED: books.filter((b) => b.status === BookStatus.ABANDONED).length,
    };
  }, [books]);

  const effectiveFilter =
    books.length > 0 && counts.READING === 0 && filter === "READING"
      ? "ALL"
      : filter;

  const filteredBooks = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return books.filter((book) => {
      const matchesStatus =
        effectiveFilter === "ALL" || book.status === effectiveFilter;
      const matchesQuery =
        !normalized ||
        book.title.toLowerCase().includes(normalized) ||
        book.author.toLowerCase().includes(normalized);
      return matchesStatus && matchesQuery;
    });
  }, [books, effectiveFilter, query]);

  if (books.length === 0) {
    return (
      <Card className="border-dashed">
        <CardContent className="flex flex-col items-center justify-center py-12 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-accent text-primary">
            <BookPlus className="h-6 w-6" />
          </div>
          <h2 className="text-lg font-semibold">Sua estante está vazia</h2>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            Adicione o livro que você está lendo buscando pelo título ou
            cadastrando manualmente.
          </p>
          <Button asChild className="mt-5">
            <Link href="/books/new">
              <BookPlus className="h-4 w-4" />
              Adicionar primeiro livro
            </Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs
          value={effectiveFilter}
          onValueChange={(v) => setFilter(v as ShelfFilter)}
          className="w-full overflow-x-auto sm:w-auto"
        >
          <TabsList className="w-full justify-start sm:w-auto">
            <TabsTrigger value="READING">
              Lendo ({counts.READING})
            </TabsTrigger>
            <TabsTrigger value="WANT_TO_READ">
              Quero ler ({counts.WANT_TO_READ})
            </TabsTrigger>
            <TabsTrigger value="FINISHED">
              Concluídos ({counts.FINISHED})
            </TabsTrigger>
            <TabsTrigger value="ALL">Todos ({counts.ALL})</TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filtrar estante..."
            className="pl-9"
          />
        </div>
      </div>

      {filteredBooks.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            Nenhum livro encontrado neste filtro.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {filteredBooks.map((book) => {
            const percentage =
              book.totalPages && book.totalPages > 0
                ? Math.min(
                    100,
                    Math.round((book.currentPage / book.totalPages) * 100)
                  )
                : null;

            return (
              <Card
                key={book.id}
                className="transition-colors hover:border-primary/40"
              >
                <CardContent className="flex gap-3.5 p-4">
                  <Link href={`/books/${book.id}`} className="shrink-0">
                    <BookCover
                      title={book.title}
                      coverUrl={book.coverUrl}
                      size="md"
                    />
                  </Link>

                  <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          href={`/books/${book.id}`}
                          className="line-clamp-2 text-sm font-semibold leading-snug hover:text-primary"
                        >
                          {book.title}
                        </Link>
                        <Badge
                          variant={STATUS_BADGE_VARIANT[book.status]}
                          className="shrink-0 text-[10px]"
                        >
                          {BOOK_STATUS_LABELS[book.status]}
                        </Badge>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {book.author}
                      </p>
                    </div>

                    {percentage !== null ? (
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px] text-muted-foreground tabular-nums">
                          <span>
                            Pág. {book.currentPage} de {book.totalPages}
                          </span>
                          <span className="font-medium text-foreground">
                            {percentage}%
                          </span>
                        </div>
                        <Progress value={percentage} className="h-1.5" />
                      </div>
                    ) : (
                      <p className="text-[11px] text-muted-foreground tabular-nums">
                        {book.currentPage > 0
                          ? `Página atual: ${book.currentPage}`
                          : "Total de páginas não informado"}
                      </p>
                    )}

                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[11px] text-muted-foreground">
                        {book.sessionsCount}{" "}
                        {book.sessionsCount === 1 ? "sessão" : "sessões"}
                      </span>

                      <div className="flex items-center gap-1.5">
                        <Button asChild variant="ghost" size="sm" className="h-7 px-2 text-xs">
                          <Link href={`/books/${book.id}`}>Detalhes</Link>
                        </Button>
                        <Button asChild size="sm" className="h-7 px-2.5 text-xs">
                          <Link href={`/read?bookId=${book.id}`}>
                            <Play className="h-3 w-3 fill-current" />
                            Ler
                          </Link>
                        </Button>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
