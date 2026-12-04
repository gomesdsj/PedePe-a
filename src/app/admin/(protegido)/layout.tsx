import Link from "next/link";
import { redirect } from "next/navigation";
import { LogOut, ShieldAlert } from "lucide-react";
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

    return (
      <main className="flex min-h-screen items-center justify-center px-4 py-12">
        <div className="w-full max-w-xl rounded-3xl border border-amber-400/30 bg-[#121923] p-7 shadow-2xl sm:p-8">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-400/15 text-amber-300">
              <ShieldAlert className="h-5 w-5" />
            </span>
            <div>
              <h1 className="text-lg font-extrabold text-white">
                Conta autenticada, mas ainda sem permissão de Admin
              </h1>
              <p className="text-xs text-slate-400">
                Logado como: {verificacao.email}
              </p>
            </div>
          </div>

          <p className="mt-5 text-sm leading-relaxed text-slate-300">
            Por segurança (RLS), rode o comando abaixo 1 vez no{" "}
            <strong>SQL Editor</strong> do Supabase para autorizar esta conta:
          </p>

          <pre className="mt-4 overflow-x-auto rounded-xl border border-white/10 bg-[#0b0f14] p-4 text-xs text-emerald-300">
{`INSERT INTO public.admin_users (user_id, email)
VALUES ('${verificacao.usuarioId}', '${verificacao.email}')
ON CONFLICT (user_id) DO NOTHING;`}
          </pre>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link
              href="/admin"
              className="rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-extrabold text-slate-950 hover:bg-emerald-400"
            >
              Já rodei o SQL — Recarregar
            </Link>
            <form action={encerrarSessaoAdmin}>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 px-4 py-2.5 text-xs font-semibold text-slate-300 hover:border-white/30 hover:text-white"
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
    <div className="min-h-dvh bg-[#090d12] text-slate-100 lg:flex">
      <NavegacaoLateralAdmin emailAdmin={verificacao.email} />
      <main className="min-w-0 flex-1 px-3.5 pb-24 pt-4 sm:px-6 lg:px-7 lg:py-6">
        <div className="mx-auto w-full max-w-[1440px]">{children}</div>
      </main>
    </div>
  );
}
