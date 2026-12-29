import { describe, expect, it } from "vitest";
import {
  authorsMatch,
  extractIsbnQuery,
  isBrazilianIsbn,
  isValidPageCount,
  mergeAppleWithOpenLibrary,
  normalizeAppleBooksResponse,
  normalizeAppleCoverUrl,
  normalizeBrasilApiResponse,
  normalizeGoogleBooksResponse,
  normalizeGoogleCoverUrl,
  normalizeOpenLibraryResponse,
  titlesMatchStrictly,
} from "./book-search";

describe("book-search normalizers, matching & Brazilian edition pages", () => {
  it("identifica consultas por ISBN-10 e ISBN-13 com ou sem hífen", () => {
    expect(extractIsbnQuery("978-85-7657-313-5")).toBe("9788576573135");
    expect(extractIsbnQuery("857657313x")).toBe("857657313X");
    expect(extractIsbnQuery("Duna")).toBeNull();
  });

  it("reconhece apenas prefixos brasileiros reais (97885, 97865, 85) e rejeita 97985 (KDP EUA)", () => {
    expect(isBrazilianIsbn("9788576573135")).toBe(true);
    expect(isBrazilianIsbn("9786558380542")).toBe(true);
    expect(isBrazilianIsbn("857657313X")).toBe(true);
    expect(isBrazilianIsbn("9798545118748")).toBe(false);
    expect(isBrazilianIsbn("9781781103685")).toBe(false);
  });

  it("descarta contagens de páginas inválidas (0, 1, 5 ou > 10000)", () => {
    expect(isValidPageCount(0)).toBe(false);
    expect(isValidPageCount(1)).toBe(false);
    expect(isValidPageCount(9)).toBe(false);
    expect(isValidPageCount(10001)).toBe(false);
    expect(isValidPageCount(96)).toBe(true);
    expect(isValidPageCount(680)).toBe(true);
  });

  it("casa autores mesmo quando a Apple inclui tradutor separado por & e evita colisão de parentes", () => {
    expect(authorsMatch("J.K. Rowling & Lia Wyler", "J. K. Rowling")).toBe(true);
    expect(authorsMatch("Antoine de Saint-Exupéry", "Antoine de Saint Exupery")).toBe(true);
    expect(authorsMatch("Brian Herbert & Kevin J. Anderson", "Frank Herbert")).toBe(false);
    expect(authorsMatch("RocketPig", "Frank Herbert")).toBe(false);
  });

  it("faz correspondência estrita de títulos evitando páginas de sequências ou box/coleções", () => {
    expect(titlesMatchStrictly("Duna", "Duna")).toBe(true);
    expect(
      titlesMatchStrictly("Hábitos atómicos. Edición especial", "HABITOS ATOMICOS")
    ).toBe(true);
    expect(
      titlesMatchStrictly(
        "A hipótese do amor: Novo Capítulo Extra",
        "A hipótese do amor"
      )
    ).toBe(true);
    expect(titlesMatchStrictly("O Hobbit", "Hobbit")).toBe(true);

    // Casos que causavam páginas erradas antes:
    expect(titlesMatchStrictly("Messias de Duna", "Duna")).toBe(false);
    expect(titlesMatchStrictly("Duna: Casa Atreides", "Duna")).toBe(false);
    expect(
      titlesMatchStrictly(
        "É assim que começa (Vol. 2 É assim que acaba)",
        "É assim que acaba"
      )
    ).toBe(false);
    expect(
      titlesMatchStrictly(
        "Harry Potter: A Coleção Completa (1-7)",
        "Harry Potter e a Pedra Filosofal"
      )
    ).toBe(false);
  });

  it("converte capa Google Books para https e remove edge=curl", () => {
    expect(
      normalizeGoogleCoverUrl(
        "http://books.google.com/books/content?id=123&printsec=frontcover&edge=curl"
      )
    ).toBe("https://books.google.com/books/content?id=123&printsec=frontcover");
  });

  it("promove capa da Apple Books para 600x600 e empurra resumos para o fim", () => {
    expect(
      normalizeAppleCoverUrl(
        "https://is1-ssl.mzstatic.com/image/thumb/foo/9788550807560.jpg/100x100bb.jpg"
      )
    ).toBe(
      "https://is1-ssl.mzstatic.com/image/thumb/foo/9788550807560.jpg/600x600bb.jpg"
    );

    const results = normalizeAppleBooksResponse([
      {
        trackId: 1,
        trackName: "Resumo - Hábitos Atômicos",
        artistName: "Livros Veloces",
        artworkUrl100: "https://is1-ssl.mzstatic.com/image/thumb/a/100x100bb.jpg",
      },
      {
        trackId: 2,
        trackName: "Hábitos Atômicos",
        artistName: "James Clear",
        artworkUrl100:
          "https://is1-ssl.mzstatic.com/image/thumb/b/9788550807560.jpg/100x100bb.jpg",
        releaseDate: "2019-08-08T07:00:00Z",
      },
    ]);

    expect(results).toHaveLength(2);
    expect(results[0]?.title).toBe("Hábitos Atômicos");
    expect(results[0]?.isbn).toBe("9788550807560");
    expect(results[0]?.coverUrl).toContain("600x600bb.jpg");
    expect(results[1]?.title).toContain("Resumo");
  });

  it("normaliza itens da Google Books API priorizando ISBN-13", () => {
    const results = normalizeGoogleBooksResponse([
      {
        id: "abc123",
        volumeInfo: {
          title: "Duna",
          authors: ["Frank Herbert"],
          pageCount: 680,
          publishedDate: "2017-05-10",
          industryIdentifiers: [
            { type: "ISBN_10", identifier: "857657313X" },
            { type: "ISBN_13", identifier: "9788576573135" },
          ],
          imageLinks: {
            thumbnail: "http://books.google.com/cover.jpg&edge=curl",
          },
        },
      },
    ]);

    expect(results).toHaveLength(1);
    expect(results[0]?.isbn).toBe("9788576573135");
    expect(results[0]?.totalPages).toBe(680);
  });

  it("normaliza resposta da BrasilAPI descartando page_count 0", () => {
    const book = normalizeBrasilApiResponse({
      isbn: "9788576573135",
      title: "Duna",
      authors: ["Frank Herbert"],
      year: 2017,
      page_count: 680,
      cover_url: "https://covers.openlibrary.org/b/id/10368109-L.jpg",
    });

    expect(book).toEqual({
      externalId: "brasilapi:9788576573135",
      source: "brasilapi",
      title: "Duna",
      author: "Frank Herbert",
      isbn: "9788576573135",
      coverUrl: "https://covers.openlibrary.org/b/id/10368109-L.jpg",
      totalPages: 680,
      publishedYear: "2017",
    });

    const zeroPages = normalizeBrasilApiResponse({
      isbn: "9788576573135",
      title: "Duna",
      authors: ["Frank Herbert"],
      page_count: 0,
    });
    expect(zeroPages?.totalPages).toBeNull();
  });

  it("usa título da edição em português e prioriza páginas exatas da edição BR sobre mediana global", () => {
    const olResults = normalizeOpenLibraryResponse([
      {
        key: "/works/OL893414W",
        title: "Dune",
        author_name: ["Frank Herbert"],
        isbn: ["9788576573135"],
        number_of_pages_median: 605,
        edition_count: 156,
        editions: {
          docs: [
            {
              title: "Duna",
              language: ["por"],
              isbn: ["9788576573135"],
            },
          ],
        },
      },
    ]);

    expect(olResults[0]?.title).toBe("Duna");
    expect(olResults[0]?.isbn).toBe("9788576573135");

    const appleResults = normalizeAppleBooksResponse([
      {
        trackId: 1040127121,
        trackName: "Duna",
        artistName: "Frank Herbert",
        artworkUrl100: "https://is1-ssl.mzstatic.com/image/thumb/x/100x100bb.jpg",
      },
      {
        trackId: 1040127443,
        trackName: "Messias de Duna",
        artistName: "Frank Herbert",
        artworkUrl100: "https://is1-ssl.mzstatic.com/image/thumb/y/100x100bb.jpg",
      },
    ]);

    const exactEditionPages = new Map<string, number>([["9788576573135", 680]]);
    const merged = mergeAppleWithOpenLibrary(
      appleResults,
      olResults,
      exactEditionPages
    );

    // Duna recebe 680 (edição brasileira exata) em vez de 605 (mediana global)
    expect(merged[0]?.totalPages).toBe(680);
    expect(merged[0]?.isbn).toBe("9788576573135");

    // Messias de Duna NÃO herda as 680 páginas de Duna
    expect(merged[1]?.totalPages).toBeNull();
  });
});
