"use client";

import { useActionState, useMemo, useState } from "react";
import Link from "next/link";
import { BookStatus } from "@prisma/client";
import { BookPlus, CheckCircle2, Gauge, Loader2 } from "lucide-react";
import {
  createManualSessionAction,
  type SessionActionState,
} from "@/actions/session.actions";
import { calculatePace } from "@/lib/domain/metrics";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";

export interface SelectableBook {
  id: string;
  title: string;
  author: string;
  currentPage: number;
  totalPages: number | null;
  status: BookStatus;
}

function getDefaultLocalDateTime() {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 16);
}

const initialState: SessionActionState = {};

export function ManualSessionForm({
  books,
  initialBookId,
}: {
  books: SelectableBook[];
  initialBookId?: string;
}) {
  const defaultBook =
    books.find((b) => b.id === initialBookId) ??
    books.find((b) => b.status === BookStatus.READING) ??
    books[0];

  const [state, formAction, isPending] = useActionState(
    createManualSessionAction,
    initialState
  );

  const [bookId, setBookId] = useState(defaultBook?.id ?? "");
  const [startedAt, setStartedAt] = useState(getDefaultLocalDateTime);
  const [hours, setHours] = useState("0");
  const [minutes, setMinutes] = useState("30");
  const [pageMode, setPageMode] = useState<"range" | "count">("range");
  const [startPage, setStartPage] = useState(
    defaultBook ? String(defaultBook.currentPage) : ""
  );
  const [endPage, setEndPage] = useState("");
  const [pagesReadDirect, setPagesReadDirect] = useState("");
  const [markBookFinished, setMarkBookFinished] = useState(false);

  const selectedBook = useMemo(
    () => books.find((b) => b.id === bookId),
    [books, bookId]
  );

  function handleBookChange(nextBookId: string) {
    setBookId(nextBookId);
    const nextBook = books.find((b) => b.id === nextBookId);
    if (nextBook) {
      setStartPage(String(nextBook.currentPage));
      setEndPage("");
      setMarkBookFinished(false);
    }
  }

  const totalSeconds =
    (Number(hours) || 0) * 3600 + (Number(minutes) || 0) * 60;

  const computedPages = useMemo(() => {
    if (pageMode === "count") {
      const n = Number(pagesReadDirect);
      return pagesReadDirect !== "" && Number.isFinite(n) && n >= 0
        ? Math.trunc(n)
        : null;
    }

    if (startPage !== "" && endPage !== "") {
      const start = Number(startPage);
      const end = Number(endPage);
      if (Number.isFinite(start) && Number.isFinite(end) && end >= start) {
        return Math.trunc(end - start);
      }
    }

    return null;
  }, [pageMode, pagesReadDirect, startPage, endPage]);

  const livePace = calculatePace(computedPages, totalSeconds);

  const reachedBookEnd = Boolean(
    pageMode === "range" &&
      selectedBook?.totalPages &&
      endPage !== "" &&
      Number(endPage) >= selectedBook.totalPages
  );

  if (books.length === 0) {
    return (
      <Card className="border-dashed">
        <CardContent className="flex flex-col items-center py-12 text-center">
          <BookPlus className="mb-3 h-8 w-8 text-primary" />
          <h2 className="text-lg font-semibold">
            Adicione um livro primeiro
          </h2>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            Para registrar uma sessão de leitura, você precisa ter pelo menos um
            livro na sua estante.
          </p>
          <Button asChild className="mt-5">
            <Link href="/books/new">Adicionar livro</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Detalhes da leitura</CardTitle>
        <CardDescription>
          Registre uma leitura feita fora do cronômetro ao vivo.
        </CardDescription>
      </CardHeader>

      <form action={formAction}>
        <CardContent className="space-y-5">
          {state.error && (
            <div
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive"
            >
              {state.error}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="session-book">Livro *</Label>
            <input type="hidden" name="bookId" value={bookId} />
            <Select value={bookId} onValueChange={handleBookChange}>
              <SelectTrigger id="session-book">
                <SelectValue placeholder="Selecione um livro" />
              </SelectTrigger>
              <SelectContent>
                {books.map((book) => (
                  <SelectItem key={book.id} value={book.id}>
                    {book.title} — {book.author}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {selectedBook && (
              <p className="text-xs text-muted-foreground tabular-nums">
                Progresso atual: pág. {selectedBook.currentPage}
                {selectedBook.totalPages
                  ? ` de ${selectedBook.totalPages}`
                  : ""}
              </p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="session-date">Data e hora *</Label>
              <Input
                id="session-date"
                name="startedAt"
                type="datetime-local"
                value={startedAt}
                onChange={(e) => setStartedAt(e.target.value)}
                required
              />
              {state.fieldErrors?.startedAt?.[0] && (
                <p className="text-xs text-destructive">
                  {state.fieldErrors.startedAt[0]}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label>Duração *</Label>
              <div className="grid grid-cols-2 gap-2">
                <div className="relative">
                  <Input
                    name="durationHours"
                    type="number"
                    min={0}
                    max={24}
                    value={hours}
                    onChange={(e) => setHours(e.target.value)}
                    className="pr-8 tabular-nums"
                    aria-label="Horas"
                  />
                  <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-muted-foreground">
                    h
                  </span>
                </div>
                <div className="relative">
                  <Input
                    name="durationMinutes"
                    type="number"
                    min={0}
                    max={59}
                    value={minutes}
                    onChange={(e) => setMinutes(e.target.value)}
                    className="pr-10 tabular-nums"
                    aria-label="Minutos"
                  />
                  <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-muted-foreground">
                    min
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {[
                  { label: "15m", h: "0", m: "15" },
                  { label: "30m", h: "0", m: "30" },
                  { label: "45m", h: "0", m: "45" },
                  { label: "1h", h: "1", m: "0" },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setHours(preset.h);
                      setMinutes(preset.m);
                    }}
                    className="rounded-md border px-2 py-0.5 text-xs text-muted-foreground transition-colors hover:border-primary hover:text-primary"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              {state.fieldErrors?.durationMinutes?.[0] && (
                <p className="text-xs text-destructive">
                  {state.fieldErrors.durationMinutes[0]}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-3 rounded-xl border bg-muted/30 p-4">
            <div className="flex items-center justify-between gap-2">
              <Label className="text-sm">Páginas lidas (opcional)</Label>
              <div className="flex gap-1 text-xs">
                <button
                  type="button"
                  onClick={() => setPageMode("range")}
                  className={`rounded-md px-2 py-1 font-medium transition-colors ${
                    pageMode === "range"
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Início → Fim
                </button>
                <button
                  type="button"
                  onClick={() => setPageMode("count")}
                  className={`rounded-md px-2 py-1 font-medium transition-colors ${
                    pageMode === "count"
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Só quantidade
                </button>
              </div>
            </div>

            {pageMode === "range" ? (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label
                    htmlFor="start-page"
                    className="text-xs text-muted-foreground"
                  >
                    Página inicial
                  </Label>
                  <Input
                    id="start-page"
                    name="startPage"
                    type="number"
                    min={0}
                    max={50000}
                    value={startPage}
                    onChange={(e) => setStartPage(e.target.value)}
                    className="bg-background tabular-nums"
                  />
                </div>
                <div className="space-y-1">
                  <Label
                    htmlFor="end-page"
                    className="text-xs text-muted-foreground"
                  >
                    Página final
                  </Label>
                  <Input
                    id="end-page"
                    name="endPage"
                    type="number"
                    min={0}
                    max={50000}
                    value={endPage}
                    onChange={(e) => setEndPage(e.target.value)}
                    placeholder={
                      selectedBook?.totalPages
                        ? `até ${selectedBook.totalPages}`
                        : "Ex.: 140"
                    }
                    className="bg-background tabular-nums"
                  />
                </div>
                <input type="hidden" name="pagesRead" value="" />
              </div>
            ) : (
              <div className="space-y-1">
                <Label
                  htmlFor="pages-read"
                  className="text-xs text-muted-foreground"
                >
                  Quantidade de páginas lidas
                </Label>
                <Input
                  id="pages-read"
                  name="pagesRead"
                  type="number"
                  min={0}
                  max={50000}
                  value={pagesReadDirect}
                  onChange={(e) => setPagesReadDirect(e.target.value)}
                  placeholder="Ex.: 25"
                  className="bg-background tabular-nums"
                />
                <input type="hidden" name="startPage" value="" />
                <input type="hidden" name="endPage" value="" />
              </div>
            )}

            {state.fieldErrors?.endPage?.[0] && (
              <p className="text-xs text-destructive">
                {state.fieldErrors.endPage[0]}
              </p>
            )}

            {(computedPages !== null || livePace !== null) && (
              <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-muted-foreground tabular-nums">
                {computedPages !== null && (
                  <span>
                    Total:{" "}
                    <strong className="text-foreground">
                      +{computedPages}{" "}
                      {computedPages === 1 ? "página" : "páginas"}
                    </strong>
                  </span>
                )}
                {livePace !== null && (
                  <span className="flex items-center gap-1">
                    <Gauge className="h-3.5 w-3.5 text-primary" />
                    Ritmo estimado:{" "}
                    <strong className="text-foreground">
                      {livePace} pág/h
                    </strong>
                  </span>
                )}
              </div>
            )}

            {reachedBookEnd && (
              <div className="flex items-center justify-between gap-3 rounded-lg border border-primary/30 bg-accent/50 p-3">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
                  <span className="text-xs font-medium">
                    Você atingiu a última página! Marcar livro como concluído?
                  </span>
                </div>
                <input
                  type="hidden"
                  name="markBookFinished"
                  value={markBookFinished ? "true" : "false"}
                />
                <Switch
                  checked={markBookFinished}
                  onCheckedChange={setMarkBookFinished}
                  aria-label="Marcar livro como concluído"
                />
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="session-title">Título da atividade (opcional)</Label>
            <Input
              id="session-title"
              name="title"
              maxLength={120}
              placeholder="Ex.: Leitura da manhã com café"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="session-notes">
              Nota ou citação favorita (opcional · exibível no card)
            </Label>
            <textarea
              id="session-notes"
              name="notes"
              rows={3}
              maxLength={600}
              placeholder="Anote um trecho marcante ou reflexão dessa sessão..."
              className="flex w-full rounded-lg border border-input bg-background px-3 py-2 text-sm shadow-xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
        </CardContent>

        <CardFooter className="justify-end gap-2">
          <Button asChild type="button" variant="outline">
            <Link href="/dashboard">Cancelar</Link>
          </Button>
          <Button type="submit" disabled={isPending}>
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Salvando...
              </>
            ) : (
              "Salvar sessão"
            )}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
