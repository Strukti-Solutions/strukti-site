/**
 * Lista curta da página do replay (os lados do pacote, o piloto, os detalhes
 * técnicos): cada item com um traço na cor de destaque da superfície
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
