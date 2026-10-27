/**
 * Texto da página de vendas do replay para o dono da quadra (`/replay`; spec
 * docs/superpowers/specs/2026-10-26-pagina-replay-design.md).
 *
 * Texto aprovado pelo Thiago em docs/landing-copy.md §10 (27/10/2026),
 * copiado com a mesma pontuação e acentuação. A chave do documento sem o
 * prefixo é o caminho aqui: `replay.topo.titulo` é `replayContent.topo.titulo`,
 * e o índice entre colchetes é a posição na lista. O que o documento cita "por
 * referência" não se repete: vem de `landingContent` (o selo de ilustração, o
 * botão `produtos.replay.cta` com a mensagem `whatsappMessages.replay`, o
 * vídeo `produtos.replay.video`, o formulário `contato.form` e o alternativo
 * `seo.ogImageAlt` da imagem de compartilhamento). O teste (replay.test.ts) lê
 * o documento e confere cada texto, nos dois sentidos.
 *
 * Só o que a spec deixa afirmar (§6.1); nada de preço, taxa, concorrente pelo
 * nome, cliente ou número inventado, IA pronta, "sem internet" nem 4G (§6.2).
 * O teste barra `R$`, `%`, `4G` e "sem internet" (Review Focus 5 do plano).
 */
import { landingContent } from "./landing";

/**
 * Uma das 8 telas do app do replay que a página mostra, tiradas da arena de
 * demonstração (Tarefa B5): `public/replay/telas/<nome>.avif` e `.png`.
 */
export type TelaPrintNome =
  | "busca"
  | "arena"
  | "pagamento"
  | "minhas-reservas-lance"
  | "painel-agenda"
  | "painel-horarios"
  | "painel-camera-lances"
  | "folha-qr";

/**
 * Um passo de "Um dia na arena" (spec §5.4), alternando jogador e dono.
 * `tela`: o print do passo, ou `"botao"` para o render do botão (ilustração).
 */
export type PassoDia = {
  id: "reserva" | "agenda" | "jogo" | "botao" | "lance" | "painel";
  titulo: string;
  texto: string;
  tela: TelaPrintNome | "botao" | null;
};

/**
 * Os prints já tirados (a Tarefa B5 acrescenta cada um). Enquanto uma tela
 * não está aqui, `TelaPrint` mostra o quadro de "print pendente". A página só
 * vai ao ar (`siteConfig.paginaReplay`) com as 8: é o portão 5 de
 * docs/landing-copy.md §10.13, garantido pelo teste. Os que faltam esperam o
 * sandbox do Asaas (`pagamento` e `painel-agenda`, Q25: a agenda do passo 2
 * mostra reservas "já pagas", e as do seed local são "pagar na arena") e a
 * câmera da bancada com lances gravados (`minhas-reservas-lance`,
 * `painel-camera-lances`, Q24); como refazer está em
 * scripts/replay-prints/README.md.
 */
export const PRINTS_PRONTOS: readonly TelaPrintNome[] = ["busca", "arena", "painel-horarios", "folha-qr"];

/** §10.4, nesta ordem; o número de cada passo é sequência real (MASTER §10). */
const PASSOS: readonly PassoDia[] = [
  {
    id: "reserva",
    tela: "arena",
    titulo: "O jogador reserva pelo celular",
    texto:
      "Ele acha a sua arena pelo nome, pelo bairro ou no mapa, vê os horários livres com o preço e paga por Pix ou cartão. Enquanto ele paga, o horário fica guardado por 10 minutos.",
  },
  {
    id: "agenda",
    tela: "painel-agenda",
    titulo: "A reserva aparece na sua agenda",
    texto:
      "O horário entra na agenda do painel, já pago, e chega o e-mail de reserva paga. Ninguém precisou mandar mensagem nem anotar no caderno.",
  },
  {
    id: "jogo",
    // "O jogo acontece" não tem tela própria no sistema: a folha do QR liga o
    // passo ao dia na arena (nota de §10.4).
    tela: "folha-qr",
    titulo: "O jogo acontece",
    texto:
      "Enquanto o time joga, a câmera filma a quadra. O lance só é salvo quando alguém aperta o botão. Quem está esperando lê o QR da folha impressa pelo painel e já reserva o próximo horário.",
  },
  {
    id: "botao",
    // O render do botão (cartao-loop), decorativo, com o selo de ilustração.
    tela: "botao",
    titulo: "O jogador aperta o botão",
    texto:
      "Saiu um lance bonito? Ele aperta o botão na beira da quadra, e o sistema salva os últimos 30 segundos da câmera daquela quadra e envia o lance para a nuvem.",
  },
  {
    id: "lance",
    tela: "minhas-reservas-lance",
    titulo: "O lance chega no celular",
    texto:
      'Em "Minhas reservas", o jogador assiste ao lance, baixa o vídeo ou compartilha com o time. O lance fica guardado por 7 dias.',
  },
  {
    id: "painel",
    tela: "painel-camera-lances",
    titulo: "Você acompanha pelo painel",
    texto:
      "No painel, você vê se a câmera de cada quadra está online, os botões da quadra e os lances gravados.",
  },
];

export const replayContent = {
  /**
   * O app do replay, o lado do jogador: só no link discreto da chamada final
   * (Q19; o link sai da landing e fica só aqui).
   */
  appUrl: "https://camera-replay.vercel.app",

  selos: {
    /** Junto do vídeo do topo e do render do botão (passo 4). */
    ilustracao: landingContent.produtos.replay.illustrationBadge,
    /** Junto de cada print. */
    demonstracao: "Telas reais do sistema, com dados de demonstração",
  },

  /** §10.1. O botão e o vídeo vêm de `landingContent.produtos.replay`. */
  topo: {
    sobretitulo: "Replay para quadras",
    titulo: "Reservas, pagamento e replay num sistema só.",
    subtitulo:
      "O jogador acha a sua arena, reserva e paga pelo celular. No jogo, aperta um botão na beira da quadra e recebe o lance. Você vê a agenda e os lances no painel.",
    /** Linha embaixo do botão do piloto. */
    ctaNota: "Piloto gratuito nas primeiras quadras.",
  },

  /** §10.2: cada dor tem a resposta dela em `vantagens.itens`, na mesma posição. */
  jeitoDeHoje: {
    titulo: "Se hoje a sua arena funciona assim",
    itens: [
      "A reserva chega pelo WhatsApp, a qualquer hora, e vai parar no caderno ou na planilha.",
      "O horário vago fica vago, porque quem quer jogar não vê o que está livre.",
      "O time desmarca em cima da hora, e o horário fica parado.",
      "A cobrança é na mão: um Pix por vez, conferido no extrato.",
      "O jogo acaba, e o lance bonito fica só na memória de quem estava lá.",
    ],
  },

  /** §10.3. */
  pacote: {
    titulo: "Um pacote só: o sistema da arena e o replay",
    intro:
      "Para quadras de aluguel de society, futsal, areia, vôlei e beach tennis: o sistema organiza as reservas da arena, e o replay dá ao jogador mais um motivo para voltar.",
    arena: {
      titulo: "O sistema da arena",
      itens: [
        "Reserva e pagamento pelo celular, por Pix ou cartão.",
        "Horários e preços de cada quadra, por dia da semana.",
        "Agenda dos próximos 14 dias, com cancelamento e bloqueio de horário.",
        "E-mail para você quando entra uma reserva paga e quando o jogador cancela.",
      ],
    },
    replay: {
      titulo: "O replay",
      itens: [
        "Um botão na beira da quadra.",
        "No aperto, o sistema salva os últimos 30 segundos da câmera da quadra.",
        'O lance aparece no celular de quem reservou, em "Minhas reservas".',
        "O jogador assiste, baixa e compartilha o lance por 7 dias.",
      ],
    },
    /** Frase embaixo dos dois lados. */
    liga: "Um lado puxa o outro: o lance só vai para quem reservou pelo sistema, e isso leva o jogador a reservar pelo site da arena.",
  },

  /** §10.4, a sequência guiada pela rolagem. */
  diaNaArena: {
    titulo: "Um dia na arena",
    intro: "Uma reserva do começo ao fim, do lado do jogador e do seu.",
    passos: PASSOS,
    /** Os rótulos dos dois trilhos do indicador (aprovados pelo Thiago em 27/10/2026). */
    lados: {
      jogador: "Jogador",
      dono: "Você",
    },
  },

  /** §10.5: o `titulo` vai em destaque e o `texto` logo depois. */
  vantagens: {
    titulo: "O que muda para você",
    itens: [
      {
        titulo: "O horário livre fica à vista",
        texto:
          "O jogador vê os horários livres de cada quadra com o preço, até 30 dias à frente, e reserva sozinho, sem esperar resposta no WhatsApp.",
      },
      {
        titulo: "O dinheiro entra na reserva",
        texto:
          "Em vez de você cobrar um por um, o jogador paga por Pix ou cartão ao reservar, e o dinheiro cai direto na conta de pagamento da arena. Se ele não pagar em 10 minutos, o horário volta a ficar livre.",
      },
      {
        titulo: "Cancelamento com prazo",
        texto:
          "Pelo site, o jogador só cancela até 24 horas antes do jogo, e na véspera ele recebe um lembrete por e-mail. Se ele cancelar, o horário volta a ficar livre na hora, e você recebe o aviso.",
      },
      {
        titulo: "A agenda sai do caderno",
        texto:
          "No painel ficam os próximos 14 dias, com filtro por quadra, o histórico dos últimos 30 dias e os horários bloqueados para aula ou manutenção, com o motivo.",
      },
      {
        titulo: "O jogador leva o jogo para casa",
        texto: "Ele sai com o lance no celular e manda para o time. É mais um motivo para voltar à sua arena.",
      },
    ],
  },

  /** §10.6, em linguagem de dono; os `detalhes` ficam no bloco recolhido. */
  tecnologia: {
    titulo: "O que tem por trás",
    intro:
      "Na quadra ficam a câmera e o botão. A reserva, o pagamento e os lances ficam na internet, e você vê as reservas e os lances pelo celular ou pelo computador.",
    itens: [
      {
        titulo: "O botão",
        texto: "Fica na beira da quadra, ao alcance da mão. Um aperto marca o instante do lance.",
      },
      {
        titulo: "A câmera",
        texto: "Fica fixa, filmando a quadra. No aperto, o sistema guarda os últimos 30 segundos dela.",
      },
      {
        titulo: "O Wi-Fi da arena",
        texto:
          "A câmera e o botão usam o Wi-Fi da própria arena: a câmera manda o vídeo para a nuvem, e o botão, o aperto.",
      },
      {
        titulo: "A nuvem",
        texto:
          "O lance fica guardado na nuvem por 7 dias, para o jogador assistir e baixar. Depois, é apagado sozinho.",
      },
      {
        titulo: "O pagamento",
        texto: "Pix ou cartão, na hora da reserva. O dinheiro cai na conta de pagamento da arena.",
      },
    ],
    /** O que abre o bloco recolhido. */
    detalhesRotulo: "Ver os detalhes técnicos",
    detalhes: [
      "O site de reservas e o painel são um app web feito com Next.js, React e TypeScript: abrem no navegador do celular ou do computador, sem instalar nada.",
      "O banco de dados é Postgres.",
      "Os vídeos dos lances ficam na Cloudflare (R2).",
      "O pagamento é feito pelo Asaas, por Pix ou cartão, com a divisão automática do valor.",
      "O mapa da busca de arenas é do OpenStreetMap.",
      "A captura da câmera é um serviço próprio da Strukti, que guarda os últimos 30 segundos de vídeo e corta o lance quando o botão é apertado.",
    ],
  },

  /** §10.7. */
  piloto: {
    titulo: "Piloto gratuito nas primeiras quadras",
    intro: "No piloto, a sua arena vai usar o sistema e o replay no dia a dia, com a gente acompanhando.",
    strukti: {
      titulo: "O que a Strukti faz",
      itens: [
        "Cadastra a sua arena, as quadras, a câmera e o botão no sistema.",
        "Liga a conta de pagamento da arena, para o jogador pagar por Pix ou cartão.",
        "Acompanha o piloto com você, pelo WhatsApp.",
      ],
    },
    dono: {
      titulo: "O que você faz",
      itens: [
        "Monta os horários e os preços de cada quadra no painel.",
        "Coloca as fotos da arena e das quadras.",
        "Imprime a folha com o QR da arena e deixa à vista.",
        "Libera o Wi-Fi da arena para a câmera e o botão.",
        "Para receber online, abre uma conta de pagamento no Asaas.",
      ],
    },
    /** Fecho da seção. */
    condicoes: "As condições do piloto a gente combina na conversa.",
  },

  /** §10.8. */
  duvidas: {
    titulo: "Dúvidas de quem tem quadra",
    itens: [
      {
        pergunta: "O replay precisa de internet?",
        resposta:
          "Precisa. A câmera e o botão usam o Wi-Fi da própria arena para mandar o vídeo e o aperto para a nuvem. Os jogadores veem os lances no celular, com a internet deles. Se a internet da sua arena for uma dúvida, falamos disso na conversa.",
      },
      {
        pergunta: "O jogador precisa baixar algum aplicativo?",
        resposta:
          "Não. Ele precisa de um celular com internet e de criar uma conta com nome, e-mail e senha. A reserva, o pagamento e o lance abrem no navegador. Para pagar online, ele informa o CPF na página de pagamento.",
      },
      {
        pergunta: "Quem recebe o lance?",
        resposta:
          'Quem fez a reserva pelo site, em "Minhas reservas", com os lances daquela reserva. Os amigos do time recebem quando ele compartilha. Por isso, o replay também é um motivo para o jogador reservar pelo sistema da arena.',
      },
      {
        pergunta: "Já uso um app de reservas. O que muda?",
        resposta:
          "O replay: o lance do jogo vai para quem reservou pelo sistema da arena, e isso dá ao jogador mais um motivo para reservar com você.",
      },
      {
        pergunta: "Onde fica o dinheiro das reservas?",
        resposta:
          "Na conta de pagamento da arena, no Asaas. O jogador paga por Pix ou cartão ao reservar, e o dinheiro cai direto nessa conta. O extrato fica lá mesmo. As tarifas do pagamento online a gente explica na conversa.",
      },
      {
        pergunta: "E se eu não quiser o pagamento online?",
        resposta:
          'Dá para usar sem ele. Sem conta de pagamento ligada, a reserva fica como "pagar na arena": o jogador reserva pelo site e paga na arena, como hoje. A agenda, o lembrete da véspera e o replay funcionam do mesmo jeito.',
      },
      {
        pergunta: "Quanto tempo o lance fica guardado?",
        resposta:
          "7 dias. Depois, ele é apagado sozinho. Enquanto isso, o lance aparece só para quem fez a reserva e no painel da arena.",
      },
      {
        pergunta: "Quanto custa?",
        resposta:
          "Nas primeiras quadras, o piloto é gratuito. As condições, e o que vem depois do piloto, a gente combina na conversa.",
      },
    ],
  },

  /**
   * §10.9. O botão do WhatsApp e o formulário (com o assunto `replay`) vêm de
   * `landingContent`; `linkApp` é o rótulo do link discreto para `appUrl`.
   */
  chamada: {
    titulo: "Quer o piloto na sua quadra?",
    texto:
      "Mande a sua cidade e quantas quadras você tem. Você fala direto com quem monta o equipamento e escreve o código.",
    /** Antes do formulário. */
    formIntro: 'Prefere o formulário? Ele já vem com o assunto "Replay para quadras".',
    linkApp: "Ver o site de reservas, como o jogador vê",
  },

  /**
   * §10.10. A imagem de compartilhamento é a do site, com o alternativo
   * `landingContent.seo.ogImageAlt`; o canônico é `/replay` (REPLAY_PATH).
   */
  seo: {
    title: "Replay e reservas para quadras de aluguel | Strukti Soluções",
    description:
      "Reserva, pagamento por Pix ou cartão e o lance do jogo no celular, num sistema só para quadras de aluguel. Piloto gratuito nas primeiras quadras.",
    ogTitle: "Replay para quadras: reservas, pagamento e o lance no celular",
    ogDescription:
      "O jogador reserva e paga pelo celular, aperta um botão na beira da quadra e recebe o lance. Piloto gratuito nas primeiras quadras de aluguel.",
  },

  /**
   * §10.11: o texto alternativo de cada print. A moldura (celular ou
   * computador) e onde cada um entra estão na mesma tabela. O render do botão
   * e o pôster do vídeo têm alternativo vazio.
   */
  telas: {
    busca: { alt: "A busca de arenas no celular, com a Arena Exemplo no resultado." },
    arena: {
      alt: 'A página da Arena Exemplo no celular, com o endereço, o link "Como chegar" e os horários livres da Quadra 1 com o preço.',
    },
    pagamento: {
      alt: "A confirmação da reserva no celular, com o aviso de que o horário fica guardado por 10 minutos enquanto o jogador paga.",
    },
    "minhas-reservas-lance": {
      alt: '"Minhas reservas" no celular, com o lance da reserva aberto e os botões "Baixar vídeo" e "Compartilhar".',
    },
    "painel-agenda": { alt: "A agenda do painel da Arena Exemplo, com as reservas do dia em cada quadra." },
    "painel-horarios": { alt: "Os horários e os preços da Quadra 1 no painel, dia por dia da semana." },
    "painel-camera-lances": {
      alt: "A página da Quadra 1 no painel, com a câmera online, o botão cadastrado e a lista de lances gravados.",
    },
    "folha-qr": {
      alt: "A folha para imprimir, com o nome da Arena Exemplo e o QR que abre a página dela, desfocado neste print.",
    },
  } satisfies Record<TelaPrintNome, { alt: string }>,
} as const;
