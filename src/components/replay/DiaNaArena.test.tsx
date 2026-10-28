import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, Profiler } from "react";
import { renderToString } from "react-dom/server";
import { hydrateRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import axe from "axe-core";
import type { MotionValue, UseScrollOptions } from "motion/react";
import { replayContent } from "@/content/replay";
import { REDUCED_MOTION_QUERY } from "@/lib/motion";
import { DiaNaArena } from "./DiaNaArena";
import { CONSULTA_EM_PILHA, CONSULTA_LADO_A_LADO, passoAtivo, proximoPassoAtivo } from "./DiaNaArenaPalco";

/*
 * "Um dia na arena" guiado pela rolagem (plano 2026-10-26, Tarefa B7; spec
 * §5.4 e Q8/Q14). O texto é o de `replayContent.diaNaArena`
 * (docs/landing-copy.md §10.4, aprovado em 27/10/2026). O layout de cada
 * modo é o do CSS, pelas mesmas consultas do componente (conferido no
 * arquivo, no fim deste teste); aqui, o que o componente faz com elas: o
 * modo que ele usa (`data-modo`), o passo ativo (`data-estado`), o lado de
 * quem age (`data-lado`) e o loop do botão.
 */

// O jsdom não tem layout (tudo mede 0): o progresso da rolagem vem na mão,
// por um motion value que o teste muda, e as opções de cada chamada do
// useScroll ficam guardadas. O resto do motion é o de verdade.
const rolagem = vi.hoisted(() => ({
  progresso: undefined as MotionValue<number> | undefined,
  opcoes: [] as UseScrollOptions[],
}));
vi.mock("motion/react", async (importOriginal) => {
  const real = await importOriginal<typeof import("motion/react")>();
  const progresso = real.motionValue(0);
  rolagem.progresso = progresso;
  return {
    ...real,
    useScroll: (opcoes: UseScrollOptions = {}) => {
      rolagem.opcoes.push(opcoes);
      return {
        scrollX: real.motionValue(0),
        scrollY: real.motionValue(0),
        scrollXProgress: real.motionValue(0),
        scrollYProgress: progresso,
      };
    },
  };
});

const { titulo, intro, passos, lados } = replayContent.diaNaArena;

/**
 * Quem age em cada passo, na ordem (Q14: alternando jogador e dono; notas de
 * §10.4). O passo 3, "O jogo acontece", não acende nenhum lado (decisão do
 * Thiago de 27/10/2026): sem `data-lado`.
 */
const LADOS = ["jogador", "dono", null, "jogador", "jogador", "dono"];

function rolarPara(progresso: number) {
  act(() => {
    rolagem.progresso!.set(progresso);
  });
}

function stubMatchMedia({ reduzido = false, lado = false, pilha = false }) {
  const respostas: Record<string, boolean> = {
    [REDUCED_MOTION_QUERY]: reduzido,
    [CONSULTA_LADO_A_LADO]: lado,
    [CONSULTA_EM_PILHA]: pilha,
  };
  stubMatchMediaCom((query) => respostas[query] ?? false);
}

function stubMatchMediaCom(casa: (query: string) => boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: casa(query),
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  );
}

/** O modo que o componente usa (`lado` ou `pilha`), ou `null` (parado). */
function modo(container: ParentNode) {
  return container.querySelector(".replay-dia")?.getAttribute("data-modo") ?? null;
}

function telas(container: HTMLElement) {
  return [...container.querySelectorAll<HTMLElement>(".replay-dia__tela")];
}

/** A tela do passo `i` (0 a 5). */
function tela(container: HTMLElement, i: number) {
  const elemento = telas(container)[i];
  if (!elemento) throw new Error(`sem a tela do passo ${i + 1}`);
  return elemento;
}

function itens() {
  return within(screen.getByRole("list")).getAllByRole("listitem");
}

// O jsdom não toca vídeo: o play() e o pause() do loop do botão são espiões.
let play: MockInstance<HTMLMediaElement["play"]>;
beforeEach(() => {
  play = vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(() => Promise.resolve());
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  rolagem.progresso!.set(0);
  rolagem.opcoes.length = 0;
});

describe("passoAtivo", () => {
  it.each([
    [0, 0],
    [0.5, 3],
    [0.999, 5],
    [1, 5],
    [-0.1, 0],
    [1.2, 5],
    [1 / 6, 1],
    [Number.NaN, 0],
  ])("passoAtivo(%s, 6) = %s", (progresso, esperado) => {
    expect(passoAtivo(progresso, 6)).toBe(esperado);
  });
});

describe("proximoPassoAtivo", () => {
  it("sem folga, é o passoAtivo, nos dois sentidos", () => {
    for (const progresso of [0, 0.2, 0.5, 0.45, 0.4, 1, -0.1]) {
      expect(proximoPassoAtivo(3, progresso, 6)).toBe(passoAtivo(progresso, 6));
    }
  });

  // Com 6 passos, o passo k ocupa o progresso de k/6 a (k + 1)/6.
  it.each([
    ["descendo, troca quando o passo seguinte cruza a linha", 2, 3 / 6, 3],
    ["descendo, ainda no passo", 2, 2.9 / 6, 2],
    ["subindo, na primeira metade da folga, fica", 3, 2.9 / 6, 3],
    ["subindo, até o fim da folga, fica", 3, 2.51 / 6, 3],
    ["subindo, passada a folga de meio passo, troca", 3, 2.49 / 6, 2],
    ["um salto grande para cima vai direto ao passo", 5, 0.05, 0],
    ["um salto grande para baixo vai direto ao passo", 0, 0.99, 5],
    ["acima da seção, o 1º", 4, -0.2, 0],
  ] as const)("com a folga de meio passo: %s", (_caso, atual, progresso, esperado) => {
    expect(proximoPassoAtivo(atual, progresso, 6, 0.5)).toBe(esperado);
  });
});

describe("Um dia na arena", () => {
  it("sem JavaScript: o título, a introdução e os 6 passos inteiros no HTML do servidor, sem o modo do componente nem <video>", () => {
    const html = renderToString(<DiaNaArena />);
    const raiz = document.createElement("div");
    raiz.innerHTML = html;
    const texto = raiz.textContent ?? "";

    const faltando = [titulo, intro, ...passos.flatMap((passo) => [passo.titulo, passo.texto])].filter(
      (trecho) => !texto.includes(trecho),
    );
    expect(faltando).toEqual([]);
    expect(raiz.querySelectorAll("ol > li")).toHaveLength(6);
    expect(raiz.querySelector("[data-modo]")).toBeNull();
    expect(raiz.querySelector("[data-estado]")).toBeNull();
    expect(html).not.toContain("<video");
  });

  it("uma <section> com o h2 como nome; cada passo com o título em h3 e o texto, na ordem da spec §5.4", () => {
    render(<DiaNaArena />);

    const h2 = screen.getByRole("heading", { level: 2, name: titulo });
    expect(screen.getByRole("region", { name: titulo }).contains(h2)).toBe(true);
    expect(screen.getByText(intro)).toBeTruthy();
    expect(itens().map((item) => within(item).getByRole("heading", { level: 3 }).textContent)).toEqual(
      passos.map((passo) => passo.titulo),
    );
    itens().forEach((item, i) => {
      expect(within(item).getByText(passos[i]!.texto)).toBeTruthy();
    });
  });

  it("alterna jogador e dono (Q14): o lado de cada passo marcado no passo e na tela; o passo 3 sem lado", () => {
    const { container } = render(<DiaNaArena />);

    expect(itens().map((item) => item.getAttribute("data-lado"))).toEqual(LADOS);
    expect(telas(container).map((tela) => tela.getAttribute("data-lado"))).toEqual(LADOS);
  });

  it("cada passo com a sua tela: o print na moldura do lado (celular do jogador, computador do painel) e o render do botão", () => {
    const { container } = render(<DiaNaArena />);
    const print = (i: number) => tela(container, i).querySelector("figure");

    expect(telas(container)).toHaveLength(6);
    expect([0, 1, 2, 4, 5].map((i) => [print(i)?.getAttribute("data-tela"), print(i)?.className])).toEqual([
      ["arena", expect.stringContaining("tela-print--celular")],
      ["painel-agenda", expect.stringContaining("tela-print--computador")],
      ["folha-qr", expect.stringContaining("tela-print--computador")],
      ["minhas-reservas-lance", expect.stringContaining("tela-print--celular")],
      ["painel-camera-lances", expect.stringContaining("tela-print--computador")],
    ]);
    // O render é decorativo (o texto do passo diz o que ele mostra), com o
    // selo "Ilustração do conceito" à vista (§10.4, nota para o Dev).
    const botao = tela(container, 3);
    expect(botao.querySelector("figure")).toBeNull();
    expect(botao.querySelector("img")?.getAttribute("alt")).toBe("");
    expect(within(botao).getByText(replayContent.selos.ilustracao)).toBeTruthy();
  });

  it("com movimento reduzido: os 6 passos e as 6 telas à vista de uma vez, sem o modo preso, e a rolagem não muda nada", () => {
    stubMatchMedia({ reduzido: true, lado: true, pilha: true });
    const { container } = render(<DiaNaArena />);

    expect(modo(container)).toBeNull();
    expect(itens()).toHaveLength(6);
    const seis = telas(container);
    expect(seis).toHaveLength(6);
    for (const elemento of [...seis, ...itens()]) {
      expect(elemento.hasAttribute("hidden")).toBe(false);
      expect(elemento.hasAttribute("aria-hidden")).toBe(false);
      expect(elemento.hasAttribute("inert")).toBe(false);
      expect(elemento.hasAttribute("data-estado")).toBe(false);
    }

    rolarPara(0.6);
    expect(container.querySelector("[data-estado]")).toBeNull();
    expect(container.querySelector("video")).toBeNull();
  });

  it("sem espaço para prender (nem lado a lado nem em pé com altura), fica parado, mesmo com movimento", () => {
    stubMatchMedia({ lado: false, pilha: false });
    const { container } = render(<DiaNaArena />);

    expect(modo(container)).toBeNull();
  });

  it("no computador: o modo preso lado a lado, com o passo 1 ativo e a tela dele à vista", () => {
    stubMatchMedia({ lado: true });
    const { container } = render(<DiaNaArena />);

    expect(modo(container)).toBe("lado");
    expect(telas(container).map((tela) => tela.getAttribute("data-estado"))).toEqual([
      "ativo",
      "depois",
      "depois",
      "depois",
      "depois",
      "depois",
    ]);
  });

  it("no celular em pé: o modo preso em pilha (a tela em cima, o texto embaixo)", () => {
    stubMatchMedia({ pilha: true });
    const { container } = render(<DiaNaArena />);

    expect(modo(container)).toBe("pilha");
  });

  // O modo de cada janela pelas consultas de verdade (CONSULTA_*), avaliadas
  // numa janela de mentira (o jsdom não tem matchMedia). As consultas são as
  // mesmas do CSS: o modo do componente é sempre o do layout. Em pilha, só
  // com toque: numa janela estreita com mouse e teclado, o Page Down e o
  // Espaço (~0,875 da janela) pulavam passos, com o texto deles sob o palco
  // (revisão da B7, medido a 768 × 1024 e a 960 × 1080).
  describe("o modo de cada janela", () => {
    interface Janela {
      largura: number;
      altura: number;
      ponteiro: "coarse" | "fine";
      /** `null`: um navegador sem o recurso `scripting` (a consulta não casa). */
      scripting?: "enabled" | "none" | null;
      movimento?: "no-preference" | "reduce";
    }
    /** Uma consulta `(recurso: valor) and ...` na janela. */
    const casa =
      ({ scripting = "enabled", movimento = "no-preference", ...janela }: Janela) =>
      (consulta: string) =>
        consulta.split(" and ").every((parte) => {
          const [, recurso, valor = ""] = /^\(([\w-]+):\s*([\w.-]+)\)$/.exec(parte.trim()) ?? [];
          switch (recurso) {
            case "min-width":
              return janela.largura >= parseFloat(valor);
            case "max-width":
              return janela.largura <= parseFloat(valor);
            case "min-height":
              return janela.altura >= parseFloat(valor);
            case "max-height":
              return janela.altura <= parseFloat(valor);
            case "pointer":
              return janela.ponteiro === valor;
            case "scripting":
              return scripting === valor;
            case "prefers-reduced-motion":
              return movimento === valor;
            default:
              throw new Error(`consulta sem suporte neste teste: ${parte}`);
          }
        });

    it.each([
      ["celular em pé (390 × 844, toque)", "pilha", { largura: 390, altura: 844, ponteiro: "coarse" }],
      ["celular baixo (360 × 640, toque)", "pilha", { largura: 360, altura: 640, ponteiro: "coarse" }],
      ["tablet em pé (768 × 1024, toque)", "pilha", { largura: 768, altura: 1024, ponteiro: "coarse" }],
      ["janela estreita com mouse (768 × 1024)", "parado", { largura: 768, altura: 1024, ponteiro: "fine" }],
      ["janela na metade da tela (960 × 1080, mouse)", "parado", { largura: 960, altura: 1080, ponteiro: "fine" }],
      ["1440 × 900 com zoom de 150% (960 × 600, mouse)", "parado", { largura: 960, altura: 600, ponteiro: "fine" }],
      ["celular deitado (844 × 390, toque)", "parado", { largura: 844, altura: 390, ponteiro: "coarse" }],
      ["computador (1440 × 900, mouse)", "lado", { largura: 1440, altura: 900, ponteiro: "fine" }],
      ["tablet deitado (1024 × 768, toque)", "lado", { largura: 1024, altura: 768, ponteiro: "coarse" }],
      [
        "computador com movimento reduzido",
        "parado",
        { largura: 1440, altura: 900, ponteiro: "fine", movimento: "reduce" },
      ],
      [
        "celular em pé com movimento reduzido",
        "parado",
        { largura: 390, altura: 844, ponteiro: "coarse", movimento: "reduce" },
      ],
      ["computador sem o recurso scripting", "parado", { largura: 1440, altura: 900, ponteiro: "fine", scripting: null }],
      [
        "celular em pé sem o recurso scripting",
        "parado",
        { largura: 390, altura: 844, ponteiro: "coarse", scripting: null },
      ],
    ] as const)("%s: %s", (_janela, esperado, janela) => {
      stubMatchMediaCom(casa(janela));
      const { container } = render(<DiaNaArena />);

      expect(modo(container)).toBe(esperado === "parado" ? null : esperado);
    });
  });

  // O layout preso nasce na 1ª pintura, pelo CSS (decisão do Thiago de
  // 27/10/2026): recarregar no meio da seção ou chegar por uma âncora acha o
  // mesmo layout de antes, e o navegador repõe a rolagem sozinho. O
  // componente não espera a seção sair da janela nem guarda a posição.
  describe("o modo preso não espera a rolagem nem guarda a posição", () => {
    it("com a seção à vista ao montar (recarregou no meio dela), já usa o modo preso", () => {
      stubMatchMedia({ pilha: true });
      const real = HTMLElement.prototype.getBoundingClientRect;
      vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
        const topo = 100;
        return this.classList.contains("replay-dia")
          ? ({ x: 0, y: topo, top: topo, left: 0, right: 0, bottom: topo, width: 0, height: 0 } as DOMRect)
          : real.call(this);
      });
      const { container } = render(<DiaNaArena />);

      expect(modo(container)).toBe("pilha");
    });

    it("com uma âncora para depois dela na URL (/replay#vantagens), já usa o modo preso", () => {
      stubMatchMedia({ lado: true });
      const raiz = document.body.appendChild(document.createElement("div"));
      const alvo = document.body.appendChild(document.createElement("section"));
      alvo.id = "vantagens";
      window.history.replaceState(null, "", "#vantagens");

      try {
        const { container } = render(<DiaNaArena />, { container: raiz });
        expect(modo(container)).toBe("lado");
      } finally {
        window.history.replaceState(null, "", window.location.pathname);
        alvo.remove();
      }
    });

    it("não grava nem lê a rolagem (nada de sessionStorage) e não rola a página (nada de window.scrollTo)", () => {
      vi.spyOn(performance, "getEntriesByType").mockReturnValue([
        { type: "reload", name: window.location.href } as unknown as PerformanceNavigationTiming,
      ]);
      const armazenamento = [
        vi.spyOn(Storage.prototype, "getItem"),
        vi.spyOn(Storage.prototype, "setItem"),
        vi.spyOn(Storage.prototype, "removeItem"),
      ];
      const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
      stubMatchMedia({ pilha: true });
      const { unmount } = render(<DiaNaArena />);

      act(() => {
        window.dispatchEvent(new Event("load"));
        window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: false }));
      });
      rolarPara(0.5);
      unmount();

      for (const espiao of armazenamento) expect(espiao).not.toHaveBeenCalled();
      expect(scrollTo).not.toHaveBeenCalled();
    });
  });

  it("cada tela é um grupo com o nome do título do passo dela (na versão parada, o leitor de tela ouve as telas depois dos textos)", () => {
    render(<DiaNaArena />);

    expect(screen.getAllByRole("group")).toHaveLength(6);
    passos.forEach((passo) => {
      expect(screen.getByRole("group", { name: passo.titulo })).toBeTruthy();
    });
  });

  it.each([
    ["lado a lado", { lado: true }, ["start 50%", "end 50%"]],
    ["em pilha (antes de medir o palco)", { pilha: true }, ["start 80%", "end 80%"]],
  ] as const)(
    "%s: o progresso é o da lista dos passos, com a linha de leitura do modo",
    (_modo, consultas, offset) => {
      stubMatchMedia(consultas);
      render(<DiaNaArena />);

      const ultima = rolagem.opcoes.at(-1);
      expect(ultima?.target?.current).toBe(screen.getByRole("list"));
      expect(ultima?.offset).toEqual(offset);
    },
  );

  it("em pilha, a linha de leitura vai para o meio da faixa embaixo do palco preso, medida, e acompanha o resize", () => {
    stubMatchMedia({ pilha: true });
    const real = window.getComputedStyle;
    vi.spyOn(window, "getComputedStyle").mockImplementation((elemento, pseudo) =>
      (elemento as HTMLElement).classList.contains("replay-dia__palco")
        ? ({ top: "59px" } as CSSStyleDeclaration)
        : real(elemento, pseudo),
    );
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
      return this.classList.contains("replay-dia__palco") ? 333 : 0;
    });
    vi.spyOn(window, "innerHeight", "get").mockReturnValue(664);
    render(<DiaNaArena />);

    // O pé do palco a 59 + 333 = 392 px; a faixa vai até 664: o meio, 528.
    expect(rolagem.opcoes.at(-1)?.offset).toEqual(["start 528px", "end 528px"]);

    vi.spyOn(window, "innerHeight", "get").mockReturnValue(744);
    act(() => {
      window.dispatchEvent(new Event("resize"));
    });
    expect(rolagem.opcoes.at(-1)?.offset).toEqual(["start 568px", "end 568px"]);
  });

  it("o estado só muda na troca de passo: rolar dentro do passo não renderiza de novo", () => {
    stubMatchMedia({ lado: true });
    let commits = 0;
    render(
      <Profiler id="dia" onRender={() => commits++}>
        <DiaNaArena />
      </Profiler>,
    );
    const depoisDeMontar = commits;

    for (const progresso of [0.01, 0.05, 0.1, 0.15]) rolarPara(progresso);
    expect(commits).toBe(depoisDeMontar);

    rolarPara(0.2);
    expect(commits).toBe(depoisDeMontar + 1);
  });

  it("a rolagem troca o passo ativo (tela, texto e o lado à vista), um passo por trecho, nos dois sentidos", () => {
    stubMatchMedia({ lado: true });
    const { container } = render(<DiaNaArena />);
    const estados = () => telas(container).map((tela) => tela.getAttribute("data-estado"));
    const vitrine = container.querySelector(".replay-dia__vitrine")!;
    const indicador = container.querySelector(".replay-dia__indicador")!;

    rolarPara(0.5);
    expect(estados()).toEqual(["antes", "antes", "antes", "ativo", "depois", "depois"]);
    expect(itens().map((item) => item.getAttribute("data-estado"))).toEqual(estados());
    expect(vitrine.getAttribute("data-lado")).toBe("jogador");
    expect(indicador.getAttribute("data-lado")).toBe("jogador");

    rolarPara(0.2);
    expect(estados()).toEqual(["antes", "ativo", "depois", "depois", "depois", "depois"]);
    expect(vitrine.getAttribute("data-lado")).toBe("dono");
    expect(indicador.getAttribute("data-lado")).toBe("dono");

    rolarPara(1);
    expect(estados()).toEqual(["antes", "antes", "antes", "antes", "antes", "ativo"]);
  });

  it('no passo 3 ("O jogo acontece"), nenhum lado acende: nem a luz do palco nem o indicador', () => {
    stubMatchMedia({ lado: true });
    const { container } = render(<DiaNaArena />);
    const vitrine = container.querySelector(".replay-dia__vitrine")!;
    const indicador = container.querySelector(".replay-dia__indicador")!;

    rolarPara(1.5 / 6);
    expect(vitrine.getAttribute("data-lado")).toBe("dono");

    rolarPara(2.5 / 6);
    expect(tela(container, 2).getAttribute("data-estado")).toBe("ativo");
    expect(vitrine.hasAttribute("data-lado")).toBe(false);
    expect(indicador.hasAttribute("data-lado")).toBe(false);
    // A marca do passo 3 fica entre os dois trilhos, sem lado.
    expect([...indicador.querySelectorAll(".replay-dia__marca")].map((m) => m.getAttribute("data-lado"))).toEqual(
      LADOS,
    );
  });

  it("em pilha, quem sobe só volta ao passo anterior com ele na faixa de leitura (quase meio passo de folga); descendo, troca na linha", () => {
    stubMatchMedia({ pilha: true });
    const { container } = render(<DiaNaArena />);
    const ativo = () => telas(container).findIndex((tela) => tela.getAttribute("data-estado") === "ativo");

    rolarPara(3.2 / 6);
    expect(ativo()).toBe(3);
    // Subindo: o topo do passo 4 desceu da linha, mas o passo 3 ainda não
    // enche a faixa embaixo do palco.
    rolarPara(2.6 / 6);
    expect(ativo()).toBe(3);
    rolarPara(2.4 / 6);
    expect(ativo()).toBe(2);
    // Descendo de novo, a troca é na linha, sem folga.
    rolarPara(2.9 / 6);
    expect(ativo()).toBe(2);
    rolarPara(3.05 / 6);
    expect(ativo()).toBe(3);
  });

  // Com a folga de meio passo exato, no meio da vez do passo k (o texto dele
  // inteiro à vista, o título acabando de sair do esmaecimento), quem subia
  // ainda via a tela do passo seguinte; a rolagem e a linha de leitura, em
  // px, ficam a ~1 px do meio (revisão da B8).
  it.each([0, 1, 2, 3, 4])("em pilha, subindo, no meio da vez do passo de índice %i (com ~1 px de sobra) ele já é o ativo", (k) => {
    stubMatchMedia({ pilha: true });
    const { container } = render(<DiaNaArena />);
    const ativo = () => telas(container).findIndex((tela) => tela.getAttribute("data-estado") === "ativo");

    rolarPara((k + 1.5) / 6);
    expect(ativo()).toBe(k + 1);
    rolarPara((k + 0.5 + 0.01) / 6);
    expect(ativo()).toBe(k);
  });

  it("o indicador dos 6 passos é decorativo (fora da árvore de acessibilidade), com um número por passo", () => {
    stubMatchMedia({ lado: true });
    const { container } = render(<DiaNaArena />);

    const indicador = container.querySelector(".replay-dia__indicador")!;
    expect(indicador.getAttribute("aria-hidden")).toBe("true");
    expect(indicador.querySelectorAll(".replay-dia__marca")).toHaveLength(6);
    expect([...indicador.querySelectorAll(".replay-dia__marca-numero")].map((n) => n.textContent)).toEqual([
      "1",
      "2",
      "3",
      "4",
      "5",
      "6",
    ]);
  });

  it('os dois trilhos do indicador com os rótulos aprovados ("Jogador" e "Você", §10.4), no HTML do servidor', () => {
    const raiz = document.createElement("div");
    raiz.innerHTML = renderToString(<DiaNaArena />);

    const rotulos = [...raiz.querySelectorAll(".replay-dia__indicador .replay-dia__rotulo")];
    expect(rotulos.map((rotulo) => [rotulo.getAttribute("data-lado"), rotulo.textContent])).toEqual([
      ["jogador", lados.jogador],
      ["dono", lados.dono],
    ]);
    expect(lados).toEqual({ jogador: "Jogador", dono: "Você" });
  });

  it("o loop do botão: só com o passo 4 ativo, toca uma vez sem som, fora da árvore de acessibilidade, e sai quando o passo muda", () => {
    stubMatchMedia({ lado: true });
    const { container } = render(<DiaNaArena />);
    const botao = tela(container, 3);

    expect(container.querySelector("video")).toBeNull();

    rolarPara(0.55);
    const video = botao.querySelector("video");
    expect(video).not.toBeNull();
    expect(video!.muted).toBe(true);
    expect(video!.hasAttribute("loop")).toBe(false);
    expect(video!.hasAttribute("controls")).toBe(false);
    expect(video!.getAttribute("aria-hidden")).toBe("true");
    expect(play).toHaveBeenCalledTimes(1);

    rolarPara(0.75);
    expect(container.querySelector("video")).toBeNull();
  });

  it("o loop não começa por cima de outro vídeo tocando (o do topo, que a pessoa pôs)", () => {
    stubMatchMedia({ lado: true });
    const outro = document.createElement("video");
    Object.defineProperty(outro, "paused", { value: false });
    document.body.append(outro);

    try {
      render(<DiaNaArena />);
      rolarPara(0.55);
      expect(play).not.toHaveBeenCalled();
    } finally {
      outro.remove();
    }
  });

  it("hidrata o HTML do servidor sem divergência e só então marca o modo e o passo ativo", async () => {
    stubMatchMedia({ lado: true });
    const raiz = document.createElement("div");
    raiz.innerHTML = renderToString(<DiaNaArena />);
    document.body.append(raiz);
    expect(modo(raiz)).toBeNull();
    const erros: unknown[] = [];
    vi.spyOn(console, "error").mockImplementation((...args) => erros.push(args));

    let root: ReturnType<typeof hydrateRoot> | undefined;
    await act(async () => {
      root = hydrateRoot(raiz, <DiaNaArena />, { onRecoverableError: (erro) => erros.push(erro) });
    });

    expect(erros).toEqual([]);
    expect(modo(raiz)).toBe("lado");
    expect(raiz.querySelector('.replay-dia__tela[data-estado="ativo"]')).not.toBeNull();
    act(() => root?.unmount());
    raiz.remove();
  });

  it.each([
    ["parado", {}],
    ["preso", { lado: true }],
  ] as const)("axe sem violações (%s)", async (_modo, consultas) => {
    stubMatchMedia(consultas);
    const { container } = render(<DiaNaArena />);

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});

// O CSS de "Um dia na arena", conferido no arquivo (o jsdom não tem layout).
const CSS = readFileSync(resolve(process.cwd(), "src/app/globals.css"), "utf8").replace(/\r\n/g, "\n");
const INICIO = CSS.indexOf("/* ---------- Um dia na arena ---------- */");
const SECAO = CSS.slice(INICIO, CSS.indexOf("/* ---------- O que muda para você ---------- */")).replace(
  /\/\*[\s\S]*?\*\//g,
  "",
);

/** Os blocos `@media` do nível de cima da seção: a condição (espaços normalizados) e o corpo. */
function blocosDeMidia(css: string) {
  const blocos: { condicao: string; corpo: string; inicio: number; fim: number }[] = [];
  let i = css.indexOf("@media ");
  while (i >= 0) {
    const abre = css.indexOf("{", i);
    let profundidade = 1;
    let j = abre + 1;
    for (; j < css.length && profundidade > 0; j++) {
      if (css[j] === "{") profundidade++;
      else if (css[j] === "}") profundidade--;
    }
    blocos.push({
      condicao: css
        .slice(i + "@media ".length, abre)
        .trim()
        .replace(/\s+/g, " "),
      corpo: css.slice(abre + 1, j - 1),
      inicio: i,
      fim: j,
    });
    i = css.indexOf("@media ", j);
  }
  return blocos;
}

/** O corpo da 1ª regra `seletor {` em `css` (até a próxima `}`), ou `null`. */
function corpo(css: string, seletor: string) {
  const i = css.indexOf(`${seletor} {`);
  return i < 0 ? null : css.slice(i, css.indexOf("}", i));
}

const BLOCOS = blocosDeMidia(SECAO);
const PRESO_COMUM = `${CONSULTA_LADO_A_LADO}, ${CONSULTA_EM_PILHA}`;
const CONDICOES_DO_PRESO = [PRESO_COMUM, CONSULTA_LADO_A_LADO, CONSULTA_EM_PILHA];
/** O corpo do bloco `@media <condicao>` da seção (o 1º com ela). */
function bloco(condicao: string) {
  return BLOCOS.find((b) => b.condicao === condicao)?.corpo ?? "";
}

// O layout preso nasce na 1ª pintura, pelo CSS, antes da hidratação
// (decisão do Thiago de 27/10/2026, pergunta (3) da revisão da B7): o modo
// de cada janela é o das consultas de mídia, que são as mesmas strings do
// componente, e não uma classe que o JavaScript põe. Recarregar no meio da
// seção acha o mesmo layout de antes (sem salto: no modo em pilha, o layout
// parado até a hidratação dava um layout-shift de ~0,28 a 390 × 844).
describe("globals.css: o modo preso nasce na 1ª pintura, pelas consultas do componente", () => {
  it("as consultas do modo preso pedem JavaScript, movimento e altura (sem eles, fica a versão parada)", () => {
    for (const consulta of [CONSULTA_LADO_A_LADO, CONSULTA_EM_PILHA]) {
      expect(consulta).toContain("(scripting: enabled)");
      expect(consulta).toContain("(prefers-reduced-motion: no-preference)");
      expect(consulta).toContain("(min-height: 600px)");
    }
    expect(CONSULTA_LADO_A_LADO).toContain("(min-width: 1024px)");
    expect(CONSULTA_EM_PILHA).toContain("(max-width: 1023.98px)");
    expect(CONSULTA_EM_PILHA).toContain("(pointer: coarse)");
  });

  it("o layout preso só existe dentro das consultas do componente; fora delas, a versão parada", () => {
    expect(INICIO).toBeGreaterThan(-1);
    const condicoes = BLOCOS.map((b) => b.condicao);
    for (const condicao of CONDICOES_DO_PRESO) expect(condicoes).toContain(condicao);

    // Fora dos blocos do modo preso: nada preso, nenhuma tela escondida e
    // nenhuma transição (com movimento reduzido, a seção fica parada).
    let fora = SECAO;
    for (const b of [...BLOCOS].reverse()) {
      if (CONDICOES_DO_PRESO.includes(b.condicao)) fora = fora.slice(0, b.inicio) + fora.slice(b.fim);
    }
    expect(fora).not.toMatch(/position:\s*sticky/);
    expect(fora).not.toMatch(/opacity:\s*0[;\s]/);
    expect(fora).not.toMatch(/transition/);
    expect(bloco(PRESO_COMUM)).toMatch(/position:\s*sticky/);
  });

  it("nada do layout depende do que o JavaScript põe para dizer o modo", () => {
    expect(SECAO).not.toContain("data-modo");
    expect(SECAO).not.toMatch(/\.replay-dia--/);
  });

  it("até o JavaScript marcar o passo ativo (data-estado), a 1ª tela fica à vista", () => {
    const comum = bloco(PRESO_COMUM);
    expect(corpo(comum, ".replay-dia .replay-dia__tela")).toContain("opacity: 0;");
    expect(corpo(comum, ".replay-dia .replay-dia__luz + .replay-dia__tela:not([data-estado])")).toContain("opacity: 1;");
  });
});

// O CSS do palco em pilha. Num celular baixo, o print de celular aparece num
// recorte (na largura toda, sem mudar de escala) em volta do ponto de foco
// dele, para o recorte mostrar o que o texto do passo diz (revisão da B7: a
// 390 × 664, o `arena` cortado embaixo mostrava só o endereço e o lugar
// vazio da foto, sem os horários).
describe("globals.css: o palco em pilha", () => {
  const pilha = bloco(CONSULTA_EM_PILHA);

  it("a imagem enche a tela recortada e fica na altura do foco do print", () => {
    const img = corpo(pilha, ".replay-dia .tela-print--celular .tela-print__tela img");
    expect(img).toContain("height: 100%;");
    expect(img).toContain("object-fit: cover;");
    expect(img).toContain("object-position: 50% var(--tela-foco, 0%);");
  });

  it("cada print de celular pronto no palco tem o seu ponto de foco (o do passo 5 entra com o print, Tarefa B5)", () => {
    const { container } = render(<DiaNaArena />);
    const prontos = [
      ...container.querySelectorAll<HTMLElement>('.replay-dia__tela .tela-print--celular[data-pronto="true"]'),
    ].map((figura) => figura.dataset.tela);
    expect(prontos).toContain("arena");

    for (const nome of prontos) {
      expect(corpo(SECAO, `.tela-print[data-tela="${nome}"]`), `o foco de ${nome}`).toMatch(/--tela-foco: \d+%;/);
    }
  });

  // Com o espaçamento de texto da WCAG 1.4.12, o texto do passo 1 tem ~240 px
  // a 360 px de largura (~215 a 390). Com a faixa mínima de 17rem em
  // qualquer largura, o fim dele ficava sob o botão do WhatsApp sem nunca
  // aparecer inteiro (check:browser, Tarefa B8: faltavam 49 px a 360 × 640 e
  // 25 px a 390 × 664). Numa coluna mais estreita, o mínimo cresce.
  it("a faixa de leitura cabe o texto mais longo com o espaçamento do 1.4.12, maior numa coluna estreita", () => {
    const dia = corpo(pilha, ".replay-dia");
    expect(dia).toContain("--dia-faixa-min: clamp(17rem, calc(35.25rem - 66.67vw), 20.25rem);");
    expect(dia).toContain("--dia-palco-h: min(58svh, calc(100svh - var(--dia-barra) - var(--dia-faixa-min)));");
  });

  // Num celular baixo em pilha, a tela do computador crescia com o texto do
  // quadro de "print pendente" e a moldura passava da vitrine (a 360 × 640,
  // check:browser); lado a lado, a do celular, com o espaçamento do 1.4.12, a
  // 1024 × 600 (revisão da B8). Nos dois modos presos, a tela de cada moldura
  // fica na proporção da captura.
  it('no palco, a tela de cada moldura fica na proporção da captura, sem crescer com o quadro de "print pendente"', () => {
    expect(corpo(bloco(PRESO_COMUM), ".replay-dia .tela-print__tela")).toContain("min-height: 0;");
  });

  // No fim da sequência, o texto do passo 6 passava por baixo do palco, e o
  // palco ficava preso sobre uma faixa vazia (~200 px a 390 × 844, revisão
  // da B7). O bloco que segura o palco termina no topo do último passo (a
  // margem negativa da lista, da altura de um passo): o palco solta no meio
  // da vez do passo 6, com o texto dele embaixo. O lugar do último passo no
  // fluxo volta como margem do bloco, menos a faixa do WhatsApp (embaixo do
  // último passo, só respiro). A conta do passo ativo mede a própria <ol>.
  it("o palco solta no meio da vez do último passo, e o lugar dele no fluxo fica", () => {
    expect(corpo(pilha, ".replay-dia .replay-dia__passo")).toContain("padding-bottom: var(--dia-faixa-whatsapp);");
    expect(corpo(pilha, ".replay-dia .replay-dia__passos")).toContain("margin-bottom: calc(-1 * var(--dia-passo-h));");
    expect(corpo(pilha, ".replay-dia")).toContain("margin-bottom: calc(var(--dia-passo-h) - var(--dia-faixa-whatsapp));");
  });
});
