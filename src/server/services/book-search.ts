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

export interface BookSearchResponse {
  results: ExternalBookResult[];
  provider: BookSearchProvider;
  page: number;
  hasMore: boolean;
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

interface OpenLibraryEditionDoc {
  key?: string;
  title?: string;
  isbn?: string[];
  language?: string[];
}

export interface OpenLibraryDoc {
  key?: string;
  title?: string;
  author_name?: string[];
  isbn?: string[];
  cover_i?: number;
  number_of_pages_median?: number;
  first_publish_year?: number;
  edition_count?: number;
  editions?: {
    docs?: OpenLibraryEditionDoc[];
  };
}

interface OpenLibraryWorkMeta {
  book: ExternalBookResult;
  candidateTitles: string[];
  brIsbns: string[];
  otherIsbns: string[];
  medianPages: number | null;
  editionCount: number;
}

interface OpenLibraryBatchEntry {
  title?: string;
  number_of_pages?: number;
  publish_date?: string;
  authors?: Array<{ name?: string }>;
  cover?: {
    large?: string;
    medium?: string;
    small?: string;
  };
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

export const BOOK_SEARCH_PAGE_SIZE = 12;
export const BOOK_SEARCH_MAX_PAGE = 10;

const MIN_VALID_PAGES = 10;
const MAX_VALID_PAGES = 10000;

const OPEN_LIBRARY_HEADERS = {
  "User-Agent": "Pageflow/1.0 (https://pageflow.app)",
  Accept: "application/json",
};

const OPEN_LIBRARY_SEARCH_FIELDS =
  "key,title,author_name,isbn,cover_i,number_of_pages_median,first_publish_year,edition_count,editions,editions.title,editions.isbn,editions.language";

const SUMMARY_NOISE_REGEX =
  /\b(resumo|resumen|summary|study guide|guia de estudo|an[aá]lise completa|fichamento|workbook|livro de exerc[ií]cios)\b/i;

const COLLECTION_TITLE_REGEX =
  /\b(colecao|box|trilogia|tetralogia|kit|omnibus|antologia|todos os livros|serie completa|saga completa|edicao completa|1\s*[-a]\s*[3-9])\b/i;

const EDITION_SUFFIX_REGEX =
  /\b(edicao especial|nova edicao|edicion especial|edicao de colecionador|edicao definitiva|edicao comentada|edicao de luxo|edicao revisada|edicao ampliada|special edition|collector s edition|illustrated edition|edicao ilustrada)\b/g;

const LEADING_ARTICLES = new Set([
  "o",
  "a",
  "os",
  "as",
  "um",
  "uma",
  "the",
  "el",
  "la",
  "los",
  "las",
  "le",
  "les",
]);

const NAME_SUFFIXES = new Set(["jr", "junior", "filho", "neto", "sobrinho", "ii", "iii"]);

export function isValidPageCount(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= MIN_VALID_PAGES &&
    value <= MAX_VALID_PAGES
  );
}

export function isBrazilianIsbn(code: string): boolean {
  const cleaned = code.trim().replace(/[-\s]/g, "");
  return /^978(85|65)\d{8}$/.test(cleaned) || /^85\d{7}[\dXx]$/.test(cleaned);
}

export function normalizeTextForMatch(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const EDITION_SUBTITLE_REGEX =
  /^(?:edi[cç][aãõo]|edici[oó]n|edition|novo cap[ií]tulo|cap[ií]tulo extra|b[oô]nus|um romance|a novel|romance|vol\.?|volume|livro|parte)\b/i;

export function extractCoreTitle(title: string): string {
  const withoutParens = title
    .replace(/\([^)]*\)/g, " ")
    .replace(/\[[^\]]*\]/g, " ");

  // Remove sufixo após ". Edição ..."
  const withoutDotEdition =
    withoutParens
      .split(/\.\s+(?=edi[cç][aãõo]|edici[oó]n|edition|vol\.?|livro|parte)/i)[0]
      ?.trim() ?? withoutParens;

  // Só remove subtítulo após ":", " - ", " — ", " – " quando não for padrão "Série: Título do Livro"
  // (ex.: preserva "Duna: Casa Atreides", mas simplifica "Hábitos Atômicos: um método fácil...")
  const colonParts = withoutDotEdition.split(/\s*(?::|—|–|\s-\s)\s*/);
  let mainSegment = withoutDotEdition;
  if (colonParts.length >= 2) {
    const prefix = colonParts[0]?.trim() ?? "";
    const subtitle = colonParts.slice(1).join(" ").trim();
    const prefixWords = normalizeTextForMatch(prefix).split(" ").filter(Boolean);
    const subtitleWords = normalizeTextForMatch(subtitle).split(" ").filter(Boolean);

    const shouldStripSubtitle =
      prefixWords.length >= 3 ||
      subtitleWords.length >= 4 ||
      EDITION_SUBTITLE_REGEX.test(subtitle);

    if (shouldStripSubtitle && prefixWords.length > 0) {
      mainSegment = prefix;
    }
  }

  return normalizeTextForMatch(mainSegment)
    .replace(EDITION_SUFFIX_REGEX, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function stripLeadingArticle(normalized: string): string {
  const parts = normalized.split(" ").filter(Boolean);
  if (parts.length > 1 && parts[0] && LEADING_ARTICLES.has(parts[0])) {
    return parts.slice(1).join(" ");
  }
  return normalized;
}

function extractVolumeMarkers(title: string): string[] {
  const norm = normalizeTextForMatch(title);
  const markers: string[] = [];

  const explicitMatches = norm.matchAll(
    /\b(?:vol|volume|livro|parte|tomo|book|part)\s*(\d+|[ivx]{1,4})\b/g
  );
  for (const match of explicitMatches) {
    if (match[1]) markers.push(match[1]);
  }

  return markers;
}

function isCollectionTitle(title: string): boolean {
  return COLLECTION_TITLE_REGEX.test(normalizeTextForMatch(title));
}

interface ParsedAuthorName {
  firstName: string | null;
  lastName: string;
}

function parseAuthorSegments(author: string): ParsedAuthorName[] {
  if (!author) return [];
  const segments = author
    .split(/[,;&/]|\s+\be\b\s+|\s+\band\b\s+/i)
    .map((segment) => normalizeTextForMatch(segment))
    .filter((segment) => segment && segment !== "autor desconhecido");

  const parsed: ParsedAuthorName[] = [];

  for (const segment of segments) {
    const words = segment.split(" ").filter(Boolean);
    if (words.length === 0) continue;

    let lastIdx = words.length - 1;
    if (lastIdx > 0 && NAME_SUFFIXES.has(words[lastIdx]!)) {
      lastIdx--;
    }

    const lastName = words[lastIdx];
    if (!lastName || lastName.length < 3) continue;

    const firstName = lastIdx > 0 ? (words[0] ?? null) : null;
    parsed.push({ firstName, lastName });
  }

  return parsed;
}

function firstNamesCompatible(a: string | null, b: string | null): boolean {
  if (!a || !b) return true;
  if (a === b) return true;
  // Permite iniciais: "j" casa com "joanne" ou "j"
  if (a.length === 1 || b.length === 1) {
    return a[0] === b[0];
  }
  return false;
}

export function extractAuthorLastNames(author: string): string[] {
  return [...new Set(parseAuthorSegments(author).map((p) => p.lastName))];
}

export function authorsMatch(authorA: string, authorB: string): boolean {
  const segsA = parseAuthorSegments(authorA);
  const segsB = parseAuthorSegments(authorB);
  if (segsA.length === 0 || segsB.length === 0) return false;

  for (const a of segsA) {
    for (const b of segsB) {
      if (a.lastName === b.lastName && firstNamesCompatible(a.firstName, b.firstName)) {
        return true;
      }
    }
  }

  return false;
}

export function titlesMatchStrictly(titleA: string, titleB: string): boolean {
  if (isCollectionTitle(titleA) !== isCollectionTitle(titleB)) {
    return false;
  }

  if (SUMMARY_NOISE_REGEX.test(titleA) !== SUMMARY_NOISE_REGEX.test(titleB)) {
    return false;
  }

  const volA = extractVolumeMarkers(titleA);
  const volB = extractVolumeMarkers(titleB);
  if (volA.length > 0 && volB.length > 0) {
    const sharesVol = volA.some((v) => volB.includes(v));
    if (!sharesVol) return false;
  }

  const fullA = normalizeTextForMatch(titleA);
  const fullB = normalizeTextForMatch(titleB);
  if (!fullA || !fullB) return false;
  if (fullA === fullB) return true;

  const coreA = extractCoreTitle(titleA);
  const coreB = extractCoreTitle(titleB);
  if (!coreA || !coreB) return false;
  if (coreA === coreB) return true;

  const noArticleA = stripLeadingArticle(coreA);
  const noArticleB = stripLeadingArticle(coreB);
  if (noArticleA && noArticleA === noArticleB) return true;

  // Similaridade de tokens apenas para títulos com >= 2 palavras relevantes
  // (impede "Duna" de casar com "Messias de Duna")
  const tokensA = noArticleA.split(" ").filter((t) => t.length >= 2);
  const tokensB = noArticleB.split(" ").filter((t) => t.length >= 2);
  if (tokensA.length < 2 || tokensB.length < 2) {
    return false;
  }

  const setA = new Set(tokensA);
  const setB = new Set(tokensB);
  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) intersection++;
  }

  const union = new Set([...setA, ...setB]).size;
  return union > 0 && intersection / union >= 0.8;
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

function buildDedupeKey(title: string, author: string): string {
  const core = stripLeadingArticle(extractCoreTitle(title)) || normalizeTextForMatch(title);
  const firstAuthor = extractAuthorLastNames(author)[0] ?? normalizeTextForMatch(author);
  return `${core}::${firstAuthor}`;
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

    const pages = isValidPageCount(info.pageCount) ? info.pageCount : null;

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

    const dedupeKey = `${extractCoreTitle(title) || normalizeTextForMatch(title)}::${normalizeTextForMatch(author)}`;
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

function parseOpenLibraryWorks(docs: OpenLibraryDoc[] | undefined): OpenLibraryWorkMeta[] {
  if (!Array.isArray(docs)) return [];

  const sorted = [...docs].sort(
    (a, b) => (b.edition_count ?? 0) - (a.edition_count ?? 0)
  );

  const works: OpenLibraryWorkMeta[] = [];

  for (const doc of sorted) {
    if (!doc.key || !doc.title) continue;

    const editionDocs = doc.editions?.docs ?? [];
    const candidateTitlesSet = new Set<string>([doc.title.trim()]);
    let preferredPtTitle: string | null = null;

    const brIsbnsSet = new Set<string>();
    const otherIsbnsSet = new Set<string>();

    for (const edition of editionDocs) {
      if (edition.title?.trim()) {
        const cleanEdTitle = edition.title.trim();
        candidateTitlesSet.add(cleanEdTitle);
        if (
          !preferredPtTitle &&
          edition.language?.some((lang) => lang === "por" || lang === "/languages/por")
        ) {
          preferredPtTitle = cleanEdTitle;
        }
      }
      for (const code of edition.isbn ?? []) {
        const cleaned = code.trim().replace(/[-\s]/g, "");
        if (isBrazilianIsbn(cleaned)) {
          brIsbnsSet.add(cleaned);
        } else if (/^\d{13}$/.test(cleaned)) {
          otherIsbnsSet.add(cleaned);
        }
      }
    }

    for (const code of doc.isbn ?? []) {
      const cleaned = code.trim().replace(/[-\s]/g, "");
      if (isBrazilianIsbn(cleaned)) {
        brIsbnsSet.add(cleaned);
      } else if (/^\d{13}$/.test(cleaned) && otherIsbnsSet.size < 4) {
        otherIsbnsSet.add(cleaned);
      }
    }

    const brIsbns = [...brIsbnsSet];
    const otherIsbns = [...otherIsbnsSet];
    const primaryIsbn = brIsbns[0] ?? otherIsbns[0] ?? doc.isbn?.[0] ?? null;

    const coverUrl =
      typeof doc.cover_i === "number"
        ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg`
        : null;

    const medianPages = isValidPageCount(doc.number_of_pages_median)
      ? doc.number_of_pages_median
      : null;

    const displayTitle = preferredPtTitle ?? editionDocs[0]?.title?.trim() ?? doc.title.trim();

    works.push({
      book: {
        externalId: `openlib:${doc.key}`,
        source: "openlibrary",
        title: displayTitle,
        author: doc.author_name?.length
          ? doc.author_name.slice(0, 3).join(", ")
          : "Autor desconhecido",
        isbn: primaryIsbn,
        coverUrl,
        totalPages: medianPages,
        publishedYear: doc.first_publish_year
          ? String(doc.first_publish_year)
          : null,
      },
      candidateTitles: [...candidateTitlesSet],
      brIsbns,
      otherIsbns,
      medianPages,
      editionCount: doc.edition_count ?? 0,
    });
  }

  return works;
}

export function normalizeOpenLibraryResponse(
  docs: OpenLibraryDoc[] | undefined
): ExternalBookResult[] {
  return parseOpenLibraryWorks(docs).map((work) => work.book);
}

export function normalizeBrasilApiResponse(
  data: BrasilApiBookResponse | null | undefined
): ExternalBookResult | null {
  if (!data?.title || !data.isbn) return null;

  const pages = isValidPageCount(data.page_count) ? data.page_count : null;

  return {
    externalId: `brasilapi:${data.isbn}`,
    source: "brasilapi",
    title: data.title.trim(),
    author: data.authors?.length
      ? data.authors.join(", ")
      : "Autor desconhecido",
    isbn: data.isbn,
    coverUrl: data.cover_url
      ? data.cover_url.replace(/^http:\/\//i, "https://")
      : null,
    totalPages: pages,
    publishedYear: data.year ? String(data.year) : null,
  };
}

function findStrictOpenLibraryMatch(
  book: Pick<ExternalBookResult, "title" | "author">,
  works: OpenLibraryWorkMeta[]
): OpenLibraryWorkMeta | null {
  for (const work of works) {
    if (!authorsMatch(book.author, work.book.author)) continue;
    const titleMatched = work.candidateTitles.some((candidate) =>
      titlesMatchStrictly(book.title, candidate)
    );
    if (titleMatched) {
      return work;
    }
  }
  return null;
}

/**
 * Cruza resultados da Apple Books (capas ótimas, sem páginas) com resultados da Open Library
 * com correspondência estrita de título (incluindo edições em PT-BR) e sobrenome do autor.
 */
export function mergeAppleWithOpenLibrary(
  appleResults: ExternalBookResult[],
  openLibResults: ExternalBookResult[],
  editionPagesByIsbn?: Map<string, number>
): ExternalBookResult[] {
  if (openLibResults.length === 0 && !editionPagesByIsbn?.size) {
    return appleResults;
  }

  const works: OpenLibraryWorkMeta[] = openLibResults.map((book) => ({
    book,
    candidateTitles: [book.title],
    brIsbns: book.isbn && isBrazilianIsbn(book.isbn) ? [book.isbn] : [],
    otherIsbns: book.isbn && !isBrazilianIsbn(book.isbn) ? [book.isbn] : [],
    medianPages: book.totalPages,
    editionCount: 0,
  }));

  return applyWorkMatchesAndEditionPages(appleResults, works, editionPagesByIsbn);
}

function applyWorkMatchesAndEditionPages(
  books: ExternalBookResult[],
  works: OpenLibraryWorkMeta[],
  editionPagesByIsbn?: Map<string, number>
): ExternalBookResult[] {
  return books.map((book) => {
    const match = findStrictOpenLibraryMatch(book, works);

    const candidateBrIsbns: string[] = [];
    if (book.isbn && isBrazilianIsbn(book.isbn)) {
      candidateBrIsbns.push(book.isbn);
    }
    if (match) {
      for (const isbn of match.brIsbns) {
        if (!candidateBrIsbns.includes(isbn)) {
          candidateBrIsbns.push(isbn);
        }
      }
    }

    const candidateOtherIsbns: string[] = [];
    if (book.isbn && !isBrazilianIsbn(book.isbn)) {
      candidateOtherIsbns.push(book.isbn);
    }
    if (match) {
      for (const isbn of match.otherIsbns) {
        if (!candidateOtherIsbns.includes(isbn)) {
          candidateOtherIsbns.push(isbn);
        }
      }
    }

    // Prioridade 1: páginas exatas de uma edição brasileira (ISBN 97885 / 97865)
    let resolvedPages: number | null = null;
    let resolvedIsbn: string | null = book.isbn;

    if (editionPagesByIsbn && editionPagesByIsbn.size > 0) {
      for (const brIsbn of candidateBrIsbns) {
        const exact = editionPagesByIsbn.get(brIsbn);
        if (isValidPageCount(exact)) {
          resolvedPages = exact;
          resolvedIsbn = brIsbn;
          break;
        }
      }

      // Prioridade 2: páginas exatas de ISBN de edição não-BR (ex.: capa da Apple)
      if (resolvedPages === null) {
        for (const otherIsbn of candidateOtherIsbns) {
          const exact = editionPagesByIsbn.get(otherIsbn);
          if (isValidPageCount(exact)) {
            resolvedPages = exact;
            resolvedIsbn = resolvedIsbn ?? otherIsbn;
            break;
          }
        }
      }
    }

    // Prioridade 3: páginas já vindas do provedor (ex.: Google/BrasilAPI) ou mediana estrita
    if (resolvedPages === null) {
      resolvedPages = book.totalPages ?? match?.medianPages ?? null;
    }

    if (!resolvedIsbn) {
      resolvedIsbn = candidateBrIsbns[0] ?? match?.book.isbn ?? null;
    }

    return {
      ...book,
      totalPages: resolvedPages,
      isbn: resolvedIsbn,
    };
  });
}

async function fetchOpenLibraryBatchEntries(
  isbns: string[],
  timeoutMs = 4000
): Promise<Map<string, OpenLibraryBatchEntry>> {
  const result = new Map<string, OpenLibraryBatchEntry>();
  const unique = [...new Set(isbns.map((i) => i.trim().replace(/[-\s]/g, "")).filter(Boolean))].slice(
    0,
    25
  );
  if (unique.length === 0) return result;

  try {
    const bibkeys = unique.map((isbn) => `ISBN:${isbn}`).join(",");
    const response = await fetch(
      `https://openlibrary.org/api/books?bibkeys=${encodeURIComponent(bibkeys)}&format=json&jscmd=data`,
      {
        headers: OPEN_LIBRARY_HEADERS,
        next: { revalidate: 3600 },
        signal: AbortSignal.timeout(timeoutMs),
      }
    );

    if (!response.ok) return result;

    const data = (await response.json()) as Record<string, OpenLibraryBatchEntry>;
    for (const [key, entry] of Object.entries(data)) {
      const isbn = key.replace(/^ISBN:/i, "");
      if (isbn && entry) {
        result.set(isbn, entry);
      }
    }
  } catch {
    // Nunca travar a busca se o batch expirar
  }

  return result;
}

async function fetchOpenLibraryBatchPages(
  isbns: string[],
  timeoutMs = 4000
): Promise<Map<string, number>> {
  const entries = await fetchOpenLibraryBatchEntries(isbns, timeoutMs);
  const pagesMap = new Map<string, number>();

  for (const [isbn, entry] of entries) {
    if (isValidPageCount(entry.number_of_pages)) {
      pagesMap.set(isbn, entry.number_of_pages);
    }
  }

  return pagesMap;
}

async function searchBrasilApiByIsbn(
  isbn: string,
  timeoutMs = 3500
): Promise<ExternalBookResult | null> {
  const response = await fetch(
    `https://brasilapi.com.br/api/isbn/v1/${encodeURIComponent(isbn)}`,
    {
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(timeoutMs),
    }
  );

  if (!response.ok) {
    return null;
  }

  const data = (await response.json()) as BrasilApiBookResponse;
  return normalizeBrasilApiResponse(data);
}

async function searchGoogleBooks(
  query: string,
  page: number
): Promise<{ results: ExternalBookResult[]; hasMore: boolean }> {
  const apiKey = process.env.GOOGLE_BOOKS_API_KEY?.trim();
  if (!apiKey) {
    return { results: [], hasMore: false };
  }

  const startIndex = (page - 1) * BOOK_SEARCH_PAGE_SIZE;
  const params = new URLSearchParams({
    q: query,
    startIndex: String(startIndex),
    maxResults: String(BOOK_SEARCH_PAGE_SIZE),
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

  const data = (await response.json()) as {
    items?: GoogleBookVolume[];
    totalItems?: number;
  };
  const results = normalizeGoogleBooksResponse(data.items);
  const totalItems = data.totalItems ?? 0;
  const hasMore =
    results.length > 0 &&
    startIndex + results.length < totalItems &&
    page < BOOK_SEARCH_MAX_PAGE;

  return { results, hasMore };
}

async function searchAppleBooksAll(query: string): Promise<ExternalBookResult[]> {
  const params = new URLSearchParams({
    term: query,
    media: "ebook",
    country: "BR",
    limit: "100",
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
  return normalizeAppleBooksResponse(data.results);
}

async function searchOpenLibraryWorks(
  query: string,
  options: { limit?: number; offset?: number; timeoutMs?: number } = {}
): Promise<{ works: OpenLibraryWorkMeta[]; numFound: number }> {
  const limit = options.limit ?? 20;
  const offset = options.offset ?? 0;
  const params = new URLSearchParams({
    q: normalizeTextForMatch(query) || query,
    limit: String(limit),
    offset: String(offset),
    fields: OPEN_LIBRARY_SEARCH_FIELDS,
  });

  const response = await fetch(
    `https://openlibrary.org/search.json?${params.toString()}`,
    {
      headers: OPEN_LIBRARY_HEADERS,
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(options.timeoutMs ?? 5500),
    }
  );

  if (!response.ok) {
    throw new Error(`Open Library HTTP ${response.status}`);
  }

  const data = (await response.json()) as {
    docs?: OpenLibraryDoc[];
    numFound?: number;
  };
  return {
    works: parseOpenLibraryWorks(data.docs),
    numFound: data.numFound ?? 0,
  };
}

async function searchOpenLibraryFocusedWork(
  title: string,
  author: string,
  timeoutMs = 4500
): Promise<OpenLibraryWorkMeta | null> {
  try {
    const coreTitle = extractCoreTitle(title);
    const authorLastNames = extractAuthorLastNames(author);

    if (!coreTitle) return null;

    // Usa parâmetro `q` (em vez de `title`) para pesquisar também títulos traduzidos em PT-BR nas edições
    const qText = authorLastNames[0]
      ? `${coreTitle} ${authorLastNames[0]}`
      : coreTitle;

    const params = new URLSearchParams({
      q: qText,
      limit: "4",
      fields: OPEN_LIBRARY_SEARCH_FIELDS,
    });

    const response = await fetch(
      `https://openlibrary.org/search.json?${params.toString()}`,
      {
        headers: OPEN_LIBRARY_HEADERS,
        next: { revalidate: 3600 },
        signal: AbortSignal.timeout(timeoutMs),
      }
    );

    if (!response.ok) return null;

    const data = (await response.json()) as { docs?: OpenLibraryDoc[] };
    const works = parseOpenLibraryWorks(data.docs);
    return findStrictOpenLibraryMatch({ title, author }, works);
  } catch {
    return null;
  }
}

/**
 * Enriquece um lote pequeno de resultados (máx. 12 itens da página atual)
 * com contagem exata de páginas da edição brasileira via Open Library Batch + BrasilAPI.
 */
async function enrichPageResultsWithExactPages(
  pageItems: ExternalBookResult[],
  initialWorks: OpenLibraryWorkMeta[]
): Promise<ExternalBookResult[]> {
  if (pageItems.length === 0) return [];

  const worksPool: OpenLibraryWorkMeta[] = [...initialWorks];

  // 1. Para livros da Apple na página atual que não casaram na busca ampla, faz até 6 buscas focadas em paralelo
  const unmatchedForFocused = pageItems
    .filter(
      (item) =>
        item.source === "apple" &&
        item.totalPages === null &&
        !SUMMARY_NOISE_REGEX.test(item.title) &&
        !isCollectionTitle(item.title) &&
        item.author !== "Autor desconhecido" &&
        !findStrictOpenLibraryMatch(item, worksPool)
    )
    .slice(0, 6);

  if (unmatchedForFocused.length > 0) {
    const focusedSettled = await Promise.allSettled(
      unmatchedForFocused.map((item) =>
        searchOpenLibraryFocusedWork(item.title, item.author, 3800)
      )
    );
    for (const settled of focusedSettled) {
      if (settled.status === "fulfilled" && settled.value) {
        worksPool.push(settled.value);
      }
    }
  }

  // 2. Coleta ISBNs prioritários (até 3 ISBNs brasileiros por livro + ISBN próprio do livro)
  const isbnsToResolve = new Set<string>();
  const matchedWorksByExternalId = new Map<string, OpenLibraryWorkMeta>();

  for (const item of pageItems) {
    if (item.isbn) {
      isbnsToResolve.add(item.isbn);
    }

    const match =
      item.source === "openlibrary"
        ? worksPool.find((w) => w.book.externalId === item.externalId) ?? null
        : findStrictOpenLibraryMatch(item, worksPool);

    if (match) {
      matchedWorksByExternalId.set(item.externalId, match);
      for (const brIsbn of match.brIsbns.slice(0, 3)) {
        isbnsToResolve.add(brIsbn);
      }
      if (match.brIsbns.length === 0 && match.otherIsbns[0]) {
        isbnsToResolve.add(match.otherIsbns[0]);
      }
    }
  }

  // 3. Única chamada em lote na Open Library Books API (retorna páginas exatas das edições BR)
  const exactPagesMap = await fetchOpenLibraryBatchPages([...isbnsToResolve], 3200);

  // 4. Backup rápido via BrasilAPI (até 3 ISBNs BR que não tiveram páginas no batch)
  const missingBrIsbns: string[] = [];
  for (const item of pageItems) {
    const match = matchedWorksByExternalId.get(item.externalId);
    const brCandidates = [
      ...(item.isbn && isBrazilianIsbn(item.isbn) ? [item.isbn] : []),
      ...(match?.brIsbns ?? []),
    ];
    const hasExactBr = brCandidates.some((code) => exactPagesMap.has(code));
    if (!hasExactBr && brCandidates[0] && !missingBrIsbns.includes(brCandidates[0])) {
      missingBrIsbns.push(brCandidates[0]);
    }
  }

  if (missingBrIsbns.length > 0) {
    const brasilSettled = await Promise.allSettled(
      missingBrIsbns.slice(0, 3).map((code) => searchBrasilApiByIsbn(code, 1500))
    );
    for (const settled of brasilSettled) {
      if (
        settled.status === "fulfilled" &&
        settled.value?.isbn &&
        isValidPageCount(settled.value.totalPages)
      ) {
        exactPagesMap.set(settled.value.isbn, settled.value.totalPages);
      }
    }
  }

  // 5. Aplica o resultado final respeitando a hierarquia: Edição BR exata > Edição exata > Mediana estrita
  return pageItems.map((item) => {
    const match = matchedWorksByExternalId.get(item.externalId) ?? null;

    if (item.source === "openlibrary" && match) {
      for (const brIsbn of match.brIsbns) {
        const exact = exactPagesMap.get(brIsbn);
        if (isValidPageCount(exact)) {
          return { ...item, totalPages: exact, isbn: brIsbn };
        }
      }
      if (item.isbn) {
        const exact = exactPagesMap.get(item.isbn);
        if (isValidPageCount(exact)) {
          return { ...item, totalPages: exact };
        }
      }
      return item;
    }

    return applyWorkMatchesAndEditionPages([item], match ? [match] : [], exactPagesMap)[0] ?? item;
  });
}

export async function searchExternalBooks(
  query: string,
  rawPage = 1
): Promise<BookSearchResponse> {
  const page = Math.max(1, Math.min(BOOK_SEARCH_MAX_PAGE, Math.trunc(rawPage) || 1));
  const isbn = extractIsbnQuery(query);

  if (isbn) {
    if (page > 1) {
      return { results: [], provider: "none", page, hasMore: false };
    }

    const [brasilSettled, olBatchSettled] = await Promise.allSettled([
      searchBrasilApiByIsbn(isbn, 4500),
      fetchOpenLibraryBatchEntries([isbn], 4500),
    ]);

    const brasilResult =
      brasilSettled.status === "fulfilled" ? brasilSettled.value : null;
    const olEntry =
      olBatchSettled.status === "fulfilled"
        ? olBatchSettled.value.get(isbn) ?? null
        : null;
    const olExactPages = isValidPageCount(olEntry?.number_of_pages)
      ? olEntry.number_of_pages
      : null;

    if (brasilResult) {
      return {
        results: [
          {
            ...brasilResult,
            totalPages: brasilResult.totalPages ?? olExactPages,
            coverUrl:
              brasilResult.coverUrl ??
              olEntry?.cover?.large ??
              olEntry?.cover?.medium ??
              null,
          },
        ],
        provider: "brasilapi",
        page: 1,
        hasMore: false,
      };
    }

    if (olEntry?.title) {
      return {
        results: [
          {
            externalId: `openlib:isbn:${isbn}`,
            source: "openlibrary",
            title: olEntry.title.trim(),
            author:
              olEntry.authors?.map((a) => a.name).filter(Boolean).join(", ") ||
              "Autor desconhecido",
            isbn,
            coverUrl: olEntry.cover?.large ?? olEntry.cover?.medium ?? null,
            totalPages: olExactPages,
            publishedYear: olEntry.publish_date?.match(/\d{4}/)?.[0] ?? null,
          },
        ],
        provider: "openlibrary",
        page: 1,
        hasMore: false,
      };
    }
  }

  // 1. Se houver GOOGLE_BOOKS_API_KEY configurada, prioriza Google Books com paginação
  try {
    const google = await searchGoogleBooks(isbn ? `isbn:${isbn}` : query, page);
    if (google.results.length > 0) {
      const missingPagesIsbns = google.results
        .filter((b) => b.totalPages === null && b.isbn)
        .map((b) => b.isbn!);
      const batchPages =
        missingPagesIsbns.length > 0
          ? await fetchOpenLibraryBatchPages(missingPagesIsbns, 3000)
          : new Map<string, number>();

      const enrichedGoogle = google.results.map((book) => ({
        ...book,
        totalPages:
          book.totalPages ?? (book.isbn ? batchPages.get(book.isbn) ?? null : null),
      }));

      return {
        results: enrichedGoogle,
        provider: "google",
        page,
        hasMore: google.hasMore,
      };
    }
  } catch {
    // Fallback para Apple Books + Open Library
  }

  // 2. Modo 100% gratuito sem API key: Apple Books BR (paginado em fatias) + Open Library paginada
  const start = (page - 1) * BOOK_SEARCH_PAGE_SIZE;

  const [appleSettled, olInitialSettled] = await Promise.allSettled([
    searchAppleBooksAll(query),
    searchOpenLibraryWorks(query, {
      limit: 15,
      offset: 0,
      timeoutMs: 4200,
    }),
  ]);

  const appleAll = appleSettled.status === "fulfilled" ? appleSettled.value : [];
  const olInitial =
    olInitialSettled.status === "fulfilled"
      ? olInitialSettled.value
      : { works: [], numFound: 0 };

  const appleSlice = appleAll.slice(start, start + BOOK_SEARCH_PAGE_SIZE);

  // Caso A: Ainda temos resultados da Apple nesta página
  if (appleSlice.length > 0) {
    let combined: ExternalBookResult[] = [...appleSlice];
    const worksForEnrichment: OpenLibraryWorkMeta[] = [...olInitial.works];
    let olConsumedCount = 0;

    // Se a última fatia da Apple veio parcial (< 12), completa com resultados inéditos da Open Library
    if (combined.length < BOOK_SEARCH_PAGE_SIZE && olInitial.works.length > 0) {
      const seenKeys = new Set(appleAll.map((b) => buildDedupeKey(b.title, b.author)));
      for (const work of olInitial.works) {
        if (combined.length >= BOOK_SEARCH_PAGE_SIZE) break;
        const alreadyInApple =
          seenKeys.has(buildDedupeKey(work.book.title, work.book.author)) ||
          appleAll.some(
            (a) =>
              authorsMatch(a.author, work.book.author) &&
              work.candidateTitles.some((t) => titlesMatchStrictly(a.title, t))
          );
        if (!alreadyInApple) {
          combined.push(work.book);
          olConsumedCount++;
        }
      }
    }

    combined = await enrichPageResultsWithExactPages(combined, worksForEnrichment);

    const appleHasMore = start + BOOK_SEARCH_PAGE_SIZE < appleAll.length;
    const openLibHasMore = olInitial.numFound > olConsumedCount + appleAll.length;
    const hasMore =
      (appleHasMore || openLibHasMore) && page < BOOK_SEARCH_MAX_PAGE;

    return {
      results: combined,
      provider: "apple",
      page,
      hasMore,
    };
  }

  // Caso B: Apple já esgotou (ou retornou 0) → paginação direta na Open Library
  const olOffset = Math.max(0, start - appleAll.length);
  const olPageData =
    olOffset === 0
      ? olInitial
      : await searchOpenLibraryWorks(query, {
          limit: BOOK_SEARCH_PAGE_SIZE + 8,
          offset: olOffset,
          timeoutMs: 5500,
        }).catch(() => ({ works: [], numFound: 0 }));

  const appleKeys = new Set(appleAll.map((b) => buildDedupeKey(b.title, b.author)));
  const filteredWorks = olPageData.works.filter((work) => {
    if (appleAll.length === 0) return true;
    if (appleKeys.has(buildDedupeKey(work.book.title, work.book.author))) {
      return false;
    }
    return !appleAll.some(
      (a) =>
        authorsMatch(a.author, work.book.author) &&
        work.candidateTitles.some((t) => titlesMatchStrictly(a.title, t))
    );
  });

  const pageSlice = filteredWorks
    .slice(0, BOOK_SEARCH_PAGE_SIZE)
    .map((work) => work.book);

  if (pageSlice.length > 0) {
    const enrichedOl = await enrichPageResultsWithExactPages(
      pageSlice,
      filteredWorks
    );
    const hasMore =
      olOffset + BOOK_SEARCH_PAGE_SIZE < olPageData.numFound &&
      page < BOOK_SEARCH_MAX_PAGE;

    return {
      results: enrichedOl,
      provider: "openlibrary",
      page,
      hasMore,
    };
  }

  return { results: [], provider: "none", page, hasMore: false };
}

/**
 * Enriquecimento focado executado ao salvar um livro vindo da busca externa
 * quando o resultado ainda não possui número de páginas.
 * Se totalPages já foi informado (pela busca ou ajustado pelo usuário), é preservado.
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

  // 1. Se temos ISBN, consulta Open Library Batch + BrasilAPI em paralelo
  if (input.isbn) {
    const [olPagesSettled, brasilSettled] = await Promise.allSettled([
      fetchOpenLibraryBatchPages([input.isbn], 3000),
      searchBrasilApiByIsbn(input.isbn, 3000),
    ]);

    const olPages =
      olPagesSettled.status === "fulfilled"
        ? olPagesSettled.value.get(input.isbn) ?? null
        : null;
    const brasilPages =
      brasilSettled.status === "fulfilled"
        ? brasilSettled.value?.totalPages ?? null
        : null;

    const exact = isValidPageCount(olPages)
      ? olPages
      : isValidPageCount(brasilPages)
        ? brasilPages
        : null;

    if (exact !== null) {
      return { totalPages: exact, isbn: input.isbn };
    }
  }

  // 2. Consulta focada na Open Library com correspondência estrita e resolução de ISBN brasileiro
  const match = await searchOpenLibraryFocusedWork(
    input.title,
    input.author,
    3500
  );

  if (match) {
    const candidateIsbns = [...match.brIsbns.slice(0, 3), ...match.otherIsbns.slice(0, 1)];
    if (candidateIsbns.length > 0) {
      const exactPagesMap = await fetchOpenLibraryBatchPages(candidateIsbns, 3000);
      for (const brIsbn of match.brIsbns) {
        const exact = exactPagesMap.get(brIsbn);
        if (isValidPageCount(exact)) {
          return { totalPages: exact, isbn: brIsbn };
        }
      }
      if (match.brIsbns[0]) {
        try {
          const brasil = await searchBrasilApiByIsbn(match.brIsbns[0], 2500);
          if (brasil?.totalPages) {
            return { totalPages: brasil.totalPages, isbn: match.brIsbns[0] };
          }
        } catch {
          // segue para fallback
        }
      }
    }

    if (match.medianPages !== null) {
      return {
        totalPages: match.medianPages,
        isbn: input.isbn ?? match.brIsbns[0] ?? match.book.isbn,
      };
    }
  }

  return { totalPages: null, isbn: input.isbn };
}
