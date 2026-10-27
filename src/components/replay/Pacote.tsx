import { CATALOGO } from "@/content/catalogo";
import { replayContent } from "@/content/replay";
import { Reveal, RevealStaggerList, RevealStaggerItem } from "@/components/motion/Reveal";
import { ListaMarcada } from "./ListaMarcada";
import { TelaPrint } from "./TelaPrint";

/** A arte do botão do replay no catálogo (`public/catalogo/replay/cartao*`): o render, ilustração. */
const ARTE_BOTAO = CATALOGO.find((item) => item.slug === "replay")!.arte.base;
const TAMANHOS_ARTE = "(min-width: 768px) 560px, 100vw";

/**
 * "O pacote" (spec §5.3; docs/landing-copy.md §10.3): os dois lados num
 * quadro só, no escuro (para mostrar). Os dois lados e a frase que os liga
 * formam uma parede (MASTER §5.5): a junta de 3 px diz que são um conjunto.
 * Em cada lado, uma vitrine (palco, §8.13): a tela do painel com os horários
 * e preços (print real, §10.11) e o render do botão, com o selo de
 * ilustração. O render é decorativo: o 1º item do replay diz o que ele
 * mostra.
 */
export function Pacote() {
  const { titulo, intro, arena, replay, liga } = replayContent.pacote;

  return (
    <section id="pacote" className="section surface-space" aria-labelledby="pacote-titulo">
      <div className="container">
        <Reveal className="section-head">
          <h2 id="pacote-titulo" className="section-title">
            {titulo}
          </h2>
          <p className="lead">{intro}</p>
        </Reveal>

        <div className="replay-pacote">
          <RevealStaggerList className="replay-pacote__lados">
            <RevealStaggerItem className="replay-pacote__lado">
              <div className="palco replay-pacote__vitrine">
                <span className="palco__luz" aria-hidden="true" />
                <TelaPrint nome="painel-horarios" moldura="computador" />
              </div>
              <h3 className="block-title">{arena.titulo}</h3>
              <ListaMarcada itens={arena.itens} />
            </RevealStaggerItem>

            <RevealStaggerItem className="replay-pacote__lado">
              <div className="palco replay-pacote__vitrine replay-pacote__botao">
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
              </div>
              <h3 className="block-title">{replay.titulo}</h3>
              <ListaMarcada itens={replay.itens} />
            </RevealStaggerItem>
          </RevealStaggerList>

          <Reveal className="replay-pacote__liga">
            <p>{liga}</p>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
