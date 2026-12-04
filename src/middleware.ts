import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";

interface CookieParaGravar {
  name: string;
  value: string;
  options: CookieOptions;
}

/**
 * Middleware de segurança do PedePeça:
 * 1. Mantém a sessão do Supabase Auth atualizada via cookies;
 * 2. Bloqueia qualquer acesso não autenticado às rotas /admin/*
 *    (exceto /admin/entrar), redirecionando para o login.
 */
export async function middleware(requisicao: NextRequest) {
  const urlBanco = process.env.NEXT_PUBLIC_BANCO_SUPABASE_URL;
  const chavePublica = process.env.NEXT_PUBLIC_BANCO_SUPABASE_CHAVE_PUBLICA;

  if (!urlBanco || !chavePublica) {
    return new NextResponse(
      "Serviço temporariamente indisponível: variáveis do Supabase ausentes.",
      { status: 503 }
    );
  }

  let resposta = NextResponse.next({
    request: {
      headers: requisicao.headers,
    },
  });

  const clienteSupabase = createServerClient(urlBanco, chavePublica, {
    cookies: {
      getAll() {
        return requisicao.cookies.getAll();
      },
      setAll(cookiesParaGravar: CookieParaGravar[]) {
        cookiesParaGravar.forEach(({ name, value }) =>
          requisicao.cookies.set(name, value)
        );
        resposta = NextResponse.next({
          request: requisicao,
        });
        cookiesParaGravar.forEach(({ name, value, options }) =>
          resposta.cookies.set(name, value, options)
        );
      },
    },
  });

  const {
    data: { user: usuarioAutenticado },
  } = await clienteSupabase.auth.getUser();

  const caminhoAtual = requisicao.nextUrl.pathname;
  const rotaAdminProtegida =
    caminhoAtual.startsWith("/admin") && caminhoAtual !== "/admin/entrar";

  if (rotaAdminProtegida && !usuarioAutenticado) {
    const urlLogin = requisicao.nextUrl.clone();
    urlLogin.pathname = "/admin/entrar";
    return NextResponse.redirect(urlLogin);
  }

  return resposta;
}

export const config = {
  matcher: ["/admin/:path*"],
};
