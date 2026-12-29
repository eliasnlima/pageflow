"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Gauge, Loader2 } from "lucide-react";
import {
  finishTimerAction,
  type SerializedActiveTimer,
  type TimerActionResult,
} from "@/actions/timer.actions";
import { calculatePace } from "@/lib/domain/metrics";
import {
  isLongSessionWarning,
  isTooShortSession,
  splitDurationToHoursMinutes,
} from "@/lib/domain/timer";
import { Button } from "@/components/ui/button";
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
import { Switch } from "@/components/ui/switch";

interface FinishSessionModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  timer: SerializedActiveTimer;
  elapsedSeconds: number;
  onDiscard: () => void;
}

const initialState: TimerActionResult = {};

export function FinishSessionModal({
  open,
  onOpenChange,
  timer,
  elapsedSeconds,
  onDiscard,
}: FinishSessionModalProps) {
  const [state, formAction, isPending] = useActionState(
    finishTimerAction,
    initialState
  );

  const initialSplit = useMemo(() => {
    const split = splitDurationToHoursMinutes(elapsedSeconds);
    // Se tiver entre 1s e 59s, sugere 1 min (com aviso visível) para facilitar salvar se o leitor quiser
    if (elapsedSeconds < 60) {
      return { hours: 0, minutes: 0 };
    }
    return split;
  }, [elapsedSeconds]);

  const [hours, setHours] = useState(String(initialSplit.hours));
  const [minutes, setMinutes] = useState(String(initialSplit.minutes));
  const [startPage, setStartPage] = useState(String(timer.book.currentPage));
  const [endPage, setEndPage] = useState("");
  const [markBookFinished, setMarkBookFinished] = useState(false);

  useEffect(() => {
    if (open) {
      const split = splitDurationToHoursMinutes(elapsedSeconds);
      setHours(String(elapsedSeconds < 60 ? 0 : split.hours));
      setMinutes(String(elapsedSeconds < 60 ? 0 : split.minutes));
      setStartPage(String(timer.book.currentPage));
      setEndPage("");
      setMarkBookFinished(false);
    }
  }, [open, elapsedSeconds, timer.book.currentPage]);

  const tooShort = isTooShortSession(elapsedSeconds);
  const veryLong = isLongSessionWarning(elapsedSeconds);

  const editedSeconds =
    (Number(hours) || 0) * 3600 + (Number(minutes) || 0) * 60;

  const computedPages = useMemo(() => {
    if (startPage !== "" && endPage !== "") {
      const s = Number(startPage);
      const e = Number(endPage);
      if (Number.isFinite(s) && Number.isFinite(e) && e >= s) {
        return Math.trunc(e - s);
      }
    }
    return null;
  }, [startPage, endPage]);

  const livePace = calculatePace(computedPages, editedSeconds);

  const reachedBookEnd = Boolean(
    timer.book.totalPages &&
      endPage !== "" &&
      Number(endPage) >= timer.book.totalPages
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Finalizar sessão de leitura</DialogTitle>
          <DialogDescription>
            Revise os dados de <strong>{timer.book.title}</strong> antes de
            salvar no seu histórico.
          </DialogDescription>
        </DialogHeader>

        <form action={formAction} className="space-y-4">
          {tooShort && (
            <div className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div className="space-y-1">
                <p className="font-semibold">
                  Sessão muito curta ({elapsedSeconds}s)
                </p>
                <p>
                  Sessões precisam ter pelo menos 1 minuto. Ajuste os minutos
                  abaixo se quiser salvar mesmo assim, ou descarte esta sessão.
                </p>
              </div>
            </div>
          )}

          {veryLong && (
            <div className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div>
                <p className="font-semibold">
                  O cronômetro ficou aberto por mais de 12 horas
                </p>
                <p>
                  Esqueceu de pausar? Você pode ajustar a duração real abaixo
                  antes de salvar.
                </p>
              </div>
            </div>
          )}

          {state.error && (
            <div
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
            >
              {state.error}
            </div>
          )}

          <div className="space-y-1.5">
            <Label>Duração da leitura (ajustável)</Label>
            <div className="grid grid-cols-2 gap-3">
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
            {state.fieldErrors?.durationMinutes?.[0] && (
              <p className="text-xs text-destructive">
                {state.fieldErrors.durationMinutes[0]}
              </p>
            )}
          </div>

          <div className="space-y-2.5 rounded-xl border bg-muted/30 p-3.5">
            <Label className="text-xs font-medium text-muted-foreground">
              Progresso no livro (opcional)
            </Label>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="finish-start-page" className="text-xs">
                  Página inicial
                </Label>
                <Input
                  id="finish-start-page"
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
                <Label htmlFor="finish-end-page" className="text-xs">
                  Página final
                </Label>
                <Input
                  id="finish-end-page"
                  name="endPage"
                  type="number"
                  min={0}
                  max={50000}
                  value={endPage}
                  onChange={(e) => setEndPage(e.target.value)}
                  placeholder={
                    timer.book.totalPages
                      ? `até ${timer.book.totalPages}`
                      : "Onde parou?"
                  }
                  className="bg-background tabular-nums"
                  autoFocus
                />
              </div>
              <input type="hidden" name="pagesRead" value="" />
            </div>

            {state.fieldErrors?.endPage?.[0] && (
              <p className="text-xs text-destructive">
                {state.fieldErrors.endPage[0]}
              </p>
            )}

            {(computedPages !== null || livePace !== null) && (
              <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground tabular-nums">
                {computedPages !== null && (
                  <span>
                    Lidas:{" "}
                    <strong className="text-foreground">
                      +{computedPages} págs
                    </strong>
                  </span>
                )}
                {livePace !== null && (
                  <span className="flex items-center gap-1">
                    <Gauge className="h-3.5 w-3.5 text-primary" />
                    <strong className="text-foreground">
                      {livePace} pág/h
                    </strong>
                  </span>
                )}
              </div>
            )}

            {reachedBookEnd && (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-primary/30 bg-accent/50 p-2.5">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
                  <span className="text-xs font-medium">
                    Marcar livro como concluído?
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
                />
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="finish-title">Título da sessão (opcional)</Label>
            <Input
              id="finish-title"
              name="title"
              maxLength={120}
              placeholder="Ex.: Leitura da noite"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="finish-notes">
              Nota ou citação favorita (opcional)
            </Label>
            <textarea
              id="finish-notes"
              name="notes"
              rows={2}
              maxLength={600}
              placeholder="Trecho que marcou esta leitura..."
              className="flex w-full rounded-lg border border-input bg-background px-3 py-2 text-sm shadow-xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>

          <DialogFooter className="gap-2 pt-1">
            {tooShort && (
              <Button
                type="button"
                variant="ghost"
                className="text-destructive sm:mr-auto"
                onClick={() => {
                  onOpenChange(false);
                  onDiscard();
                }}
              >
                Descartar
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Voltar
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
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
