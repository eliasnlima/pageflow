import { describe, expect, it } from "vitest";
import {
  extractIsbnQuery,
  mergeAppleWithOpenLibrary,
  normalizeAppleBooksResponse,
  normalizeAppleCoverUrl,
  normalizeBrasilApiResponse,
  normalizeGoogleBooksResponse,
  normalizeGoogleCoverUrl,
  normalizeOpenLibraryResponse,
} from "./book-search";

describe("book-search normalizers & enrichment", () => {
  it("identifica consultas por ISBN-10 e ISBN-13 com ou sem hífen", () => {
    expect(extractIsbnQuery("978-85-7657-313-5")).toBe("9788576573135");
    expect(extractIsbnQuery("857657313x")).toBe("857657313X");
    expect(extractIsbnQuery("Duna")).toBeNull();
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

  it("normaliza resposta da BrasilAPI (ISBN)", () => {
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
  });

  it("ordena Open Library por popularidade e herda páginas nos resultados da Apple", () => {
    const olResults = normalizeOpenLibraryResponse([
      {
        key: "/works/OL1W",
        title: "Hábitos Atômicos (estudo obscuro)",
        author_name: ["Outro Autor"],
        number_of_pages_median: 40,
        edition_count: 1,
      },
      {
        key: "/works/OL2W",
        title: "Hábitos atómicos",
        author_name: ["James Clear"],
        isbn: ["9786075691251"],
        number_of_pages_median: 328,
        edition_count: 85,
      },
    ]);

    expect(olResults[0]?.title).toBe("Hábitos atómicos");

    const appleResults = normalizeAppleBooksResponse([
      {
        trackId: 99,
        trackName: "Hábitos Atômicos",
        artistName: "James Clear",
        artworkUrl100: "https://is1-ssl.mzstatic.com/image/thumb/x/100x100bb.jpg",
      },
    ]);

    const merged = mergeAppleWithOpenLibrary(appleResults, olResults);
    expect(merged[0]?.totalPages).toBe(328);
    expect(merged[0]?.isbn).toBe("9786075691251");
  });
});
