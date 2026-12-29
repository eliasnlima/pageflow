import { z } from "zod";

export const CARD_TEMPLATES = ["sticker", "story", "feed"] as const;
export type CardTemplate = (typeof CARD_TEMPLATES)[number];

export const CARD_THEMES = [
  "sticker-light",
  "sticker-dark",
  "dark",
  "light",
  "editorial",
  "cover-gradient",
  "cover-blur",
] as const;
export type CardTheme = (typeof CARD_THEMES)[number];

const FULL_CARD_THEMES = new Set<CardTheme>([
  "dark",
  "light",
  "editorial",
  "cover-gradient",
  "cover-blur",
]);

const boolFlag = (defaultValue: boolean) =>
  z
    .union([z.string(), z.boolean(), z.null(), z.undefined()])
    .transform((val) => {
      if (val === undefined || val === null || val === "") return defaultValue;
      if (typeof val === "boolean") return val;
      return val === "1" || val === "true";
    });

export const cardQuerySchema = z.object({
  template: z.enum(CARD_TEMPLATES).default("sticker"),
  theme: z.enum(CARD_THEMES).optional(),
  showCover: boolFlag(true),
  showPace: boolFlag(true),
  showProgress: boolFlag(true),
  showNotes: boolFlag(true),
  showHandle: boolFlag(true),
  download: boolFlag(false),
});

export type CardOptions = {
  template: CardTemplate;
  theme: CardTheme;
  showCover: boolean;
  showPace: boolean;
  showProgress: boolean;
  showNotes: boolean;
  showHandle: boolean;
};

export function resolveCardTheme(
  template: CardTemplate,
  theme?: CardTheme
): CardTheme {
  if (template === "sticker") {
    return theme === "sticker-dark" ? "sticker-dark" : "sticker-light";
  }

  if (theme && FULL_CARD_THEMES.has(theme)) {
    return theme;
  }

  return "dark";
}

export function buildCardApiUrl(
  sessionId: string,
  options: CardOptions,
  download = false
): string {
  const params = new URLSearchParams({
    template: options.template,
    theme: resolveCardTheme(options.template, options.theme),
    showCover: options.showCover ? "1" : "0",
    showPace: options.showPace ? "1" : "0",
    showProgress: options.showProgress ? "1" : "0",
    showNotes: options.showNotes ? "1" : "0",
    showHandle: options.showHandle ? "1" : "0",
  });

  if (download) {
    params.set("download", "1");
  }

  return `/api/sessions/${sessionId}/card?${params.toString()}`;
}
