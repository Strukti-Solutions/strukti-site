import { replayContent } from "@/content/replay";
import { Reveal, RevealStaggerList, RevealStaggerItem } from "@/components/motion/Reveal";
import { ListaMarcada } from "./ListaMarcada";

/**
 * "O que tem por trás" (spec §5.6 e §6.3; docs/landing-copy.md §10.6): a
 * tecnologia em linguagem de dono, no escuro. Os 5 itens são uma parede
 * (MASTER §5.5) que entra em sequência, do botão ao pagamento: na fileira de
 * cima o que fica na arena (o botão, a câmera e o Wi-Fi), na de baixo o que
 * fica na internet (a nuvem e o pagamento), como diz a introdução. Os
 * detalhes técnicos ficam num bloco recolhido (`<details>`, como as dúvidas,
 * MASTER §8.10).
 */
export function Tecnologia() {
  const { titulo, intro, itens, detalhesRotulo, detalhes } = replayContent.tecnologia;

  return (
    <section id="tecnologia" className="section surface-space" aria-labelledby="tecnologia-titulo">
      <div className="container">
        <Reveal className="section-head">
          <h2 id="tecnologia-titulo" className="section-title">
            {titulo}
          </h2>
          <p className="lead">{intro}</p>
        </Reveal>

        <RevealStaggerList className="wall replay-tec">
          {itens.map((item) => (
            <RevealStaggerItem key={item.titulo} className="block replay-tec__item">
              <h3 className="block-title">{item.titulo}</h3>
              <p className="body-muted">{item.texto}</p>
            </RevealStaggerItem>
          ))}
        </RevealStaggerList>

        <Reveal className="wall replay-tec__detalhes">
          <details className="faq__item">
            <summary>
              {detalhesRotulo}
              <span className="faq__plus" aria-hidden="true" />
            </summary>
            <ListaMarcada itens={detalhes} className="replay-tec__lista" />
          </details>
        </Reveal>
      </div>
    </section>
  );
}
