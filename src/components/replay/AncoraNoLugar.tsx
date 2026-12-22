"use client";

import { useEffect } from "react";

/** Sem evento de rolagem por este tempo, a rolagem (também a suave do navegador) parou. */
const ROLAGEM_PARADA_MS = 150;

/** Quantas vezes, no máximo, o alvo vai ao lugar (a rolagem suave pode atrapalhar uma ou outra). */
const TENTATIVAS = 5;

/** A pessoa mexendo na página: daí em diante, a rolagem é dela. */
const ENTRADAS_DA_PESSOA = ["wheel", "touchstart", "keydown", "pointerdown"] as const;

/** O alvo da âncora da URL (ex.: /replay#vantagens), se existir. */
function alvoDaAncora() {
  const ancora = window.location.hash.slice(1);
  if (!ancora) return null;
  let id = ancora;
  try {
    id = decodeURIComponent(ancora);
  } catch {
    // Âncora mal codificada: procura como veio.
  }
  return document.getElementById(id);
}

/**
 * Se a página chegou por um link (e não por recarregar nem por voltar ou
 * avançar no histórico, em que o navegador repõe a rolagem de antes, e a
 * posição reposta vale mais que a âncora).
 */
function chegouPorLink() {
  if (typeof performance.getEntriesByType !== "function") return true;
  const [entrada] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
  return !entrada || entrada.type === "navigate";
}

/**
 * Leva o alvo da âncora da URL ao lugar certo depois que as fontes chegam,
 * na página do replay. Não desenha nada.
 *
 * Num link direto (/replay#vantagens), o navegador rola até o alvo com o
 * `scroll-behavior: smooth` do html, e a rolagem suave calcula o destino
 * quando começa. Se ela começa antes da troca da Geologica, o destino é o
 * das alturas com a fonte de reserva (o Pacote fica 51 px mais alto a
 * 1440 × 900), e a rolagem termina com o topo de Vantagens sob a barra
 * (revisão da B8: 1 carga em 8 com o cache quente; numa 1ª visita com a rede
 * lenta, mais). Depois das fontes, quando a rolagem para, o alvo volta ao
 * lugar dele (o `scroll-padding-top` mais o `scroll-margin-top`), sem
 * animação; se já estiver lá, nada muda. Não age se a pessoa mexer na
 * página (roda, toque, tecla ou clique) nem ao recarregar ou voltar no
 * histórico (o restauro nativo do navegador).
 *
 * "A rolagem parou" é um palpite: numa máquina ocupada, a página fica 150 ms
 * sem evento no meio da rolagem suave. O salto sai com a animação ainda
 * andando, o navegador soma os dois, e o alvo para longe (medido a
 * 390 × 844: até 1.084 px, em 4 de 10 cargas). Por isso, depois do salto e
 * de outra pausa, confere: se o alvo saiu de onde o salto o pôs, põe de
 * novo; se ficou, terminou.
 */
export function AncoraNoLugar() {
  useEffect(() => {
    const alvo = alvoDaAncora();
    if (!alvo || !chegouPorLink()) return;

    let solto = false;
    let espera: ReturnType<typeof setTimeout> | undefined;
    const soltar = () => {
      solto = true;
      clearTimeout(espera);
      window.removeEventListener("scroll", esperarParar);
      for (const tipo of ENTRADAS_DA_PESSOA) window.removeEventListener(tipo, soltar);
    };
    let vezes = 0;
    let topoCerto: number | null = null;
    const porNoLugar = () => {
      const ficou = topoCerto !== null && Math.abs(alvo.getBoundingClientRect().top - topoCerto) <= 1;
      if (ficou || vezes === TENTATIVAS) return soltar();
      vezes += 1;
      alvo.scrollIntoView({ behavior: "instant", block: "start" });
      topoCerto = alvo.getBoundingClientRect().top;
      esperarParar();
    };
    function esperarParar() {
      clearTimeout(espera);
      espera = setTimeout(porNoLugar, ROLAGEM_PARADA_MS);
    }

    for (const tipo of ENTRADAS_DA_PESSOA) window.addEventListener(tipo, soltar, { passive: true });
    const fontes = document.fonts?.ready ?? Promise.resolve();
    void fontes.then(() => {
      if (solto) return;
      window.addEventListener("scroll", esperarParar, { passive: true });
      esperarParar();
    });
    return soltar;
  }, []);

  return null;
}
