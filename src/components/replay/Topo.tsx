import { landingContent } from "@/content/landing";
import { catalogoUi } from "@/content/catalogo";
import { replayContent } from "@/content/replay";
import { WhatsAppButton } from "@/components/WhatsAppButton";
import { VideoDemo } from "@/components/ui/VideoDemo";
import { TextoDoVideo } from "@/components/catalogo/ConteudoProduto";

const { name, video, cta } = landingContent.produtos.replay;

/** "Assistir ao vídeo: Replay para quadras (52 s)", o mesmo nome do botão do catálogo. */
const ROTULO_ASSISTIR = catalogoUi.assistir.replace("{nome}", name).replace("{duração}", video.durationLabel);

/** O espaço do pôster na tela: a coluna da direita a partir de 1024 px; abaixo, a largura toda. */
const TAMANHOS_VIDEO = "(min-width: 1024px) 620px, 100vw";

/**
 * Topo da página do replay (spec §5.1; docs/landing-copy.md §10.1): a
 * promessa, o botão do piloto (WhatsApp com a mensagem do piloto) e, ao lado
 * (embaixo no celular), o vídeo do replay num palco (MASTER §8.13), com o selo
 * de ilustração, a legenda e a descrição em texto.
 *
 * O vídeo é o do catálogo (`VideoDemo`): só o pôster até o clique; nada do
 * vídeo carrega antes. Um vídeo por vez: `UmVideoPorVez`, na página. O texto
 * não tem animação de entrada (MASTER §6: o H1 não espera); a luz do palco
 * acende no carregamento, só com movimento (globals.css).
 *
 * `data-hides-fab`: o topo já mostra o WhatsApp, e o botão flutuante some
 * sobre ele (MASTER §8.12).
 */
export function Topo() {
  const { sobretitulo, titulo, subtitulo, ctaNota } = replayContent.topo;

  return (
    <section className="replay-topo surface-space" aria-labelledby="replay-titulo" data-hides-fab="">
      <div className="container replay-topo__grade">
        <div className="replay-topo__texto">
          <p className="replay-topo__sobretitulo">{sobretitulo}</p>
          <h1 id="replay-titulo" className="display replay-topo__titulo">
            {titulo}
          </h1>
          <p className="lead replay-topo__subtitulo">{subtitulo}</p>
          <div className="replay-topo__acao">
            <WhatsAppButton message={landingContent.whatsappMessages.replay} className="replay-cta">
              {cta}
            </WhatsAppButton>
            <p className="replay-topo__nota">{ctaNota}</p>
          </div>
        </div>

        <div className="replay-topo__midia">
          <div className="palco replay-topo__palco">
            <span className="palco__luz" aria-hidden="true" />
            <div className="replay-topo__tela">
              <VideoDemo video={video} playLabel={ROTULO_ASSISTIR} sizes={TAMANHOS_VIDEO} />
            </div>
            <p className="selo selo--ilustracao">{replayContent.selos.ilustracao}</p>
          </div>
          <TextoDoVideo video={video} />
        </div>
      </div>
    </section>
  );
}
