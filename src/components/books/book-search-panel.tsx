"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BookStatus } from "@prisma/client";
import { Check, Loader2, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { createBookFromSearchAction } from "@/actions/book.actions";
import {
  BOOK_STATUS_LABELS,
  BOOK_STATUS_VALUES,
} from "@/lib/validations/book";
import type { ExternalBookResult } from "@/server/services/book-search";
import { BookCover } from "@/components/books/book-cover";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function BookSearchPanel({
  onSwitchToManual,
}: {
  onSwitchToManual?: () => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [defaultStatus, setDefaultStatus] = useState<BookStatus>(
    BookStatus.READING
  );
  const [results, setResults] = useState<ExternalBookResult[]>([]);
  const [provider, setProvider] = useState<string | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [addingId, setAddingId] = useState<string | null>(null);
  const [addedIds, setAddedIds] = useState<Record<string, string>>({});
  const [, startTransition] = useTransition();

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setHasSearched(false);
      setErrorMessage(null);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setIsSearching(true);
      setErrorMessage(null);
      try {
        const response = await fetch(
          `/api/books/search?q=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal }
        );
        const data = (await response.json()) as {
          results?: ExternalBookResult[];
          provider?: string;
          error?: string;
        };

        if (!response.ok) {
          setErrorMessage(data.error ?? "Erro ao buscar livros.");
          setResults([]);
        } else {
          setResults(data.results ?? []);
          setProvider(data.provider ?? null);
        }
        setHasSearched(true);
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setErrorMessage(
            "Não foi possível consultar o catálogo agora. Você pode cadastrar manualmente."
          );
        }
      } finally {
        setIsSearching(false);
      }
    }, 400);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  function handleAdd(book: ExternalBookResult) {
    setAddingId(book.externalId);
    startTransition(async () => {
      const result = await createBookFromSearchAction({
        title: book.title,
        author: book.author,
        isbn: book.isbn,
        externalId: book.externalId,
        coverUrl: book.coverUrl,
        totalPages: book.totalPages,
        status: defaultStatus,
      });

      setAddingId(null);

      if (result.error) {
        toast.error(result.error);
        return;
      }

      if (result.bookId) {
        setAddedIds((prev) => ({
          ...prev,
          [book.externalId]: result.bookId!,
        }));
        toast.success(`"${book.title}" adicionado à estante!`, {
          action: {
            label: "Ver livro",
            onClick: () => router.push(`/books/${result.bookId}`),
          },
        });
      }
    });
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-[1fr_180px]">
        <div className="space-y-1.5">
          <Label htmlFor="book-search">Buscar por título, autor ou ISBN</Label>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="book-search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ex.: Duna, Hábitos Atômicos, 9788576573135..."
              className="pl-9"
              autoFocus
            />
            {isSearching && (
              <Loader2 className="absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" />
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="default-status">Adicionar como</Label>
          <Select
            value={defaultStatus}
            onValueChange={(v) => setDefaultStatus(v as BookStatus)}
          >
            <SelectTrigger id="default-status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {BOOK_STATUS_VALUES.map((status) => (
                <SelectItem key={status} value={status}>
                  {BOOK_STATUS_LABELS[status]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {errorMessage && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive">
          {errorMessage}
        </div>
      )}

      {!hasSearched && !isSearching && (
        <Card className="border-dashed">
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            Digite pelo menos 2 caracteres para pesquisar por título, autor ou
            ISBN (Apple Books, BrasilAPI e Open Library).
          </CardContent>
        </Card>
      )}

      {hasSearched && !isSearching && results.length === 0 && !errorMessage && (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <p className="text-sm text-muted-foreground">
              Nenhum livro encontrado para <strong>&ldquo;{query}&rdquo;</strong>.
            </p>
            {onSwitchToManual && (
              <Button variant="outline" size="sm" onClick={onSwitchToManual}>
                Cadastrar manualmente
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {results.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>{results.length} resultados encontrados</span>
            {provider && (
              <span>
                Fonte:{" "}
                {provider === "google"
                  ? "Google Books"
                  : provider === "apple"
                    ? "Apple Books BR"
                    : provider === "brasilapi"
                      ? "BrasilAPI (ISBN)"
                      : "Open Library"}
              </span>
            )}
          </div>

          <div className="grid gap-3">
            {results.map((book) => {
              const isAdding = addingId === book.externalId;
              const addedBookId = addedIds[book.externalId];

              return (
                <Card key={book.externalId}>
                  <CardContent className="flex items-center gap-3.5 p-3.5">
                    <BookCover
                      title={book.title}
                      coverUrl={book.coverUrl}
                      size="sm"
                    />

                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-1 text-sm font-semibold">
                        {book.title}
                      </p>
                      <p className="line-clamp-1 text-xs text-muted-foreground">
                        {book.author}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        {book.totalPages && (
                          <Badge variant="secondary" className="text-[10px]">
                            {book.totalPages} págs
                          </Badge>
                        )}
                        {book.publishedYear && (
                          <Badge variant="outline" className="text-[10px]">
                            {book.publishedYear}
                          </Badge>
                        )}
                      </div>
                    </div>

                    {addedBookId ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => router.push(`/books/${addedBookId}`)}
                      >
                        <Check className="h-4 w-4 text-emerald-600" />
                        Abrir
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        disabled={isAdding}
                        onClick={() => handleAdd(book)}
                      >
                        {isAdding ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Plus className="h-4 w-4" />
                        )}
                        Adicionar
                      </Button>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
