import { cache } from "react";
import { redirect } from "next/navigation";
import { criarClienteSupabaseServidor } from "@/lib/supabase/clienteServidor";

export type ResultadoVerificacaoAdmin =
  | {
      autorizado: true;
      usuarioId: string;
      email: string;
    }
  | {
      autorizado: false;
      motivo: "NAO_AUTENTICADO" | "SEM_PERMISSAO_ADMIN";
      usuarioId?: string;
      email?: string;
    };

/**
 * Verifica no servidor (com deduplicação via React.cache por requisição)
 * se existe sessão ativa no Supabase Auth e permissão em public.admin_users.
 */
export const verificarAdministradorServidor = cache(
  async (): Promise<ResultadoVerificacaoAdmin> => {
    const clienteSupabase = await criarClienteSupabaseServidor();
    const {
      data: { user: usuario },
      error: erroAuth,
    } = await clienteSupabase.auth.getUser();

    if (erroAuth || !usuario) {
      return { autorizado: false, motivo: "NAO_AUTENTICADO" };
    }

    const { data: registroAdmin, error: erroAdmin } = await clienteSupabase
      .from("admin_users")
      .select("user_id, email")
      .eq("user_id", usuario.id)
      .maybeSingle();

    if (erroAdmin || !registroAdmin) {
      return {
        autorizado: false,
        motivo: "SEM_PERMISSAO_ADMIN",
        usuarioId: usuario.id,
        email: usuario.email ?? "",
      };
    }

    return {
      autorizado: true,
      usuarioId: usuario.id,
      email: registroAdmin.email,
    };
  }
);

export async function exigirAdministradorOuRedirecionar() {
  const verificacao = await verificarAdministradorServidor();
  if (!verificacao.autorizado && verificacao.motivo === "NAO_AUTENTICADO") {
    redirect("/admin/entrar");
  }
  return verificacao;
}
