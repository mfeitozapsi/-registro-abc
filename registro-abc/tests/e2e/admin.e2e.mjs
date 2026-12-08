// Testes de interface (navegador real) da área administrativa (#/admin).
// Supabase FALSO, e-mails ".invalid", senhas e códigos FICTÍCIOS: nenhum dado real.
// Executar:  npm run test:e2e
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { iniciarAmbiente, URL_PUBLICA_TESTE, CODIGO, botao } from "./harness.mjs";
import {
  criarServidorAdmin, codigoFicticio, EMAIL_ADMIN, SENHA_ADMIN, EMAIL_COMUM, SENHA_COMUM,
} from "./servidor-admin-falso.mjs";

let amb;
before(async () => { amb = await iniciarAmbiente(); });
after(async () => { await amb.encerrar(); });

const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
const CHAVE_SESSAO = "registro-abc-admin-auth";
const titulo = (p, nome) => p.getByRole("heading", { name: nome, exact: true });
const cartao = (p, apelido) => p.getByRole("listitem").filter({ hasText: apelido });
const dialogo = (p) => p.getByRole("dialog");

async function comAdmin(preparar, corpo, ambiente = amb) {
  const srv = criarServidorAdmin();
  preparar?.(srv);
  const ap = await ambiente.novoAparelho(srv.rpc, { permissions: ["clipboard-read", "clipboard-write"], timezoneId: "America/Sao_Paulo" }, srv.sb);
  try { await corpo({ ...ap, srv, amb: ambiente }); } finally { await ap.contexto.close(); }
}

async function abrirAdmin(ap) { await ap.pagina.goto(`${ap.amb.base}/#/admin`); await titulo(ap.pagina, "Registro ABC").waitFor(); }
async function entrar(ap, email = EMAIL_ADMIN, senha = SENHA_ADMIN) {
  await ap.pagina.getByLabel("E-mail").fill(email);
  await ap.pagina.getByLabel("Senha").fill(senha);
  await botao(ap.pagina, "Entrar").click();
}
async function entrarNoPainel(ap) {
  await abrirAdmin(ap);
  await entrar(ap);
  await ap.pagina.getByText("Painel do psicólogo").waitFor();
}
const chamadas = (ap, filtro) => ap.srv.estado.chamadas.filter(filtro);
const rpcs = (ap, nome) => chamadas(ap, (c) => c.tipo === "rpc" && c.nome === nome);
const auth = (ap, op) => chamadas(ap, (c) => c.tipo === "auth" && c.op === op);
const sessaoGuardada = (p) => p.evaluate((k) => sessionStorage.getItem(k), CHAVE_SESSAO);

/** Nenhuma senha, código de link ou hash em console, erros, HTML ou armazenamento. */
async function semVazamento(ap) {
  const segredos = [SENHA_ADMIN, SENHA_COMUM, "HASH-SECRETO", ...[1, 2, 3, 4, 5].map(codigoFicticio)];
  const alvo = [...ap.registro.console, ...ap.registro.erros].join("\n");
  const guardado = await ap.pagina.evaluate(() => JSON.stringify({ l: { ...localStorage }, s: { ...sessionStorage } }));
  const html = await ap.pagina.content();
  for (const seg of segredos) {
    assert.ok(!alvo.includes(seg), "vazou para o console: " + seg.slice(0, 8));
    assert.ok(!guardado.includes(seg), "gravado no navegador: " + seg.slice(0, 8));
    assert.ok(!html.includes(seg), "presente no HTML: " + seg.slice(0, 8));
  }
  assert.deepEqual(ap.registro.erros, [], "erros de JavaScript na página");
}

// ================================================================== LOGIN
test("login VÁLIDO: abre o painel, guarda a sessão (sessionStorage) e não guarda a senha", async () => {
  await comAdmin((s) => s.semear("Família Existente"), async (ap) => {
    await abrirAdmin(ap);
    await ap.pagina.getByText("Acesso do psicólogo").waitFor();
    assert.equal(await ap.pagina.getByLabel("Senha").getAttribute("type"), "password");
    await entrar(ap);

    await ap.pagina.getByText("Painel do psicólogo").waitFor();
    await ap.pagina.getByText(EMAIL_ADMIN).waitFor();
    await botao(ap.pagina, "Sair").waitFor();
    assert.equal(rpcs(ap, "eh_admin").length, 1, "a permissão é confirmada no servidor (eh_admin)");
    assert.equal(await ap.pagina.getByLabel("Senha").count(), 0, "campo de senha não permanece na tela");

    const sessao = JSON.parse(await sessaoGuardada(ap.pagina));
    assert.deepEqual(sessao, { email: EMAIL_ADMIN }, "a sessão guardada não contém a senha");
    assert.equal(await ap.pagina.evaluate(() => localStorage.length), 0, "nada em localStorage");
    await semVazamento(ap);
  });
});

test("cliente do admin é separado: configuração própria e criado só em #/admin", async () => {
  await comAdmin(null, async (ap) => {
    const config = () => ap.pagina.evaluate(() => globalThis.__criados.map((c) => ({
      persistir: c.opcoes.auth.persistSession, atualizar: c.opcoes.auth.autoRefreshToken,
      chave: c.opcoes.auth.storageKey ?? null, hash: c.opcoes.auth.detectSessionInUrl,
    })));
    // app das famílias: apenas o cliente das famílias (sem sessão), como antes
    await ap.pagina.goto(`${ap.amb.base}/#/f/${CODIGO}`);
    await botao(ap.pagina, "Novo registro").waitFor();
    assert.deepEqual(await config(), [{ persistir: false, atualizar: false, chave: null, hash: false }]);

    // área do admin: cliente próprio, com sessão e chave de armazenamento própria
    await ap.pagina.goto(`${ap.amb.base}/#/admin`);
    await ap.pagina.reload();
    await titulo(ap.pagina, "Registro ABC").waitFor();
    await entrar(ap);
    await ap.pagina.getByText("Painel do psicólogo").waitFor();
    const clientes = await config();
    assert.equal(clientes.length, 2);
    assert.deepEqual(clientes[0], { persistir: false, atualizar: false, chave: null, hash: false });
    assert.deepEqual(clientes[1], { persistir: true, atualizar: true, chave: CHAVE_SESSAO, hash: false });
  });
});

test("login INVÁLIDO: mensagem genérica (não revela se o e-mail existe) e senha apagada", async () => {
  await comAdmin(null, async (ap) => {
    await abrirAdmin(ap);
    await entrar(ap, EMAIL_ADMIN, "senha-errada");
    const aviso = ap.pagina.getByRole("alert");
    await aviso.waitFor();
    assert.equal(await aviso.innerText(), "E-mail ou senha incorretos.");
    assert.equal(await ap.pagina.getByLabel("Senha").inputValue(), "", "senha é apagada após a falha");
    await entrar(ap, "nao-existe@exemplo.invalid", "qualquer-senha");
    await ap.pagina.getByText("E-mail ou senha incorretos.").waitFor();
    assert.equal(await ap.pagina.getByText("Painel do psicólogo").count(), 0);
    assert.equal(rpcs(ap, "eh_admin").length, 0);
    assert.equal(await sessaoGuardada(ap.pagina), null);
    await semVazamento(ap);
  });
});

test("campos vazios não chamam o servidor", async () => {
  await comAdmin(null, async (ap) => {
    await abrirAdmin(ap);
    await botao(ap.pagina, "Entrar").click();
    await ap.pagina.getByText("Informe o e-mail e a senha.").waitFor();
    assert.equal(auth(ap, "signInWithPassword").length, 0);
  });
});

test("usuário SEM permissão de administrador: não vê o painel nem dados, e a sessão é encerrada", async () => {
  await comAdmin((s) => s.semear("Família Confidencial"), async (ap) => {
    await abrirAdmin(ap);
    await entrar(ap, EMAIL_COMUM, SENHA_COMUM);
    await ap.pagina.getByText("Esta conta não tem permissão para acessar o painel.").waitFor();
    assert.equal(await ap.pagina.getByText("Painel do psicólogo").count(), 0);
    assert.equal(await ap.pagina.getByText("Família Confidencial").count(), 0);
    assert.equal(chamadas(ap, (c) => c.tipo === "from").length, 0, "nenhuma consulta a tabelas foi feita");
    assert.equal(auth(ap, "signOut").length, 1, "sessão encerrada");
    assert.equal(await sessaoGuardada(ap.pagina), null);
    await semVazamento(ap);
  });
});

test("o servidor é a barreira: sem permissão, as operações são recusadas mesmo fora da interface", async () => {
  // Simula quem ignora a tela e chama o servidor direto com uma conta comum.
  const srv = criarServidorAdmin();
  srv.semear("Família Confidencial");
  const contexto = { usuario: EMAIL_COMUM };
  assert.equal((await srv.rpc("eh_admin", {}, contexto)).data, false);
  assert.equal((await srv.rpc("admin_criar_familia", { p_apelido: "X" }, contexto)).error.code, "42501");
  assert.equal((await srv.rpc("admin_substituir_link", { p_familia_id: "fam-0001" }, contexto)).error.code, "42501");
  assert.equal((await srv.rpc("admin_revogar_link", { p_link_id: "lnk-0002" }, contexto)).error.code, "42501");
  const lista = await srv.sb("from", { usuario: EMAIL_COMUM, tabela: "familias", colunas: "id, apelido", filtros: [], ordem: null, atualizacao: null });
  assert.deepEqual(lista.data, [], "RLS: lista vazia para quem não é administrador");
  const upd = await srv.sb("from", { usuario: EMAIL_COMUM, tabela: "familias", colunas: "id", filtros: [["id", "fam-0001"]], atualizacao: { ativa: false }, ordem: null });
  assert.deepEqual(upd.data, [], "RLS: nenhuma linha alterada");
  assert.equal(srv.estado.familias[0].ativa, true);
});

test("o painel só aparece depois que o servidor confirma o administrador (nada é consultado antes)", async () => {
  let liberar;
  await comAdmin((s) => { s.semear("Família Existente"); s.estado.portaEhAdmin = new Promise((r) => (liberar = r)); }, async (ap) => {
    await abrirAdmin(ap);
    await entrar(ap);
    await pausa(500);
    assert.equal(await ap.pagina.getByText("Painel do psicólogo").count(), 0);
    assert.equal(await ap.pagina.getByText("Família Existente").count(), 0);
    assert.equal(chamadas(ap, (c) => c.tipo === "from").length, 0, "nenhuma consulta antes da confirmação");
    liberar();
    await ap.pagina.getByText("Família Existente").waitFor();
  });
});

// ================================================================== SESSÃO E LOGOUT
test("LOGOUT: volta ao login, apaga a sessão e remove os dados da tela", async () => {
  await comAdmin((s) => s.semear("Família Existente"), async (ap) => {
    await entrarNoPainel(ap);
    await ap.pagina.getByText("Família Existente").waitFor();
    await botao(ap.pagina, "Sair").click();
    await ap.pagina.getByText("Acesso do psicólogo").waitFor();
    assert.equal(await ap.pagina.getByText("Família Existente").count(), 0);
    assert.equal(auth(ap, "signOut").length, 1);
    assert.equal(await sessaoGuardada(ap.pagina), null);
    await ap.pagina.reload();
    await ap.pagina.getByText("Acesso do psicólogo").waitFor();     // continua deslogado
    assert.equal(await ap.pagina.getByText("Painel do psicólogo").count(), 0);
    await semVazamento(ap);
  });
});

test("LOGOUT sem internet: a sessão local é apagada mesmo assim", async () => {
  await comAdmin(null, async (ap) => {
    await entrarNoPainel(ap);
    ap.srv.estado.rede = true;
    await botao(ap.pagina, "Sair").click();
    await ap.pagina.getByText("Acesso do psicólogo").waitFor();
    assert.equal(await sessaoGuardada(ap.pagina), null, "token não pode permanecer no aparelho");
    ap.srv.estado.rede = false;
    await ap.pagina.reload();
    await ap.pagina.getByText("Acesso do psicólogo").waitFor();
  });
});

test("a sessão é preservada ao recarregar a página (sem pedir a senha de novo)", async () => {
  await comAdmin((s) => s.semear("Família Existente"), async (ap) => {
    await entrarNoPainel(ap);
    await ap.pagina.reload();
    await ap.pagina.getByText("Painel do psicólogo").waitFor();
    await ap.pagina.getByText("Família Existente").waitFor();
    assert.equal(auth(ap, "signInWithPassword").length, 1, "não houve novo login");
    assert.ok(auth(ap, "getUser").length >= 1, "a sessão é conferida no servidor");
    assert.equal(rpcs(ap, "eh_admin").length, 2, "a permissão é conferida de novo");
  });
});

test("sessão recusada pelo servidor (revogada/expirada): volta ao login e apaga o que estava guardado", async () => {
  await comAdmin(null, async (ap) => {
    await entrarNoPainel(ap);
    ap.srv.estado.sessoesInvalidas.add(EMAIL_ADMIN);
    await ap.pagina.reload();
    await ap.pagina.getByText("Acesso do psicólogo").waitFor();
    assert.equal(await ap.pagina.getByText("Painel do psicólogo").count(), 0);
    assert.equal(await sessaoGuardada(ap.pagina), null);
  });
});

test("sessão encerrada em outra aba: o painel é fechado", async () => {
  await comAdmin((s) => s.semear("Família Existente"), async (ap) => {
    await entrarNoPainel(ap);
    await ap.pagina.evaluate(() => globalThis.__emitirAuth("SIGNED_OUT"));
    await ap.pagina.getByText("Sua sessão foi encerrada. Entre novamente.").waitFor();
    assert.equal(await ap.pagina.getByText("Família Existente").count(), 0);
  });
});

// ================================================================== FALHAS DE COMUNICAÇÃO
test("falha de comunicação no login: mensagem simples e nova tentativa", async () => {
  await comAdmin(null, async (ap) => {
    ap.srv.estado.rede = true;
    await abrirAdmin(ap);
    await entrar(ap);
    const aviso = ap.pagina.getByRole("alert");
    await aviso.waitFor();
    assert.match(await aviso.innerText(), /Não foi possível conectar/);
    assert.ok(!/failed to fetch|retryable|supabase/i.test(await aviso.innerText()));
    ap.srv.estado.rede = false;
    await entrar(ap);
    await ap.pagina.getByText("Painel do psicólogo").waitFor();
    await semVazamento(ap);
  });
});

test("falha de comunicação ao abrir com sessão guardada: tela de erro e 'Tentar novamente'", async () => {
  await comAdmin(null, async (ap) => {
    await entrarNoPainel(ap);
    ap.srv.estado.rede = true;
    await ap.pagina.reload();
    await titulo(ap.pagina, "Não foi possível conectar").waitFor();
    assert.equal(await ap.pagina.getByText("Painel do psicólogo").count(), 0);
    ap.srv.estado.rede = false;
    await botao(ap.pagina, "Tentar novamente").click();
    await ap.pagina.getByText("Painel do psicólogo").waitFor();
  });
});

test("falha ao carregar a lista: aviso e 'Tentar novamente' funciona", async () => {
  await comAdmin((s) => { s.semear("Família Existente"); }, async (ap) => {
    await entrarNoPainel(ap);
    await ap.pagina.getByText("Família Existente").waitFor();
    ap.srv.estado.falhasRestantes = 2;          // as duas consultas da lista (famílias e links) falham
    await ap.pagina.reload();
    const aviso = ap.pagina.getByRole("alert");
    await aviso.waitFor();
    assert.match(await aviso.innerText(), /Não foi possível concluir a operação/);
    assert.equal(await ap.pagina.getByText("Família Existente").count(), 0);
    await botao(ap.pagina, "Tentar novamente").click();
    await ap.pagina.getByText("Família Existente").waitFor();
  });
});

// ================================================================== LISTA
test("lista de famílias: apelido, cadastro, situação, link e último uso (sem token_hash)", async () => {
  await comAdmin((s) => {
    s.semear("Família Nunca Usou", { link: "ativo", criadaEm: "2026-11-19T12:00:00Z" });
    s.semear("Família Inativa", { ativa: false, link: "ativo", criadaEm: "2026-11-18T12:00:00Z" });
    s.semear("Família Revogada", { link: "revogado", criadaEm: "2026-11-17T12:00:00Z" });
    s.semear("Família Sem Link", { link: "nenhum", criadaEm: "2026-11-16T12:00:00Z" });
    s.semear("Família Existente", { link: "ativo", ultimoUso: "2026-11-22T20:00:00Z", criadaEm: "2026-11-20T12:00:00Z" });
  }, async (ap) => {
    await entrarNoPainel(ap);
    const ex = cartao(ap.pagina, "Família Existente");
    await ex.waitFor();
    const t = await ex.innerText();
    assert.match(t, /Ativa/); assert.match(t, /Cadastrada em\s+20\/11\/2026/); assert.match(t, /Link de acesso\s+Ativo/);
    assert.match(t, /Último uso\s+22\/11\/2026 às 17:00/);
    assert.match(await cartao(ap.pagina, "Nunca Usou").innerText(), /Nunca utilizado/);
    const inativa = await cartao(ap.pagina, "Inativa").innerText();
    assert.match(inativa, /Inativa/); assert.match(inativa, /link não funciona/);
    assert.match(await cartao(ap.pagina, "Revogada").innerText(), /Revogado em 25\/11\/2026/);
    assert.match(await cartao(ap.pagina, "Sem Link").innerText(), /Nenhum link/);
    // ordem: cadastro mais recente primeiro
    const apelidos = await ap.pagina.locator(".admin__apelido").allInnerTexts();
    assert.deepEqual(apelidos, ["Família Existente", "Família Nunca Usou", "Família Inativa", "Família Revogada", "Família Sem Link"]);
    const html = await ap.pagina.content();
    assert.ok(!html.includes("token_hash") && !html.includes("HASH-SECRETO"));
    await semVazamento(ap);
  });
});

test("consultas protegidas: colunas explícitas, nunca token_hash nem '*'", async () => {
  await comAdmin((s) => s.semear("Família Existente"), async (ap) => {
    await entrarNoPainel(ap);
    await ap.pagina.getByText("Família Existente").waitFor();
    const consultas = chamadas(ap, (c) => c.tipo === "from");
    assert.deepEqual(consultas.map((c) => c.tabela).sort(), ["familias", "links_acesso"]);
    for (const c of consultas) { assert.ok(!/token_hash|\*/.test(c.colunas), c.tabela + ": " + c.colunas); }
    assert.equal(consultas.find((c) => c.tabela === "links_acesso").colunas, "id, familia_id, criado_em, revogado_em, ultimo_uso_em");
  });
});

test("lista vazia", async () => {
  await comAdmin(null, async (ap) => {
    await entrarNoPainel(ap);
    await ap.pagina.getByText("Nenhuma família cadastrada ainda.").waitFor();
  });
});

// ================================================================== CADASTRO
test("cadastro de família: confirma, mostra o link de PRODUÇÃO uma única vez, copia, e não grava o código", async () => {
  await comAdmin((s) => s.semear("Família Existente"), async (ap) => {
    await entrarNoPainel(ap);
    await ap.pagina.getByLabel("Apelido da família").fill("  Família Teste Nova  ");
    await botao(ap.pagina, "Cadastrar família").click();

    const d = dialogo(ap.pagina);
    await d.waitFor();
    await titulo(ap.pagina, "Família cadastrada").waitFor();
    await d.getByText("Este link só será exibido agora.").waitFor();
    assert.deepEqual(rpcs(ap, "admin_criar_familia").map((c) => c.params), [{ p_apelido: "Família Teste Nova" }]);

    const link = `${URL_PUBLICA_TESTE}/#/f/${codigoFicticio(1)}`;
    assert.equal(await d.getByLabel("Link de acesso da família").inputValue(), link);
    assert.ok(!link.includes("127.0.0.1"), "o link usa o endereço de produção, não o da página aberta");

    await botao(ap.pagina, "Copiar link").click();
    await d.getByText("Link copiado.").waitFor();
    assert.equal(await ap.pagina.evaluate(() => navigator.clipboard.readText()), link);

    // Esc e toque fora NÃO fecham (evita perder o link por engano)
    await ap.pagina.keyboard.press("Escape");
    await ap.pagina.mouse.click(4, 4);
    await pausa(200);
    assert.equal(await dialogo(ap.pagina).count(), 1);

    await botao(ap.pagina, "Fechar").click();               // já copiou: fecha direto
    await ap.pagina.getByRole("dialog").waitFor({ state: "detached" });
    await cartao(ap.pagina, "Família Teste Nova").waitFor();   // lista atualizada
    assert.match(await cartao(ap.pagina, "Família Teste Nova").innerText(), /Link de acesso\s+Ativo/);
    assert.equal(await ap.pagina.getByLabel("Apelido da família").inputValue(), "", "campo é limpo");

    // o código não pode existir mais em lugar nenhum
    await semVazamento(ap);
    assert.ok(!(await ap.pagina.content()).includes(codigoFicticio(1)));
  });
});

test("fechar sem copiar: pede confirmação; ao confirmar, o código desaparece da tela", async () => {
  await comAdmin(null, async (ap) => {
    await entrarNoPainel(ap);
    await ap.pagina.getByLabel("Apelido da família").fill("Família Teste Nova");
    await botao(ap.pagina, "Cadastrar família").click();
    await dialogo(ap.pagina).waitFor();

    await botao(ap.pagina, "Fechar").click();
    await ap.pagina.getByText("Você ainda não copiou o link. Ele não poderá ser exibido de novo.").waitFor();
    assert.equal(await dialogo(ap.pagina).count(), 1);
    await botao(ap.pagina, "Voltar e copiar").click();
    assert.equal(await ap.pagina.getByText("Você ainda não copiou o link.").count(), 0);

    await botao(ap.pagina, "Fechar").click();
    await botao(ap.pagina, "Fechar mesmo assim").click();
    await ap.pagina.getByRole("dialog").waitFor({ state: "detached" });
    await semVazamento(ap);
  });
});

test("cadastro: validações (vazio, apelido repetido) e falhas não geram link", async () => {
  await comAdmin((s) => s.semear("Família Existente"), async (ap) => {
    await entrarNoPainel(ap);
    await botao(ap.pagina, "Cadastrar família").click();
    await ap.pagina.getByText("Informe o apelido da família.").waitFor();
    assert.equal(rpcs(ap, "admin_criar_familia").length, 0, "apelido vazio não chega ao servidor");

    await ap.pagina.getByLabel("Apelido da família").fill("família existente"); // repetido (sem diferenciar maiúsculas)
    await botao(ap.pagina, "Cadastrar família").click();
    await ap.pagina.getByText("Já existe uma família com esse apelido. Use outro apelido.").waitFor();
    assert.equal(await dialogo(ap.pagina).count(), 0);

    ap.srv.estado.falhasRestantes = 1;                                        // falha de rede
    await ap.pagina.getByLabel("Apelido da família").fill("Família Nova");
    await botao(ap.pagina, "Cadastrar família").click();
    await ap.pagina.getByText(/Não foi possível concluir a operação/).first().waitFor();
    assert.equal(await dialogo(ap.pagina).count(), 0);
    assert.equal(ap.srv.estado.familias.length, 1, "nada foi cadastrado");
    assert.equal(await ap.pagina.getByLabel("Apelido da família").inputValue(), "Família Nova", "o texto digitado é mantido");
  });
});

test("endereço público NÃO configurado: o cadastro e a substituição são bloqueados antes de qualquer alteração", async () => {
  const semUrl = await iniciarAmbiente({ urlPublica: "" });
  try {
    await comAdmin((s) => s.semear("Família Existente"), async (ap) => {
      await entrarNoPainel(ap);
      await ap.pagina.getByLabel("Apelido da família").fill("Família Nova");
      await botao(ap.pagina, "Cadastrar família").click();
      await ap.pagina.getByText(/VITE_URL_PUBLICA_APP/).first().waitFor();
      assert.equal(rpcs(ap, "admin_criar_familia").length, 0, "não cria família sem poder montar o link");

      await ap.pagina.getByRole("button", { name: "Substituir link de Família Existente" }).click();
      await botao(ap.pagina, "Substituir link").click();
      await ap.pagina.getByText(/Nada foi alterado/).waitFor();
      assert.equal(rpcs(ap, "admin_substituir_link").length, 0, "não revoga o link se não pode exibir o novo");
      assert.equal(ap.srv.estado.links.filter((l) => !l.revogado_em).length, 1);
    }, semUrl);
  } finally { await semUrl.encerrar(); }
});

// ================================================================== LINKS
test("substituir link: confirma, revoga o anterior e mostra o novo uma única vez", async () => {
  await comAdmin((s) => s.semear("Família Existente", { ultimoUso: "2026-11-22T20:00:00Z" }), async (ap) => {
    await entrarNoPainel(ap);
    const botaoSubstituir = () => ap.pagina.getByRole("button", { name: "Substituir link de Família Existente" });

    await botaoSubstituir().click();                                      // cancelar não faz nada
    await ap.pagina.getByText(/Substituir o link de “Família Existente”\? O link atual será revogado/).waitFor();
    await botao(ap.pagina, "Cancelar").click();
    assert.equal(rpcs(ap, "admin_substituir_link").length, 0);

    await botaoSubstituir().click();
    await botao(ap.pagina, "Substituir link").click();
    await titulo(ap.pagina, "Novo link gerado").waitFor();
    await dialogo(ap.pagina).getByText(/link anterior de “Família Existente” foi revogado/).waitFor();
    await dialogo(ap.pagina).getByText("Este link só será exibido agora.").waitFor();
    assert.equal(await dialogo(ap.pagina).getByLabel("Link de acesso da família").inputValue(), `${URL_PUBLICA_TESTE}/#/f/${codigoFicticio(1)}`);
    assert.deepEqual(rpcs(ap, "admin_substituir_link").map((c) => c.params), [{ p_familia_id: "fam-0001" }]);

    await botao(ap.pagina, "Copiar link").click();
    await dialogo(ap.pagina).getByText("Link copiado.").waitFor();
    await botao(ap.pagina, "Fechar").click();
    await ap.pagina.getByRole("dialog").waitFor({ state: "detached" });

    const links = ap.srv.estado.links;
    assert.equal(links.length, 2);
    assert.equal(links.filter((l) => !l.revogado_em).length, 1, "um único link ativo");
    assert.equal(links.filter((l) => l.revogado_em).length, 1, "o anterior foi revogado");
    assert.match(await cartao(ap.pagina, "Família Existente").innerText(), /Link de acesso\s+Ativo/);
    await semVazamento(ap);
  });
});

test("revogar link: confirma, atualiza a situação na lista e remove o botão", async () => {
  await comAdmin((s) => s.semear("Família Existente"), async (ap) => {
    await entrarNoPainel(ap);
    const revogar = () => ap.pagina.getByRole("button", { name: "Revogar link de Família Existente" });
    await revogar().click();
    await ap.pagina.getByText(/A família não conseguirá mais acessar o aplicativo até receber um novo link/).waitFor();
    await botao(ap.pagina, "Cancelar").click();
    assert.equal(rpcs(ap, "admin_revogar_link").length, 0);

    await revogar().click();
    await botao(ap.pagina, "Revogar link").click();
    await ap.pagina.getByText("Link de “Família Existente” revogado.").waitFor();
    assert.deepEqual(rpcs(ap, "admin_revogar_link").map((c) => c.params), [{ p_link_id: "lnk-0002" }]);
    await cartao(ap.pagina, "Família Existente").getByText(/Revogado em/).waitFor();
    assert.equal(await revogar().count(), 0, "sem link ativo, não há o que revogar");
    assert.ok(ap.srv.estado.links[0].revogado_em);
    assert.equal(await dialogo(ap.pagina).count(), 0, "revogar não exibe código");
  });
});

// ================================================================== ATIVAR / DESATIVAR
test("desativar e ativar família: pede confirmação, usa permissão de coluna e atualiza a lista", async () => {
  await comAdmin((s) => s.semear("Família Existente"), async (ap) => {
    await entrarNoPainel(ap);
    const alternar = (nome) => ap.pagina.getByRole("button", { name: `${nome} família Família Existente` });

    await alternar("Desativar").click();
    await ap.pagina.getByText(/Desativar “Família Existente”\? Enquanto estiver inativa, o link de acesso não funcionará/).waitFor();
    await botao(ap.pagina, "Cancelar").click();
    assert.equal(chamadas(ap, (c) => c.tipo === "from" && c.atualizacao).length, 0);
    assert.equal(ap.srv.estado.familias[0].ativa, true);

    await alternar("Desativar").click();
    await botao(ap.pagina, "Desativar família").click();
    await ap.pagina.getByText("Família “Família Existente” desativada.").waitFor();
    const [upd] = chamadas(ap, (c) => c.tipo === "from" && c.atualizacao);
    assert.deepEqual({ t: upd.tabela, a: upd.atualizacao, f: upd.filtros }, { t: "familias", a: { ativa: false }, f: [["id", "fam-0001"]] });
    assert.equal(ap.srv.estado.familias[0].ativa, false);
    assert.match(await cartao(ap.pagina, "Família Existente").innerText(), /Inativa/);
    await cartao(ap.pagina, "Família Existente").getByText(/o link não funciona até ela ser ativada/).waitFor();

    await alternar("Ativar").click();
    await ap.pagina.getByText(/Ativar “Família Existente”\? O link de acesso voltará a funcionar/).waitFor();
    await botao(ap.pagina, "Ativar família").click();
    await ap.pagina.getByText("Família “Família Existente” ativada.").waitFor();
    assert.equal(ap.srv.estado.familias[0].ativa, true);
    assert.match(await cartao(ap.pagina, "Família Existente").innerText(), /Ativa/);
  });
});

// ================================================================== FALHAS EM AÇÕES
test("falha de comunicação em uma ação: aviso claro e nada muda na lista", async () => {
  await comAdmin((s) => s.semear("Família Existente"), async (ap) => {
    await entrarNoPainel(ap);
    await ap.pagina.getByText("Família Existente").waitFor();
    ap.srv.estado.falhasRestantes = 1;
    await ap.pagina.getByRole("button", { name: "Revogar link de Família Existente" }).click();
    await botao(ap.pagina, "Revogar link").click();
    const aviso = ap.pagina.getByRole("alert");
    await aviso.waitFor();
    assert.match(await aviso.innerText(), /Não foi possível concluir a operação/);
    assert.match(await cartao(ap.pagina, "Família Existente").innerText(), /Link de acesso\s+Ativo/);
    assert.equal(ap.srv.estado.links[0].revogado_em, null);
    // nova tentativa funciona
    await ap.pagina.getByRole("button", { name: "Revogar link de Família Existente" }).click();
    await botao(ap.pagina, "Revogar link").click();
    await ap.pagina.getByText("Link de “Família Existente” revogado.").waitFor();
  });
});

test("sessão expirada durante uma ação: volta ao login com aviso e nada é alterado", async () => {
  await comAdmin((s) => s.semear("Família Existente"), async (ap) => {
    await entrarNoPainel(ap);
    await ap.pagina.getByText("Família Existente").waitFor();
    ap.srv.estado.jwtExpirado = true;
    await ap.pagina.getByRole("button", { name: "Desativar família Família Existente" }).click();
    await botao(ap.pagina, "Desativar família").click();
    await ap.pagina.getByText("Sua sessão expirou. Entre novamente.").waitFor();
    assert.equal(await ap.pagina.getByText("Família Existente").count(), 0, "dados saem da tela");
    assert.equal(await sessaoGuardada(ap.pagina), null);
    assert.equal(ap.srv.estado.familias[0].ativa, true);
  });
});

// ================================================================== ISOLAMENTO DO FLUXO DAS FAMÍLIAS
test("#/admin não aciona o app das famílias; e as famílias continuam funcionando como antes", async () => {
  await comAdmin(null, async (ap) => {
    const CODIGO_GUARDADO = "AbCdEfGhIjKlMnOpQrStUvWxYz0123456789_-aBcDe";
    await ap.pagina.addInitScript((c) => { if (!localStorage.getItem("registro-abc:acesso")) localStorage.setItem("registro-abc:acesso", c); }, CODIGO_GUARDADO);

    await abrirAdmin(ap);
    await ap.pagina.getByText("Acesso do psicólogo").waitFor();
    assert.equal(ap.registro.chamadas.filter((c) => c.nome.startsWith("familia_")).length, 0, "nenhuma validação de link na área do admin");
    assert.equal(await ap.pagina.evaluate(() => localStorage.getItem("registro-abc:acesso")), CODIGO_GUARDADO, "o código das famílias não é tocado");

    // mesma página, agora o link de uma família: o app das famílias assume
    await ap.pagina.evaluate((c) => { location.hash = `#/f/${c}`; }, CODIGO);
    await botao(ap.pagina, "Novo registro").waitFor();
    await botao(ap.pagina, "Consultar histórico").waitFor();
    assert.equal(ap.registro.chamadas.filter((c) => c.nome === "familia_validar_acesso").length, 1);
  });
});
