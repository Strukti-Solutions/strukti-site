import { replayContent } from "@/content/replay";
import { Reveal, RevealStaggerList, RevealStaggerItem } from "@/components/motion/Reveal";
import { ListaMarcada } from "./ListaMarcada";

/**
 * "O piloto" (spec §5.7; docs/landing-copy.md §10.7), no papel: o que a
 * Strukti faz e o que o dono faz, lado a lado numa parede (MASTER §5.5), e o
 * fecho com as condições (Q18: "a gente combina na conversa").
 */
export function Piloto() {
  const { titulo, intro, strukti, dono, condicoes } = replayContent.piloto;

  return (
    <section id="piloto" className="section surface-paper" aria-labelledby="piloto-titulo">
      <div className="container">
        <Reveal className="section-head">
          <h2 id="piloto-titulo" className="section-title">
            {titulo}
          </h2>
          <p className="lead">{intro}</p>
        </Reveal>

        <RevealStaggerList className="wall wall--2 replay-piloto">
          {[strukti, dono].map((lado) => (
            <RevealStaggerItem key={lado.titulo} className="block">
              <h3 className="block-title">{lado.titulo}</h3>
              <ListaMarcada itens={lado.itens} />
            </RevealStaggerItem>
          ))}
        </RevealStaggerList>

        <Reveal>
          <p className="replay-piloto__condicoes">{condicoes}</p>
        </Reveal>
      </div>
    </section>
  );
}
