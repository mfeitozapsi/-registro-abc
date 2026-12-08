const dois = (n) => String(n).padStart(2, "0");
const valida = (iso) => {
  const d = typeof iso === "string" ? new Date(iso) : null;
  return d && !Number.isNaN(d.getTime()) ? d : null;
};

/** "2026-11-20T17:35:00Z" -> "20/11/2026" (fuso local do aparelho) */
export function formatarData(iso) {
  const d = valida(iso);
  return d ? `${dois(d.getDate())}/${dois(d.getMonth() + 1)}/${d.getFullYear()}` : "—";
}

/** "2026-11-20T17:35:00Z" -> "20/11/2026 às 14:35" (fuso local do aparelho) */
export function formatarDataEHora(iso) {
  const d = valida(iso);
  return d ? `${formatarData(iso)} às ${dois(d.getHours())}:${dois(d.getMinutes())}` : "—";
}
