import { z } from "zod";

export const SUPPORTED_TIMEZONES = [
  { value: "America/Sao_Paulo", label: "Brasília / São Paulo (UTC-3)" },
  { value: "America/Manaus", label: "Manaus / Amazonas (UTC-4)" },
  { value: "America/Fortaleza", label: "Fortaleza / Nordeste (UTC-3)" },
  { value: "America/Rio_Branco", label: "Rio Branco / Acre (UTC-5)" },
  { value: "Europe/Lisbon", label: "Lisboa (UTC+0/+1)" },
  { value: "America/New_York", label: "Nova York (UTC-5/-4)" },
  { value: "UTC", label: "UTC" },
] as const;

export function normalizeHandle(raw: string): string {
  return raw.trim().replace(/^@+/, "").toLowerCase();
}

export const handleSchema = z
  .string()
  .transform(normalizeHandle)
  .refine(
    (val) => val === "" || /^[a-z0-9._]{3,24}$/.test(val),
    "O @handle deve ter entre 3 e 24 caracteres (letras minúsculas, números, ponto ou underline)."
  )
  .transform((val) => (val === "" ? null : val));

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Informe um e-mail válido."),
  password: z.string().min(1, "Informe sua senha."),
});

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "O nome deve ter pelo menos 2 caracteres.")
    .max(80, "O nome deve ter no máximo 80 caracteres."),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Informe um e-mail válido."),
  password: z
    .string()
    .min(6, "A senha deve ter pelo menos 6 caracteres.")
    .max(100, "A senha é longa demais."),
  handle: handleSchema.optional().default(""),
});

export const updateProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "O nome deve ter pelo menos 2 caracteres.")
    .max(80, "O nome deve ter no máximo 80 caracteres."),
  handle: handleSchema,
  timezone: z.string().min(1, "Selecione um fuso horário válido."),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
