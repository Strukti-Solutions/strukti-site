import { replayContent } from "@/content/replay";
import { Reveal } from "@/components/motion/Reveal";

/**
 * "Dúvidas de quem tem quadra" (spec §5.8; docs/landing-copy.md §10.8): o
 * acordeão das dúvidas da landing (Faq.tsx, MASTER §8.10), em título fixo +
 * lista. Sem a chamada do WhatsApp da landing: a chamada final vem logo
 * depois.
 */
export function Duvidas() {
  const { titulo, itens } = replayContent.duvidas;

  return (
    <section id="duvidas" className="section section--seam surface-paper" aria-labelledby="duvidas-titulo">
      <div className="container">
        <div className="split">
          <Reveal className="split__aside">
            <h2 id="duvidas-titulo" className="section-title">
              {titulo}
            </h2>
          </Reveal>
          <Reveal>
            <div className="wall">
              {itens.map((item) => (
                <details key={item.pergunta} className="faq__item">
                  <summary>
                    {item.pergunta}
                    <span className="faq__plus" aria-hidden="true" />
                  </summary>
                  <p className="faq__answer">{item.resposta}</p>
                </details>
              ))}
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
