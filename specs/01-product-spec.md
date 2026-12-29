# 01 — Especificação do Produto (Product Spec)

> **Metodologia:** Spec-Driven Development (SDD)  
> **Projeto:** Pageflow  
> **Versão:** 1.0 (MVP)  
> **Plataforma:** Web App Responsivo / PWA (Mobile-First)  

---

## 1. Visão do Produto

O **Pageflow** é um aplicativo web mobile-first (PWA) criado para leitores que desejam **registrar suas sessões de leitura como atividades**, acompanhar sua evolução ao longo do tempo e **compartilhar seus resultados no Instagram** com estética esportiva/editorial (cards e stickers transparentes prontos para Stories e Feed).

### Problema
Leitores frequentemente compartilham fotos dos livros que estão lendo no Instagram Stories, mas não têm uma forma simples, bonita e padronizada de registrar **quanto tempo leram**, **quantas páginas avançaram** e transformar essa sessão em um card ou sticker transparente minimalista para sobrepor à foto do livro.

### Proposta de Valor do MVP
1. **Registrar sem fricção:** iniciar um cronômetro ao abrir o livro (ou lançar manualmente depois).
2. **Acompanhar progresso real:** gerenciar estante de livros, páginas lidas, tempo total e ritmo de leitura (*pace*).
3. **Compartilhar com orgulho:** gerar em 1 clique um **card completo (9:16 / 4:5)** ou um **sticker PNG transparente** com os dados da sessão para postar diretamente no Instagram.

---

## 2. Escopo do MVP vs. Evolução (Pós-MVP)

### Dentro do Escopo (MVP v1.0)
- Autenticação de usuários (cadastro, login, logout e edição básica de perfil).
- Catálogo e Estante Pessoal de livros (busca via API externa + cadastro manual).
- Cronômetro de leitura em tempo real (com persistência contra fechamento/reload da aba e bloqueio de tela).
- Registro manual de sessões de leitura (retroativo ou sem cronômetro).
- Histórico pessoal de atividades (feed cronológico de sessões) + estatísticas resumidas.
- Gerador de cards compartilháveis para Instagram (PNG transparente estilo sticker overlay, Story 9:16 e Post 4:5) com download direto e Web Share API nativa.
- Instalação como PWA (manifesto, ícones e navegação mobile-first).

### Fora do Escopo do MVP (Backlog v2.0+)
- Feed social público/amigos (seguir usuários, kudos/curtidas, comentários).
- Clubes de leitura, rankings semanais e desafios coletivos.
- Gamificação avançada (badges, heatmap anual completo, notificações push de lembrete).
- Leitor de código de barras (ISBN via câmera) e importação do Goodreads/Skoob.
- Integração oficial via Instagram Graph API / deep link nativo iOS/Android.

> **Diretriz SDD:** Embora o Feed Social fique para a v2.0, o modelo de dados e os componentes de UI do MVP devem ser projetados de forma limpa para suportar perfis públicos e interações sociais sem reescrita estrutural.

---

## 3. Personas e Fluxos Principais

### Persona Principal — "Leitor Conectado"
- Lê de 15 a 60 minutos por dia (em casa, no transporte ou em cafeterias).
- Gosta de acompanhar metas de leitura e compartilha livros/trechos no Instagram (Bookstagram ou perfil pessoal).
- Usa principalmente o celular durante a leitura.

### Fluxo Principal do Usuário (Core Loop)

```mermaid
flowchart LR
    A["1. Seleciona/Cadastra Livro"] --> B{"2. Como registrar?"}
    B -->|"Ao vivo"| C["Cronômetro em Tempo Real"]
    B -->|"Retroativo"| D["Registro Manual"]
    C --> E["3. Finaliza Sessão (Páginas + Nota)"]
    D --> E
    E --> F["4. Sessão Salva no Histórico + Progresso Atualizado"]
    F --> G["5. Gerador de Card / Sticker Instagram"]
    G --> H["6. Web Share API ou Download PNG"]
```

---

## 4. Requisitos Funcionais e Critérios de Aceite

### RF-01: Autenticação e Perfil do Leitor
O usuário deve poder criar uma conta e manter seus livros e sessões sincronizados entre dispositivos.

- **RF-01.1:** Cadastro com nome, e-mail e senha (ou login social Google opcional na configuração).
- **RF-01.2:** Login, logout e proteção de rotas privadas.
- **RF-01.3:** Página de perfil simples permitindo editar nome, `@handle` (exibido opcionalmente no card) e avatar.

**Critérios de Aceite:**
- **Dado** um visitante não autenticado, **quando** acessar `/app` ou qualquer rota interna, **então** deve ser redirecionado para `/login`.
- **Dado** um usuário autenticado, **quando** salvar seu `@handle` no perfil, **então** esse handle fica disponível para aparecer como assinatura nos cards gerados.

---

### RF-02: Catálogo e Estante de Livros
O usuário deve gerenciar os livros que está lendo, quer ler ou já finalizou.

- **RF-02.1 (Busca Externa com Paginação e Páginas Precisas):** Pesquisar livros por título, autor ou ISBN consultando fontes gratuitas (BrasilAPI, Google Books quando configurada, Apple Books BR e Open Library), com:
  - **Paginação ("Ver mais livros"):** botão ao final da lista de resultados para carregar mais livros sob demanda sem perder os resultados já carregados;
  - **Contagem de páginas confiável:** priorizar o número exato de páginas da edição brasileira (ISBN `97885`/`97865`) com correspondência estrita de título/autor (evitando atribuir páginas de outro volume ou coleção) e permitir ajustar/informar o total de páginas da própria edição antes ou depois de adicionar à estante.
- **RF-02.2 (Cadastro Manual):** Permitir cadastrar um livro manualmente informando: título (obrigatório), autor (obrigatório), total de páginas (opcional, recomendado), URL ou upload de capa (opcional).
- **RF-02.3 (Estante e Status):** Cada livro na estante do usuário possui um status:
  - `READING` (Lendo agora)
  - `WANT_TO_READ` (Quero ler)
  - `FINISHED` (Concluído)
  - `ABANDONED` (Abandonado)
- **RF-02.4 (Progresso do Livro):** O livro mantém `currentPage` e `totalPages`, exibindo porcentagem de conclusão (`0%` a `100%`).
- **RF-02.5 (Edição e Remoção):** Editar dados do livro (ex.: corrigir número de páginas) ou arquivar/excluir.

**Critérios de Aceite:**
- **Dado** que o usuário busca "Duna" na tela de adicionar livro, **quando** selecionar um resultado, **então** o livro é salvo em sua estante com título, autor, capa e número de páginas preenchidos automaticamente.
- **Dado** que um livro não existe na busca externa, **quando** o usuário clicar em "Cadastrar manualmente", **então** poderá criar o livro e iniciar sessões normalmente.
- **Dado** que o usuário termina uma sessão atingindo `endPage >= totalPages`, **então** o sistema sugere marcar o livro como `FINISHED`.

---

### RF-03: Cronômetro de Leitura em Tempo Real
Experiência focada em gravação de atividade ao vivo.

- **RF-03.1:** Selecionar um livro da estante (pré-seleciona o último livro com status `READING`) e iniciar o cronômetro.
- **RF-03.2:** Controles claros: **Iniciar**, **Pausar**, **Retomar**, **Finalizar** e **Descartar** (com confirmação).
- **RF-03.3 (Precisão e Persistência):** O tempo decorrido **não** pode depender apenas de incrementos em memória (`setInterval`). Deve ser calculado a partir de timestamps reais (`startedAt`, `pausedAt`, `accumulatedMs`) persistidos no banco de dados (ou `localStorage` sincronizado com o backend) para sobreviver a:
  - Bloqueio da tela do celular;
  - Troca de aba/aplicativo;
  - Reload acidental do navegador.
- **RF-03.4 (Tela de Conclusão):** Ao clicar em **Finalizar**, o usuário revisa:
  - Duração total (ajustável manualmente se esqueceu de pausar);
  - Página inicial (pré-preenchida com `book.currentPage`) e Página final;
  - Título opcional da sessão (ex.: *"Leitura da manhã com café"*);
  - Nota ou citação favorita (opcional, exibível no card).

**Critérios de Aceite:**
- **Dado** um cronômetro ativo há 5 minutos, **quando** o usuário bloquear a tela por 10 minutos e retornar, **então** o cronômetro exibe `15:00` sem perda de tempo.
- **Dado** um cronômetro ativo, **quando** o usuário recarregar a página, **então** a sessão ativa é restaurada automaticamente no estado correto (rodando ou pausada).
- **Dado** que o usuário tenta iniciar uma nova sessão enquanto já existe uma ativa, **então** o sistema direciona para a sessão em andamento (apenas 1 cronômetro ativo por usuário).

---

### RF-04: Registro Manual de Sessão
Permite registrar leituras feitas sem usar o cronômetro ao vivo.

- **RF-04.1:** Formulário com: Livro, Data/Hora da leitura, Duração (horas e minutos), Página inicial, Página final (ou quantidade de páginas lidas), Título da sessão (opcional) e Nota/Citação (opcional).
- **RF-04.2:** Cálculo automático de `pagesRead = endPage - startPage` quando ambas forem informadas, permitindo também informar apenas `pagesRead` caso o livro não tenha numeração tradicional (ex.: audiobook ou e-book por porcentagem).

**Critérios de Aceite:**
- **Dado** que o usuário informa duração `0` minutos, **então** o formulário bloqueia o envio com mensagem de validação.
- **Dado** que o usuário informa `endPage < startPage`, **então** o formulário exibe erro claro de validação.
- **Dado** que a sessão manual é mais recente que o progresso atual do livro e tem `endPage > book.currentPage`, **então** `book.currentPage` é atualizado automaticamente.

---

### RF-05: Histórico de Atividades e Métricas Essenciais
Visão consolidada das leituras realizadas em um feed cronológico pessoal.

- **RF-05.1 (Resumo do Período):** No topo da Home/Dashboard, exibir cartões de métricas rápidas:
  - Tempo total lido na semana (e/ou mês);
  - Total de páginas lidas no período;
  - Sequência atual de dias lendo (*Streak* simples em dias consecutivos);
  - Ritmo médio (*Reading Pace* em páginas/hora).
- **RF-05.2 (Lista de Sessões):** Feed cronológico (mais recentes primeiro) exibindo para cada atividade:
  - Título da sessão + Data/hora;
  - Capa em miniatura, título e autor do livro;
  - Métricas destacadas: **Tempo**, **Páginas** e **Ritmo (pág/h)**;
  - Ação rápida em destaque: **"Compartilhar no Instagram"**;
  - Menu para editar ou excluir a sessão.
- **RF-05.3 (Detalhe da Sessão):** Tela dedicada `/sessions/[id]` exibindo todos os detalhes da atividade, citação registrada e atalho direto para o gerador de card.

**Critérios de Aceite:**
- **Dado** uma sessão de 30 minutos e 20 páginas, **então** o ritmo exibido deve ser `40 pág/h`.
- **Dado** a exclusão de uma sessão, **então** ela é removida do histórico e os totalizadores do dashboard são recalculados imediatamente.

---

### RF-06: Gerador de Cards Compartilháveis para Instagram
Funcionalidade diferenciadora do produto. Acessível logo após salvar uma sessão ou a partir de qualquer sessão no histórico.

- **RF-06.1 (Formatos / Templates no MVP):**
  1. **Sticker Transparente (Overlay — PNG com canal alpha):** Fundo 100% transparente com tipografia nítida (versão **Texto Branco** para fotos escuras e **Texto Escuro** para fotos claras), contendo métricas principais (Tempo, Páginas, Ritmo), nome do livro/autor e marca d'água discreta **PAGEFLOW**. Ideal para o usuário colar por cima da foto do livro no Instagram Stories.
  2. **Story Completo (9:16 — 1080×1920px):** Card pronto para postar inteiro nos Stories, com capa do livro em destaque, fundo estilizado (gradiente escuro/papel/Pageflow, cores extraídas da capa ou blur da capa), estatísticas em grid, barra de progresso do livro e data.
  3. **Card Feed / Retrato (4:5 — 1080×1350px):** Layout equilibrado para publicação no Feed do Instagram.

- **RF-06.2 (Personalização Rápida):**
  - Escolher template (`Sticker Transparente`, `Story 9:16`, `Feed 4:5`);
  - Escolher fundo/tema (`Cores da Capa` — gradiente extraído das cores da capa estilo Instagram Stories, `Capa Blur` — capa desfocada em tela cheia com vinheta, `Escuro`, `Papel Claro`, `Pageflow Índigo`, ou `Texto Branco/Escuro` no sticker);
  - Toggles para exibir/ocultar: Capa do livro, Ritmo (pág/h), Progresso (%), Citação/Nota, `@handle` do usuário.

- **RF-06.3 (Preview em Tempo Real):** Visualização instantânea em escala no editor antes de exportar (com fundo xadrez *checkerboard* ou simulação clara/escura quando no modo Sticker Transparente para deixar evidente a transparência).

- **RF-06.4 (Exportação e Compartilhamento):**
  - **Botão Principal — "Compartilhar":** Usa `navigator.share({ files: [pngFile], title, text })` (Web Share API) em dispositivos móveis compatíveis, abrindo o sheet nativo do iOS/Android (onde o usuário seleciona Instagram Stories/Feed diretamente ou salva na galeria).
  - **Botão Secundário — "Baixar PNG":** Faz download direto do arquivo `.png` em alta resolução (`pageflow-<slug>.png`).
  - **Copiar Sticker (opcional/progressivo):** Quando suportado pelo navegador (`navigator.clipboard.write`), botão "Copiar imagem" para colar direto no editor de Stories do Instagram no iOS!

**Critérios de Aceite:**
- **Dado** o template Sticker Transparente, **quando** o usuário baixar o PNG, **então** o arquivo resultante deve possuir canal alpha real (fundo transparente, sem retângulo branco/preto).
- **Dado** um livro cuja capa veio da Google Books / Open Library, **quando** o card for gerado, **então** a capa deve renderizar sem falha de CORS (*tainted canvas*) e com nitidez em alta resolução (`1080px` de largura).
- **Dado** um navegador desktop sem suporte a `navigator.canShare({ files })`, **então** o botão principal executa automaticamente o download do PNG sem exibir erro ao usuário.

---

### RF-07: Experiência Mobile-First e PWA
- Layout otimizado para telas de 360px a 430px (smartphones) com barra de navegação inferior fixa (*Bottom Navigation*: **Início**, **Estante**, **+ Ler [CTA central destaque]**, **Perfil**) e adaptação limpa para desktop (sidebar ou top navbar).
- `manifest.webmanifest` configurado (nome, ícones 192x192 e 512x512, `display: standalone`, `theme_color`) permitindo "Adicionar à Tela de Início" no iOS e Android.

---

## 5. Requisitos Não-Funcionais

| Categoria | Requisito |
|---|---|
| **Performance** | Carregamento inicial (LCP) < 2.5s em 4G; geração do card PNG < 2s. |
| **Segurança** | Senhas com hash seguro (`argon2` ou `bcryptjs`), cookies `HttpOnly/Secure/SameSite=Lax`, validação de schema (Zod) em todas as Server Actions / API Routes, isolamento estrito por `userId` em todas as queries Prisma. |
| **Confiabilidade do Timer** | Diferença máxima de 1 segundo após bloqueio de tela ou reload; tolerância a desconexão momentânea durante a leitura. |
| **Qualidade Visual** | Estética editorial + atlética (tipografia tabular para números `tabular-nums`, alto contraste, cards com cara de produto pronto para compartilhar). |
| **Acessibilidade** | Contraste mínimo WCAG AA, labels em inputs, foco visível e suporte a teclado. |

---

## 6. Casos de Borda (Edge Cases) Mapeados

1. **CORS em capas de livros externas:** Imagens servidas por `books.google.com` ou `covers.openlibrary.org` frequentemente não enviam headers `Access-Control-Allow-Origin`. A arquitetura **deve** resolver isso via proxy server-side ou geração server-side do PNG (detalhado na Spec Técnica).
2. **Sessão esquecida aberta:** Se um cronômetro ficar rodando por mais de 12 horas, exibir um aviso amigável ao finalizar permitindo editar a duração antes de salvar.
3. **Sessão muito curta (< 1 minuto):** Permitir salvar sessões a partir de 1 minuto (ou alertar se < 60s perguntando se deseja descartar ou ajustar).
4. **Livro sem total de páginas:** Exibir páginas lidas na sessão normalmente, ocultando a barra de `% concluído` em vez de exibir `NaN%` ou `Infinity%`.
5. **Sessão sem páginas informadas (ex.: só tempo):** Permitir salvar apenas com duração; ocultar métrica de ritmo (`pág/h`) no card e no feed para aquela sessão.
6. **Fuso horário do usuário:** Cálculo de *streak* (dias consecutivos) e "Esta semana" deve respeitar o timezone do usuário (evitando virar o dia às 21h no Brasil por causa de UTC).
