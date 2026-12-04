"use client";

import { createBrowserClient } from "@supabase/ssr";
import { obterConfiguracaoPublicaSupabase } from "@/lib/configuracao/ambiente";

/**
 * Cliente Supabase para componentes Client ('use client').
 * Utiliza exclusivamente a chave pública protegida por RLS no PostgreSQL.
 */
export function criarClienteSupabaseNavegador() {
  const { urlBanco, chavePublica } = obterConfiguracaoPublicaSupabase();
  return createBrowserClient(urlBanco, chavePublica);
}
