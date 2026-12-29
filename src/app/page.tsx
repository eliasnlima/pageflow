import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, ArrowUpRight, BookOpen } from "lucide-react";
import { auth } from "@/lib/auth";
import { Button } from "@/components/ui/button";

export default async function HomePage() {
  const session = await auth();
  if (session?.user) {
    redirect("/dashboard");
  }

  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden bg-background text-foreground">
      {/* Navegação minimalista */}
      <header className="sticky top-0 z-20 border-b border-border/80 bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-5 sm:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <BookOpen className="h-3.5 w-3.5" />
            </span>
            <span className="font-serif text-2xl font-medium tracking-tight">
              Pageflow
            </span>
          </Link>

          <nav className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/login"
              className="px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              Entrar
            </Link>
            <Button
              asChild
              size="sm"
              className="rounded-full bg-[#141413] px-4 text-[#F6F4EE] hover:bg-[#2A2A27]"
            >
              <Link href="/register">Começar</Link>
            </Button>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Editorial */}
        <section className="mx-auto max-w-5xl px-5 pt-12 pb-16 sm:px-8 md:pt-20 md:pb-24">
          <div className="grid items-center gap-12 lg:grid-cols-[1.15fr_0.85fr] lg:gap-16">
            <div className="min-w-0 space-y-7">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-primary">
                Diário e cronômetro de leitura
              </p>

              <h1 className="font-serif text-[2.6rem] leading-[1.05] font-normal tracking-tight text-foreground sm:text-6xl">
                Registre suas horas de leitura.{" "}
                <em className="italic text-primary">
                  Compartilhe cada capítulo.
                </em>
              </h1>

              <p className="max-w-lg text-base leading-relaxed text-muted-foreground sm:text-lg">
                Um cronômetro silencioso para acompanhar seus livros, calcular
                seu ritmo por página e transformar cada sessão em cards limpos
                para o Instagram.
              </p>

              <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center">
                <Button
                  asChild
                  size="lg"
                  className="min-h-[48px] rounded-full bg-[#141413] px-7 text-sm font-medium text-[#F6F4EE] hover:bg-[#2A2A27]"
                >
                  <Link href="/register">
                    Criar conta gratuita
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>

                <Button
                  asChild
                  size="lg"
                  variant="ghost"
                  className="min-h-[48px] rounded-full px-5 text-sm font-medium text-foreground hover:bg-secondary"
                >
                  <Link href="/login">Já tenho uma conta</Link>
                </Button>
              </div>

              <div className="grid grid-cols-3 gap-4 border-t border-border pt-6 text-left">
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    Ao vivo
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Não zera com a tela bloqueada
                  </p>
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    1080px PNG
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Sticker transparente e Stories
                  </p>
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    Sem loja
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Instale direto no celular
                  </p>
                </div>
              </div>
            </div>

            {/* Palco editorial limpo (sem cards tortos nem excesso visual) */}
            <div className="mx-auto w-full max-w-[330px] min-w-0">
              <div className="overflow-hidden rounded-[28px] border border-border bg-[#191816] p-5 text-[#F6F4EE] shadow-[0_24px_70px_-20px_rgba(20,20,19,0.35)]">
                {/* Simulação limpa de Story com foto escura + Sticker */}
                <div className="relative overflow-hidden rounded-[20px] bg-gradient-to-b from-[#2B2621] via-[#1C1916] to-[#12110F] px-6 py-8 text-center">
                  <div className="flex items-center justify-center gap-2 text-[10px] font-semibold tracking-[0.2em] text-white/75">
                    <span className="flex h-4 w-4 items-center justify-center rounded bg-[#165B43]">
                      <BookOpen className="h-2.5 w-2.5 text-[#F6F4EE]" />
                    </span>
                    PAGEFLOW
                  </div>

                  <p className="mt-7 text-[10px] font-semibold uppercase tracking-[0.22em] text-[#7AD3A8]">
                    Tempo de leitura
                  </p>
                  <p className="mt-1 text-5xl font-bold tracking-tight tabular-nums text-white">
                    1h 15m
                  </p>

                  <div className="mt-5 flex items-center justify-center gap-8 border-y border-white/12 py-4 tabular-nums">
                    <div>
                      <p className="text-[9px] uppercase tracking-[0.18em] text-white/55">
                        Páginas
                      </p>
                      <p className="mt-0.5 text-xl font-bold text-white">+54</p>
                    </div>
                    <div className="h-7 w-px bg-white/12" />
                    <div>
                      <p className="text-[9px] uppercase tracking-[0.18em] text-white/55">
                        Ritmo
                      </p>
                      <p className="mt-0.5 text-xl font-bold text-white">
                        43 p/h
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 space-y-1">
                    <p className="font-serif text-lg font-medium text-white">
                      A Hora da Estrela
                    </p>
                    <p className="text-xs text-white/65">Clarice Lispector</p>
                  </div>

                  <p className="mt-5 text-[11px] italic leading-relaxed text-white/80">
                    “Enquanto eu tiver perguntas e não houver resposta
                    continuarei a escrever.”
                  </p>

                  <p className="mt-6 text-[10px] font-medium tracking-[0.14em] text-white/50">
                    @SUA.CONTA · 29 DEZ 2026
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between px-1 text-[11px] text-[#A9A49A]">
                  <span>Sticker transparente PNG</span>
                  <span className="font-mono text-[10px] text-[#7AD3A8]">
                    1080 × 1080
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Seção Editorial Numerada (aberta no papel, sem 3 cards genéricos) */}
        <section className="border-t border-border">
          <div className="mx-auto max-w-5xl px-5 py-16 sm:px-8 md:py-20">
            <div className="max-w-xl">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
                Como funciona
              </p>
              <h2 className="mt-2 font-serif text-3xl font-normal tracking-tight sm:text-4xl">
                Pensado para acompanhar sua leitura, não competir com ela.
              </h2>
            </div>

            <div className="mt-12 grid gap-10 border-t border-border pt-10 md:grid-cols-3 md:gap-8">
              <div className="space-y-3">
                <span className="font-mono text-xs font-semibold text-primary">
                  01
                </span>
                <h3 className="font-serif text-2xl font-normal text-foreground">
                  Sua estante em dia
                </h3>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Busque livros por título, autor ou ISBN brasileiro — ou
                  cadastre manualmente. O progresso por página se atualiza a
                  cada sessão salva.
                </p>
              </div>

              <div className="space-y-3">
                <span className="font-mono text-xs font-semibold text-primary">
                  02
                </span>
                <h3 className="font-serif text-2xl font-normal text-foreground">
                  Tempo real, zero perda
                </h3>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Inicie o cronômetro, bloqueie o celular e leia em paz. O tempo
                  é calculado por timestamps reais — e você também pode lançar
                  leituras passadas.
                </p>
              </div>

              <div className="space-y-3">
                <span className="font-mono text-xs font-semibold text-primary">
                  03
                </span>
                <h3 className="font-serif text-2xl font-normal text-foreground">
                  Pronto para postar
                </h3>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Exporte stickers PNG com transparência real para colar sobre a
                  foto do livro, ou Stories 9:16 com as cores e o blur da capa.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Faixa de contraste escura (estilo editorial / Letterboxd) */}
        <section className="bg-[#141413] text-[#F6F4EE]">
          <div className="mx-auto max-w-5xl px-5 py-16 sm:px-8 md:py-20">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div className="max-w-lg">
                <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#7AD3A8]">
                  Estúdio de exportação
                </p>
                <h2 className="mt-2 font-serif text-3xl font-normal tracking-tight sm:text-4xl">
                  Três formatos, um toque para baixar ou compartilhar.
                </h2>
              </div>
              <Link
                href="/register"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#7AD3A8] transition-colors hover:text-white"
              >
                Experimentar agora
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="mt-10 grid gap-4 sm:grid-cols-3">
              <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-white/[0.04] p-6">
                <div>
                  <span className="font-mono text-[11px] text-white/50">
                    1080 × 1080 · ALPHA
                  </span>
                  <h3 className="mt-2 font-serif text-xl text-white">
                    Sticker transparente
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-white/65">
                    Texto branco ou escuro com fundo 100% transparente para
                    sobrepor à foto do seu livro nos Stories.
                  </p>
                </div>
                <p className="mt-6 text-xs font-medium text-[#7AD3A8]">
                  Canal alpha real
                </p>
              </div>

              <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-gradient-to-b from-[#165B43]/35 to-white/[0.03] p-6">
                <div>
                  <span className="font-mono text-[11px] text-white/50">
                    1080 × 1920 · 9:16
                  </span>
                  <h3 className="mt-2 font-serif text-xl text-white">
                    Story com cores da capa
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-white/65">
                    Extrai automaticamente a paleta da capa do livro — ou usa
                    desfoque gaussiano em tela cheia.
                  </p>
                </div>
                <p className="mt-6 text-xs font-medium text-[#7AD3A8]">
                  Gradiente + Capa blur
                </p>
              </div>

              <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-white/[0.04] p-6">
                <div>
                  <span className="font-mono text-[11px] text-white/50">
                    1080 × 1350 · 4:5
                  </span>
                  <h3 className="mt-2 font-serif text-xl text-white">
                    Card retrato para Feed
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-white/65">
                    Proporção equilibrada com tempo, páginas, ritmo, progresso e
                    sua citação favorita da sessão.
                  </p>
                </div>
                <p className="mt-6 text-xs font-medium text-[#7AD3A8]">
                  Alta resolução HD
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Fechamento editorial limpo */}
        <section className="mx-auto max-w-5xl px-5 py-16 sm:px-8 md:py-20">
          <div className="flex flex-col items-start justify-between gap-6 border-t border-border pt-10 sm:flex-row sm:items-center">
            <div className="space-y-1.5">
              <h2 className="font-serif text-3xl font-normal tracking-tight">
                Leia no seu ritmo. Guarde o que importa.
              </h2>
              <p className="text-sm text-muted-foreground">
                Gratuito para começar. Adicione à tela inicial do iOS ou Android
                como um app.
              </p>
            </div>
            <Button
              asChild
              size="lg"
              className="min-h-[48px] shrink-0 rounded-full bg-[#165B43] px-7 text-sm font-medium text-[#F6F4EE] hover:bg-[#124B37]"
            >
              <Link href="/register">Criar minha conta</Link>
            </Button>
          </div>
        </section>
      </main>

      <footer className="border-t border-border py-6">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 text-xs text-muted-foreground sm:px-8">
          <span className="font-serif text-sm text-foreground">Pageflow</span>
          <span>Diário e cronômetro de leitura</span>
        </div>
      </footer>
    </div>
  );
}
