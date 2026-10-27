# Página do replay para o dono da quadra (`/replay`) — design

Data: 26/10/2026. Decisões do Thiago numa sessão de perguntas (Q1–Q23), registradas abaixo.
Status: aguardando aprovação deste documento. Revisado por um construtor (builder check) em 26/10/2026.

## 1. Por que

O "Quero saber mais" do replay no catálogo da landing levava o dono da quadra
ao app do replay (camera-replay.vercel.app), que é a tela do **jogador**
("Encontre uma quadra e reserve"). Quem chega pela landing é o **dono da
arena**: ele precisa de uma página que venda o produto para ele.

Objetivo: uma página de vendas que convença o dono de quadra de aluguel a
pedir o piloto, mostrando o que ele ganha em relação ao jeito de hoje, como
o sistema funciona na prática e a tecnologia por trás, sem uma rolagem
entediante.

## 2. Metas, não metas e antimetas

**Metas**
- O dono entende em poucos segundos o que é o pacote e por que ele é melhor
  que o WhatsApp, o caderno e a planilha.
- Ele vê o sistema de verdade (prints reais) e o replay (vídeo e render do botão).
- Ele termina a página pedindo o piloto pelo WhatsApp (ou pelo formulário).

**Não metas**
- Não é a página do jogador nem substitui o app do replay.
- Não mostra preço, mensalidade nem taxa por reserva.
- Não refaz o vídeo do replay (decisão Q12: o vídeo fica como está).
- Não define as condições do piloto (equipamento, duração, região).

**Antimetas (falhou mesmo que funcione)**
- Prometer algo que o sistema não faz hoje (ver §6).
- Uma rolagem pesada ou travando no celular, ou animação que esconda o texto.
- Cara de template ou de "site feito por IA" (MASTER §10).
- Apresentar tela, arena, jogador ou número fictício como se fosse real.

## 3. Público e contexto de uso

- Dono de quadra de aluguel (society, futsal, areia, vôlei, beach tennis).
- Chega principalmente pelo **celular**, por link de WhatsApp e prospecção
  (Q7): o celular em pé é o caso principal; o computador também tem de ficar bom.
- Lê em linguagem de benefício, não de tecnologia (Q5).

## 4. Decisões

| # | Decisão |
|---|---|
| Q1 | A página fica no site da Strukti, na rota **`/replay`**. O app do replay continua só para jogador e painel da arena. |
| Q2 | Chamada principal: **WhatsApp "Quero o piloto na minha quadra"** (mensagem pronta já aprovada, `whatsappMessages.replay`, com "Cidade:" e "Quantas quadras:"). Logo abaixo, o **formulário da landing** com o assunto "replay". Sem cadastro direto no app. |
| Q3 | Sem preço. Só "piloto gratuito nas primeiras quadras". |
| Q4 | Concorrente **nunca pelo nome**. A comparação é com o jeito de hoje: WhatsApp, caderno, planilha, app de reserva genérico sem replay. |
| Q5 | Tecnologia em linguagem de dono (botão, câmera, Wi-Fi da arena, nuvem, Pix). Detalhes técnicos num bloco recolhido ("ver detalhes técnicos"), opcional. |
| Q6 | **Um pacote só**: o sistema da arena (reservas, horários, pagamentos) + o replay. Narrativa: "a arena inteira num sistema, e o replay faz o jogador voltar". |
| Q7 | **Celular primeiro.** |
| Q8 | **Uma** sequência guiada pela rolagem ("Um dia na arena", §5.4); no resto, entradas suaves. `prefers-reduced-motion`: versão parada, completa e legível. |
| Q9/Q16 | Prints **reais** do app, tirados de uma **arena de demonstração** numa **cópia local** do app do replay (banco próprio, sem tocar na produção), com nomes claramente fictícios e a marca "Telas reais do sistema, com dados de demonstração". |
| Q10/Q21 | Pagamento online **entra como disponível** (o jogador paga por Pix ou cartão ao reservar; o dinheiro cai na conta do dono). A taxa da Strukti fica para a conversa. **Portão de lançamento:** a página só vai ao ar com o pagamento ligado em produção. |
| Q11 | O lance é descrito como funciona: **quem reserva pelo site recebe o lance da reserva** no celular. Argumento: o replay leva o jogador a reservar pelo sistema da arena. |
| Q12/Q22 | O vídeo não muda. O **app** passa a guardar o lance por **7 dias** (como diz o vídeo), inclusive nas arenas que já existem. |
| Q23 | O app ganha o botão **"Compartilhar"** do lance (compartilhamento nativo do celular), porque o vídeo mostra "Baixar" e "Compartilhar". |
| Q13 | Ordem das seções: §5. |
| Q14 | A sequência animada é "um dia na arena", alternando jogador e dono. |
| Q15 | O texto é escrito primeiro em `docs/landing-copy.md` (seção nova "Página do replay") e aprovado pelo Thiago **antes** de programar a página. |
| Q17 | A arena "Teste" da produção é suspensa pelo `/admin` antes de a página ir ao ar (feito pelo grupo, ou pelo Claude com o ok do Thiago). |
| Q18 | Piloto: "piloto gratuito nas primeiras quadras; as condições a gente combina na conversa". Sem prazo, equipamento ou região. |
| Q19 | Na landing, o "Quero saber mais" e o "Ver o site" do replay no catálogo e o "Replay" da barra do topo levam a **`/replay`**. O link para o app (camera-replay.vercel.app) sai da landing e fica só na página do replay. O PR #15 é reaproveitado para isso. |
| Q20 | Entregas em §8. |
| Q24 | O lance que aparece nos prints é **gravado de verdade com a câmera da bancada** (mesmo que não seja numa quadra), pelo caminho real do sistema. Nada de quadro do vídeo de ilustração dentro de tela marcada como real. Se a câmera da bancada não estiver disponível, o lance aparece só com a capa vazia e o Claude avisa antes. O status "câmera online" do painel vem da câmera da bancada ligada; se for preciso forçá-lo no banco, o print leva o mesmo selo de dados de demonstração. |
| Q25 | Os prints de pagamento (Pix/cartão e e-mail de "reserva paga") saem do **sandbox do Asaas**, com a chave de teste que o Thiago coloca no `.env` local do app (o Claude não digita chaves). Sem a chave, os outros prints saem e esses dois esperam; **não** são trocados pelo fluxo "pagar na arena". |

## 5. A página, seção por seção

O texto final vem da aprovação de Q15; aqui ficam o papel e o conteúdo de cada seção.

1. **Topo.** A promessa em uma frase (sistema da arena + replay), o vídeo do
   replay (`public/video/replay.mp4`, só toca no clique, com o selo "Ilustração
   do conceito", legenda e descrição em texto) e o botão do piloto (WhatsApp).
2. **O jeito de hoje.** As dores do dono: reservas pelo WhatsApp e no caderno,
   horário vago que ninguém vê, cancelamento em cima da hora, cobrança na mão,
   o jogador que vai embora sem nada do jogo. Só dores que o pacote resolve.
3. **O pacote.** Os dois lados num quadro só: o sistema da arena e o replay.
4. **Um dia na arena (a sequência guiada pela rolagem).** Alternando jogador e dono:
   1. o jogador acha a arena e reserva pelo celular (paga por Pix ou cartão);
   2. o horário aparece na agenda do dono, e chega o e-mail de reserva paga;
   3. o jogo acontece;
   4. o jogador aperta o botão na beira da quadra (render do botão; ilustração);
   5. o lance aparece em "Minhas reservas", com "Baixar" e "Compartilhar";
   6. o dono vê os lances e o status da câmera no painel.
   Cada passo usa um print real (§7) ou o render do botão.
5. **Vantagens para o dono**, sempre contra o jeito de hoje (§6 diz o que pode).
6. **A tecnologia, em linguagem de dono:** o botão, a câmera, o Wi-Fi da
   própria arena, a nuvem que guarda o lance por 7 dias, o pagamento. Bloco
   recolhido com os detalhes técnicos (§6.3).
7. **O piloto:** o que é (gratuito nas primeiras quadras), o que a Strukti faz
   (cadastra a arena, as quadras, a câmera e o botão; acompanha o piloto) e o
   que o dono faz. Condições: "a gente combina na conversa".
8. **Dúvidas:** perguntas do dono (internet da arena, o que o jogador precisa,
   onde fica o dinheiro, quanto tempo o lance fica, e se eu não quiser o
   pagamento online?), respondidas só com fatos de §6.
9. **Chamada final:** WhatsApp do piloto em destaque e o formulário com o
   assunto "replay". Link discreto para ver o app funcionando (camera-replay.vercel.app).

A barra do topo e o rodapé são os do site; a barra leva de volta à landing.

## 6. O que a página pode afirmar (fonte: repo `Camera_Replay`, 26/10/2026)

### 6.1 Pode afirmar (existe no app)
- **Dono:** cadastra nome, endereço e fotos da arena e de cada quadra; monta
  horários e preços por dia da semana (um a um ou em lote, e copia para outros
  dias); agenda dos próximos 14 dias com filtro por quadra; cancela reserva
  (com motivo; o jogador recebe o estorno); bloqueia horário ou o dia todo;
  histórico de 30 dias; vê se a câmera está online, os botões e os lances da
  quadra; imprime a folha com o QR da arena; recebe e-mail de reserva paga e de cancelamento.
- **Jogador:** acha a arena por nome, endereço ou no mapa; vê fotos, endereço,
  "Como chegar" e horários livres com preço (até 30 dias à frente); reserva de
  1 a 4 horas; cancela grátis até 24 h antes; recebe e-mail de confirmação e
  lembrete na véspera; em "Minhas reservas", assiste, baixa e compartilha os
  lances da reserva.
- **Pagamento** (Q10, sujeito ao portão de lançamento): Pix ou cartão na
  reserva, com o horário segurado por 10 minutos enquanto o jogador paga; o
  valor cai direto na conta do dono (divisão automática). Arena sem conta de
  pagamento vinculada funciona com "pagar na arena".
- **Replay:** o botão grava o instante; o sistema guarda os últimos ~30
  segundos da câmera daquela quadra e envia o lance para a nuvem; o lance
  fica **7 dias** (depois de Q22 no ar); funciona com a internet da arena.
- **A Strukti** cadastra a arena, as quadras, as câmeras e os botões.

### 6.2 Não pode afirmar
- Preço, mensalidade, taxa por reserva (Q3, Q21).
- Concorrente pelo nome (Q4).
- Cliente, quadra instalada, depoimento, número de uso: **não existem**.
- IA pronta: só "em breve" (destaque por jogador com IA, como na landing).
- "Funciona sem internet" ou roteador 4G.
- Lance para quem não reservou pelo site (Q11); lance automático sem botão.
- Região de instalação, prazo ou equipamento do piloto (Q18).
- Que o botão físico está pronto para venda: ele é ilustração e piloto (o
  render leva "Ilustração do conceito").
- Relatório financeiro ou extrato dentro do painel (não existe; o extrato fica
  na conta de pagamento).

### 6.3 Detalhes técnicos (bloco recolhido)
Só o que é real: app web (Next.js, React, TypeScript), banco Postgres,
vídeos na Cloudflare (R2), pagamento pelo Asaas (Pix e cartão), mapa
OpenStreetMap, captura da câmera por um serviço próprio da Strukti que corta
os últimos ~30 s. Sem nomes de fabricante de câmera nem detalhe de engenharia reversa.

## 7. Assets

- **Vídeo do replay:** `public/video/replay.mp4` (1280×720, 52 s) e
  `public/video/replay.jpg`. Ilustração. Versões 16:9 e 9:16 em alta em
  `C:\Dev\strukti-video\out\` (`strukti-replay-16x9.mp4`, `strukti-replay-9x16.mp4`, ~17–20 MB:
  precisam de recompressão para a web).
- **Botão:** `public/catalogo/replay/cartao.*` e `cartao-loop.*`; quadros em
  `C:\Dev\strukti-video\out\` (`c16*.png`, `s16*.png`, `s9*.png`, `q1/`, `v1/`). Ilustração.
- **Prints reais (a produzir, entrega 2):** telas do app numa arena de
  demonstração local: busca de arenas com mapa, página da arena com horários,
  reserva e pagamento, "Minhas reservas" com o lance (Baixar/Compartilhar),
  painel (agenda, horários e preços, câmera e lances), folha do QR. Celular
  (em pé) para as telas do jogador; computador e celular para o painel.
  Nomes fictícios óbvios (ex.: "Arena Exemplo"), sem pessoas reais.
- As 3 telas SVG atuais do catálogo (`public/catalogo/replay/tela-*.svg`) são
  esboços e podem ser trocadas pelos prints reais.

## 8. Entregas

1. **Texto** da página em `docs/landing-copy.md` (seção "Página do replay"),
   para aprovação do Thiago (Q15).
2. **Prints** da arena de demonstração (em paralelo com a revisão do texto).
   Primeiro confirmar que o app do replay roda localmente com banco próprio.
3. **Página `/replay`** com as animações, depois do texto aprovado; inclui a
   troca dos links da landing (Q19, PR #15).
4. **App do replay** (repo `Camera_Replay`, PR próprio, em paralelo): retenção
   de 7 dias (migração nova; arenas existentes passam a 7; limpeza diária
   segue a regra nova) e botão "Compartilhar". O Thiago mescla e aplica a
   migração na produção.

**Portões para publicar a página:** texto aprovado; pagamento ligado em
produção (Q21); entrega 4 no ar (7 dias e "Compartilhar"); arena "Teste" suspensa (Q17).

**Como a página espera os portões (decisão do Claude, para o Thiago conferir):**
a página entra em `homologacao` e na `main` atrás de uma chave em `siteConfig`
(`paginaReplay`, desligada). Desligada, `/replay` responde 404, fica fora do
`sitemap.xml` e os links da landing (Q19) continuam como estão. Ligar a chave
é o "ir ao ar": `/replay` passa a existir e os três links da landing passam a
levar a ela, juntos. Assim nada fica parado num branch esperando os portões
de fora, e a prévia da Vercel mostra a página com a chave ligada só no PR.

**Detalhe da entrega 4:** a migração `0007_retencao_3_dias.sql` travou a
retenção com `check (dias_retencao between 1 and 3)` e default 3; a migração
nova troca o check (1 a 7), o default (7) e atualiza as arenas existentes para 7.

## 9. Restrições

- Identidade visual: `design-system/strukti-solucoes/MASTER.md` (v3
  "Estúdio": escuro para mostrar, claro para ler; Geologica; elétrico
  `#0166D2` na ação, ciano só no escuro, verde só no WhatsApp; sem gradiente
  decorativo; junta de 3 px; motion com `--ease-out`, 300–700 ms).
- Movimento reduzido obrigatório; nenhum vídeo toca antes do clique; um vídeo
  por vez na página; legenda e descrição em texto (MASTER §8.8).
- WCAG AA; o `check:browser` e os testes do site cobrem a página nova.
- Dependências: versão exata e quarentena de 7 dias. O site já tem `motion`
  13.4.1; nada novo sem necessidade.
- Peso: a página tem de ser leve no 4G (imagens AVIF com fallback, vídeo só no clique).
- Idioma: português.

## 10. Fica com quem constrói

- A técnica da sequência guiada pela rolagem (com `motion`, CSS scroll-driven
  ou quadros) e o desenho de cada passo, dentro do MASTER.
- O detalhe visual e o layout de cada seção; os metadados (título,
  descrição, imagem de compartilhamento) e a entrada no `sitemap.xml`.
- Como montar a arena de demonstração local (seed) e capturar os prints.
