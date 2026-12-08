import { createClient } from "@supabase/supabase-js";
import { validarChavePublica } from "./seguranca.js";

// Cliente Supabase EXCLUSIVO da área administrativa (login do psicólogo).
// É separado do cliente das famílias (supabaseClient.js, sem sessão): o fluxo das
// famílias continua exatamente como era. Este só é criado quando a rota #/admin é aberta.
//
// Sessão: guardada em sessionStorage, com chave própria. Sobrevive a recarregar a página,
// mas é apagada ao fechar a aba/navegador (mais seguro para dados sensíveis).
// Só URL e chave PÚBLICA: a service_role nunca é usada aqui.
const url = import.meta.env.VITE_SUPABASE_URL;
const chave = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const CHAVE_SESSAO_ADMIN = "registro-abc-admin-auth";

/** false quando as variáveis de ambiente não foram preenchidas. */
export const adminConfigurado = Boolean(url && chave);

let cliente = null;

function armazenamentoDeSessao() {
  try {
    return window.sessionStorage;
  } catch {
    return null; // bloqueado pelo navegador: a sessão fica só na memória
  }
}

/** Cliente do admin (criado na primeira chamada), ou null se não configurado. */
export function obterClienteAdmin() {
  if (!adminConfigurado) return null;
  if (!cliente) {
    validarChavePublica(chave); // lança erro se for chave secreta
    const storage = armazenamentoDeSessao();
    cliente = createClient(url, chave, {
      auth: {
        persistSession: Boolean(storage),
        ...(storage ? { storage } : {}),
        storageKey: CHAVE_SESSAO_ADMIN,
        autoRefreshToken: true,
        detectSessionInUrl: false, // só e-mail e senha: nada de links mágicos ou OAuth
      },
    });
  }
  return cliente;
}

/**
 * Esquece o cliente e a sessão local (usado no logout). Garante o encerramento local
 * mesmo que a chamada de logout ao servidor falhe (por exemplo, sem internet).
 */
export function descartarClienteAdmin() {
  try { cliente?.auth?.stopAutoRefresh?.(); } catch { /* nada a fazer */ }
  cliente = null;
  try {
    const storage = armazenamentoDeSessao();
    storage?.removeItem(CHAVE_SESSAO_ADMIN);
    storage?.removeItem(`${CHAVE_SESSAO_ADMIN}-code-verifier`);
  } catch { /* nada a fazer */ }
}
