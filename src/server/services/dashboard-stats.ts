import { prisma } from "@/lib/prisma";
import {
  calculatePace,
  calculateStreak,
  getWeekStartDateKey,
  toLocalDateKey,
} from "@/lib/domain/metrics";

export interface DashboardStats {
  weeklySeconds: number;
  weeklyPages: number;
  weeklySessionsCount: number;
  currentStreak: number;
  averagePace: number | null;
}

export async function getDashboardData(userId: string, timezone: string) {
  const now = new Date();
  const streakLookback = new Date(now.getTime() - 180 * 24 * 60 * 60 * 1000);

  const [recentSessions, metricSessions, activeTimer, booksCount] =
    await Promise.all([
      prisma.readingSession.findMany({
        where: { userId },
        orderBy: { startedAt: "desc" },
        take: 30,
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
      }),
      prisma.readingSession.findMany({
        where: {
          userId,
          startedAt: { gte: streakLookback },
        },
        select: {
          startedAt: true,
          durationSeconds: true,
          pagesRead: true,
        },
        orderBy: { startedAt: "desc" },
      }),
      prisma.activeTimer.findUnique({
        where: { userId },
        include: {
          book: {
            select: { id: true, title: true, author: true },
          },
        },
      }),
      prisma.book.count({ where: { userId } }),
    ]);

  const weekStartKey = getWeekStartDateKey(timezone, now);

  let weeklySeconds = 0;
  let weeklyPages = 0;
  let weeklySessionsCount = 0;
  let pacePages = 0;
  let paceSeconds = 0;

  for (const s of metricSessions) {
    const localDayKey = toLocalDateKey(s.startedAt, timezone);
    if (localDayKey >= weekStartKey) {
      weeklySeconds += s.durationSeconds;
      weeklyPages += s.pagesRead ?? 0;
      weeklySessionsCount += 1;
    }

    if (s.pagesRead && s.pagesRead > 0 && s.durationSeconds >= 60) {
      pacePages += s.pagesRead;
      paceSeconds += s.durationSeconds;
    }
  }

  const currentStreak = calculateStreak(
    metricSessions.map((s) => s.startedAt),
    timezone,
    now
  );

  const averagePace = calculatePace(pacePages, paceSeconds);

  const stats: DashboardStats = {
    weeklySeconds,
    weeklyPages,
    weeklySessionsCount,
    currentStreak,
    averagePace,
  };

  return {
    stats,
    sessions: recentSessions,
    activeTimer,
    booksCount,
  };
}
