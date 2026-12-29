# 03 — Plano de Implementação Passo a Passo

> **Baseado em:** [01-product-spec.md](./01-product-spec.md) e [02-technical-plan.md](./02-technical-plan.md)  
> **Estratégia:** Entregas incrementais em fatias verticais (*vertical slices*). Cada fase só é concluída após passar pelo seu **Gate de Verificação**.

---

## Visão Geral das Fases

| Fase | Entrega Principal | Requisitos Cobertos |
|---|---|---|
| **Fase 0** | Bootstrap Next.js, Tailwind, Prisma, PostgreSQL e Vitest | Base técnica |
| **Fase 1** | Autenticação, Proteção de Rotas, Perfil e Shell Mobile-First | `RF-01`, `RF-07` (parcial) |
| **Fase 2** | Estante de Livros, Busca Google Books/Open Library e Cadastro Manual | `RF-02` |
| **Fase 3** | Domínio de Métricas, Registro Manual de Sessão e Dashboard/Feed | `RF-04`, `RF-05` |
| **Fase 4** | Cronômetro em Tempo Real resiliente (`ActiveTimer`) + Tela de Conclusão | `RF-03` |
| **Fase 5** | Gerador de Cards PNG (`next/og`), Sticker Transparente e Web Share API | `RF-06` |
| **Fase 6** | PWA Instalável, Landing Page, Polimento UI e Edge Cases | `RF-07`, NFRs |
| **Fase 7** | Suíte de Verificação Final (Testes, Build, Checklist SDD e Deploy) | Todos os RFs |

---

## Fase 0 — Bootstrap do Projeto e Infraestrutura Local

**Objetivo:** Subir a fundação Next.js + TypeScript + Tailwind + Prisma + PostgreSQL rodando localmente com zero erros.

- [x] **0.1** Inicializar projeto Next.js (App Router, TypeScript strict, Tailwind CSS, ESLint, pasta `src/`).
- [x] **0.2** Instalar dependências centrais: `prisma`, `@prisma/client`, `zod`, `lucide-react`, `bcryptjs`, `@types/bcryptjs`, `date-fns`, `@date-fns/tz`, `next-auth@beta`.
- [x] **0.3** Configurar `shadcn/ui` e instalar componentes base (`button`, `card`, `input`, `label`, `dialog`, `tabs`, `switch`, `select`, `sonner`/`toast`, `badge`, `progress`).
- [x] **0.4** Criar `docker-compose.yml` com PostgreSQL 16 e `.env.example` / `.env` local.
- [x] **0.5** Implementar `prisma/schema.prisma` completo conforme [02-technical-plan.md](./02-technical-plan.md#4-modelagem-de-dados-prismaschemaprisma) e rodar a primeira migration (`npx prisma migrate dev --name init`).
- [x] **0.6** Criar singleton `src/lib/prisma.ts` e `prisma/seed.ts` (usuário demo, 2 livros e 3 sessões de exemplo).
- [x] **0.7** Configurar `vitest.config.ts` e scripts no `package.json` (`typecheck`, `test`, `db:migrate`, `db:seed`).

**Gate de Verificação — Fase 0:**
- `docker compose up -d` sobe o PostgreSQL sem erros.
- `npx prisma validate && npx prisma migrate dev` executam com sucesso.
- `npm run dev` abre a aplicação em `http://localhost:3000`.
- `npm run typecheck && npm run test` passam sem erros.

---

## Fase 1 — Autenticação, Perfil e Layout Mobile-First (`RF-01`)

**Objetivo:** Usuário consegue criar conta, logar, editar seu `@handle` e navegar na casca mobile-first autenticada.

- [x] **1.1** Configurar Auth.js v5 em `src/lib/auth.ts` (provider `Credentials` com verificação `bcryptjs` contra tabela `User`, estratégia JWT com `user.id` e `user.handle` no token/session) e route handler `src/app/api/auth/[...nextauth]/route.ts`.
- [x] **1.2** Configurar `src/middleware.ts` protegendo `/dashboard`, `/books`, `/read`, `/sessions`, `/profile`.
- [x] **1.3** Criar schemas Zod (`src/lib/validations/auth.ts`) e Server Actions (`src/actions/auth.actions.ts`: `registerUser`, `updateProfile`).
- [x] **1.4** Implementar páginas `/login` e `/register` com validação amigável e mensagens de erro claras.
- [x] **1.5** Criar layout autenticado `src/app/(app)/layout.tsx` com:
  - **Mobile:** `BottomNav` fixa (`Início`, `Estante`, botão central destaque `+ Ler`, `Perfil`);
  - **Desktop:** `Sidebar` lateral limpa.
- [x] **1.6** Implementar página `/profile` para editar nome, `@handle` (com validação de unicidade), fuso horário e botão de logout.

**Gate de Verificação — Fase 1:**
- Visitante deslogado acessando `/dashboard` é redirecionado para `/login`.
- Cadastro cria usuário com senha hasheada no banco e redireciona para o app.
- Atualização de `@handle` persiste no banco e impede handles duplicados.

---

## Fase 2 — Catálogo e Estante de Livros (`RF-02`)

**Objetivo:** Usuário busca livros na Google Books / Open Library ou cadastra manualmente, gerenciando sua estante e status.

- [x] **2.1** Implementar `src/server/services/book-search.ts`:
  - Consulta à Google Books API com normalização (`externalId`, `title`, `author`, `isbn`, `coverUrl` em HTTPS, `totalPages`);
  - Fallback automático para Open Library API em caso de erro/vazio;
  - Cache de 1h por query.
- [x] **2.2** Expor Route Handler autenticado `GET /api/books/search?q=...` com validação Zod.
- [x] **2.3** Criar `src/lib/validations/book.ts` e `src/actions/book.actions.ts` (`createBook`, `updateBook`, `updateBookStatus`, `deleteBook`) garantindo isolamento por `userId`.
- [x] **2.4** Implementar página `/books` (Estante) com filtros por status (`Lendo`, `Quero ler`, `Concluídos`, `Abandonados`), capa, barra de progresso (`currentPage / totalPages`) e estado vazio com CTA.
- [x] **2.5** Implementar `/books/new` com duas abas:
  - **Buscar livro:** input com debounce, lista de resultados com capa e adição em 1 clique;
  - **Cadastro manual:** formulário completo (título, autor, páginas, URL da capa, status).
- [x] **2.6** Implementar `/books/[id]` exibindo progresso, edição rápida do livro, mudança de status e lista de sessões vinculadas.

**Gate de Verificação — Fase 2:**
- Busca por "Duna" retorna resultados com capa e páginas e adiciona à estante em 1 clique.
- Cadastro manual funciona mesmo com capa vazia ou sem `totalPages`.
- Não é possível visualizar/editar um livro pertencente a outro usuário.

---

## Fase 3 — Domínio de Métricas, Registro Manual e Dashboard (`RF-04`, `RF-05`)

**Objetivo:** Usuário registra leituras manualmente, acompanha histórico no feed de atividades e vê métricas precisas.

- [x] **3.1** Implementar funções puras de domínio em `src/lib/domain/`:
  - `metrics.ts`: `calculatePace(pagesRead, durationSeconds)`, `calculateStreak(sessionDates, timezone)`, `formatDuration(seconds)`, `calculateBookProgress(currentPage, totalPages)`.
- [x] **3.2** Escrever testes unitários em `src/lib/domain/metrics.test.ts` cobrindo casos normais e edge cases (0 páginas, < 1 min, virada de dia em `America/Sao_Paulo`, múltiplas sessões no mesmo dia, livro sem `totalPages`).
- [x] **3.3** Criar `src/lib/validations/session.ts` e `src/actions/session.actions.ts` (`createManualSession`, `updateSession`, `deleteSession`), atualizando `book.currentPage` em transação Prisma quando `endPage > book.currentPage`.
- [x] **3.4** Implementar `/sessions/new` (formulário de registro manual com cálculo automático de `pagesRead`, seleção de livro, duração em h/min, data/hora, título e citação/nota).
- [x] **3.5** Implementar serviço `src/server/services/dashboard-stats.ts` (tempo na semana, páginas na semana, streak atual, pace médio).
- [x] **3.6** Implementar `/dashboard` com:
  - Grid de resumo semanal no topo;
  - Feed cronológico de `ActivityCard` (livro, tempo, páginas, pace, data, botão **"Compartilhar"**);
  - Banner se houver cronômetro ativo em andamento.
- [x] **3.7** Implementar `/sessions/[id]` (detalhe da sessão com edição, exclusão e atalho para o estúdio de cards).

**Gate de Verificação — Fase 3:**
- `npm run test` passa 100% dos testes de domínio (`metrics.test.ts`).
- Criar sessão manual com `endPage < startPage` ou duração `0` é bloqueado pela validação.
- Salvar sessão atualiza o dashboard e o progresso do livro imediatamente; excluir recalcula os totais.

---

## Fase 4 — Cronômetro de Leitura em Tempo Real (`RF-03`)

**Objetivo:** Experiência de cronômetro ao vivo, resiliente a bloqueio de tela e reload.

- [x] **4.1** Implementar funções puras em `src/lib/domain/timer.ts` (`computeElapsedSeconds(timer, now)`) + testes unitários em `timer.test.ts`.
- [x] **4.2** Criar Server Actions em `src/actions/timer.actions.ts`:
  - `startTimer(bookId)` (impede duplicidade via `ActiveTimer.userId @unique`);
  - `pauseTimer()` (consolida `accumulatedSeconds`);
  - `resumeTimer()` (atualiza `startedAt`);
  - `discardTimer()`;
  - `finishTimer(payload)` (transação Prisma: cria `ReadingSession`, atualiza `Book.currentPage` e opcionalmente marca livro como `FINISHED`, deleta `ActiveTimer`).
- [x] **4.3** Implementar `/read` e componente `LiveTimer`:
  - Se não houver `ActiveTimer`: seletor rápido de livro (pré-seleciona último `READING`) + botão grande **"Iniciar Leitura"** + link "Registrar manualmente";
  - Se houver `ActiveTimer`: display grande em fonte `tabular-nums`, controles **Pausar/Retomar**, **Finalizar** e **Descartar**;
  - Sincronização via `document.visibilitychange` para atualizar instantaneamente ao destravar a tela;
  - Alerta amigável se sessão > 12h ou < 1 min ao tentar finalizar.
- [x] **4.4** Implementar `FinishSessionModal` (revisão de duração ajustável, página inicial pré-preenchida, página final, opção de marcar livro como concluído, título da sessão, citação/nota) redirecionando após salvar para `/sessions/[id]/share` (ou `/sessions/[id]`) para incentivar o compartilhamento imediato!

**Gate de Verificação — Fase 4:**
- `timer.test.ts` passa 100%.
- Iniciar cronômetro, recarregar a página (F5) e aguardar 10s mantém o tempo exato sem zerar.
- Pausar, aguardar 10s, recarregar e retomar preserva o tempo pausado sem somar o intervalo pausado.
- Finalizar cria a `ReadingSession`, limpa `ActiveTimer` e atualiza a página atual do livro.

---

## Fase 5 — Gerador de Cards e Stickers para Instagram (`RF-06`)

**Objetivo:** Entregar a funcionalidade estrela: gerar PNGs em alta resolução (incluindo sticker transparente overlay) e compartilhar facilmente no celular ou desktop.

- [x] **5.1** Adicionar fontes locais em `public/fonts/` (ex.: `Inter-Regular.ttf`, `Inter-Bold.ttf`, `SpaceGrotesk-Bold.ttf`) para garantir tipografia nítida no Satori.
- [x] **5.2** Criar helper seguro de carregamento de capa (`fetchSafeCoverDataUri(coverUrl)`) com allowlist de domínios (`books.google.com`, `books.googleusercontent.com`, `covers.openlibrary.org`), timeout de 3s e retorno `null` em caso de falha (sem quebrar o card).
- [x] **5.3** Implementar templates em `src/server/services/card-renderer.tsx`:
  - `sticker` (`1080 × 1080`, `background: transparent`, variantes `sticker-light` e `sticker-dark`);
  - `story` (`1080 × 1920`, temas `dark`, `light`, `editorial`);
  - `feed` (`1080 × 1350`, temas `dark`, `light`, `editorial`);
  - Capa tipográfica de fallback quando o livro não tiver imagem;
  - Renderização condicional para `showCover`, `showPace`, `showProgress`, `showNotes`, `showHandle`.
- [x] **5.4** Implementar Route Handler `GET /api/sessions/[id]/card` validando autenticação, posse da sessão (`userId`) e query params via Zod, retornando `ImageResponse` (`image/png`).
- [x] **5.5** Implementar página `/sessions/[id]/share` (`CardStudio`):
  - Preview ao vivo responsivo em escala (com fundo quadriculado *checkerboard* quando `template === 'sticker'`);
  - Seletores rápidos de Template, Tema e Toggles;
  - Ações de exportação (`ShareButtons`):
    1. **Compartilhar no Instagram / Apps** via `navigator.share({ files: [pngFile] })` (quando `navigator.canShare` suportar);
    2. **Baixar PNG** (sempre disponível);
    3. **Copiar imagem** via `navigator.clipboard.write` (quando suportado, ótimo para colar sticker no Instagram Stories no iOS!).

**Gate de Verificação — Fase 5:**
- `GET /api/sessions/[id]/card?template=sticker&theme=sticker-light` retorna `200`, `image/png`, `1080×1080` com fundo realmente transparente.
- `GET /api/sessions/[id]/card?template=story` retorna `1080×1920` com capa do livro da Google Books renderizada sem erro de CORS.
- Testar exportação em um livro **sem capa**, **sem páginas** e **com título muito longo** (sem quebra/overflow de layout).
- Em celular real (ou emulador), Web Share API abre a folha nativa de compartilhamento com o PNG anexado; no desktop, faz download limpo do `.png`.

---

## Fase 6 — PWA, Landing Page e Polimento (`RF-07` & NFRs)

**Objetivo:** Tornar o app instalável no celular, polir a primeira impressão e blindar casos de borda.

- [x] **6.1** Configurar `public/manifest.webmanifest`, ícones PWA (`192x192`, `512x512`, `apple-touch-icon`) e metadata de viewport/theme-color em `src/app/layout.tsx`.
- [x] **6.2** Construir Landing Page `/` atraente e direta: headline clara ("Seu ritmo de leitura, em fluxo"), mockup visual do Sticker sobre foto + Card Story, e CTAs para criar conta/entrar.
- [x] **6.3** Revisar estados de loading (`loading.tsx` / Skeletons), estados vazios (*empty states*) e feedback via toast em todas as ações.
- [x] **6.4** Revisar responsividade mobile (`360px` a `430px`) garantindo ausência de overflow horizontal e áreas de toque >= `44px`.

**Gate de Verificação — Fase 6:**
- Chrome DevTools → Application → Manifest válido sem avisos críticos.
- Lighthouse Mobile (Performance, Accessibility, Best Practices) >= 90 nas páginas principais.

---

## Fase 7 — Verificação Final SDD e Preparação para Deploy

**Objetivo:** Validar 100% dos critérios de aceite da spec e deixar pronto para produção.

- [x] **7.1** Executar bateria completa:
  - `npx prisma validate`
  - `npm run lint`
  - `npm run typecheck`
  - `npm run test`
  - `npm run build`
- [ ] **7.2** Executar teste ponta a ponta final no deploy em produção (Vercel + Supabase) do **Core Loop completo**:
  1. Criar conta → definir `@handle`;
  2. Buscar e adicionar um livro;
  3. Iniciar cronômetro → pausar → recarregar página → retomar → finalizar informando páginas e citação;
  4. Conferir sessão e métricas no Dashboard;
  5. Gerar e baixar **Sticker Transparente** e **Story 9:16**;
  6. Criar sessão manual e excluir sessão de teste.
- [x] **7.3** Preparar deploy (Vercel + PostgreSQL gerenciado **Supabase** com `DATABASE_URL` Pooler + `DIRECT_URL`, `vercel.json` na região `gru1`, `npm run vercel-build` com `prisma migrate deploy` e `README.md`).

---

## Como Trabalhar com SDD Neste Repositório

1. **Antes de codar qualquer fase:** revisar os `RF-*` correspondentes em [01-product-spec.md](./01-product-spec.md) e os contratos em [02-technical-plan.md](./02-technical-plan.md).
2. **Mudou alguma regra durante a execução?** Atualizar a spec primeiro e depois o código (a pasta `specs/` é sempre a fonte da verdade).
3. **Marcar checkboxes** neste arquivo conforme cada tarefa passar no respectivo Gate de Verificação.
