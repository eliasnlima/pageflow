import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { ImageResponse } from "next/og";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { cardQuerySchema, resolveCardTheme } from "@/lib/validations/card";
import {
  CARD_DIMENSIONS,
  renderReadingCardElement,
} from "@/server/services/card-renderer";
import { fetchSafeCoverAssets } from "@/server/services/safe-cover";

export const runtime = "nodejs";

type FontSpec = {
  name: string;
  data: ArrayBuffer;
  weight: 400 | 700 | 800;
  style: "normal";
};

let cachedFonts: FontSpec[] | null = null;

function toArrayBuffer(buffer: Buffer): ArrayBuffer {
  const ab = new ArrayBuffer(buffer.byteLength);
  const view = new Uint8Array(ab);
  view.set(buffer);
  return ab;
}

function loadCardFonts(): FontSpec[] {
  if (cachedFonts) return cachedFonts;

  const fontsDir = path.join(process.cwd(), "public", "fonts");
  const candidates: Array<{ file: string; weight: 400 | 700 | 800 }> = [
    { file: "Inter-400.ttf", weight: 400 },
    { file: "Inter-700.ttf", weight: 700 },
    { file: "Inter-800.ttf", weight: 800 },
  ];

  const loaded: FontSpec[] = [];
  for (const item of candidates) {
    const fullPath = path.join(fontsDir, item.file);
    if (fs.existsSync(fullPath)) {
      loaded.push({
        name: "Inter",
        data: toArrayBuffer(fs.readFileSync(fullPath)),
        weight: item.weight,
        style: "normal",
      });
    }
  }

  cachedFonts = loaded;
  return loaded;
}

function slugifyFilename(text: string): string {
  return (
    text
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "leitura"
  );
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const authSession = await auth();
  if (!authSession?.user?.id) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const { id } = await context.params;

  const readingSession = await prisma.readingSession.findFirst({
    where: {
      id,
      userId: authSession.user.id,
    },
    include: {
      book: {
        select: {
          title: true,
          author: true,
          coverUrl: true,
          currentPage: true,
          totalPages: true,
        },
      },
      user: {
        select: {
          name: true,
          handle: true,
          timezone: true,
        },
      },
    },
  });

  if (!readingSession) {
    return NextResponse.json(
      { error: "Sessão não encontrada." },
      { status: 404 }
    );
  }

  const { searchParams } = new URL(request.url);
  const parsed = cardQuerySchema.safeParse({
    template: searchParams.get("template") ?? undefined,
    theme: searchParams.get("theme") ?? undefined,
    showCover: searchParams.get("showCover") ?? undefined,
    showPace: searchParams.get("showPace") ?? undefined,
    showProgress: searchParams.get("showProgress") ?? undefined,
    showNotes: searchParams.get("showNotes") ?? undefined,
    showHandle: searchParams.get("showHandle") ?? undefined,
    download: searchParams.get("download") ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Parâmetros de card inválidos." },
      { status: 400 }
    );
  }

  const options = {
    template: parsed.data.template,
    theme: resolveCardTheme(parsed.data.template, parsed.data.theme),
    showCover: parsed.data.showCover,
    showPace: parsed.data.showPace,
    showProgress: parsed.data.showProgress,
    showNotes: parsed.data.showNotes,
    showHandle: parsed.data.showHandle,
  };

  const needGradient = options.theme === "cover-gradient";
  const needBlur = options.theme === "cover-blur";
  const needCoverAssets = options.showCover || needGradient || needBlur;

  const coverAssets = needCoverAssets
    ? await fetchSafeCoverAssets(readingSession.book.coverUrl, {
        needGradient,
        needBlur,
        isStory: options.template === "story",
      })
    : null;

  const dimensions = CARD_DIMENSIONS[options.template];
  const fonts = loadCardFonts();

  const element = renderReadingCardElement(
    {
      id: readingSession.id,
      title: readingSession.title,
      notes: readingSession.notes,
      startedAt: readingSession.startedAt,
      durationSeconds: readingSession.durationSeconds,
      startPage: readingSession.startPage,
      endPage: readingSession.endPage,
      pagesRead: readingSession.pagesRead,
      book: readingSession.book,
      user: readingSession.user,
      coverDataUri: options.showCover ? (coverAssets?.coverDataUri ?? null) : null,
      coverGradientCss: coverAssets?.gradientCss ?? null,
      blurredBgDataUri: coverAssets?.blurredBgDataUri ?? null,
    },
    options
  );

  const filename = `pageflow-${slugifyFilename(readingSession.book.title)}-${options.template}.png`;
  const headers: Record<string, string> = {
    "Cache-Control": "private, no-store",
  };

  if (parsed.data.download) {
    headers["Content-Disposition"] = `attachment; filename="${filename}"`;
  }

  return new ImageResponse(element, {
    width: dimensions.width,
    height: dimensions.height,
    fonts: fonts.length > 0 ? fonts : undefined,
    headers,
  });
}
