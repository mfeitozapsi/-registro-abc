// Combina famílias e links (consultas separadas) para exibição no painel.
const tempo = (iso) => (typeof iso === "string" ? Date.parse(iso) : NaN);
const maisRecente = (a, b) => (Number.isNaN(tempo(a)) ? 1 : Number.isNaN(tempo(b)) ? -1 : tempo(b) - tempo(a));

/**
 * Para cada família: situação do link ("ativo" | "revogado" | "nenhum") e último uso.
 * Mantém a ordem recebida das famílias. Não usa nem expõe o hash do código.
 */
export function combinarFamiliasELinks(familias, links) {
  const porFamilia = new Map();
  for (const l of Array.isArray(links) ? links : []) {
    if (!porFamilia.has(l.familia_id)) porFamilia.set(l.familia_id, []);
    porFamilia.get(l.familia_id).push(l);
  }

  return (Array.isArray(familias) ? familias : []).map((f) => {
    const dela = porFamilia.get(f.id) ?? [];
    const ativo = dela.find((l) => !l.revogado_em) ?? null;
    const revogado = dela.filter((l) => l.revogado_em).sort((a, b) => maisRecente(a.revogado_em, b.revogado_em))[0] ?? null;
    const ultimoUso = dela.map((l) => l.ultimo_uso_em).filter(Boolean).sort(maisRecente)[0] ?? null;

    let link = { situacao: "nenhum", id: null };
    if (ativo) link = { situacao: "ativo", id: ativo.id };
    else if (revogado) link = { situacao: "revogado", id: revogado.id, revogadoEm: revogado.revogado_em };

    return { id: f.id, apelido: f.apelido, ativa: f.ativa === true, criadaEm: f.criada_em, link, ultimoUso };
  });
}
