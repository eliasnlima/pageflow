import { describe, expect, it } from "vitest";
import { createManualSessionSchema, resolvePagesRead } from "./session";

describe("session validations", () => {
  it("rejeita sessão com duração 0 minutos", () => {
    const parsed = createManualSessionSchema.safeParse({
      bookId: "book_1",
      startedAt: "2026-12-05T10:00",
      durationHours: "0",
      durationMinutes: "0",
      startPage: "10",
      endPage: "25",
    });

    expect(parsed.success).toBe(false);
  });

  it("rejeita sessão onde endPage < startPage", () => {
    const parsed = createManualSessionSchema.safeParse({
      bookId: "book_1",
      startedAt: "2026-12-05T10:00",
      durationHours: "0",
      durationMinutes: "30",
      startPage: "50",
      endPage: "40",
    });

    expect(parsed.success).toBe(false);
  });

  it("aceita sessão apenas com duração (sem páginas informadas)", () => {
    const parsed = createManualSessionSchema.safeParse({
      bookId: "book_1",
      startedAt: "2026-12-05T10:00",
      durationHours: "1",
      durationMinutes: "15",
      startPage: "",
      endPage: "",
      pagesRead: "",
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(resolvePagesRead(parsed.data)).toBeNull();
    }
  });

  it("calcula pagesRead automaticamente quando startPage e endPage são informados", () => {
    expect(
      resolvePagesRead({ startPage: 100, endPage: 135, pagesRead: null })
    ).toBe(35);
    expect(
      resolvePagesRead({ startPage: null, endPage: null, pagesRead: 22 })
    ).toBe(22);
  });
});
