import test from "node:test";
import assert from "node:assert/strict";
import { combinarFamiliasELinks } from "../../src/features/admin/familias.js";
import { formatarData, formatarDataEHora } from "../../src/features/admin/formatadores.js";

const fam = (id, apelido, ativa = true) => ({ id, apelido, ativa, criada_em: "2026-11-20T12:00:00Z" });
const lnk = (id, familia_id, extra = {}) => ({ id, familia_id, criado_em: "2026-11-20T12:00:00Z", revogado_em: null, ultimo_uso_em: null, ...extra });

test("família com link ativo", () => {
  const [r] = combinarFamiliasELinks([fam("f1", "Silva")], [lnk("l1", "f1")]);
  assert.deepEqual(r.link, { situacao: "ativo", id: "l1" });
  assert.equal(r.ativa, true);
  assert.equal(r.apelido, "Silva");
});

test("link revogado e família sem link", () => {
  const r = combinarFamiliasELinks([fam("f1", "A"), fam("f2", "B")], [lnk("l1", "f1", { revogado_em: "2026-11-25T10:00:00Z" })]);
  assert.deepEqual(r[0].link, { situacao: "revogado", id: "l1", revogadoEm: "2026-11-25T10:00:00Z" });
  assert.deepEqual(r[1].link, { situacao: "nenhum", id: null });
});

test("após substituir: o link ativo prevalece sobre os revogados", () => {
  const r = combinarFamiliasELinks([fam("f1", "A")], [
    lnk("novo", "f1", { criado_em: "2026-11-26T10:00:00Z" }),
    lnk("velho", "f1", { revogado_em: "2026-11-26T10:00:00Z" }),
  ]);
  assert.deepEqual(r[0].link, { situacao: "ativo", id: "novo" });
});

test("último uso: o mais recente entre todos os links da família", () => {
  const r = combinarFamiliasELinks([fam("f1", "A"), fam("f2", "B")], [
    lnk("l1", "f1", { ultimo_uso_em: "2026-11-21T10:00:00Z", revogado_em: "2026-11-22T10:00:00Z" }),
    lnk("l2", "f1", { ultimo_uso_em: "2026-11-23T08:00:00Z" }),
    lnk("l3", "f2"),
  ]);
  assert.equal(r[0].ultimoUso, "2026-11-23T08:00:00Z");
  assert.equal(r[1].ultimoUso, null);
});

test("links de uma família não vazam para outra; ordem das famílias é mantida", () => {
  const r = combinarFamiliasELinks([fam("f2", "B"), fam("f1", "A")], [lnk("l1", "f1")]);
  assert.deepEqual(r.map((x) => x.apelido), ["B", "A"]);
  assert.equal(r[0].link.situacao, "nenhum");
});

test("nenhum campo token_hash é copiado para o resultado", () => {
  const r = combinarFamiliasELinks([fam("f1", "A")], [{ ...lnk("l1", "f1"), token_hash: "SEGREDO" }]);
  assert.ok(!JSON.stringify(r).includes("SEGREDO"));
});

test("entradas inválidas não quebram", () => {
  assert.deepEqual(combinarFamiliasELinks(null, undefined), []);
  assert.equal(combinarFamiliasELinks([fam("f1", "A")], null)[0].link.situacao, "nenhum");
});

test("datas no fuso local; valores inválidos viram traço", () => {
  const original = process.env.TZ;
  try {
    process.env.TZ = "America/Sao_Paulo";
    assert.equal(formatarData("2026-11-20T17:35:00Z"), "20/11/2026");
    assert.equal(formatarDataEHora("2026-11-20T17:35:00Z"), "20/11/2026 às 14:35");
    for (const v of [undefined, null, "", "lixo"]) { assert.equal(formatarData(v), "—"); assert.equal(formatarDataEHora(v), "—"); }
  } finally { if (original === undefined) delete process.env.TZ; else process.env.TZ = original; }
});
