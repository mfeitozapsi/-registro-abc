// Traduz erros do Supabase em códigos simples. Sem dependências (testável em Node).
// Nunca devolve o texto original do erro: ele pode conter detalhes técnicos.

/** Erros de login (Supabase Auth). */
export function classificarErroAuth(erro) {
  if (!erro) return null;
  const status = erro.status;
  if (status === 429 || erro.code === "over_request_rate_limit") return "muitas_tentativas";
  if (erro.code === "invalid_credentials" || erro.code === "email_not_confirmed" || erro.code === "validation_failed") {
    return "credenciais_invalidas";
  }
  if (status === 400 || status === 422) return "credenciais_invalidas";
  return "falha_de_comunicacao"; // rede, servidor fora do ar, resposta inesperada
}

/** Erros ao verificar a sessão existente (getUser). */
export function classificarErroSessao(erro) {
  if (!erro) return null;
  if (erro.name === "AuthSessionMissingError") return "sessao_ausente";
  if (erro.status === 401 || erro.status === 403) return "sessao_ausente";
  return "falha_de_comunicacao";
}

/** Erros de consultas e RPCs (PostgREST). "status" é o status HTTP da resposta. */
export function classificarErroConsulta(erro, status) {
  if (!erro) return null;
  const texto = String(erro.message ?? "");
  if (status === 401 || erro.code === "PGRST301" || /jwt (expired|invalid)|invalid jwt/i.test(texto)) {
    return "sessao_expirada";
  }
  if (erro.code === "42501" || /acesso_negado|permission denied/i.test(texto) || status === 403) return "sem_permissao";
  if (erro.code === "23505") return "apelido_duplicado";
  if (erro.code === "23514") return "apelido_invalido";
  if (erro.code === "P0002") return "nao_encontrado";
  if (status === 429) return "muitas_tentativas";
  return "falha_de_comunicacao";
}
