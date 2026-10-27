// @vitest-environment node
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { siteConfig } from "@/config/site";
import { readAvif } from "@/test/avif";
import { catalogoUi } from "./catalogo";
import { landingContent } from "./landing";
import { PRINTS_PRONTOS, replayContent, type TelaPrintNome } from "./replay";

/*
 * O texto da página do replay é o de docs/landing-copy.md §10, aprovado pelo
 * Thiago em 27/10/2026. Este teste lê o documento, para o código e o documento
 * não divergirem: cada linha `- **`replay.…` (…):** texto` (e os itens de
 * lista pelo índice, os passos de "Um dia na arena" e a tabela dos
 * alternativos de 10.11) tem de ser igual ao valor no mesmo caminho de
 * `replayContent`, sem o prefixo `replay.`; e todo texto de `replayContent`
 * tem de estar no documento. O que §10 cita "por referência" é conferido em
 * `landingContent`, junto com as chaves recriadas lá (nota para o Dev de §10).
 */

const RAIZ = path.resolve(import.meta.dirname, "../..");
const DOCUMENTO = readFileSync(path.join(RAIZ, "docs/landing-copy.md"), "utf8").replace(/\r\n/g, "\n");

/** O trecho de uma seção `## <título>` do documento, até a próxima `## `. */
function secao(titulo: string): string {
  const inicio = DOCUMENTO.indexOf(`\n## ${titulo}`);
  if (inicio < 0) throw new Error(`Seção "## ${titulo}" fora de docs/landing-copy.md`);
  const fim = DOCUMENTO.indexOf("\n## ", inicio + 1);
  return DOCUMENTO.slice(inicio + 1, fim < 0 ? undefined : fim);
}

const SECAO_10 = secao("10. Página do replay");

interface Entrada {
  /** Caminho em `replayContent`, sem o prefixo `replay.` (ex.: `vantagens.itens[0].titulo`). */
  caminho: string;
  valor: string;
  /** O que vem entre a chave e os dois-pontos (ex.: "(título, H1; 44 caracteres)"). */
  nota: string;
}

// `- **`replay.topo.titulo` (título, H1; 44 caracteres):** Texto` e, nas
// listas, `  - **`itens[0]`:** Texto` (sem texto, a linha abre uma lista).
const LINHA_COM_CHAVE = /^(\s*)- \*\*`([^`]+)`(.*?):\*\*(?: (.*))?$/;
// `**Passos (`replay.diaNaArena.passos`, nesta ordem; …):**`
const ABRE_LISTA = /^\*\*\w+ \(`replay\.([^`]+)`/;
// `1. `passos[0]`: `id: "reserva"`, `tela: "arena"` (celular)`
const ITEM_NUMERADO = /^\d+\. `(\w+)\[(\d+)\]`: (.*)$/;
// `| `busca` | celular | onde | `replay.telas.busca.alt` | Texto alternativo |`
const LINHA_DA_TABELA = /^\| .* \| `replay\.([^`]+)` \| (.+) \|$/;
// `(link discreto para `replayContent.appUrl`, https://camera-replay.vercel.app)`
const VALOR_NA_NOTA = /`replayContent\.([\w.]+)`, (\S+)\)/;

/** As chaves `replay.*` do documento, com o caminho em `replayContent` e o texto. */
function entradas(texto: string): Entrada[] {
  const lista: Entrada[] = [];
  let listaAberta: string | null = null; // ex.: "jeitoDeHoje.itens"
  let itemAberto: string | null = null; // ex.: "diaNaArena.passos[0]"

  for (const linha of texto.split("\n")) {
    if (linha.trim() === "") continue;

    const tabela = LINHA_DA_TABELA.exec(linha);
    if (tabela) {
      const [, caminho = "", valor = ""] = tabela;
      lista.push({ caminho, valor, nota: "" });
      continue;
    }

    const numerado = ITEM_NUMERADO.exec(linha);
    if (numerado) {
      const [, nome = "", indice = "", campos = ""] = numerado;
      if (!listaAberta?.endsWith(nome)) throw new Error(`Item "${nome}[${indice}]" fora de uma lista: ${linha}`);
      itemAberto = `${listaAberta}[${indice}]`;
      for (const [, campo = "", valor = ""] of campos.matchAll(/`(\w+): "([^"]*)"`/g)) {
        lista.push({ caminho: `${itemAberto}.${campo}`, valor, nota: "" });
      }
      continue;
    }

    const comChave = LINHA_COM_CHAVE.exec(linha);
    if (comChave) {
      const [, recuo = "", chave = "", nota = "", valor = ""] = comChave;
      if (recuo === "") {
        itemAberto = null;
        listaAberta = null;
        if (!chave.startsWith("replay.")) continue;
        const caminho = chave.slice("replay.".length);
        if (valor) lista.push({ caminho, valor, nota });
        else listaAberta = caminho;
        const [, caminhoNaNota, valorNaNota] = VALOR_NA_NOTA.exec(nota) ?? [];
        if (caminhoNaNota && valorNaNota) lista.push({ caminho: caminhoNaNota, valor: valorNaNota, nota: "" });
        continue;
      }
      if (!valor) throw new Error(`Linha de lista sem texto: ${linha}`);
      if (chave.includes("[")) {
        const nome = chave.slice(0, chave.indexOf("["));
        if (!listaAberta?.endsWith(nome)) throw new Error(`Item "${chave}" fora da lista dele: ${linha}`);
        lista.push({ caminho: `${listaAberta.slice(0, -nome.length)}${chave}`, valor, nota });
      } else {
        if (!itemAberto) throw new Error(`Campo "${chave}" fora de um item: ${linha}`);
        lista.push({ caminho: `${itemAberto}.${chave}`, valor, nota });
      }
      continue;
    }

    const [, abre] = ABRE_LISTA.exec(linha) ?? [];
    if (abre) {
      listaAberta = abre;
      itemAberto = null;
      continue;
    }

    // Qualquer outra linha sem recuo (nota, título, botão "por referência")
    // fecha a lista aberta.
    if (!/^\s/.test(linha)) {
      listaAberta = null;
      itemAberto = null;
    }
  }
  return lista;
}

/** O valor num caminho como `vantagens.itens[0].titulo`. */
function valorEm(raiz: unknown, caminho: string): unknown {
  let atual: unknown = raiz;
  for (const [, chave, indice] of caminho.matchAll(/([^.[\]]+)|\[(\d+)\]/g)) {
    if (atual === null || typeof atual !== "object") return undefined;
    atual = (atual as Record<string, unknown>)[chave ?? indice ?? ""];
  }
  return atual;
}

/** Os caminhos de todos os valores finais (textos) de um objeto. */
function folhas(valor: unknown, caminho = ""): string[] {
  if (Array.isArray(valor)) return valor.flatMap((v, i) => folhas(v, `${caminho}[${i}]`));
  if (valor !== null && typeof valor === "object") {
    return Object.entries(valor).flatMap(([chave, v]) => folhas(v, caminho ? `${caminho}.${chave}` : chave));
  }
  return [caminho];
}

const ENTRADAS = entradas(SECAO_10);
const POR_REFERENCIA = ENTRADAS.filter((e) => e.valor.includes("por referência"));
const DIRETAS = ENTRADAS.filter((e) => !e.valor.includes("por referência"));

/** As 8 telas do app (docs/landing-copy.md 10.11); o tipo obriga a lista completa. */
const TELAS: Record<TelaPrintNome, true> = {
  busca: true,
  arena: true,
  pagamento: true,
  "minhas-reservas-lance": true,
  "painel-agenda": true,
  "painel-horarios": true,
  "painel-camera-lances": true,
  "folha-qr": true,
};
const NOMES_DAS_TELAS = Object.keys(TELAS) as TelaPrintNome[];

describe("replayContent é o texto aprovado (docs/landing-copy.md §10)", () => {
  it("o documento tem cada chave uma vez só", () => {
    const caminhos = ENTRADAS.map((e) => e.caminho);
    expect(caminhos.filter((c, i) => caminhos.indexOf(c) !== i)).toEqual([]);
  });

  it.each(DIRETAS.map((e) => [e.caminho, e] as const))("%s", (caminho, entrada) => {
    expect(valorEm(replayContent, caminho)).toBe(entrada.valor);
  });

  it("todo texto de replayContent está no documento", () => {
    const doDocumento = new Set(ENTRADAS.map((e) => e.caminho));
    expect(folhas(replayContent).filter((caminho) => !doDocumento.has(caminho))).toEqual([]);
  });

  it('o tamanho que o documento anuncia ("N caracteres") confere', () => {
    const comTamanho = DIRETAS.filter((e) => /\d+ caracteres/.test(e.nota));
    expect(comTamanho.map((e) => e.caminho)).toEqual(["topo.titulo", "topo.subtitulo", "seo.title", "seo.description"]);
    for (const { caminho, valor, nota } of comTamanho) {
      const tamanho = Number(/(\d+) caracteres/.exec(nota)?.[1]);
      expect([...valor].length, caminho).toBe(tamanho);
    }
  });

  it('o que vem "por referência" é o mesmo valor de landingContent', () => {
    expect(POR_REFERENCIA.map((e) => e.caminho)).toEqual(["selos.ilustracao"]);
    for (const { caminho, valor } of POR_REFERENCIA) {
      const [, chave = "", texto] = /`([\w.]+)` \("([^"]+)"\)/.exec(valor) ?? [];
      expect(valorEm(landingContent, chave), chave).toBe(texto);
      expect(valorEm(replayContent, caminho), caminho).toBe(valorEm(landingContent, chave));
    }
  });
});

describe('o que §10 cita "por referência" está em landingContent', () => {
  it('cada `chave` ("texto"), por referência, é o texto de landingContent', () => {
    const citacoes = [...SECAO_10.matchAll(/`([\w.]+)` \("([^"]+)"\), por referência/g)];
    expect(citacoes.map(([, chave]) => chave)).toEqual([
      "produtos.replay.illustrationBadge",
      "produtos.replay.cta",
      "produtos.replay.cta",
    ]);
    for (const [, chave = "", texto] of citacoes) {
      expect(valorEm(landingContent, chave), chave).toBe(texto);
    }
  });

  it("o vídeo do topo tem o nome acessível do cartão do replay", () => {
    const [, nome] = /`produtos\.replay\.video`: nome acessível, "([^"]+)"/.exec(SECAO_10) ?? [];
    const { name, video } = landingContent.produtos.replay;
    expect(catalogoUi.assistir.replace("{nome}", name).replace("{duração}", video.durationLabel)).toBe(nome);
  });

  it("a imagem de compartilhamento usa o alternativo do site (seo.ogImageAlt)", () => {
    expect(SECAO_10).toContain("`seo.ogImageAlt`, por referência");
    expect(landingContent.seo.ogImageAlt).toMatch(/\S/);
  });
});

describe("chaves recriadas em landingContent (nota para o Dev de §10)", () => {
  it("produtos.replay.cta é o botão aprovado em §3", () => {
    const [, texto] = /^\*\*`produtos\.replay\.cta` [^\n]*?:\*\* (.+)$/m.exec(secao("3. Produtos")) ?? [];
    expect(landingContent.produtos.replay.cta).toBe(texto);
  });

  it("produtos.replay.siteLinkLabel é o rótulo aprovado em §3 e em 10.12", () => {
    const [, em3] = /^\*\*`produtos\.replay\.siteLinkLabel` [^\n]*?:\*\* (.+)$/m.exec(secao("3. Produtos")) ?? [];
    const [, em1012] = /^- \*\*`produtos\.replay\.siteLinkLabel` [^\n]*?:\*\* (.+)$/m.exec(SECAO_10) ?? [];
    expect(landingContent.produtos.replay.siteLinkLabel).toBe(em3);
    expect(landingContent.produtos.replay.siteLinkLabel).toBe(em1012);
  });

  it("whatsappMessages.replay é a mensagem pronta, com as quebras de linha", () => {
    const mensagens = secao("Mensagens prontas do WhatsApp");
    const doReplay = mensagens.slice(mensagens.indexOf("**`whatsappMessages.replay`**"));
    const linhas = doReplay.split("\n");
    const primeira = linhas.findIndex((l) => l.startsWith("> "));
    const fim = linhas.findIndex((l, i) => i > primeira && !l.startsWith("> "));
    const citacao = linhas.slice(primeira, fim).map((l) => l.slice(2));
    expect(citacao).toHaveLength(3);
    expect(landingContent.whatsappMessages.replay).toBe(citacao.join("\n"));

    // A nota diz a string do código e o link para testar.
    const [, noCodigo = ""] = /no código, a mensagem é uma string só[^\n]*?`("[^`]+")`/.exec(doReplay) ?? [];
    expect(noCodigo, "a string do código, na nota").not.toBe("");
    expect(landingContent.whatsappMessages.replay).toBe(JSON.parse(noCodigo));
    const [, link] = /Link para testar: `([^`]+)`/.exec(doReplay) ?? [];
    expect(siteConfig.whatsapp.linkWithMessage(landingContent.whatsappMessages.replay)).toBe(link);
  });
});

describe("o que a página não pode afirmar (Review Focus 5 do plano)", () => {
  // "Compartilhar" pode: a página só vai ao ar com o app no ar (decisão de
  // 27/10/2026; docs/landing-copy.md 10.13).
  it.each(["R$", "%", "4G", "sem internet"])("o conteúdo não contém %s", (termo) => {
    expect(JSON.stringify(replayContent).toLowerCase()).not.toContain(termo.toLowerCase());
  });
});

describe("Um dia na arena", () => {
  it("tem os 6 passos na ordem da spec §5.4", () => {
    expect(replayContent.diaNaArena.passos.map((p) => p.id)).toEqual([
      "reserva",
      "agenda",
      "jogo",
      "botao",
      "lance",
      "painel",
    ]);
  });

  it("cada passo mostra um print real ou o render do botão (spec §5.4)", () => {
    for (const passo of replayContent.diaNaArena.passos) {
      expect(passo.tela === "botao" || NOMES_DAS_TELAS.includes(passo.tela as TelaPrintNome), passo.id).toBe(true);
    }
  });
});

describe("telas do app", () => {
  it("cada uma das 8 telas tem o alternativo, e só elas", () => {
    expect(Object.keys(replayContent.telas).sort()).toEqual([...NOMES_DAS_TELAS].sort());
  });
});

describe("portão dos prints (docs/landing-copy.md 10.13, item 5)", () => {
  const PASTA = path.join(RAIZ, "public/replay/telas");

  it("PRINTS_PRONTOS só tem telas do app, sem repetir", () => {
    expect(PRINTS_PRONTOS.filter((nome) => !NOMES_DAS_TELAS.includes(nome))).toEqual([]);
    expect(new Set(PRINTS_PRONTOS).size).toBe(PRINTS_PRONTOS.length);
  });

  it("cada print pronto tem o AVIF e o PNG em public/replay/telas", () => {
    for (const nome of PRINTS_PRONTOS) {
      const avif = path.join(PASTA, `${nome}.avif`);
      const png = path.join(PASTA, `${nome}.png`);
      expect(existsSync(avif), `${nome}.avif`).toBe(true);
      expect(existsSync(png), `${nome}.png`).toBe(true);
      expect(readAvif(avif).signature, `${nome}.avif`).toBe("ftypavif");
      expect(readFileSync(png).subarray(0, 8).toString("hex"), `${nome}.png`).toBe("89504e470d0a1a0a");
    }
  });

  // Ligar a chave no siteConfig é o "ir ao ar" (spec §8): sem os 8 prints, a
  // página mostraria quadros de "print pendente". A prévia (PAGINA_REPLAY=1)
  // pode mostrá-los.
  it("com siteConfig.paginaReplay ligada, os 8 prints estão prontos", () => {
    const pendentes = NOMES_DAS_TELAS.filter((nome) => !PRINTS_PRONTOS.includes(nome));
    expect(siteConfig.paginaReplay ? pendentes : [], "prints pendentes com a página no ar").toEqual([]);
  });
});
