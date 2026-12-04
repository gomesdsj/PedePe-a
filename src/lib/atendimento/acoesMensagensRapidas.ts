"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { criarClienteSupabaseServidor } from "@/lib/supabase/clienteServidor";
import { verificarPermissaoAdminServidor } from "@/lib/autenticacao/verificarAdministrador";
import { esquemaSalvarMensagemRapida } from "@/lib/atendimento/mensagensRapidas";

export interface ResultadoAcaoMensagemRapida {
  sucesso: boolean;
  mensagem: string;
}

export async function salvarMensagemRapidaAdmin(
  _estadoAnterior: ResultadoAcaoMensagemRapida | null,
  dadosFormulario: FormData
): Promise<ResultadoAcaoMensagemRapida> {
  const permissao = await verificarPermissaoAdminServidor(
    "gerenciar_mensagens_rapidas"
  );
  if (!permissao.permitido) {
    return { sucesso: false, mensagem: permissao.mensagem };
  }

  const idBruto = String(dadosFormulario.get("id") ?? "").trim();
  const campoAtivaBruto = dadosFormulario.get("ativa");
  const validacao = esquemaSalvarMensagemRapida.safeParse({
    id: idBruto || undefined,
    atalho: String(dadosFormulario.get("atalho") ?? ""),
    titulo: String(dadosFormulario.get("titulo") ?? ""),
    categoria: String(dadosFormulario.get("categoria") ?? "ATENDIMENTO"),
    corpo: String(dadosFormulario.get("corpo") ?? ""),
    ativa: campoAtivaBruto === null ? true : String(campoAtivaBruto) !== "off",
  });

  if (!validacao.success) {
    return {
      sucesso: false,
      mensagem:
        validacao.error.issues[0]?.message ?? "Dados da mensagem rápida inválidos.",
    };
  }

  const dados = validacao.data;
  const supabase = await criarClienteSupabaseServidor();

  if (dados.id) {
    const camposAtualizacao: Record<string, unknown> = {
      shortcut: dados.atalho,
      title: dados.titulo,
      category: dados.categoria,
      body: dados.corpo,
    };
    if (campoAtivaBruto !== null) {
      camposAtualizacao.is_active = dados.ativa;
    }

    const { error } = await supabase
      .from("quick_replies")
      .update(camposAtualizacao)
      .eq("id", dados.id);

    if (error) {
      if (error.code === "23505") {
        return {
          sucesso: false,
          mensagem: `Já existe outra mensagem rápida com o atalho /${dados.atalho}.`,
        };
      }
      return {
        sucesso: false,
        mensagem:
          "Erro ao atualizar. Confirme se a migração 0008_usuarios_permissoes_mensagens_rapidas_ia.sql foi aplicada no Supabase.",
      };
    }

    revalidatePath("/admin/mensagens-rapidas");
    revalidatePath("/admin");
    return {
      sucesso: true,
      mensagem: `Mensagem rápida /${dados.atalho} atualizada com sucesso!`,
    };
  }

  const { error } = await supabase.from("quick_replies").insert({
    shortcut: dados.atalho,
    title: dados.titulo,
    category: dados.categoria,
    body: dados.corpo,
    is_active: dados.ativa,
    created_by_email: permissao.email,
  });

  if (error) {
    if (error.code === "23505") {
      return {
        sucesso: false,
        mensagem: `O atalho /${dados.atalho} já está em uso. Escolha outro nome curto.`,
      };
    }
    return {
      sucesso: false,
      mensagem:
        "Não foi possível salvar no banco. Rode a migração 0008_usuarios_permissoes_mensagens_rapidas_ia.sql no SQL Editor do Supabase.",
    };
  }

  revalidatePath("/admin/mensagens-rapidas");
  revalidatePath("/admin");

  return {
    sucesso: true,
    mensagem: `Mensagem rápida /${dados.atalho} criada e já disponível na Central WhatsApp!`,
  };
}

export async function alternarStatusMensagemRapidaAdmin(
  dadosFormulario: FormData
): Promise<void> {
  const permissao = await verificarPermissaoAdminServidor(
    "gerenciar_mensagens_rapidas"
  );
  if (!permissao.permitido) return;

  const id = String(dadosFormulario.get("id") ?? "").trim();
  const proximoAtivo = String(dadosFormulario.get("proximoAtivo") ?? "") === "true";
  if (!z.string().uuid().safeParse(id).success) return;

  const supabase = await criarClienteSupabaseServidor();
  const { error } = await supabase
    .from("quick_replies")
    .update({ is_active: proximoAtivo })
    .eq("id", id);

  if (error) return;

  revalidatePath("/admin/mensagens-rapidas");
  revalidatePath("/admin");
}

export async function excluirMensagemRapidaAdmin(
  dadosFormulario: FormData
): Promise<void> {
  const permissao = await verificarPermissaoAdminServidor(
    "gerenciar_mensagens_rapidas"
  );
  if (!permissao.permitido) return;

  const id = String(dadosFormulario.get("id") ?? "").trim();
  if (!z.string().uuid().safeParse(id).success) return;

  const supabase = await criarClienteSupabaseServidor();
  const { error } = await supabase.from("quick_replies").delete().eq("id", id);
  if (error) return;

  revalidatePath("/admin/mensagens-rapidas");
  revalidatePath("/admin");
}
