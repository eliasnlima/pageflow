# 02 — Planejamento Técnico (Technical Plan)

> **Baseado em:** [01-product-spec.md](./01-product-spec.md)  
> **Stack:** Next.js (App Router) · TypeScript · Prisma ORM · PostgreSQL · Tailwind CSS  

---

## 1. Visão Geral da Arquitetura

O sistema será construído como um **monólito modular full-stack** em **Next.js (App Router)** com fronteiras claras entre domínio, persistência (Prisma) e interface (Server Components + Client Components isolados onde há interatividade).

```mermaid
flowchart TB
    subgraph Client["Browser / PWA (Mobile-First)"]
        UI["Next.js Pages & React Components"]
        TimerUI["Cronômetro (Client + Visibility API)"]
        CardEditor["Editor/Preview de Cards"]
        Share["Web Share API / Download PNG"]
    end

    subgraph Server["Next.js App Router Server"]
        SA["Server Actions (Livros, Sessões, Timer, Perfil)"]
        Auth["Auth Middleware & Session (Auth.js v5)"]
        CardAPI["GET /api/sessions/[id]/card (next/og Satori)"]
        BookAPI["GET /api/books/search (Google Books + Open Library)"]
        Domain["Domain Services (Pace, Streak, Timer Math)"]
    end

    subgraph Data["Persistência & Serviços Externos"]
        Prisma["Prisma ORM"]
        PG[("PostgreSQL 16")]
        GBooks["Google Books API"]
        OpenLib["Open Library API"]
    end

    UI --> SA
    TimerUI --> SA
    CardEditor --> CardAPI
    CardAPI --> Share
    UI --> BookAPI

    SA --> Auth
    SA --> Domain
    Domain --> Prisma
    CardAPI --> Prisma
    Prisma --> PG

    BookAPI --> GBooks
    BookAPI -.->|"Fallback"| OpenLib
```

---

## 2. Stack Tecnológica e Bibliotecas

| Camada | Tecnologia | Justificativa |
|---|---|---|
| **Framework** | Next.js 15+ (App Router) | Full-stack integrado (SSR, Server Actions, Route Handlers, `next/og`). |
| **Linguagem** | TypeScript (`strict: true`) | Tipagem ponta a ponta entre Prisma, Zod e UI. |
| **Estilização** | Tailwind CSS + `shadcn/ui` + `lucide-react` | Agilidade na UI mobile-first com acessibilidade pronta (Radix). |
| **ORM** | Prisma ORM | Schema declarativo, migrations versionadas e client 100% tipado. |
| **Banco de Dados** | PostgreSQL 16 | Relacional robusto; roda via Docker local e Neon/Supabase em produção. |
| **Autenticação** | Auth.js v5 (`next-auth`) + `bcryptjs` | Padrão consolidado no Next.js App Router (JWT session + Credentials + Google OAuth opcional). |
| **Validação** | Zod + `react-hook-form` | Contrato único de validação no cliente e no servidor. |
| **Geração de Cards PNG** | `next/og` (`ImageResponse` / Satori) | Renderização PNG server-side em alta resolução (1080px), **com suporte nativo a transparência** e sem bugs de CORS/Safari. |
| **Datas / Timezone** | `date-fns` + `@date-fns/tz` | Cálculo confiável de streaks e agrupamentos semanais no fuso horário do leitor. |
| **Testes** | Vitest (unit/domain) + Playwright (E2E crítico) | Verificação automatizada das regras definidas na spec. |

---

## 3. Decisões Arquiteturais Críticas (ADRs)

### ADR-01: Geração de Cards PNG no Servidor (`next/og`) em vez de `html2canvas` no Cliente
- **Problema:** Bibliotecas client-side (`html2canvas`, `html-to-image`) sofrem frequentemente com:
  1. Erro de *tainted canvas* (CORS) ao desenhar capas vindas do Google Books / Open Library;
  2. Inconsistências de renderização de fontes e transparência no Safari iOS (principal navegador de usuários de Instagram);
  3. Resolução dependente da tela do dispositivo.
- **Decisão:**
  - O **preview interativo** na tela de customização é renderizado com componentes React leves (resposta instantânea aos toggles).
  - A **imagem final compartilhável** é gerada por `GET /api/sessions/[id]/card` usando `ImageResponse` (`next/og`), em dimensões exatas:
    - `sticker`: `1080 × 1080` (ou `1080 × 720`) com fundo `transparent` (PNG-32 com canal alpha real);
    - `story`: `1080 × 1920` (9:16);
    - `feed`: `1080 × 1350` (4:5).
  - O servidor busca a capa do livro (com validação de host permitida + timeout de 3s + fallback visual elegante caso a capa falhe) e carrega fontes locais (`.ttf`/`.woff` em `public/fonts` ou bundle) para tipografia idêntica em todos os dispositivos.
  - No cliente, o botão **Compartilhar** obtém o `Blob` dessa rota e dispara `navigator.share({ files: [new File([blob], ...)] })` com fallback transparente para download direto (`<a download>`).

### ADR-02: Persistência e Precisão do Cronômetro (`ActiveTimer`)
- **Problema:** Contadores baseados em `setInterval(() => setSec(s => s + 1), 1000)` congelam quando o celular bloqueia a tela ou a aba vai para background.
- **Decisão:**
  - Persistir o estado do cronômetro na tabela `ActiveTimer` (relação `1:1` com `User`, garantindo unicidade via `@unique` em `userId`).
  - Fórmula puramente determinística baseada em timestamps:
    - `status === 'PAUSED'`: `elapsedSeconds = accumulatedSeconds`
    - `status === 'RUNNING'`: `elapsedSeconds = accumulatedSeconds + Math.floor((now - startedAt) / 1000)`
  - Ao pausar: `accumulatedSeconds += Math.floor((now - startedAt) / 1000)`, `startedAt = null`, `status = 'PAUSED'`.
  - Ao retomar: `startedAt = now`, `status = 'RUNNING'`.
  - No front-end, `requestAnimationFrame` ou `setInterval(250ms)` recalcula a diferença contra `Date.now()` (com pequeno offset de clock servidor-cliente se necessário) e escuta o evento `document.visibilitychange` para ressincronizar ao destravar a tela.

### ADR-03: Busca de Livros Multi-Fonte Gratuita, Paginação e Precisão de Páginas
- **Decisão:** Encapsular a busca em `src/server/services/book-search.ts` com estratégia multi-fonte 100% gratuita, paginação real (`page >= 1`, `PAGE_SIZE = 12`) e resolução prioritária de páginas da edição brasileira:
  1. **Consulta por ISBN (10 ou 13 dígitos):** Consulta em paralelo **BrasilAPI** (`/api/isbn/v1/{isbn}`) e **Open Library Books API** (`/api/books?bibkeys=ISBN:...&jscmd=data`) para garantir título, capa e contagem exata de páginas mesmo quando a CBL retornar `0`/`null`; fallback para Google Books (se houver chave) e Open Library Search.
  2. **Consulta por título/autor paginada (`GET /api/books/search?q=<termo>&page=<n>`):**
     - Retorna `{ results, provider, page, hasMore }`.
     - Quando `GOOGLE_BOOKS_API_KEY` estiver configurada no `.env`, consulta a **Google Books API** com `startIndex = (page - 1) * 12`.
     - Sem API key (ou se Google retornar erro/429), consulta **Apple Books BR** (`limit=100`, cacheado 1h e fatiado por página) e **Open Library** (incluindo campo `editions.title` para casar títulos em português e `editions.isbn` para coletar ISBNs brasileiros `97885...`/`97865...`). Quando os resultados da Apple acabam, a paginação continua automaticamente com resultados deduplicados da Open Library.
  3. **Resolução exata de páginas (zero falsos-positivos):**
     - Correspondência estrita entre Apple e Open Library comparando título principal e títulos de edições em português + qualquer sobrenome de autor (lidando com tradutores separados por `&`/`,`), bloqueando colisões entre sequências (ex.: *"Messias de Duna"* ≠ *"Duna"*) e box/coleções.
     - Resolução em lote via `openlibrary.org/api/books?bibkeys=ISBN:...&jscmd=data` (e fallback rápido na BrasilAPI) priorizando ISBNs brasileiros (`97885`/`97865`) sobre a mediana global (`number_of_pages_median`) e descartando valores inválidos (`< 10` ou `> 10000`).
     - Enriquecimento focado (`enrichBookMetadata`) ao salvar caso algum livro ainda não possua `totalPages`, além de permitir ao leitor informar ou ajustar o total de páginas da sua edição diretamente na interface antes de salvar.
  4. **Cache:** Cache de 1 hora por query (`next: { revalidate: 3600 }`).
  5. **Segurança (SSRF):** Qualquer fetch server-side de imagem de capa (para o gerador de cards) valida que o domínio pertence a uma allowlist segura (`books.google.com`, `books.googleusercontent.com`, `covers.openlibrary.org`, `*.mzstatic.com`, ou domínio próprio de storage).

### ADR-04: Preparação para v2.0 (Social) sem Over-Engineering
- O modelo `ReadingSession` já inclui `visibility` (`PRIVATE` por padrão no MVP, preparado para `PUBLIC` na v2) e `User` já inclui `handle` único (usado na assinatura do card no MVP e futuro perfil `/@handle` na v2).

---

## 4. Modelagem de Dados (`prisma/schema.prisma`)

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

enum BookStatus {
  WANT_TO_READ
  READING
  FINISHED
  ABANDONED
}

enum SessionSource {
  TIMER
  MANUAL
}

enum SessionVisibility {
  PRIVATE
  PUBLIC
}

enum TimerStatus {
  RUNNING
  PAUSED
}

model User {
  id           String   @id @default(cuid())
  name         String
  email        String   @unique
  passwordHash String
  handle       String?  @unique
  avatarUrl    String?
  timezone     String   @default("America/Sao_Paulo")
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt

  books       Book[]
  sessions    ReadingSession[]
  activeTimer ActiveTimer?
}

model Book {
  id          String     @id @default(cuid())
  userId      String
  title       String
  author      String
  isbn        String?
  externalId  String?    // ex: "google:<id>" ou "openlib:<key>"
  coverUrl    String?
  totalPages  Int?
  currentPage Int        @default(0)
  status      BookStatus @default(READING)
  createdAt   DateTime   @default(now())
  updatedAt   DateTime   @updatedAt

  user         User             @relation(fields: [userId], references: [id], onDelete: Cascade)
  sessions     ReadingSession[]
  activeTimers ActiveTimer[]

  @@index([userId, status])
  @@index([userId, updatedAt(sort: Desc)])
}

model ReadingSession {
  id              String            @id @default(cuid())
  userId          String
  bookId          String
  title           String?           // ex: "Leitura da noite"
  notes           String?           // citação ou comentário opcional
  startedAt       DateTime
  endedAt         DateTime
  durationSeconds Int               // >= 60
  startPage       Int?
  endPage         Int?
  pagesRead       Int?              // calculado ou informado manualmente
  source          SessionSource     @default(TIMER)
  visibility      SessionVisibility @default(PRIVATE)
  createdAt       DateTime          @default(now())
  updatedAt       DateTime          @updatedAt

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)
  book Book @relation(fields: [bookId], references: [id], onDelete: Cascade)

  @@index([userId, startedAt(sort: Desc)])
  @@index([bookId, startedAt(sort: Desc)])
}

model ActiveTimer {
  id                 String      @id @default(cuid())
  userId             String      @unique
  bookId             String
  status             TimerStatus @default(RUNNING)
  startedAt          DateTime?   // timestamp do início do trecho atual (quando RUNNING)
  accumulatedSeconds Int         @default(0)
  createdAt          DateTime    @default(now())
  updatedAt          DateTime    @updatedAt

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)
  book Book @relation(fields: [bookId], references: [id], onDelete: Cascade)
}
```

### Regras de Integridade de Domínio (Aplicadas em Transações Prisma)
1. **Finalizar Cronômetro (`finishTimer`):** Executa em `prisma.$transaction`:
   - Cria o registro em `ReadingSession`;
   - Atualiza `Book.currentPage` (se `endPage > book.currentPage`) e opcionalmente `Book.status = FINISHED` (se o usuário confirmar conclusão);
   - Remove o registro de `ActiveTimer`.
2. **Isolamento Multi-Tenant:** Toda query de leitura/escrita filtra explicitamente por `userId: session.user.id` (nunca confiar apenas no `id` do recurso vindo da URL).

---

## 5. Arquitetura de Rotas (Next.js App Router)

### Páginas (UI)
| Rota | Acesso | Responsabilidade |
|---|---|---|
| `/` | Público | Landing page concisa com preview do card Instagram + CTA Entrar/Criar conta (redireciona para `/dashboard` se logado). |
| `/login` e `/register` | Público | Fluxos de autenticação. |
| `/dashboard` | Privado | Home Pageflow: métricas da semana (tempo, páginas, streak, pace) + feed cronológico das sessões + botão de compartilhar em cada card. |
| `/books` | Privado | Estante com abas (`Lendo`, `Quero ler`, `Concluídos`, `Todos`) + modal/página de adicionar livro. |
| `/books/new` | Privado | Busca na Google Books / Open Library + aba de cadastro manual. |
| `/books/[id]` | Privado | Detalhe do livro, barra de progresso, edição e histórico de sessões daquele livro. |
| `/read` | Privado | **Tela do Cronômetro ao Vivo** (seleção de livro, play/pause/resume/finish, formulário de conclusão pós-sessão) + atalho para registro manual. |
| `/sessions/new` | Privado | Formulário dedicado de **Registro Manual** de leitura. |
| `/sessions/[id]` | Privado | Detalhe da atividade + botão em destaque para abrir o gerador de card. |
| `/sessions/[id]/share` | Privado | **Estúdio de Cards para Instagram** (seletor de template, tema, toggles, preview ao vivo, botão Compartilhar / Baixar PNG / Copiar). |
| `/profile` | Privado | Edição de nome, `@handle`, fuso horário e logout. |

### Route Handlers (API) & Server Actions
- **Server Actions (`src/actions/`):**
  - `auth.actions.ts`: `registerUser`, `updateProfile`
  - `book.actions.ts`: `createBook`, `updateBook`, `deleteBook`, `updateBookStatus`
  - `timer.actions.ts`: `startTimer`, `pauseTimer`, `resumeTimer`, `discardTimer`, `finishTimer`
  - `session.actions.ts`: `createManualSession`, `updateSession`, `deleteSession`
- **Route Handlers (`src/app/api/`):**
  - `POST /api/auth/[...nextauth]` — Auth.js v5
  - `GET /api/books/search?q=<termo>&page=<n>` — Busca externa paginada e normalizada com resolução prioritária de páginas da edição brasileira (`results`, `provider`, `page`, `hasMore`)
  - `GET /api/sessions/[id]/card` — Gera e retorna `image/png` via `next/og`. Query params validados por Zod:
    - `template`: `sticker` | `story` | `feed`
    - `theme`: `dark` | `light` | `editorial` | `sticker-light` | `sticker-dark`
    - `showCover`: `0 | 1`
    - `showPace`: `0 | 1`
    - `showProgress`: `0 | 1`
    - `showNotes`: `0 | 1`
    - `showHandle`: `0 | 1`

---

## 6. Estrutura de Diretórios

```text
pageflow/
├── specs/                          # Fonte da verdade (Spec-Driven Development)
│   ├── 01-product-spec.md
│   ├── 02-technical-plan.md
│   └── 03-implementation-plan.md
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   └── seed.ts                     # Dados de exemplo para dev
├── public/
│   ├── fonts/                      # Fontes locais usadas no app e no gerador Satori
│   ├── icons/                      # Ícones PWA (192x192, 512x512, maskable)
│   └── manifest.webmanifest
├── src/
│   ├── app/
│   │   ├── (auth)/                 # /login, /register
│   │   ├── (app)/                  # Layout autenticado com BottomNav mobile + Sidebar desktop
│   │   │   ├── dashboard/
│   │   │   ├── books/
│   │   │   ├── read/
│   │   │   ├── sessions/
│   │   │   └── profile/
│   │   ├── api/
│   │   │   ├── auth/[...nextauth]/
│   │   │   ├── books/search/
│   │   │   └── sessions/[id]/card/
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── actions/                    # Next.js Server Actions (validação Zod + auth)
│   ├── components/
│   │   ├── ui/                     # Componentes base shadcn/ui
│   │   ├── layout/                 # BottomNav, Sidebar, PageHeader
│   │   ├── books/                  # BookCard, BookSearch, BookForm
│   │   ├── timer/                  # LiveTimer, FinishSessionModal
│   │   ├── sessions/               # ActivityCard, ManualSessionForm, StatsSummary
│   │   └── share/                  # CardStudio, CardPreview, ShareButtons
│   ├── lib/
│   │   ├── auth.ts                 # Configuração Auth.js v5
│   │   ├── prisma.ts               # Singleton PrismaClient
│   │   ├── validations/            # Schemas Zod por domínio
│   │   └── domain/                 # Funções puras testáveis (pace, streak, timer, formatters)
│   └── server/
│       └── services/
│           ├── book-search.ts      # Google Books + Open Library
│           ├── card-renderer.tsx   # Templates Satori (Sticker, Story, Feed)
│           └── dashboard-stats.ts  # Agregações de métricas e streak
├── docker-compose.yml              # PostgreSQL 16 local
├── vitest.config.ts
└── .env.example
```

---

## 7. Especificação dos Templates de Card (`card-renderer.tsx`)

Identidade visual **Pageflow** (paleta editorial: papel quente `#F6F4EE`, tinta carvão `#141413`, verde floresta `#165B43` e tipografia serif `Newsreader` + `Inter`):

1. **Template `sticker` (1080×1080, fundo `transparent`)**
   - Estrutura limpa vertical/compacta sem caixa opaca:
     - **Tempo de Leitura** em tipografia display grande (`tabular-nums`, ex.: `42 min` ou `1h 15m`);
     - **Páginas** + **Ritmo** lado a lado (`34 págs · 48 pág/h`);
     - Divisor sutil + **Título do livro** e **Autor**;
     - Rodapé discreto com mini-ícone/marca **PAGEFLOW** + `@handle` (se ativado).
   - Variantes: `sticker-light` (texto branco + sombra suave legível sobre fotos escuras) e `sticker-dark` (texto grafite para fotos claras).

2. **Template `story` (1080×1920, 9:16)**
   - Fundos disponíveis: `cover-gradient` (cores extraídas da capa), `cover-blur` (capa desfocada com vinheta via `sharp`), `dark` (grafite/índigo noturno), `light` (papel claro/índigo) e `editorial` (gradiente assinatura Pageflow índigo `#6D5BFF` → `#110E29`).
   - Capa do livro centralizada com sombra realista (ou capa tipográfica elegante se o livro não tiver imagem).
   - Grid 3 colunas de métricas: **TEMPO**, **PÁGINAS**, **RITMO**.
   - Barra de progresso do livro (`Página 142 de 320 · 44%`).
   - Bloco de citação/nota (quando preenchida e ativada).
   - Data formatada + `@handle` + assinatura **PAGEFLOW**.

3. **Template `feed` (1080×1350, 4:5)**
   - Mesma linguagem visual do Story, com layout compacto otimizado para o aspect ratio 4:5 do feed do Instagram.

---

## 8. Variáveis de Ambiente e Infraestrutura

```env
# Banco de Dados (local: Docker | produção: Supabase Pooler + Direct)
DATABASE_URL="postgresql://postgres:postgres@localhost:5433/pageflow?schema=public"
DIRECT_URL="postgresql://postgres:postgres@localhost:5433/pageflow?schema=public"

# Auth.js v5
AUTH_SECRET="gerar-com-openssl-rand-base64-32"
AUTH_URL="http://localhost:3000"

# APIs Externas (opcional — Google Books funciona sem chave com cota menor; chave recomendada)
GOOGLE_BOOKS_API_KEY=""
```

### Estratégia de Verificação e Testes
- **Unitários (Vitest):**
  - `src/lib/domain/timer.test.ts` — precisão de `RUNNING`, `PAUSED`, retomada e elapsed.
  - `src/lib/domain/metrics.test.ts` — `calculatePace`, `calculateStreak` (incluindo virada de meia-noite em `America/Sao_Paulo`, múltiplas sessões no mesmo dia, quebra de sequência).
  - `src/lib/validations/*.test.ts` — validação de `endPage >= startPage`, duração mínima, query params do gerador de card.
- **Verificação de Build & Tipos:** `npx prisma validate`, `npm run typecheck`, `npm run lint`, `npm run build`.
- **Verificação Funcional:** Testar `GET /api/sessions/[id]/card?template=sticker` validando status `200`, `Content-Type: image/png` e canal alpha transparente.
