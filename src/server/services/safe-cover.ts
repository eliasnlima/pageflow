import sharp from "sharp";

/**
 * Carregador seguro de capas + extração de gradiente estilo Instagram Stories e blur gaussiano real.
 * Protege o servidor contra SSRF via allowlist de domínios.
 */

const ALLOWED_EXACT_HOSTS = new Set([
  "books.google.com",
  "books.googleusercontent.com",
  "covers.openlibrary.org",
]);

const ALLOWED_SUFFIX_HOSTS = [".mzstatic.com"];

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/gif",
  "image/webp",
]);

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

export interface CoverAssets {
  coverDataUri: string;
  gradientCss: string | null;
  blurredBgDataUri: string | null;
}

export function isAllowedCoverUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return false;
    }

    const host = parsed.hostname.toLowerCase();
    if (ALLOWED_EXACT_HOSTS.has(host)) {
      return true;
    }

    return ALLOWED_SUFFIX_HOSTS.some((suffix) => host.endsWith(suffix));
  } catch {
    return false;
  }
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

/**
 * Ajusta uma cor RGB extraída para um tom rico com contraste seguro para texto branco,
 * preservando o matiz original da capa (estilo gradiente automático do Instagram Stories).
 */
function tuneRgbForBackdrop(
  r: number,
  g: number,
  b: number,
  targetMaxLuminance: number
): [number, number, number] {
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;

  // Dá leve reforço de saturação para evitar gradientes cinzentos lavados
  const avg = (r + g + b) / 3;
  let nr = avg + (r - avg) * 1.25;
  let ng = avg + (g - avg) * 1.25;
  let nb = avg + (b - avg) * 1.25;

  if (lum > targetMaxLuminance && lum > 0) {
    const factor = targetMaxLuminance / lum;
    nr *= factor;
    ng *= factor;
    nb *= factor;
  } else if (lum < 26) {
    // Evita preto absoluto sem personalidade quando a capa é muito escura
    nr += 18;
    ng += 16;
    nb += 22;
  }

  return [clampByte(nr), clampByte(ng), clampByte(nb)];
}

/**
 * Calcula gradiente linear (topo -> base) a partir de um buffer RGB raw (3 canais).
 * Pixels mais saturados têm peso maior, reproduzindo o estilo do Instagram ao republicar Stories.
 */
export function extractInstagramGradientFromRawRgb(
  raw: Uint8Array,
  width: number,
  height: number
): string {
  const halfY = Math.max(1, Math.floor(height / 2));

  const averageRegion = (startY: number, endY: number) => {
    let rSum = 0;
    let gSum = 0;
    let bSum = 0;
    let weightSum = 0;

    for (let y = startY; y < endY; y++) {
      for (let x = 0; x < width; x++) {
        const idx = (y * width + x) * 3;
        const r = raw[idx] ?? 0;
        const g = raw[idx + 1] ?? 0;
        const b = raw[idx + 2] ?? 0;

        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        const chroma = max - min;
        const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;

        // Penaliza pixels quase totalmente brancos ou quase pretos, priorizando cores vivas da capa
        const extremePenalty = lum > 238 || lum < 16 ? 0.25 : 1;
        const weight = (1 + (chroma / 255) * 3.5) * extremePenalty;

        rSum += r * weight;
        gSum += g * weight;
        bSum += b * weight;
        weightSum += weight;
      }
    }

    if (weightSum <= 0) {
      return [28, 28, 34] as [number, number, number];
    }

    return [rSum / weightSum, gSum / weightSum, bSum / weightSum] as [
      number,
      number,
      number,
    ];
  };

  const [tr, tg, tb] = averageRegion(0, halfY);
  const [br, bg, bb] = averageRegion(halfY, height);

  const [topR, topG, topB] = tuneRgbForBackdrop(tr, tg, tb, 138);
  const [botR, botG, botB] = tuneRgbForBackdrop(br, bg, bb, 88);

  return `linear-gradient(162deg, rgb(${topR}, ${topG}, ${topB}) 0%, rgb(${botR}, ${botG}, ${botB}) 100%)`;
}

async function fetchSafeCoverBuffer(
  coverUrl: string | null | undefined
): Promise<{ buffer: Buffer; mime: string } | null> {
  if (!coverUrl || !isAllowedCoverUrl(coverUrl)) {
    return null;
  }

  try {
    const response = await fetch(coverUrl, {
      signal: AbortSignal.timeout(3500),
      headers: {
        "User-Agent": "Pageflow/1.0",
      },
    });

    if (!response.ok) {
      return null;
    }

    const rawContentType =
      response.headers
        .get("content-type")
        ?.split(";")[0]
        ?.trim()
        .toLowerCase() ?? "";

    if (!ALLOWED_MIME_TYPES.has(rawContentType)) {
      return null;
    }

    const arrayBuffer = await response.arrayBuffer();
    if (
      arrayBuffer.byteLength === 0 ||
      arrayBuffer.byteLength > MAX_IMAGE_BYTES
    ) {
      return null;
    }

    const mime = rawContentType === "image/jpg" ? "image/jpeg" : rawContentType;
    return { buffer: Buffer.from(arrayBuffer), mime };
  } catch {
    return null;
  }
}

export async function fetchSafeCoverDataUri(
  coverUrl: string | null | undefined
): Promise<string | null> {
  const fetched = await fetchSafeCoverBuffer(coverUrl);
  if (!fetched) return null;
  return `data:${fetched.mime};base64,${fetched.buffer.toString("base64")}`;
}

export async function fetchSafeCoverAssets(
  coverUrl: string | null | undefined,
  options: {
    needGradient: boolean;
    needBlur: boolean;
    isStory: boolean;
  }
): Promise<CoverAssets | null> {
  const fetched = await fetchSafeCoverBuffer(coverUrl);
  if (!fetched) return null;

  // Se vier webp, converte para jpeg para garantir compatibilidade 100% no Satori
  let coverDataUri: string;
  if (fetched.mime === "image/webp") {
    try {
      const jpegBuf = await sharp(fetched.buffer).jpeg({ quality: 90 }).toBuffer();
      coverDataUri = `data:image/jpeg;base64,${jpegBuf.toString("base64")}`;
    } catch {
      return null;
    }
  } else {
    coverDataUri = `data:${fetched.mime};base64,${fetched.buffer.toString("base64")}`;
  }

  let gradientCss: string | null = null;
  let blurredBgDataUri: string | null = null;

  if (options.needGradient) {
    try {
      const sampleW = 16;
      const sampleH = 24;
      const raw = await sharp(fetched.buffer)
        .resize(sampleW, sampleH, { fit: "cover" })
        .removeAlpha()
        .raw()
        .toBuffer();

      gradientCss = extractInstagramGradientFromRawRgb(raw, sampleW, sampleH);
    } catch {
      gradientCss = null;
    }
  }

  if (options.needBlur) {
    try {
      const blurW = 270;
      const blurH = options.isStory ? 480 : 338;
      const blurredBuf = await sharp(fetched.buffer)
        .resize(blurW, blurH, { fit: "cover", position: "attention" })
        .blur(26)
        .modulate({ brightness: 0.62, saturation: 1.18 })
        .jpeg({ quality: 84 })
        .toBuffer();

      blurredBgDataUri = `data:image/jpeg;base64,${blurredBuf.toString("base64")}`;
    } catch {
      blurredBgDataUri = null;
    }
  }

  return {
    coverDataUri,
    gradientCss,
    blurredBgDataUri,
  };
}
