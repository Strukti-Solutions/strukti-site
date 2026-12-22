# Prints do app do replay (página `/replay`)

As telas reais do app do replay que a página `/replay` mostra no
`TelaPrint` (`src/components/replay/TelaPrint.tsx`), tiradas da arena de
demonstração local, a "Arena Exemplo" (Tarefa B5 do plano
`docs/superpowers/plans/2026-10-26-pagina-replay.md`; spec
`docs/superpowers/specs/2026-10-26-pagina-replay-design.md`, §7 e Q9/Q16).
Só dados de demonstração: "Arena Exemplo", jogadores "X Exemplo" e e-mails
`@exemplo.invalid`, num banco local, sem tocar na produção.

Os arquivos ficam em `public/replay/telas/<nome>.avif` e `<nome>.png`, e o
nome entra em `PRINTS_PRONTOS` (`src/content/replay.ts`). O teste
`src/content/replay.test.ts` confere que cada nome da lista tem os dois
arquivos, e que a página não vai ao ar (`siteConfig.paginaReplay`) sem os 8.
O texto alternativo de cada print fica em `docs/landing-copy.md` §10.11 e,
igual, em `replayContent.telas` (o mesmo teste compara).

| Arquivo | O que é |
|---|---|
| `capturar.mjs` | Abre o app num Chrome/Edge headless pelo CDP (como `scripts/check-browser.mjs`, sem dependência nova), entra como jogador e como dono e tira os PNGs brutos |
| `converter.mjs` | Desfoca o QR e o endereço da `folha-qr` e grava o AVIF e o PNG de reserva em `public/replay/telas/` |

## O que já foi tirado (27/10/2026)

| Print | Moldura | Quem | Estado da tela |
|---|---|---|---|
| `busca` | celular 390×844 | jogador | `/?busca=Ibirapuera`: a busca pelo bairro, com a Arena Exemplo no resultado ("1 arena encontrada") |
| `arena` | celular | jogador | `/a/arena-exemplo-demonstracao?quadra=<Quadra 1>&dia=<hoje + 4>`: a Quadra 1 e o dia escolhidos (passo 3), rolada até o balão da arena ficar no alto: o endereço e o "Como chegar" em cima, e os horários livres com o preço embaixo |
| `painel-horarios` | computador 1440×900 | dono | `/painel/quadras/<Quadra 1>`, **recorte** 720×450 (16:10) só da seção "Horários e preços": os dias da semana (o de hoje escolhido), os horários com o preço, o "+ Novo horário" e o "Copiar terça para outros dias…" |
| `folha-qr` | computador | dono | `/painel`, **recorte** 1280×800 só da seção "QR da arena": o título, o "Imprimir" e a folha, **com o QR e o endereço desfocados** (abaixo) |

Os dois do painel são recortes porque, no app, o painel é uma coluna de uns
608 px no meio dos 1440: a tela inteira, reduzida na moldura do `Pacote`
(até 480 px de largura), deixava o texto com uns 5 px. O recorte tem a
proporção da moldura do computador (16:10) e sai ampliado para 2880×1800,
como os outros prints do computador: o Chrome desenha a página de novo
nessa escala (o `clip` com `scale` do `Page.captureScreenshot`), sem
esticar pixels. Recortar não muda nada da tela.

## Pendentes (continuam "Print pendente" na página)

- `pagamento`: só com o sandbox do Asaas (Q25). **Nunca** trocar pelo fluxo
  "pagar na arena".
- `painel-agenda`: também espera o sandbox do Asaas (Q25). O passo 2 da
  página diz que o horário entra na agenda "já pago", e as reservas do seed
  local são "pagar na arena": um print delas contradiz o texto ao lado. O
  print chegou a ser tirado em 27/10/2026 e foi retirado (os arquivos saíram
  de `public/replay/telas/`). Refazer com reservas pagas pelo sandbox; o
  `capturar.mjs` falha se houver "pagar na arena" na área de qualquer print.
  O plano pede a agenda no computador e no celular, e o `capturar.mjs` sabe
  tirar as duas (`painel-agenda` e `painel-agenda-celular`), mas o
  `TelaPrint` de hoje usa um arquivo só por nome, em qualquer moldura. Antes
  de mostrar a agenda com `moldura="celular"`, o `TelaPrint` precisa escolher
  `<nome>-celular` pela moldura; senão a imagem 16:10 cai na tela do
  celular com uma faixa vazia.
- `minhas-reservas-lance`: com um lance gravado de verdade pela câmera da
  bancada (Q24), com "Baixar vídeo" e "Compartilhar".
- `painel-camera-lances`: com a câmera online e lances gravados.

Para `pagamento`, `minhas-reservas-lance` e `painel-camera-lances`, o
`capturar.mjs` precisa de um passo novo cada (o estado de cada tela está na
tabela de `docs/landing-copy.md` §10.11), e o `converter.mjs`, de uma linha
em `TELAS`.

## O que as telas mostram por serem da demonstração local

Sem R2, câmera nem Asaas no app local (nada disso foi editado nos prints):

- `arena`: no lugar da foto da Quadra 1 fica o quadro cinza com o nome da
  quadra (uns 268 px da tela do celular), porque o app local não tem onde
  guardar fotos. Quando houver um R2 de desenvolvimento no app local, subir
  uma foto de demonstração da Quadra 1 e refazer o print no mesmo estado.
- `painel-horarios`: o recorte deixa de fora, acima, as fotos da quadra (sem
  R2, o app local diz "Armazenamento de fotos não configurado.") e, abaixo,
  a seção "Câmera", com a câmera de mentira do seed "Offline" (o status da
  câmera é do print `painel-camera-lances`, com a câmera da bancada; Q24). O
  `capturar.mjs` falha se o recorte pegar "não configurado", "Offline",
  "Fotos da quadra" ou "Câmera".

## A folha do QR

No app local, o QR e o endereço impresso embaixo dele apontam para o endereço
do `next dev` (o `APP_URL` do `.env.local`). O print não pode ter
"localhost" à vista nem um QR que leve a algum lugar. Por isso:

1. o `capturar.mjs` mede na página, depois de rolar, as caixas do `svg` do
   `.qr-codigo` e do `.folha-url` e grava em `regioes.json`, em pixels do
   PNG bruto, com a `escala` do recorte (quantos pixels do PNG há em 1 px
   CSS: 2,25 no recorte de 1280 px);
2. o `converter.mjs` desfoca as duas caixas com o `boxblur` do ffmpeg, em 4
   passadas, o mesmo raio nos três canais. A 2 pixels por px CSS, o QR leva
   raio 40 e 24 px de margem, e o endereço, raio 20 e 16 px de margem; os
   números crescem com a `escala` (a 2,25: raio 45 e 27 px no QR, raio 23 e
   18 px no endereço). O QR vira uma mancha cinza, sem nenhum módulo à vista,
   que não dá para ler com a câmera, e o endereço vira um borrão sem forma de
   letra. A borda de cada recorte se funde com o papel branco em volta, sem
   degrau. Fora das duas caixas, nenhum pixel muda.

O resto da folha (o nome da arena, o título, o texto e a assinatura) fica
como o app mostra. O alternativo do print diz que o QR está desfocado.

O PNG de reserva da `folha-qr` sai em RGB (os outros, em 256 cores): a
mancha do QR é um degradê de cinza, que em 256 cores sai em anéis.

Fora isso, nenhuma tela é editada. O script só esconde o indicador do
`next dev` (o elemento `nextjs-portal`), que não é tela do app, e falha se
o texto de qualquer tela tiver "localhost" ou "127.0.0.1" (na `folha-qr`,
só o texto do `.folha-url`, que é desfocado, fica fora dessa conferência).

## Como refazer

Precisa: o clone do app (`C:/Dev/Camera_Replay`, branch
`feat/lance-7-dias-compartilhar`, da Parte A do plano), Postgres local, Node
22+ (o `WebSocket` global), Chrome ou Edge (`BROWSER_PATH` para outro
caminho) e `ffmpeg`/`ffprobe` com `libaom-av1`. Antes de abrir o navegador,
pegue a fila pesada (`mkdir C:/Dev/negocio-wt/FILA_PESADA.lock`; se já
existir, espere) e apague o lock no fim, mesmo com erro.

1. **Banco e seed**, no clone do app:

   ```sh
   npm run migrar
   npm run seed-demo          # SEED_DEMO_FORCAR=1 se o banco local já tiver arenas de teste
   ```

   O seed monta a Arena Exemplo (com a agenda de hoje, o histórico e os
   bloqueios), mais duas arenas e 17 jogadores fictícios, e grava as senhas
   de teste do dono e do jogador no `.env.local` do app
   (`DEMO_DONO_SENHA` e `DEMO_JOGADOR_SENHA`). Rode no dia dos prints: a
   agenda é a de hoje, e o dia da `arena` (hoje + 4, `--arena-dias`) foi
   escolhido por ter as 17h, 18h e 19h livres na agenda do seed.

2. **App**, no clone: `npm run dev -- -p 3301` (confira antes que a porta está
   livre).

3. **Captura**, neste repo:

   ```sh
   node scripts/replay-prints/capturar.mjs --saida <pasta temporária>
   ```

   Sem `--so`, tira as telas que a página usa hoje: `busca`, `arena`,
   `painel-horarios` e `folha-qr`. Opções: `--app` (padrão
   `http://localhost:3301`), `--env` (padrão
   `C:/Dev/Camera_Replay/.env.local`), `--so busca,arena` (só essas telas;
   `painel-agenda` e `painel-agenda-celular` só entram assim, e hoje falham
   pelo "pagar na arena"), `--busca-termo` (padrão `Ibirapuera`) e
   `--arena-dias` (padrão 4).
   O script entra pelo formulário de `/entrar` como o jogador e depois como
   o dono. As senhas vêm de `DEMO_DONO_SENHA` e `DEMO_JOGADOR_SENHA` no
   ambiente ou, se faltarem, só dessas duas linhas do `.env.local` do app;
   ele nunca as imprime nem grava. O tamanho da tela é exato, por emulação
   (celular 390×844 com toque, computador 1440×900), com
   `deviceScaleFactor` 2, tema claro e movimento reduzido: os PNGs brutos
   saem com 780×1688 e 2880×1800 (os recortes também). O recorte de cada
   seção do painel é medido na hora: começa 8 px abaixo da linha de cima da
   seção, desce até o fim dela e tem a menor largura 16:10 em que ela cabe;
   o script falha se ele invadir a seção seguinte.

4. **Conversão**:

   ```sh
   node scripts/replay-prints/converter.mjs <pasta temporária>
   ```

   Converte todo PNG de tela que estiver na pasta (para refazer só um print,
   use uma pasta só com ele e, na `folha-qr`, o `regioes.json`). Grava em
   `public/replay/telas/`: o AVIF do PNG bruto (2×; libaom-av1,
   `-still-picture 1`, crf 30, 8 bits yuv420p, faixa cheia, bt709, como os
   stills do hero e do catálogo) e o PNG de reserva no tamanho da captura
   (1×, 256 cores sem pontilhado; RGB na `folha-qr`). Confere o peso de cada
   arquivo (AVIF até 60 KB no celular e 100 KB no computador) e sai com 1 se
   algum passar do limite. Em 27/10/2026, os AVIFs ficaram entre 26 e 45 KB
   (uns 130 KB os quatro). O `TelaPrint` carrega com `loading="lazy"`.

   Em 21/12/2026, os AVIFs de `painel-horarios` e `folha-qr` foram refeitos a
   partir de uma cópia reduzida da captura (2000×1250, ampliada para
   2880×1800), porque os PNGs brutos se perderam. O conteúdo é o mesmo, com um
   pouco menos de nitidez em tela de alta densidade. Saem de novo do app na
   próxima rodada de capturas, junto com os 4 que faltam.

5. **Conferir à vista** cada print: só "Arena Exemplo", nomes "X Exemplo",
   e-mails `@exemplo.invalid`, nenhum "localhost", nenhum "pagar na arena",
   o QR e o endereço da folha ilegíveis. Depois, acrescentar o nome a
   `PRINTS_PRONTOS` e conferir o texto alternativo de `docs/landing-copy.md`
   §10.11 contra a imagem (e o mesmo texto em `src/content/replay.ts`).

6. Parar o app (se foi você que subiu) e apagar o lock da fila pesada.
