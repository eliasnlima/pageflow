import { z } from "zod";

const optionalNonNegativeInt = z
  .union([z.number(), z.string(), z.null(), z.undefined()])
  .transform((val) => {
    if (val === null || val === undefined || val === "") return null;
    const num = typeof val === "number" ? val : Number(val);
    return Number.isNaN(num) ? Number.NaN : Math.trunc(num);
  })
  .refine((val) => val === null || (Number.isFinite(val) && val >= 0 && val <= 50000), {
    message: "Informe um número de página válido.",
  });

const nonNegativeSmallInt = (max: number, label: string) =>
  z
    .union([z.number(), z.string(), z.null(), z.undefined()])
    .transform((val) => {
      if (val === null || val === undefined || val === "") return 0;
      const num = typeof val === "number" ? val : Number(val);
      return Number.isNaN(num) ? Number.NaN : Math.trunc(num);
    })
    .refine((val) => Number.isFinite(val) && val >= 0 && val <= max, {
      message: `${label} deve estar entre 0 e ${max}.`,
    });

const optionalTrimmedString = (max: number) =>
  z
    .union([z.string(), z.null(), z.undefined()])
    .transform((val) => {
      const trimmed = val?.trim() ?? "";
      return trimmed === "" ? null : trimmed;
    })
    .refine((val) => val === null || val.length <= max, {
      message: `Máximo de ${max} caracteres.`,
    });

const sessionFieldsSchema = z.object({
  title: optionalTrimmedString(120),
  notes: optionalTrimmedString(600),
  durationHours: nonNegativeSmallInt(24, "Horas"),
  durationMinutes: nonNegativeSmallInt(59, "Minutos"),
  startPage: optionalNonNegativeInt,
  endPage: optionalNonNegativeInt,
  pagesRead: optionalNonNegativeInt,
});

function validateSessionBusinessRules<
  T extends z.infer<typeof sessionFieldsSchema>,
>(data: T, ctx: z.RefinementCtx) {
  const totalSeconds = data.durationHours * 3600 + data.durationMinutes * 60;
  if (totalSeconds < 60) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["durationMinutes"],
      message: "A duração mínima da leitura é de 1 minuto.",
    });
  }

  if (
    data.startPage !== null &&
    data.endPage !== null &&
    data.endPage < data.startPage
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["endPage"],
      message: "A página final não pode ser menor que a página inicial.",
    });
  }
}

export function resolvePagesRead(input: {
  startPage: number | null;
  endPage: number | null;
  pagesRead: number | null;
}): number | null {
  if (input.startPage !== null && input.endPage !== null) {
    return input.endPage - input.startPage;
  }
  return input.pagesRead;
}

export const createManualSessionSchema = sessionFieldsSchema
  .extend({
    bookId: z.string().min(1, "Selecione um livro."),
    startedAt: z
      .string()
      .min(1, "Informe a data e hora da leitura.")
      .refine((val) => !Number.isNaN(new Date(val).getTime()), {
        message: "Data/hora inválida.",
      }),
    markBookFinished: z
      .union([z.boolean(), z.string(), z.null(), z.undefined()])
      .transform((v) => v === true || v === "on" || v === "true"),
  })
  .superRefine(validateSessionBusinessRules);

export const updateSessionSchema = sessionFieldsSchema
  .extend({
    sessionId: z.string().min(1, "Sessão inválida."),
  })
  .superRefine(validateSessionBusinessRules);

export type CreateManualSessionInput = z.infer<typeof createManualSessionSchema>;
export type UpdateSessionInput = z.infer<typeof updateSessionSchema>;
