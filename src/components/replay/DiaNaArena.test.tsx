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
import { CHAVE_ROLAGEM } from "./useModoPresoLiberado";

/*
 * "Um dia na arena" guiado pela rolagem (plano 2026-10-26, Tarefa B7; spec
 * §5.4 e Q8/Q14). O texto é o de `replayContent.diaNaArena`
 * (docs/landing-copy.md §10.4, aprovado em 27/10/2026).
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

// Onde a sequência está em relação à janela (o topo dela, em px; a janela
// do jsdom tem 768 px). O modo preso só entra com ela inteira abaixo da
// janela; por padrão, ela está lá (quem abre a página no topo).
const ABAIXO_DA_JANELA = 2000;
const posicao = { topo: ABAIXO_DA_JANELA };
function caixa(topo: number): DOMRect {
  return { x: 0, y: topo, top: topo, left: 0, right: 0, bottom: topo, width: 0, height: 0, toJSON: () => ({}) };
}

/** Põe a sequência em `topo` e avisa como a rolagem do navegador avisaria. */
function moverSecaoPara(topo: number) {
  posicao.topo = topo;
  act(() => {
    window.dispatchEvent(new Event("scroll"));
  });
}

const { titulo, intro, passos } = replayContent.diaNaArena;

/** Quem age em cada passo, na ordem (Q14: alternando jogador e dono; notas de §10.4). */
const LADOS = ["jogador", "dono", "dono", "jogador", "jogador", "dono"];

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
  posicao.topo = ABAIXO_DA_JANELA;
  const real = HTMLElement.prototype.getBoundingClientRect;
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    return this.classList.contains("replay-dia") ? caixa(posicao.topo) : real.call(this);
  });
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
  it("sem JavaScript: o título, a introdução e os 6 passos inteiros no HTML do servidor, sem o modo preso nem <video>", () => {
    const html = renderToString(<DiaNaArena />);
    const raiz = document.createElement("div");
    raiz.innerHTML = html;
    const texto = raiz.textContent ?? "";

    const faltando = [titulo, intro, ...passos.flatMap((passo) => [passo.titulo, passo.texto])].filter(
      (trecho) => !texto.includes(trecho),
    );
    expect(faltando).toEqual([]);
    expect(raiz.querySelectorAll("ol > li")).toHaveLength(6);
    expect(raiz.querySelector(".replay-dia--preso")).toBeNull();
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

  it("alterna jogador e dono (Q14): o lado de cada passo marcado no passo e na tela", () => {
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

    const dia = container.querySelector(".replay-dia")!;
    expect(dia.classList.contains("replay-dia--preso")).toBe(false);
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

    expect(container.querySelector(".replay-dia--preso")).toBeNull();
  });

  it("no computador: o modo preso lado a lado, com o passo 1 ativo e a tela dele à vista", () => {
    stubMatchMedia({ lado: true });
    const { container } = render(<DiaNaArena />);

    const dia = container.querySelector(".replay-dia")!;
    expect(dia.classList.contains("replay-dia--preso")).toBe(true);
    expect(dia.classList.contains("replay-dia--lado")).toBe(true);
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

    const dia = container.querySelector(".replay-dia")!;
    expect(dia.classList.contains("replay-dia--preso")).toBe(true);
    expect(dia.classList.contains("replay-dia--pilha")).toBe(true);
  });

  // O modo de cada janela pelas consultas de verdade (CONSULTA_*), avaliadas
  // numa janela de mentira (o jsdom não tem matchMedia). Em pilha, só com
  // toque: numa janela estreita com mouse e teclado, o Page Down e o Espaço
  // (~0,875 da janela) pulavam passos, com o texto deles sob o palco
  // (revisão da B7, medido a 768 × 1024 e a 960 × 1080).
  describe("o modo de cada janela", () => {
    interface Janela {
      largura: number;
      altura: number;
      ponteiro: "coarse" | "fine";
    }
    const CONSULTAS = [CONSULTA_LADO_A_LADO, CONSULTA_EM_PILHA];
    /** Uma consulta `(recurso: valor) and ...` na janela; as outras (movimento reduzido) não casam. */
    const casa = (janela: Janela) => (consulta: string) =>
      CONSULTAS.includes(consulta) &&
      consulta.split(" and ").every((parte) => {
        const [, recurso, valor = ""] = /^\(([\w-]+):\s*([\w.]+)\)$/.exec(parte.trim()) ?? [];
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
    ] as const)("%s: %s", (_janela, modo, janela) => {
      stubMatchMediaCom(casa(janela));
      const { container } = render(<DiaNaArena />);

      const dia = container.querySelector(".replay-dia")!;
      expect(dia.classList.contains("replay-dia--preso")).toBe(modo !== "parado");
      expect(dia.classList.contains("replay-dia--pilha")).toBe(modo === "pilha");
      expect(dia.classList.contains("replay-dia--lado")).toBe(modo === "lado");
    });
  });

  describe("a troca de modo não desloca quem já está na seção ou abaixo dela", () => {
    const preso = (container: HTMLElement) => container.querySelector(".replay-dia--preso") !== null;

    it("com a seção à vista ao montar (recarregou no meio), fica parada; prende quando ela sai da janela por baixo", () => {
      stubMatchMedia({ lado: true });
      posicao.topo = 100;
      const { container } = render(<DiaNaArena />);

      expect(preso(container)).toBe(false);
      moverSecaoPara(-400);
      expect(preso(container)).toBe(false);
      moverSecaoPara(ABAIXO_DA_JANELA);
      expect(preso(container)).toBe(true);
    });

    it("com a seção acima da janela (quem chega abaixo dela), fica parada enquanto ela não passar para baixo", () => {
      stubMatchMedia({ pilha: true });
      posicao.topo = -3000;
      const { container } = render(<DiaNaArena />);

      expect(preso(container)).toBe(false);
      moverSecaoPara(-2500);
      expect(preso(container)).toBe(false);
    });

    it("com uma âncora para depois dela (/replay#vantagens), espera a rolagem até a âncora passar pela seção", () => {
      stubMatchMedia({ lado: true });
      const raiz = document.body.appendChild(document.createElement("div"));
      const alvo = document.body.appendChild(document.createElement("section"));
      alvo.id = "vantagens";
      window.history.replaceState(null, "", "#vantagens");

      try {
        const { container } = render(<DiaNaArena />, { container: raiz });
        // Ao montar, a rolagem suave até a âncora ainda não saiu do topo.
        expect(preso(container)).toBe(false);
        moverSecaoPara(1500);
        expect(preso(container)).toBe(false);
        // Passou pela seção e chegou à âncora: a seção fica parada.
        moverSecaoPara(-2000);
        expect(preso(container)).toBe(false);
        // A pessoa volta para cima da seção: aí ela prende, fora da tela.
        moverSecaoPara(ABAIXO_DA_JANELA);
        expect(preso(container)).toBe(true);
      } finally {
        window.history.replaceState(null, "", window.location.pathname);
        alvo.remove();
      }
    });

    it("uma âncora para antes da seção (ou para ela mesma) não segura o modo preso", () => {
      stubMatchMedia({ lado: true });
      const antes = document.body.appendChild(document.createElement("section"));
      antes.id = "pacote";
      const raiz = document.body.appendChild(document.createElement("div"));
      window.history.replaceState(null, "", "#pacote");

      try {
        const { container } = render(<DiaNaArena />, { container: raiz });
        expect(preso(container)).toBe(true);
      } finally {
        window.history.replaceState(null, "", window.location.pathname);
        antes.remove();
      }
    });

    describe("recarregar e voltar no histórico", () => {
      let scrollTo: MockInstance<(opcoes?: ScrollToOptions) => void>;
      /** A navegação que carregou o documento: o tipo e a URL (por padrão, esta página). */
      const navegacao = (type: NavigationTimingType, url = window.location.href) =>
        vi
          .spyOn(performance, "getEntriesByType")
          .mockReturnValue([{ type, name: url } as unknown as PerformanceNavigationTiming]);
      beforeEach(() => {
        navegacao("reload");
        Object.defineProperty(document, "readyState", { value: "interactive", configurable: true });
        scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {}) as unknown as typeof scrollTo;
      });
      afterEach(() => {
        delete (document as { readyState?: DocumentReadyState }).readyState;
        window.sessionStorage.clear();
      });

      const carregar = () =>
        act(() => {
          window.dispatchEvent(new Event("load"));
        });
      const salvar = (salva: object) =>
        window.sessionStorage.setItem(CHAVE_ROLAGEM, JSON.stringify({ caminho: window.location.pathname, ...salva }));

      it("sem a rolagem guardada, espera o load (quando o navegador repõe a posição) para decidir", () => {
        stubMatchMedia({ lado: true });
        const { container } = render(<DiaNaArena />);
        expect(preso(container)).toBe(false);

        // A posição reposta deixa a seção à vista: fica parada.
        posicao.topo = 300;
        carregar();
        expect(preso(container)).toBe(false);
        expect(scrollTo).not.toHaveBeenCalled();
        moverSecaoPara(ABAIXO_DA_JANELA);
        expect(preso(container)).toBe(true);
      });

      it("quem saiu no modo preso volta a ele já na hidratação e, no load, ao mesmo y", () => {
        stubMatchMedia({ lado: true });
        salvar({ y: 7136, modo: "lado" });
        // O navegador repôs a rolagem no layout parado: a seção ficou acima da janela.
        posicao.topo = -3000;
        const { container } = render(<DiaNaArena />);
        expect(preso(container)).toBe(true);
        expect(window.sessionStorage.getItem(CHAVE_ROLAGEM)).toBeNull();

        carregar();
        expect(scrollTo).toHaveBeenCalledExactlyOnceWith({ top: 7136, behavior: "instant" });
      });

      it("se a pessoa rolou antes do load, não volta ao y guardado", () => {
        stubMatchMedia({ pilha: true });
        salvar({ y: 6135, modo: "pilha" });
        const { container } = render(<DiaNaArena />);
        expect(preso(container)).toBe(true);

        act(() => {
          window.dispatchEvent(new Event("touchstart"));
        });
        carregar();
        expect(scrollTo).not.toHaveBeenCalled();
      });

      it.each([
        ["outro modo (girou o celular)", { y: 5000, modo: "pilha" }],
        ["parado", { y: 5000, modo: "parado" }],
        ["outra página", { y: 5000, modo: "lado", caminho: "/outra" }],
      ])("com a rolagem guardada de %s, segue a regra da janela", (_caso, salva) => {
        stubMatchMedia({ lado: true });
        salvar(salva);
        posicao.topo = -3000;
        const { container } = render(<DiaNaArena />);

        carregar();
        expect(preso(container)).toBe(false);
        expect(scrollTo).not.toHaveBeenCalled();
      });

      it("voltar no histórico sem o bfcache não repõe o y guardado (é o da última entrada da página que a pessoa deixou, não o desta) e segue a regra da janela", () => {
        // Duas entradas da página na mesma aba: a A, rolada até o y 5000, e a
        // B, no topo. Ao sair da B, o pagehide gravou o y da B por cima do da
        // A; ao sair da B pelo voltar, o y guardado é o da B.
        navegacao("back_forward");
        stubMatchMedia({ lado: true });
        salvar({ y: 0, modo: "lado" });
        // O navegador repôs a rolagem da A no layout parado: a seção ficou acima da janela.
        posicao.topo = -3000;
        const { container } = render(<DiaNaArena />);
        expect(preso(container)).toBe(false);
        expect(window.sessionStorage.getItem(CHAVE_ROLAGEM)).toBeNull();

        carregar();
        expect(preso(container)).toBe(false);
        expect(scrollTo).not.toHaveBeenCalled();
        // Quando a seção sai da janela por baixo, prende, como sem a rolagem guardada.
        moverSecaoPara(ABAIXO_DA_JANELA);
        expect(preso(container)).toBe(true);
        expect(scrollTo).not.toHaveBeenCalled();
      });

      it("ao ir para o bfcache (pagehide com persisted), não guarda a rolagem: voltar por ele e montar de novo por um link do Next não repõe um y velho", () => {
        stubMatchMedia({ lado: true });
        const { container, unmount } = render(<DiaNaArena />);
        carregar();
        expect(preso(container)).toBe(true);

        // A pessoa sai por uma navegação completa, e a página vai para o bfcache.
        vi.spyOn(window, "scrollY", "get").mockReturnValue(7136);
        act(() => {
          window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true }));
        });
        expect(window.sessionStorage.getItem(CHAVE_ROLAGEM)).toBeNull();

        // Volta pelo bfcache (a página como estava, sem montar de novo); depois
        // vai à home e volta por links do Next: o componente monta de novo, num
        // documento que ainda é de "recarregar esta página".
        act(() => {
          window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
        });
        unmount();
        Object.defineProperty(document, "readyState", { value: "complete", configurable: true });
        posicao.topo = 300;
        const { container: deNovo } = render(<DiaNaArena />);

        expect(preso(deNovo)).toBe(false);
        expect(scrollTo).not.toHaveBeenCalled();
      });

      it("o documento recarregado foi outra página (daqui por um link do Next, sem carregar de novo): não repõe o y guardado", () => {
        navegacao("reload", new URL("/outra", window.location.href).href);
        stubMatchMedia({ lado: true });
        salvar({ y: 7136, modo: "lado" });
        posicao.topo = -3000;
        const { container } = render(<DiaNaArena />);

        carregar();
        expect(preso(container)).toBe(false);
        expect(scrollTo).not.toHaveBeenCalled();
      });
    });

    it("ao sair da página (pagehide), guarda a rolagem e o modo", () => {
      stubMatchMedia({ pilha: true });
      render(<DiaNaArena />);
      vi.spyOn(window, "scrollY", "get").mockReturnValue(4321);

      act(() => {
        window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: false }));
      });
      try {
        expect(JSON.parse(window.sessionStorage.getItem(CHAVE_ROLAGEM) ?? "null")).toEqual({
          caminho: window.location.pathname,
          y: 4321,
          modo: "pilha",
        });
      } finally {
        window.sessionStorage.clear();
      }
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

  it("em pilha, quem sobe só volta ao passo anterior com ele na faixa de leitura (meio passo de folga); descendo, troca na linha", () => {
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

  it("hidrata o HTML do servidor sem divergência e só então liga o modo preso", async () => {
    stubMatchMedia({ lado: true });
    const raiz = document.createElement("div");
    raiz.innerHTML = renderToString(<DiaNaArena />);
    document.body.append(raiz);
    expect(raiz.querySelector(".replay-dia--preso")).toBeNull();
    const erros: unknown[] = [];
    vi.spyOn(console, "error").mockImplementation((...args) => erros.push(args));

    let root: ReturnType<typeof hydrateRoot> | undefined;
    await act(async () => {
      root = hydrateRoot(raiz, <DiaNaArena />, { onRecoverableError: (erro) => erros.push(erro) });
    });

    expect(erros).toEqual([]);
    expect(raiz.querySelector(".replay-dia--preso")).not.toBeNull();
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

// Em pilha, num celular baixo, o print de celular aparece num recorte (na
// largura toda, sem mudar de escala) em volta do ponto de foco dele, para o
// recorte mostrar o que o texto do passo diz (revisão da B7: a 390 × 664, o
// `arena` cortado embaixo mostrava só o endereço e o lugar vazio da foto, sem
// os horários). O jsdom não tem layout: o CSS é conferido no arquivo.
describe("globals.css: o palco em pilha", () => {
  const css = readFileSync(resolve(process.cwd(), "src/app/globals.css"), "utf8").replace(/\r\n/g, "\n");
  const inicio = css.indexOf("/* ---------- Um dia na arena ---------- */");
  const secao = css.slice(inicio, css.indexOf("/* ---------- O que muda para você ---------- */"));
  const corpo = (seletor: string) => {
    const i = secao.indexOf(`${seletor} {`);
    return i < 0 ? null : secao.slice(i, secao.indexOf("}", i));
  };

  it("a imagem enche a tela recortada e fica na altura do foco do print", () => {
    expect(inicio).toBeGreaterThan(-1);
    const img = corpo(".replay-dia--pilha .tela-print--celular .tela-print__tela img");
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
      expect(corpo(`.tela-print[data-tela="${nome}"]`), `o foco de ${nome}`).toMatch(/--tela-foco: \d+%;/);
    }
  });

  // No fim da sequência, o texto do passo 6 passava por baixo do palco, e o
  // palco ficava preso sobre uma faixa vazia (~200 px a 390 × 844, revisão
  // da B7). O bloco que segura o palco termina no topo do último passo (a
  // margem negativa da lista, da altura de um passo): o palco solta no meio
  // da vez do passo 6, com o texto dele embaixo. O lugar do último passo no
  // fluxo volta como margem do bloco, menos a faixa do WhatsApp (embaixo do
  // último passo, só respiro). A conta do passo ativo mede a própria <ol>.
  it("o palco solta no meio da vez do último passo, e o lugar dele no fluxo fica", () => {
    expect(corpo(".replay-dia--pilha .replay-dia__passo")).toContain("padding-bottom: var(--dia-faixa-whatsapp);");
    expect(corpo(".replay-dia--pilha .replay-dia__passos")).toContain("margin-bottom: calc(-1 * var(--dia-passo-h));");
    expect(corpo(".replay-dia--pilha")).toContain(
      "margin-bottom: calc(var(--dia-passo-h) - var(--dia-faixa-whatsapp));",
    );
  });
});
