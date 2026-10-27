import { PRINTS_PRONTOS, replayContent, type TelaPrintNome } from "@/content/replay";

/** O tamanho em que cada moldura é capturada (Tarefa B5): o celular em pé e o computador. */
const TAMANHO = {
  celular: { largura: 390, altura: 844 },
  computador: { largura: 1440, altura: 900 },
} as const;

export type MolduraTela = keyof typeof TAMANHO;

/** O aviso do quadro de um print que ainda não foi tirado (plano 2026-10-26, Tarefa B6). */
const PRINT_PENDENTE = "Print pendente";

/**
 * Uma tela do app do replay, tirada da arena de demonstração (spec
 * 2026-10-26-pagina-replay, §7 e Q9/Q16): `<picture>` com o AVIF e o PNG de
 * reserva, dentro da moldura do celular ou do navegador, com o selo "Telas
 * reais do sistema, com dados de demonstração".
 *
 * Enquanto o print não está em `PRINTS_PRONTOS` (a página é feita antes dos
 * prints, decisão de 27/10/2026), a moldura é a mesma, com a tela do mesmo
 * tamanho, e dentro dela o aviso "Print pendente" e o texto alternativo do
 * print, à vista: nada de `<img>` quebrada, e nada de selo de "telas reais"
 * sobre um quadro que ainda não é tela. A página não vai ao ar assim (o teste
 * de src/content/replay.test.ts exige os 8 prints com a chave ligada).
 */
export function TelaPrint({ nome, moldura }: { nome: TelaPrintNome; moldura: MolduraTela }) {
  const pronto = PRINTS_PRONTOS.includes(nome);
  const { alt } = replayContent.telas[nome];
  const { largura, altura } = TAMANHO[moldura];

  return (
    <figure className={`tela-print tela-print--${moldura}`} data-tela={nome} data-pronto={pronto ? "true" : "false"}>
      <div className="tela-print__moldura">
        <div className="tela-print__tela">
          {pronto ? (
            <picture>
              <source type="image/avif" srcSet={`/replay/telas/${nome}.avif`} />
              <img
                src={`/replay/telas/${nome}.png`}
                alt={alt}
                width={largura}
                height={altura}
                loading="lazy"
                decoding="async"
              />
            </picture>
          ) : (
            <div className="tela-print__pendente">
              <p className="tela-print__aviso">{PRINT_PENDENTE}</p>
              <p className="tela-print__alt">{alt}</p>
            </div>
          )}
        </div>
      </div>
      {pronto && <figcaption className="tela-print__selo">{replayContent.selos.demonstracao}</figcaption>}
    </figure>
  );
}
