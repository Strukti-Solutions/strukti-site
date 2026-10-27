import { useEffect, useRef, useState, type RefObject } from "react";

/**
 * O modo do palco de "Um dia na arena" (DiaNaArenaPalco): parado (a versão
 * completa, sem trecho preso), preso lado a lado ou preso em pilha.
 */
export type Modo = "parado" | "lado" | "pilha";

/** O alvo da âncora da URL (`/replay#vantagens`) vem depois do palco. */
function ancoraDepoisDe(elemento: Element): boolean {
  let id: string;
  try {
    id = decodeURIComponent(window.location.hash.slice(1));
  } catch {
    return false;
  }
  const alvo = id ? document.getElementById(id) : null;
  return (
    alvo !== null &&
    !elemento.contains(alvo) &&
    Boolean(elemento.compareDocumentPosition(alvo) & Node.DOCUMENT_POSITION_FOLLOWING)
  );
}

/** A navegação que carregou este documento (o tipo e a URL). */
function navegacaoDoDocumento(): PerformanceNavigationTiming | undefined {
  const [navegacao] = (performance.getEntriesByType?.("navigation") ?? []) as PerformanceNavigationTiming[];
  return navegacao;
}

/** A navegação é das em que o navegador repõe a rolagem (recarregar, voltar ou avançar no histórico). */
function navegacaoQueRepoe(): boolean {
  const tipo = navegacaoDoDocumento()?.type;
  return tipo === "reload" || tipo === "back_forward";
}

/**
 * O documento veio de recarregar esta página, e não outra de onde se chegou
 * aqui por um link do Next (que troca a página sem carregar o documento).
 */
function recarregouEstaPagina(): boolean {
  const navegacao = navegacaoDoDocumento();
  if (navegacao?.type !== "reload") return false;
  try {
    return new URL(navegacao.name, window.location.href).pathname === window.location.pathname;
  } catch {
    return false;
  }
}

/** A rolagem e o modo ao sair da página (sessionStorage, só nesta aba). */
interface RolagemSalva {
  caminho: string;
  y: number;
  modo: Modo;
}

export const CHAVE_ROLAGEM = "strukti:replay-dia:rolagem";

function salvarRolagem(modo: Modo) {
  try {
    const salva: RolagemSalva = { caminho: window.location.pathname, y: window.scrollY, modo };
    window.sessionStorage.setItem(CHAVE_ROLAGEM, JSON.stringify(salva));
  } catch {
    // Sem armazenamento (janela anônima, bloqueado): o recarregamento segue a regra da janela.
  }
}

/** A rolagem guardada ao sair desta página no modo preso (lida uma vez: sai do armazenamento). */
function lerRolagemSalva(): RolagemSalva | null {
  try {
    const bruto = window.sessionStorage.getItem(CHAVE_ROLAGEM);
    window.sessionStorage.removeItem(CHAVE_ROLAGEM);
    const salva = bruto ? (JSON.parse(bruto) as Partial<RolagemSalva>) : null;
    const preso = salva?.modo === "lado" || salva?.modo === "pilha";
    return preso && salva.caminho === window.location.pathname && typeof salva.y === "number"
      ? (salva as RolagemSalva)
      : null;
  } catch {
    return null;
  }
}

const GESTOS_DE_ROLAGEM = ["wheel", "touchstart", "keydown", "pointerdown"] as const;

/**
 * Se o modo preso de "Um dia na arena" já pode entrar (DiaNaArenaPalco).
 * Trocar de modo muda a altura da seção em centenas de px (a versão presa tem
 * um trecho de rolagem por passo; a parada, a altura do conteúdo). Com a
 * seção à vista ou acima da janela, a troca na hidratação desloca o que está
 * na tela, e o scroll anchoring não corrige: quem chega por uma âncora
 * (/replay#vantagens, uma dúvida) caía até 1160 px fora do lugar, porque a
 * rolagem suave até ela foi calculada no layout parado.
 *
 * Por isso o modo preso só entra com a seção inteira abaixo da janela (a
 * troca só mexe no que vem depois, fora da tela). Fora disso, ela fica
 * parada (a versão parada é completa) até sair da janela por baixo. Com uma
 * âncora para depois dela, espera a rolagem até a âncora passar pela seção.
 *
 * Recarregar é o outro caso: a pessoa estava no modo preso, e o HTML do
 * servidor vem parado. O navegador repõe a rolagem do jeito dele (no Chrome,
 * medido em 27/10/2026, às vezes pelo y e às vezes por um elemento de
 * referência), e nenhuma regra fixa acerta sempre. Por isso, ao sair, a
 * página guarda o y e o modo (`pagehide`); ao recarregar com o mesmo modo,
 * ela volta direto ao modo preso, o layout de antes, e, no `load` (quando o
 * navegador termina de repor), ao y de antes, se a pessoa ainda não rolou.
 * Sem isso (outro modo, sem armazenamento), espera o `load` e segue a regra
 * da janela. A volta ao y ainda vem depois de um salto: até a hidratação, o
 * navegador mostra o y de antes no layout parado (revisão da B7: um
 * layout-shift de ~0,28 a 390 × 844, no modo em pilha; pendência no plano,
 * Tarefas B8 e B9).
 *
 * Ao ir para o bfcache (`pagehide` com `persisted`), a página não grava: ela
 * não descarrega, e a rolagem guardada ficaria velha no armazenamento. Se a
 * pessoa voltasse a ela pelo bfcache e depois saísse e voltasse por um link
 * do Next, o componente montaria de novo num documento que ainda é de
 * "recarregar esta página", e o y velho seria reposto no lugar do topo.
 *
 * Voltar ou avançar no histórico sem o bfcache (que devolve a página como
 * estava) também espera o `load` e segue a regra da janela, sem o y
 * guardado: o armazenamento é um por aba, e não um por entrada do
 * histórico. Com duas entradas da página na mesma aba (página, home,
 * página), o y guardado é o da última que a pessoa deixou, e não o desta, e
 * repô-lo tiraria a pessoa da posição certa que o navegador acabou de repor.
 * Ao recarregar, o `pagehide` acabou de gravar o y da própria entrada.
 *
 * Liberado, fica liberado: as trocas de depois (girar o celular,
 * redimensionar, ligar ou desligar o movimento reduzido) já mudam o layout
 * da página toda.
 */
export function useModoPresoLiberado(raiz: RefObject<HTMLElement | null>, pedido: Modo): boolean {
  const [liberado, setLiberado] = useState(false);
  const salva = useRef<RolagemSalva | null | undefined>(undefined);
  const yParaRepor = useRef<number | null>(null);

  const modo = liberado ? pedido : "parado";
  useEffect(() => {
    const sair = (evento: PageTransitionEvent) => {
      if (!evento.persisted) salvarRolagem(modo);
    };
    window.addEventListener("pagehide", sair);
    return () => window.removeEventListener("pagehide", sair);
  }, [modo]);

  useEffect(() => {
    const elemento = raiz.current;
    if (pedido === "parado" || liberado || !elemento) return;

    if (salva.current === undefined) {
      // Lida (e tirada do armazenamento) sempre, mas só vale ao recarregar.
      const lida = lerRolagemSalva();
      salva.current = recarregouEstaPagina() ? lida : null;
    }
    if (salva.current?.modo === pedido) {
      yParaRepor.current = salva.current.y;
      salva.current = null;
      setLiberado(true);
      return;
    }

    let esperarAAncora = ancoraDepoisDe(elemento);
    const conferir = () => {
      const abaixoDaJanela = elemento.getBoundingClientRect().top >= window.innerHeight;
      if (esperarAAncora) {
        // A rolagem até a âncora ainda não passou pela seção.
        if (!abaixoDaJanela) esperarAAncora = false;
        return;
      }
      if (abaixoDaJanela) setLiberado(true);
    };
    const comecar = () => {
      conferir();
      window.addEventListener("scroll", conferir, { passive: true });
      window.addEventListener("resize", conferir);
    };

    if (navegacaoQueRepoe() && document.readyState !== "complete") {
      window.addEventListener("load", comecar, { once: true });
    } else {
      comecar();
    }

    return () => {
      window.removeEventListener("load", comecar);
      window.removeEventListener("scroll", conferir);
      window.removeEventListener("resize", conferir);
    };
  }, [raiz, pedido, liberado]);

  useEffect(() => {
    const y = yParaRepor.current;
    if (!liberado || y === null) return;
    yParaRepor.current = null;

    let rolou = false;
    const marcar = () => {
      rolou = true;
    };
    const largar = () => {
      for (const gesto of GESTOS_DE_ROLAGEM) window.removeEventListener(gesto, marcar);
      window.removeEventListener("load", repor);
    };
    const repor = () => {
      largar();
      if (!rolou && Math.abs(window.scrollY - y) > 1) window.scrollTo({ top: y, behavior: "instant" });
    };

    for (const gesto of GESTOS_DE_ROLAGEM) window.addEventListener(gesto, marcar, { passive: true });
    if (document.readyState === "complete") repor();
    else window.addEventListener("load", repor, { once: true });
    return largar;
  }, [liberado]);

  return liberado;
}
