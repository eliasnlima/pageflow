import { describe, expect, it } from "vitest";
import { BookStatus } from "@prisma/client";
import { createBookSchema } from "./book";

describe("book validations", () => {
  it("aceita livro manual sem capa e sem totalPages", () => {
    const parsed = createBookSchema.safeParse({
      title: "Dom Casmurro",
      author: "Machado de Assis",
      totalPages: "",
      currentPage: "",
      coverUrl: "",
      status: BookStatus.READING,
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.totalPages).toBeNull();
      expect(parsed.data.currentPage).toBe(0);
      expect(parsed.data.coverUrl).toBeNull();
    }
  });

  it("rejeita página atual maior que total de páginas", () => {
    const parsed = createBookSchema.safeParse({
      title: "Duna",
      author: "Frank Herbert",
      totalPages: "500",
      currentPage: "501",
      status: BookStatus.READING,
    });

    expect(parsed.success).toBe(false);
  });

  it("rejeita URL de capa inválida", () => {
    const parsed = createBookSchema.safeParse({
      title: "Duna",
      author: "Frank Herbert",
      coverUrl: "javascript:alert(1)",
      status: BookStatus.READING,
    });

    expect(parsed.success).toBe(false);
  });
});
