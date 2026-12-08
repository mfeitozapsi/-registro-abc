// Montagem do link de acesso da família. Sem dependências (testável em Node).
const FORMATO_CODIGO = /^[A-Za-z0-9_-]{43}$/;

/**
 * Valida e normaliza o endereço PÚBLICO (produção) do aplicativo.
 * Exige https (http só para localhost) e descarta parâmetros e "#".
 * Retorna a origem normalizada (sem barra final) ou null se inválido/ausente.
 */
export function normalizarUrlPublica(valor) {
  if (typeof valor !== "string" || !valor.trim()) return null;
  let url;
  try {
    url = new URL(valor.trim());
  } catch {
    return null;
  }
  const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  if (url.protocol !== "https:" && !(url.protocol === "http:" && local)) return null;
  const caminho = url.pathname.replace(/\/+$/, "");
  return `${url.origin}${caminho}`;
}

/** "https://app.exemplo" + código -> "https://app.exemplo/#/f/<código>" (ou null) */
export function montarLinkDeAcesso(urlPublica, codigo) {
  if (!urlPublica || typeof codigo !== "string" || !FORMATO_CODIGO.test(codigo)) return null;
  return `${urlPublica}/#/f/${codigo}`;
}
