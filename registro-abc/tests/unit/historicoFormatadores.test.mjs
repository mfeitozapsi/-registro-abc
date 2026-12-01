import test from "node:test";
import assert from "node:assert/strict";
import { formatarDataHoraLocal, resumirTexto, LIMITE_RESUMO } from "../../src/features/historico/formatadores.js";

test("data e horário no fuso local do aparelho", () => {
  const original = process.env.TZ;
  try {
    process.env.TZ = "America/Sao_Paulo"; // UTC-3
    assert.equal(formatarDataHoraLocal("2026-11-20T17:35:00+00:00"), "20/11/2026 às 14:35");
    process.env.TZ = "Asia/Tokyo"; // UTC+9: muda inclusive o dia
    assert.equal(formatarDataHoraLocal("2026-11-20T17:35:00+00:00"), "21/11/2026 às 02:35");
    process.env.TZ = "UTC";
    assert.equal(formatarDataHoraLocal("2026-01-05T09:07:00Z"), "05/01/2026 às 09:07");
  } finally {
    if (original === undefined) delete process.env.TZ; else process.env.TZ = original;
  }
});

test("data ausente ou ilegível não quebra a tela", () => {
  for (const v of [undefined, null, "", "lixo", 123]) assert.equal(formatarDataHoraLocal(v), "Data indisponível");
});

test("resumo: texto curto é mantido por inteiro, sem reticências", () => {
  assert.equal(resumirTexto("Gritou e jogou o lápis."), "Gritou e jogou o lápis.");
});

test("resumo: exatamente 100 caracteres não recebe reticências", () => {
  const t = "a".repeat(100);
  assert.equal(resumirTexto(t), t);
});

test("resumo: acima de 100 caracteres é cortado em 100 e recebe reticências", () => {
  const t = "b".repeat(101);
  assert.equal(resumirTexto(t), "b".repeat(100) + "…");
  assert.equal(LIMITE_RESUMO, 100);
});

test("resumo: quebras de linha e espaços repetidos viram um espaço", () => {
  assert.equal(resumirTexto("  linha 1\n\nlinha   2\t\tfim  "), "linha 1 linha 2 fim");
});

test("resumo: o corte não parte emojis ao meio", () => {
  const t = "😀".repeat(150);
  const r = resumirTexto(t);
  assert.equal(Array.from(r).length, 101); // 100 emojis + "…"
  assert.equal(r, "😀".repeat(100) + "…");
});

test("resumo: vazio, só espaços ou ausente retornam texto vazio", () => {
  for (const v of ["", "   \n\t ", undefined, null]) assert.equal(resumirTexto(v), "");
});
