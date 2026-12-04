import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ShieldCheck, Wrench } from "lucide-react";
import { criarClienteSupabaseServidor } from "@/lib/supabase/clienteServidor";
import { FormularioLoginAdmin } from "@/app/admin/entrar/FormularioLoginAdmin";
import { BotaoAlternarTema } from "@/components/BotaoAlternarTema";

export const metadata = {
  title: "Entrar no Painel Admin — PedePeça",
};

export default async function PaginaLoginAdmin() {
  const clienteSupabase = await criarClienteSupabaseServidor();
  const {
    data: { user: usuarioAutenticado },
  } = await clienteSupabase.auth.getUser();

  if (usuarioAutenticado) {
    redirect("/admin");
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-[#f3f5f8] px-4 py-12 transition-colors duration-150 dark:bg-[#0b1626]">
      <div className="w-full max-w-[430px]">
        <div className="mb-6 flex items-center justify-between gap-2">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 transition hover:text-[#0f294a] dark:text-slate-300 dark:hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Voltar ao site
          </Link>

          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-2 text-base font-extrabold text-[#0f294a] dark:text-white">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-orange-600 text-white shadow-xs">
                <Wrench className="h-4 w-4" strokeWidth={2.5} />
              </span>
              Pede<span className="text-orange-600 dark:text-orange-400">Peça</span>
            </span>
            <BotaoAlternarTema />
          </div>
        </div>

        <div className="superficie-card overflow-hidden rounded-2xl">
          <div className="h-1.5 w-full bg-gradient-to-r from-[#0f294a] via-[#1d4ed8] to-orange-600" />
          <div className="p-6 sm:p-8">
            <div className="space-y-1">
              <h1 className="text-xl font-extrabold tracking-tight text-[#0f294a] dark:text-white">
                Acesso ao Painel Comercial
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Central operacional • Criciúma, São Leopoldo e Novo Hamburgo
              </p>
            </div>

            <FormularioLoginAdmin />

            <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-[11px] leading-relaxed text-slate-600 dark:border-[#243955] dark:bg-[#0e1b2d] dark:text-slate-300">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#0f294a] dark:text-orange-400" />
              <p>
                Protegido por{" "}
                <strong className="text-[#0f294a] dark:text-white">
                  Supabase Auth + RLS
                </strong>
                . Apenas contas autorizadas em{" "}
                <code className="rounded bg-slate-200/80 px-1 py-0.5 text-slate-800 dark:bg-slate-800 dark:text-slate-200">
                  admin_users
                </code>{" "}
                acessam os dados.
              </p>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
