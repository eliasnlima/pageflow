"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Check,
  Copy,
  Download,
  Image as ImageIcon,
  Layers,
  Loader2,
  Share2,
  Smartphone,
  Sparkles,
  Square,
} from "lucide-react";
import { toast } from "sonner";
import {
  buildCardApiUrl,
  resolveCardTheme,
  type CardOptions,
  type CardTemplate,
  type CardTheme,
} from "@/lib/validations/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

interface CardStudioProps {
  sessionId: string;
  bookTitle: string;
  hasCover: boolean;
  hasPages: boolean;
  hasProgress: boolean;
  hasNotes: boolean;
  userHandle: string | null;
  justFinished?: boolean;
}

const TEMPLATE_META: Array<{
  id: CardTemplate;
  label: string;
  sub: string;
  icon: typeof Layers;
}> = [
  {
    id: "sticker",
    label: "Sticker PNG",
    sub: "Fundo transparente",
    icon: Layers,
  },
  {
    id: "story",
    label: "Story 9:16",
    sub: "1080 × 1920",
    icon: Smartphone,
  },
  {
    id: "feed",
    label: "Feed 4:5",
    sub: "1080 × 1350",
    icon: Square,
  },
];

const FULL_THEMES: Array<{
  id: CardTheme;
  label: string;
  swatch: string;
  requiresCover?: boolean;
}> = [
  {
    id: "cover-gradient",
    label: "Cores da capa",
    swatch:
      "bg-gradient-to-br from-fuchsia-500 via-violet-600 to-indigo-900",
    requiresCover: true,
  },
  {
    id: "cover-blur",
    label: "Capa blur",
    swatch:
      "bg-gradient-to-br from-amber-500/80 via-rose-500/70 to-zinc-900 blur-[0.5px]",
    requiresCover: true,
  },
  {
    id: "dark",
    label: "Carvão",
    swatch: "bg-gradient-to-br from-[#141413] via-[#1C1B19] to-[#12261E]",
  },
  {
    id: "light",
    label: "Papel",
    swatch: "bg-gradient-to-br from-[#F8F6F0] to-[#E8E2D4] border",
  },
  {
    id: "editorial",
    label: "Floresta",
    swatch: "bg-gradient-to-br from-[#165B43] via-[#0F4230] to-[#0A1E17]",
  },
];

const STICKER_THEMES: Array<{ id: CardTheme; label: string; swatch: string }> = [
  {
    id: "sticker-light",
    label: "Texto Branco",
    swatch: "bg-zinc-900 ring-1 ring-white/40",
  },
  {
    id: "sticker-dark",
    label: "Texto Escuro",
    swatch: "bg-zinc-100 border border-zinc-400",
  },
];

const CHECKERBOARD_STYLE: React.CSSProperties = {
  backgroundImage:
    "linear-gradient(45deg, #d4d4d8 25%, transparent 25%), linear-gradient(-45deg, #d4d4d8 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #d4d4d8 75%), linear-gradient(-45deg, transparent 75%, #d4d4d8 75%)",
  backgroundSize: "20px 20px",
  backgroundPosition: "0 0, 0 10px, 10px -10px, -10px 0px",
  backgroundColor: "#f4f4f5",
};

type StickerBackdrop = "checker" | "photo-dark" | "photo-light";

export function CardStudio({
  sessionId,
  bookTitle,
  hasCover,
  hasPages,
  hasProgress,
  hasNotes,
  userHandle,
  justFinished = false,
}: CardStudioProps) {
  const [options, setOptions] = useState<CardOptions>({
    template: "sticker",
    theme: "sticker-light",
    showCover: true,
    showPace: hasPages,
    showProgress: hasProgress,
    showNotes: hasNotes,
    showHandle: Boolean(userHandle),
  });

  const [stickerBackdrop, setStickerBackdrop] =
    useState<StickerBackdrop>("photo-dark");
  const [debouncedUrl, setDebouncedUrl] = useState(() =>
    buildCardApiUrl(sessionId, {
      template: "sticker",
      theme: "sticker-light",
      showCover: true,
      showPace: hasPages,
      showProgress: hasProgress,
      showNotes: hasNotes,
      showHandle: Boolean(userHandle),
    })
  );
  const [isImageLoading, setIsImageLoading] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [canCopyImage, setCanCopyImage] = useState(false);

  useEffect(() => {
    setCanCopyImage(
      typeof window !== "undefined" &&
        typeof navigator !== "undefined" &&
        "clipboard" in navigator &&
        typeof navigator.clipboard?.write === "function" &&
        typeof window.ClipboardItem !== "undefined"
    );
  }, []);

  const targetUrl = useMemo(
    () => buildCardApiUrl(sessionId, options),
    [sessionId, options]
  );

  useEffect(() => {
    setIsImageLoading(true);
    const timeout = window.setTimeout(() => {
      setDebouncedUrl(targetUrl);
    }, 140);

    return () => window.clearTimeout(timeout);
  }, [targetUrl]);

  function handleTemplateChange(template: CardTemplate) {
    setOptions((prev) => {
      const nextTheme =
        template !== "sticker" &&
        (prev.theme === "sticker-light" || prev.theme === "sticker-dark")
          ? hasCover
            ? "cover-gradient"
            : "dark"
          : resolveCardTheme(template, prev.theme);
      return {
        ...prev,
        template,
        theme: nextTheme,
      };
    });
  }

  function handleThemeChange(theme: CardTheme) {
    setOptions((prev) => ({ ...prev, theme }));
    if (theme === "sticker-light") setStickerBackdrop("photo-dark");
    if (theme === "sticker-dark") setStickerBackdrop("photo-light");
  }

  async function fetchCardBlob(): Promise<{ blob: Blob; filename: string }> {
    const res = await fetch(targetUrl, { cache: "no-store" });
    if (!res.ok) {
      throw new Error("Não foi possível gerar a imagem agora.");
    }
    const blob = await res.blob();
    const safeSlug =
      bookTitle
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 36) || "leitura";

    return {
      blob,
      filename: `pageflow-${safeSlug}-${options.template}.png`,
    };
  }

  function triggerDownload(blob: Blob, filename: string) {
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
  }

  async function handleDownload() {
    setIsExporting(true);
    try {
      const { blob, filename } = await fetchCardBlob();
      triggerDownload(blob, filename);
      toast.success("PNG em alta resolução baixado!");
    } catch {
      toast.error("Erro ao gerar o PNG. Tente novamente.");
    } finally {
      setIsExporting(false);
    }
  }

  async function handleShare() {
    setIsExporting(true);
    try {
      const { blob, filename } = await fetchCardBlob();
      const file = new File([blob], filename, { type: "image/png" });

      if (
        typeof navigator !== "undefined" &&
        typeof navigator.canShare === "function" &&
        navigator.canShare({ files: [file] })
      ) {
        await navigator.share({
          files: [file],
          title: `Leitura de ${bookTitle} — Pageflow`,
          text: `Registrei minha leitura de ${bookTitle} no Pageflow`,
        });
        toast.success("Pronto para postar!");
      } else {
        // Fallback transparente para desktop ou navegadores sem Web Share de arquivos
        triggerDownload(blob, filename);
        toast.success(
          "PNG baixado! Envie para o celular ou poste direto no Instagram."
        );
      }
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        toast.error("Não foi possível compartilhar. Tente baixar o PNG.");
      }
    } finally {
      setIsExporting(false);
    }
  }

  async function handleCopyImage() {
    setIsExporting(true);
    try {
      const { blob } = await fetchCardBlob();
      await navigator.clipboard.write([
        new ClipboardItem({ "image/png": blob }),
      ]);
      setCopied(true);
      toast.success(
        "Imagem copiada! No Instagram Stories (iOS), basta colar por cima da sua foto."
      );
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      toast.error(
        "Seu navegador bloqueou a cópia de imagem. Use o botão Baixar PNG."
      );
    } finally {
      setIsExporting(false);
    }
  }

  const aspectClass =
    options.template === "story"
      ? "aspect-[9/16] max-w-[300px]"
      : options.template === "feed"
        ? "aspect-[4/5] max-w-[340px]"
        : "aspect-square max-w-[360px]";

  const themesForTemplate =
    options.template === "sticker" ? STICKER_THEMES : FULL_THEMES;

  const stickerBackdropStyle: React.CSSProperties =
    options.template !== "sticker"
      ? {}
      : stickerBackdrop === "checker"
        ? CHECKERBOARD_STYLE
        : stickerBackdrop === "photo-dark"
          ? {
              background:
                "radial-gradient(circle at 25% 20%, #433226 0%, #1c1614 55%, #0c0a09 100%)",
            }
          : {
              background:
                "radial-gradient(circle at 30% 20%, #fef3c7 0%, #e7e5e4 60%, #d6d3d1 100%)",
            };

  return (
    <div className="space-y-6">
      {justFinished && (
        <div className="flex items-center gap-2.5 rounded-xl border border-primary/30 bg-accent/50 px-4 py-3 text-sm">
          <Sparkles className="h-4 w-4 shrink-0 text-primary" />
          <span>
            <strong>Sessão salva!</strong> Personalize seu card ou sticker
            transparente e compartilhe no Instagram.
          </span>
        </div>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_360px]">
        {/* Coluna de Preview */}
        <Card>
          <CardHeader className="flex flex-col gap-3 pb-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-base">Prévia em tempo real</CardTitle>
              <CardDescription className="text-xs">
                {options.template === "sticker"
                  ? "PNG 1080×1080 com fundo 100% transparente (canal alpha)"
                  : options.template === "story"
                    ? "Story Instagram 1080×1920 (9:16)"
                    : "Feed Instagram 1080×1350 (4:5)"}
              </CardDescription>
            </div>

            {options.template === "sticker" && (
              <div className="flex flex-col items-start gap-1 sm:items-end">
                <span className="text-[10px] text-muted-foreground">
                  Simular fundo (só prévia)
                </span>
                <div className="flex items-center gap-1 rounded-lg border p-0.5 text-[11px]">
                  {(
                    [
                      { id: "photo-dark", label: "Escuro" },
                      { id: "photo-light", label: "Claro" },
                      { id: "checker", label: "Xadrez" },
                    ] as const
                  ).map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setStickerBackdrop(mode.id)}
                      className={cn(
                        "rounded-md px-2 py-1 font-medium transition-colors",
                        stickerBackdrop === mode.id
                          ? "bg-primary text-primary-foreground"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </CardHeader>

          <CardContent className="flex flex-col items-center gap-4">
            <div
              style={stickerBackdropStyle}
              className={cn(
                "relative flex w-full items-center justify-center overflow-hidden rounded-2xl border shadow-sm transition-all",
                aspectClass
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={debouncedUrl}
                alt={`Card de leitura de ${bookTitle}`}
                onLoad={() => setIsImageLoading(false)}
                onError={() => setIsImageLoading(false)}
                className={cn(
                  "h-full w-full object-contain transition-opacity duration-200",
                  isImageLoading ? "opacity-55" : "opacity-100"
                )}
              />

              {isImageLoading && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/10 backdrop-blur-[1px]">
                  <span className="flex items-center gap-2 rounded-full bg-background/90 px-3 py-1.5 text-xs font-medium shadow-sm">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                    Renderizando PNG...
                  </span>
                </div>
              )}
            </div>

            {/* Botões de ação principais */}
            <div className="flex w-full max-w-md flex-col gap-2.5 sm:flex-row">
              <Button
                type="button"
                size="lg"
                className="flex-1 gap-2"
                disabled={isExporting}
                onClick={handleShare}
              >
                {isExporting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Share2 className="h-4 w-4" />
                )}
                Compartilhar
              </Button>

              <Button
                type="button"
                size="lg"
                variant="outline"
                className="flex-1 gap-2"
                disabled={isExporting}
                onClick={handleDownload}
              >
                <Download className="h-4 w-4" />
                Baixar PNG
              </Button>

              {canCopyImage && (
                <Button
                  type="button"
                  size="lg"
                  variant="secondary"
                  className="gap-2"
                  disabled={isExporting}
                  onClick={handleCopyImage}
                  aria-label="Copiar imagem PNG"
                >
                  {copied ? (
                    <Check className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                  <span className="sm:hidden">Copiar imagem</span>
                </Button>
              )}
            </div>

            {options.template === "sticker" && (
              <p className="max-w-md text-center text-xs text-muted-foreground">
                <strong className="text-foreground">Dica para Stories:</strong>{" "}
                tire a foto do seu livro no Instagram, toque no ícone de
                figurinhas e adicione o sticker PNG baixado (ou cole direto da
                área de transferência no iOS).
              </p>
            )}
          </CardContent>
        </Card>

        {/* Coluna de Customização */}
        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Formato</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-3 gap-2">
              {TEMPLATE_META.map((item) => {
                const Icon = item.icon;
                const active = options.template === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleTemplateChange(item.id)}
                    className={cn(
                      "flex flex-col items-center gap-1 rounded-xl border p-3 text-center transition-colors",
                      active
                        ? "border-primary bg-accent/60 text-foreground"
                        : "hover:bg-muted/50"
                    )}
                  >
                    <Icon
                      className={cn(
                        "h-4 w-4",
                        active ? "text-primary" : "text-muted-foreground"
                      )}
                    />
                    <span className="text-xs font-semibold">{item.label}</span>
                    <span className="text-[10px] text-muted-foreground">
                      {item.sub}
                    </span>
                  </button>
                );
              })}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">
                {options.template === "sticker"
                  ? "Cor do texto"
                  : "Fundo do card"}
              </CardTitle>
              {options.template !== "sticker" && !hasCover && (
                <CardDescription className="text-xs">
                  Adicione uma capa ao livro para liberar os fundos com cores e
                  blur da capa.
                </CardDescription>
              )}
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-2">
              {themesForTemplate.map((themeItem) => {
                const active =
                  resolveCardTheme(options.template, options.theme) ===
                  themeItem.id;
                const disabled =
                  "requiresCover" in themeItem &&
                  Boolean(themeItem.requiresCover) &&
                  !hasCover;

                return (
                  <button
                    key={themeItem.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => handleThemeChange(themeItem.id)}
                    className={cn(
                      "flex items-center justify-start gap-2 rounded-xl border px-3 py-2.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-45",
                      active
                        ? "border-primary bg-accent/60 text-foreground"
                        : "hover:bg-muted/50"
                    )}
                  >
                    <span
                      className={cn(
                        "h-4 w-4 shrink-0 rounded-full",
                        themeItem.swatch
                      )}
                    />
                    <span className="truncate">{themeItem.label}</span>
                  </button>
                );
              })}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Elementos do card</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <Label htmlFor="toggle-cover" className="text-sm">
                    Capa do livro
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Exibe a imagem da capa (ou capa tipográfica)
                  </p>
                </div>
                <Switch
                  id="toggle-cover"
                  checked={options.showCover}
                  onCheckedChange={(checked) =>
                    setOptions((prev) => ({ ...prev, showCover: checked }))
                  }
                />
              </div>

              <div className="flex items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <Label htmlFor="toggle-pace" className="text-sm">
                    Ritmo (pág/h)
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    {hasPages
                      ? "Velocidade média desta sessão"
                      : "Sessão sem páginas informadas"}
                  </p>
                </div>
                <Switch
                  id="toggle-pace"
                  disabled={!hasPages}
                  checked={hasPages && options.showPace}
                  onCheckedChange={(checked) =>
                    setOptions((prev) => ({ ...prev, showPace: checked }))
                  }
                />
              </div>

              <div className="flex items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <Label htmlFor="toggle-progress" className="text-sm">
                    Progresso do livro (%)
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    {hasProgress
                      ? "Barra e porcentagem concluída"
                      : "Informe o total de páginas no livro"}
                  </p>
                </div>
                <Switch
                  id="toggle-progress"
                  disabled={!hasProgress}
                  checked={hasProgress && options.showProgress}
                  onCheckedChange={(checked) =>
                    setOptions((prev) => ({ ...prev, showProgress: checked }))
                  }
                />
              </div>

              <div className="flex items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <Label htmlFor="toggle-notes" className="text-sm">
                    Citação / nota
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    {hasNotes
                      ? "Destaca o trecho registrado na sessão"
                      : "Nenhuma nota salva nesta sessão"}
                  </p>
                </div>
                <Switch
                  id="toggle-notes"
                  disabled={!hasNotes}
                  checked={hasNotes && options.showNotes}
                  onCheckedChange={(checked) =>
                    setOptions((prev) => ({ ...prev, showNotes: checked }))
                  }
                />
              </div>

              <div className="flex items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <Label htmlFor="toggle-handle" className="text-sm">
                    Assinatura @handle
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    {userHandle ? (
                      `Exibir @${userHandle}`
                    ) : (
                      <Link
                        href="/profile"
                        className="text-primary hover:underline"
                      >
                        Defina seu @handle no perfil
                      </Link>
                    )}
                  </p>
                </div>
                <Switch
                  id="toggle-handle"
                  disabled={!userHandle}
                  checked={Boolean(userHandle) && options.showHandle}
                  onCheckedChange={(checked) =>
                    setOptions((prev) => ({ ...prev, showHandle: checked }))
                  }
                />
              </div>
            </CardContent>
          </Card>

          <div className="flex items-center justify-between rounded-xl border bg-muted/20 px-3.5 py-2.5 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <ImageIcon className="h-3.5 w-3.5 text-primary" />
              Qualidade de exportação
            </span>
            <Badge variant="secondary" className="text-[10px]">
              1080px HD · PNG
            </Badge>
          </div>
        </div>
      </div>
    </div>
  );
}
