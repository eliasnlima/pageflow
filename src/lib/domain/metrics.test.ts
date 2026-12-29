import { describe, expect, it } from "vitest";
import {
  calculateBookProgress,
  calculatePace,
  calculateStreak,
  formatDuration,
  getWeekStartDateKey,
  toLocalDateKey,
} from "./metrics";

describe("domain metrics", () => {
  describe("calculatePace", () => {
    it("calcula 40 pág/h para 20 páginas em 30 minutos", () => {
      expect(calculatePace(20, 30 * 60)).toBe(40);
    });

    it("retorna null quando páginas ou duração são insuficientes", () => {
      expect(calculatePace(null, 1800)).toBeNull();
      expect(calculatePace(0, 1800)).toBeNull();
      expect(calculatePace(10, 30)).toBeNull();
    });
  });

  describe("calculateBookProgress", () => {
    it("retorna porcentagem arredondada e limitada entre 0 e 100", () => {
      expect(calculateBookProgress(150, 300)).toBe(50);
      expect(calculateBookProgress(400, 300)).toBe(100);
      expect(calculateBookProgress(0, 300)).toBe(0);
    });

    it("retorna null quando o livro não possui totalPages válido", () => {
      expect(calculateBookProgress(50, null)).toBeNull();
      expect(calculateBookProgress(50, 0)).toBeNull();
    });
  });

  describe("formatDuration", () => {
    it("formata minutos, horas exatas e horas com minutos", () => {
      expect(formatDuration(0)).toBe("0 min");
      expect(formatDuration(45 * 60)).toBe("45 min");
      expect(formatDuration(60 * 60)).toBe("1h");
      expect(formatDuration(95 * 60)).toBe("1h 35m");
    });
  });

  describe("calculateStreak (timezone-aware)", () => {
    it("conta dias consecutivos incluindo múltiplas sessões no mesmo dia", () => {
      const now = new Date("2026-12-05T15:00:00-03:00");
      const sessions = [
        new Date("2026-12-05T09:00:00-03:00"),
        new Date("2026-12-05T14:00:00-03:00"),
        new Date("2026-12-04T20:00:00-03:00"),
        new Date("2026-12-03T18:00:00-03:00"),
      ];

      expect(calculateStreak(sessions, "America/Sao_Paulo", now)).toBe(3);
    });

    it("mantém a sequência ativa se o usuário leu ontem mas ainda não leu hoje", () => {
      const now = new Date("2026-12-05T10:00:00-03:00");
      const sessions = [
        new Date("2026-12-04T21:00:00-03:00"),
        new Date("2026-12-03T21:00:00-03:00"),
      ];

      expect(calculateStreak(sessions, "America/Sao_Paulo", now)).toBe(2);
    });

    it("zera a sequência quando a última leitura foi há 2 dias ou mais", () => {
      const now = new Date("2026-12-05T10:00:00-03:00");
      const sessions = [new Date("2026-12-03T21:00:00-03:00")];

      expect(calculateStreak(sessions, "America/Sao_Paulo", now)).toBe(0);
    });

    it("respeita virada de meia-noite em America/Sao_Paulo (22:30 BRT = 01:30 UTC do dia seguinte)", () => {
      // 2026-12-05T01:30:00Z é 04/12 às 22:30 em São Paulo
      const lateNightSession = new Date("2026-12-05T01:30:00Z");
      expect(toLocalDateKey(lateNightSession, "America/Sao_Paulo")).toBe(
        "2026-12-04"
      );

      const now = new Date("2026-12-05T12:00:00-03:00");
      const sessions = [
        new Date("2026-12-05T08:00:00-03:00"),
        lateNightSession,
      ];

      expect(calculateStreak(sessions, "America/Sao_Paulo", now)).toBe(2);
    });
  });

  describe("getWeekStartDateKey", () => {
    it("retorna segunda-feira da semana atual para sábado e domingo", () => {
      // 2026-12-05 é sábado -> segunda foi 2026-11-30
      expect(
        getWeekStartDateKey(
          "America/Sao_Paulo",
          new Date("2026-12-05T15:00:00-03:00")
        )
      ).toBe("2026-11-30");

      // 2026-12-06 é domingo -> segunda foi 2026-11-30
      expect(
        getWeekStartDateKey(
          "America/Sao_Paulo",
          new Date("2026-12-06T15:00:00-03:00")
        )
      ).toBe("2026-11-30");
    });
  });
});
