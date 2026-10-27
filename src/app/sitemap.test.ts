import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sitemap from "./sitemap";

// SITE_URL fixo para as URLs não dependerem do ambiente de quem roda os testes.
beforeEach(() => {
  vi.stubEnv("SITE_URL", "https://strukti.example");
});

afterEach(() => vi.unstubAllEnvs());

describe("sitemap", () => {
  it("com a página do replay desligada, nenhuma URL termina em /replay", () => {
    vi.stubEnv("PAGINA_REPLAY", "");

    const urls = sitemap().map((entrada) => entrada.url);

    expect(urls).toContain("https://strukti.example");
    expect(urls.some((url) => url.endsWith("/replay"))).toBe(false);
  });

  it("com PAGINA_REPLAY=1, /replay entra com prioridade 0.8", () => {
    vi.stubEnv("PAGINA_REPLAY", "1");

    const replay = sitemap().find((entrada) => entrada.url.endsWith("/replay"));

    expect(replay).toBeDefined();
    expect(replay?.url).toBe("https://strukti.example/replay");
    expect(replay?.priority).toBe(0.8);
  });
});
