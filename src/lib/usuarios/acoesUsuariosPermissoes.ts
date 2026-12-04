"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { criarClienteSupabaseServidor } from "@/lib/supabase/clienteServidor";
import { criarClienteSupabaseAdministrador } from "@/lib/supabase/clienteAdministrador";
import { verificarPermissaoAdminServidor } from "@/lib/autenticacao/verificarAdministrador";
import {
  CATALOGO_PERMISSOES,
  type MapaPermissoesAdmin,
  type PerfilUsuarioAdmin,
} from "@/lib/usuarios/permissoes";

export interface ResultadoAcaoUsuarios {
  sucesso: boolean;
  mensagem: string;
}

const esquemaPerfilEstrito = z.enum([
  "SUPER_ADMIN",
  "GERENTE",
  "ATENDENTE",
  "ESTOQUE",
]);

const esquemaCriarUsuario = z.object({
  nomeCompleto: z
    .string()
    .trim()
    .min(2, "Informe o nome do usuário (mín. 2 caracteres).")
    .max(80, "Nome muito longo."),
  email: z.string().trim().toLowerCase().email("Informe um e-mail válido."),
  senhaInicial: z
    .string()
    .min(8, "A senha inicial deve ter no mínimo 8 caracteres.")
    .max(72, "Senha muito longa."),
  perfil: esquemaPerfilEstrito,
});

const esquemaAtualizarUsuario = z.object({
  userId: z.string().uuid(),
  perfil: esquemaPerfilEstrito,
  ativo: z.boolean(),
});

export async function criarUsuarioEquipeAdmin(
  _estadoAnterior: ResultadoAcaoUsuarios | null,
  dadosFormulario: FormData
): Promise<ResultadoAcaoUsuarios> {
  const permissao = await verificarPermissaoAdminServidor(
    "gerenciar_usuarios_permissoes"
  );
  if (!permissao.permitido) {
    return { sucesso: false, mensagem: permissao.mensagem };
  }

  const validacao = esquemaCriarUsuario.safeParse({
    nomeCompleto: String(dadosFormulario.get("nomeCompleto") ?? ""),
    email: String(dadosFormulario.get("email") ?? ""),
    senhaInicial: String(dadosFormulario.get("senhaInicial") ?? ""),
    perfil: String(dadosFormulario.get("perfil") ?? "ATENDENTE"),
  });

  if (!validacao.success) {
    return {
      sucesso: false,
      mensagem:
        validacao.error.issues[0]?.message ?? "Dados do usuário inválidos.",
    };
  }

  const { nomeCompleto, email, senhaInicial, perfil } = validacao.data;

  // Impede escalação vertical: somente SUPER_ADMIN pode criar outro SUPER_ADMIN
  if (perfil === "SUPER_ADMIN" && permissao.perfil !== "SUPER_ADMIN") {
    return {
      sucesso: false,
      mensagem:
        "Somente um Administrador Geral (SUPER_ADMIN) pode criar outro Administrador Geral.",
    };
  }

  try {
    const supabaseAdmin = criarClienteSupabaseAdministrador();

    const { data: criadoAuth, error: erroAuth } =
      await supabaseAdmin.auth.admin.createUser({
        email,
        password: senhaInicial,
        email_confirm: true,
        user_metadata: { full_name: nomeCompleto },
      });

    if (erroAuth || !criadoAuth.user) {
      const msg = erroAuth?.message ?? "Não foi possível criar a conta no Auth.";
      return {
        sucesso: false,
        mensagem: msg.toLowerCase().includes("already")
          ? "Já existe uma conta cadastrada com este e-mail no Supabase Auth."
          : `Erro ao criar login: ${msg}`,
      };
    }

    const { error: erroInsertAdmin } = await supabaseAdmin
      .from("admin_users")
      .upsert(
        {
          user_id: criadoAuth.user.id,
          email,
          full_name: nomeCompleto,
          role: perfil,
          is_active: true,
        },
        { onConflict: "user_id" }
      );

    if (erroInsertAdmin) {
      // Rollback no Supabase Auth para não deixar conta órfã bloqueando recadastro
      await supabaseAdmin.auth.admin
        .deleteUser(criadoAuth.user.id)
        .catch(() => {});
      return {
        sucesso: false,
        mensagem:
          "Conta não concluída: faltam colunas da migração 0008 em admin_users. Rode as migrações 0008/0009 no SQL Editor do Supabase.",
      };
    }

    revalidatePath("/admin/usuarios");
    revalidatePath("/admin", "layout");
    return {
      sucesso: true,
      mensagem: `Usuário ${nomeCompleto} (${email}) criado e liberado como ${perfil}!`,
    };
  } catch {
    return {
      sucesso: false,
      mensagem:
        "Erro ao conectar com o Supabase Admin. Verifique BANCO_SUPABASE_CHAVE_SECRETA no .env.local.",
    };
  }
}

export async function atualizarUsuarioEquipeAdmin(
  dadosFormulario: FormData
): Promise<void> {
  const permissao = await verificarPermissaoAdminServidor(
    "gerenciar_usuarios_permissoes"
  );
  if (!permissao.permitido) return;

  const validacao = esquemaAtualizarUsuario.safeParse({
    userId: String(dadosFormulario.get("userId") ?? "").trim(),
    perfil: String(dadosFormulario.get("perfil") ?? "").trim(),
    ativo: String(dadosFormulario.get("ativo") ?? "true") === "true",
  });

  if (!validacao.success) return;

  const { userId: userIdAlvo, perfil: novoPerfil, ativo } = validacao.data;

  // Bloqueia desativar ou alterar a própria conta para evitar auto-lockout / auto-promoção
  if (userIdAlvo === permissao.usuarioId && !ativo) {
    return;
  }

  const supabase = await criarClienteSupabaseServidor();

  const { data: alvoAtual } = await supabase
    .from("admin_users")
    .select("role")
    .eq("user_id", userIdAlvo)
    .maybeSingle();

  if (!alvoAtual) return;

  // Impede escalação vertical por não-SUPER_ADMIN
  if (
    (novoPerfil === "SUPER_ADMIN" || alvoAtual.role === "SUPER_ADMIN") &&
    permissao.perfil !== "SUPER_ADMIN"
  ) {
    return;
  }

  // Impede deixar o sistema sem nenhum SUPER_ADMIN ativo
  if (novoPerfil !== "SUPER_ADMIN" || !ativo) {
    const { data: superAdminsAtivos } = await supabase
      .from("admin_users")
      .select("user_id")
      .eq("role", "SUPER_ADMIN")
      .eq("is_active", true);

    const outrosSuperAdmins = (superAdminsAtivos ?? []).filter(
      (u) => u.user_id !== userIdAlvo
    );
    if (outrosSuperAdmins.length === 0) {
      return;
    }
  }

  const { error } = await supabase
    .from("admin_users")
    .update({
      role: novoPerfil,
      is_active: ativo,
    })
    .eq("user_id", userIdAlvo);

  if (error) return;

  revalidatePath("/admin/usuarios");
  revalidatePath("/admin/usuarios/permissoes");
  revalidatePath("/admin", "layout");
}

export async function removerUsuarioEquipeAdmin(
  dadosFormulario: FormData
): Promise<void> {
  const permissao = await verificarPermissaoAdminServidor(
    "gerenciar_usuarios_permissoes"
  );
  if (!permissao.permitido) return;

  const userIdAlvo = String(dadosFormulario.get("userId") ?? "").trim();
  if (!z.string().uuid().safeParse(userIdAlvo).success) return;
  if (userIdAlvo === permissao.usuarioId) return;

  const supabase = await criarClienteSupabaseServidor();

  const { data: alvoAtual } = await supabase
    .from("admin_users")
    .select("role")
    .eq("user_id", userIdAlvo)
    .maybeSingle();

  if (!alvoAtual) return;

  if (
    alvoAtual.role === "SUPER_ADMIN" &&
    permissao.perfil !== "SUPER_ADMIN"
  ) {
    return;
  }

  const { data: superAdminsAtivos } = await supabase
    .from("admin_users")
    .select("user_id")
    .eq("role", "SUPER_ADMIN")
    .eq("is_active", true);

  const outrosSuperAdmins = (superAdminsAtivos ?? []).filter(
    (u) => u.user_id !== userIdAlvo
  );
  if (outrosSuperAdmins.length === 0) {
    return;
  }

  const { error } = await supabase
    .from("admin_users")
    .delete()
    .eq("user_id", userIdAlvo);

  if (error) return;

  // Remove também do Supabase Auth para encerrar sessões e permitir recadastro futuro
  try {
    const supabaseAdmin = criarClienteSupabaseAdministrador();
    await supabaseAdmin.auth.admin.deleteUser(userIdAlvo);
  } catch {
    // Registro em admin_users já foi revogado (RLS bloqueado imediatamente)
  }

  revalidatePath("/admin/usuarios");
  revalidatePath("/admin", "layout");
}

export async function salvarPermissoesPerfilAdmin(
  _estadoAnterior: ResultadoAcaoUsuarios | null,
  dadosFormulario: FormData
): Promise<ResultadoAcaoUsuarios> {
  const permissao = await verificarPermissaoAdminServidor(
    "gerenciar_usuarios_permissoes"
  );
  if (!permissao.permitido) {
    return { sucesso: false, mensagem: permissao.mensagem };
  }

  const validacaoPerfil = esquemaPerfilEstrito.safeParse(
    String(dadosFormulario.get("perfil") ?? "").trim()
  );
  if (!validacaoPerfil.success) {
    return { sucesso: false, mensagem: "Perfil de permissão inválido." };
  }

  const perfil: PerfilUsuarioAdmin = validacaoPerfil.data;

  if (perfil === "SUPER_ADMIN") {
    return {
      sucesso: false,
      mensagem:
        "Por segurança, o perfil Administrador Geral mantém todas as permissões ativas.",
    };
  }

  if (permissao.perfil !== "SUPER_ADMIN") {
    return {
      sucesso: false,
      mensagem:
        "Apenas um Administrador Geral (SUPER_ADMIN) pode alterar a matriz de permissões dos cargos.",
    };
  }

  const rotulo = String(dadosFormulario.get("rotulo") ?? "").trim() || perfil;
  const descricao = String(dadosFormulario.get("descricao") ?? "").trim();

  const mapaPermissoes = {} as MapaPermissoesAdmin;
  for (const item of CATALOGO_PERMISSOES) {
    mapaPermissoes[item.chave] =
      dadosFormulario.get(`perm_${item.chave}`) === "on";
  }

  const supabase = await criarClienteSupabaseServidor();
  const { error } = await supabase.from("admin_role_permissions").upsert(
    {
      role: perfil,
      label: rotulo,
      description: descricao || `Perfil ${rotulo}`,
      permissions: mapaPermissoes,
    },
    { onConflict: "role" }
  );

  if (error) {
    return {
      sucesso: false,
      mensagem:
        "Não foi possível salvar a matriz de permissões. Rode as migrações 0008/0009 no SQL Editor do Supabase.",
    };
  }

  revalidatePath("/admin/usuarios/permissoes");
  revalidatePath("/admin/usuarios");
  revalidatePath("/admin", "layout");

  return {
    sucesso: true,
    mensagem: `Permissões do perfil ${rotulo} atualizadas e aplicadas em tempo real!`,
  };
}
