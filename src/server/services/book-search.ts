export type BookSearchProvider =
  | "google"
  | "apple"
  | "brasilapi"
  | "openlibrary"
  | "none";

export interface ExternalBookResult {
  externalId: string;
  source: Exclude<BookSearchProvider, "none">;
  title: string;
  author: string;
  isbn: string | null;
  coverUrl: string | null;
  totalPages: number | null;
  publishedYear: string | null;
}

interface GoogleBookVolume {
  id?: string;
  volumeInfo?: {
    title?: string;
    authors?: string[];
    pageCount?: number;
    publishedDate?: string;
    industryIdentifiers?: Array<{ type?: string; identifier?: string }>;
    imageLinks?: {
      thumbnail?: string;
      smallThumbnail?: string;
    };
  };
}

interface OpenLibraryDoc {
  key?: string;
  title?: string;
  author_name?: string[];
  isbn?: string[];
  cover_i?: number;
  number_of_pages_median?: number;
  first_publish_year?: number;
  edition_count?: number;
}

interface AppleBookItem {
  trackId?: number;
  trackName?: string;
  artistName?: string;
  artworkUrl100?: string;
  artworkUrl60?: string;
  releaseDate?: string;
}

interface BrasilApiBookResponse {
  isbn?: string;
  title?: string;
  authors?: string[];
  year?: number | null;
  page_count?: number | null;
  cover_url?: string | null;
}

const OPEN_LIBRARY_HEADERS = {
  "User-Agent": "Pageflow/1.0 (https://pageflow.app)",
  Accept: "application/json",
};

const SUMMARY_NOISE_REGEX =
  /\b(resumo|resumen|summary|study guide|guia de estudo|an[aá]lise completa)\b/i;

export function normalizeTextForMatch(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function extractIsbnQuery(query: string): string | null {
  const cleaned = query.trim().replace(/[-\s]/g, "");
  if (/^\d{13}$/.test(cleaned) || /^\d{9}[\dXx]$/.test(cleaned)) {
    return cleaned.toUpperCase();
  }
  return null;
}

export function normalizeGoogleCoverUrl(url?: string | null): string | null {
  if (!url) return null;
  const httpsUrl = url.replace(/^http:\/\//i, "https://");
  return httpsUrl.replace(/&edge=curl/gi, "");
}

export function normalizeAppleCoverUrl(url?: string | null): string | null {
  if (!url) return null;
  return url
    .replace(/^http:\/\//i, "https://")
    .replace(/\/\d+x\d+bb\.(jpg|png|webp)$/i, "/600x600bb.$1");
}

function extractIsbnFromUrl(url?: string | null): string | null {
  if (!url) return null;
  const match = url.match(/(97[89]\d{10})/);
  return match?.[1] ?? null;
}

export function normalizeGoogleBooksResponse(
  items: GoogleBookVolume[] | undefined
): ExternalBookResult[] {
  if (!Array.isArray(items)) return [];

  const results: ExternalBookResult[] = [];

  for (const item of items) {
    const info = item.volumeInfo;
    if (!item.id || !info?.title) continue;

    const isbn13 = info.industryIdentifiers?.find(
      (id) => id.type === "ISBN_13"
    )?.identifier;
    const isbn10 = info.industryIdentifiers?.find(
      (id) => id.type === "ISBN_10"
    )?.identifier;

    const rawCover =
      info.imageLinks?.thumbnail ?? info.imageLinks?.smallThumbnail ?? null;

    const pages =
      typeof info.pageCount === "number" && info.pageCount > 0
        ? info.pageCount
        : null;

    results.push({
      externalId: `google:${item.id}`,
      source: "google",
      title: info.title.trim(),
      author: info.authors?.length
        ? info.authors.join(", ")
        : "Autor desconhecido",
      isbn: isbn13 ?? isbn10 ?? null,
      coverUrl: normalizeGoogleCoverUrl(rawCover),
      totalPages: pages,
      publishedYear: info.publishedDate?.slice(0, 4) ?? null,
    });
  }

  return results;
}

export function normalizeAppleBooksResponse(
  items: AppleBookItem[] | undefined
): ExternalBookResult[] {
  if (!Array.isArray(items)) return [];

  const seen = new Set<string>();
  const results: ExternalBookResult[] = [];

  for (const item of items) {
    if (!item.trackId || !item.trackName) continue;

    const title = item.trackName.trim();
    const author = item.artistName?.trim() || "Autor desconhecido";

    const dedupeKey = `${normalizeTextForMatch(title.split(":")[0] ?? title)}::${normalizeTextForMatch(author)}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    const rawCover = item.artworkUrl100 ?? item.artworkUrl60 ?? null;
    const coverUrl = normalizeAppleCoverUrl(rawCover);

    results.push({
      externalId: `apple:${item.trackId}`,
      source: "apple",
      title,
      author,
      isbn: extractIsbnFromUrl(rawCover),
      coverUrl,
      totalPages: null,
      publishedYear: item.releaseDate?.slice(0, 4) ?? null,
    });
  }

  // Empurra guias/resumos não oficiais para o final da lista
  return results.sort((a, b) => {
    const aNoise = SUMMARY_NOISE_REGEX.test(a.title) ? 1 : 0;
    const bNoise = SUMMARY_NOISE_REGEX.test(b.title) ? 1 : 0;
    return aNoise - bNoise;
  });
}

export function normalizeOpenLibraryResponse(
  docs: OpenLibraryDoc[] | undefined
): ExternalBookResult[] {
  if (!Array.isArray(docs)) return [];

  const sorted = [...docs].sort(
    (a, b) => (b.edition_count ?? 0) - (a.edition_count ?? 0)
  );

  const results: ExternalBookResult[] = [];

  for (const doc of sorted) {
    if (!doc.key || !doc.title) continue;

    const coverUrl =
      typeof doc.cover_i === "number"
        ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg`
        : null;

    const pages =
      typeof doc.number_of_pages_median === "number" &&
      doc.number_of_pages_median > 0
        ? doc.number_of_pages_median
        : null;

    const isbn13 = doc.isbn?.find((code) => /^\d{13}$/.test(code));

    results.push({
      externalId: `openlib:${doc.key}`,
      source: "openlibrary",
      title: doc.title.trim(),
      author: doc.author_name?.length
        ? doc.author_name.slice(0, 3).join(", ")
        : "Autor desconhecido",
      isbn: isbn13 ?? doc.isbn?.[0] ?? null,
      coverUrl,
      totalPages: pages,
      publishedYear: doc.first_publish_year
        ? String(doc.first_publish_year)
        : null,
    });
  }

  return results;
}

export function normalizeBrasilApiResponse(
  data: BrasilApiBookResponse | null | undefined
): ExternalBookResult | null {
  if (!data?.title || !data.isbn) return null;

  const pages =
    typeof data.page_count === "number" && data.page_count > 0
      ? data.page_count
      : null;

  return {
    externalId: `brasilapi:${data.isbn}`,
    source: "brasilapi",
    title: data.title.trim(),
    author: data.authors?.length
      ? data.authors.join(", ")
      : "Autor desconhecido",
    isbn: data.isbn,
    coverUrl: data.cover_url ? data.cover_url.replace(/^http:\/\//i, "https://") : null,
    totalPages: pages,
    publishedYear: data.year ? String(data.year) : null,
  };
}

function getAuthorLastName(author: string): string {
  const firstAuthor = author.split(",")[0]?.trim() ?? "";
  const parts = normalizeTextForMatch(firstAuthor).split(" ").filter(Boolean);
  return parts[parts.length - 1] ?? "";
}

/**
 * Cruza resultados da Apple Books (capas ótimas, sem páginas) com resultados da Open Library
 * para herdar número de páginas e ISBN quando título e sobrenome do autor combinarem.
 */
export function mergeAppleWithOpenLibrary(
  appleResults: ExternalBookResult[],
  openLibResults: ExternalBookResult[]
): ExternalBookResult[] {
  if (openLibResults.length === 0) return appleResults;

  return appleResults.map((appleBook) => {
    if (appleBook.totalPages !== null && appleBook.isbn !== null) {
      return appleBook;
    }

    const appleTitleNorm = normalizeTextForMatch(
      appleBook.title.split(":")[0] ?? appleBook.title
    );
    const appleLastName = getAuthorLastName(appleBook.author);

    const match = openLibResults.find((olBook) => {
      if (olBook.totalPages === null && olBook.isbn === null) return false;
      const olTitleNorm = normalizeTextForMatch(
        olBook.title.split(":")[0] ?? olBook.title
      );
      const olLastName = getAuthorLastName(olBook.author);

      const authorMatches =
        appleLastName.length >= 3 &&
        olLastName.length >= 3 &&
        (appleLastName === olLastName ||
          normalizeTextForMatch(olBook.author).includes(appleLastName));

      const titleMatches =
        olTitleNorm === appleTitleNorm ||
        olTitleNorm.includes(appleTitleNorm) ||
        appleTitleNorm.includes(olTitleNorm);

      return authorMatches && titleMatches;
    });

    if (!match) return appleBook;

    return {
      ...appleBook,
      totalPages: appleBook.totalPages ?? match.totalPages,
      isbn: appleBook.isbn ?? match.isbn,
    };
  });
}

async function searchBrasilApiByIsbn(
  isbn: string
): Promise<ExternalBookResult | null> {
  const response = await fetch(
    `https://brasilapi.com.br/api/isbn/v1/${encodeURIComponent(isbn)}`,
    {
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(5000),
    }
  );

  if (!response.ok) {
    return null;
  }

  const data = (await response.json()) as BrasilApiBookResponse;
  return normalizeBrasilApiResponse(data);
}

async function searchGoogleBooks(query: string): Promise<ExternalBookResult[]> {
  const apiKey = process.env.GOOGLE_BOOKS_API_KEY?.trim();
  if (!apiKey) {
    // Sem API key o Google Books frequentemente retorna HTTP 429; evitar latência desnecessária
    return [];
  }

  const params = new URLSearchParams({
    q: query,
    maxResults: "12",
    printType: "books",
    orderBy: "relevance",
    key: apiKey,
  });

  const response = await fetch(
    `https://www.googleapis.com/books/v1/volumes?${params.toString()}`,
    {
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(5000),
    }
  );

  if (!response.ok) {
    throw new Error(`Google Books HTTP ${response.status}`);
  }

  const data = (await response.json()) as { items?: GoogleBookVolume[] };
  return normalizeGoogleBooksResponse(data.items);
}

async function searchAppleBooks(query: string): Promise<ExternalBookResult[]> {
  const params = new URLSearchParams({
    term: query,
    media: "ebook",
    country: "BR",
    limit: "15",
  });

  const response = await fetch(
    `https://itunes.apple.com/search?${params.toString()}`,
    {
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(5000),
    }
  );

  if (!response.ok) {
    throw new Error(`Apple Books HTTP ${response.status}`);
  }

  const data = (await response.json()) as { results?: AppleBookItem[] };
  return normalizeAppleBooksResponse(data.results).slice(0, 12);
}

async function searchOpenLibrary(query: string): Promise<ExternalBookResult[]> {
  const params = new URLSearchParams({
    q: normalizeTextForMatch(query) || query,
    limit: "12",
    fields:
      "key,title,author_name,isbn,cover_i,number_of_pages_median,first_publish_year,edition_count",
  });

  const response = await fetch(
    `https://openlibrary.org/search.json?${params.toString()}`,
    {
      headers: OPEN_LIBRARY_HEADERS,
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(4500),
    }
  );

  if (!response.ok) {
    throw new Error(`Open Library HTTP ${response.status}`);
  }

  const data = (await response.json()) as { docs?: OpenLibraryDoc[] };
  return normalizeOpenLibraryResponse(data.docs);
}

export interface BookSearchResponse {
  results: ExternalBookResult[];
  provider: BookSearchProvider;
}

export async function searchExternalBooks(
  query: string
): Promise<BookSearchResponse> {
  const isbn = extractIsbnQuery(query);

  if (isbn) {
    try {
      const brasilResult = await searchBrasilApiByIsbn(isbn);
      if (brasilResult) {
        return { results: [brasilResult], provider: "brasilapi" };
      }
    } catch {
      // continua para outros provedores
    }
  }

  // 1. Se houver GOOGLE_BOOKS_API_KEY configurada, prioriza Google Books
  try {
    const googleResults = await searchGoogleBooks(isbn ? `isbn:${isbn}` : query);
    if (googleResults.length > 0) {
      return { results: googleResults, provider: "google" };
    }
  } catch {
    // Fallback para Apple Books + Open Library
  }

  // 2. Modo 100% gratuito sem API key: Apple Books BR + Open Library em paralelo
  const [appleSettled, openLibSettled] = await Promise.allSettled([
    searchAppleBooks(query),
    searchOpenLibrary(query),
  ]);

  const appleResults =
    appleSettled.status === "fulfilled" ? appleSettled.value : [];
  const openLibResults =
    openLibSettled.status === "fulfilled" ? openLibSettled.value : [];

  if (appleResults.length > 0) {
    const enriched = mergeAppleWithOpenLibrary(appleResults, openLibResults);
    return { results: enriched, provider: "apple" };
  }

  if (openLibResults.length > 0) {
    return { results: openLibResults, provider: "openlibrary" };
  }

  return { results: [], provider: "none" };
}

/**
 * Enriquecimento focado executado ao salvar um livro vindo da busca externa
 * quando o resultado ainda não possui número de páginas (ex.: Apple Books).
 */
export async function enrichBookMetadata(input: {
  title: string;
  author: string;
  isbn: string | null;
  totalPages: number | null;
}): Promise<{ totalPages: number | null; isbn: string | null }> {
  if (input.totalPages !== null) {
    return { totalPages: input.totalPages, isbn: input.isbn };
  }

  // 1. Se temos ISBN, BrasilAPI traz contagem exata de páginas da edição brasileira
  if (input.isbn) {
    try {
      const brasilBook = await searchBrasilApiByIsbn(input.isbn);
      if (brasilBook?.totalPages) {
        return {
          totalPages: brasilBook.totalPages,
          isbn: input.isbn,
        };
      }
    } catch {
      // segue para Open Library
    }
  }

  // 2. Consulta focada na Open Library por título principal (sem acentos para melhor recall) + primeiro autor
  try {
    const cleanTitle = normalizeTextForMatch(
      (input.title.split(":")[0] ?? input.title).trim()
    );
    const firstAuthor = normalizeTextForMatch(
      (input.author.split(",")[0] ?? "").trim()
    );

    const params = new URLSearchParams({
      title: cleanTitle || input.title,
      limit: "5",
      fields: "key,title,author_name,number_of_pages_median,isbn,edition_count",
    });

    if (firstAuthor && firstAuthor !== "autor desconhecido") {
      params.set("author", firstAuthor);
    }

    const response = await fetch(
      `https://openlibrary.org/search.json?${params.toString()}`,
      {
        headers: OPEN_LIBRARY_HEADERS,
        signal: AbortSignal.timeout(4000),
      }
    );

    if (response.ok) {
      const data = (await response.json()) as { docs?: OpenLibraryDoc[] };
      const normalized = normalizeOpenLibraryResponse(data.docs);
      const withPages = normalized.find((book) => book.totalPages !== null);

      if (withPages) {
        return {
          totalPages: withPages.totalPages,
          isbn: input.isbn ?? withPages.isbn,
        };
      }
    }
  } catch {
    // Nunca travar o cadastro do livro se o enriquecimento falhar/expirar
  }

  return { totalPages: null, isbn: input.isbn };
}
