import { z } from "zod";

const optionalNonNegativeInt = z
  .union([z.number(), z.string(), z.null(), z.undefined()])
  .transform((val) => {
    if (val === null || val === undefined || val === "") return null;
    const num = typeof val === "number" ? val : Number(val);
    return Number.isNaN(num) ? Number.NaN : Math.trunc(num);
  })
  .refine(
    (val) => val === null || (Number.isFinite(val) && val >= 0 && val <= 50000),
    { message: "Informe um número de página válido." }
  );

const smallInt = (max: number, label: string) =>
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

const optionalText = (max: number) =>
  z
    .union([z.string(), z.null(), z.undefined()])
    .transform((val) => {
      const trimmed = val?.trim() ?? "";
      return trimmed === "" ? null : trimmed;
    })
    .refine((val) => val === null || val.length <= max, {
      message: `Máximo de ${max} caracteres.`,
    });

export const finishTimerSchema = z
  .object({
    durationHours: smallInt(24, "Horas"),
    durationMinutes: smallInt(59, "Minutos"),
    startPage: optionalNonNegativeInt,
    endPage: optionalNonNegativeInt,
    pagesRead: optionalNonNegativeInt,
    title: optionalText(120),
    notes: optionalText(600),
    markBookFinished: z
      .union([z.boolean(), z.string(), z.null(), z.undefined()])
      .transform((v) => v === true || v === "on" || v === "true"),
  })
  .superRefine((data, ctx) => {
    const totalSeconds = data.durationHours * 3600 + data.durationMinutes * 60;
    if (totalSeconds < 60) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["durationMinutes"],
        message: "A duração mínima para salvar é de 1 minuto.",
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
  });

export type FinishTimerInput = z.infer<typeof finishTimerSchema>;
