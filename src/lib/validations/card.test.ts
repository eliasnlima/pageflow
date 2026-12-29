import { describe, expect, it } from "vitest";
import { buildCardApiUrl, cardQuerySchema, resolveCardTheme } from "./card";

describe("card validations", () => {
  it("aplica defaults seguros quando query params são omitidos", () => {
    const parsed = cardQuerySchema.parse({});
    expect(parsed.template).toBe("sticker");
    expect(parsed.showCover).toBe(true);
    expect(parsed.showPace).toBe(true);
    expect(parsed.showHandle).toBe(true);
    expect(parsed.download).toBe(false);
  });

  it("interpreta flags '0' e '1' corretamente", () => {
    const parsed = cardQuerySchema.parse({
      template: "story",
      theme: "editorial",
      showCover: "0",
      showNotes: "0",
      download: "1",
    });

    expect(parsed.template).toBe("story");
    expect(parsed.theme).toBe("editorial");
    expect(parsed.showCover).toBe(false);
    expect(parsed.showNotes).toBe(false);
    expect(parsed.download).toBe(true);
  });

  it("resolve tema compatível com o template escolhido", () => {
    expect(resolveCardTheme("sticker", "dark")).toBe("sticker-light");
    expect(resolveCardTheme("sticker", "sticker-dark")).toBe("sticker-dark");
    expect(resolveCardTheme("story", "sticker-light")).toBe("dark");
    expect(resolveCardTheme("story", "cover-gradient")).toBe("cover-gradient");
    expect(resolveCardTheme("feed", "cover-blur")).toBe("cover-blur");
    expect(resolveCardTheme("feed", "editorial")).toBe("editorial");
  });

  it("monta URL da API de cards corretamente", () => {
    const url = buildCardApiUrl("sess_1", {
      template: "sticker",
      theme: "sticker-light",
      showCover: true,
      showPace: false,
      showProgress: true,
      showNotes: false,
      showHandle: true,
    });

    expect(url).toContain("/api/sessions/sess_1/card?");
    expect(url).toContain("template=sticker");
    expect(url).toContain("showPace=0");
  });
});
