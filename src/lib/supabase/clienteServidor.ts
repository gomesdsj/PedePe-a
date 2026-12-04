import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";
import { obterConfiguracaoPublicaSupabase } from "@/lib/configuracao/ambiente";

interface CookieParaGravar {
  name: string;
  value: string;
  options: CookieOptions;
}

/**
 * Cliente Supabase para Server Components e Server Actions autenticados
 * (ex.: telas do painel /admin). Respeita a sessão do usuário e as políticas RLS.
 */
export async function criarClienteSupabaseServidor() {
  const lojaCookies = await cookies();
  const { urlBanco, chavePublica } = obterConfiguracaoPublicaSupabase();

  return createServerClient(urlBanco, chavePublica, {
    cookies: {
      getAll() {
        return lojaCookies.getAll();
      },
      setAll(cookiesParaGravar: CookieParaGravar[]) {
        try {
          cookiesParaGravar.forEach(({ name, value, options }) =>
            lojaCookies.set(name, value, options)
          );
        } catch {
          // Chamado dentro de Server Component (somente leitura);
          // o middleware garante a renovação dos cookies de sessão.
        }
      },
    },
  });
}
