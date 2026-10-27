import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/siteUrl";
import { siteConfig } from "@/config/site";
import { REPLAY_PATH, paginaReplayAtiva } from "@/lib/paginaReplay";

// `/api/diagnostico` fica de fora de propósito: é rota de API, não página
// (robots.ts já bloqueia a indexação dela). `/replay` só entra com a página
// ligada (src/lib/paginaReplay.ts): desligada, a rota responde 404.
export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = getSiteUrl();

  const replay: MetadataRoute.Sitemap = paginaReplayAtiva()
    ? [
        {
          url: `${siteUrl}${REPLAY_PATH}`,
          changeFrequency: "monthly",
          priority: 0.8,
        },
      ]
    : [];

  return [
    {
      url: siteUrl,
      changeFrequency: "monthly",
      priority: 1,
    },
    ...replay,
    {
      url: `${siteUrl}/privacidade`,
      lastModified: siteConfig.privacyPolicyVersion,
      changeFrequency: "yearly",
      priority: 0.3,
    },
  ];
}
