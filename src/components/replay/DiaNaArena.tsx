import { CATALOGO } from "@/content/catalogo";
import { replayContent, type PassoDia, type TelaPrintNome } from "@/content/replay";
import { Reveal } from "@/components/motion/Reveal";
import { TelaPrint, type MolduraTela } from "./TelaPrint";
import { DiaNaArenaPalco, type LadoDoPasso } from "./DiaNaArenaPalco";

/** A arte do botão do replay no catálogo (`public/catalogo/replay/cartao*`), o render e o loop dela: ilustração. */
const { base: ARTE_BOTAO, loop: LOOP_BOTAO } = CATALOGO.find((item) => item.slug === "replay")!.arte;
/** O render cobre o palco: a coluna da direita a partir de 1024 px; abaixo, a largura toda. */
const TAMANHOS_ARTE = "(min-width: 1024px) 640px, 100vw";

/**
 * Quem age em cada passo (spec Q14: alternando jogador e dono; as fontes de
 * cada passo nas notas de docs/landing-copy.md §10.4). "O jogo acontece" é
 * do dono: a tela é a folha do QR, que ele imprime pelo painel, e a nota de
 * §10.4 dá ao passo a fonte Dono ("imprime a folha com o QR da arena"). No
 * texto, quem lê o QR é o jogador que espera; a revisão da B7 (27/10/2026)
 * deixou para o Thiago confirmar se o passo fica do dono, vira do jogador ou
 * fica sem lado aceso (pergunta registrada no plano, Tarefa B9).
 */
const LADO: Record<PassoDia["id"], LadoDoPasso> = {
  reserva: "jogador",
  agenda: "dono",
  jogo: "dono",
  botao: "jogador",
  lance: "jogador",
  painel: "dono",
};

/**
 * A moldura de cada print (§10.11): o celular nas telas do jogador; o
 * computador no painel e na folha. O `painel-agenda` é "computador e
 * celular" na §10.11; o print dele está pendente (Q25), e a variante de
 * celular (no celular em pé e na coluna única parada) entra com ele, quando
 * a B5 refizer a agenda (pendência registrada no plano, Tarefa B5).
 */
const MOLDURA: Record<TelaPrintNome, MolduraTela> = {
  busca: "celular",
  arena: "celular",
  pagamento: "celular",
  "minhas-reservas-lance": "celular",
  "painel-agenda": "computador",
  "painel-horarios": "computador",
  "painel-camera-lances": "computador",
  "folha-qr": "computador",
};

/**
 * A tela de um passo: o print real ou, no passo do botão, o render (o
 * quadro 0 do loop), decorativo (alternativo vazio: o texto do passo diz o
 * que ele mostra), com o selo "Ilustração do conceito" à vista (§10.4, nota
 * para o Dev).
 */
function TelaDoPasso({ tela }: { tela: PassoDia["tela"] }) {
  if (tela === null) return null;
  if (tela !== "botao") return <TelaPrint nome={tela} moldura={MOLDURA[tela]} />;

  return (
    <>
      <picture>
        <source
          type="image/avif"
          srcSet={`${ARTE_BOTAO}-480.avif 480w, ${ARTE_BOTAO}.avif 800w`}
          sizes={TAMANHOS_ARTE}
        />
        <img
          src={`${ARTE_BOTAO}-480.jpg`}
          srcSet={`${ARTE_BOTAO}-480.jpg 480w, ${ARTE_BOTAO}.jpg 800w`}
          sizes={TAMANHOS_ARTE}
          width={800}
          height={1200}
          alt=""
          loading="lazy"
          decoding="async"
        />
      </picture>
      <p className="selo selo--ilustracao">{replayContent.selos.ilustracao}</p>
    </>
  );
}

/**
 * "Um dia na arena" (spec §5.4; docs/landing-copy.md §10.4): uma reserva do
 * começo ao fim, alternando jogador e dono, no escuro (para mostrar). O
 * título, a introdução e o título e o texto dos 6 passos saem daqui, inteiros
 * no HTML do servidor (Review Focus 3); a troca das telas com a rolagem é do
 * `DiaNaArenaPalco` (cliente), que recebe o texto e a tela de cada passo já
 * montados.
 */
export function DiaNaArena() {
  const { titulo, intro, passos } = replayContent.diaNaArena;

  return (
    <section id="dia-na-arena" className="section surface-space" aria-labelledby="dia-titulo">
      <div className="container">
        <Reveal className="section-head">
          <h2 id="dia-titulo" className="section-title">
            {titulo}
          </h2>
          <p className="lead">{intro}</p>
        </Reveal>

        <DiaNaArenaPalco
          passos={passos.map((passo) => ({
            id: passo.id,
            lado: LADO[passo.id],
            tituloId: `dia-passo-${passo.id}`,
            texto: (
              <>
                <h3 id={`dia-passo-${passo.id}`} className="block-title">
                  {passo.titulo}
                </h3>
                <p className="body-muted">{passo.texto}</p>
              </>
            ),
            tela: <TelaDoPasso tela={passo.tela} />,
            render: passo.tela === "botao",
            // O pôster é o AVIF de 800 px que a <picture> do render já baixou
            // (o mesmo quadro 0): sem um JPG a mais só para o pôster.
            loop:
              passo.tela === "botao" && LOOP_BOTAO ? { ...LOOP_BOTAO, poster: `${ARTE_BOTAO}.avif` } : undefined,
          }))}
        />
      </div>
    </section>
  );
}
