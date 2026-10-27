import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { landingContent } from "@/content/landing";
import { replayContent } from "@/content/replay";
import { REPLAY_PATH, paginaReplayAtiva } from "@/lib/paginaReplay";
import { TopBar } from "@/components/TopBar";
import { Rodape } from "@/components/sections/Rodape";
import { Topo } from "@/components/replay/Topo";
import { JeitoDeHoje } from "@/components/replay/JeitoDeHoje";
import { Pacote } from "@/components/replay/Pacote";
import { Vantagens } from "@/components/replay/Vantagens";
import { Tecnologia } from "@/components/replay/Tecnologia";
import { Piloto } from "@/components/replay/Piloto";
import { Duvidas } from "@/components/replay/Duvidas";
import { Chamada } from "@/components/replay/Chamada";
import { UmVideoPorVez } from "@/components/replay/UmVideoPorVez";

const { seo } = replayContent;

/**
 * Metadados da página (docs/landing-copy.md §10.10). O `openGraph` vai
 * completo: o Next troca o do layout inteiro em vez de mesclar, e sem o
 * `url`, o `siteName` e o resto, o link compartilhado no WhatsApp mostraria o
 * texto e o `og:url` da home. A imagem de compartilhamento é a do site
 * (src/app/opengraph-image.tsx), até a página ter uma própria.
 */
export const metadata: Metadata = {
  title: seo.title,
  description: seo.description,
  alternates: {
    canonical: REPLAY_PATH,
  },
  openGraph: {
    url: REPLAY_PATH,
    siteName: landingContent.seo.ogSiteName,
    title: seo.ogTitle,
    description: seo.ogDescription,
    locale: "pt_BR",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: seo.ogTitle,
    description: seo.ogDescription,
  },
};

/**
 * Página de vendas do replay para o dono da quadra
 * (docs/superpowers/specs/2026-10-26-pagina-replay-design.md). Atrás da chave
 * `paginaReplayAtiva()`: desligada, responde 404.
 *
 * As seções seguem a ordem da spec §5, escuras para mostrar e claras para ler
 * (MASTER §2). A barra do topo e o rodapé são os do site; a barra leva de
 * volta à landing (`/#…`), e o WhatsApp dela, como todo WhatsApp da página,
 * leva a mensagem do piloto (Q2).
 */
export default function ReplayPage() {
  if (!paginaReplayAtiva()) notFound();

  return (
    <>
      <TopBar base="/" linkReplay={REPLAY_PATH} mensagemWhatsApp={landingContent.whatsappMessages.replay} />
      <main id="conteudo-principal">
        <Topo />
        <JeitoDeHoje />
        <Pacote />
        {/* 4. "Um dia na arena" (spec §5.4): a sequência guiada pela rolagem, Tarefa B7. */}
        <Vantagens />
        <Tecnologia />
        <Piloto />
        <Duvidas />
        <Chamada />
      </main>
      <Rodape />
      <UmVideoPorVez />
    </>
  );
}
