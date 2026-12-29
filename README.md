# Pageflow

**Diário e cronômetro de leitura** mobile-first (PWA) para registrar sessões de leitura, acompanhar estante e ritmo (`páginas/hora`), e exportar **stickers PNG transparentes**, **Stories 9:16** (com cores ou blur da capa) e **cards Feed 4:5** prontos para o Instagram.

Construído com **Spec-Driven Development (SDD)** — veja as especificações completas em [`specs/`](./specs/):
- [01 — Especificação do Produto](./specs/01-product-spec.md)
- [02 — Planejamento Técnico](./specs/02-technical-plan.md)
- [03 — Plano de Implementação](./specs/03-implementation-plan.md)

---

## Stack

- **Next.js 15** (App Router, Server Actions, `next/og`) + **TypeScript** (`strict`)
- **Tailwind CSS v4** + **Radix UI / shadcn**
- **Prisma ORM** + **PostgreSQL** (Docker local · **Supabase** em produção)
- **Auth.js v5** (`Credentials` + JWT)
- **`sharp`** (extração de cores da capa estilo Instagram Stories + blur gaussiano real)
- **Vitest** (testes unitários de domínio, validações e serviços)

---

## Rodando localmente

### Pré-requisitos
- Node.js 22+
- Docker Desktop (para PostgreSQL local)

### Passos
```bash
# 1. Instalar dependências
npm install

# 2. Copiar variáveis de ambiente
cp .env.example .env

# 3. Subir PostgreSQL 16 (porta 5433)
docker compose up -d --wait

# 4. Aplicar migrations e popular dados demo
npx prisma migrate deploy
npm run db:seed

# 5. Iniciar servidor de desenvolvimento
npm run dev
```

Acesse **http://localhost:3000**  
**Conta demo:** `demo@pageflow.app` / `demo123456`

---

## Deploy em Produção (Vercel + Supabase)

### 1. Criar o banco no Supabase
1. Crie um projeto gratuito em [supabase.com](https://supabase.com) (região recomendada: **South America — São Paulo**).
2. Vá em **Connect** (ou **Project Settings → Database → Connection string**) e selecione **ORMs → Prisma**:
   - Copie a **Transaction pooler** (porta `6543`, contendo `?pgbouncer=true`) → será sua `DATABASE_URL`.
   - Copie a **Direct / Session connection** (porta `5432`) → será sua `DIRECT_URL`.

### 2. Publicar na Vercel
1. Faça push do repositório para o GitHub e importe o projeto em [vercel.com](https://vercel.com).
2. Configure as variáveis de ambiente (**Settings → Environment Variables**):
   - `DATABASE_URL` — URL **Transaction pooler** do Supabase (`porta 6543`)
   - `DIRECT_URL` — URL **Direct / Session** do Supabase (`porta 5432`)
   - `AUTH_SECRET` — segredo aleatório de 32 bytes (`openssl rand -base64 32`)
   - `AUTH_URL` — URL pública do projeto na Vercel (ex.: `https://pageflow.vercel.app`)
   - `GOOGLE_BOOKS_API_KEY` *(opcional — sem chave, a busca já usa Apple Books BR + BrasilAPI + Open Library)*
3. Clique em **Deploy**. O arquivo [`vercel.json`](./vercel.json) já está configurado para rodar na região **São Paulo (`gru1`)** executando `npm run vercel-build` (`prisma generate && prisma migrate deploy && next build`), criando todas as tabelas automaticamente no Supabase!

---

## Scripts úteis

```bash
npm run dev           # Servidor local com Turbopack
npm run typecheck     # Verificação de tipos TypeScript
npm run lint          # ESLint
npm run test          # Suíte de testes unitários (Vitest)
npm run build         # Build de produção Next.js
npm run db:studio     # Abrir Prisma Studio
```
