// Testes de interface (navegador real) da consulta ao histórico.
// Supabase FALSO e dados FICTÍCIOS: nenhum dado real de famílias.
// Executar:  npm run test:e2e
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import {
  CODIGO, RESP_OK, SALVO, FALHA_REDE, resp, TEXTOS,
  iniciarAmbiente, irAteARevisao, botao, chamadasDe,
} from "./harness.mjs";

let amb;
before(async () => { amb = await iniciarAmbiente(); });
after(async () => { await amb.encerrar(); });

const SP = { timezoneId: "America/Sao_Paulo" };
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
const titulo = (pagina, nome) => pagina.getByRole("heading", { name: nome });
const abrir = (pagina) => pagina.goto(`${amb.base}/#/f/${CODIGO}`);
const itens = (pagina) => pagina.locator(".historico__item");

async function comAparelho(rpc, opcoes, corpo) {
  const ap = await amb.novoAparelho(rpc, opcoes);
  try { await corpo(ap); } finally { await ap.contexto.close(); }
}

/** n registros FICTÍCIOS, do mais recente (i = 0) ao mais antigo; um por hora, a partir de 20/11/2026 17:35 UTC. */
function registrosFalsos(n, extra = () => ({})) {
  const base = Date.UTC(2026, 10, 20, 17, 35);
  return Array.from({ length: n }, (_, i) => ({
    id: `reg-${String(i).padStart(4, "0")}`,
    ocorrido_em: new Date(base - i * 3600_000).toISOString(),
    antecedente: `antecedente ${i}`,
    comportamento: `comportamento ${i}`,
    intervencao: `intervenção ${i}`,
    consequencia: `consequência ${i}`,
    criado_em: new Date(base - i * 3600_000).toISOString(),
    ...extra(i),
  }));
}

/** Servidor falso que pagina de verdade (p_limite / p_deslocamento), como a função SQL. */
const servidor = (lista) => async (nome, p) => {
  if (nome === "familia_validar_acesso") return RESP_OK;
  if (nome === "familia_listar_registros") {
    const limite = Math.min(Math.max(p.p_limite ?? 50, 1), 100);
    return { data: { ok: true, registros: lista.slice(p.p_deslocamento ?? 0, (p.p_deslocamento ?? 0) + limite) }, error: null };
  }
  throw new Error("chamada inesperada: " + nome);
};

async function semVazamento({ pagina, registro }) {
  const tudo = [...registro.console, ...registro.erros].join("\n");
  assert.ok(!tudo.includes(CODIGO), "código vazou para o console");
  assert.ok(!(await pagina.content()).includes(CODIGO), "código apareceu no HTML");
  assert.ok(!pagina.url().includes(CODIGO), "código na barra de endereço");
  assert.deepEqual(registro.erros, [], "erros de JavaScript na página");
}
const abrirHistorico = async (pagina) => {
  await botao(pagina, "Consultar histórico").click();
  await titulo(pagina, "Histórico de registros").waitFor();
};

// ------------------------------------------------------------------ LISTA
test("lista: mais recente primeiro, data e horário locais, resumo de 100 caracteres", async () => {
  const longo = "x".repeat(150);
  const lista = registrosFalsos(4, (i) => i === 1 ? { comportamento: longo } : i === 2 ? { comportamento: "" } : i === 3 ? { comportamento: "Linha 1\n\nLinha   2" } : {});
  await comAparelho(servidor(lista), SP, async (ap) => {
    await abrir(ap.pagina);
    await abrirHistorico(ap.pagina);
    await itens(ap.pagina).first().waitFor();
    assert.equal(await itens(ap.pagina).count(), 4);

    const textos = await itens(ap.pagina).allInnerTexts();
    // mesma ordem do servidor (mais recente -> mais antigo), horários no fuso local (UTC-3)
    assert.match(textos[0], /^20\/11\/2026 às 14:35\s+comportamento 0$/);
    assert.match(textos[1], /^20\/11\/2026 às 13:35/);
    assert.match(textos[2], /^20\/11\/2026 às 12:35\s+Comportamento não preenchido$/);
    assert.match(textos[3], /^20\/11\/2026 às 11:35\s+Linha 1 Linha 2$/);
    // resumo: 100 caracteres + reticências
    assert.ok(textos[1].endsWith("x".repeat(100) + "…"), "resumo deve ter 100 caracteres e reticências");
    assert.ok(!textos[1].includes("x".repeat(101)));
    assert.equal(await botao(ap.pagina, "Carregar mais registros").count(), 0, "poucos registros: sem botão");
    await semVazamento(ap);
  });
});

test("fuso local: o mesmo registro aparece em horários diferentes conforme o aparelho", async () => {
  const lista = registrosFalsos(1);
  for (const [tz, esperado] of [["America/Sao_Paulo", "20/11/2026 às 14:35"], ["Asia/Tokyo", "21/11/2026 às 02:35"]]) {
    await comAparelho(servidor(lista), { timezoneId: tz }, async (ap) => {
      await abrir(ap.pagina); await abrirHistorico(ap.pagina);
      await itens(ap.pagina).first().waitFor();
      assert.match(await itens(ap.pagina).first().innerText(), new RegExp("^" + esperado));
    });
  }
});

// ----------------------------------------------------------------- DETALHE
test("detalhe: os quatro campos aparecem INTEGRALMENTE, exatamente como enviados", async () => {
  const ORIGINAL = {
    antecedente: "  Espaços no início e no fim  \n\nLinha após linha vazia\tcom tab e  dois  espaços.  ",
    comportamento: "Gritou: “não quero!” <b>negrito?</b> & &amp; <script>alert(1)</script> — 100% ação; ñ ç ã é 😀",
    intervencao: "linha1\nlinha2\r\nlinha3 (CRLF)\n",
    consequencia: "Texto longo. ".repeat(250), // ~3.250 caracteres, bem acima do resumo
  };
  const lista = registrosFalsos(2, (i) => i === 0 ? ORIGINAL : {});
  await comAparelho(servidor(lista), SP, async (ap) => {
    let dialogo = false;
    ap.pagina.on("dialog", async (d) => { dialogo = true; await d.dismiss(); });
    await abrir(ap.pagina); await abrirHistorico(ap.pagina);
    await itens(ap.pagina).first().click();
    await titulo(ap.pagina, "Detalhes do registro").waitFor();

    for (const campo of ["antecedente", "comportamento", "intervencao", "consequencia"]) {
      const exibido = await ap.pagina.locator(`[data-campo="${campo}"]`).evaluate((el) => el.textContent);
      assert.equal(exibido, ORIGINAL[campo], `campo "${campo}" foi alterado na exibição`);
    }
    assert.equal(dialogo, false, "HTML/script digitado não pode ser executado");
    assert.equal(await ap.pagina.locator("b").count(), 0, "tags digitadas devem aparecer como texto");

    // títulos iguais aos do formulário e data local
    for (const t of ["Data e horário", "Antecedente", "Comportamento", "Intervenção utilizada", "Consequência imediata"]) {
      await ap.pagina.getByRole("heading", { name: t, exact: true }).waitFor();
    }
    await ap.pagina.getByText("20/11/2026 às 14:35").waitFor();
    // o texto longo NÃO é cortado
    assert.equal((await ap.pagina.locator('[data-campo="consequencia"]').evaluate((el) => el.textContent)).length, ORIGINAL.consequencia.length);
    await semVazamento(ap);
  });
});

test("detalhe: campo vazio mostra 'Não preenchido' (e nada mais é alterado)", async () => {
  const lista = registrosFalsos(1, () => ({ intervencao: "", consequencia: "   " }));
  await comAparelho(servidor(lista), SP, async (ap) => {
    await abrir(ap.pagina); await abrirHistorico(ap.pagina);
    await itens(ap.pagina).first().click();
    await titulo(ap.pagina, "Detalhes do registro").waitFor();
    assert.equal(await ap.pagina.getByText("Não preenchido").count(), 2);
    assert.equal(await ap.pagina.locator('[data-campo="antecedente"]').evaluate((e) => e.textContent), "antecedente 0");
  });
});

// -------------------------------------------------------------- NAVEGAÇÃO
test("navegação: lista -> detalhe -> lista -> início, e histórico atualiza ao reabrir", async () => {
  const lista = registrosFalsos(3);
  await comAparelho(servidor(lista), SP, async (ap) => {
    await abrir(ap.pagina); await abrirHistorico(ap.pagina);
    await itens(ap.pagina).nth(1).click();
    await titulo(ap.pagina, "Detalhes do registro").waitFor();
    assert.equal(await ap.pagina.locator('[data-campo="comportamento"]').innerText(), "comportamento 1");

    await botao(ap.pagina, "Voltar à lista").click();
    await titulo(ap.pagina, "Histórico de registros").waitFor();
    assert.equal(await itens(ap.pagina).count(), 3);
    assert.equal(chamadasDe(ap.registro, "familia_listar_registros").length, 1, "voltar à lista não consulta de novo");

    await itens(ap.pagina).nth(0).click();
    await botao(ap.pagina, "Voltar ao início").click();
    await botao(ap.pagina, "Novo registro").waitFor();

    await abrirHistorico(ap.pagina);                 // reabrir busca de novo (dados atualizados)
    await itens(ap.pagina).first().waitFor();
    assert.equal(chamadasDe(ap.registro, "familia_listar_registros").length, 2);

    await botao(ap.pagina, "Voltar ao início").click();
    await botao(ap.pagina, "Novo registro").waitFor();
    await semVazamento(ap);
  });
});

test("ao voltar do detalhe, a lista retorna à mesma posição de rolagem", async () => {
  await comAparelho(servidor(registrosFalsos(30)), SP, async (ap) => {
    await abrir(ap.pagina); await abrirHistorico(ap.pagina);
    await itens(ap.pagina).first().waitFor();
    await itens(ap.pagina).nth(20).scrollIntoViewIfNeeded();
    const antes = await ap.pagina.evaluate(() => window.scrollY);
    assert.ok(antes > 300);
    await itens(ap.pagina).nth(20).click();
    await titulo(ap.pagina, "Detalhes do registro").waitFor();
    await botao(ap.pagina, "Voltar à lista").click();
    await titulo(ap.pagina, "Histórico de registros").waitFor();
    await pausa(150);
    const depois = await ap.pagina.evaluate(() => window.scrollY);
    assert.ok(Math.abs(depois - antes) < 5, `rolagem antes=${antes} depois=${depois}`);
  });
});

// ------------------------------------------------------------------ ESTADOS
test("estado vazio: orienta e permite voltar ao início", async () => {
  await comAparelho(servidor([]), SP, async (ap) => {
    await abrir(ap.pagina); await abrirHistorico(ap.pagina);
    await ap.pagina.getByText(/Você ainda não tem registros/).waitFor();
    assert.equal(await itens(ap.pagina).count(), 0);
    await botao(ap.pagina, "Voltar ao início").click();
    await botao(ap.pagina, "Novo registro").waitFor();
  });
});

test("falha de comunicação ao carregar: mensagem simples e nova tentativa", async () => {
  let n = 0;
  const lista = registrosFalsos(2);
  await comAparelho(async (nome, p) => {
    if (nome === "familia_listar_registros" && ++n === 1) return FALHA_REDE;
    return servidor(lista)(nome, p);
  }, SP, async (ap) => {
    await abrir(ap.pagina); await abrirHistorico(ap.pagina);
    const aviso = ap.pagina.getByRole("alert");
    await aviso.waitFor();
    const msg = await aviso.innerText();
    assert.match(msg, /Não foi possível carregar seus registros/);
    assert.ok(!/detalhe técnico|supabase|rpc|p_codigo/i.test(msg));
    await botao(ap.pagina, "Tentar novamente").click();
    await itens(ap.pagina).first().waitFor();
    assert.equal(await itens(ap.pagina).count(), 2);
    await semVazamento(ap);
  });
});

test("link revogado durante o uso: mensagem clara, sem nova tentativa", async () => {
  await comAparelho(async (nome) => (nome === "familia_validar_acesso" ? RESP_OK : resp("link_invalido")), SP, async (ap) => {
    await abrir(ap.pagina); await abrirHistorico(ap.pagina);
    await ap.pagina.getByRole("alert").waitFor();
    assert.match(await ap.pagina.getByRole("alert").innerText(), /link de acesso não está mais ativo/);
    assert.equal(await botao(ap.pagina, "Tentar novamente").count(), 0);
    assert.equal(await itens(ap.pagina).count(), 0);
    await botao(ap.pagina, "Voltar ao início").click();
    await semVazamento(ap);
  });
});

test("bloqueio por tentativas: mensagem clara e nova tentativa permitida", async () => {
  await comAparelho(async (nome) => (nome === "familia_validar_acesso" ? RESP_OK : resp("muitas_tentativas")), SP, async (ap) => {
    await abrir(ap.pagina); await abrirHistorico(ap.pagina);
    await ap.pagina.getByRole("alert").waitFor();
    assert.match(await ap.pagina.getByRole("alert").innerText(), /muitas tentativas/);
    assert.equal(await botao(ap.pagina, "Tentar novamente").count(), 1);
  });
});

// ---------------------------------------------------------------- PAGINAÇÃO
test("'Carregar mais registros': carrega todo o histórico, em ordem e sem repetições", async () => {
  const lista = registrosFalsos(120);
  await comAparelho(servidor(lista), SP, async (ap) => {
    await abrir(ap.pagina); await abrirHistorico(ap.pagina);
    await itens(ap.pagina).first().waitFor();
    assert.equal(await itens(ap.pagina).count(), 50);

    await botao(ap.pagina, "Carregar mais registros").click();
    await ap.pagina.waitForFunction(() => document.querySelectorAll(".historico__item").length === 100);
    await botao(ap.pagina, "Carregar mais registros").click();
    await ap.pagina.waitForFunction(() => document.querySelectorAll(".historico__item").length === 120);
    assert.equal(await botao(ap.pagina, "Carregar mais registros").count(), 0, "fim do histórico: sem botão");

    const resumos = await ap.pagina.locator(".historico__resumo").allInnerTexts();
    assert.deepEqual(resumos, lista.map((r) => r.comportamento), "ordem do servidor, sem repetição nem perda");

    const listagens = chamadasDe(ap.registro, "familia_listar_registros").map((c) => c.params);
    assert.deepEqual(listagens.map((p) => p.p_deslocamento), [0, 50, 100]);
    for (const p of listagens) { assert.equal(p.p_limite, 50); assert.equal(p.p_codigo, CODIGO); }
    await semVazamento(ap);
  });
});

test("exatamente 50 registros: o botão aparece e some sem erro ao não haver mais", async () => {
  await comAparelho(servidor(registrosFalsos(50)), SP, async (ap) => {
    await abrir(ap.pagina); await abrirHistorico(ap.pagina);
    await itens(ap.pagina).first().waitFor();
    await botao(ap.pagina, "Carregar mais registros").click();
    await ap.pagina.waitForFunction(() => !document.body.innerText.includes("Carregar mais registros"));
    assert.equal(await itens(ap.pagina).count(), 50);
    assert.equal(await ap.pagina.getByRole("alert").count(), 0);
  });
});

test("falha ao carregar mais: a lista continua, há aviso e nova tentativa funciona", async () => {
  const lista = registrosFalsos(70);
  let falhou = false;
  await comAparelho(async (nome, p) => {
    if (nome === "familia_listar_registros" && p.p_deslocamento === 50 && !falhou) { falhou = true; return FALHA_REDE; }
    return servidor(lista)(nome, p);
  }, SP, async (ap) => {
    await abrir(ap.pagina); await abrirHistorico(ap.pagina);
    await itens(ap.pagina).first().waitFor();
    await botao(ap.pagina, "Carregar mais registros").click();
    await ap.pagina.getByRole("alert").waitFor();
    assert.equal(await itens(ap.pagina).count(), 50, "registros já carregados continuam na tela");
    await botao(ap.pagina, "Carregar mais registros").click();
    await ap.pagina.waitForFunction(() => document.querySelectorAll(".historico__item").length === 70);
    assert.equal(await ap.pagina.getByRole("alert").count(), 0);
  });
});

test("registro repetido entre páginas (novo registro salvo no meio) não duplica na tela", async () => {
  const lista = registrosFalsos(60);
  await comAparelho(async (nome, p) => {
    const r = await servidor(lista)(nome, p);
    if (nome === "familia_listar_registros" && p.p_deslocamento === 50) r.data.registros.unshift(lista[49]); // repete o último da 1ª página
    return r;
  }, SP, async (ap) => {
    await abrir(ap.pagina); await abrirHistorico(ap.pagina);
    await itens(ap.pagina).first().waitFor();
    await botao(ap.pagina, "Carregar mais registros").click();
    await ap.pagina.waitForFunction(() => document.querySelectorAll(".historico__item").length >= 60);
    await pausa(150);
    assert.equal(await itens(ap.pagina).count(), 60);
  });
});

test("toques repetidos em 'Carregar mais' geram uma única chamada", async () => {
  let liberar; const portao = new Promise((r) => (liberar = r));
  const lista = registrosFalsos(80);
  await comAparelho(async (nome, p) => {
    if (nome === "familia_listar_registros" && p.p_deslocamento === 50) await portao;
    return servidor(lista)(nome, p);
  }, SP, async (ap) => {
    await abrir(ap.pagina); await abrirHistorico(ap.pagina);
    await itens(ap.pagina).first().waitFor();
    await ap.pagina.evaluate(() => {
      const b = [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === "Carregar mais registros");
      b.click(); b.click(); b.click();
    });
    await pausa(300);
    assert.equal(chamadasDe(ap.registro, "familia_listar_registros").filter((c) => c.params.p_deslocamento === 50).length, 1);
    liberar();
    await ap.pagina.waitForFunction(() => document.querySelectorAll(".historico__item").length === 80);
  });
});

// --------------------------------------------------------------- SEGURANÇA
test("segurança: só o código de acesso identifica a família; nada fica gravado no aparelho", async () => {
  const lista = registrosFalsos(3, () => ({ antecedente: "CONTEUDO-PRIVADO-DO-REGISTRO" }));
  await comAparelho(servidor(lista), SP, async (ap) => {
    await abrir(ap.pagina); await abrirHistorico(ap.pagina);
    await itens(ap.pagina).first().click();
    await titulo(ap.pagina, "Detalhes do registro").waitFor();

    for (const c of chamadasDe(ap.registro, "familia_listar_registros")) {
      assert.deepEqual(Object.keys(c.params).sort(), ["p_codigo", "p_deslocamento", "p_limite"]);
      assert.equal(c.params.p_codigo, CODIGO);
      assert.ok(!Object.keys(c.params).some((k) => /famil/i.test(k)), "não deve enviar identificador de família");
    }
    // somente leitura: nenhuma função de escrita é chamada no histórico
    assert.equal(chamadasDe(ap.registro, "familia_criar_registro").length, 0);
    const nomes = new Set(ap.registro.chamadas.map((c) => c.nome));
    assert.deepEqual([...nomes].sort(), ["familia_listar_registros", "familia_validar_acesso"]);

    const armazenado = await ap.pagina.evaluate(() => ({
      local: Object.keys(localStorage), sessao: Object.keys(sessionStorage),
      tudo: JSON.stringify({ ...localStorage, ...sessionStorage }),
    }));
    assert.deepEqual(armazenado.local, ["registro-abc:acesso"]);
    assert.deepEqual(armazenado.sessao, []);
    assert.ok(!armazenado.tudo.includes("CONTEUDO-PRIVADO"), "registros não podem ser gravados no aparelho");
    await semVazamento(ap);
  });
});

test("segurança: cada código só enxerga a própria lista (servidor falso por família)", async () => {
  const OUTRA = "ZyXwVuTsRqPoNmLkJiHgFeDcBa9876543210-_AbCdE"; // FICTÍCIO (43 caracteres)
  const familias = { [CODIGO]: registrosFalsos(2, (i) => ({ comportamento: `FAMILIA-A ${i}` })), [OUTRA]: registrosFalsos(2, (i) => ({ comportamento: `FAMILIA-B ${i}` })) };
  const rpc = async (nome, p) => {
    if (!familias[p.p_codigo]) return resp("link_invalido");
    return nome === "familia_validar_acesso" ? RESP_OK : { data: { ok: true, registros: familias[p.p_codigo] }, error: null };
  };
  await comAparelho(rpc, SP, async (ap) => {
    await abrir(ap.pagina); await abrirHistorico(ap.pagina);
    await itens(ap.pagina).first().waitFor();
    const texto = await ap.pagina.locator("body").innerText();
    assert.ok(texto.includes("FAMILIA-A") && !texto.includes("FAMILIA-B"));
  });
});

// ---------------------------------------------------------------- REGRESSÃO
test("regressão: registro salvo pelo formulário aparece no histórico", async () => {
  const guardados = [];
  const rpc = async (nome, p) => {
    if (nome === "familia_validar_acesso") return RESP_OK;
    if (nome === "familia_criar_registro") {
      guardados.unshift({ id: `novo-${guardados.length}`, ocorrido_em: p.p_ocorrido_em, antecedente: p.p_antecedente, comportamento: p.p_comportamento, intervencao: p.p_intervencao, consequencia: p.p_consequencia, criado_em: p.p_ocorrido_em });
      return SALVO;
    }
    return { data: { ok: true, registros: guardados }, error: null };
  };
  await comAparelho(rpc, SP, async (ap) => {
    await abrir(ap.pagina);
    await abrirHistorico(ap.pagina);
    await ap.pagina.getByText(/Você ainda não tem registros/).waitFor();
    await botao(ap.pagina, "Voltar ao início").click();

    await irAteARevisao(ap.pagina);
    await botao(ap.pagina, "Salvar registro").click();
    await titulo(ap.pagina, "Registro finalizado").waitFor();
    await botao(ap.pagina, "Voltar ao início").click();

    await abrirHistorico(ap.pagina);
    await itens(ap.pagina).first().waitFor();
    assert.equal(await itens(ap.pagina).count(), 1);
    assert.match(await itens(ap.pagina).first().innerText(), new RegExp(TEXTOS.comportamento.slice(0, 30)));
    await itens(ap.pagina).first().click();
    assert.equal(await ap.pagina.locator('[data-campo="antecedente"]').evaluate((e) => e.textContent), TEXTOS.antecedente);
    await semVazamento(ap);
  });
});
