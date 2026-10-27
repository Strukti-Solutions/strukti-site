import { replayContent } from "@/content/replay";
import { Reveal, RevealStaggerList, RevealStaggerItem } from "@/components/motion/Reveal";
import { TelaPrint } from "./TelaPrint";

/**
 * "O que muda para você" (spec §5.5; docs/landing-copy.md §10.5): as
 * vantagens, sempre contra o jeito de hoje, no papel. Título fixo + lista
 * (MASTER §5.2); no lado fixo, as duas telas do jogador que provam as duas
 * primeiras (a busca, com os horários à vista, e o pagamento na reserva;
 * §10.11 deixa o lugar delas com quem constrói). O traço de cada vantagem é
 * o das dores de "O jeito de hoje", na cor de ação.
 *
 * Abaixo de 1024 px (uma coluna só), as telas vão para depois da lista: quem
 * chega à seção lê o título e as vantagens primeiro (globals.css,
 * `.replay-vantagens__lado`). A partir de 1024, o lado fixo leva o título e
 * as telas juntos.
 */
export function Vantagens() {
  const { titulo, itens } = replayContent.vantagens;

  return (
    <section id="vantagens" className="section surface-paper" aria-labelledby="vantagens-titulo">
      <div className="container">
        <div className="split">
          <Reveal className="split__aside replay-vantagens__lado">
            <h2 id="vantagens-titulo" className="section-title">
              {titulo}
            </h2>
            <div className="replay-vantagens__telas">
              <TelaPrint nome="busca" moldura="celular" />
              <TelaPrint nome="pagamento" moldura="celular" />
            </div>
          </Reveal>
          <RevealStaggerList className="replay-vantagens">
            {itens.map((item) => (
              <RevealStaggerItem key={item.titulo} className="replay-vantagens__item">
                <h3 className="block-title">{item.titulo}</h3>
                <p className="body-muted">{item.texto}</p>
              </RevealStaggerItem>
            ))}
          </RevealStaggerList>
        </div>
      </div>
    </section>
  );
}
