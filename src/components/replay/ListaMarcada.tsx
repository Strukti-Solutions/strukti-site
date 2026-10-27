/**
 * Lista curta da página do replay (os lados do pacote, o piloto, os detalhes
 * técnicos): cada item com um traço curto, ciano no escuro e marinho no papel
 * (globals.css, "Página do replay"). Não é sequência: sem número (MASTER §10).
 */
export function ListaMarcada({ itens, className }: { itens: readonly string[]; className?: string }) {
  return (
    <ul className={className ? `replay-lista ${className}` : "replay-lista"}>
      {itens.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}
