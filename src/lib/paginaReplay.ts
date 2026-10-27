import { siteConfig } from "@/config/site";

/** Rota da página de vendas do replay para o dono da quadra. */
export const REPLAY_PATH = "/replay";

/**
 * A página do replay está no ar? Liga com `siteConfig.paginaReplay` (o "ir ao
 * ar", só depois dos portões da spec §8) ou, sem mexer no código, com a
 * variável `PAGINA_REPLAY=1` (ex.: numa variável de Preview da Vercel restrita
 * ao branch do PR, para ver a página na prévia; nunca no Preview inteiro, que
 * vale também para homologacao). Só o valor exato "1" liga.
 *
 * Desligada: `/replay` responde 404, fica fora do sitemap.xml e os links da
 * landing continuam como estão. Lido no servidor; as páginas são estáticas,
 * então na Vercel vale o que estiver configurado no build.
 */
export function paginaReplayAtiva(env: Record<string, string | undefined> = process.env): boolean {
  return siteConfig.paginaReplay || env.PAGINA_REPLAY === "1";
}
