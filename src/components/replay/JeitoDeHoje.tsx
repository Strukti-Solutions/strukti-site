import { replayContent } from "@/content/replay";
import { Reveal, RevealStaggerList, RevealStaggerItem } from "@/components/motion/Reveal";

/**
 * "O jeito de hoje" (spec §5.2; docs/landing-copy.md §10.2): as dores do dono,
 * no papel (para ler), em título fixo + lista (MASTER §5.2). As dores entram
 * uma a uma ao rolar; cada uma leva um traço cinza, que em "O que muda para
 * você" volta na cor de ação. Não são sequência: sem número (MASTER §10).
 */
export function JeitoDeHoje() {
  const { titulo, itens } = replayContent.jeitoDeHoje;

  return (
    <section id="jeito-de-hoje" className="section surface-paper" aria-labelledby="jeito-de-hoje-titulo">
      <div className="container">
        <div className="split">
          <Reveal className="split__aside">
            <h2 id="jeito-de-hoje-titulo" className="section-title">
              {titulo}
            </h2>
          </Reveal>
          <RevealStaggerList className="replay-hoje">
            {itens.map((item) => (
              <RevealStaggerItem key={item} className="replay-hoje__item">
                {item}
              </RevealStaggerItem>
            ))}
          </RevealStaggerList>
        </div>
      </div>
    </section>
  );
}
