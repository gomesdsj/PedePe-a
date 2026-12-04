import Link from "next/link";
import { redirect } from "next/navigation";
import { LogOut, ShieldAlert, UserX } from "lucide-react";
import { verificarAdministradorServidor } from "@/lib/autenticacao/verificarAdministrador";
import { encerrarSessaoAdmin } from "@/lib/admin/acoesAdmin";
import { NavegacaoLateralAdmin } from "@/app/admin/(protegido)/NavegacaoLateralAdmin";

export default async function LayoutAdminProtegido({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const verificacao = await verificarAdministradorServidor();

  if (!verificacao.autorizado) {
    if (verificacao.motivo === "NAO_AUTENTICADO") {
      redirect("/admin/entrar");
    }

    if (verificacao.motivo === "USUARIO_DESATIVADO") {
      return (
        <main className="flex min-h-screen items-center justify-center bg-[#f3f5f8] px-4 py-12 dark:bg-[#0b1626]">
          <div className="superficie-card w-full max-w-lg rounded-2xl border-red-200 p-7 dark:border-red-500/35 sm:p-8">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300">
                <UserX className="h-5 w-5" />
              </span>
              <div>
                <h1 className="text-lg font-extrabold text-slate-900 dark:text-white">
                  Acesso desativado temporariamente
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Conta: {verificacao.email}
                </p>
              </div>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Este usuário foi marcado como inativo em{" "}
              <strong>Usuários e Permissões</strong>. Peça a um Administrador
              Geral para reativar seu acesso.
            </p>
            <form action={encerrarSessaoAdmin} className="mt-6">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f294a] px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-[#173b69]"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sair desta conta
              </button>
            </form>
          </div>
        </main>
      );
    }

    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f3f5f8] px-4 py-12 dark:bg-[#0b1626]">
        <div className="superficie-card w-full max-w-xl rounded-2xl border-orange-200 p-7 dark:border-orange-500/30 sm:p-8">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300">
              <ShieldAlert className="h-5 w-5" />
            </span>
            <div>
              <h1 className="text-lg font-extrabold text-slate-900 dark:text-white">
                Conta autenticada, mas ainda sem permissão de Admin
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Logado como: {verificacao.email}
              </p>
            </div>
          </div>

          <p className="mt-5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Sua conta está autenticada, mas ainda não foi autorizada como membro
            da equipe. Peça a um Administrador Geral para liberar seu acesso em{" "}
            <strong className="text-slate-900 dark:text-white">
              Usuários e Permissões
            </strong>
            .
          </p>

          {process.env.VERCEL !== "1" && (
            <pre className="mt-4 overflow-x-auto rounded-xl border border-slate-200 bg-slate-900 p-4 text-xs text-orange-200 dark:border-slate-700">
{`-- Somente ambiente local (bootstrap inicial):
INSERT INTO public.admin_users (user_id, email, role, is_active)
VALUES ('${verificacao.usuarioId}', '${verificacao.email}', 'SUPER_ADMIN', true)
ON CONFLICT (user_id) DO NOTHING;`}
            </pre>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link
              href="/admin"
              className="rounded-xl bg-orange-600 px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-orange-700"
            >
              Já rodei o SQL — Recarregar
            </Link>
            <form action={encerrarSessaoAdmin}>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-[#2a4365] dark:bg-[#192d48] dark:text-slate-200 dark:hover:bg-[#223b5e]"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sair desta conta
              </button>
            </form>
          </div>
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-dvh bg-[#f3f5f8] text-slate-900 transition-colors duration-150 dark:bg-[#0b1626] dark:text-slate-100 lg:flex">
      <NavegacaoLateralAdmin
        emailAdmin={verificacao.email}
        nomeAdmin={verificacao.nome}
        perfilAdmin={verificacao.perfil}
        permissoes={verificacao.permissoes}
      />
      <main className="min-w-0 flex-1 px-3 pb-24 pt-3 sm:px-4 lg:px-4 lg:py-3">
        <div className="w-full">{children}</div>
      </main>
    </div>
  );
}
