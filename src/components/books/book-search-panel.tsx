"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BookStatus } from "@prisma/client";
import { Check, ChevronDown, Loader2, Pencil, Plus, Search } from "lucide-react";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface SearchApiPayload {
  results?: ExternalBookResult[];
  provider?: string;
  page?: number;
  hasMore?: boolean;
  error?: string;
}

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
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [addingId, setAddingId] = useState<string | null>(null);
  const [addedIds, setAddedIds] = useState<Record<string, string>>({});
  const [confirmBook, setConfirmBook] = useState<ExternalBookResult | null>(
    null
  );
  const [confirmPages, setConfirmPages] = useState("");
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const loadMoreControllerRef = useRef<AbortController | null>(null);
  const [, startTransition] = useTransition();

  useEffect(() => {
    loadMoreControllerRef.current?.abort();
    loadMoreControllerRef.current = null;
    setIsLoadingMore(false);

    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setPage(1);
      setHasMore(false);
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
          `/api/books/search?q=${encodeURIComponent(trimmed)}&page=1`,
          { signal: controller.signal }
        );
        const data = (await response.json()) as SearchApiPayload;

        if (!response.ok) {
          setErrorMessage(data.error ?? "Erro ao buscar livros.");
          setResults([]);
          setPage(1);
          setHasMore(false);
        } else {
          setResults(data.results ?? []);
          setProvider(data.provider ?? null);
          setPage(data.page ?? 1);
          setHasMore(Boolean(data.hasMore));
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

  async function handleLoadMore() {
    const trimmed = query.trim();
    if (trimmed.length < 2 || isLoadingMore || !hasMore) return;

    loadMoreControllerRef.current?.abort();
    const controller = new AbortController();
    loadMoreControllerRef.current = controller;

    const nextPage = page + 1;
    setIsLoadingMore(true);

    try {
      const response = await fetch(
        `/api/books/search?q=${encodeURIComponent(trimmed)}&page=${nextPage}`,
        { signal: controller.signal }
      );
      const data = (await response.json()) as SearchApiPayload;

      if (!response.ok) {
        toast.error(data.error ?? "Não foi possível carregar mais livros.");
        return;
      }

      const incoming = data.results ?? [];
      setResults((prev) => {
        const existingIds = new Set(prev.map((item) => item.externalId));
        const uniqueIncoming = incoming.filter(
          (item) => !existingIds.has(item.externalId)
        );
        return [...prev, ...uniqueIncoming];
      });
      setPage(data.page ?? nextPage);
      setHasMore(Boolean(data.hasMore) && incoming.length > 0);
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        toast.error("Não foi possível carregar mais livros agora.");
      }
    } finally {
      setIsLoadingMore(false);
    }
  }

  function saveBook(book: ExternalBookResult, overrideTotalPages?: number | null) {
    setAddingId(book.externalId);
    const totalPagesToSave =
      overrideTotalPages !== undefined ? overrideTotalPages : book.totalPages;

    startTransition(async () => {
      const result = await createBookFromSearchAction({
        title: book.title,
        author: book.author,
        isbn: book.isbn,
        externalId: book.externalId,
        coverUrl: book.coverUrl,
        totalPages: totalPagesToSave,
        status: defaultStatus,
      });

      setAddingId(null);

      if (result.error) {
        toast.error(result.error);
        return;
      }

      if (result.bookId) {
        const finalPages = result.totalPages ?? totalPagesToSave;
        setAddedIds((prev) => ({
          ...prev,
          [book.externalId]: result.bookId!,
        }));
        if (finalPages !== null && finalPages !== book.totalPages) {
          setResults((prev) =>
            prev.map((item) =>
              item.externalId === book.externalId
                ? { ...item, totalPages: finalPages }
                : item
            )
          );
        }
        const pagesLabel = finalPages ? ` (${finalPages} págs)` : "";
        toast.success(`"${book.title}"${pagesLabel} adicionado à estante!`, {
          action: {
            label: "Ver livro",
            onClick: () => router.push(`/books/${result.bookId}`),
          },
        });
      }
    });
  }

  function openPagesModal(book: ExternalBookResult) {
    setConfirmBook(book);
    setConfirmPages(book.totalPages ? String(book.totalPages) : "");
    setConfirmError(null);
  }

  function handleAddClick(book: ExternalBookResult) {
    if (book.totalPages === null) {
      openPagesModal(book);
      return;
    }
    saveBook(book);
  }

  function handleConfirmModalSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!confirmBook) return;

    const trimmed = confirmPages.trim();
    if (trimmed === "") {
      const book = confirmBook;
      setConfirmBook(null);
      saveBook(book, null);
      return;
    }

    const parsed = Number(trimmed);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 50000) {
      setConfirmError("Informe um número inteiro entre 1 e 50.000 páginas.");
      return;
    }

    const book = confirmBook;
    setConfirmBook(null);
    saveBook(book, parsed);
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
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>
              {results.length}{" "}
              {results.length === 1
                ? "resultado carregado"
                : "resultados carregados"}
            </span>
            {provider && (
              <span>
                Fonte:{" "}
                {provider === "google"
                  ? "Google Books"
                  : provider === "apple"
                    ? "Apple Books + Open Library"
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
                        {book.totalPages ? (
                          <Badge
                            variant="secondary"
                            className="text-[10px] tabular-nums"
                          >
                            {book.totalPages} págs
                          </Badge>
                        ) : (
                          <Badge
                            variant="outline"
                            className="text-[10px] text-muted-foreground"
                          >
                            Páginas não informadas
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
                      <div className="flex shrink-0 items-center gap-1.5">
                        {book.totalPages !== null && (
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8 text-muted-foreground hover:text-foreground"
                            disabled={isAdding}
                            onClick={() => openPagesModal(book)}
                            aria-label={`Ajustar número de páginas de ${book.title}`}
                            title="Ajustar páginas da sua edição"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                        )}
                        <Button
                          size="sm"
                          disabled={isAdding}
                          onClick={() => handleAddClick(book)}
                        >
                          {isAdding ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Plus className="h-4 w-4" />
                          )}
                          Adicionar
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {hasMore ? (
            <div className="pt-1">
              <Button
                type="button"
                variant="outline"
                className="w-full"
                disabled={isLoadingMore}
                onClick={handleLoadMore}
              >
                {isLoadingMore ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Carregando mais livros...
                  </>
                ) : (
                  <>
                    <ChevronDown className="h-4 w-4" />
                    Ver mais livros
                  </>
                )}
              </Button>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2 pt-2 text-center text-xs text-muted-foreground">
              <span>Todos os resultados disponíveis foram exibidos.</span>
              {onSwitchToManual && (
                <button
                  type="button"
                  onClick={onSwitchToManual}
                  className="font-medium text-primary underline-offset-4 hover:underline"
                >
                  Não encontrou sua edição? Cadastrar manualmente
                </button>
              )}
            </div>
          )}
        </div>
      )}

      <Dialog
        open={confirmBook !== null}
        onOpenChange={(open) => {
          if (!open) {
            setConfirmBook(null);
            setConfirmError(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          {confirmBook && (
            <form onSubmit={handleConfirmModalSubmit} className="space-y-4">
              <DialogHeader>
                <DialogTitle>
                  {confirmBook.totalPages
                    ? "Ajustar páginas da edição"
                    : "Informar número de páginas"}
                </DialogTitle>
                <DialogDescription>
                  {confirmBook.totalPages
                    ? "Se o seu exemplar tiver um total diferente, ajuste abaixo antes de salvar na estante."
                    : "Não encontramos o total de páginas dessa edição automaticamente. Informe quantas páginas tem o seu livro para acompanhar seu progresso corretamente."}
                </DialogDescription>
              </DialogHeader>

              <div className="flex items-center gap-3 rounded-lg border bg-muted/40 p-3">
                <BookCover
                  title={confirmBook.title}
                  coverUrl={confirmBook.coverUrl}
                  size="sm"
                />
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-sm font-semibold">
                    {confirmBook.title}
                  </p>
                  <p className="line-clamp-1 text-xs text-muted-foreground">
                    {confirmBook.author}
                  </p>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="confirm-total-pages">
                  Total de páginas da sua edição
                </Label>
                <Input
                  id="confirm-total-pages"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={50000}
                  value={confirmPages}
                  onChange={(e) => {
                    setConfirmPages(e.target.value);
                    setConfirmError(null);
                  }}
                  placeholder="Ex.: 320"
                  autoFocus
                />
                {confirmError && (
                  <p className="text-xs text-destructive">{confirmError}</p>
                )}
              </div>

              <DialogFooter className="gap-2 sm:gap-0">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setConfirmBook(null)}
                >
                  Cancelar
                </Button>
                <Button type="submit">
                  <Plus className="h-4 w-4" />
                  {confirmPages.trim() ? "Salvar na estante" : "Salvar sem páginas"}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
