import { act } from "react";
import { renderToString } from "react-dom/server";
import { hydrateRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import axe from "axe-core";
import { landingContent } from "@/content/landing";
import { catalogoUi } from "@/content/catalogo";
import { siteConfig } from "@/config/site";
import { replayContent, type TelaPrintNome } from "@/content/replay";
import { REDUCED_MOTION_QUERY } from "@/lib/motion";
import { REPLAY_PATH } from "@/lib/paginaReplay";
import ReplayPage, { metadata } from "@/app/replay/page";
import { Topo } from "./Topo";
import { JeitoDeHoje } from "./JeitoDeHoje";
import { Pacote } from "./Pacote";
import { Vantagens } from "./Vantagens";
import { Tecnologia } from "./Tecnologia";
import { Piloto } from "./Piloto";
import { Duvidas } from "./Duvidas";
import { Chamada } from "./Chamada";
import { TelaPrint } from "./TelaPrint";

/*
 * Seções da página do replay (plano 2026-10-26, Tarefa B6). O texto é o de
 * `replayContent` (docs/landing-copy.md §10, aprovado em 27/10/2026); a
 * sequência "Um dia na arena" é da Tarefa B7 e tem o teste dela.
 */

// O notFound() de verdade só funciona dentro do app router (ver page.test.tsx).
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND (mock)");
  },
}));

// A lista de prints prontos começa vazia (a Tarefa B5 tira os prints); o
// teste do <picture> põe um nome nela. O mock devolve o mesmo array, e o
// teste mexe nele.
const prontos = vi.hoisted(() => ({ lista: [] as string[] }));
vi.mock("@/content/replay", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/content/replay")>();
  return { ...real, PRINTS_PRONTOS: prontos.lista };
});

const { video, cta } = landingContent.produtos.replay;
const LINK_DO_PILOTO = siteConfig.whatsapp.linkWithMessage(landingContent.whatsappMessages.replay);
const LINK_GERAL = siteConfig.whatsapp.linkWithMessage(landingContent.whatsappMessages.general);
const ROTULO_ASSISTIR = catalogoUi.assistir
  .replace("{nome}", landingContent.produtos.replay.name)
  .replace("{duração}", video.durationLabel);

/** Os 8 prints da página: os das seções e os dos passos de "Um dia na arena" (B7). */
const TELAS_DA_PAGINA: readonly TelaPrintNome[] = [
  "painel-horarios",
  "busca",
  "pagamento",
  "arena",
  "painel-agenda",
  "folha-qr",
  "minhas-reservas-lance",
  "painel-camera-lances",
];

/** Todo texto da página (Review Focus 3: no HTML do servidor). */
function textosDasSecoes(): string[] {
  const { topo, jeitoDeHoje, pacote, diaNaArena, vantagens, tecnologia, piloto, duvidas, chamada, selos, telas } =
    replayContent;
  return [
    topo.sobretitulo,
    topo.titulo,
    topo.subtitulo,
    topo.ctaNota,
    cta,
    selos.ilustracao,
    video.caption,
    video.description,
    jeitoDeHoje.titulo,
    ...jeitoDeHoje.itens,
    pacote.titulo,
    pacote.intro,
    pacote.arena.titulo,
    ...pacote.arena.itens,
    pacote.replay.titulo,
    ...pacote.replay.itens,
    pacote.liga,
    diaNaArena.titulo,
    diaNaArena.intro,
    ...diaNaArena.passos.flatMap((passo) => [passo.titulo, passo.texto]),
    vantagens.titulo,
    ...vantagens.itens.flatMap((item) => [item.titulo, item.texto]),
    tecnologia.titulo,
    tecnologia.intro,
    ...tecnologia.itens.flatMap((item) => [item.titulo, item.texto]),
    tecnologia.detalhesRotulo,
    ...tecnologia.detalhes,
    piloto.titulo,
    piloto.intro,
    piloto.strukti.titulo,
    ...piloto.strukti.itens,
    piloto.dono.titulo,
    ...piloto.dono.itens,
    piloto.condicoes,
    duvidas.titulo,
    ...duvidas.itens.flatMap((item) => [item.pergunta, item.resposta]),
    chamada.titulo,
    chamada.texto,
    chamada.formIntro,
    chamada.linkApp,
    ...TELAS_DA_PAGINA.map((nome) => telas[nome].alt),
  ];
}

/** O HTML do servidor num nó do jsdom (o texto sem os escapes do HTML). */
function htmlDoServidor(elemento: React.ReactElement) {
  const html = renderToString(elemento);
  const raiz = document.createElement("div");
  raiz.innerHTML = html;
  return { html, raiz };
}

function stubMatchMedia(reduzido: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: query === REDUCED_MOTION_QUERY ? reduzido : false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  );
}

beforeEach(() => {
  vi.stubEnv("PAGINA_REPLAY", "1");
});

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  prontos.lista.length = 0;
});

describe("seções da página do replay", () => {
  it.each([
    ["O jeito de hoje", JeitoDeHoje, replayContent.jeitoDeHoje.titulo],
    ["O pacote", Pacote, replayContent.pacote.titulo],
    ["O que muda para você", Vantagens, replayContent.vantagens.titulo],
    ["A tecnologia", Tecnologia, replayContent.tecnologia.titulo],
    ["O piloto", Piloto, replayContent.piloto.titulo],
    ["Dúvidas", Duvidas, replayContent.duvidas.titulo],
    ["Chamada final", Chamada, replayContent.chamada.titulo],
  ])("%s: uma <section> com o h2 do conteúdo como nome", (_nome, Secao, titulo) => {
    render(<Secao />);

    const h2 = screen.getByRole("heading", { level: 2, name: titulo });
    expect(screen.getByRole("region", { name: titulo }).contains(h2)).toBe(true);
  });

  it("Topo: h1, sobretítulo, texto, o botão do piloto com a mensagem do replay e a nota", () => {
    render(<Topo />);

    expect(screen.getByRole("heading", { level: 1, name: replayContent.topo.titulo })).toBeTruthy();
    expect(screen.getByText(replayContent.topo.sobretitulo)).toBeTruthy();
    expect(screen.getByText(replayContent.topo.subtitulo)).toBeTruthy();
    expect(screen.getByText(replayContent.topo.ctaNota)).toBeTruthy();
    const botao = screen.getByRole("link", { name: cta });
    expect(botao.getAttribute("href")).toBe(LINK_DO_PILOTO);
    expect(botao.classList.contains("btn--whatsapp")).toBe(true);
    // O topo já mostra o WhatsApp: o botão flutuante some sobre ele (MASTER §8.12).
    expect(screen.getByRole("region", { name: replayContent.topo.titulo }).hasAttribute("data-hides-fab")).toBe(true);
  });

  it("Topo: o vídeo só existe depois do clique; antes, o pôster com o nome do 'Assistir', o selo, a legenda e a descrição", () => {
    const { container } = render(<Topo />);

    expect(container.querySelector("video")).toBeNull();
    expect(screen.getByText(replayContent.selos.ilustracao)).toBeTruthy();
    expect(screen.getByText(video.caption)).toBeTruthy();
    expect(screen.getByText(video.description)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: ROTULO_ASSISTIR }));

    const player = container.querySelector("video");
    expect(player).not.toBeNull();
    expect(player?.getAttribute("aria-label")).toBe(video.accessibleName);
    expect(player?.hasAttribute("controls")).toBe(true);
    expect(player?.querySelector("source")?.getAttribute("src")).toBe(video.src);
  });

  it("Topo: o link do pôster (HTML do servidor) vira o botão ao hidratar, sem divergência", async () => {
    const raiz = document.createElement("div");
    raiz.innerHTML = renderToString(<Topo />);
    document.body.append(raiz);
    expect(raiz.querySelector(`a.video-demo__play[href="${video.src}"]`)).not.toBeNull();
    const erros: unknown[] = [];
    vi.spyOn(console, "error").mockImplementation((...args) => erros.push(args));

    let root: ReturnType<typeof hydrateRoot> | undefined;
    await act(async () => {
      root = hydrateRoot(raiz, <Topo />, { onRecoverableError: (erro) => erros.push(erro) });
    });

    expect(erros).toEqual([]);
    expect(raiz.querySelector("a.video-demo__play")).toBeNull();
    const botao = within(raiz).getByRole("button", { name: ROTULO_ASSISTIR });
    act(() => {
      fireEvent.click(botao);
    });
    expect(raiz.querySelector("video source")?.getAttribute("src")).toBe(video.src);

    act(() => root?.unmount());
    raiz.remove();
    vi.mocked(console.error).mockRestore();
  });

  it("O jeito de hoje: as 5 dores, na ordem", () => {
    render(<JeitoDeHoje />);

    const lista = screen.getByRole("list");
    expect(within(lista).getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      ...replayContent.jeitoDeHoje.itens,
    ]);
  });

  it("O pacote: os dois lados (h3 e itens), a frase que liga, a tela do painel e o botão com o selo de ilustração", () => {
    const { container } = render(<Pacote />);
    const { pacote, telas, selos } = replayContent;

    for (const lado of [pacote.arena, pacote.replay]) {
      const h3 = screen.getByRole("heading", { level: 3, name: lado.titulo });
      const bloco = h3.closest("li")!;
      expect(within(bloco).getAllByRole("listitem").map((item) => item.textContent)).toEqual([...lado.itens]);
    }
    expect(screen.getByText(pacote.liga)).toBeTruthy();
    expect(screen.getByText(telas["painel-horarios"].alt)).toBeTruthy();
    // O render do botão é decorativo (o 1º item do replay diz o que ele
    // mostra), e o selo de ilustração fica à vista.
    const botao = container.querySelector<HTMLImageElement>(".replay-pacote__botao img");
    expect(botao?.getAttribute("alt")).toBe("");
    expect(screen.getByText(selos.ilustracao)).toBeTruthy();
  });

  it("O que muda para você: 5 vantagens com o título em h3 e o texto, e as telas da busca e do pagamento", () => {
    render(<Vantagens />);

    for (const item of replayContent.vantagens.itens) {
      const h3 = screen.getByRole("heading", { level: 3, name: item.titulo });
      expect(h3.closest("li")?.textContent).toBe(item.titulo + item.texto);
    }
    expect(screen.getByText(replayContent.telas.busca.alt)).toBeTruthy();
    expect(screen.getByText(replayContent.telas.pagamento.alt)).toBeTruthy();
  });

  it("A tecnologia: 5 itens em h3 e os detalhes técnicos num bloco recolhido", () => {
    const { container } = render(<Tecnologia />);
    const { tecnologia } = replayContent;

    expect(screen.getByText(tecnologia.intro)).toBeTruthy();
    for (const item of tecnologia.itens) {
      const h3 = screen.getByRole("heading", { level: 3, name: item.titulo });
      expect(h3.closest("li")?.textContent).toBe(item.titulo + item.texto);
    }
    const detalhes = container.querySelector("details")!;
    expect(detalhes.open).toBe(false);
    expect(detalhes.querySelector("summary")?.textContent).toBe(tecnologia.detalhesRotulo);
    expect([...detalhes.querySelectorAll("li")].map((item) => item.textContent)).toEqual([...tecnologia.detalhes]);
  });

  it("O piloto: o que a Strukti faz, o que o dono faz e as condições", () => {
    render(<Piloto />);
    const { piloto } = replayContent;

    expect(screen.getByText(piloto.intro)).toBeTruthy();
    for (const lado of [piloto.strukti, piloto.dono]) {
      const h3 = screen.getByRole("heading", { level: 3, name: lado.titulo });
      const bloco = h3.closest("li")!;
      expect(within(bloco).getAllByRole("listitem").map((item) => item.textContent)).toEqual([...lado.itens]);
    }
    expect(screen.getByText(piloto.condicoes)).toBeTruthy();
  });

  it("Dúvidas: as 8 perguntas no acordeão (<details>), fechadas, com a resposta", () => {
    const { container } = render(<Duvidas />);

    const itens = [...container.querySelectorAll("details")];
    expect(itens.map((item) => item.querySelector("summary")?.textContent)).toEqual(
      replayContent.duvidas.itens.map((item) => item.pergunta),
    );
    expect(itens.every((item) => !item.open)).toBe(true);
    for (const item of replayContent.duvidas.itens) expect(screen.getByText(item.resposta)).toBeTruthy();
  });

  it("Chamada final: o WhatsApp do piloto, o formulário com o assunto replay já marcado e o link discreto do app", () => {
    render(<Chamada />);
    const { chamada } = replayContent;
    const { form } = landingContent.contato;

    expect(screen.getByText(chamada.texto)).toBeTruthy();
    const botao = screen.getByRole("link", { name: cta });
    expect(botao.getAttribute("href")).toBe(LINK_DO_PILOTO);
    expect(screen.getByText(chamada.formIntro)).toBeTruthy();
    const assunto = screen.getByLabelText(form.fields.interest.label) as HTMLSelectElement;
    expect(assunto.value).toBe("replay");
    // O formulário é o da landing, sem o título e a introdução do Contato
    // (nota para o Dev de §10.9): o título da chamada faz esse papel.
    expect(screen.queryByText(landingContent.contato.title)).toBeNull();
    expect(screen.queryByText(landingContent.contato.intro)).toBeNull();
    expect(screen.getByRole("heading", { level: 3, name: form.title })).toBeTruthy();
    // O formulário vem por referência (§10.9): o "Chame no WhatsApp" dele
    // leva a mensagem geral ("Mensagens prontas do WhatsApp").
    expect(screen.getByRole("link", { name: form.whatsappAlternativeLinkLabel }).getAttribute("href")).toBe(
      LINK_GERAL,
    );
    const app = screen.getByRole("link", { name: chamada.linkApp });
    expect(app.getAttribute("href")).toBe(replayContent.appUrl);
  });
});

describe("TelaPrint", () => {
  it.each([
    ["celular", "busca"],
    ["computador", "painel-horarios"],
  ] as const)(
    "sem o print (%s), a mesma moldura com o quadro de 'Print pendente' e o alternativo em texto, sem <img>",
    (moldura, nome) => {
      const { container } = render(<TelaPrint nome={nome} moldura={moldura} />);

      const figura = container.querySelector("figure")!;
      expect(figura.classList.contains(`tela-print--${moldura}`)).toBe(true);
      expect(figura.getAttribute("data-pronto")).toBe("false");
      expect(container.querySelector("img")).toBeNull();
      expect(container.querySelector("picture")).toBeNull();
      expect(within(figura).getByText("Print pendente")).toBeTruthy();
      expect(within(figura).getByText(replayContent.telas[nome].alt)).toBeTruthy();
      // O selo de "telas reais" só acompanha um print de verdade.
      expect(within(figura).queryByText(replayContent.selos.demonstracao)).toBeNull();
    },
  );

  it("com o print pronto, um <picture> AVIF com PNG de reserva, o alternativo e o selo de demonstração", () => {
    prontos.lista.push("busca");
    const { container } = render(<TelaPrint nome="busca" moldura="celular" />);

    const figura = container.querySelector("figure")!;
    expect(figura.getAttribute("data-pronto")).toBe("true");
    const fonte = container.querySelector("picture source")!;
    expect(fonte.getAttribute("type")).toBe("image/avif");
    expect(fonte.getAttribute("srcset")).toBe("/replay/telas/busca.avif");
    const img = screen.getByRole("img", { name: replayContent.telas.busca.alt });
    expect(img.getAttribute("src")).toBe("/replay/telas/busca.png");
    expect(img.getAttribute("width")).toBe("390");
    expect(img.getAttribute("height")).toBe("844");
    expect(within(figura).getByText(replayContent.selos.demonstracao)).toBeTruthy();
    expect(within(figura).queryByText("Print pendente")).toBeNull();
  });
});

describe("página /replay", () => {
  it("axe sem violações na página inteira", async () => {
    const { container } = render(<ReplayPage />);

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  }, 30_000);

  it("sem JavaScript: todo o texto das seções está no HTML do servidor, e nenhum <video>", () => {
    const { html, raiz } = htmlDoServidor(<ReplayPage />);
    const texto = raiz.textContent ?? "";

    const faltando = textosDasSecoes().filter((trecho) => !texto.includes(trecho));
    expect(faltando).toEqual([]);
    expect(html).not.toContain("<video");
  });

  // MASTER §8.8: sem JS, um link comum para o arquivo do vídeo (como a ficha
  // do catálogo), nunca um botão que não faz nada.
  it("sem JavaScript, o pôster do topo é um link para o arquivo do vídeo, com o nome do 'Assistir'", () => {
    const { html, raiz } = htmlDoServidor(<ReplayPage />);

    expect(html).toContain(`href="${video.src}"`);
    expect(html).not.toContain("<video");
    const link = raiz.querySelector<HTMLAnchorElement>(`.replay-topo a[href="${video.src}"]`);
    expect(link?.getAttribute("aria-label")).toBe(ROTULO_ASSISTIR);
    expect(raiz.querySelector(".replay-topo button.video-demo__play")).toBeNull();
  });

  it("no HTML do servidor, o formulário já vem com o assunto replay", () => {
    const { raiz } = htmlDoServidor(<ReplayPage />);

    const assunto = raiz.querySelector<HTMLSelectElement>("select#interest")!;
    expect(assunto.querySelector<HTMLOptionElement>("option[value='replay']")?.hasAttribute("selected")).toBe(true);
  });

  it("as seções na ordem da spec §5, com a barra do topo e o rodapé do site", () => {
    const { container } = render(<ReplayPage />);
    const main = screen.getByRole("main");
    const { jeitoDeHoje, pacote, diaNaArena, vantagens, tecnologia, piloto, duvidas, chamada } = replayContent;

    expect(within(main).getByRole("heading", { level: 1 }).textContent).toBe(replayContent.topo.titulo);
    expect(within(main).getAllByRole("heading", { level: 2 }).map((h2) => h2.textContent)).toEqual([
      jeitoDeHoje.titulo,
      pacote.titulo,
      diaNaArena.titulo,
      vantagens.titulo,
      tecnologia.titulo,
      piloto.titulo,
      duvidas.titulo,
      chamada.titulo,
    ]);
    expect(container.querySelector("header.topbar")).not.toBeNull();
    expect(container.querySelector("footer.site-footer")).not.toBeNull();
  });

  it("a barra do topo leva de volta à landing (/#…), e o WhatsApp dela leva a mensagem geral", () => {
    render(<ReplayPage />);
    const nav = screen.getByRole("navigation", { name: "Principal" });

    expect(within(nav).getByRole("link", { name: "Equipe" }).getAttribute("href")).toBe("/#equipe");
    expect(within(nav).getByRole("link", { name: "Contato" }).getAttribute("href")).toBe("/#contato");
    expect(screen.getByRole("link", { name: siteConfig.brand }).getAttribute("href")).toBe("/#inicio");
    expect(
      within(nav).getByRole("link", { name: landingContent.header.whatsappButton }).getAttribute("href"),
    ).toBe(LINK_GERAL);

    fireEvent.click(within(nav).getByRole("button", { name: "Produtos" }));
    const replay = within(nav).getByRole("link", { name: landingContent.produtos.replay.name });
    expect(replay.getAttribute("href")).toBe(REPLAY_PATH);
    expect(
      within(nav).getByRole("link", { name: "Rota de Vendas" }).getAttribute("href"),
    ).toBe("/#rota-de-vendas");
  });

  // docs/landing-copy.md: a mensagem do piloto só nos botões "Quero o piloto
  // na minha quadra" (§10.1 e §10.9); a barra, o formulário (por referência)
  // e o rodapé, com a geral ("Mensagens prontas do WhatsApp").
  it("a mensagem do piloto fica só nos dois botões do piloto; todo outro WhatsApp da página leva a geral", () => {
    const { container } = render(<ReplayPage />);
    const links = [...container.querySelectorAll<HTMLAnchorElement>('a[href^="https://wa.me/"]')];

    const doPiloto = links.filter((link) => link.getAttribute("href") === LINK_DO_PILOTO);
    expect(doPiloto.map((link) => link.textContent)).toEqual([cta, cta]);
    const outros = links.filter((link) => !doPiloto.includes(link));
    expect(outros.length).toBeGreaterThan(0);
    for (const link of outros) expect(link.getAttribute("href"), link.textContent ?? "").toBe(LINK_GERAL);
  });

  it("com movimento reduzido, nada fica escondido à espera de uma entrada (versão parada)", () => {
    stubMatchMedia(true);
    const { container } = render(<ReplayPage />);

    const escondidos = [...container.querySelectorAll<HTMLElement>("[style]")].filter(
      (elemento) => elemento.style.opacity === "0",
    );
    expect(escondidos).toEqual([]);
  });

  it("os metadados são da página: título, descrição, canônico e um openGraph completo (não o da home)", () => {
    const { seo } = replayContent;
    const og = metadata.openGraph as Record<string, unknown>;

    expect(metadata.title).toBe(seo.title);
    expect(metadata.description).toBe(seo.description);
    expect(metadata.description).not.toBe(landingContent.seo.description);
    expect(metadata.alternates?.canonical).toBe(REPLAY_PATH);
    expect(og).toMatchObject({
      url: REPLAY_PATH,
      siteName: landingContent.seo.ogSiteName,
      locale: "pt_BR",
      type: "website",
      title: seo.ogTitle,
      description: seo.ogDescription,
    });
    expect(metadata.twitter).toMatchObject({ title: seo.ogTitle, description: seo.ogDescription });
  });

  // O openGraph da página substitui o do layout, e com ele a imagem que o
  // Next põe sozinho a partir de src/app/opengraph-image.tsx: sem a imagem
  // declarada aqui, o link compartilhado no WhatsApp sai sem prévia.
  it("a imagem de compartilhamento é a do site, com o alternativo dela (§10.10), no openGraph e no twitter", async () => {
    // O tamanho e o tipo que o arquivo da imagem exporta (e o Next usa).
    const arquivo = await import("@/app/opengraph-image");
    const imagem = {
      url: "/opengraph-image",
      width: arquivo.size.width,
      height: arquivo.size.height,
      type: arquivo.contentType,
      alt: arquivo.alt,
    };
    expect(imagem.alt).toBe(landingContent.seo.ogImageAlt);

    expect((metadata.openGraph as { images?: unknown }).images).toEqual([expect.objectContaining(imagem)]);
    expect((metadata.twitter as { images?: unknown }).images).toEqual([expect.objectContaining(imagem)]);
  });
});

// O vídeo do topo e o loop do botão (B7) dividem a regra do site: um vídeo por vez.
describe("um vídeo por vez na página", () => {
  it("quando um <video> toca, os outros pausam", () => {
    render(<ReplayPage />);
    fireEvent.click(screen.getByRole("button", { name: ROTULO_ASSISTIR }));
    const tocando = document.querySelector("video")!;
    const outro = document.createElement("video");
    document.body.append(outro);
    Object.defineProperty(outro, "paused", { value: false, configurable: true });
    const pausar = vi.spyOn(outro, "pause").mockImplementation(() => {});

    act(() => {
      tocando.dispatchEvent(new Event("play"));
    });

    expect(pausar).toHaveBeenCalledTimes(1);
    outro.remove();
  });
});
