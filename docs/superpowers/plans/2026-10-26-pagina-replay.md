# Página do replay (`/replay`) — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Uma página de vendas em `/replay` para o dono da quadra (sistema da arena + replay), atrás de uma chave, com os links da landing levando a ela quando a chave estiver ligada.

**Architecture:** Dois planos. **Parte A** (repo `Strukti-Solutions/Camera_Replay`): retenção de 7 dias, botão "Compartilhar" e um seed local da arena de demonstração. **Parte B** (este repo, branch `feat/pagina-replay`): texto aprovado → chave `paginaReplayAtiva()` → links da landing → conteúdo tipado → prints → seções → sequência "Um dia na arena" guiada pela rolagem → `check:browser`. A página é server component com ilhas client só onde há movimento ou vídeo.

**Tech Stack:** Next.js 15.5.26 (app router), React 19, TypeScript, Vitest + Testing Library + axe-core, `motion` 13.4.1 (já instalado). App do replay: Next.js 15.5, Postgres (PGlite nos testes), Vitest.

**Spec:** `docs/superpowers/specs/2026-10-26-pagina-replay-design.md` (aprovada em 26/10/2026).

## Global Constraints

- Idioma: português (código, comentários, commits, textos).
- Identidade: `design-system/strukti-solucoes/MASTER.md` v3 "Estúdio": escuro `#08121D`/`#0E1C2B` para mostrar, papel `#F1F5F8` para ler; Geologica; ação primária elétrico `#0166D2`; ciano `#00D1D8` só no escuro; verde `#25D366` só no WhatsApp; sem gradiente decorativo nem texto em gradiente; junta de 3 px; `--ease-out cubic-bezier(0.16,1,0.3,1)`, entradas de 300–700 ms.
- `prefers-reduced-motion`: versão parada completa. Nenhum vídeo toca antes do clique; um vídeo por vez (`src/lib/videoCoordination.ts`); legenda e descrição em texto.
- WCAG AA; axe sem violações nos testes de cada componente novo.
- Dependências: nenhuma nova. Se uma for inevitável, versão exata publicada há mais de 7 dias (`npm run check:quarantine`).
- O que a página afirma: só o da spec §6.1; nunca o de §6.2 (preço, taxa, concorrente pelo nome, cliente/número inventado, IA pronta, "sem internet"/4G, lance sem reserva, condições do piloto).
- Vídeo e render do botão sempre com o selo "Ilustração do conceito"; prints com "Telas reais do sistema, com dados de demonstração".
- Git: branch própria, `git add` explícito por arquivo, merge (nunca rebase/force-push), PR para `homologacao`. Commits com `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Segredos só em `.env.local`/`.env`; nunca imprimir nem commitar. O Claude não digita chaves (a chave do sandbox do Asaas é o Thiago quem põe).
- Memória da máquina: parar todo servidor Node/Postgres que a tarefa subir; não tocar nas portas 3100 e 3200 (outros projetos).

## Review Focus

1. **Chave desligada:** `/replay` responde 404, não está no `sitemap.xml` e nenhum `href="/replay"` aparece no HTML da landing → testes na Tarefa B2 e B3.
2. **Movimento reduzido:** a sequência "Um dia na arena" mostra os 6 passos de uma vez, sem trecho preso nem altura extra → teste na Tarefa B7 e passo no `check:browser` (B8).
3. **Sem JavaScript:** todo o texto da página (incluindo os 6 passos) está no HTML do servidor → teste `renderToString` na Tarefa B6/B7.
4. **Celular estreito (360 px) e 400% de zoom:** sem rolagem horizontal, nenhum controle sob a barra fixa → `check:browser` na Tarefa B8.
5. **Afirmações proibidas no texto:** o conteúdo da página nunca contém `R$`, `%`, `4G` nem `sem internet` → teste de guarda na Tarefa B4. "Compartilhar" pode estar no conteúdo (Q23; spec §5.4, passo 5), mas a página só vai ao ar (chave `paginaReplay` ligada) com a Parte A no ar, que é o portão 3 da spec §8; a guarda da B4 não inclui "Compartilhar". *(Decisão de 27/10/2026, na revisão da B1: antes, este item proibia "Compartilhar" no conteúdo até a Parte A estar no ar, o que contrariava a spec §5.4 e a guarda listada na B4. Segue a spec §8, em que a chave é o "ir ao ar".)*

---

## Parte A — app do replay (repo `Strukti-Solutions/Camera_Replay`)

Pode rodar em paralelo com a aprovação do texto (B1). Trabalhar num clone completo em `C:\Dev\Camera_Replay` (`gh repo clone Strukti-Solutions/Camera_Replay C:\Dev\Camera_Replay`), branch `feat/lance-7-dias-compartilhar` a partir de `main`. Antes de começar, ler o `CLAUDE.md` do repo e seguir as regras dele quando forem mais estritas que as daqui.

### Tarefa A1: retenção de 7 dias

**Files:**
- Create: `db/migrations/0024_retencao_7_dias.sql`
- Modify: `app/minhas-reservas/[id]/page.tsx:82` ("até 3 dias" → "até 7 dias"), `app/termos/page.tsx:29` ("por até 3 dias" → "por até 7 dias"), `app/admin/page.tsx:89` ("retenção de 3 dias" → "retenção de 7 dias"); qualquer outro "3 dias" de retenção achado por `grep -rn "3 dias" app`.
- Test: `tests/retencao-7-dias.test.ts`

**Interfaces:** Produces: `arenas.dias_retencao` com default 7 e `check (dias_retencao between 1 and 7)`.

- [ ] **Step 1: Teste que falha** (`novoBanco()` de `tests/db.ts`, fixtures de `tests/fixtures.ts`):
  - `"arena nova nasce com 7 dias de retenção"`: `criarArena(db)` → `select dias_retencao` = `7`.
  - `"o banco aceita até 7 e recusa 8"`: `update arenas set dias_retencao = 7` passa; `= 8` lança erro com `arenas_dias_retencao_check`.
  - `"a migração passa as arenas existentes para 7 e estende os lances ainda guardados"`: `novoBanco` parado na 0023 (parâmetro `pasta`, ver `tests/db.ts`; copiar as migrações até a 0023 para uma pasta temporária), inserir arena com `dias_retencao = 3` e um clipe com `recebido_em = now() - 1 day`, `expira_em = recebido_em + 3 days`; aplicar a 0024 → arena = `7`, `expira_em = recebido_em + 7 days`. Clipe com `status` apagado/expirado (ver os status em `app/lib/limpeza.ts`) não muda.
- [ ] **Step 2:** `npx vitest run tests/retencao-7-dias.test.ts` → FAIL (default 3).
- [ ] **Step 3:** Escrever a 0024, no estilo da 0007 (comentário com a decisão do Thiago de 26/10): `drop constraint arenas_dias_retencao_check`; `add constraint ... check (dias_retencao between 1 and 7)`; `set default 7`; `update arenas set dias_retencao = 7`; `update clipes set expira_em = recebido_em + interval '7 days'` só nos clipes ainda guardados (mesma condição de "não apagado" que a limpeza usa). `registrar_aperto` não muda (já lê `arenas.dias_retencao`).
- [ ] **Step 4:** Trocar os textos de "3 dias" para "7 dias". `npm test` e `npm run typecheck` → PASS (inclusive `tests/limpeza.test.ts`).
- [ ] **Step 5: Commit** `feat(retencao): lances ficam 7 dias, como no vídeo do replay`.

### Tarefa A2: botão "Compartilhar" no lance

**Files:**
- Create: `app/componentes/compartilhar-lance.ts` (funções puras), `app/componentes/botao-compartilhar.tsx` (client)
- Modify: `app/a/[slug]/carrossel-lances.tsx:425-428` (ao lado de "Baixar vídeo")
- Test: `tests/compartilhar-lance.test.ts`

**Interfaces:**
- `podeCompartilharArquivos(nav: Pick<Navigator, "canShare"> | undefined, arquivo: File): boolean` — `true` só se `nav?.canShare?.({ files: [arquivo] })` for `true`.
- `nomeDoArquivoDoLance(horario: string): string` — ex.: `"20:37"` → `"lance-20h37.mp4"` (só `[a-z0-9-]`, extensão `.mp4`).
- `BotaoCompartilhar({ download, horario }: { download: string; horario: string })` — no clique: `fetch(download)` → `Blob` → `new File([blob], nomeDoArquivoDoLance(horario), { type: "video/mp4" })` → `navigator.share({ files: [arquivo], title: \`Lance de ${horario}\` })`. Não renderiza nada no servidor nem quando o navegador não tem `navigator.canShare` (decide no `useEffect`). `AbortError` (a pessoa fechou a folha) é silencioso; outra falha mostra "Não deu para compartilhar. Baixe o vídeo e envie pelo app." em `role="status"`.

- [ ] **Step 1: Teste que falha:** `podeCompartilharArquivos(undefined, f)` = false; `({})` = false; `({ canShare: () => false })` = false; `({ canShare: () => true })` = true. `nomeDoArquivoDoLance("20:37")` = `"lance-20h37.mp4"`; `nomeDoArquivoDoLance("9:05")` = `"lance-9h05.mp4"`.
- [ ] **Step 2:** `npx vitest run tests/compartilhar-lance.test.ts` → FAIL.
- [ ] **Step 3:** Implementar as duas funções e o componente; botão com a classe `botao` (mesmo visual de "Fechar"), texto "Compartilhar", ao lado de "Baixar vídeo".
- [ ] **Step 4:** `npm test`, `npm run typecheck` → PASS.
- [ ] **Step 5: Verificação manual no celular** (Android/Chrome na rede local, `next dev -H 0.0.0.0`) com um lance da arena de demonstração (A3): a folha de compartilhar abre com o arquivo. Se o `fetch` da URL assinada do R2 falhar por CORS, registrar no PR que o bucket precisa permitir `GET` da origem do app (CORS do R2) e não contornar no código.
- [ ] **Step 6: Commit** `feat(lances): botão Compartilhar com a folha nativa do celular`.

### Tarefa A3: seed local da arena de demonstração

**Files:**
- Create: `db/seed-demo.ts`; script `"seed-demo": "tsx db/seed-demo.ts"` em `package.json`
- Test: `tests/seed-demo.test.ts`

**Interfaces:** `semearDemo(db: Db): Promise<{ arenaSlug: string }>` e uma guarda `urlLocal(url: string): boolean` (`true` só para host `localhost`/`127.0.0.1`/`::1`). O CLI recusa rodar se `DATABASE_URL` não for local.

- [ ] **Step 1: Teste que falha:** `urlLocal("postgres://u@localhost:5432/x")` = true; `urlLocal("postgres://u@db.xyz.supabase.co:5432/x")` = false. `semearDemo(await novoBanco())` cria a arena `"Arena Exemplo"` (slug `arena-exemplo-demonstracao`, página `/a/arena-exemplo-demonstracao`: o check do slug pede de 20 a 64 caracteres) com 2 quadras (`"Quadra 1 — Society"`, `"Quadra 2 — Areia"`), horários de segunda a domingo das 17:00 às 23:00 de 1 h com preço, 1 câmera e 1 botão na Quadra 1, um dono `dono@exemplo.invalid` e um jogador `jogador@exemplo.invalid` com 1 reserva confirmada para hoje às 20:00 na Quadra 1. Rodar duas vezes não duplica (idempotente pelo slug).
- [ ] **Step 2:** FAIL. **Step 3:** implementar usando as funções de cadastro que já existem em `app/lib` (as mesmas de `db/criar-dono.ts` e do `/admin`), não SQL solto quando houver função. Senhas geradas e gravadas só no `.env.local` do app, nunca impressas. **Step 4:** PASS.
- [ ] **Step 5: Commit** `chore(demo): seed local da Arena Exemplo para os prints da página de vendas`.

### Tarefa A4: PR do app

- [ ] Push da branch e PR para `main` do `Camera_Replay` (corpo com: decisão Q12/Q22/Q23 do Thiago, a migração 0024 que **ele** aplica em produção, o aviso de CORS se houver, e que o seed recusa banco remoto). Não mesclar: o Thiago mescla e aplica a migração.

---

## Parte B — página `/replay` (este repo, worktree `C:\Dev\negocio-pagina-replay`)

> **Decisão de 27/10/2026 (Thiago):** o texto da B1 está aprovado, e a página é construída **antes** dos prints. Ordem: B4 → B6 → B7 → B8; a B5 (prints) vem quando houver câmera, R2 e o sandbox do Asaas, e a B9 depois dela. Enquanto um print não existe, `TelaPrint` mostra um quadro de "print pendente" (ver B4 e B6). A página não vai ao ar com quadro pendente: é o portão 5 de `docs/landing-copy.md` §10.13, garantido por teste (B4).

### Tarefa B1: texto da página (portão de aprovação)

**Files:** Modify: `docs/landing-copy.md` — seção nova `## 10. Página do replay (/replay)` antes de `## Pendências`, e uma linha no histórico de versões.

- [ ] **Step 1:** Escrever o texto das 9 seções da spec §5, com uma chave de conteúdo por bloco (`replay.topo.titulo`, `replay.topo.subtitulo`, `replay.jeitoDeHoje.itens[]`, `replay.pacote.*`, `replay.diaNaArena.passos[]` com `titulo`/`texto`/`tela`, `replay.vantagens.itens[]`, `replay.tecnologia.*` e `replay.tecnologia.detalhes[]`, `replay.piloto.*`, `replay.duvidas[]` com `pergunta`/`resposta`, `replay.chamada.*`, `replay.seo.*`, os `alt` de cada print, e os rótulos novos da landing para os links de Q19). Cada afirmação traz, em nota, a fonte em §6.1 da spec. Marcar `[proposta]` em tudo.
- [ ] **Step 2:** Conferir cada frase contra §6.2 da spec (lista do que não pode).
- [ ] **Step 3: Commit** `docs(copy): texto da página do replay para aprovação`.
- [ ] **Step 4: PARAR.** Mostrar o texto ao Thiago e esperar a aprovação. Nenhuma tarefa de B4 em diante começa antes. (B2 e B3 podem seguir, porque não dependem do texto além dos rótulos de link; os rótulos ficam provisórios até a aprovação.)

### Tarefa B2: chave da página e rota

**Files:**
- Create: `src/lib/paginaReplay.ts`, `src/app/replay/page.tsx` (esqueleto: `<main>` com o `<h1>` provisório), `src/lib/paginaReplay.test.ts`, `src/app/replay/page.test.tsx`
- Modify: `src/config/site.ts` (campo `paginaReplay: false`, com comentário: "Página do replay (/replay). Ligar só depois dos portões da spec §8"), `src/app/sitemap.ts`

**Interfaces:**
- `paginaReplayAtiva(env: Record<string, string | undefined> = process.env): boolean` — `siteConfig.paginaReplay || env.PAGINA_REPLAY === "1"`.
- `REPLAY_PATH = "/replay"`.
- `src/app/replay/page.tsx`: chama `notFound()` de `next/navigation` quando `!paginaReplayAtiva()`; exporta `metadata` (título provisório; canonical `/replay`).

- [ ] **Step 1: Testes que falham:** `paginaReplayAtiva({})` = false (com `siteConfig.paginaReplay` false); `({ PAGINA_REPLAY: "1" })` = true; `({ PAGINA_REPLAY: "true" })` = false. Sitemap: sem a env, nenhuma URL termina em `/replay`; com `PAGINA_REPLAY=1` (via `vi.stubEnv`), existe uma com `priority: 0.8`. Página: com a chave desligada, renderizar a página lança o erro de `notFound()` (mock de `next/navigation` como nos testes de `not-found.test.tsx`).
- [ ] **Step 2:** FAIL. **Step 3:** implementar. **Step 4:** `npx vitest run src/lib/paginaReplay.test.ts src/app/replay src/app/sitemap*` → PASS; `npm run typecheck` → PASS.
- [ ] **Step 5: Commit** `feat(replay): chave da página /replay (desligada) e rota`.

### Tarefa B3: links da landing para `/replay`

**Files:**
- Merge: `git merge origin/feat/replay-saber-mais` (PR #15: o "Quero saber mais" de produto com `siteUrl` leva à página dele).
- Modify: `src/content/landing.ts` (`produtos.replay.siteUrl` volta a ser `null`; os textos do PR #15 sobre camera-replay.vercel.app saem do README e da copy, trocados pela regra da chave), `src/components/sections/Catalogo.tsx` (passa ao `CatalogoInterativo` os itens com `siteUrl` do replay = `REPLAY_PATH` quando `paginaReplayAtiva()`), `src/components/MenuProdutos.tsx` e `src/components/TopBar.tsx` (prop `linkReplay?: string`; o item `replay` do menu usa `linkReplay` em vez de `#replay` quando vier), `src/app/page.tsx` (`<TopBar linkReplay={paginaReplayAtiva() ? REPLAY_PATH : undefined} …/>`), rótulo "Ver o site" do replay pelo texto aprovado em B1.
- Test: `src/components/catalogo/catalogo.test.tsx` (ajustar os testes do PR #15), `src/app/page.test.tsx`

**Interfaces:** Consumes: `paginaReplayAtiva()`, `REPLAY_PATH` (B2). Produces: `TopBar({ linkBancada, linkReplay })`.

- [ ] **Step 1: Testes que falham:** chave desligada → no HTML da home (`renderToString` de `Home`) não há `href="/replay"` e o "Quero saber mais" do replay é `#contato` (como em `homologacao` hoje). Chave ligada (`vi.stubEnv("PAGINA_REPLAY", "1")`) → "Quero saber mais" e "Ver o site" do replay e o "Replay" do menu Produtos têm `href="/replay"`; os outros 9 produtos seguem em `#contato`; nenhum `camera-replay.vercel.app` na landing.
- [ ] **Step 2:** FAIL. **Step 3:** implementar. **Step 4:** `npm test` → PASS.
- [ ] **Step 5: Commit** `feat(landing): links do replay levam a /replay quando a página está ligada`.

### Tarefa B4: conteúdo tipado da página (depois da aprovação de B1)

**Files:** Create: `src/content/replay.ts`, `src/content/replay.test.ts`.

**Interfaces:** `export const replayContent` com a forma das chaves de B1 (`as const`), mais `replayContent.appUrl = "https://camera-replay.vercel.app"` e `replayContent.selos = { ilustracao: landingContent.produtos.replay.illustrationBadge, demonstracao: "Telas reais do sistema, com dados de demonstração" }`. Tipo `PassoDia = { id: "reserva" | "agenda" | "jogo" | "botao" | "lance" | "painel"; titulo: string; texto: string; tela: TelaPrintNome | "botao" | null }`. `type TelaPrintNome = "busca" | "arena" | "pagamento" | "minhas-reservas-lance" | "painel-agenda" | "painel-horarios" | "painel-camera-lances" | "folha-qr"`. `export const PRINTS_PRONTOS: readonly TelaPrintNome[] = []` (a B5 acrescenta cada print tirado). As chaves recriadas (nota para o Dev no começo de §10): `produtos.replay.cta` e `whatsappMessages.replay` voltam a `landingContent` com o texto aprovado.

- [ ] **Step 1: Testes que falham:**
  - O texto de `replayContent` é igual ao aprovado em `docs/landing-copy.md` §10 (mesmo padrão de `src/content/landing.test.ts`, que confere a landing contra o documento).
  - Guarda (Review Focus 5): o JSON de `replayContent` não contém `R$`, `%`, `4G`, `sem internet` (sem diferenciar maiúsculas).
  - `diaNaArena.passos` tem os 6 ids na ordem da spec §5.4.
  - Portão dos prints: cada nome em `PRINTS_PRONTOS` tem `public/replay/telas/<nome>.avif` e `.png`; e, com `siteConfig.paginaReplay` true (o "ir ao ar"), `PRINTS_PRONTOS` tem os 8 nomes.
- [ ] **Step 2:** FAIL. **Step 3:** transcrever o texto aprovado. **Step 4:** PASS. **Step 5: Commit** `feat(replay): conteúdo da página, igual ao texto aprovado`.

### Tarefa B5: prints da arena de demonstração (depois da Parte A)

**Files:** Create: `public/replay/telas/<nome>.avif` e `.png` (fallback), `scripts/replay-prints/README.md` (como refazer). Nada de banco nem de app neste repo.

Prints (nomes fixos, usados por `TelaPrint` em B4): `busca` (celular 390×844), `arena` (celular), `pagamento` (celular), `minhas-reservas-lance` (celular, com "Baixar vídeo" e "Compartilhar"), `painel-agenda` (computador 1440×900 e celular), `painel-horarios` (computador), `painel-camera-lances` (computador), `folha-qr` (computador).

- [ ] **Step 1: Pré-checagem e perguntas ao Thiago** (parar se faltar):
  - Postgres local: `"C:/Program Files/PostgreSQL/17/bin/pg_ctl"` existe; criar um banco `replay_demo` em `localhost`, ou subir um Postgres no Docker.
  - Câmera da bancada disponível? (Q24: sem ela, o lance aparece só com a capa vazia e o Thiago é avisado antes.)
  - Chave do sandbox do Asaas posta pelo Thiago no `.env` local do app? (Q25: sem ela, `pagamento` e o e-mail de "reserva paga" esperam; os outros prints seguem.)
- [ ] **Step 2:** No clone do app (branch da Parte A): `npm run migrar`, `npm run seed-demo` (com `SEED_DEMO_FORCAR=1` se o banco local já tiver arenas de teste), `npm run dev -- -p 3301` (porta livre; conferir antes). A arena fica em `/a/arena-exemplo-demonstracao`.
- [ ] **Step 3:** Lance real: com a câmera da bancada cadastrada na Quadra 1 e o worker rodando, um `POST /api/botao/aperto` com o token do botão de demonstração durante a reserva das 20:00 → o lance aparece em "Minhas reservas". O seed cria a reserva de hoje às 20:00 no dia em que roda (rodar no dia dos prints); para outra hora, reservar pelo site com o jogador de demonstração. A reserva do seed é "pagar na arena": se o detalhe dela mostrar a forma de pagamento, o print `minhas-reservas-lance` usa uma reserva paga pelo sandbox do Asaas (Q25).
- [ ] **Step 4:** Capturar as telas com o Chrome headless pelo CDP (mesmo jeito de `scripts/check-browser.mjs`), logado como o dono e como o jogador de demonstração. Converter para AVIF (`ffmpeg -c:v libaom-av1 -still-picture 1`) e PNG.
- [ ] **Step 5:** Conferir à vista cada print: só "Arena Exemplo", e-mails `exemplo.invalid`, nenhum dado real. Parar app, worker e Postgres.
- [ ] **Step 6: Commit** `feat(replay): prints reais da Arena Exemplo (dados de demonstração)`.
- [ ] **`painel-agenda` nas duas molduras (pendência registrada na revisão da B7, 27/10/2026):** a §10.11 dá ao print do passo 2 a moldura "computador e celular" (spec §7: "computador e celular para o painel"). Quando a agenda for refeita com reservas pagas pelo sandbox (Q25), capturar também a de celular (390×844, `painel-agenda-celular.avif` e `.png`), dar ao `TelaPrint` uma variante de arquivo por moldura e, no passo 2 de `DiaNaArena`, mostrar a de celular em pilha e na coluna única parada (abaixo de 1024 px) e a de computador lado a lado; o teste do portão dos prints (B4) passa a conferir os dois arquivos. Até lá, o passo 2 usa só a moldura de computador (o print está pendente).
- [ ] **Ponto de foco dos prints de celular no palco em pilha (pendência registrada na revisão da B7, 27/10/2026):** num celular baixo, o palco em pilha mostra um recorte do print de celular em volta do ponto de foco dele (`--tela-foco` por `data-tela`, em `globals.css`, bloco "Um dia na arena"; o `arena` usa 100%, os horários com o preço). Ao entrar o print `minhas-reservas-lance` (passo 5), dar a ele o foco que mostra o lance com os dois botões, "Baixar vídeo" e "Compartilhar", e conferir o recorte a 390×664 e a 360×640. Se um print novo de `arena` mudar de layout, conferir o foco dele de novo.

### Tarefa B6: seções da página

**Files:**
- Create: `src/components/replay/` — `Topo.tsx` (vídeo via o `ReplayVideo` existente de `src/components/sections/ReplayVideo.tsx`, com o selo de ilustração), `JeitoDeHoje.tsx`, `Pacote.tsx`, `Vantagens.tsx`, `Tecnologia.tsx` (detalhes em `<details>`), `Piloto.tsx`, `Duvidas.tsx` (reaproveitar o padrão de `src/components/sections/Faq.tsx`), `Chamada.tsx` (WhatsApp com `siteConfig.whatsapp.linkWithMessage(whatsappMessages.replay)` + `<Contato />` com o interesse `replay` já marcado + link discreto para `replayContent.appUrl`), `TelaPrint.tsx` (`<picture>` AVIF/PNG, moldura celular/computador, selo de demonstração; para um nome fora de `PRINTS_PRONTOS`, a mesma moldura e o mesmo tamanho com um quadro de "Print pendente" e o alternativo do print em texto, sem `<img>` quebrada); `src/components/replay/replay.test.tsx`
- Modify: `src/app/replay/page.tsx` (monta as seções na ordem da spec §5, com `TopBar` e `Rodape`; os links da barra apontam para `/#…`; `metadata` próprio com `description` e um `openGraph` completo — `url: REPLAY_PATH`, `siteName`, `locale`, `type`, `title`, `description` —, porque o Next troca o `openGraph` do layout inteiro em vez de mesclar e, sem isso, o link compartilhado mostra o texto e o `og:url` da home), `src/app/globals.css` (bloco `/* Página do replay */`)

**Interfaces:** Consumes: `replayContent` (B4), prints (B5). Cada seção: `export function <Nome>(): JSX.Element` sem props (lê `replayContent`). `TelaPrint({ nome, moldura }: { nome: TelaPrintNome; moldura: "celular" | "computador" })`.

- [ ] **Step 1: Testes que falham:** cada seção renderiza o seu `h2` do conteúdo; axe sem violações na página inteira (`render(<PaginaReplay />)` com `PAGINA_REPLAY=1`); `renderToString` contém todos os títulos e textos (Review Focus 3); nenhum `<video>` no HTML do servidor; o link do WhatsApp usa a mensagem `whatsappMessages.replay`; o formulário vem com o interesse `replay`; `metadata.openGraph.url` é `REPLAY_PATH` e a `description` não é a da home.
- [ ] **Step 2:** FAIL. **Step 3:** implementar, com entradas suaves pelo `Reveal` existente (`src/components/motion/Reveal.tsx`), seções escuras para mostrar (topo, pacote, dia na arena, tecnologia) e claras para ler (jeito de hoje, vantagens, piloto, dúvidas, chamada), conforme o MASTER. **Step 4:** `npm test`, `npm run typecheck`, `npm run lint` → PASS.
- [ ] **Step 5: Commit** `feat(replay): seções da página /replay`.

### Tarefa B7: "Um dia na arena" guiado pela rolagem

**Files:** Create: `src/components/replay/DiaNaArena.tsx` (server: o texto dos 6 passos em `<ol>`), `src/components/replay/DiaNaArenaPalco.tsx` (client: o palco preso que troca o print/render conforme a rolagem), `src/components/replay/DiaNaArena.test.tsx`. Modify: `src/app/replay/page.tsx`, `src/app/globals.css`.

**Interfaces:** Consumes: `replayContent.diaNaArena.passos`, `TelaPrint`, `REDUCED_MOTION_QUERY` de `src/lib/motion`. `passoAtivo(progresso: number, total: number): number` (pura, exportada de `DiaNaArenaPalco.tsx`): `progresso` em [0,1] → índice em `0..total-1`, com `progresso >= 1` → `total-1` e `< 0` → `0`.

A técnica fica com quem constrói (spec §10): `useScroll` do `motion` sobre a seção, palco `position: sticky`, um passo por "tela" de rolagem; no celular em pé, o print em cima e o texto embaixo; no computador, lado a lado. O passo `botao` usa o loop do cartão (`public/catalogo/replay/cartao-loop.*`, com o selo de ilustração; o loop é decorativo, sem áudio, e para com movimento reduzido).

- [ ] **Step 1: Testes que falham:** `passoAtivo(0, 6)` = 0; `(0.5, 6)` = 3; `(0.999, 6)` = 5; `(1, 6)` = 5; `(-0.1, 6)` = 0. Com `matchMedia(REDUCED_MOTION_QUERY)` = true: os 6 passos e as 6 telas visíveis de uma vez, sem a classe do modo preso (Review Focus 2). `renderToString(<DiaNaArena />)` contém os 6 títulos e textos (Review Focus 3). axe sem violações.
- [ ] **Step 2:** FAIL. **Step 3:** implementar. **Step 4:** PASS em `npm test`.
- [ ] **Step 5: Commit** `feat(replay): sequência "Um dia na arena" guiada pela rolagem`.

### Tarefa B8: `check:browser` cobre `/replay` e verificação final

**Files:** Modify: `scripts/check-browser.mjs` (passo novo "Página do replay", só quando `GET /replay` responde 200; senão loga "página do replay desligada (chave)" e confere que `/replay` dá 404 e que a home não tem `href="/replay"`). Com a chave ligada, o menu Produtos tem `href="/replay"`. O passo de âncoras do hero "expansao" (`expAnchorPass`, `BAR_ANCHOR_SELECTOR = "#replay"`) procura o replay no menu pelo `#replay`: trocar por outro produto (o passo do menu do catálogo já usa `#fleet-analytics-bi`), para não quebrar se o hero voltar a ser "expansao" com a chave ligada.

- [ ] **Step 1:** O passo novo, em 360, 390, 1024 e 1440 px: sem rolagem horizontal, sem erro no console, CSP sem violação, nenhum vídeo com som ou controles tocando antes do clique (o loop decorativo do botão, `.catalogo__loop`, mudo e sem controles, toca uma vez sozinho, pela regra da B7 e do MASTER §6: a conferência aceita esse loop só com o passo 4 ativo e nunca com movimento reduzido); com movimento reduzido, a altura da seção "Um dia na arena" é a mesma do conteúdo (sem trecho preso); Tab pela página sem controle sob a barra fixa; WCAG 1.4.12 a 360 px sem nada cortado. Da revisão da B7 (27/10/2026): (a) no celular em pé, nas alturas da área visível com as barras do navegador (390×664, 360×640, 412×780) e a 390×844, o print de celular do palco com pelo menos 150 px de largura, o recorte dele a 390×664 e a 360×640 mostrando o ponto de foco do print (no `arena`, "3. Escolha os horários" e os horários com o preço; ver B5), o quadro de "print pendente" dentro da vitrine e, com cada passo no meio da vez dele, o texto todo entre o pé do palco e o botão do WhatsApp, fora do esmaecimento do pé (a folga até o botão é mínima: 3 px a 360×640 no passo 1 e 5 px a 390×664 no passo 3, medidos na revisão da B7; conferir também com o espaçamento da WCAG 1.4.12 a 360×640, e, se o fim de um texto ficar sob o botão sem nunca aparecer inteiro ao rolar, aumentar o mínimo da faixa, `17rem`, ou reduzir o `--dia-palco-h` em pilha); no fim da sequência, o palco solta no meio da vez do passo 6, com o texto dele inteiro logo embaixo, e os dois saem juntos (sem faixa vazia sob o palco preso); (b) `/replay#vantagens` e recarregar com a rolagem abaixo da seção e no meio dela, a 390×844 (com toque) e a 1440×900: a seção Vantagens termina no `scroll-padding-top`, e o recarregamento volta ao mesmo y e ao mesmo passo ativo pelo restauro nativo do navegador, com CLS abaixo de 0,1 (descendo: em pilha, quem sobe tem meio passo de folga, `proximoPassoAtivo`, e, recarregado nessa folga, volta ao passo de quem desce, um antes). Desde a decisão do Thiago de 27/10/2026 (B9, pergunta (3)), o layout preso nasce na 1ª pintura, pelo CSS (os blocos `@media` de "Um dia na arena" em `globals.css` usam as strings de `CONSULTA_*`, que pedem `scripting: enabled`, movimento e altura), e não há mais `sessionStorage` nem `window.scrollTo`: o salto antes da volta (o layout parado até a hidratação, ~0,28 a 390×844 na revisão da B7) deixou de existir (medido em 27/10/2026, no build de produção: CLS 0 a 390×844 com toque e ~0,011 a 1440×900, todo da barra do topo; a âncora termina no alvo nas duas; o layout preso igual ao de antes, retângulo por retângulo, a 390×844, 360×640, 768×1024 e 1440×900). O modo que o componente usa fica em `data-modo` (`lado` ou `pilha`) na `.replay-dia`, sem o atributo na versão parada; conferir também a 1ª pintura antes da hidratação (os arquivos do Next bloqueados pelo CDP, `Network.setBlockedURLs`: o palco preso e só a 1ª tela à vista, sem `data-estado`) e a versão parada e completa sem JavaScript (`Emulation.setScriptExecutionDisabled`) e com movimento reduzido; (c) o modo em pilha só entra com toque (`pointer: coarse`, `CONSULTA_EM_PILHA`, revisão da B7): nas medidas de celular e tablet em pé, ligar a emulação de toque (CDP `Emulation.setTouchEmulationEnabled`), senão a janela estreita fica parada; Page Down e Espaço pela seção a 768×1024 e a 960×1080 com mouse: a sequência fica parada, e o texto de cada um dos 6 passos fica inteiro à vista em alguma parada (medido em 27/10/2026: sim). Limites conhecidos, aceitos pelo Thiago em 27/10/2026 (B9, pergunta (5); nada muda no código, e eles vão para o `README.md` e o `docs/DECISOES.md` na entrega): no tablet em pé com toque e teclado, o Page Down ainda pula passos (a 768×1024, ativos 1→3→6, e os textos 1, 2, 3 e 5 nunca inteiros à vista); lado a lado, cada passo tem a altura do palco (608 px a 1440×900) e o Page Down rola 710 px, então ele pula a tela de um passo de vez em quando (a 1440×900, ativos 1→2→3→5→6), com o texto de todos sempre inteiro à vista na coluna da esquerda.
- [ ] **Step 2:** Rodar com a chave desligada e ligada: `npm run build` (com e sem `PAGINA_REPLAY=1`), `npx next start -p <porta livre>`, `BROWSER_PATH="C:/Program Files/Google/Chrome/Application/chrome.exe" node scripts/check-browser.mjs http://localhost:<porta>/` → os dois passam. Parar o servidor.
- [ ] **Step 3:** `npm run check:quarantine`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` → tudo verde. Peso: a página com a chave ligada carrega menos de 1 MB antes de qualquer clique (medir pela aba de rede no `check:browser` ou no navegador).
- [ ] **Step 4: Commit** `test(check-browser): passo da página do replay`.

### Tarefa B9: entrega

- [ ] Atualizar o `README.md` (seção sobre a chave `paginaReplay`/`PAGINA_REPLAY` e os portões da spec §8) e `docs/DECISOES.md` (decisão da página do replay, 26/10/2026; e as decisões do Thiago de 27/10/2026 sobre "Um dia na arena", respostas às perguntas da revisão da B7, abaixo: o layout preso nasce na 1ª pintura, pelo CSS, com as mesmas consultas do componente, a forma preferida da ADR-004 nesta seção, sem `sessionStorage` nem `window.scrollTo`, MASTER §6, "Na página do replay"; o passo 3 sem lado; os rótulos "Jogador" e "Você"; e o limite conhecido do Page Down, B8, Step 1(c)). Contar o limite do Page Down ao Thiago no PR.
- [ ] Push de `feat/pagina-replay` e PR para `homologacao` com: o que entra, a chave desligada, os portões que faltam (pagamento em produção, Parte A no ar, arena "Teste" suspensa) e como ver a página na prévia (`PAGINA_REPLAY=1` como variável de Preview da Vercel restrita ao branch `feat/pagina-replay` — nunca no Preview inteiro, que vale também para `homologacao`; o Thiago configura).
- [ ] Perguntar ao Thiago se fecha o PR #15 (o conteúdo dele entrou neste PR pelo merge da B3). Não fechar sem o ok.
- [x] **Perguntas da revisão da B7 (27/10/2026), antes do PR — respondidas pelo Thiago em 27/10/2026:** (1) o lado do passo 3, "O jogo acontece" (do dono, do jogador ou sem lado aceso): **nenhum lado acende** (`jogo: null` no `LADO` de `src/components/replay/DiaNaArena.tsx` e no array `LADOS` do teste; a luz do palco fica no meio, e a marca do passo, entre os dois trilhos); (2) rótulos visíveis nos dois trilhos do indicador ou um sobretítulo curto em cada passo: **os rótulos "Jogador" e "Você"**, texto novo aprovado, registrado primeiro em `docs/landing-copy.md` §10.4 (v2.3.2, `replay.diaNaArena.lados.jogador` e `.dono`) e depois em `replayContent`; aparecem lado a lado e em pilha (cabem a 360 px sem apertar as marcas: 31 px cada, antes 41); (3) o salto ao recarregar no meio da seção no modo em pilha (B8, Step 1(b)): **resolver pelo CSS** — o layout preso nasce na 1ª pintura (os blocos `@media` com as strings de `CONSULTA_LADO_A_LADO` e `CONSULTA_EM_PILHA`, que pedem `scripting: enabled`, `prefers-reduced-motion: no-preference` e `min-height: 600px`, mais a largura e o `pointer: coarse` da pilha), com a 1ª tela à vista enquanto não há `data-estado`; saíram o `useModoPresoLiberado`, o `sessionStorage` e o `window.scrollTo`, e o MASTER §6 foi ajustado; (4) o selo "Telas reais do sistema, com dados de demonstração" em duas linhas no palco em pilha de um celular baixo: **fica em duas linhas** (o MASTER §4 não deixa fonte abaixo de 14 px); (5) os limites do teclado da B8, Step 1(c) (no tablet em pé com toque e teclado, o Page Down pula passos; lado a lado, às vezes a tela de um passo): **aceitos como limite conhecido**, sem mudança no código; vão para o `README.md` e o `docs/DECISOES.md` na entrega (item acima).
