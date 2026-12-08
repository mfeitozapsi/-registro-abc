// Substitui @supabase/supabase-js nos testes de interface: nenhuma chamada de rede.
// As respostas vêm do teste, por window.__rpc (RPCs) e window.__sb (login e consultas).
// A sessão do administrador é guardada no "storage" informado nas opções do cliente
// (como faz a biblioteca real), para que recarregar a página e o logout se comportem de verdade.
globalThis.__criados = globalThis.__criados ?? [];
globalThis.__authCbs = globalThis.__authCbs ?? [];
globalThis.__emitirAuth = (evento) => globalThis.__authCbs.slice().forEach((cb) => cb(evento, null));

export function createClient(url, chave, opcoes) {
  globalThis.__criados.push({ url, chave, opcoes });
  const auth = opcoes?.auth ?? {};
  const armazem = auth.persistSession ? auth.storage : null;
  let memoria = null;
  const lerSessao = () => {
    try { return JSON.parse(armazem ? armazem.getItem(auth.storageKey) : memoria); } catch { return null; }
  };
  const guardarSessao = (s) => {
    const texto = s ? JSON.stringify(s) : null;
    if (armazem) { if (texto) armazem.setItem(auth.storageKey, texto); else armazem.removeItem(auth.storageKey); } else memoria = texto;
  };
  const usuario = () => lerSessao()?.email ?? null;
  const sb = (op, args) => globalThis.__sb(op, args);

  const consulta = (tabela) => {
    const e = { tabela, colunas: null, ordem: null, filtros: [], atualizacao: null, usuario: usuario() };
    const q = {
      select(c) { e.colunas = c ?? "*"; return q; },
      order(col, o) { e.ordem = [col, o?.ascending !== false]; return q; },
      eq(col, v) { e.filtros.push([col, v]); return q; },
      update(v) { e.atualizacao = v; return q; },
      then(ok, falha) { return sb("from", e).then(ok, falha); },
    };
    return q;
  };

  return {
    rpc: (nome, params) => globalThis.__rpc(nome, params, { usuario: usuario() }),
    from: consulta,
    auth: {
      async signInWithPassword(credenciais) {
        const r = await sb("signInWithPassword", credenciais);
        if (!r.error) guardarSessao({ email: credenciais.email });
        return r;
      },
      async signOut() {
        const r = await sb("signOut", { usuario: usuario() });
        if (!r.error) guardarSessao(null); // como a biblioteca: sem erro de rede, apaga a sessão local
        return r;
      },
      async getUser() {
        const s = lerSessao();
        if (!s) return { data: { user: null }, error: { name: "AuthSessionMissingError", message: "Auth session missing!", status: 400 } };
        return sb("getUser", { usuario: s.email });
      },
      stopAutoRefresh() {},
      onAuthStateChange(cb) {
        globalThis.__authCbs.push(cb);
        return { data: { subscription: { unsubscribe() { globalThis.__authCbs = globalThis.__authCbs.filter((x) => x !== cb); } } } };
      },
    },
  };
}
