import { z } from "zod";
import { BookStatus } from "@prisma/client";

export const BOOK_STATUS_VALUES = [
  BookStatus.READING,
  BookStatus.WANT_TO_READ,
  BookStatus.FINISHED,
  BookStatus.ABANDONED,
] as const;

export const BOOK_STATUS_LABELS: Record<BookStatus, string> = {
  READING: "Lendo",
  WANT_TO_READ: "Quero ler",
  FINISHED: "Concluído",
  ABANDONED: "Abandonado",
};

const optionalPositiveInt = z
  .union([z.number(), z.string(), z.null(), z.undefined()])
  .transform((val) => {
    if (val === null || val === undefined || val === "") return null;
    const num = typeof val === "number" ? val : Number(val);
    return Number.isNaN(num) ? Number.NaN : Math.trunc(num);
  })
  .refine((val) => val === null || (Number.isFinite(val) && val > 0 && val <= 50000), {
    message: "Informe um número válido de páginas (entre 1 e 50.000).",
  });

const nonNegativeInt = z
  .union([z.number(), z.string(), z.null(), z.undefined()])
  .transform((val) => {
    if (val === null || val === undefined || val === "") return 0;
    const num = typeof val === "number" ? val : Number(val);
    return Number.isNaN(num) ? Number.NaN : Math.trunc(num);
  })
  .refine((val) => Number.isFinite(val) && val >= 0 && val <= 50000, {
    message: "A página atual deve ser um número maior ou igual a 0.",
  });

const optionalCoverUrl = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((val) => {
    const trimmed = val?.trim() ?? "";
    return trimmed === "" ? null : trimmed;
  })
  .refine(
    (val) => {
      if (val === null) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === "https:" || parsed.protocol === "http:";
      } catch {
        return false;
      }
    },
    { message: "Informe uma URL válida começando com http:// ou https://." }
  );

const optionalIsbn = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((val) => {
    const cleaned = val?.trim().replace(/[^0-9Xx-]/g, "") ?? "";
    return cleaned === "" ? null : cleaned;
  })
  .refine((val) => val === null || val.length <= 20, {
    message: "ISBN inválido.",
  });

export const bookSearchQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .min(2, "Digite pelo menos 2 caracteres para buscar.")
    .max(120, "A busca é muito longa."),
  page: z.coerce
    .number()
    .int()
    .min(1)
    .max(10)
    .default(1),
});

const baseBookSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "O título do livro é obrigatório.")
    .max(200, "O título deve ter no máximo 200 caracteres."),
  author: z
    .string()
    .trim()
    .min(1, "O autor do livro é obrigatório.")
    .max(160, "O nome do autor deve ter no máximo 160 caracteres."),
  isbn: optionalIsbn,
  externalId: z
    .union([z.string(), z.null(), z.undefined()])
    .transform((v) => {
      const trimmed = v?.trim() ?? "";
      return trimmed === "" ? null : trimmed;
    }),
  coverUrl: optionalCoverUrl,
  totalPages: optionalPositiveInt,
  currentPage: nonNegativeInt,
  status: z.nativeEnum(BookStatus).default(BookStatus.READING),
});

export const createBookSchema = baseBookSchema.refine(
  (data) => data.totalPages === null || data.currentPage <= data.totalPages,
  {
    message: "A página atual não pode ser maior que o total de páginas.",
    path: ["currentPage"],
  }
);

export const updateBookSchema = baseBookSchema
  .extend({
    bookId: z.string().min(1, "ID do livro inválido."),
  })
  .refine(
    (data) => data.totalPages === null || data.currentPage <= data.totalPages,
    {
      message: "A página atual não pode ser maior que o total de páginas.",
      path: ["currentPage"],
    }
  );

export const updateBookStatusSchema = z.object({
  bookId: z.string().min(1),
  status: z.nativeEnum(BookStatus),
});

export type CreateBookInput = z.infer<typeof createBookSchema>;
export type UpdateBookInput = z.infer<typeof updateBookSchema>;
