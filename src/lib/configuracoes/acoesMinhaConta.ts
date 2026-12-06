"use server";

import { revalidatePath } from "next/cache";
import { criarClienteSupabaseServidor } from "@/lib/supabase/clienteServidor";
import { criarClienteSupabaseAdministrador } from "@/lib/supabase/clienteAdministrador";
import { verificarAdministradorServidor } from "@/lib/autenticacao/verificarAdministrador";
import {
  esquemaAlterarPropriaSenha,
  esquemaAtualizarNomeProprio,
} from "@/lib/configuracoes/regrasConfiguracoes";

export interface ResultadoAcaoMinhaConta {
  sucesso: boolean;
  mensagem: string;
}

/**
 * Atualiza exclusivamente o `full_name` do próprio usuário autenticado,
 * sem nunca permitir alteração de `role`, `is_active` ou permissões.
 */
export async function atualizarNomeProprioAdmin(
  nomeCompleto: string
): Promise<ResultadoAcaoMinhaConta> {
  const verificacao = await verificarAdministradorServidor();
  if (!verificacao.autorizado) {
    return {
      sucesso: false,
      mensagem: "Sessão expirada. Faça login novamente para atualizar seu perfil.",
    };
  }

  const validacao = esquemaAtualizarNomeProprio.safeParse({ nomeCompleto });
  if (!validacao.success) {
    return {
      sucesso: false,
      mensagem:
        validacao.error.issues[0]?.message ?? "Nome inválido.",
    };
  }

  const clienteAdmin = criarClienteSupabaseAdministrador();
  const { error } = await clienteAdmin
    .from("admin_users")
    .update({ full_name: validacao.data.nomeCompleto })
    .eq("user_id", verificacao.usuarioId);

  if (error) {
    return {
      sucesso: false,
      mensagem: "Não foi possível atualizar seu nome no banco de dados.",
    };
  }

  revalidatePath("/admin", "layout");
  revalidatePath("/admin/configuracoes");

  return {
    sucesso: true,
    mensagem: "Seu nome de exibição foi atualizado com sucesso!",
  };
}

/**
 * Altera a senha do próprio administrador logado diretamente no Supabase Auth.
 */
export async function alterarPropriaSenhaAdmin(parametros: {
  novaSenha: string;
  confirmarSenha: string;
}): Promise<ResultadoAcaoMinhaConta> {
  const verificacao = await verificarAdministradorServidor();
  if (!verificacao.autorizado) {
    return {
      sucesso: false,
      mensagem: "Sessão expirada. Faça login novamente para alterar sua senha.",
    };
  }

  const validacao = esquemaAlterarPropriaSenha.safeParse(parametros);
  if (!validacao.success) {
    return {
      sucesso: false,
      mensagem:
        validacao.error.issues[0]?.message ?? "Verifique os requisitos da nova senha.",
    };
  }

  const clienteSupabase = await criarClienteSupabaseServidor();
  const { error } = await clienteSupabase.auth.updateUser({
    password: validacao.data.novaSenha,
  });

  if (error) {
    return {
      sucesso: false,
      mensagem:
        "Não foi possível alterar a senha no Supabase Auth. Tente novamente em instantes.",
    };
  }

  return {
    sucesso: true,
    mensagem:
      "Senha alterada com sucesso! Use a nova senha no próximo login no PedePeça.",
  };
}
