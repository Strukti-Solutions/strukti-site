import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { AncoraNoLugar } from "./AncoraNoLugar";

/*
 * A âncora da URL depois das fontes (revisão da B8): num link direto
 * (/replay#vantagens), a rolagem suave do navegador podia começar antes da
 * troca da Geologica e terminar no destino calculado com a fonte de
 * reserva, com o topo da seção sob a barra. O jsdom não tem layout: aqui, o
 * que o componente faz e quando (o lugar certo é o do `scrollIntoView`, que
 * respeita o `scroll-padding-top` e o `scroll-margin-top`; no navegador, o
 * check:browser confere a âncora várias vezes).
 */

const scrollIntoView = vi.fn();
let fontesProntas: () => void = () => {};
let tipoDaNavegacao = "navigate";

function comAncora(ancora: string) {
  window.history.replaceState(null, "", ancora ? `/replay#${ancora}` : "/replay");
}

/** Monta o componente e deixa as fontes chegarem. */
async function montarEChegarAsFontes() {
  render(<AncoraNoLugar />);
  await act(async () => {
    fontesProntas();
    await Promise.resolve();
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  scrollIntoView.mockReset();
  Element.prototype.scrollIntoView = scrollIntoView;
  const ready = new Promise<void>((resolve) => {
    fontesProntas = resolve;
  });
  Object.defineProperty(document, "fonts", { value: { ready }, configurable: true });
  tipoDaNavegacao = "navigate";
  vi.spyOn(performance, "getEntriesByType").mockImplementation((tipo) =>
    tipo === "navigation" ? ([{ type: tipoDaNavegacao }] as unknown as PerformanceEntryList) : [],
  );
  const alvo = document.createElement("section");
  alvo.id = "vantagens";
  document.body.appendChild(alvo);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.getElementById("vantagens")?.remove();
  comAncora("");
});

describe("AncoraNoLugar", () => {
  it("depois das fontes, quando a rolagem para, põe o alvo da âncora no lugar dele, sem animação", async () => {
    comAncora("vantagens");
    await montarEChegarAsFontes();
    expect(scrollIntoView).not.toHaveBeenCalled();

    act(() => vi.advanceTimersByTime(150));
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: "instant", block: "start" });
    expect(scrollIntoView.mock.contexts[0]).toBe(document.getElementById("vantagens"));
  });

  it("não faz nada antes das fontes chegarem", async () => {
    comAncora("vantagens");
    render(<AncoraNoLugar />);
    await act(async () => {
      await Promise.resolve();
    });
    act(() => vi.advanceTimersByTime(5000));
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it("espera a rolagem suave do navegador terminar (cada evento de rolagem adia)", async () => {
    comAncora("vantagens");
    await montarEChegarAsFontes();
    for (let i = 0; i < 5; i++) {
      act(() => vi.advanceTimersByTime(100));
      window.dispatchEvent(new Event("scroll"));
    }
    expect(scrollIntoView).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(150));
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
  });

  // Medido no celular (390 × 844) com a máquina ocupada: a página engasgava
  // 150 ms no meio da rolagem suave, o salto saía com a animação andando, o
  // navegador somava os dois e o alvo parava até 1.084 px além do lugar.
  it("se o alvo sai do lugar depois do salto (a rolagem suave ainda andava), põe de novo, até ele ficar", async () => {
    comAncora("vantagens");
    const alvo = document.getElementById("vantagens")!;
    let topo = 1203;
    vi.spyOn(alvo, "getBoundingClientRect").mockImplementation(() => ({ top: topo }) as DOMRect);
    scrollIntoView.mockImplementation(() => {
      topo = 80;
    });
    await montarEChegarAsFontes();
    act(() => vi.advanceTimersByTime(150));
    expect(scrollIntoView).toHaveBeenCalledTimes(1);

    topo = -455;
    window.dispatchEvent(new Event("scroll"));
    act(() => vi.advanceTimersByTime(150));
    expect(scrollIntoView).toHaveBeenCalledTimes(2);

    act(() => vi.advanceTimersByTime(5000));
    expect(scrollIntoView).toHaveBeenCalledTimes(2);
  });

  it("se a pessoa mexe na página depois do salto, não põe de novo", async () => {
    comAncora("vantagens");
    const alvo = document.getElementById("vantagens")!;
    let topo = 80;
    vi.spyOn(alvo, "getBoundingClientRect").mockImplementation(() => ({ top: topo }) as DOMRect);
    await montarEChegarAsFontes();
    act(() => vi.advanceTimersByTime(150));
    window.dispatchEvent(new Event("touchstart"));
    topo = -300;
    window.dispatchEvent(new Event("scroll"));
    act(() => vi.advanceTimersByTime(5000));
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
  });

  it("desiste depois de algumas vezes, se o alvo nunca fica no lugar", async () => {
    comAncora("vantagens");
    const alvo = document.getElementById("vantagens")!;
    let topo = 0;
    vi.spyOn(alvo, "getBoundingClientRect").mockImplementation(() => ({ top: (topo += 50) }) as DOMRect);
    await montarEChegarAsFontes();
    act(() => vi.advanceTimersByTime(10_000));
    expect(scrollIntoView).toHaveBeenCalledTimes(5);
  });

  it("com o alvo no lugar, a rolagem seguinte é da pessoa", async () => {
    comAncora("vantagens");
    await montarEChegarAsFontes();
    act(() => vi.advanceTimersByTime(300));
    window.dispatchEvent(new Event("scroll"));
    act(() => vi.advanceTimersByTime(1000));
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
  });

  it.each(["wheel", "touchstart", "keydown", "pointerdown"])("se a pessoa mexe na página antes (%s), não mexe na rolagem", async (tipo) => {
    comAncora("vantagens");
    render(<AncoraNoLugar />);
    window.dispatchEvent(new Event(tipo));
    await act(async () => {
      fontesProntas();
      await Promise.resolve();
    });
    act(() => vi.advanceTimersByTime(1000));
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it("se a pessoa mexe na página enquanto a rolagem do navegador anda, não mexe na rolagem", async () => {
    comAncora("vantagens");
    await montarEChegarAsFontes();
    act(() => vi.advanceTimersByTime(100));
    window.dispatchEvent(new Event("wheel"));
    act(() => vi.advanceTimersByTime(1000));
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it.each(["reload", "back_forward"])("ao %s, fica a rolagem que o navegador repõe", async (tipo) => {
    tipoDaNavegacao = tipo;
    comAncora("vantagens");
    await montarEChegarAsFontes();
    act(() => vi.advanceTimersByTime(1000));
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it("sem âncora na URL, ou com uma âncora sem alvo, não faz nada", async () => {
    comAncora("");
    await montarEChegarAsFontes();
    act(() => vi.advanceTimersByTime(1000));
    cleanup();

    comAncora("nao-existe");
    render(<AncoraNoLugar />);
    act(() => vi.advanceTimersByTime(1000));
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it("a âncora codificada na URL acha o alvo", async () => {
    const alvo = document.createElement("div");
    alvo.id = "dúvidas";
    document.body.appendChild(alvo);
    comAncora(encodeURIComponent("dúvidas"));
    await montarEChegarAsFontes();
    act(() => vi.advanceTimersByTime(150));
    expect(scrollIntoView.mock.contexts[0]).toBe(alvo);
    alvo.remove();
  });

  it("ao desmontar antes das fontes, não mexe na rolagem", async () => {
    comAncora("vantagens");
    const { unmount } = render(<AncoraNoLugar />);
    unmount();
    await act(async () => {
      fontesProntas();
      await Promise.resolve();
    });
    act(() => vi.advanceTimersByTime(1000));
    expect(scrollIntoView).not.toHaveBeenCalled();
  });
});
