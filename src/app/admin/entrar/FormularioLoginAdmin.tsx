"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Loader2, LogIn } from "lucide-react";
import { criarClienteSupabaseNavegador } from "@/lib/supabase/clienteNavegador";

export function FormularioLoginAdmin() {
  const roteador = useRouter();
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erroMensagem, setErroMensagem] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);

  async function lidarComEnvio(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setErroMensagem(null);
    setCarregando(true);

    try {
      const clienteSupabase = criarClienteSupabaseNavegador();
      const { error } = await clienteSupabase.auth.signInWithPassword({
        email: email.trim(),
        password: senha,
      });

      if (error) {
        setErroMensagem(
          "E-mail ou senha inválidos. Verifique seu usuário em Authentication → Users no Supabase."
        );
        setCarregando(false);
        return;
      }

      roteador.push("/admin");
      roteador.refresh();
    } catch {
      setErroMensagem(
        "Não foi possível conectar ao servidor de autenticação. Tente novamente."
      );
      setCarregando(false);
    }
  }

  return (
    <form onSubmit={lidarComEnvio} className="mt-6 space-y-4">
      <div>
        <label
          htmlFor="email-admin"
          className="block text-xs font-semibold text-slate-300"
        >
          E-mail do administrador
        </label>
        <input
          id="email-admin"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="seu-email@dominio.com"
          className="mt-1.5 min-h-[46px] w-full rounded-xl border border-white/15 bg-[#0b0f14] px-3.5 py-2.5 text-base text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none sm:text-sm"
        />
      </div>

      <div>
        <label
          htmlFor="senha-admin"
          className="block text-xs font-semibold text-slate-300"
        >
          Senha
        </label>
        <input
          id="senha-admin"
          name="senha"
          type="password"
          autoComplete="current-password"
          required
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
          placeholder="••••••••"
          className="mt-1.5 min-h-[46px] w-full rounded-xl border border-white/15 bg-[#0b0f14] px-3.5 py-2.5 text-base text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none sm:text-sm"
        />
      </div>

      {erroMensagem && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200"
        >
          {erroMensagem}
        </div>
      )}

      <button
        type="submit"
        disabled={carregando}
        className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-extrabold text-slate-950 transition hover:bg-emerald-400 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {carregando ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Entrando...
          </>
        ) : (
          <>
            <LogIn className="h-4 w-4" />
            Entrar no Painel PedePeça
          </>
        )}
      </button>
    </form>
  );
}
