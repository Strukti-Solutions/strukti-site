import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import ReplayPage, { metadata } from "./page";

// O notFound() de verdade lança um erro que só o app router sabe tratar. O
// mock lança um erro reconhecível, para o teste ver que a página parou ali.
const ERRO_NOT_FOUND = "NEXT_NOT_FOUND (mock)";
const notFound = vi.fn(() => {
  throw new Error(ERRO_NOT_FOUND);
});
vi.mock("next/navigation", () => ({
  notFound: () => notFound(),
}));

afterEach(() => {
  vi.unstubAllEnvs();
  notFound.mockClear();
});

describe("/replay", () => {
  it("com a chave desligada, a página chama notFound() (404)", () => {
    vi.stubEnv("PAGINA_REPLAY", "");

    expect(() => ReplayPage()).toThrow(ERRO_NOT_FOUND);
    expect(notFound).toHaveBeenCalledTimes(1);
  });

  it("com PAGINA_REPLAY=1, a página renderiza o <main> com o <h1>", () => {
    vi.stubEnv("PAGINA_REPLAY", "1");

    render(<ReplayPage />);

    expect(notFound).not.toHaveBeenCalled();
    const main = screen.getByRole("main");
    expect(main.id).toBe("conteudo-principal");
    expect(screen.getByRole("heading", { level: 1 })).toBeTruthy();
  });

  it("o canonical é /replay", () => {
    expect(metadata.alternates?.canonical).toBe("/replay");
    expect(metadata.title).toBeTruthy();
  });
});
