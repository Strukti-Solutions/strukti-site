"use client";

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from "react";
import { motion, useMotionValueEvent, useScroll, useTransform, type MotionValue } from "motion/react";
import { useCanAnimate } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { CartaoLoop } from "@/components/catalogo/CartaoLoop";

/** Quem age no passo: o jogador (no celular) ou o dono (no painel). */
export type LadoDoPasso = "jogador" | "dono";

/** Um passo de "Um dia na arena", com o texto e a tela já montados no servidor. */
export interface PassoDoPalco {
  id: string;
  lado: LadoDoPasso;
  /** O título (h3, com o id `tituloId`) e o texto do passo. */
  texto: ReactNode;
  /** O id do título do passo, que dá nome à tela dele (ver `DiaNaArenaPalco`). */
  tituloId: string;
  /** O print do passo ou o render do botão. */
  tela: ReactNode;
  /** A tela é o render do botão, que cobre o palco inteiro (não um print na moldura). */
  render?: boolean;
  /** O loop do render do botão, que toca uma vez quando o passo fica ativo. */
  loop?: { webm: string; mp4: string; poster: string };
}

/**
 * O passo ativo para o progresso da rolagem: `progresso` em [0, 1] → índice
 * em `0..total-1`, um trecho igual por passo. Abaixo de 0 (ou NaN), o 1º;
 * de 1 em diante, o último.
 */
export function passoAtivo(progresso: number, total: number): number {
  if (total <= 0 || !(progresso > 0)) return 0;
  if (progresso >= 1) return total - 1;
  return Math.min(total - 1, Math.floor(progresso * total));
}

/**
 * Onde o palco prende (o resto fica parado, como sem JavaScript): com pelo
 * menos 600 px de altura, lado a lado a partir de 1024 px e em pilha (no
 * celular em pé, a tela em cima e o texto embaixo) abaixo disso. Mais baixo
 * (celular deitado, zoom de 200% a 400%), o palco preso comeria a leitura ou
 * a tela ficaria pequena demais: fica a versão parada. As regras de layout
 * de cada modo estão em globals.css ("Um dia na arena"), pela classe, e não
 * repetem estas consultas.
 */
export const CONSULTA_LADO_A_LADO = "(min-width: 1024px) and (min-height: 600px)";
export const CONSULTA_EM_PILHA = "(max-width: 1023.98px) and (min-height: 600px)";

/**
 * A linha de leitura (o ponto da janela em que um passo vira o ativo), para
 * o `offset` do `useScroll`: no meio da janela lado a lado (o palco fica
 * centrado); em pilha, no meio da faixa de leitura embaixo do palco, medida
 * no navegador (`useLinhaEmPilha`); antes da medida, ~80% da altura.
 */
const LINHA_DE_LEITURA = { lado: "50%", pilha: "80%" } as const;

type Modo = "parado" | keyof typeof LINHA_DE_LEITURA;
type Linha = `${number}%` | `${number}px`;

/**
 * Em pilha, a linha de leitura no meio da faixa entre o pé do palco preso
 * (o `top` dele mais a altura) e o pé da janela, em px. A altura do palco
 * depende da janela (--dia-palco-h, globals.css), e uma porcentagem fixa
 * erra o meio da faixa de um celular para outro: a 80%, o título do passo
 * ficava sob o palco a 390 × 844 e o fim do texto, sob o botão do WhatsApp
 * a 360 × 640. No meio da faixa, quando o passo está no meio da vez dele, o
 * texto todo fica à vista entre o palco e o botão (a faixa tem altura para
 * isso: globals.css, `.replay-dia--pilha`). Mede de novo a cada resize (girar
 * o celular, a barra do navegador que some ou volta).
 */
function useLinhaEmPilha(palco: RefObject<HTMLElement | null>, ativa: boolean): Linha {
  const [linha, setLinha] = useState<Linha>(LINHA_DE_LEITURA.pilha);

  useEffect(() => {
    const elemento = palco.current;
    if (!ativa || !elemento) return;
    const medir = () => {
      const pe = parseFloat(window.getComputedStyle(elemento).top) + elemento.offsetHeight;
      if (Number.isFinite(pe) && pe > 0) setLinha(`${Math.round((window.innerHeight + pe) / 2)}px`);
    };
    medir();
    window.addEventListener("resize", medir);
    return () => window.removeEventListener("resize", medir);
  }, [palco, ativa]);

  return linha;
}

function assinar(consulta: string) {
  return (avisar: () => void) => {
    if (typeof window.matchMedia !== "function") return () => {};
    const lista = window.matchMedia(consulta);
    lista.addEventListener?.("change", avisar);
    return () => lista.removeEventListener?.("change", avisar);
  };
}

function ler(consulta: string) {
  return () => typeof window.matchMedia === "function" && window.matchMedia(consulta).matches;
}

const assinarLado = assinar(CONSULTA_LADO_A_LADO);
const lerLado = ler(CONSULTA_LADO_A_LADO);
const assinarPilha = assinar(CONSULTA_EM_PILHA);
const lerPilha = ler(CONSULTA_EM_PILHA);
const noServidor = () => false;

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
 * Se o modo preso já pode entrar. Trocar de modo muda a altura da seção em
 * centenas de px (a versão presa tem um trecho de rolagem por passo; a
 * parada, a altura do conteúdo). Com a seção à vista ou acima da janela, a
 * troca na hidratação desloca o que está na tela, e o scroll anchoring não
 * corrige: quem chega por uma âncora (/replay#vantagens, uma dúvida) caía
 * até 1160 px fora do lugar, porque a rolagem suave até ela foi calculada no
 * layout parado.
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
 * da janela.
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
function useModoPresoLiberado(raiz: RefObject<HTMLElement | null>, pedido: Modo): boolean {
  const [liberado, setLiberado] = useState(false);
  const salva = useRef<RolagemSalva | null | undefined>(undefined);
  const yParaRepor = useRef<number | null>(null);

  const modo = liberado ? pedido : "parado";
  useEffect(() => {
    const sair = () => salvarRolagem(modo);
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

/**
 * Onde cada passo e cada tela ficam na versão parada (as duas colunas do
 * computador e a coluna do celular, globals.css), pela posição: a tela e o
 * texto de um passo na mesma linha, ou a tela logo acima do texto.
 */
function linhas(i: number, de: "tela" | "passo"): CSSProperties {
  return {
    "--dia-linha": i + 1,
    "--dia-linha-coluna": 2 * i + (de === "tela" ? 1 : 2),
  } as CSSProperties;
}

/** O desenho do celular e do painel, para os dois trilhos do indicador. */
function IconeDoLado({ lado }: { lado: LadoDoPasso }) {
  return lado === "jogador" ? (
    <svg className="replay-dia__icone" data-lado="jogador" viewBox="0 0 16 24" width="12" height="18" focusable="false">
      <rect x="2" y="1" width="12" height="22" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M6.5 19.25h3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  ) : (
    <svg className="replay-dia__icone" data-lado="dono" viewBox="0 0 24 20" width="18" height="15" focusable="false">
      <rect x="1" y="1" width="22" height="14" rx="2" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M8 19h8M12 15v4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

type Estado = "antes" | "ativo" | "depois";

/** A marca de um passo no trilho do lado dele: enche com a rolagem do trecho do passo. */
function Marca({
  i,
  total,
  lado,
  estado,
  progresso,
}: {
  i: number;
  total: number;
  lado: LadoDoPasso;
  estado: Estado | undefined;
  progresso: MotionValue<number>;
}) {
  const cheia = useTransform(progresso, [i / total, (i + 1) / total], [0, 1]);
  const coluna = { gridColumn: i + 2 };

  return (
    <>
      <span className="replay-dia__marca" data-lado={lado} data-estado={estado} style={coluna}>
        <motion.span className="replay-dia__marca-cheia" style={{ scaleX: cheia }} />
      </span>
      <span className="replay-dia__marca-numero" data-estado={estado} style={coluna}>
        {i + 1}
      </span>
    </>
  );
}

/**
 * O palco de "Um dia na arena" (spec 2026-10-26-pagina-replay, §5.4, Q8 e
 * Q14; plano, Tarefa B7): a tela de cada passo troca conforme a rolagem,
 * alternando jogador e dono.
 *
 * Com movimento, montado e com altura para isso (`CONSULTA_*`), o palco fica
 * preso (`position: sticky`) e a rolagem é a do navegador: os textos dos
 * passos correm ao lado (no computador) ou embaixo dele (no celular em pé),
 * um trecho por passo, e o passo cuja faixa cruza a linha de leitura é o
 * ativo (`passoAtivo` sobre o progresso do `useScroll` na lista). Nada segura
 * a rolagem nem pula passo: o texto de todos fica no fluxo, sempre à vista
 * quando chega a vez dele. O estado só muda na troca de passo (o progresso
 * fica num motion value, que também enche a marca do indicador sem render).
 *
 * Parado (no servidor, sem JavaScript, com movimento reduzido ou sem altura),
 * a mesma árvore (ADR-004) mostra os 6 passos e as 6 telas de uma vez, cada
 * tela no seu palco ao lado do texto (computador) ou logo acima dele
 * (celular), sem trecho preso: só a classe muda. O modo preso só entra com a
 * seção abaixo da janela (`useModoPresoLiberado`): a troca não desloca quem
 * chega por uma âncora ou recarrega no meio da página.
 *
 * Na árvore, os 6 textos vêm antes das 6 telas (a lista, depois o palco
 * único do modo preso; mudar a ordem quebraria o palco). Na versão parada,
 * cada tela aparece junto do passo dela, mas o leitor de tela ouve os
 * textos e depois as telas; por isso cada tela é um grupo com o nome do
 * título do passo (`aria-labelledby`), e quem a ouve sabe de qual passo ela é.
 *
 * O indicador (os 6 passos em dois trilhos, o do jogador e o do dono, com o
 * lado ativo aceso) e a luz do palco, que anda para o lado de quem age, são
 * decorativos: o texto de cada passo diz quem faz o quê.
 */
export function DiaNaArenaPalco({ passos }: { passos: readonly PassoDoPalco[] }) {
  const animar = useCanAnimate();
  const ladoALado = useSyncExternalStore(assinarLado, lerLado, noServidor);
  const emPilha = useSyncExternalStore(assinarPilha, lerPilha, noServidor);
  const raiz = useRef<HTMLDivElement>(null);
  const pedido: Modo = !animar ? "parado" : ladoALado ? "lado" : emPilha ? "pilha" : "parado";
  const liberado = useModoPresoLiberado(raiz, pedido);
  const modo: Modo = liberado ? pedido : "parado";
  const preso = modo !== "parado";

  const lista = useRef<HTMLOListElement>(null);
  const palco = useRef<HTMLDivElement>(null);
  const linhaEmPilha = useLinhaEmPilha(palco, modo === "pilha");
  const linha = modo === "pilha" ? linhaEmPilha : LINHA_DE_LEITURA.lado;
  const { scrollYProgress } = useScroll({ target: lista, offset: [`start ${linha}`, `end ${linha}`] });

  const [ativo, setAtivo] = useState(0);
  const ativoAgora = useRef(0);
  useMotionValueEvent(scrollYProgress, "change", (progresso) => {
    const i = passoAtivo(progresso, passos.length);
    if (i === ativoAgora.current) return;
    ativoAgora.current = i;
    setAtivo(i);
  });

  const estado = (i: number): Estado => (i < ativo ? "antes" : i === ativo ? "ativo" : "depois");
  const ladoAtivo = preso ? passos[ativo]?.lado : undefined;

  return (
    <div
      ref={raiz}
      className={cn(
        "replay-dia",
        preso && "replay-dia--preso",
        modo === "lado" && "replay-dia--lado",
        modo === "pilha" && "replay-dia--pilha",
      )}
    >
      {/* `role="list"`: na versão parada a lista é `display: contents`, e o
          Safari tira a semântica de lista de quem perde a caixa. */}
      <ol ref={lista} className="replay-dia__passos" role="list">
        {passos.map((passo, i) => (
          <li
            key={passo.id}
            className="replay-dia__passo"
            data-lado={passo.lado}
            data-estado={preso ? estado(i) : undefined}
            style={linhas(i, "passo")}
          >
            {/* A ordem já está na lista; o número é a sequência à vista (MASTER §10). */}
            <span className="replay-dia__numero" aria-hidden="true">
              {i + 1}
            </span>
            <div className="replay-dia__texto">{passo.texto}</div>
          </li>
        ))}
      </ol>

      <div ref={palco} className="replay-dia__palco">
        <div className="palco replay-dia__vitrine" data-lado={ladoAtivo}>
          <span className="palco__luz replay-dia__luz" aria-hidden="true" />
          {passos.map((passo, i) => (
            <div
              key={passo.id}
              className={cn("palco replay-dia__tela", passo.render && "replay-dia__tela--render")}
              role="group"
              aria-labelledby={passo.tituloId}
              data-lado={passo.lado}
              data-estado={preso ? estado(i) : undefined}
              style={linhas(i, "tela")}
            >
              <span className="palco__luz" aria-hidden="true" />
              {passo.tela}
              {passo.loop && <CartaoLoop loop={passo.loop} poster={passo.loop.poster} ativo={preso && i === ativo} />}
            </div>
          ))}
        </div>

        <div className="replay-dia__indicador" data-lado={ladoAtivo} aria-hidden="true">
          <IconeDoLado lado="jogador" />
          <IconeDoLado lado="dono" />
          <span className="replay-dia__trilho" data-lado="jogador" />
          <span className="replay-dia__trilho" data-lado="dono" />
          {passos.map((passo, i) => (
            <Marca
              key={passo.id}
              i={i}
              total={passos.length}
              lado={passo.lado}
              estado={preso ? estado(i) : undefined}
              progresso={scrollYProgress}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
