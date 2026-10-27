import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { landingContent } from "@/content/landing";
import { REPLAY_PATH, paginaReplayAtiva } from "@/lib/paginaReplay";

/**
 * Página de vendas do replay para o dono da quadra
 * (docs/superpowers/specs/2026-10-26-pagina-replay-design.md). Atrás da chave
 * `paginaReplayAtiva()`: desligada, responde 404.
 *
 * Esqueleto: o título e o <h1> são provisórios, até o texto aprovado
 * (docs/landing-copy.md §10) virar `replayContent` e as seções entrarem.
 */
export const metadata: Metadata = {
  title: `${landingContent.produtos.replay.name} | ${landingContent.seo.ogSiteName}`,
  alternates: {
    canonical: REPLAY_PATH,
  },
};

export default function ReplayPage() {
  if (!paginaReplayAtiva()) notFound();

  return (
    <main id="conteudo-principal" className="section surface-paper">
      <div className="container">
        <h1 className="section-title">{landingContent.produtos.replay.name}</h1>
      </div>
    </main>
  );
}
