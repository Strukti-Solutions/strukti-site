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

/**
 * O modo do palco: parado (a versão completa, sem trecho preso), preso lado
 * a lado ou preso em pilha.
 */
export type Modo = "parado" | "lado" | "pilha";

/** Um passo de "Um dia na arena", com o texto e a tela já montados no servidor. */
export interface PassoDoPalco {
  id: string;
  /** Quem age; `null` num passo que não acende nenhum lado ("O jogo acontece"). */
  lado: LadoDoPasso | null;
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
 * O passo ativo depois de uma mudança do progresso, com uma folga para quem
 * sobe (em fração de um passo). Descendo, o passo seguinte vira o ativo
 * quando o topo dele cruza a linha de leitura (`passoAtivo`); subindo, o
 * anterior só volta a ser o ativo quando o topo do passo que era o ativo
 * desce `folga` passo abaixo da linha (sem folga, assim que ele desce da
 * linha). Em pilha, a folga de quase meio passo leva a troca de quem sobe
 * para quando o passo anterior enche a faixa de leitura embaixo do palco,
 * com o título à vista, como na troca de quem desce (sem ela, o título do
 * passo que voltava a ser o ativo ficava atrás do palco: revisão da B7). No
 * meio da folga, nada troca, e ir e voltar um pouco perto da linha não pisca
 * o palco.
 */
export function proximoPassoAtivo(atual: number, progresso: number, total: number, folga = 0): number {
  const descendo = passoAtivo(progresso, total);
  const subindo = passoAtivo(progresso + folga / total, total);
  if (atual < descendo) return descendo;
  if (atual > subindo) return subindo;
  return atual;
}

/**
 * Onde o palco prende (o resto fica parado, como sem JavaScript): com
 * JavaScript (`scripting: enabled`), com movimento e com pelo menos 600 px
 * de altura, lado a lado a partir de 1024 px e em pilha (no celular ou no
 * tablet em pé, a tela em cima e o texto embaixo) abaixo disso. Mais baixo
 * (celular deitado, zoom de 200% a 400%), o palco preso comeria a leitura ou
 * a tela ficaria pequena demais: fica a versão parada.
 *
 * Em pilha, só com o toque como ponteiro principal (`pointer: coarse`). Cada
 * passo tem só a faixa embaixo do palco (uns 370 a 390 px a 768 × 1024 e a
 * 960 × 1080), e o Page Down e o Espaço rolam ~0,875 da janela: numa janela
 * estreita com mouse e teclado (a janela do Windows na metade da tela,
 * 1440 × 900 com zoom de 150%), cada tecla pulava um passo, e o texto dele
 * passava escondido sob o palco (revisão da B7). Ali fica a versão parada,
 * que é completa.
 *
 * São as mesmas strings dos blocos `@media` do modo preso em globals.css
 * ("Um dia na arena"; o teste confere): o layout de cada modo é o do CSS,
 * já na 1ª pintura, e o componente lê as mesmas consultas para saber o modo
 * em que está. Num navegador sem o recurso `scripting`, a consulta não casa
 * nem no CSS nem aqui: fica a versão parada.
 */
export const CONSULTA_LADO_A_LADO =
  "(scripting: enabled) and (prefers-reduced-motion: no-preference) and (min-width: 1024px) and (min-height: 600px)";
export const CONSULTA_EM_PILHA =
  "(scripting: enabled) and (prefers-reduced-motion: no-preference) and (max-width: 1023.98px) and (min-height: 600px) and (pointer: coarse)";

/**
 * A linha de leitura (o ponto da janela em que um passo vira o ativo), para
 * o `offset` do `useScroll`: no meio da janela lado a lado (o palco fica
 * centrado); em pilha, no meio da faixa de leitura embaixo do palco, medida
 * no navegador (`useLinhaEmPilha`); antes da medida, ~80% da altura.
 */
const LINHA_DE_LEITURA = { lado: "50%", pilha: "80%" } as const;

/**
 * A folga de quem sobe (`proximoPassoAtivo`): lado a lado, nenhuma (a coluna
 * de texto tem a janela toda, e o texto do passo que volta já está à vista);
 * em pilha, quase meio passo (a metade da faixa de leitura que fica embaixo
 * da linha). Com meio passo exato, a troca caía no meio da vez do passo
 * anterior, com o limite do lado de quem desce: ali, com o texto dele
 * inteiro à vista, ainda aparecia a tela do passo seguinte, e a rolagem e a
 * linha de leitura arredondadas em px decidiam o lado (revisão da B8). Com
 * 0,48, quem sobe troca ~6 px antes do meio da vez (a 390 × 844 e a
 * 360 × 640), e no meio da vez o passo já é o ativo.
 */
const FOLGA_DE_QUEM_SOBE: Record<Modo, number> = { parado: 0, lado: 0, pilha: 0.48 };

type Linha = `${number}%` | `${number}px`;

/**
 * Em pilha, a linha de leitura no meio da faixa entre o pé do palco preso
 * (o `top` dele mais a altura) e o pé da janela, em px. A altura do palco
 * depende da janela (--dia-palco-h, globals.css), e uma porcentagem fixa
 * erra o meio da faixa de um celular para outro: a 80%, o título do passo
 * ficava sob o palco a 390 × 844 e o fim do texto, sob o botão do WhatsApp
 * a 360 × 640. No meio da faixa, quando o passo está no meio da vez dele, o
 * texto todo fica à vista entre o palco e o botão (a faixa tem altura para
 * isso: globals.css, bloco do modo em pilha). Mede de novo a cada resize
 * (girar o celular, a barra do navegador que some ou volta).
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

/**
 * A coluna da marca e do número do 1º passo no indicador: as duas primeiras
 * são o desenho e o rótulo de cada trilho (globals.css).
 */
const COLUNA_DA_1A_MARCA = 3;

/**
 * A marca de um passo no trilho do lado dele (sem lado, entre os dois
 * trilhos): enche com a rolagem do trecho do passo.
 */
function Marca({
  i,
  total,
  lado,
  estado,
  progresso,
}: {
  i: number;
  total: number;
  lado: LadoDoPasso | null;
  estado: Estado | undefined;
  progresso: MotionValue<number>;
}) {
  const cheia = useTransform(progresso, [i / total, (i + 1) / total], [0, 1]);
  const coluna = { gridColumn: i + COLUNA_DA_1A_MARCA };

  return (
    <>
      <span className="replay-dia__marca" data-lado={lado ?? undefined} data-estado={estado} style={coluna}>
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
 * Com JavaScript, movimento e altura para isso (`CONSULTA_*`), o palco fica
 * preso (`position: sticky`) e a rolagem é a do navegador: os textos dos
 * passos correm ao lado (no computador) ou embaixo dele (no celular ou no
 * tablet em pé, com toque), um trecho por passo, e o passo cuja faixa cruza a
 * linha de leitura é o ativo (`passoAtivo` sobre o progresso do `useScroll`
 * na lista; em pilha, com uma folga para quem sobe, `proximoPassoAtivo`).
 * Nada segura a rolagem nem pula passo: o texto de todos fica no fluxo,
 * sempre à vista quando chega a vez dele. Só o Page Down e o Espaço rolam
 * mais que um passo: lado a lado, a tela de um passo pode passar sem
 * aparecer (o texto fica à vista na coluna); em pilha, o texto passaria sob
 * o palco, e por isso a pilha é só com toque (`CONSULTA_EM_PILHA`; o tablet
 * em pé com toque e teclado é o limite conhecido, aceito pelo Thiago em
 * 27/10/2026). O estado só muda na troca de passo (o progresso fica num
 * motion value, que também enche a marca do indicador sem render).
 *
 * O layout de cada modo é o do CSS (globals.css, "Um dia na arena"), pelas
 * mesmas consultas, e nasce na 1ª pintura, antes da hidratação (decisão do
 * Thiago de 27/10/2026): quem recarrega no meio da seção ou chega por uma
 * âncora acha o mesmo layout de antes, e o navegador repõe a rolagem sozinho,
 * no mesmo passo. O componente lê as mesmas consultas (`data-modo`, só nos
 * modos presos) e, depois de montar (ADR-004), marca o passo ativo
 * (`data-estado`), o lado de quem age e o loop do botão; até lá, o CSS
 * mostra a 1ª tela. Se o JavaScript não chegar a rodar com ele ligado (o
 * arquivo não carrega), fica a 1ª tela no palco, com o texto dos 6 passos.
 *
 * Fora das consultas (sem JavaScript, num navegador sem o recurso
 * `scripting`, com movimento reduzido, sem altura ou numa janela estreita com
 * mouse e teclado), a mesma árvore (ADR-004) mostra os 6 passos e as 6 telas
 * de uma vez, cada tela no seu palco ao lado do texto (computador) ou logo
 * acima dele (celular), sem trecho preso.
 *
 * Na árvore, os 6 textos vêm antes das 6 telas (a lista, depois o palco
 * único do modo preso; mudar a ordem quebraria o palco). Na versão parada,
 * cada tela aparece junto do passo dela, mas o leitor de tela ouve os
 * textos e depois as telas; por isso cada tela é um grupo com o nome do
 * título do passo (`aria-labelledby`), e quem a ouve sabe de qual passo ela é.
 *
 * O indicador (os 6 passos em dois trilhos, o do jogador e o do dono, com os
 * rótulos aprovados e o lado ativo aceso) e a luz do palco, que anda para o
 * lado de quem age, são decorativos: o texto de cada passo diz quem faz o
 * quê. Num passo sem lado ("O jogo acontece"), nenhum lado acende.
 */
export function DiaNaArenaPalco({
  passos,
  lados,
}: {
  passos: readonly PassoDoPalco[];
  /** Os rótulos dos dois trilhos do indicador (docs/landing-copy.md §10.4). */
  lados: Readonly<Record<LadoDoPasso, string>>;
}) {
  const animar = useCanAnimate();
  const ladoALado = useSyncExternalStore(assinarLado, lerLado, noServidor);
  const emPilha = useSyncExternalStore(assinarPilha, lerPilha, noServidor);
  const modo: Modo = !animar ? "parado" : ladoALado ? "lado" : emPilha ? "pilha" : "parado";
  const preso = modo !== "parado";

  const lista = useRef<HTMLOListElement>(null);
  const palco = useRef<HTMLDivElement>(null);
  const linhaEmPilha = useLinhaEmPilha(palco, modo === "pilha");
  const linha = modo === "pilha" ? linhaEmPilha : LINHA_DE_LEITURA.lado;
  const { scrollYProgress } = useScroll({ target: lista, offset: [`start ${linha}`, `end ${linha}`] });

  const [ativo, setAtivo] = useState(0);
  const ativoAgora = useRef(0);
  useMotionValueEvent(scrollYProgress, "change", (progresso) => {
    const i = proximoPassoAtivo(ativoAgora.current, progresso, passos.length, FOLGA_DE_QUEM_SOBE[modo]);
    if (i === ativoAgora.current) return;
    ativoAgora.current = i;
    setAtivo(i);
  });

  const estado = (i: number): Estado => (i < ativo ? "antes" : i === ativo ? "ativo" : "depois");
  const ladoAtivo = (preso && passos[ativo]?.lado) || undefined;

  return (
    <div className="replay-dia" data-modo={preso ? modo : undefined}>
      {/* `role="list"`: na versão parada a lista é `display: contents`, e o
          Safari tira a semântica de lista de quem perde a caixa. */}
      <ol ref={lista} className="replay-dia__passos" role="list">
        {passos.map((passo, i) => (
          <li
            key={passo.id}
            className="replay-dia__passo"
            data-lado={passo.lado ?? undefined}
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
          {/* A luz vem antes das telas: o CSS mostra a 1ª tela, logo depois
              dela, enquanto o JavaScript não marca o passo ativo. */}
          <span className="palco__luz replay-dia__luz" aria-hidden="true" />
          {passos.map((passo, i) => (
            <div
              key={passo.id}
              className={cn("palco replay-dia__tela", passo.render && "replay-dia__tela--render")}
              role="group"
              aria-labelledby={passo.tituloId}
              data-lado={passo.lado ?? undefined}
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
          <span className="replay-dia__rotulo" data-lado="jogador">
            {lados.jogador}
          </span>
          <span className="replay-dia__rotulo" data-lado="dono">
            {lados.dono}
          </span>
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
