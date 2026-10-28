import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { landingContent } from "@/content/landing";
import { replayContent } from "@/content/replay";
import { REPLAY_PATH, paginaReplayAtiva } from "@/lib/paginaReplay";
import { IMAGEM_COMPARTILHAMENTO } from "@/lib/imagemCompartilhamento";
import { TopBar } from "@/components/TopBar";
import { Rodape } from "@/components/sections/Rodape";
import { Topo } from "@/components/replay/Topo";
import { JeitoDeHoje } from "@/components/replay/JeitoDeHoje";
import { Pacote } from "@/components/replay/Pacote";
import { DiaNaArena } from "@/components/replay/DiaNaArena";
import { Vantagens } from "@/components/replay/Vantagens";
import { Tecnologia } from "@/components/replay/Tecnologia";
import { Piloto } from "@/components/replay/Piloto";
import { Duvidas } from "@/components/replay/Duvidas";
import { Chamada } from "@/components/replay/Chamada";
import { UmVideoPorVez } from "@/components/replay/UmVideoPorVez";
import { AncoraNoLugar } from "@/components/replay/AncoraNoLugar";

const { seo } = replayContent;

/**
 * A imagem de compartilhamento do site (src/app/opengraph-image.tsx: só a
 * marca), com o alternativo dela, até a página ter uma própria
 * (docs/landing-copy.md §10.10). Declarada aqui porque o `openGraph` da
 * página substitui o do layout e, com ele, a imagem que o Next põe sozinha a
 * partir do arquivo: sem ela, o link no WhatsApp sairia sem prévia. O
 * endereço, o tamanho e o tipo vêm do mesmo lugar que o arquivo da imagem lê
 * (src/lib/imagemCompartilhamento.ts, onde está a nota sobre o hash).
 */
const IMAGEM_DE_COMPARTILHAMENTO = {
  url: IMAGEM_COMPARTILHAMENTO.url,
  ...IMAGEM_COMPARTILHAMENTO.size,
  type: IMAGEM_COMPARTILHAMENTO.contentType,
  alt: landingContent.seo.ogImageAlt,
};

/**
 * Metadados da página (docs/landing-copy.md §10.10). O `openGraph` vai
 * completo: o Next troca o do layout inteiro em vez de mesclar, e sem o
 * `url`, o `siteName`, a imagem e o resto, o link compartilhado no WhatsApp
 * mostraria o texto e o `og:url` da home, ou nenhuma imagem.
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
    images: [IMAGEM_DE_COMPARTILHAMENTO],
  },
  twitter: {
    card: "summary_large_image",
    title: seo.ogTitle,
    description: seo.ogDescription,
    images: [IMAGEM_DE_COMPARTILHAMENTO],
  },
};

/**
 * Página de vendas do replay para o dono da quadra
 * (docs/superpowers/specs/2026-10-26-pagina-replay-design.md). Atrás da chave
 * `paginaReplayAtiva()`: desligada, responde 404.
 *
 * As seções seguem a ordem da spec §5, escuras para mostrar e claras para ler
 * (MASTER §2). A barra do topo e o rodapé são os do site; a barra leva de
 * volta à landing (`/#…`). A mensagem do piloto (`whatsappMessages.replay`)
 * fica só nos dois botões "Quero o piloto na minha quadra" (topo e chamada
 * final, §10.1 e §10.9); a barra, o formulário, o rodapé e o botão flutuante
 * levam a mensagem geral (docs/landing-copy.md, "Mensagens prontas do
 * WhatsApp"). Num link direto para uma seção (/replay#vantagens), o alvo
 * fica no lugar dele depois que as fontes chegam (`AncoraNoLugar`).
 */
export default function ReplayPage() {
  if (!paginaReplayAtiva()) notFound();

  return (
    <>
      <TopBar base="/" linkReplay={REPLAY_PATH} />
      <main id="conteudo-principal">
        <Topo />
        <JeitoDeHoje />
        <Pacote />
        <DiaNaArena />
        <Vantagens />
        <Tecnologia />
        <Piloto />
        <Duvidas />
        <Chamada />
      </main>
      <Rodape />
      <UmVideoPorVez />
      <AncoraNoLugar />
    </>
  );
}
