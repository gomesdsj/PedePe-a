import { cache } from "react";
import { redirect } from "next/navigation";
import { criarClienteSupabaseServidor } from "@/lib/supabase/clienteServidor";
import {
  normalizarPerfilAdmin,
  PERMISSOES_TOTAIS_SUPER_ADMIN,
  resolverPermissoesUsuario,
  type ChavePermissaoAdmin,
  type MapaPermissoesAdmin,
  type PerfilUsuarioAdmin,
} from "@/lib/usuarios/permissoes";

export type ResultadoVerificacaoAdmin =
  | {
      autorizado: true;
      usuarioId: string;
      email: string;
      nome: string;
      perfil: PerfilUsuarioAdmin;
      permissoes: MapaPermissoesAdmin;
    }
  | {
      autorizado: false;
      motivo:
        | "NAO_AUTENTICADO"
        | "SEM_PERMISSAO_ADMIN"
        | "USUARIO_DESATIVADO";
      usuarioId?: string;
      email?: string;
    };

/**
 * Verifica no servidor (com deduplicação via React.cache por requisição)
 * se existe sessão ativa no Supabase Auth, registro ativo em public.admin_users
 * e resolve a matriz RBAC de permissões do perfil.
 * Retrocompatível caso a migração 0008 ainda não tenha sido executada.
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

    const tentativaRbac = await clienteSupabase
      .from("admin_users")
      .select("user_id, email, full_name, role, is_active, custom_permissions")
      .eq("user_id", usuario.id)
      .maybeSingle();

    if (tentativaRbac.error) {
      // Fallback legado somente quando as colunas da migração 0008 ainda não existem (42703)
      const ehColunaInexistente = tentativaRbac.error.code === "42703";
      if (!ehColunaInexistente) {
        return {
          autorizado: false,
          motivo: "SEM_PERMISSAO_ADMIN",
          usuarioId: usuario.id,
          email: usuario.email ?? "",
        };
      }

      const tentativaLegada = await clienteSupabase
        .from("admin_users")
        .select("user_id, email")
        .eq("user_id", usuario.id)
        .maybeSingle();

      if (tentativaLegada.error || !tentativaLegada.data) {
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
        email: tentativaLegada.data.email,
        nome: tentativaLegada.data.email.split("@")[0] ?? "Administrador",
        perfil: "SUPER_ADMIN",
        permissoes: { ...PERMISSOES_TOTAIS_SUPER_ADMIN },
      };
    }

    const registroAdmin = tentativaRbac.data;
    if (!registroAdmin) {
      return {
        autorizado: false,
        motivo: "SEM_PERMISSAO_ADMIN",
        usuarioId: usuario.id,
        email: usuario.email ?? "",
      };
    }

    if (registroAdmin.is_active === false) {
      return {
        autorizado: false,
        motivo: "USUARIO_DESATIVADO",
        usuarioId: usuario.id,
        email: registroAdmin.email,
      };
    }

    const perfil = normalizarPerfilAdmin(registroAdmin.role);
    let permissoesPerfilBanco: Partial<Record<string, unknown>> | null = null;

    if (perfil !== "SUPER_ADMIN") {
      const { data: linhaPerfil } = await clienteSupabase
        .from("admin_role_permissions")
        .select("permissions")
        .eq("role", perfil)
        .maybeSingle();

      if (linhaPerfil?.permissions && typeof linhaPerfil.permissions === "object") {
        permissoesPerfilBanco = linhaPerfil.permissions as Partial<
          Record<string, unknown>
        >;
      }
    }

    const permissoesIndividuais =
      registroAdmin.custom_permissions &&
      typeof registroAdmin.custom_permissions === "object"
        ? (registroAdmin.custom_permissions as Partial<Record<string, unknown>>)
        : null;

    const permissoes = resolverPermissoesUsuario({
      perfil,
      permissoesPerfilBanco,
      permissoesIndividuais,
    });

    return {
      autorizado: true,
      usuarioId: usuario.id,
      email: registroAdmin.email,
      nome:
        registroAdmin.full_name?.trim() ||
        registroAdmin.email.split("@")[0] ||
        "Administrador",
      perfil,
      permissoes,
    };
  }
);

export async function verificarPermissaoAdminServidor(
  permissao: ChavePermissaoAdmin
): Promise<
  | {
      permitido: true;
      usuarioId: string;
      email: string;
      perfil: PerfilUsuarioAdmin;
    }
  | {
      permitido: false;
      mensagem: string;
    }
> {
  const verificacao = await verificarAdministradorServidor();
  if (!verificacao.autorizado) {
    return {
      permitido: false,
      mensagem:
        verificacao.motivo === "USUARIO_DESATIVADO"
          ? "Seu usuário está desativado. Contate um Administrador Geral."
          : "Acesso negado. Faça login como administrador.",
    };
  }

  if (!verificacao.permissoes[permissao]) {
    return {
      permitido: false,
      mensagem:
        "Seu perfil não tem permissão para esta ação. Solicite liberação em Usuários → Perfis e Permissões.",
    };
  }

  return {
    permitido: true,
    usuarioId: verificacao.usuarioId,
    email: verificacao.email,
    perfil: verificacao.perfil,
  };
}

export async function exigirAdministradorOuRedirecionar() {
  const verificacao = await verificarAdministradorServidor();
  if (!verificacao.autorizado && verificacao.motivo === "NAO_AUTENTICADO") {
    redirect("/admin/entrar");
  }
  return verificacao;
}
