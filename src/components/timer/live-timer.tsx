"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { BookStatus, TimerStatus } from "@prisma/client";
import {
  BookPlus,
  Check,
  Loader2,
  Pause,
  Play,
  Plus,
  Square,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  discardTimerAction,
  pauseTimerAction,
  resumeTimerAction,
  startTimerAction,
  type SerializedActiveTimer,
} from "@/actions/timer.actions";
import {
  computeElapsedSeconds,
  formatStopwatch,
} from "@/lib/domain/timer";
import { BookCover } from "@/components/books/book-cover";
import { FinishSessionModal } from "@/components/timer/finish-session-modal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export interface TimerBookOption {
  id: string;
  title: string;
  author: string;
  coverUrl: string | null;
  currentPage: number;
  totalPages: number | null;
  status: BookStatus;
}

interface LiveTimerProps {
  initialTimer: SerializedActiveTimer | null;
  books: TimerBookOption[];
  initialBookId?: string;
}

export function LiveTimer({
  initialTimer,
  books,
  initialBookId,
}: LiveTimerProps) {
  const defaultBook = useMemo(() => {
    return (
      books.find((b) => b.id === initialBookId) ??
      books.find((b) => b.status === BookStatus.READING) ??
      books[0]
    );
  }, [books, initialBookId]);

  const [timer, setTimer] = useState<SerializedActiveTimer | null>(initialTimer);
  const [selectedBookId, setSelectedBookId] = useState(defaultBook?.id ?? "");
  const [finishOpen, setFinishOpen] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  // Offset para compensar eventual diferença de relógio entre servidor e navegador
  const clockOffsetRef = useRef(
    initialTimer ? initialTimer.serverNowMs - Date.now() : 0
  );

  const getSyncedNow = useCallback(
    () => Date.now() + clockOffsetRef.current,
    []
  );

  const [elapsedSeconds, setElapsedSeconds] = useState(() =>
    initialTimer ? computeElapsedSeconds(initialTimer, initialTimer.serverNowMs) : 0
  );

  const syncTimerState = useCallback((nextTimer: SerializedActiveTimer | null) => {
    setTimer(nextTimer);
    if (nextTimer) {
      clockOffsetRef.current = nextTimer.serverNowMs - Date.now();
      setElapsedSeconds(computeElapsedSeconds(nextTimer, nextTimer.serverNowMs));
    } else {
      setElapsedSeconds(0);
    }
  }, []);

  // Recalcula a partir de timestamps reais (resiste a bloqueio de tela e aba em background)
  useEffect(() => {
    if (!timer) {
      setElapsedSeconds(0);
      return;
    }

    const updateTick = () => {
      setElapsedSeconds(computeElapsedSeconds(timer, getSyncedNow()));
    };

    updateTick();

    if (timer.status !== TimerStatus.RUNNING) {
      return;
    }

    const interval = window.setInterval(updateTick, 250);
    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") {
        updateTick();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityOrFocus);
    window.addEventListener("focus", handleVisibilityOrFocus);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
      window.removeEventListener("focus", handleVisibilityOrFocus);
    };
  }, [timer, getSyncedNow]);

  // Exibe tempo rodando no título da aba
  useEffect(() => {
    if (!timer) return;
    const prevTitle = document.title;
    const prefix = timer.status === TimerStatus.PAUSED ? "⏸" : "●";
    document.title = `${prefix} ${formatStopwatch(elapsedSeconds)} · ${timer.book.title}`;
    return () => {
      document.title = prevTitle;
    };
  }, [timer, elapsedSeconds]);

  function handleStart() {
    if (!selectedBookId) {
      toast.error("Selecione um livro para começar.");
      return;
    }

    startTransition(async () => {
      const res = await startTimerAction(selectedBookId);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      syncTimerState(res.timer ?? null);
      toast.success("Cronômetro iniciado! Boa leitura.");
    });
  }

  function handlePause() {
    startTransition(async () => {
      const res = await pauseTimerAction();
      if (res.error) {
        toast.error(res.error);
        return;
      }
      syncTimerState(res.timer ?? null);
    });
  }

  function handleResume() {
    startTransition(async () => {
      const res = await resumeTimerAction();
      if (res.error) {
        toast.error(res.error);
        return;
      }
      syncTimerState(res.timer ?? null);
    });
  }

  function handleOpenFinish() {
    if (!timer) return;

    if (timer.status === TimerStatus.RUNNING) {
      startTransition(async () => {
        const res = await pauseTimerAction();
        if (res.error) {
          toast.error(res.error);
          return;
        }
        syncTimerState(res.timer ?? null);
        setFinishOpen(true);
      });
    } else {
      setFinishOpen(true);
    }
  }

  function handleDiscard() {
    startTransition(async () => {
      const res = await discardTimerAction();
      if (res.error) {
        toast.error(res.error);
        return;
      }
      syncTimerState(null);
      setDiscardOpen(false);
      toast.info("Sessão descartada.");
    });
  }

  // Estado 1: Nenhum livro cadastrado ainda
  if (!timer && books.length === 0) {
    return (
      <Card className="border-dashed">
        <CardContent className="flex flex-col items-center py-14 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-accent text-primary">
            <BookPlus className="h-6 w-6" />
          </div>
          <h2 className="text-lg font-semibold">
            Adicione um livro para começar
          </h2>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            Escolha o livro que está lendo agora para cronometrar sua primeira
            sessão.
          </p>
          <Button asChild className="mt-5">
            <Link href="/books/new">Adicionar livro</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  // Estado 2: Pronto para iniciar uma nova sessão
  if (!timer) {
    const selectedBook = books.find((b) => b.id === selectedBookId);

    return (
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Escolha o livro</CardTitle>
            <CardDescription>
              O tempo fica salvo no servidor — mesmo se você bloquear o celular
              ou recarregar a página.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="timer-book-select">Livro da sessão</Label>
              <Select value={selectedBookId} onValueChange={setSelectedBookId}>
                <SelectTrigger id="timer-book-select">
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
            </div>

            {selectedBook && (
              <div className="flex items-center gap-4 rounded-xl border bg-muted/30 p-3.5">
                <BookCover
                  title={selectedBook.title}
                  coverUrl={selectedBook.coverUrl}
                  size="sm"
                />
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-1 text-sm font-semibold">
                    {selectedBook.title}
                  </p>
                  <p className="line-clamp-1 text-xs text-muted-foreground">
                    {selectedBook.author}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                    Página atual: {selectedBook.currentPage}
                    {selectedBook.totalPages
                      ? ` de ${selectedBook.totalPages}`
                      : ""}
                  </p>
                </div>
              </div>
            )}

            <div className="flex flex-col items-center gap-4 pt-2">
              <button
                type="button"
                disabled={isPending || !selectedBookId}
                onClick={handleStart}
                className="flex h-36 w-36 flex-col items-center justify-center gap-2 rounded-full bg-primary text-primary-foreground shadow-lg transition-transform hover:bg-primary/95 active:scale-95 disabled:opacity-60"
              >
                {isPending ? (
                  <Loader2 className="h-9 w-9 animate-spin" />
                ) : (
                  <Play className="ml-1 h-10 w-10 fill-current" />
                )}
                <span className="text-sm font-semibold tracking-wide uppercase">
                  Iniciar
                </span>
              </button>

              <Button asChild variant="ghost" size="sm" className="text-muted-foreground">
                <Link
                  href={
                    selectedBookId
                      ? `/sessions/new?bookId=${selectedBookId}`
                      : "/sessions/new"
                  }
                >
                  <Plus className="h-4 w-4" />
                  Ou registrar uma leitura manualmente
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Estado 3: Cronômetro ativo (RUNNING ou PAUSED)
  const isRunning = timer.status === TimerStatus.RUNNING;

  return (
    <div className="space-y-6">
      <Card className="overflow-hidden border-primary/30">
        <CardContent className="flex flex-col items-center px-6 py-8 text-center">
          <Badge
            variant={isRunning ? "default" : "secondary"}
            className="mb-6 gap-1.5 px-3 py-1"
          >
            <span
              className={`h-2 w-2 rounded-full ${
                isRunning
                  ? "animate-pulse bg-white"
                  : "bg-amber-500"
              }`}
            />
            {isRunning ? "Gravando leitura" : "Pausado"}
          </Badge>

          {/* Display principal do cronômetro */}
          <div
            aria-live="off"
            className="text-6xl font-bold tracking-tight tabular-nums sm:text-7xl"
          >
            {formatStopwatch(elapsedSeconds)}
          </div>

          {/* Livro em foco */}
          <div className="mt-6 flex w-full max-w-sm items-center gap-3 rounded-xl border bg-muted/30 p-3 text-left">
            <BookCover
              title={timer.book.title}
              coverUrl={timer.book.coverUrl}
              size="sm"
            />
            <div className="min-w-0 flex-1">
              <p className="line-clamp-1 text-sm font-semibold">
                {timer.book.title}
              </p>
              <p className="line-clamp-1 text-xs text-muted-foreground">
                {timer.book.author}
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                Iniciando da página {timer.book.currentPage}
                {timer.book.totalPages ? ` / ${timer.book.totalPages}` : ""}
              </p>
            </div>
          </div>

          {/* Controles principais */}
          <div className="mt-8 flex w-full max-w-sm items-center justify-center gap-3">
            {isRunning ? (
              <Button
                type="button"
                size="lg"
                variant="outline"
                disabled={isPending}
                onClick={handlePause}
                className="flex-1 gap-2"
              >
                {isPending ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <Pause className="h-5 w-5" />
                )}
                Pausar
              </Button>
            ) : (
              <Button
                type="button"
                size="lg"
                disabled={isPending}
                onClick={handleResume}
                className="flex-1 gap-2"
              >
                {isPending ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <Play className="h-5 w-5 fill-current" />
                )}
                Retomar
              </Button>
            )}

            <Button
              type="button"
              size="lg"
              variant={isRunning ? "default" : "secondary"}
              disabled={isPending}
              onClick={handleOpenFinish}
              className="flex-1 gap-2"
            >
              {isRunning ? (
                <Square className="h-4 w-4 fill-current" />
              ) : (
                <Check className="h-5 w-5" />
              )}
              Finalizar
            </Button>
          </div>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={isPending}
            onClick={() => setDiscardOpen(true)}
            className="mt-5 text-xs text-muted-foreground hover:text-destructive"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Descartar sessão
          </Button>
        </CardContent>
      </Card>

      <FinishSessionModal
        open={finishOpen}
        onOpenChange={setFinishOpen}
        timer={timer}
        elapsedSeconds={elapsedSeconds}
        onDiscard={() => setDiscardOpen(true)}
      />

      <Dialog open={discardOpen} onOpenChange={setDiscardOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Descartar leitura em andamento?</DialogTitle>
            <DialogDescription>
              O tempo cronometrado ({formatStopwatch(elapsedSeconds)}) será
              perdido e nenhuma sessão será salva.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDiscardOpen(false)}
            >
              Continuar lendo
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isPending}
              onClick={handleDiscard}
            >
              {isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Descartando...
                </>
              ) : (
                "Sim, descartar"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
