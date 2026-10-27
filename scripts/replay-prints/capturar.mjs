#!/usr/bin/env node
// Tira os prints das telas do app do replay para a página /replay (Tarefa B5
// do plano docs/superpowers/plans/2026-10-26-pagina-replay.md), na arena de
// demonstração local ("Arena Exemplo", do `npm run seed-demo` do app).
//
// Chrome ou Edge headless pelo CDP, como scripts/check-browser.mjs, sem
// dependência nova. Entra pelo formulário de /entrar do app como o jogador e
// depois como o dono de demonstração. As senhas são as de TESTE do seed e vêm
// do ambiente (DEMO_DONO_SENHA e DEMO_JOGADOR_SENHA) ou, se faltarem, só
// dessas duas linhas do .env.local do app. O script nunca as imprime nem as
// grava em arquivo.
//
// Uso:
//   node scripts/replay-prints/capturar.mjs \
//     [--app http://localhost:3301] [--env C:/Dev/Camera_Replay/.env.local] \
//     [--saida <pasta dos PNGs brutos>] [--so busca,arena,...] \
//     [--busca-termo Ibirapuera] [--arena-dias 4]
// (veja scripts/replay-prints/README.md).
//
// Saída: <saida>/<nome>.png no tamanho da captura vezes 2 (deviceScaleFactor
// 2): o celular 390×844 vira 780×1688 e o computador 1440×900 vira
// 2880×1800. Mais <saida>/regioes.json com as caixas (em pixels do PNG) do QR
// e do endereço da folha-qr, que o converter.mjs desfoca.
//
// O painel-horarios e a folha-qr são recortes 16:10 da página (a proporção da
// moldura do computador), ampliados até 2880×1800: no app, o painel é uma
// coluna de ~608 px no meio dos 1440, e a tela inteira, reduzida na moldura,
// deixaria o texto ilegível. Recortar não muda nada da tela.
//
// Sem --so, tira as telas que a página já usa (busca, arena, painel-horarios
// e folha-qr). painel-agenda e painel-agenda-celular só com --so: o print da
// agenda espera reservas pagas pelo sandbox do Asaas (Q25), e o script falha
// se a área de qualquer print tiver "pagar na arena".
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const ESCALA = 2;
const CELULAR = { width: 390, height: 844, mobile: true };
const COMPUTADOR = { width: 1440, height: 900, mobile: false };
const SLUG = "arena-exemplo-demonstracao";
const EMAIL_DONO = "dono@exemplo.invalid";
const EMAIL_JOGADOR = "jogador@exemplo.invalid";

function opcao(nome, padrao) {
  const i = process.argv.indexOf(`--${nome}`);
  return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : padrao;
}

const APP = opcao("app", "http://localhost:3301").replace(/\/$/, "");
const ENV = opcao("env", "C:/Dev/Camera_Replay/.env.local");
const SAIDA = resolve(opcao("saida", "brutos"));
// As telas que a página já usa (PRINTS_PRONTOS em src/content/replay.ts).
const PADRAO = ["busca", "arena", "painel-horarios", "folha-qr"];
const SO = opcao("so", PADRAO.join(","))
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
const quer = (nome) => SO.includes(nome);

// Só as duas linhas das senhas de teste; o resto do arquivo é ignorado.
function lerSenhas() {
  const nomes = ["DEMO_DONO_SENHA", "DEMO_JOGADOR_SENHA"];
  const senhas = Object.fromEntries(nomes.map((n) => [n, process.env[n] ?? ""]));
  if (nomes.some((n) => !senhas[n])) {
    if (!existsSync(ENV)) throw new Error(`faltam ${nomes.join(" e ")} no ambiente, e ${ENV} não existe`);
    for (const linha of readFileSync(ENV, "utf8").split(/\r?\n/)) {
      const nome = nomes.find((n) => !senhas[n] && linha.startsWith(`${n}=`));
      if (nome) senhas[nome] = linha.slice(nome.length + 1).trim().replace(/^(["'])(.*)\1$/, "$2");
    }
  }
  const faltando = nomes.filter((n) => !senhas[n]);
  if (faltando.length) throw new Error(`não achei ${faltando.join(" e ")} (rode o seed-demo do app antes)`);
  return { dono: senhas.DEMO_DONO_SENHA, jogador: senhas.DEMO_JOGADOR_SENHA };
}

const NAVEGADORES = [
  process.env.BROWSER_PATH,
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
].filter(Boolean);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function conectar(wsUrl) {
  const socket = new WebSocket(wsUrl);
  let proximo = 1;
  const pendentes = new Map();
  const ouvintes = new Map();
  socket.addEventListener("message", (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pendentes.has(msg.id)) {
      const { resolve: ok, reject: erro, metodo } = pendentes.get(msg.id);
      pendentes.delete(msg.id);
      // Só o método vai na mensagem de erro: os parâmetros podem ter a senha.
      if (msg.error) erro(new Error(`${metodo}: ${msg.error.message}`));
      else ok(msg.result);
    } else if (msg.method) {
      for (const f of ouvintes.get(msg.method) ?? []) f(msg.params);
    }
  });
  const aberto = new Promise((ok, erro) => {
    socket.addEventListener("open", ok, { once: true });
    socket.addEventListener("error", erro, { once: true });
  });
  return {
    aberto,
    send(metodo, params = {}) {
      const id = proximo++;
      socket.send(JSON.stringify({ id, method: metodo, params }));
      return new Promise((ok, erro) => pendentes.set(id, { resolve: ok, reject: erro, metodo }));
    },
    once(metodo) {
      return new Promise((ok) => {
        const f = (p) => {
          ouvintes.set(metodo, (ouvintes.get(metodo) ?? []).filter((g) => g !== f));
          ok(p);
        };
        ouvintes.set(metodo, [...(ouvintes.get(metodo) ?? []), f]);
      });
    },
    close() {
      socket.close();
    },
  };
}

const senhas = lerSenhas();
const navegador = NAVEGADORES.find((c) => existsSync(c));
if (!navegador) throw new Error("Nenhum Chrome/Edge encontrado. Defina BROWSER_PATH.");
const resposta = await fetch(`${APP}/entrar`).catch((e) => ({ ok: false, status: e.message }));
if (!resposta.ok) throw new Error(`O app não respondeu em ${APP}/entrar (${resposta.status}). Suba o app antes.`);

mkdirSync(SAIDA, { recursive: true });
const perfil = mkdtempSync(join(tmpdir(), "replay-prints-"));
const chrome = spawn(
  navegador,
  [
    "--headless=new",
    "--disable-gpu",
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-extensions",
    "--hide-scrollbars",
    "--force-color-profile=srgb",
    "--lang=pt-BR",
    "--remote-debugging-port=0",
    `--user-data-dir=${perfil}`,
    "about:blank",
  ],
  { stdio: "ignore" },
);

let cdp;
const regioes = {};
try {
  let porta;
  for (let i = 0; i < 100 && !porta; i++) {
    const arquivo = join(perfil, "DevToolsActivePort");
    if (existsSync(arquivo)) porta = Number(readFileSync(arquivo, "utf8").split("\n")[0]) || undefined;
    if (!porta) await sleep(100);
  }
  if (!porta) throw new Error("o navegador não abriu a porta de depuração");
  const alvos = await (await fetch(`http://127.0.0.1:${porta}/json/list`)).json();
  const pagina = alvos.find((t) => t.type === "page");
  cdp = conectar(pagina.webSocketDebuggerUrl);
  await cdp.aberto;
  await cdp.send("Page.enable");
  await cdp.send("Runtime.enable");
  await cdp.send("Network.enable");
  await cdp.send("Emulation.setEmulatedMedia", {
    media: "screen",
    features: [
      { name: "prefers-color-scheme", value: "light" },
      { name: "prefers-reduced-motion", value: "reduce" },
    ],
  });
  await cdp.send("Emulation.setTimezoneOverride", { timezoneId: "America/Sao_Paulo" });
  await cdp.send("Emulation.setLocaleOverride", { locale: "pt-BR" });

  const avaliar = async (expressao) => {
    const r = await cdp.send("Runtime.evaluate", { expression: expressao, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(`erro na página: ${r.exceptionDetails.exception?.description ?? r.exceptionDetails.text}`);
    return r.result.value;
  };

  async function tamanho({ width, height, mobile }) {
    await cdp.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: ESCALA, mobile });
    await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: mobile, maxTouchPoints: mobile ? 5 : 1 });
  }

  // Espera a carga, as fontes, as imagens à vista e a rede parar um pouco.
  async function assentar() {
    await avaliar(`(async () => {
      await document.fonts.ready;
      const imgs = [...document.images].filter((i) => !i.complete);
      await Promise.race([
        Promise.all(imgs.map((i) => new Promise((r) => { i.addEventListener("load", r, { once: true }); i.addEventListener("error", r, { once: true }); }))),
        new Promise((r) => setTimeout(r, 8000)),
      ]);
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    })()`);
    await sleep(800);
  }

  async function ir(url) {
    const carregou = cdp.once("Page.loadEventFired");
    await cdp.send("Page.navigate", { url });
    await Promise.race([carregou, sleep(20000)]);
    await assentar();
  }

  async function esperar(expressao, rotulo, ms = 15000) {
    const fim = Date.now() + ms;
    while (Date.now() < fim) {
      if (await avaliar(expressao).catch(() => false)) return;
      await sleep(200);
    }
    throw new Error(`tempo esgotado: ${rotulo}`);
  }

  // A área do print, em px CSS do documento: a janela inteira.
  const janela = () => avaliar(`({ x: scrollX, y: scrollY, width: innerWidth, height: innerHeight })`);

  // Os textos que casam com `padrao` (uma regex) e aparecem dentro da `area`.
  const textosNaArea = (padrao, area) =>
    avaliar(`(() => {
      const re = ${padrao};
      const a = ${JSON.stringify(area)};
      const achados = [];
      const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (w.nextNode()) {
        const n = w.currentNode;
        if (!re.test(n.textContent)) continue;
        const faixa = document.createRange();
        faixa.selectNodeContents(n);
        const dentro = [...faixa.getClientRects()].some((b) => {
          const topo = b.top + scrollY;
          const esq = b.left + scrollX;
          return b.width > 0 && topo < a.y + a.height && topo + b.height > a.y && esq < a.x + a.width && esq + b.width > a.x;
        });
        if (dentro) achados.push(n.textContent.trim());
      }
      return achados;
    })()`);

  // Tira o print. `recorte` (opcional): {x, y, width, height} em px CSS do
  // documento, na proporção da janela; sai ampliado para o tamanho da janela
  // vezes 2, como os outros. `semTexto`: seletores cujo texto fica fora da
  // conferência do "localhost" (só o endereço da folha-qr, que é desfocado).
  // O indicador do `next dev` (nextjs-portal) não é tela do app: some do print.
  async function foto(nome, { recorte, semTexto = [] } = {}) {
    await avaliar(`document.querySelectorAll("nextjs-portal").forEach((e) => e.style.setProperty("display", "none", "important"))`);
    // Nenhum "localhost" no texto da página toda, fora o que vai ser desfocado.
    const visivel = await avaliar(`(() => {
      let t = document.body.innerText;
      for (const el of document.querySelectorAll(${JSON.stringify(semTexto.join(",") || ":not(*)")})) t = t.split(el.innerText).join(" ");
      return t;
    })()`);
    if (/localhost|127\.0\.0\.1/i.test(visivel)) throw new Error(`${nome}: "localhost" à vista na tela`);
    // Q25: o estado de pagamento dos prints vem do sandbox do Asaas; nenhum
    // print mostra o "pagar na arena" no lugar do pagamento online.
    const area = recorte ?? (await janela());
    const naArena = await textosNaArea(String(/pagar na arena/i), area);
    if (naArena.length) {
      throw new Error(`${nome}: "${naArena[0]}" na área do print (Q25: só reservas pagas pelo sandbox do Asaas)`);
    }
    await sleep(300);
    const params = { format: "png", captureBeyondViewport: false };
    if (recorte) params.clip = { ...recorte, scale: (await janela()).width / recorte.width };
    const { data } = await cdp.send("Page.captureScreenshot", params);
    const arquivo = join(SAIDA, `${nome}.png`);
    writeFileSync(arquivo, Buffer.from(data, "base64"));
    console.log(`ok  ${arquivo}`);
  }

  // Um recorte 16:10 de uma seção do painel (.secao): começa 8 px abaixo da
  // linha de cima dela (a que a separa da seção anterior), vai até 16 px
  // abaixo do `seletorFundo` e fica centrado na coluna. A largura é a menor
  // de uma lista em que a ampliação até 1440 dá pixels inteiros. Falha se o
  // recorte passar do `limite` (a próxima seção, ou "fim" da página): nada de
  // outra seção entra no print. Rola a página para o recorte ficar na janela.
  async function recorteDaSecao(seletorSecao, seletorFundo, limite) {
    const m = await avaliar(`(() => {
      const caixa = (sel) => {
        const el = document.querySelector(sel);
        if (!el) throw new Error("não achei " + sel);
        const r = el.getBoundingClientRect();
        return { topo: r.top + scrollY, fundo: r.bottom + scrollY, esq: r.left + scrollX, dir: r.right + scrollX };
      };
      const limite = ${JSON.stringify(limite)};
      return {
        secao: caixa(${JSON.stringify(seletorSecao)}),
        fundo: caixa(${JSON.stringify(seletorFundo)}).fundo,
        limite: limite === "fim" ? document.documentElement.scrollHeight : caixa(limite).topo,
      };
    })()`);
    const y = Math.round(m.secao.topo + 8);
    const precisa = Math.ceil(m.fundo + 8 - y);
    // 1440 dividido por cada uma é exato em ponto flutuante: o PNG sai com 2880×1800.
    const largura = [640, 720, 768, 960, 1152, 1280, 1440].find(
      (l) => (l * 10) / 16 >= precisa && l >= m.secao.dir - m.secao.esq + 32,
    );
    if (!largura) throw new Error(`${seletorSecao}: a seção não cabe num recorte 16:10 da janela`);
    const altura = (largura * 10) / 16;
    if (y + altura > m.limite - 2) {
      throw new Error(`${seletorSecao}: o recorte vai até ${y + altura}, depois de ${limite} (${m.limite})`);
    }
    const x = Math.round((m.secao.esq + m.secao.dir) / 2 - largura / 2);
    await avaliar(`window.scrollTo({ top: ${y} - (innerHeight - ${altura}) / 2, behavior: "instant" })`);
    await assentar();
    return { x, y, width: largura, height: altura };
  }

  // Rola a página para o elemento ficar a `folga` px do topo da janela.
  async function rolarPara(seletor, folga) {
    await avaliar(`(() => {
      const el = document.querySelector(${JSON.stringify(seletor)});
      if (!el) throw new Error("não achei ${seletor.replace(/"/g, "'")}");
      window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - ${folga}, behavior: "instant" });
    })()`);
    await assentar();
  }

  async function entrar(email, senha) {
    await cdp.send("Network.clearBrowserCookies");
    await ir(`${APP}/entrar`);
    await esperar(`!!document.querySelector("#email") && !!document.querySelector("#senha")`, "formulário de /entrar");
    await avaliar(`document.querySelector("#email").focus()`);
    await cdp.send("Input.insertText", { text: email });
    await avaliar(`document.querySelector("#senha").focus()`);
    await cdp.send("Input.insertText", { text: senha });
    await avaliar(`document.querySelector("form button[type=submit]").click()`);
    try {
      await esperar(`location.pathname !== "/entrar"`, `entrar como ${email}`, 20000);
    } catch (erro) {
      const msg = await avaliar(`document.querySelector(".erro-form")?.textContent ?? ""`).catch(() => "");
      throw new Error(`${erro.message}${msg ? ` (o app disse: ${msg})` : ""}`);
    }
    await assentar();
  }

  // O id da quadra pelo link que tem o nome dela.
  async function idDaQuadra(seletorLinks, nome, padrao) {
    return avaliar(`(() => {
      const a = [...document.querySelectorAll(${JSON.stringify(seletorLinks)})]
        .find((l) => l.textContent.replace(/\\s+/g, " ").includes(${JSON.stringify(nome)}));
      if (!a) return null;
      const m = a.href.match(${padrao});
      return m ? m[1] : null;
    })()`);
  }

  // Dia de hoje em São Paulo (AAAA-MM-DD), mais n dias.
  const dia = (n) => {
    const hoje = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
    const [a, m, d] = hoje.split("-").map(Number);
    return new Date(Date.UTC(a, m - 1, d + n)).toISOString().slice(0, 10);
  };

  // ---------- Jogador (celular) ----------
  if (quer("busca") || quer("arena")) {
    await tamanho(CELULAR);
    await entrar(EMAIL_JOGADOR, senhas.jogador);

    if (quer("busca")) {
      // A busca pelo bairro: o resultado tem a Arena Exemplo.
      await ir(`${APP}/?busca=${encodeURIComponent(opcao("busca-termo", "Ibirapuera"))}`);
      await foto("busca");
    }

    if (quer("arena")) {
      await ir(`${APP}/a/${SLUG}`);
      const quadra = await idDaQuadra("a.ar-quadra", "Quadra 1", /[?&]quadra=([^&#]+)/);
      if (!quadra) throw new Error("não achei o link da Quadra 1 na página da Arena Exemplo");
      // A Quadra 1 e o dia escolhidos (passo 3): os horários livres com o
      // preço. O dia padrão é daqui a 4 dias: na agenda do seed (rodado
      // hoje), os horários das 17h às 20h dele estão livres. A página rola até
      // o balão da arena ficar no alto: o endereço e o "Como chegar" em cima,
      // e os primeiros horários embaixo (o cabeçalho e o "Voltar" saem).
      await ir(`${APP}/a/${SLUG}?quadra=${quadra}&dia=${dia(Number(opcao("arena-dias", "4")))}`);
      await rolarPara(".ar-balao", 12);
      await foto("arena");
    }
  }

  // ---------- Dono ----------
  const painel = ["painel-agenda", "painel-agenda-celular", "painel-horarios", "folha-qr"];
  if (painel.some(quer)) {
    await tamanho(COMPUTADOR);
    await entrar(EMAIL_DONO, senhas.dono);

    // A agenda de hoje, no topo da página: o calendário e as reservas do dia.
    // Hoje (27/10/2026) o `foto` falha aqui: as reservas do seed são "pagar
    // na arena", e o passo 2 da página diz "já pago" (Q25). Refazer com
    // reservas pagas pelo sandbox do Asaas.
    if (quer("painel-agenda")) {
      await ir(`${APP}/painel/reservas`);
      await foto("painel-agenda");
    }
    // No celular, as reservas do dia ficam abaixo da busca e dos números: a
    // página rola até a faixa da semana, e as reservas aparecem embaixo dela.
    if (quer("painel-agenda-celular")) {
      await tamanho(CELULAR);
      await ir(`${APP}/painel/reservas`);
      await rolarPara(".ag-semana", 16);
      await foto("painel-agenda-celular");
      await tamanho(COMPUTADOR);
    }

    if (quer("painel-horarios") || quer("folha-qr")) {
      await ir(`${APP}/painel`);
      const quadra = await idDaQuadra('a[href^="/painel/quadras/"]', "Quadra 1", /\/painel\/quadras\/([^/?#]+)/);
      if (!quadra) throw new Error("não achei a Quadra 1 no painel");

      // Só a seção "QR da arena": o título, o "Imprimir" e a folha inteira,
      // num recorte que começa abaixo da linha que a separa dos cartões de
      // quadra (a folha é o fim da página).
      if (quer("folha-qr")) {
        const recorte = await recorteDaSecao("section.secao-qr", ".folha-qr", "fim");
        await foto("folha-qr", { recorte, semTexto: [".folha-url"] });
        // As caixas (em pixels do PNG) que o converter.mjs desfoca: o QR e o
        // endereço. `escala` é quantos pixels do PNG há em 1 px CSS.
        const escala = (COMPUTADOR.width * ESCALA) / recorte.width;
        regioes["folha-qr"] = await avaliar(`(() => {
          const r0 = ${JSON.stringify(recorte)};
          const e = ${escala};
          const caixa = (sel) => {
            const r = document.querySelector(sel).getBoundingClientRect();
            const x = Math.max(0, Math.floor((r.left + scrollX - r0.x) * e));
            const y = Math.max(0, Math.floor((r.top + scrollY - r0.y) * e));
            return { x, y, w: Math.ceil((r.right + scrollX - r0.x) * e) - x, h: Math.ceil((r.bottom + scrollY - r0.y) * e) - y };
          };
          return { escala: e, qr: caixa(".qr-codigo svg"), endereco: caixa(".folha-url") };
        })()`);
      }

      // Só a seção "Horários e preços" da Quadra 1: os dias da semana, os
      // horários com o preço e o "Copiar terça para outros dias…". Ficam de
      // fora, acima, as fotos (sem R2, o app local diz "Armazenamento de fotos
      // não configurado.") e, abaixo, a "Câmera", com a câmera de mentira do
      // seed "Offline" (o status de câmera é do print painel-camera-lances,
      // com a câmera da bancada ligada; Q24).
      if (quer("painel-horarios")) {
        await ir(`${APP}/painel/quadras/${quadra}`);
        const secao = 'section[aria-labelledby="titulo-precos"]';
        const recorte = await recorteDaSecao(secao, secao, 'section[aria-labelledby="titulo-camera"]');
        const fora = await textosNaArea(String(/não configurad|offline|fotos da quadra|câmera/i), recorte);
        if (fora.length) throw new Error(`painel-horarios: "${fora[0]}" dentro do recorte`);
        await foto("painel-horarios", { recorte });
      }
    }
  }

  if (Object.keys(regioes).length) {
    writeFileSync(join(SAIDA, "regioes.json"), JSON.stringify(regioes, null, 2) + "\n");
    console.log(`ok  ${join(SAIDA, "regioes.json")}`);
  }
} finally {
  cdp?.close();
  chrome.kill();
  await sleep(500);
  try {
    rmSync(perfil, { recursive: true, force: true });
  } catch {
    // O Chrome pode segurar um arquivo por um instante no Windows; é pasta temporária.
  }
}
