import test from "node:test";
import assert from "node:assert/strict";
import { TAMANHO_PAGINA, mesclarRegistros, normalizarRegistros } from "../../src/features/historico/paginacao.js";
import { mensagemDeErroDoHistorico, podeTentarNovamente } from "../../src/features/historico/mensagensErro.js";

const r = (id) => ({ id, comportamento: id });

test("página de 50, dentro do máximo de 100 aceito pela função SQL", () => {
  assert.equal(TAMANHO_PAGINA, 50);
  assert.ok(TAMANHO_PAGINA <= 100);
});

test("mesclar mantém a ordem recebida e acrescenta a nova página ao final", () => {
  assert.deepEqual(mesclarRegistros([r("a"), r("b")], [r("c"), r("d")]).map((x) => x.id), ["a", "b", "c", "d"]);
});

test("mesclar não repete registros já exibidos", () => {
  assert.deepEqual(mesclarRegistros([r("a"), r("b")], [r("b"), r("c")]).map((x) => x.id), ["a", "b", "c"]);
});

test("mesclar não altera as listas originais", () => {
  const a = [r("a")], n = [r("b")];
  mesclarRegistros(a, n);
  assert.equal(a.length, 1); assert.equal(n.length, 1);
});

test("normalizar descarta itens inválidos e aceita apenas listas", () => {
  assert.deepEqual(normalizarRegistros([r("a"), null, 5, "x", {}, { id: null }, r("b")]).map((x) => x.id), ["a", "b"]);
  for (const v of [undefined, null, {}, "lista"]) assert.deepEqual(normalizarRegistros(v), []);
});

test("mensagens do histórico: em português, sem termos técnicos", () => {
  const tecnico = /supabase|rpc|p_codigo|sql|postgres|undefined|null|erro_|http/i;
  for (const e of ["falha_de_comunicacao", "link_invalido", "muitas_tentativas", "nao_configurado", "qualquer_outro"]) {
    const m = mensagemDeErroDoHistorico(e);
    assert.ok(m.length > 20); assert.doesNotMatch(m, tecnico);
  }
  assert.doesNotMatch(mensagemDeErroDoHistorico("qualquer_outro"), /qualquer_outro/);
});

test("tentar novamente só é oferecido quando o problema pode passar sozinho", () => {
  assert.equal(podeTentarNovamente("falha_de_comunicacao"), true);
  assert.equal(podeTentarNovamente("muitas_tentativas"), true);
  assert.equal(podeTentarNovamente("link_invalido"), false);
  assert.equal(podeTentarNovamente("nao_configurado"), false);
});
