import { createClient } from "@supabase/supabase-js";
import { obterConfiguracaoSecretaSupabase } from "@/lib/configuracao/ambiente";

/**
 * Cliente Supabase administrativo EXCLUSIVO DE SERVIDOR.
 * Usado pelo Webhook do WhatsApp e pelo Agendador (timeout de cotações),
 * onde não existe cookie de sessão de navegador.
 *
 * NUNCA importar este arquivo em componentes com 'use client'.
 */
export function criarClienteSupabaseAdministrador() {
  const { urlBanco, chaveSecreta } = obterConfiguracaoSecretaSupabase();

  return createClient(urlBanco, chaveSecreta, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
