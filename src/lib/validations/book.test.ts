import { describe, expect, it } from "vitest";
import { BookStatus } from "@prisma/client";
import { bookSearchQuerySchema, createBookSchema } from "./book";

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

  it("valida paginação da busca de livros", () => {
    const p1 = bookSearchQuerySchema.safeParse({ q: "Duna" });
    expect(p1.success).toBe(true);
    if (p1.success) {
      expect(p1.data.page).toBe(1);
    }

    const p2 = bookSearchQuerySchema.safeParse({ q: "Harry Potter", page: "3" });
    expect(p2.success).toBe(true);
    if (p2.success) {
      expect(p2.data.page).toBe(3);
    }

    expect(bookSearchQuerySchema.safeParse({ q: "Duna", page: "0" }).success).toBe(false);
    expect(bookSearchQuerySchema.safeParse({ q: "Duna", page: "15" }).success).toBe(false);
  });
});
