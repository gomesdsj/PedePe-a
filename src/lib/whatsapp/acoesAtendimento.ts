"use server";

import { revalidatePath } from "next/cache";
import { criarClienteSupabaseServidor } from "@/lib/supabase/clienteServidor";
import { verificarPermissaoAdminServidor } from "@/lib/autenticacao/verificarAdministrador";
import { obterCredenciaisCanalMetaAtivo } from "@/lib/whatsapp/metaCloudApi";
import {
  baileysTesteLocalPermitido,
  enviarMensagemViaBaileysLocal,
} from "@/lib/whatsapp/baileysTesteLocal";
import {
  esquemaAlternarModoAtendimento,
  esquemaEnviarMensagemAtendente,
  type StatusEntregaMensagem,
} from "@/lib/whatsapp/tiposAtendimento";
import { enviarArquivoParaStorageAdmin } from "@/lib/storage/uploadMidia";
import { normalizarTelefoneBrasil } from "@/lib/utilitarios/telefone";

export interface ResultadoAcaoAtendimento {
  sucesso: boolean;
  mensagem: string;
  statusEntrega?: StatusEntregaMensagem;
  urlMidia?: string;
}

async function enviarTextoViaMetaSeConfigurado(
  telefoneDestino: string,
  texto: string
): Promise<{ status: StatusEntregaMensagem; wamid?: string }> {
  const credenciais = await obterCredenciaisCanalMetaAtivo();
  if (!credenciais) {
    if (baileysTesteLocalPermitido()) {
      const envioBaileys = await enviarMensagemViaBaileysLocal({
        telefone: telefoneDestino,
        tipo: "TEXTO",
        texto,
      });
      if (envioBaileys.sucesso) {
        return { status: "ENTREGUE", wamid: envioBaileys.wamid };
      }
    }
    return { status: "REGISTRADA" };
  }

  const controlador = new AbortController();
  const temporizador = setTimeout(() => controlador.abort(), 12_000);
  try {
    const resposta = await fetch(
      `https://graph.facebook.com/${encodeURIComponent(credenciais.versaoGraphApi)}/${encodeURIComponent(credenciais.idNumeroTelefone)}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${credenciais.tokenAcesso}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: telefoneDestino,
          type: "text",
          text: { body: texto },
        }),
        redirect: "error",
        signal: controlador.signal,
      }
    );

    if (!resposta.ok) {
      return { status: "FALHA" };
    }

    const dados = (await resposta.json().catch(() => ({}))) as {
      messages?: Array<{ id?: string }>;
    };
    return {
      status: "ENVIADA_META",
      wamid: dados.messages?.[0]?.id,
    };
  } catch {
    return { status: "FALHA" };
  } finally {
    clearTimeout(temporizador);
  }
}

export async function alternarModoAtendimentoAdmin(entrada: {
  telefone: string;
  assumirHumano: boolean;
}): Promise<ResultadoAcaoAtendimento> {
  const permissao = await verificarPermissaoAdminServidor("atender_whatsapp");
  if (!permissao.permitido) {
    return { sucesso: false, mensagem: permissao.mensagem };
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
      assigned_admin_email: assumirHumano ? permissao.email : null,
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
      ? `Atendente (${permissao.email}) assumiu a conversa — Bot pausado.`
      : `Atendente (${permissao.email}) devolveu a conversa ao Bot automático.`,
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
  const permissao = await verificarPermissaoAdminServidor("atender_whatsapp");
  if (!permissao.permitido) {
    return { sucesso: false, mensagem: permissao.mensagem };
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
      sender_label: `Atendente (${permissao.email})`,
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
      assigned_admin_email: permissao.email,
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
        : envioMeta.status === "ENTREGUE"
          ? "Mensagem enviada via Baileys Teste Local."
          : envioMeta.status === "FALHA"
            ? "Salva no histórico, mas houve falha ao entregar pelo canal WhatsApp."
            : "Salva no histórico do atendimento (nenhum canal WhatsApp conectado).",
  };
}

/**
 * Envia foto ou áudio do atendente humano para o Supabase Storage (midias-whatsapp),
 * dispara via Meta Cloud API (se configurada) e registra no histórico whatsapp_messages.
 */
export async function enviarMidiaAtendenteAdmin(
  dadosFormulario: FormData
): Promise<ResultadoAcaoAtendimento> {
  const permissao = await verificarPermissaoAdminServidor("atender_whatsapp");
  if (!permissao.permitido) {
    return { sucesso: false, mensagem: permissao.mensagem };
  }

  const telefone = normalizarTelefoneBrasil(
    String(dadosFormulario.get("telefone") ?? "")
  );
  if (!/^[0-9]{10,15}$/.test(telefone)) {
    return { sucesso: false, mensagem: "Telefone do destinatário inválido." };
  }

  const tipoMidiaBruto = String(dadosFormulario.get("tipoMidia") ?? "IMAGEM");
  const tipoMidia = tipoMidiaBruto === "AUDIO" ? "AUDIO" : "IMAGEM";
  const legenda = String(dadosFormulario.get("legenda") ?? "").trim().slice(0, 500);
  const duracaoBruta = Number(dadosFormulario.get("duracaoSegundos") ?? 0);
  const duracaoSegundos =
    Number.isFinite(duracaoBruta) && duracaoBruta > 0
      ? Math.min(Math.round(duracaoBruta), 3600)
      : null;

  const arquivo = dadosFormulario.get("arquivo");
  if (!(arquivo instanceof File) || arquivo.size === 0) {
    return { sucesso: false, mensagem: "Nenhum arquivo de mídia recebido." };
  }

  const upload = await enviarArquivoParaStorageAdmin(
    arquivo,
    "midias-whatsapp",
    telefone,
    tipoMidia
  );

  if (!upload.sucesso || !upload.urlPublica) {
    return {
      sucesso: false,
      mensagem: upload.erro ?? "Falha ao subir mídia para o Storage.",
    };
  }

  // Dispara pela Meta Cloud API se configurada (canal ativo no banco ou fallback .env)
  let statusEntrega: StatusEntregaMensagem = "REGISTRADA";
  let wamid: string | null = null;
  const credenciaisMeta = await obterCredenciaisCanalMetaAtivo();

  if (credenciaisMeta) {
    const controlador = new AbortController();
    const temporizador = setTimeout(() => controlador.abort(), 15_000);
    try {
      const corpoMeta =
        tipoMidia === "IMAGEM"
          ? {
              messaging_product: "whatsapp",
              to: telefone,
              type: "image",
              image: {
                link: upload.urlPublica,
                ...(legenda ? { caption: legenda } : {}),
              },
            }
          : {
              messaging_product: "whatsapp",
              to: telefone,
              type: "audio",
              audio: { link: upload.urlPublica },
            };

      const resMeta = await fetch(
        `https://graph.facebook.com/${encodeURIComponent(credenciaisMeta.versaoGraphApi)}/${encodeURIComponent(credenciaisMeta.idNumeroTelefone)}/messages`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${credenciaisMeta.tokenAcesso}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(corpoMeta),
          redirect: "error",
          signal: controlador.signal,
        }
      );

      if (resMeta.ok) {
        statusEntrega = "ENVIADA_META";
        const json = (await resMeta.json().catch(() => ({}))) as {
          messages?: Array<{ id?: string }>;
        };
        wamid = json.messages?.[0]?.id ?? null;
      } else {
        statusEntrega = "FALHA";
      }
    } catch {
      statusEntrega = "FALHA";
    } finally {
      clearTimeout(temporizador);
    }
  } else if (baileysTesteLocalPermitido()) {
    const envioBaileys = await enviarMensagemViaBaileysLocal({
      telefone,
      tipo: tipoMidia,
      texto: legenda,
      urlMidia: upload.urlPublica,
      mimeType: upload.mimeType ?? undefined,
    });
    if (envioBaileys.sucesso) {
      statusEntrega = "ENTREGUE";
      wamid = envioBaileys.wamid ?? null;
    }
  }

  const clienteSupabase = await criarClienteSupabaseServidor();
  const textoRegistro =
    legenda || (tipoMidia === "IMAGEM" ? "📷 Foto enviada" : "🎤 Mensagem de áudio");

  const { error: erroInsert } = await clienteSupabase
    .from("whatsapp_messages")
    .insert({
      phone: telefone,
      sender_type: "ATENDENTE",
      sender_label: `Atendente (${permissao.email})`,
      body: textoRegistro,
      media_type: tipoMidia,
      media_url: upload.urlPublica,
      media_mime_type: upload.mimeType ?? null,
      media_duration_seconds: duracaoSegundos,
      delivery_status: statusEntrega,
      wamid,
    });

  if (erroInsert) {
    return {
      sucesso: false,
      mensagem:
        "Mídia enviada ao Storage, mas faltam colunas da migração 0006 em whatsapp_messages.",
    };
  }

  await clienteSupabase
    .from("whatsapp_sessions")
    .update({
      bot_paused: true,
      assigned_admin_email: permissao.email,
      last_message_preview:
        tipoMidia === "IMAGEM"
          ? `📷 ${legenda || "Foto"}`
          : "🎤 Mensagem de áudio",
    })
    .eq("phone", telefone);

  revalidatePath("/admin");

  return {
    sucesso: true,
    statusEntrega,
    urlMidia: upload.urlPublica,
    mensagem:
      statusEntrega === "FALHA"
        ? "Mídia salva no histórico, mas houve falha na entrega pelo WhatsApp."
        : statusEntrega === "ENVIADA_META"
          ? tipoMidia === "IMAGEM"
            ? "Foto enviada via Meta Cloud API!"
            : "Áudio enviado via Meta Cloud API!"
          : statusEntrega === "ENTREGUE"
            ? tipoMidia === "IMAGEM"
              ? "Foto enviada via Baileys Teste Local!"
              : "Áudio enviado via Baileys Teste Local!"
            : tipoMidia === "IMAGEM"
              ? "Foto salva no histórico do atendimento."
              : "Áudio salvo no histórico do atendimento.",
  };
}
