/**
 * Funções puras de domínio do cronômetro de leitura (RF-03 / ADR-02).
 * Cálculo baseado exclusivamente em timestamps reais para resistir a reload e tela bloqueada.
 */

export interface TimerSnapshot {
  status: "RUNNING" | "PAUSED";
  startedAt: Date | string | null;
  accumulatedSeconds: number;
}

export const MIN_SESSION_SECONDS = 60;
export const LONG_SESSION_WARNING_SECONDS = 12 * 3600; // 12 horas

export function computeElapsedSeconds(
  timer: TimerSnapshot,
  nowMs: number = Date.now()
): number {
  const base = Math.max(0, Math.floor(timer.accumulatedSeconds));

  if (timer.status !== "RUNNING" || !timer.startedAt) {
    return base;
  }

  const startedAtMs =
    timer.startedAt instanceof Date
      ? timer.startedAt.getTime()
      : new Date(timer.startedAt).getTime();

  if (Number.isNaN(startedAtMs)) {
    return base;
  }

  const deltaSeconds = Math.max(0, Math.floor((nowMs - startedAtMs) / 1000));
  return base + deltaSeconds;
}

export function formatStopwatch(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;

  const mm = String(minutes).padStart(2, "0");
  const ss = String(seconds).padStart(2, "0");

  if (hours > 0) {
    const hh = String(hours).padStart(2, "0");
    return `${hh}:${mm}:${ss}`;
  }

  return `${mm}:${ss}`;
}

export function splitDurationToHoursMinutes(totalSeconds: number): {
  hours: number;
  minutes: number;
} {
  const safeMinutes = Math.max(0, Math.round(totalSeconds / 60));
  const clampedMinutes = Math.min(safeMinutes, 24 * 60 + 59);
  return {
    hours: Math.floor(clampedMinutes / 60),
    minutes: clampedMinutes % 60,
  };
}

export function isTooShortSession(totalSeconds: number): boolean {
  return totalSeconds < MIN_SESSION_SECONDS;
}

export function isLongSessionWarning(totalSeconds: number): boolean {
  return totalSeconds > LONG_SESSION_WARNING_SECONDS;
}
