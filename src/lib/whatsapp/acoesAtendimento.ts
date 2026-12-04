"use server";

import { revalidatePath } from "next/cache";
import { criarClienteSupabaseServidor } from "@/lib/supabase/clienteServidor";
import { verificarAdministradorServidor } from "@/lib/autenticacao/verificarAdministrador";
import { obterConfiguracaoWhatsappServidor } from "@/lib/configuracao/ambiente";
import {
  esquemaAlternarModoAtendimento,
  esquemaEnviarMensagemAtendente,
  type StatusEntregaMensagem,
} from "@/lib/whatsapp/tiposAtendimento";

export interface ResultadoAcaoAtendimento {
  sucesso: boolean;
  mensagem: string;
  statusEntrega?: StatusEntregaMensagem;
}

async function enviarTextoViaMetaSeConfigurado(
  telefoneDestino: string,
  texto: string
): Promise<{ status: StatusEntregaMensagem; wamid?: string }> {
  const { idNumeroTelefone, tokenAcesso } = obterConfiguracaoWhatsappServidor();
  if (!idNumeroTelefone || !tokenAcesso) {
    return { status: "REGISTRADA" };
  }

  try {
    const resposta = await fetch(
      `https://graph.facebook.com/v22.0/${encodeURIComponent(idNumeroTelefone)}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${tokenAcesso}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: telefoneDestino,
          type: "text",
          text: { body: texto },
        }),
      }
    );

    if (!resposta.ok) {
      return { status: "FALHA" };
    }

    const dados = (await resposta.json()) as {
      messages?: Array<{ id?: string }>;
    };
    return {
      status: "ENVIADA_META",
      wamid: dados.messages?.[0]?.id,
    };
  } catch {
    return { status: "FALHA" };
  }
}

export async function alternarModoAtendimentoAdmin(entrada: {
  telefone: string;
  assumirHumano: boolean;
}): Promise<ResultadoAcaoAtendimento> {
  const verificacao = await verificarAdministradorServidor();
  if (!verificacao.autorizado) {
    return { sucesso: false, mensagem: "Acesso negado." };
  }

  const validacao = esquemaAlternarModoAtendimento.safeParse(entrada);
  if (!validacao.success) {
    return {
      sucesso: false,
      mensagem: validacao.error.issues[0]?.message ?? "Dados inválidos.",
    };
  }

  const { telefone, assumirHumano } = validacao.data;
  const clienteSupabase = await criarClienteSupabaseServidor();

  const { error: erroSessao } = await clienteSupabase
    .from("whatsapp_sessions")
    .update({
      bot_paused: assumirHumano,
      assigned_admin_email: assumirHumano ? verificacao.email : null,
    })
    .eq("phone", telefone);

  if (erroSessao) {
    return {
      sucesso: false,
      mensagem:
        "Não foi possível atualizar o modo no banco. Confirme se a migração 0005 foi rodada no Supabase.",
    };
  }

  await clienteSupabase.from("whatsapp_messages").insert({
    phone: telefone,
    sender_type: "SISTEMA",
    sender_label: "Sistema PedePeça",
    body: assumirHumano
      ? `Atendente (${verificacao.email}) assumiu a conversa — Bot pausado.`
      : `Atendente (${verificacao.email}) devolveu a conversa ao Bot automático.`,
    delivery_status: "REGISTRADA",
  });

  revalidatePath("/admin");

  return {
    sucesso: true,
    mensagem: assumirHumano
      ? "Atendimento humano ativado. O bot está pausado para este contato."
      : "Conversa devolvida ao Bot automático.",
  };
}

export async function enviarMensagemAtendenteAdmin(entrada: {
  telefone: string;
  texto: string;
}): Promise<ResultadoAcaoAtendimento> {
  const verificacao = await verificarAdministradorServidor();
  if (!verificacao.autorizado) {
    return { sucesso: false, mensagem: "Acesso negado." };
  }

  const validacao = esquemaEnviarMensagemAtendente.safeParse(entrada);
  if (!validacao.success) {
    return {
      sucesso: false,
      mensagem: validacao.error.issues[0]?.message ?? "Mensagem inválida.",
    };
  }

  const { telefone, texto } = validacao.data;
  const envioMeta = await enviarTextoViaMetaSeConfigurado(telefone, texto);

  const clienteSupabase = await criarClienteSupabaseServidor();

  const { error: erroMsg } = await clienteSupabase
    .from("whatsapp_messages")
    .insert({
      phone: telefone,
      sender_type: "ATENDENTE",
      sender_label: `Atendente (${verificacao.email})`,
      body: texto,
      delivery_status: envioMeta.status,
      wamid: envioMeta.wamid ?? null,
    });

  if (erroMsg) {
    return {
      sucesso: false,
      mensagem:
        "Não foi possível gravar a mensagem no histórico. Confirme se a migração 0005 foi aplicada no Supabase.",
    };
  }

  await clienteSupabase
    .from("whatsapp_sessions")
    .update({
      bot_paused: true,
      assigned_admin_email: verificacao.email,
      last_message_preview: texto.slice(0, 120),
    })
    .eq("phone", telefone);

  revalidatePath("/admin");

  return {
    sucesso: true,
    statusEntrega: envioMeta.status,
    mensagem:
      envioMeta.status === "ENVIADA_META"
        ? "Mensagem enviada ao usuário final via WhatsApp Cloud API."
        : envioMeta.status === "FALHA"
          ? "Salva no histórico, mas houve falha ao enviar pela API da Meta."
          : "Salva no histórico do atendimento (WhatsApp Meta ainda em modo local).",
  };
}
