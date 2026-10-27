import { landingContent } from "@/content/landing";
import { replayContent } from "@/content/replay";
import { Reveal } from "@/components/motion/Reveal";
import { WhatsAppButton } from "@/components/WhatsAppButton";
import { FormularioContato } from "@/components/sections/Contato";

/**
 * Chamada final (spec §5.9; docs/landing-copy.md §10.9): o WhatsApp do
 * piloto em destaque e, ao lado (embaixo no celular), o formulário da
 * landing com o assunto "replay" já marcado (Q2), sem o título e a introdução
 * do Contato: o título desta chamada faz esse papel. Por último, o link
 * discreto para o site de reservas (o lado do jogador; Q19: o link para o
 * app fica só aqui).
 *
 * `data-hides-fab`: a seção tem dois caminhos para o WhatsApp, e o botão
 * flutuante some sobre ela (MASTER §8.12).
 */
export function Chamada() {
  const { titulo, texto, formIntro, linkApp } = replayContent.chamada;
  const mensagem = landingContent.whatsappMessages.replay;

  return (
    <section
      id="chamada"
      className="section section--seam surface-paper"
      aria-labelledby="chamada-titulo"
      data-hides-fab=""
    >
      <div className="container">
        <div className="replay-chamada">
          <Reveal className="replay-chamada__texto">
            <h2 id="chamada-titulo" className="section-title">
              {titulo}
            </h2>
            <p className="lead">{texto}</p>
            <WhatsAppButton message={mensagem} className="replay-cta">
              {landingContent.produtos.replay.cta}
            </WhatsAppButton>
          </Reveal>

          <Reveal className="replay-chamada__form">
            <p className="body-muted replay-chamada__form-intro">{formIntro}</p>
            <FormularioContato interesseInicial="replay" mensagemWhatsApp={mensagem} />
          </Reveal>

          <p className="replay-chamada__app">
            <a href={replayContent.appUrl}>{linkApp}</a>
          </p>
        </div>
      </div>
    </section>
  );
}
