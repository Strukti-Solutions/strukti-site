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
arquivos. O texto alternativo de cada print fica em `docs/landing-copy.md`
§10.11 e, igual, em `replayContent.telas` (o mesmo teste compara).

| Arquivo | O que é |
|---|---|
| `capturar.mjs` | Abre o app num Chrome/Edge headless pelo CDP (como `scripts/check-browser.mjs`, sem dependência nova), entra como jogador e como dono e tira os PNGs brutos |
| `converter.mjs` | Desfoca o QR e o endereço da `folha-qr` e grava o AVIF e o PNG de reserva em `public/replay/telas/` |

## O que já foi tirado (27/10/2026)

| Print | Moldura | Quem | Estado da tela |
|---|---|---|---|
| `busca` | celular 390×844 | jogador | `/?busca=Ibirapuera`: a busca pelo bairro, com a Arena Exemplo no resultado ("1 arena encontrada") |
| `arena` | celular | jogador | `/a/arena-exemplo-demonstracao?quadra=<Quadra 1>&dia=<hoje + 4>`: a Quadra 1 e o dia escolhidos (passo 3), rolada até o balão da arena ficar no alto: o endereço e o "Como chegar" em cima, e os horários livres com o preço embaixo |
| `painel-agenda` | computador 1440×900 | dono | `/painel/reservas`, no topo: o calendário do mês e as reservas de hoje da Quadra 1 (as da Quadra 2 ficam abaixo da dobra) |
| `painel-horarios` | computador | dono | `/painel/quadras/<Quadra 1>`, rolada até a seção "Quadra": o nome, as fotos e "Horários e preços" com os dias da semana e os horários com o preço |
| `folha-qr` | computador | dono | `/painel`, no fim da página: "QR da arena", o "Imprimir" e a folha, **com o QR e o endereço desfocados** (abaixo) |

Mais um arquivo que o `TelaPrint` ainda não usa: `painel-agenda-celular`
(a mesma agenda a 390×844, rolada até a faixa da semana, com as reservas do
dia embaixo). O plano pede o `painel-agenda` no computador e no celular, mas
o `TelaPrint` de hoje tem um arquivo só por nome (`/replay/telas/<nome>.avif`,
em qualquer moldura). Quem fizer o `TelaPrint` escolher o arquivo pela
moldura usa esse.

Pendentes (continuam "Print pendente" na página):

- `pagamento`: só com o sandbox do Asaas (Q25). **Nunca** trocar pelo fluxo
  "pagar na arena".
- `minhas-reservas-lance`: com um lance gravado de verdade pela câmera da
  bancada (Q24), com "Baixar vídeo" e "Compartilhar".
- `painel-camera-lances`: com a câmera online e lances gravados.

Para esses três, o `capturar.mjs` precisa de um passo novo cada (o estado de
cada tela está na tabela de `docs/landing-copy.md` §10.11), e o
`converter.mjs`, de uma linha em `TELAS`.

O que as telas mostram por serem da demonstração local, sem R2, câmera nem
Asaas (nada disso foi editado):

- `painel-agenda`: as reservas do seed são "pagar na arena". Quando houver o
  sandbox do Asaas, vale refazer este print com reservas pagas online (o
  passo 2 da página diz "já pago").
- `painel-horarios`: "Armazenamento de fotos não configurado." (o app local
  não tem R2). O enquadramento para antes da seção "Câmera", em que a câmera
  de mentira do seed aparece "Offline": o status da câmera é do print
  `painel-camera-lances`, com a câmera da bancada (Q24).
- `folha-qr`: a folha é o fim da página do painel; no alto do print aparece
  a borda de baixo do último cartão de quadra.

## A folha do QR

No app local, o QR e o endereço impresso embaixo dele apontam para o endereço
do `next dev` (o `APP_URL` do `.env.local`). O print não pode ter
"localhost" à vista nem um QR que leve a algum lugar. Por isso:

1. o `capturar.mjs` mede na página, depois de rolar, as caixas do `svg` do
   `.qr-codigo` e do `.folha-url` e grava em `regioes.json` (em pixels do
   PNG 2×);
2. o `converter.mjs` desfoca as duas caixas com o `boxblur` do ffmpeg, em 4
   passadas, o mesmo raio nos três canais: o QR com raio 40 (uns 17 px por
   módulo no PNG 2×: o código vira uma mancha cinza, que não dá para ler
   com a câmera) e 24 px de margem, e o endereço com raio 20 e 16 px de
   margem (vira um borrão). A borda de cada recorte se funde com o papel
   branco em volta (a transparência sobe de 0 a 1 em 24 e 14 px), sem
   degrau. Fora das duas caixas, nenhum pixel muda (conferido pela diferença
   entre o PNG bruto e o desfocado, que dá 0 no texto de cima e na
   assinatura de baixo).

O resto da folha (o nome da arena, o título, o texto e a assinatura) fica
como o app mostra. O alternativo do print diz que o QR está desfocado.

Fora isso, nenhuma tela é editada. O script só esconde o indicador do
`next dev` (o elemento `nextjs-portal`), que não é tela do app, e falha se
qualquer outra tela tiver "localhost" ou "127.0.0.1" no texto.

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

   Opções: `--app` (padrão `http://localhost:3301`), `--env` (padrão
   `C:/Dev/Camera_Replay/.env.local`), `--so busca,arena` (só essas telas;
   os nomes são os da tabela, mais `painel-agenda-celular`),
   `--busca-termo` (padrão `Ibirapuera`) e `--arena-dias` (padrão 4).
   O script entra pelo formulário de `/entrar` como o jogador e depois como
   o dono. As senhas vêm de `DEMO_DONO_SENHA` e `DEMO_JOGADOR_SENHA` no
   ambiente ou, se faltarem, só dessas duas linhas do `.env.local` do app;
   ele nunca as imprime nem grava. O tamanho da tela é exato, por emulação
   (celular 390×844 com toque, computador 1440×900), com
   `deviceScaleFactor` 2, tema claro e movimento reduzido: os PNGs brutos
   saem com 780×1688 e 2880×1800.

4. **Conversão**:

   ```sh
   node scripts/replay-prints/converter.mjs <pasta temporária>
   ```

   Grava em `public/replay/telas/`: o AVIF do PNG bruto (2×; libaom-av1,
   `-still-picture 1`, crf 30, 8 bits yuv420p, faixa cheia, bt709, como os
   stills do hero e do catálogo) e o PNG de reserva no tamanho da captura
   (1×, 256 cores sem pontilhado). Confere o peso de cada arquivo (AVIF até
   60 KB no celular e 100 KB no computador) e sai com 1 se algum passar do
   limite. Em 27/10/2026, os AVIFs ficaram entre 26 e 74 KB. O `TelaPrint`
   carrega com `loading="lazy"`.

5. **Conferir à vista** cada print: só "Arena Exemplo", nomes "X Exemplo",
   e-mails `@exemplo.invalid`, nenhum "localhost", o QR e o endereço da
   folha ilegíveis. Depois, acrescentar o nome a `PRINTS_PRONTOS` e conferir
   o texto alternativo de `docs/landing-copy.md` §10.11 contra a imagem (e o
   mesmo texto em `src/content/replay.ts`).

6. Parar o app (se foi você que subiu) e apagar o lock da fila pesada.
