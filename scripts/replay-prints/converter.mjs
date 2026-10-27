#!/usr/bin/env node
// Converte os PNGs brutos do capturar.mjs nos arquivos que a página /replay
// usa (TelaPrint): public/replay/telas/<nome>.avif e <nome>.png.
//
// Uso: node scripts/replay-prints/converter.mjs <pasta dos brutos> [pasta de saída]
// (a saída padrão é public/replay/telas, a partir da raiz do repo).
//
// - folha-qr: antes de tudo, desfoca o QR e o endereço impresso embaixo dele
//   (as caixas vêm de regioes.json, gravado pelo capturar.mjs). O QR do app
//   de demonstração aponta para o endereço local; desfocado, ele não pode ser
//   lido nem levar a lugar nenhum (spec da página, §7 e Q9/Q16).
// - AVIF: do PNG bruto (2×), em libaom-av1, still picture, 8 bits yuv420p de
//   faixa cheia e bt709 (como os stills do hero e do catálogo).
// - PNG de reserva (navegador sem AVIF): no tamanho da captura (1×), com 256
//   cores (palettegen/paletteuse sem pontilhado), para pesar pouco. Fora a
//   folha-qr, que sai em RGB: a mancha do QR desfocado é um degradê de cinza,
//   que em 256 cores sai em anéis (e, com pontilhado, puxa para o amarelo e o
//   azul da paleta).
//
// Confere o peso de cada arquivo contra o limite e sai com 1 se algum estourar.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const BRUTOS = resolve(process.argv[2] ?? "brutos");
const SAIDA = resolve(process.argv[3] ?? join(RAIZ, "public/replay/telas"));

// Tamanho da captura (1×) e limites de peso, por moldura.
const CELULAR = { largura: 390, altura: 844, crf: 30, limiteAvif: 60_000, limitePng: 120_000, pngRgb: false };
const COMPUTADOR = { largura: 1440, altura: 900, crf: 30, limiteAvif: 100_000, limitePng: 250_000, pngRgb: false };
const TELAS = {
  busca: CELULAR,
  arena: CELULAR,
  "painel-agenda": COMPUTADOR,
  "painel-agenda-celular": CELULAR,
  "painel-horarios": COMPUTADOR,
  "folha-qr": { ...COMPUTADOR, pngRgb: true },
};

function ffmpeg(args) {
  const r = spawnSync("ffmpeg", ["-y", "-v", "error", ...args], { encoding: "utf8" });
  if (r.status !== 0) throw new Error(`ffmpeg falhou: ${r.stderr || r.error?.message}`);
}

// Filtro que desfoca cada caixa e cola de volta. Cada caixa leva a margem, o
// raio do boxblur (4 passadas, o mesmo raio nos três canais) e a largura da
// borda que se funde com a imagem em volta (a transparência sobe de 0 a 1
// nela), para o desfoque não deixar um degrau. A margem é menor que o vão até
// o texto de cima e de baixo, que não pode ser tocado.
function filtroDesfoque(caixas, larguraImg, alturaImg) {
  const partes = [];
  let atual = "0:v";
  caixas.forEach(({ caixa: c, margem: m, raio, borda }, i) => {
    const x = Math.max(0, c.x - m);
    const y = Math.max(0, c.y - m);
    const w = Math.min(larguraImg - x, c.w + 2 * m);
    const h = Math.min(alturaImg - y, c.h + 2 * m);
    const alfa = `255*clip(min(min(X,W-1-X),min(Y,H-1-Y))/${borda},0,1)`;
    partes.push(
      `[${atual}]split=2[b${i}][r${i}]`,
      `[r${i}]crop=${w}:${h}:${x}:${y},format=gbrp,` +
        `boxblur=luma_radius=${raio}:luma_power=4:chroma_radius=${raio}:chroma_power=4,` +
        `format=rgba,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='${alfa}'[d${i}]`,
      `[b${i}][d${i}]overlay=${x}:${y}:format=gbrp[o${i}]`,
    );
    atual = `o${i}`;
  });
  return { filtro: `${partes.join(";")};[${atual}]format=rgb24[saida]`, saida: "[saida]" };
}

function dimensoes(arquivo) {
  const r = spawnSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", arquivo], {
    encoding: "utf8",
  });
  const [w, h] = r.stdout.trim().split(",").map(Number);
  return { w, h };
}

mkdirSync(SAIDA, { recursive: true });
const regioes = existsSync(join(BRUTOS, "regioes.json")) ? JSON.parse(readFileSync(join(BRUTOS, "regioes.json"), "utf8")) : {};
let falhou = false;
// O PNG desfocado da folha-qr é intermediário: fica numa pasta temporária.
const TEMP = mkdtempSync(join(tmpdir(), "replay-prints-conv-"));

try {
  for (const arquivo of readdirSync(BRUTOS).filter((f) => f.endsWith(".png"))) {
    const nome = basename(arquivo, ".png");
    const tela = TELAS[nome];
    if (!tela) {
      console.log(`pulei ${arquivo} (não é uma tela conhecida)`);
      continue;
    }
    let fonte = join(BRUTOS, arquivo);
    const { w, h } = dimensoes(fonte);
    if (w !== tela.largura * 2 || h !== tela.altura * 2) {
      throw new Error(`${arquivo}: ${w}×${h}, esperava ${tela.largura * 2}×${tela.altura * 2}`);
    }

    if (nome === "folha-qr") {
      const caixas = regioes["folha-qr"];
      if (!caixas?.qr || !caixas?.endereco) throw new Error("folha-qr sem as caixas do QR e do endereço em regioes.json");
      const desfocado = join(TEMP, "folha-qr.desfocado.png");
      // Os números abaixo valem para 2 px do PNG por px CSS e crescem junto
      // com a `escala` do recorte (2,25 no de 27/10/2026). A 2, o QR (o svg,
      // com a margem branca de 2 módulos dentro) tem uns 17 px por módulo: o
      // raio de 40 em 4 passadas espalha cada módulo por vários vizinhos, e o
      // código vira uma mancha. O endereço, com 44 px de altura, vira um
      // borrão com o raio de 20.
      const f = (caixas.escala ?? 2) / 2;
      const px = (n) => Math.round(n * f);
      const { filtro, saida } = filtroDesfoque(
        [
          { caixa: caixas.qr, margem: px(24), raio: px(40), borda: px(24) },
          { caixa: caixas.endereco, margem: px(16), raio: px(20), borda: px(14) },
        ],
        w,
        h,
      );
      ffmpeg(["-i", fonte, "-filter_complex", filtro, "-map", saida, "-frames:v", "1", desfocado]);
      fonte = desfocado;
    }

    const avif = join(SAIDA, `${nome}.avif`);
    const png = join(SAIDA, `${nome}.png`);
    ffmpeg([
      "-i", fonte,
      "-vf", "scale=out_color_matrix=bt709:out_range=pc,format=yuv420p",
      "-c:v", "libaom-av1", "-still-picture", "1", "-crf", String(tela.crf), "-b:v", "0", "-cpu-used", "3",
      "-colorspace", "bt709", "-color_range", "pc",
      avif,
    ]);
    const reduzir = `scale=${tela.largura}:${tela.altura}:flags=lanczos`;
    ffmpeg([
      "-i", fonte,
      ...(tela.pngRgb
        ? ["-vf", `${reduzir},format=rgb24`, "-compression_level", "9"]
        : ["-filter_complex", `${reduzir},split[a][b];[a]palettegen=max_colors=256:stats_mode=full[p];[b][p]paletteuse=dither=none`]),
      "-frames:v", "1",
      png,
    ]);

    for (const [caminho, limite] of [
      [avif, tela.limiteAvif],
      [png, tela.limitePng],
    ]) {
      const bytes = statSync(caminho).size;
      const ok = bytes <= limite;
      if (!ok) falhou = true;
      console.log(`${String(bytes).padStart(7)} bytes (limite ${limite}) ${ok ? "ok" : "ESTOUROU"}  ${caminho}`);
    }
  }
} finally {
  rmSync(TEMP, { recursive: true, force: true });
}

process.exit(falhou ? 1 : 0);
