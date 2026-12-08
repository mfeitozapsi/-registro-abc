import test from "node:test";
import assert from "node:assert/strict";
import { normalizarUrlPublica, montarLinkDeAcesso } from "../../src/features/admin/linkDeAcesso.js";

const CODIGO = "AbCdEfGhIjKlMnOpQrStUvWxYz0123456789_-aBcDe"; // FICTÍCIO, 43 caracteres

test("endereço público de produção é normalizado", () => {
  assert.equal(normalizarUrlPublica("https://registro-abc.vercel.app"), "https://registro-abc.vercel.app");
  assert.equal(normalizarUrlPublica("  https://registro-abc.vercel.app/  "), "https://registro-abc.vercel.app");
  assert.equal(normalizarUrlPublica("https://exemplo.com.br/app/"), "https://exemplo.com.br/app");
  assert.equal(normalizarUrlPublica("https://exemplo.com.br/?x=1#/admin"), "https://exemplo.com.br");
});

test("http só é aceito para localhost", () => {
  assert.equal(normalizarUrlPublica("http://localhost:5173"), "http://localhost:5173");
  assert.equal(normalizarUrlPublica("http://127.0.0.1:5173/"), "http://127.0.0.1:5173");
  assert.equal(normalizarUrlPublica("http://registro-abc.vercel.app"), null);
});

test("valores ausentes ou inválidos retornam null (nunca caem no endereço da página)", () => {
  for (const v of [undefined, null, "", "   ", "registro-abc.vercel.app", "javascript:alert(1)", "ftp://x.com", 42]) {
    assert.equal(normalizarUrlPublica(v), null, String(v));
  }
});

test("link de acesso: <endereço>/#/f/<código>", () => {
  assert.equal(montarLinkDeAcesso("https://app.exemplo", CODIGO), `https://app.exemplo/#/f/${CODIGO}`);
});

test("sem endereço público ou com código fora do formato, não monta link", () => {
  assert.equal(montarLinkDeAcesso(null, CODIGO), null);
  assert.equal(montarLinkDeAcesso("", CODIGO), null);
  for (const c of ["", "abc", CODIGO + "x", CODIGO.slice(1), undefined, null, "com espaço " + "x".repeat(32)]) {
    assert.equal(montarLinkDeAcesso("https://app.exemplo", c), null);
  }
});

test("o link montado é reconhecido pelo app das famílias", async () => {
  const { extrairCodigoDoHash } = await import("../../src/features/acesso/codigoAcesso.js");
  const link = montarLinkDeAcesso("https://app.exemplo", CODIGO);
  assert.deepEqual(extrairCodigoDoHash(new URL(link).hash), { presente: true, codigo: CODIGO });
});
