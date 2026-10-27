import { landingContent } from "@/content/landing";
import { CATALOGO, type ItemCatalogo } from "@/content/catalogo";
import { Reveal } from "@/components/motion/Reveal";
import { CatalogoInterativo } from "@/components/catalogo/CatalogoInterativo";
import { REPLAY_PATH, paginaReplayAtiva } from "@/lib/paginaReplay";

/**
 * O catálogo com o replay apontando para a página dele (spec
 * 2026-10-26-pagina-replay, Q19): o "Quero saber mais" e o link da página
 * levam a `/replay`. Montado uma vez só, para a lista ser estável
 * (o useCatalogo refaz os ouvintes quando ela troca).
 */
const CATALOGO_COM_PAGINA_REPLAY: readonly ItemCatalogo[] = CATALOGO.map((item) =>
  item.slug === "replay" ? { ...item, siteUrl: REPLAY_PATH } : item,
);

/**
 * A seção #produtos (spec 2026-10-16): o título e a introdução da v2.2
 * (§5.3) e o catálogo em coverflow. Cada cartão leva o `id` do produto
 * (`#replay`, `#rota-de-vendas`, ...), a âncora do link direto (§3.4).
 *
 * Com a chave da página do replay ligada (`paginaReplayAtiva()`, lida no
 * servidor), o item do replay ganha o endereço `/replay`; desligada, ele
 * segue sem página e o "Quero saber mais" vai ao formulário (spec §8).
 */
export function Catalogo() {
  const { title, intro } = landingContent.produtos;
  const itens = paginaReplayAtiva() ? CATALOGO_COM_PAGINA_REPLAY : CATALOGO;

  return (
    <section id="produtos" className="section surface-space catalogo-secao" aria-labelledby="produtos-title">
      <div className="container">
        <Reveal className="section-head">
          <h2 id="produtos-title" className="section-title">
            {title}
          </h2>
          <p className="lead">{intro}</p>
        </Reveal>
        <CatalogoInterativo itens={itens} />
      </div>
    </section>
  );
}
