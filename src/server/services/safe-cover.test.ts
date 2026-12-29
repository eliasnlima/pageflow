import { describe, expect, it } from "vitest";
import {
  extractInstagramGradientFromRawRgb,
  isAllowedCoverUrl,
} from "./safe-cover";
import { formatQuoteText } from "./card-renderer";

describe("safe-cover SSRF allowlist & color extraction", () => {
  it("permite hosts oficiais de capas (Google Books, Open Library e Apple Books)", () => {
    expect(
      isAllowedCoverUrl("https://books.google.com/books/content?id=123")
    ).toBe(true);
    expect(
      isAllowedCoverUrl("https://covers.openlibrary.org/b/id/10368109-L.jpg")
    ).toBe(true);
    expect(
      isAllowedCoverUrl(
        "https://is1-ssl.mzstatic.com/image/thumb/Publication221/cover/600x600bb.jpg"
      )
    ).toBe(true);
  });

  it("bloqueia URLs locais, IPs privados ou domínios desconhecidos", () => {
    expect(isAllowedCoverUrl("http://localhost:3000/secret.png")).toBe(false);
    expect(isAllowedCoverUrl("http://169.254.169.254/latest/meta-data")).toBe(
      false
    );
    expect(isAllowedCoverUrl("https://evil.example.com/image.png")).toBe(false);
    expect(isAllowedCoverUrl("file:///etc/passwd")).toBe(false);
  });

  it("extrai gradiente linear válido a partir dos pixels topo/base da capa", () => {
    // Grid 2x2: topo roxo (140, 80, 200), base azul-escuro (30, 50, 120)
    const raw = new Uint8Array([
      140, 80, 200, 140, 80, 200,
      30, 50, 120, 30, 50, 120,
    ]);
    const css = extractInstagramGradientFromRawRgb(raw, 2, 2);
    expect(css).toMatch(/^linear-gradient\(162deg, rgb\(\d+, \d+, \d+\) 0%, rgb\(\d+, \d+, \d+\) 100%\)$/);
  });

  it("remove aspas duplicadas ao formatar citações para os cards", () => {
    expect(formatQuoteText('"Eu gostaria que você se visse."', 100)).toBe(
      "“Eu gostaria que você se visse.”"
    );
    expect(formatQuoteText("“Sem duplicar aspas”", 100)).toBe(
      "“Sem duplicar aspas”"
    );
  });
});
