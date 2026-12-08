import { obterClienteAdmin, descartarClienteAdmin } from "./supabaseAdmin.js";
import { classificarErroAuth, classificarErroSessao, classificarErroConsulta } from "./adminErros.js";

// Operações da área administrativa. Toda a autorização acontece NO SERVIDOR:
//  - leituras e alterações passam pelas políticas RLS (só quem está em public.admins);
//  - criar/substituir/revogar link são as funções admin_* (conferem o administrador).
// Esconder telas no navegador não protege nada; aqui só consumimos o que o servidor permite.
//
// Regras: nunca consultar o hash do código (nem select "*"); nunca registrar em console;
// o código do link (retornado uma única vez) só é entregue a quem chama.
//
// Todas devolvem { ok: true, ... } ou { ok: false, erro: "<código>" }.
// Códigos: credenciais_invalidas, muitas_tentativas, sessao_expirada, sem_permissao,
// apelido_duplicado, apelido_invalido, nao_encontrado, resposta_inesperada,
// falha_de_comunicacao, nao_configurado.

const FALHA = { ok: false, erro: "falha_de_comunicacao" };

async function executar(operacao) {
  let cliente;
  try {
    cliente = obterClienteAdmin();
  } catch {
    return { ok: false, erro: "nao_configurado" }; // por exemplo, chave secreta no lugar da pública
  }
  if (!cliente) return { ok: false, erro: "nao_configurado" };
  try {
    return await operacao(cliente);
  } catch {
    return FALHA;
  }
}

const erroDeConsulta = (erro, status) => ({ ok: false, erro: classificarErroConsulta(erro, status) });

// ------------------------------------------------------------------ autenticação
/** Login com e-mail e senha (Supabase Auth). A senha não é guardada por este app. */
export function entrar(email, senha) {
  return executar(async (c) => {
    const { data, error } = await c.auth.signInWithPassword({ email, password: senha });
    if (error) return { ok: false, erro: classificarErroAuth(error) };
    return { ok: true, email: data?.user?.email ?? email };
  });
}

/** Encerra a sessão. Mesmo sem internet, a sessão local é apagada. */
export async function sair() {
  try {
    const cliente = obterClienteAdmin();
    await cliente?.auth.signOut({ scope: "local" });
  } catch { /* o encerramento local abaixo garante a saída */ }
  descartarClienteAdmin();
  return { ok: true };
}

/** Há sessão válida? (getUser consulta o servidor: não confia apenas no que está guardado) */
export function verificarSessao() {
  return executar(async (c) => {
    const { data, error } = await c.auth.getUser();
    if (error) {
      const tipo = classificarErroSessao(error);
      if (tipo !== "sessao_ausente") return FALHA;
      // "invalida": havia uma sessão guardada, mas o servidor a recusou (deve ser apagada)
      return { ok: true, logado: false, invalida: error.name !== "AuthSessionMissingError" };
    }
    if (!data?.user) return { ok: true, logado: false };
    return { ok: true, logado: true, email: data.user.email ?? "" };
  });
}

/** Pergunta ao servidor (RPC eh_admin) se o usuário logado é administrador. */
export function ehAdmin() {
  return executar(async (c) => {
    const { data, error, status } = await c.rpc("eh_admin");
    if (error) return erroDeConsulta(error, status);
    return { ok: true, admin: data === true };
  });
}

/** Avisa quando a sessão for encerrada (outra aba, expiração). Retorna a função de cancelar. */
export function aoEncerrarSessao(callback) {
  try {
    const cliente = obterClienteAdmin();
    if (!cliente) return () => {};
    const { data } = cliente.auth.onAuthStateChange((evento) => {
      if (evento === "SIGNED_OUT") callback(); // apenas avisa; não chama o Supabase aqui dentro
    });
    return () => { try { data?.subscription?.unsubscribe(); } catch { /* nada */ } };
  } catch {
    return () => {};
  }
}

// ------------------------------------------------------------------ famílias e links
// Colunas pedidas explicitamente (a coluna do hash do código NUNCA é consultada).
const COLUNAS_FAMILIAS = "id, apelido, ativa, criada_em";
const COLUNAS_LINKS = "id, familia_id, criado_em, revogado_em, ultimo_uso_em";

/** Famílias e links (protegidos por RLS). Devolve as duas listas; o app as combina. */
export function listarFamiliasELinks() {
  return executar(async (c) => {
    const [familias, links] = await Promise.all([
      c.from("familias").select(COLUNAS_FAMILIAS).order("criada_em", { ascending: false }),
      c.from("links_acesso").select(COLUNAS_LINKS).order("criado_em", { ascending: false }),
    ]);
    if (familias.error) return erroDeConsulta(familias.error, familias.status);
    if (links.error) return erroDeConsulta(links.error, links.status);
    if (!Array.isArray(familias.data) || !Array.isArray(links.data)) return { ok: false, erro: "resposta_inesperada" };
    return { ok: true, familias: familias.data, links: links.data };
  });
}

function lerCodigo(data) {
  return data && typeof data.codigo === "string" && data.codigo ? { ok: true, codigo: data.codigo } : { ok: false, erro: "resposta_inesperada" };
}

/** admin_criar_familia(p_apelido) -> { ok, codigo } (o código só existe nesta resposta) */
export function criarFamilia(apelido) {
  return executar(async (c) => {
    const { data, error, status } = await c.rpc("admin_criar_familia", { p_apelido: apelido });
    if (error) return erroDeConsulta(error, status);
    return lerCodigo(data);
  });
}

/** admin_substituir_link(p_familia_id) -> { ok, codigo }: revoga o link atual e cria outro */
export function substituirLink(familiaId) {
  return executar(async (c) => {
    const { data, error, status } = await c.rpc("admin_substituir_link", { p_familia_id: familiaId });
    if (error) return erroDeConsulta(error, status);
    return lerCodigo(data);
  });
}

/** admin_revogar_link(p_link_id) */
export function revogarLink(linkId) {
  return executar(async (c) => {
    const { error, status } = await c.rpc("admin_revogar_link", { p_link_id: linkId });
    if (error) return erroDeConsulta(error, status);
    return { ok: true };
  });
}

/** Ativa ou desativa uma família (o administrador pode atualizar apenas apelido e ativa). */
export function definirAtiva(familiaId, ativa) {
  return executar(async (c) => {
    const { data, error, status } = await c
      .from("familias")
      .update({ ativa })
      .eq("id", familiaId)
      .select("id, ativa");
    if (error) return erroDeConsulta(error, status);
    // A RLS não gera erro quando não há permissão: apenas nenhuma linha é alterada.
    if (!Array.isArray(data) || data.length !== 1) return { ok: false, erro: "sem_permissao" };
    return { ok: true };
  });
}
