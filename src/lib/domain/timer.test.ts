import { describe, expect, it } from "vitest";
import {
  computeElapsedSeconds,
  formatStopwatch,
  isLongSessionWarning,
  isTooShortSession,
  splitDurationToHoursMinutes,
} from "./timer";

describe("domain timer (ADR-02)", () => {
  it("calcula elapsed corretamente enquanto RUNNING mesmo após tela bloqueada", () => {
    const startedAt = new Date("2026-12-05T10:00:00Z");
    const after10Min = new Date("2026-12-05T10:10:00Z").getTime();

    expect(
      computeElapsedSeconds(
        {
          status: "RUNNING",
          startedAt,
          accumulatedSeconds: 300, // 5 min anteriores
        },
        after10Min
      )
    ).toBe(900); // 15 min exatos
  });

  it("não soma tempo enquanto PAUSED", () => {
    const startedAt = new Date("2026-12-05T10:00:00Z");
    const muchLater = new Date("2026-12-05T12:00:00Z").getTime();

    expect(
      computeElapsedSeconds(
        {
          status: "PAUSED",
          startedAt,
          accumulatedSeconds: 420,
        },
        muchLater
      )
    ).toBe(420);
  });

  it("protege contra clock skew negativo (now < startedAt)", () => {
    const startedAt = new Date("2026-12-05T10:00:05Z");
    const earlierNow = new Date("2026-12-05T10:00:00Z").getTime();

    expect(
      computeElapsedSeconds(
        {
          status: "RUNNING",
          startedAt,
          accumulatedSeconds: 120,
        },
        earlierNow
      )
    ).toBe(120);
  });

  it("formata cronômetro em MM:SS abaixo de 1h e HH:MM:SS a partir de 1h", () => {
    expect(formatStopwatch(0)).toBe("00:00");
    expect(formatStopwatch(65)).toBe("01:05");
    expect(formatStopwatch(3661)).toBe("01:01:01");
  });

  it("identifica alertas de sessão curta (< 1 min) e longa (> 12h)", () => {
    expect(isTooShortSession(59)).toBe(true);
    expect(isTooShortSession(60)).toBe(false);
    expect(isLongSessionWarning(12 * 3600)).toBe(false);
    expect(isLongSessionWarning(12 * 3600 + 1)).toBe(true);
  });

  it("converte segundos arredondando para horas e minutos ajustáveis", () => {
    expect(splitDurationToHoursMinutes(90)).toEqual({ hours: 0, minutes: 2 });
    expect(splitDurationToHoursMinutes(5400)).toEqual({ hours: 1, minutes: 30 });
  });
});
