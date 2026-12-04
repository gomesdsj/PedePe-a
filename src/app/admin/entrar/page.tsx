import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Lock, ShieldCheck } from "lucide-react";
import { criarClienteSupabaseServidor } from "@/lib/supabase/clienteServidor";
import { FormularioLoginAdmin } from "@/app/admin/entrar/FormularioLoginAdmin";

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
    <main className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-3xl border border-white/10 bg-[#121923] p-7 shadow-2xl sm:p-8">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 hover:text-emerald-300"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Voltar para o PedePeça
        </Link>

        <div className="mt-6 flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
            <Lock className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-xl font-extrabold text-white">
              Painel Administrativo
            </h1>
            <p className="text-xs text-slate-400">
              PedePeça • Criciúma, São Leopoldo e Novo Hamburgo
            </p>
          </div>
        </div>

        <FormularioLoginAdmin />

        <div className="mt-6 flex items-start gap-2 rounded-xl border border-white/10 bg-[#0b0f14]/80 p-3.5 text-[11px] leading-relaxed text-slate-400">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          <p>
            Acesso protegido por <strong>Supabase Auth + RLS</strong>. Para o
            primeiro acesso, crie seu usuário em{" "}
            <span className="text-slate-200">Authentication → Users</span> no
            painel do Supabase e autorize seu ID na tabela{" "}
            <code className="text-slate-200">admin_users</code>.
          </p>
        </div>
      </div>
    </main>
  );
}
