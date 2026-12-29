import React from "react";
import {
  calculateBookProgress,
  calculatePace,
  formatDuration,
} from "@/lib/domain/metrics";
import {
  resolveCardTheme,
  type CardOptions,
  type CardTemplate,
} from "@/lib/validations/card";

export interface CardSessionPayload {
  id: string;
  title: string | null;
  notes: string | null;
  startedAt: Date;
  durationSeconds: number;
  startPage: number | null;
  endPage: number | null;
  pagesRead: number | null;
  book: {
    title: string;
    author: string;
    currentPage: number;
    totalPages: number | null;
  };
  user: {
    name: string;
    handle: string | null;
    timezone: string;
  };
  coverDataUri: string | null;
  coverGradientCss?: string | null;
  blurredBgDataUri?: string | null;
}

export const CARD_DIMENSIONS: Record<
  CardTemplate,
  { width: number; height: number }
> = {
  sticker: { width: 1080, height: 1080 },
  story: { width: 1080, height: 1920 },
  feed: { width: 1080, height: 1350 },
};

function truncate(value: string, maxLength: number): string {
  const normalized = value.replace(/\s+/g, " ").trim();
  if (normalized.length <= maxLength) return normalized;
  return `${normalized.slice(0, maxLength - 1).trimEnd()}…`;
}

export function formatQuoteText(raw: string, maxLength: number): string {
  const cleaned = raw
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^["'“”«»„‟]+|["'“”«»„‟]+$/g, "")
    .trim();
  return `“${truncate(cleaned, maxLength)}”`;
}

function formatCardDate(date: Date, timezone: string): string {
  try {
    return new Intl.DateTimeFormat("pt-BR", {
      timeZone: timezone,
      day: "2-digit",
      month: "short",
      year: "numeric",
    })
      .format(date)
      .replace(/\./g, "")
      .toUpperCase();
  } catch {
    return new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    })
      .format(date)
      .toUpperCase();
  }
}

function BrandMark({
  color,
  accent,
  size = 26,
  textShadow,
}: {
  color: string;
  accent: string;
  size?: number;
  textShadow?: string;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 12,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          width: size + 14,
          height: size + 14,
          borderRadius: 12,
          backgroundColor: accent,
          ...(textShadow ? { boxShadow: "0 4px 16px rgba(0,0,0,0.32)" } : {}),
        }}
      >
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
          <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
        </svg>
      </div>
      <div
        style={{
          display: "flex",
          fontSize: size,
          fontWeight: 800,
          letterSpacing: "0.08em",
          color,
          ...(textShadow ? { textShadow } : {}),
        }}
      >
        PAGEFLOW
      </div>
    </div>
  );
}

function CoverBlock({
  coverDataUri,
  title,
  author,
  width,
  height,
}: {
  coverDataUri: string | null;
  title: string;
  author: string;
  width: number;
  height: number;
}) {
  if (coverDataUri) {
    return (
      <div
        style={{
          display: "flex",
          width,
          height,
          borderRadius: 18,
          overflow: "hidden",
          boxShadow: "0 24px 60px rgba(0, 0, 0, 0.42)",
          border: "2px solid rgba(255, 255, 255, 0.22)",
          flexShrink: 0,
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={coverDataUri}
          alt={title}
          width={width}
          height={height}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
          }}
        />
      </div>
    );
  }

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        width,
        height,
        borderRadius: 18,
        padding: Math.round(width * 0.12),
        background: "linear-gradient(155deg, #1E1D1A 0%, #121210 100%)",
        border: "2px solid rgba(22, 91, 67, 0.72)",
        boxShadow: "0 24px 60px rgba(0, 0, 0, 0.38)",
        flexShrink: 0,
      }}
    >
      <div
        style={{
          display: "flex",
          width: Math.round(width * 0.28),
          height: 6,
          borderRadius: 999,
          backgroundColor: "#52B788",
        }}
      />
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 8,
        }}
      >
        <div
          style={{
            display: "flex",
            fontSize: Math.max(16, Math.round(width * 0.115)),
            fontWeight: 800,
            color: "#FFFFFF",
            lineHeight: 1.18,
          }}
        >
          {truncate(title, 38)}
        </div>
        <div
          style={{
            display: "flex",
            fontSize: Math.max(12, Math.round(width * 0.08)),
            fontWeight: 400,
            color: "rgba(255,255,255,0.68)",
          }}
        >
          {truncate(author, 26)}
        </div>
      </div>
    </div>
  );
}

function renderStickerTemplate(
  payload: CardSessionPayload,
  options: CardOptions
) {
  const theme = resolveCardTheme("sticker", options.theme);
  const isLightText = theme === "sticker-light";

  const fg = isLightText ? "#FFFFFF" : "#141413";
  const accentLabel = isLightText ? "#7AD3A8" : "#165B43";
  const muted = isLightText
    ? "rgba(255, 255, 255, 0.82)"
    : "rgba(20, 20, 19, 0.70)";
  const divider = isLightText
    ? "rgba(255, 255, 255, 0.34)"
    : "rgba(20, 20, 19, 0.22)";
  const shadow = isLightText
    ? "0 6px 24px rgba(0, 0, 0, 0.56)"
    : "0 2px 14px rgba(255, 255, 255, 0.60)";

  const durationText = formatDuration(payload.durationSeconds);
  const pace = calculatePace(payload.pagesRead, payload.durationSeconds);
  const progress = calculateBookProgress(
    payload.book.currentPage,
    payload.book.totalPages
  );
  const dateText = formatCardDate(payload.startedAt, payload.user.timezone);

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "center",
        width: "100%",
        height: "100%",
        padding: "72px 84px",
        backgroundColor: "transparent",
        fontFamily: "Inter",
        color: fg,
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          width: "100%",
          gap: 34,
        }}
      >
        {/* Marca com sombra legível sobre qualquer foto */}
        <BrandMark color={fg} accent="#165B43" size={24} textShadow={shadow} />

        {/* Métrica Hero: Tempo */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 6,
          }}
        >
          <div
            style={{
              display: "flex",
              fontSize: 24,
              fontWeight: 700,
              letterSpacing: "0.22em",
              color: accentLabel,
              textShadow: shadow,
            }}
          >
            TEMPO DE LEITURA
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 136,
              fontWeight: 800,
              letterSpacing: "-0.04em",
              lineHeight: 1,
              color: fg,
              textShadow: shadow,
            }}
          >
            {durationText}
          </div>
        </div>

        {/* Métricas secundárias: Páginas + Ritmo */}
        {(payload.pagesRead !== null || (options.showPace && pace !== null)) && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 64,
            }}
          >
            {payload.pagesRead !== null && (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 4,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    fontSize: 20,
                    fontWeight: 700,
                    letterSpacing: "0.16em",
                    color: muted,
                    textShadow: shadow,
                  }}
                >
                  PÁGINAS
                </div>
                <div
                  style={{
                    display: "flex",
                    fontSize: 64,
                    fontWeight: 800,
                    letterSpacing: "-0.02em",
                    lineHeight: 1.05,
                    color: fg,
                    textShadow: shadow,
                  }}
                >
                  +{payload.pagesRead}
                </div>
              </div>
            )}

            {options.showPace && pace !== null && (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 4,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    fontSize: 20,
                    fontWeight: 700,
                    letterSpacing: "0.16em",
                    color: muted,
                    textShadow: shadow,
                  }}
                >
                  RITMO
                </div>
                <div
                  style={{
                    display: "flex",
                    fontSize: 64,
                    fontWeight: 800,
                    letterSpacing: "-0.02em",
                    lineHeight: 1.05,
                    color: fg,
                    textShadow: shadow,
                  }}
                >
                  {pace} p/h
                </div>
              </div>
            )}
          </div>
        )}

        {/* Divisor */}
        <div
          style={{
            display: "flex",
            width: 320,
            height: 3,
            borderRadius: 999,
            backgroundColor: divider,
          }}
        />

        {/* Livro */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 28,
            maxWidth: "100%",
          }}
        >
          {options.showCover && (
            <CoverBlock
              coverDataUri={payload.coverDataUri}
              title={payload.book.title}
              author={payload.book.author}
              width={92}
              height={138}
            />
          )}

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: options.showCover ? "flex-start" : "center",
              gap: 6,
              maxWidth: 680,
            }}
          >
            <div
              style={{
                display: "flex",
                fontSize: 40,
                fontWeight: 800,
                lineHeight: 1.15,
                color: fg,
                textShadow: shadow,
                textAlign: options.showCover ? "left" : "center",
              }}
            >
              {truncate(payload.book.title, 48)}
            </div>
            <div
              style={{
                display: "flex",
                fontSize: 26,
                fontWeight: 400,
                color: muted,
                textShadow: shadow,
              }}
            >
              {truncate(payload.book.author, 44)}
            </div>
            {options.showProgress && progress !== null && (
              <div
                style={{
                  display: "flex",
                  fontSize: 22,
                  fontWeight: 700,
                  color: accentLabel,
                  textShadow: shadow,
                  marginTop: 4,
                }}
              >
                {progress}% concluído · pág. {payload.book.currentPage}/
                {payload.book.totalPages}
              </div>
            )}
          </div>
        </div>

        {/* Citação curta opcional (sem aspas duplicadas) */}
        {options.showNotes && payload.notes && (
          <div
            style={{
              display: "flex",
              maxWidth: 820,
              fontSize: 26,
              fontWeight: 400,
              lineHeight: 1.35,
              color: fg,
              textAlign: "center",
              textShadow: shadow,
            }}
          >
            {formatQuoteText(payload.notes, 110)}
          </div>
        )}

        {/* Rodapé */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 18,
            fontSize: 22,
            fontWeight: 700,
            letterSpacing: "0.08em",
            color: muted,
            textShadow: shadow,
            marginTop: 8,
          }}
        >
          {options.showHandle && payload.user.handle && (
            <div style={{ display: "flex", color: fg }}>
              @{payload.user.handle}
            </div>
          )}
          {options.showHandle && payload.user.handle && (
            <div style={{ display: "flex" }}>·</div>
          )}
          <div style={{ display: "flex" }}>{dateText}</div>
        </div>
      </div>
    </div>
  );
}

function renderFullCardTemplate(
  payload: CardSessionPayload,
  options: CardOptions
) {
  const isStory = options.template === "story";
  const theme = resolveCardTheme(options.template, options.theme);

  const palettes = {
    dark: {
      bg: "linear-gradient(155deg, #141413 0%, #1C1B19 58%, #11241C 100%)",
      fg: "#F6F4EE",
      muted: "rgba(246, 244, 238, 0.68)",
      panel: "rgba(255, 255, 255, 0.06)",
      border: "rgba(255, 255, 255, 0.14)",
      accent: "#7AD3A8",
      trackBg: "rgba(255, 255, 255, 0.14)",
    },
    light: {
      bg: "linear-gradient(155deg, #F8F6F0 0%, #EDE7DA 100%)",
      fg: "#141413",
      muted: "rgba(20, 20, 19, 0.62)",
      panel: "rgba(255, 255, 255, 0.86)",
      border: "rgba(20, 20, 19, 0.10)",
      accent: "#165B43",
      trackBg: "rgba(20, 20, 19, 0.10)",
    },
    editorial: {
      bg: "linear-gradient(155deg, #165B43 0%, #0F402F 54%, #091B14 100%)",
      fg: "#F6F4EE",
      muted: "rgba(246, 244, 238, 0.78)",
      panel: "rgba(0, 0, 0, 0.24)",
      border: "rgba(255, 255, 255, 0.20)",
      accent: "#9AE6BE",
      trackBg: "rgba(255, 255, 255, 0.22)",
    },
    "cover-gradient": {
      bg:
        payload.coverGradientCss ??
        "linear-gradient(155deg, #1C1B19 0%, #111110 100%)",
      fg: "#FFFFFF",
      muted: "rgba(255, 255, 255, 0.78)",
      panel: "rgba(0, 0, 0, 0.26)",
      border: "rgba(255, 255, 255, 0.20)",
      accent: "#FFFFFF",
      trackBg: "rgba(255, 255, 255, 0.24)",
    },
    "cover-blur": {
      bg: "linear-gradient(155deg, #141413 0%, #1E1D1A 100%)",
      fg: "#FFFFFF",
      muted: "rgba(255, 255, 255, 0.82)",
      panel: "rgba(14, 14, 13, 0.46)",
      border: "rgba(255, 255, 255, 0.22)",
      accent: "#7AD3A8",
      trackBg: "rgba(255, 255, 255, 0.26)",
    },
  } as const;

  const palette =
    theme === "light"
      ? palettes.light
      : theme === "editorial"
        ? palettes.editorial
        : theme === "cover-gradient"
          ? palettes["cover-gradient"]
          : theme === "cover-blur"
            ? palettes["cover-blur"]
            : palettes.dark;

  const useBlurredBg =
    theme === "cover-blur" && Boolean(payload.blurredBgDataUri);

  const durationText = formatDuration(payload.durationSeconds);
  const pace = calculatePace(payload.pagesRead, payload.durationSeconds);
  const progress = calculateBookProgress(
    payload.book.currentPage,
    payload.book.totalPages
  );
  const dateText = formatCardDate(payload.startedAt, payload.user.timezone);

  const metrics: Array<{ label: string; value: string }> = [
    { label: "TEMPO", value: durationText },
  ];

  if (payload.pagesRead !== null) {
    metrics.push({ label: "PÁGINAS", value: `+${payload.pagesRead}` });
  }

  if (options.showPace && pace !== null) {
    metrics.push({ label: "RITMO", value: `${pace} p/h` });
  }

  const coverWidth = isStory ? 310 : 210;
  const coverHeight = isStory ? 465 : 315;
  const dims = CARD_DIMENSIONS[options.template];

  return (
    <div
      style={{
        display: "flex",
        position: "relative",
        width: "100%",
        height: "100%",
        backgroundImage: palette.bg,
        fontFamily: "Inter",
        color: palette.fg,
        overflow: "hidden",
      }}
    >
      {/* Camada 1: Capa com blur gaussiano real (quando tema = cover-blur) */}
      {useBlurredBg && payload.blurredBgDataUri && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={payload.blurredBgDataUri}
          alt=""
          width={dims.width}
          height={dims.height}
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: "100%",
            height: "100%",
            objectFit: "cover",
          }}
        />
      )}

      {/* Camada 2: Vinheta sutil para garantir legibilidade sobre a capa desfocada */}
      {useBlurredBg && (
        <div
          style={{
            display: "flex",
            position: "absolute",
            top: 0,
            left: 0,
            width: "100%",
            height: "100%",
            backgroundImage:
              "linear-gradient(180deg, rgba(0,0,0,0.42) 0%, rgba(0,0,0,0.22) 45%, rgba(0,0,0,0.62) 100%)",
          }}
        />
      )}

      {/* Camada 3: Conteúdo principal */}
      <div
        style={{
          display: "flex",
          position: "relative",
          flexDirection: "column",
          justifyContent: "space-between",
          width: "100%",
          height: "100%",
          padding: isStory ? "128px 76px 144px 76px" : "68px 72px",
        }}
      >
        {/* Topo */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
          }}
        >
          <BrandMark
            color={palette.fg}
            accent={theme === "editorial" ? "#091B14" : "#165B43"}
            size={isStory ? 26 : 22}
          />
          <div
            style={{
              display: "flex",
              fontSize: isStory ? 22 : 19,
              fontWeight: 700,
              letterSpacing: "0.1em",
              color: palette.muted,
            }}
          >
            {dateText}
          </div>
        </div>

        {/* Centro: Capa + Título + Métricas */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            width: "100%",
            gap: isStory ? 44 : 28,
          }}
        >
          {options.showCover && (
            <CoverBlock
              coverDataUri={payload.coverDataUri}
              title={payload.book.title}
              author={payload.book.author}
              width={coverWidth}
              height={coverHeight}
            />
          )}

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 10,
              width: "100%",
            }}
          >
            {payload.title && (
              <div
                style={{
                  display: "flex",
                  fontSize: isStory ? 24 : 20,
                  fontWeight: 700,
                  letterSpacing: "0.06em",
                  textTransform: "uppercase",
                  color: palette.accent,
                  textAlign: "center",
                }}
              >
                {truncate(payload.title, 46)}
              </div>
            )}
            <div
              style={{
                display: "flex",
                fontSize: isStory ? 54 : 44,
                fontWeight: 800,
                lineHeight: 1.12,
                letterSpacing: "-0.02em",
                color: palette.fg,
                textAlign: "center",
              }}
            >
              {truncate(payload.book.title, 54)}
            </div>
            <div
              style={{
                display: "flex",
                fontSize: isStory ? 30 : 25,
                fontWeight: 400,
                color: palette.muted,
                textAlign: "center",
              }}
            >
              {truncate(payload.book.author, 50)}
            </div>
          </div>

          {/* Painel de Métricas */}
          <div
            style={{
              display: "flex",
              width: "100%",
              borderRadius: 28,
              backgroundColor: palette.panel,
              border: `2px solid ${palette.border}`,
              padding: isStory ? "40px 28px" : "30px 24px",
              justifyContent: "space-around",
              alignItems: "center",
            }}
          >
            {metrics.map((metric, idx) => (
              <div
                key={metric.label}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  flex: 1,
                  gap: 8,
                  borderLeft: idx > 0 ? `2px solid ${palette.border}` : "none",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    fontSize: isStory ? 20 : 18,
                    fontWeight: 700,
                    letterSpacing: "0.16em",
                    color: palette.muted,
                  }}
                >
                  {metric.label}
                </div>
                <div
                  style={{
                    display: "flex",
                    fontSize:
                      metrics.length === 1
                        ? isStory
                          ? 84
                          : 72
                        : isStory
                          ? 58
                          : 48,
                    fontWeight: 800,
                    letterSpacing: "-0.03em",
                    color: palette.fg,
                  }}
                >
                  {metric.value}
                </div>
              </div>
            ))}
          </div>

          {/* Barra de Progresso do Livro */}
          {options.showProgress && progress !== null && (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                width: "100%",
                gap: 12,
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  fontSize: isStory ? 24 : 20,
                  fontWeight: 700,
                  color: palette.muted,
                }}
              >
                <div style={{ display: "flex" }}>
                  Página {payload.book.currentPage} de {payload.book.totalPages}
                </div>
                <div style={{ display: "flex", color: palette.fg }}>
                  {progress}%
                </div>
              </div>
              <div
                style={{
                  display: "flex",
                  width: "100%",
                  height: 14,
                  borderRadius: 999,
                  backgroundColor: palette.trackBg,
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    width: `${Math.max(4, progress)}%`,
                    height: "100%",
                    borderRadius: 999,
                    backgroundColor: palette.accent,
                  }}
                />
              </div>
            </div>
          )}

          {/* Citação / Nota (sem aspas duplicadas) */}
          {options.showNotes && payload.notes && (
            <div
              style={{
                display: "flex",
                width: "100%",
                borderRadius: 22,
                backgroundColor: palette.panel,
                borderLeft: `6px solid ${palette.accent}`,
                padding: isStory ? "28px 32px" : "22px 26px",
                fontSize: isStory ? 27 : 22,
                fontWeight: 400,
                lineHeight: 1.4,
                color: palette.fg,
              }}
            >
              {formatQuoteText(payload.notes, isStory ? 170 : 120)}
            </div>
          )}
        </div>

        {/* Rodapé */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
            paddingTop: 20,
            borderTop: `2px solid ${palette.border}`,
          }}
        >
          <div
            style={{
              display: "flex",
              fontSize: isStory ? 24 : 21,
              fontWeight: 700,
              color: palette.fg,
            }}
          >
            {options.showHandle && payload.user.handle
              ? `@${payload.user.handle}`
              : payload.user.name}
          </div>
          <div
            style={{
              display: "flex",
              fontSize: isStory ? 20 : 18,
              fontWeight: 700,
              letterSpacing: "0.1em",
              color: palette.muted,
            }}
          >
            ATIVIDADE DE LEITURA
          </div>
        </div>
      </div>
    </div>
  );
}

export function renderReadingCardElement(
  payload: CardSessionPayload,
  options: CardOptions
) {
  if (options.template === "sticker") {
    return renderStickerTemplate(payload, options);
  }
  return renderFullCardTemplate(payload, options);
}
