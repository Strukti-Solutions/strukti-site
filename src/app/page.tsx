import type { ComponentType } from "react";
import { siteConfig, type HeroVariant } from "@/config/site";
import { Header } from "@/components/Header";
import { TopBar } from "@/components/TopBar";
import { Hero } from "@/components/sections/Hero";
import { HeroVideo } from "@/components/sections/HeroVideo";
import { HeroSequence } from "@/components/sections/HeroSequence";
import { HeroExpansao } from "@/components/sections/HeroExpansao";
import { HeroNotebook } from "@/components/sections/HeroNotebook";
import { Catalogo } from "@/components/sections/Catalogo";
import { ChamadaHardware } from "@/components/sections/ChamadaHardware";
import { ComoResolvemos } from "@/components/sections/ComoResolvemos";
import { Equipe } from "@/components/sections/Equipe";
import { Contato } from "@/components/sections/Contato";
import { Faq } from "@/components/sections/Faq";
import { Rodape } from "@/components/sections/Rodape";
import { linkBancadaSeAtiva } from "@/lib/bancada/link";
import { REPLAY_PATH, paginaReplayAtiva } from "@/lib/paginaReplay";
import { FioPrototipo } from "@/components/spike/FioPrototipo";

/**
 * O hero de cada variante. `Record<HeroVariant, …>`: uma variante nova sem
 * hero aqui é erro de tipo, não uma página sem hero.
 */
const HERO_SECTIONS: Record<HeroVariant, ComponentType> = {
  expansao: HeroExpansao,
  notebook: HeroNotebook,
  estudio: HeroSequence,
  video: HeroVideo,
  classic: Hero,
};

export default function Home() {
  // A barra do topo e o hero mudam juntos (ver siteConfig.heroVariant).
  const variant = siteConfig.heroVariant;
  const HeroSection = HERO_SECTIONS[variant];
  // Com a chave da página do replay ligada, o replay do menu Produtos leva a
  // ela (o catálogo lê a mesma chave). Desligada, nada muda (spec
  // 2026-10-26-pagina-replay, Q19 e §8).
  const linkReplay = paginaReplayAtiva() ? REPLAY_PATH : undefined;

  return (
    <>
      {variant === "classic" ? <Header /> : <TopBar linkBancada={linkBancadaSeAtiva()} linkReplay={linkReplay} />}
      {/* data-hero-variant: o check:browser lê daqui qual hero conferir. */}
      <main id="conteudo-principal" data-hero-variant={variant}>
        <HeroSection />
        <Catalogo />
        <ChamadaHardware />
        <ComoResolvemos />
        <Equipe />
        <Faq />
        <Contato />
      </main>
      <Rodape />
      {/* SPIKE [S1-A]: só com ?fio=costura ou ?fio=montagem. */}
      <FioPrototipo />
    </>
  );
}
