// Formatação usada na lista do histórico. NÃO é usada no detalhe, onde os campos
// são exibidos exatamente como foram enviados.

export const LIMITE_RESUMO = 100;

/**
 * "2026-11-20T17:35:00+00:00" -> "20/11/2026 às 14:35"
 * Sempre no fuso horário local do aparelho.
 */
export function formatarDataHoraLocal(iso) {
  const d = typeof iso === "string" ? new Date(iso) : null;
  if (!d || Number.isNaN(d.getTime())) return "Data indisponível";
  const dois = (n) => String(n).padStart(2, "0");
  return `${dois(d.getDate())}/${dois(d.getMonth() + 1)}/${d.getFullYear()} às ${dois(d.getHours())}:${dois(d.getMinutes())}`;
}

/**
 * Resumo para a lista: os primeiros 100 caracteres do texto, com quebras de linha
 * e espaços repetidos trocados por um espaço, e "…" se o texto foi cortado.
 * Texto vazio -> "" (a tela mostra "Comportamento não preenchido").
 * Conta caracteres (não unidades internas), para não partir emojis ao meio.
 */
export function resumirTexto(texto, limite = LIMITE_RESUMO) {
  const limpo = String(texto ?? "").replace(/\s+/g, " ").trim();
  if (!limpo) return "";
  const caracteres = Array.from(limpo);
  if (caracteres.length <= limite) return limpo;
  return caracteres.slice(0, limite).join("").trimEnd() + "…";
}
