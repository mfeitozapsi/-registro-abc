// Servidor FALSO da área administrativa, para os testes de interface.
// Reproduz as regras do Supabase real que importam aqui:
//  - RLS: quem não é administrador recebe listas vazias e não altera nada;
//  - permissões por coluna: pedir token_hash (ou "*") em links_acesso é recusado;
//  - admin_* recusam quem não é administrador (42501 acesso_negado);
//  - o código do link só aparece na resposta de criar/substituir.
// Nenhum dado real: e-mails ".invalid", senhas fictícias e códigos fictícios.
export const EMAIL_ADMIN = "psicologo@exemplo.invalid";
export const SENHA_ADMIN = "senha-ficticia-123";
export const EMAIL_COMUM = "comum@exemplo.invalid";
export const SENHA_COMUM = "outra-senha-ficticia-456";

/** Código fictício de 43 caracteres válidos. */
export const codigoFicticio = (n) => `CodigoFicticio${n}_`.padEnd(43, "Z");

export function criarServidorAdmin() {
  const s = {
    familias: [], links: [], proximo: 1,
    rede: false,                 // sem internet
    falhasRestantes: 0,          // as próximas N operações de dados falham (rede)
    jwtExpirado: false,          // sessão expirada nas operações de dados
    sessoesInvalidas: new Set(), // e-mails cujo token já não vale no servidor
    portaEhAdmin: null,          // Promise: segura a resposta de eh_admin
    chamadas: [],                // RPCs e consultas recebidas
    codigos: 0,
  };
  const usuarios = {
    [EMAIL_ADMIN]: { senha: SENHA_ADMIN, admin: true },
    [EMAIL_COMUM]: { senha: SENHA_COMUM, admin: false },
  };
  const novoId = (p) => `${p}-${String(s.proximo++).padStart(4, "0")}`;
  const agora = () => new Date().toISOString();

  const erroRede = { data: null, error: { message: "TypeError: Failed to fetch", code: "" }, status: 0 };
  const erroAuthRede = { data: { user: null, session: null }, error: { name: "AuthRetryableFetchError", message: "Failed to fetch", status: 0 } };
  const erroJwt = { data: null, error: { code: "PGRST301", message: "JWT expired" }, status: 401 };
  const ok = (data) => ({ data, error: null, status: 200 });
  const negado = (msg = "acesso_negado") => ({ data: null, error: { code: "42501", message: msg }, status: 403 });

  /** Falhas gerais das operações de dados (antes de olhar permissões). */
  function barreira(email, ehAdminRpc = false) {
    if (s.rede) return erroRede;
    // "falhasRestantes" simula falhas nas consultas e operações, não na checagem eh_admin
    if (!ehAdminRpc && s.falhasRestantes > 0) { s.falhasRestantes--; return erroRede; }
    if (s.jwtExpirado || !email || s.sessoesInvalidas.has(email)) return erroJwt;
    return null;
  }

  /** Cria família de teste. link: "ativo" | "revogado" | "nenhum". */
  function semear(apelido, { ativa = true, link = "ativo", ultimoUso = null, criadaEm = agora() } = {}) {
    const f = { id: novoId("fam"), apelido, ativa, criada_em: criadaEm };
    s.familias.unshift(f);
    if (link !== "nenhum") {
      s.links.unshift({
        id: novoId("lnk"), familia_id: f.id, token_hash: "HASH-SECRETO-NAO-DEVE-SAIR",
        criado_em: criadaEm, revogado_em: link === "revogado" ? "2026-11-25T12:00:00Z" : null, ultimo_uso_em: ultimoUso,
      });
    }
    return f;
  }

  function criarLink(familiaId) {
    s.links.unshift({ id: novoId("lnk"), familia_id: familiaId, token_hash: "HASH-SECRETO-NAO-DEVE-SAIR", criado_em: agora(), revogado_em: null, ultimo_uso_em: null });
    return s.links[0];
  }

  async function rpc(nome, params, contexto) {
    s.chamadas.push({ tipo: "rpc", nome, params });
    const email = contexto?.usuario ?? null;
    if (nome === "eh_admin") {
      if (s.portaEhAdmin) await s.portaEhAdmin;
      const falha = barreira(email, true); if (falha) return falha;
      return ok(usuarios[email]?.admin === true);
    }
    if (nome === "familia_validar_acesso") return ok({ ok: true }); // o app das famílias não é o foco aqui
    if (!nome.startsWith("admin_")) throw new Error("RPC inesperada: " + nome);

    const falha = barreira(email); if (falha) return falha;
    if (usuarios[email]?.admin !== true) return negado();

    if (nome === "admin_criar_familia") {
      const apelido = String(params.p_apelido ?? "").trim();
      if (!apelido || apelido.length > 80) return { data: null, error: { code: "23514", message: "check constraint" }, status: 400 };
      if (s.familias.some((f) => f.apelido.toLowerCase() === apelido.toLowerCase())) {
        return { data: null, error: { code: "23505", message: "duplicate key value violates unique constraint" }, status: 409 };
      }
      const f = { id: novoId("fam"), apelido, ativa: true, criada_em: agora() };
      s.familias.unshift(f);
      const l = criarLink(f.id);
      return ok({ familia_id: f.id, link_id: l.id, codigo: codigoFicticio(++s.codigos) });
    }
    if (nome === "admin_substituir_link") {
      if (!s.familias.some((f) => f.id === params.p_familia_id)) return { data: null, error: { code: "P0002", message: "familia_nao_encontrada" }, status: 400 };
      s.links.filter((l) => l.familia_id === params.p_familia_id && !l.revogado_em).forEach((l) => { l.revogado_em = agora(); });
      const l = criarLink(params.p_familia_id);
      return ok({ familia_id: params.p_familia_id, link_id: l.id, codigo: codigoFicticio(++s.codigos) });
    }
    if (nome === "admin_revogar_link") {
      const l = s.links.find((x) => x.id === params.p_link_id);
      if (!l) return { data: null, error: { code: "P0002", message: "link_nao_encontrado" }, status: 400 };
      l.revogado_em = l.revogado_em ?? agora();
      return ok(null);
    }
    throw new Error("RPC admin inesperada: " + nome);
  }

  async function sb(op, args) {
    if (op === "signInWithPassword") {
      s.chamadas.push({ tipo: "auth", op, email: args.email }); // a senha nunca é registrada
      if (s.rede) return erroAuthRede;
      const u = usuarios[args.email];
      if (!u || u.senha !== args.password) {
        return { data: { user: null, session: null }, error: { name: "AuthApiError", code: "invalid_credentials", status: 400, message: "Invalid login credentials" } };
      }
      s.sessoesInvalidas.delete(args.email);
      return { data: { user: { email: args.email }, session: {} }, error: null };
    }
    if (op === "signOut") {
      s.chamadas.push({ tipo: "auth", op });
      if (s.rede) return { error: erroAuthRede.error };
      return { error: null };
    }
    if (op === "getUser") {
      s.chamadas.push({ tipo: "auth", op });
      if (s.rede) return erroAuthRede;
      if (s.sessoesInvalidas.has(args.usuario)) return { data: { user: null }, error: { name: "AuthApiError", status: 401, message: "invalid JWT" } };
      return { data: { user: { email: args.usuario } }, error: null };
    }
    if (op === "from") {
      const { usuario, ...consulta } = args;
      s.chamadas.push({ tipo: "from", ...consulta });
      const falha = barreira(usuario); if (falha) return falha;
      const admin = usuarios[usuario]?.admin === true;
      const colunas = String(consulta.colunas ?? "*").split(",").map((c) => c.trim());

      if (consulta.tabela === "links_acesso" && (colunas.includes("*") || colunas.includes("token_hash"))) {
        return negado("permission denied for table links_acesso"); // permissão por coluna (migração 5)
      }
      const base = consulta.tabela === "familias" ? s.familias : consulta.tabela === "links_acesso" ? s.links : null;
      if (!base) return { data: null, error: { code: "42P01", message: "tabela inexistente" }, status: 404 };

      let linhas = admin ? base.slice() : []; // RLS: não administrador não enxerga nada
      linhas = linhas.filter((l) => consulta.filtros.every(([c, v]) => l[c] === v));

      if (consulta.atualizacao) {
        if (Object.keys(consulta.atualizacao).some((k) => !["apelido", "ativa"].includes(k))) return negado();
        linhas.forEach((l) => Object.assign(l, consulta.atualizacao));
      }
      if (consulta.ordem) {
        const [col, asc] = consulta.ordem;
        linhas.sort((a, b) => (Date.parse(b[col]) - Date.parse(a[col])) * (asc ? -1 : 1));
      }
      const projetadas = linhas.map((l) => Object.fromEntries(colunas.includes("*") ? Object.entries(l) : colunas.map((c) => [c, l[c]])));
      return ok(projetadas);
    }
    throw new Error("operação inesperada: " + op);
  }

  return { estado: s, rpc, sb, semear, usuarios };
}
