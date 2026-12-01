// Paginação do histórico. A função SQL devolve no máximo 100 por chamada;
// usamos páginas de 50 (o padrão da função) e o parâmetro p_deslocamento.
export const TAMANHO_PAGINA = 50;

/** Mantém apenas itens que parecem registros (objeto com id). */
export function normalizarRegistros(lista) {
  return Array.isArray(lista)
    ? lista.filter((r) => r && typeof r === "object" && r.id != null)
    : [];
}

/**
 * Junta a próxima página à lista atual, sem repetir registros (se um registro novo
 * for salvo enquanto a família navega, as páginas deslocam e um item pode se repetir).
 * Preserva a ordem recebida do servidor (mais recente primeiro).
 */
export function mesclarRegistros(atuais, novos) {
  const ids = new Set(atuais.map((r) => r.id));
  return [...atuais, ...novos.filter((r) => !ids.has(r.id))];
}
