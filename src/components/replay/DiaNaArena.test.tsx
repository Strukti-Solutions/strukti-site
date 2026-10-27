import { act } from "react";
import { renderToString } from "react-dom/server";
import { hydrateRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import axe from "axe-core";
import type { MotionValue } from "motion/react";
import { replayContent } from "@/content/replay";
import { REDUCED_MOTION_QUERY } from "@/lib/motion";
import { DiaNaArena } from "./DiaNaArena";
import { CONSULTA_EM_PILHA, CONSULTA_LADO_A_LADO, passoAtivo } from "./DiaNaArenaPalco";

/*
 * "Um dia na arena" guiado pela rolagem (plano 2026-10-26, Tarefa B7; spec
 * §5.4 e Q8/Q14). O texto é o de `replayContent.diaNaArena`
 * (docs/landing-copy.md §10.4, aprovado em 27/10/2026).
 */

// O jsdom não tem layout (tudo mede 0): o progresso da rolagem vem na mão,
// por um motion value que o teste muda. O resto do motion é o de verdade.
const rolagem = vi.hoisted(() => ({ progresso: undefined as MotionValue<number> | undefined }));
vi.mock("motion/react", async (importOriginal) => {
  const real = await importOriginal<typeof import("motion/react")>();
  const progresso = real.motionValue(0);
  rolagem.progresso = progresso;
  return {
    ...real,
    useScroll: () => ({
      scrollX: real.motionValue(0),
      scrollY: real.motionValue(0),
      scrollXProgress: real.motionValue(0),
      scrollYProgress: progresso,
    }),
  };
});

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
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: respostas[query] ?? false,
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
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  rolagem.progresso!.set(0);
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
    render(<DiaNaArena />);

    rolarPara(0.55);
    expect(play).not.toHaveBeenCalled();
    outro.remove();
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
