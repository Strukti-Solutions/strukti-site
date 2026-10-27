import { afterEach, describe, expect, it, vi } from "vitest";
import { siteConfig } from "@/config/site";
import { REPLAY_PATH, paginaReplayAtiva } from "./paginaReplay";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.doUnmock("@/config/site");
  vi.resetModules();
});

describe("paginaReplayAtiva", () => {
  // Ligar a chave é o "ir ao ar" (spec §8): só depois dos portões. Quem ligar
  // ajusta este teste de propósito.
  it("a chave nasce desligada no siteConfig", () => {
    expect(siteConfig.paginaReplay).toBe(false);
  });

  it("sem a variável PAGINA_REPLAY, a página fica desligada", () => {
    expect(paginaReplayAtiva({})).toBe(false);
  });

  it('PAGINA_REPLAY="1" liga a página (prévia da Vercel)', () => {
    expect(paginaReplayAtiva({ PAGINA_REPLAY: "1" })).toBe(true);
  });

  it('só "1" liga: "true", "0" e vazio deixam desligada', () => {
    expect(paginaReplayAtiva({ PAGINA_REPLAY: "true" })).toBe(false);
    expect(paginaReplayAtiva({ PAGINA_REPLAY: "0" })).toBe(false);
    expect(paginaReplayAtiva({ PAGINA_REPLAY: "" })).toBe(false);
  });

  it("com a chave do siteConfig ligada, a página fica ligada mesmo sem a variável", async () => {
    vi.resetModules();
    vi.doMock("@/config/site", async (importOriginal) => {
      const original = await importOriginal<typeof import("@/config/site")>();
      return { siteConfig: { ...original.siteConfig, paginaReplay: true } };
    });
    const { paginaReplayAtiva: ativaComChave } = await import("./paginaReplay");

    expect(ativaComChave({})).toBe(true);
  });

  it("sem argumento, lê process.env", () => {
    vi.stubEnv("PAGINA_REPLAY", "1");
    expect(paginaReplayAtiva()).toBe(true);

    vi.stubEnv("PAGINA_REPLAY", "");
    expect(paginaReplayAtiva()).toBe(false);
  });
});

describe("REPLAY_PATH", () => {
  it("é /replay", () => {
    expect(REPLAY_PATH).toBe("/replay");
  });
});
