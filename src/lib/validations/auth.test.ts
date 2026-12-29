import { describe, expect, it } from "vitest";
import {
  loginSchema,
  normalizeHandle,
  registerSchema,
  updateProfileSchema,
} from "./auth";

describe("auth validations", () => {
  it("normaliza @handle removendo @ inicial, espaços e maiúsculas", () => {
    expect(normalizeHandle("  @Elias.Lopes  ")).toBe("elias.lopes");
    expect(normalizeHandle("@@@Leitor_01")).toBe("leitor_01");
  });

  it("aceita cadastro válido com handle vazio convertido para null", () => {
    const parsed = registerSchema.safeParse({
      name: "Maria Silva",
      email: "MARIA@Exemplo.com ",
      password: "segredo123",
      handle: "",
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.email).toBe("maria@exemplo.com");
      expect(parsed.data.handle).toBeNull();
    }
  });

  it("rejeita handle inválido com espaços ou caracteres proibidos", () => {
    const parsed = updateProfileSchema.safeParse({
      name: "Maria Silva",
      handle: "@maria silva!",
      timezone: "America/Sao_Paulo",
    });

    expect(parsed.success).toBe(false);
  });

  it("rejeita senha curta no cadastro e e-mail inválido no login", () => {
    expect(
      registerSchema.safeParse({
        name: "Ana",
        email: "ana@test.com",
        password: "123",
      }).success
    ).toBe(false);

    expect(
      loginSchema.safeParse({
        email: "nao-e-email",
        password: "abc",
      }).success
    ).toBe(false);
  });
});
