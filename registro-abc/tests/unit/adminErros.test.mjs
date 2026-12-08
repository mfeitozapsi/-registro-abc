import test from "node:test";
import assert from "node:assert/strict";
import { classificarErroAuth, classificarErroSessao, classificarErroConsulta } from "../../src/services/adminErros.js";
import { mensagemDeLogin, mensagemDeOperacao } from "../../src/features/admin/mensagensAdmin.js";

test("login: credenciais erradas, limite de tentativas e falhas de rede", () => {
  assert.equal(classificarErroAuth({ code: "invalid_credentials", status: 400 }), "credenciais_invalidas");
  assert.equal(classificarErroAuth({ status: 400 }), "credenciais_invalidas");
  assert.equal(classificarErroAuth({ status: 429 }), "muitas_tentativas");
  assert.equal(classificarErroAuth({ code: "over_request_rate_limit" }), "muitas_tentativas");
  assert.equal(classificarErroAuth({ name: "AuthRetryableFetchError", status: 0 }), "falha_de_comunicacao");
  assert.equal(classificarErroAuth({ status: 500 }), "falha_de_comunicacao");
  assert.equal(classificarErroAuth(null), null);
});

test("sessão: ausente ou inválida x falha de rede", () => {
  assert.equal(classificarErroSessao({ name: "AuthSessionMissingError" }), "sessao_ausente");
  assert.equal(classificarErroSessao({ status: 401 }), "sessao_ausente");
  assert.equal(classificarErroSessao({ name: "AuthRetryableFetchError", status: 0 }), "falha_de_comunicacao");
});

test("consultas e RPCs: códigos SQL e HTTP viram códigos simples", () => {
  assert.equal(classificarErroConsulta({ code: "PGRST301", message: "JWT expired" }, 401), "sessao_expirada");
  assert.equal(classificarErroConsulta({ message: "JWT expired" }, 200), "sessao_expirada");
  assert.equal(classificarErroConsulta({ code: "42501", message: "acesso_negado" }, 403), "sem_permissao");
  assert.equal(classificarErroConsulta({ code: "23505" }, 409), "apelido_duplicado");
  assert.equal(classificarErroConsulta({ code: "23514" }, 400), "apelido_invalido");
  assert.equal(classificarErroConsulta({ code: "P0002", message: "familia_nao_encontrada" }, 400), "nao_encontrado");
  assert.equal(classificarErroConsulta({ message: "Failed to fetch" }, 0), "falha_de_comunicacao");
  assert.equal(classificarErroConsulta({ code: "XX000" }, 500), "falha_de_comunicacao");
  assert.equal(classificarErroConsulta(null), null);
});

test("mensagens: português, sem termos técnicos e sem repetir o texto do erro", () => {
  const tecnico = /supabase|rpc|sql|postgres|jwt|pgrst|undefined|null|http|stack/i;
  for (const e of ["credenciais_invalidas", "muitas_tentativas", "falha_de_comunicacao", "sem_permissao", "sessao_expirada", "sessao_encerrada", "campos_vazios", "qualquer"]) {
    const m = mensagemDeLogin(e); assert.ok(m.length > 10); assert.doesNotMatch(m, tecnico);
  }
  for (const e of ["falha_de_comunicacao", "sem_permissao", "apelido_duplicado", "apelido_invalido", "nao_encontrado", "resposta_inesperada", "qualquer"]) {
    const m = mensagemDeOperacao(e); assert.ok(m.length > 10); assert.doesNotMatch(m, tecnico);
  }
  assert.doesNotMatch(mensagemDeOperacao("QUALQUER_COISA_INESPERADA"), /QUALQUER/);
});

test("login não revela se o e-mail existe", () => {
  assert.equal(mensagemDeLogin("credenciais_invalidas"), "E-mail ou senha incorretos.");
});
