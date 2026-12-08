import { normalizarUrlPublica } from "./linkDeAcesso.js";

// Endereço de PRODUÇÃO do app, usado nos links das famílias (ver .env.example).
// Nunca usamos o endereço da página aberta: em um deploy de teste (preview) isso
// geraria links que apontam para o ambiente errado.
export const URL_PUBLICA = normalizarUrlPublica(import.meta.env.VITE_URL_PUBLICA_APP);
