/**
 * Funções puras de domínio para métricas de leitura (RF-04, RF-05).
 * Independentes de Prisma/Next.js para facilitar testes unitários.
 */

export function calculatePace(
  pagesRead: number | null | undefined,
  durationSeconds: number
): number | null {
  if (!pagesRead || pagesRead <= 0 || durationSeconds < 60) {
    return null;
  }

  const pagesPerHour = (pagesRead / durationSeconds) * 3600;
  return Math.round(pagesPerHour);
}

export function calculateBookProgress(
  currentPage: number,
  totalPages: number | null | undefined
): number | null {
  if (!totalPages || totalPages <= 0) {
    return null;
  }

  const raw = Math.round((currentPage / totalPages) * 100);
  return Math.max(0, Math.min(100, raw));
}

export function formatDuration(totalSeconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const totalMinutes = Math.floor(safeSeconds / 60);

  if (totalMinutes < 60) {
    return `${totalMinutes} min`;
  }

  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (minutes === 0) {
    return `${hours}h`;
  }

  return `${hours}h ${minutes}m`;
}

/**
 * Converte um Date para chave de data local "YYYY-MM-DD" no fuso horário informado.
 */
export function toLocalDateKey(date: Date, timezone: string): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "UTC",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(date);
  }
}

function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [yearStr, monthStr, dayStr] = dateKey.split("-");
  const date = new Date(
    Date.UTC(Number(yearStr), Number(monthStr) - 1, Number(dayStr) + deltaDays)
  );
  return date.toISOString().slice(0, 10);
}

/**
 * Calcula a sequência atual de dias consecutivos com pelo menos 1 sessão de leitura.
 * - Múltiplas sessões no mesmo dia contam apenas uma vez.
 * - Se o leitor ainda não leu hoje, mas leu ontem, a sequência permanece ativa.
 * - Se não leu nem hoje nem ontem, retorna 0.
 */
export function calculateStreak(
  sessionDates: Date[],
  timezone: string,
  now: Date = new Date()
): number {
  if (sessionDates.length === 0) {
    return 0;
  }

  const uniqueDays = new Set(
    sessionDates.map((date) => toLocalDateKey(date, timezone))
  );

  const todayKey = toLocalDateKey(now, timezone);
  const yesterdayKey = shiftDateKey(todayKey, -1);

  let cursorKey: string;
  if (uniqueDays.has(todayKey)) {
    cursorKey = todayKey;
  } else if (uniqueDays.has(yesterdayKey)) {
    cursorKey = yesterdayKey;
  } else {
    return 0;
  }

  let streak = 0;
  while (uniqueDays.has(cursorKey)) {
    streak += 1;
    cursorKey = shiftDateKey(cursorKey, -1);
  }

  return streak;
}

/**
 * Retorna a chave "YYYY-MM-DD" da segunda-feira da semana atual no timezone do usuário.
 */
export function getWeekStartDateKey(
  timezone: string,
  now: Date = new Date()
): string {
  const todayKey = toLocalDateKey(now, timezone);
  const [yearStr, monthStr, dayStr] = todayKey.split("-");
  const utcMidday = new Date(
    Date.UTC(Number(yearStr), Number(monthStr) - 1, Number(dayStr), 12, 0, 0)
  );
  // getUTCDay: 0 = Dom, 1 = Seg, ..., 6 = Sáb
  const dayOfWeek = utcMidday.getUTCDay();
  const daysSinceMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
  return shiftDateKey(todayKey, -daysSinceMonday);
}
