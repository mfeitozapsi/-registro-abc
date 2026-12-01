// Mensagens do histórico. Sem detalhes técnicos e sem o código de acesso.
const MENSAGENS = {
  falha_de_comunicacao:
    "Não foi possível carregar seus registros. Verifique sua conexão com a internet e tente novamente.",
  link_invalido: "Seu link de acesso não está mais ativo. Peça um novo link ao seu psicólogo.",
  muitas_tentativas:
    "Houve muitas tentativas em pouco tempo. Aguarde alguns minutos e tente novamente.",
  nao_configurado: "O aplicativo não está disponível no momento. Tente novamente mais tarde.",
};

export function mensagemDeErroDoHistorico(erro) {
  return MENSAGENS[erro] ?? "Não foi possível carregar seus registros. Tente novamente.";
}

/** Repetir a tentativa só faz sentido se o problema pode passar sozinho. */
export function podeTentarNovamente(erro) {
  return erro !== "link_invalido" && erro !== "nao_configurado";
}
