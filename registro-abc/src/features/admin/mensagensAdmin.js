// Mensagens da área administrativa. Sem detalhes técnicos, senhas ou códigos de acesso.
const LOGIN = {
  credenciais_invalidas: "E-mail ou senha incorretos.",
  muitas_tentativas: "Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente novamente.",
  falha_de_comunicacao: "Não foi possível conectar. Verifique sua conexão com a internet e tente novamente.",
  sem_permissao: "Esta conta não tem permissão para acessar o painel.",
  sessao_expirada: "Sua sessão expirou. Entre novamente.",
  sessao_encerrada: "Sua sessão foi encerrada. Entre novamente.",
  campos_vazios: "Informe o e-mail e a senha.",
  nao_configurado: "O aplicativo não está configurado corretamente.",
};

const OPERACAO = {
  falha_de_comunicacao: "Não foi possível concluir a operação. Verifique sua conexão com a internet e tente novamente.",
  sem_permissao: "Você não tem permissão para esta operação, ou o registro não existe mais. Atualize a lista.",
  apelido_duplicado: "Já existe uma família com esse apelido. Use outro apelido.",
  apelido_invalido: "Apelido inválido. Use de 1 a 80 caracteres.",
  nao_encontrado: "Registro não encontrado. Atualize a lista e tente novamente.",
  muitas_tentativas: "Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente novamente.",
  resposta_inesperada: "O servidor enviou uma resposta inesperada. Atualize a lista e confira o resultado antes de repetir.",
  nao_configurado: "O aplicativo não está configurado corretamente.",
};

export const mensagemDeLogin = (erro) => LOGIN[erro] ?? LOGIN.falha_de_comunicacao;
export const mensagemDeOperacao = (erro) => OPERACAO[erro] ?? OPERACAO.falha_de_comunicacao;
export const MENSAGEM_SEM_URL_PUBLICA =
  "O endereço público do aplicativo não está configurado (VITE_URL_PUBLICA_APP). Nenhuma família foi cadastrada.";
