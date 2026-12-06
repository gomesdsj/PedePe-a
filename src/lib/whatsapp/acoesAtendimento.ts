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
import {
  esquemaEncerrarConversa,
  esquemaGerarProtocoloManual,
  gerarNumeroProtocoloCompra,
  montarMensagemEncerramentoWhatsapp,
  type MotivoEncerramentoConversa,
} from "@/lib/whatsapp/protocoloEArquivo";
import { redirect } from "next/navigation";

export interface ResultadoAcaoAtendimento {
  sucesso: boolean;
  mensagem: string;
  statusEntrega?: StatusEntregaMensagem;
  urlMidia?: string;
  numeroProtocolo?: string | null;
  arquivoId?: string;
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

/**
 * Gera (ou retorna se já existir) o número de protocolo de compra para a conversa
 * ativa e, opcionalmente, envia o protocolo ao cliente no WhatsApp.
 */
export async function gerarProtocoloCompraConversaAdmin(entrada: {
  telefone: string;
  enviarAoCliente?: boolean;
}): Promise<ResultadoAcaoAtendimento> {
  const permissao = await verificarPermissaoAdminServidor("atender_whatsapp");
  if (!permissao.permitido) {
    return { sucesso: false, mensagem: permissao.mensagem };
  }

  const validacao = esquemaGerarProtocoloManual.safeParse({
    telefone: entrada.telefone,
    enviarAoCliente: entrada.enviarAoCliente ?? true,
  });

  if (!validacao.success) {
    return {
      sucesso: false,
      mensagem:
        validacao.error.issues[0]?.message ?? "Telefone inválido para protocolo.",
    };
  }

  const { telefone, enviarAoCliente } = validacao.data;
  const supabase = await criarClienteSupabaseServidor();

  const { data: sessao, error: erroSessao } = await supabase
    .from("whatsapp_sessions")
    .select("phone, protocol_number, purchase_started_at")
    .eq("phone", telefone)
    .maybeSingle();

  if (erroSessao) {
    return {
      sucesso: false,
      mensagem:
        "Colunas de protocolo ainda não existem. Rode a migração 0013_protocolo_compra_e_conversas_arquivadas.sql no Supabase.",
    };
  }

  const protocoloFinal =
    sessao?.protocol_number || gerarNumeroProtocoloCompra();
  const inicioCompra = sessao?.purchase_started_at || new Date().toISOString();

  if (!sessao?.protocol_number) {
    const { error: erroUpdate } = await supabase
      .from("whatsapp_sessions")
      .update({
        protocol_number: protocoloFinal,
        purchase_started_at: inicioCompra,
        status: "ABERTA",
      })
      .eq("phone", telefone);

    if (erroUpdate) {
      return {
        sucesso: false,
        mensagem: "Não foi possível gravar o protocolo na sessão.",
      };
    }

    await supabase.from("whatsapp_messages").insert({
      phone: telefone,
      sender_type: "SISTEMA",
      sender_label: "Protocolo de Compra",
      body: `📋 Protocolo de compra gerado por ${permissao.email}: ${protocoloFinal}`,
      delivery_status: "REGISTRADA",
    });
  }

  let statusEntrega: StatusEntregaMensagem = "REGISTRADA";
  if (enviarAoCliente) {
    const textoProtocolo = `📋 *Protocolo da sua compra PedePeça:* ${protocoloFinal}\n\nGuarde este número para acompanhar a confirmação, o pagamento e a entrega da sua peça!`;
    const envio = await enviarTextoViaMetaSeConfigurado(
      telefone,
      textoProtocolo
    );
    statusEntrega = envio.status;

    await supabase.from("whatsapp_messages").insert({
      phone: telefone,
      sender_type: "ATENDENTE",
      sender_label: `Atendente (${permissao.email})`,
      body: textoProtocolo,
      delivery_status: statusEntrega,
      wamid: envio.wamid ?? null,
    });

    await supabase
      .from("whatsapp_sessions")
      .update({ last_message_preview: `📋 Protocolo: ${protocoloFinal}` })
      .eq("phone", telefone);
  }

  revalidatePath("/admin");

  return {
    sucesso: true,
    numeroProtocolo: protocoloFinal,
    statusEntrega,
    mensagem: enviarAoCliente
      ? `Protocolo ${protocoloFinal} gerado e enviado ao cliente no WhatsApp!`
      : `Protocolo de compra ${protocoloFinal} gerado com sucesso!`,
  };
}

/**
 * Encerra a conversa ativa, arquiva todas as mensagens e metadados (incluindo
 * o nº de protocolo de compra) em `archived_conversations` e limpa a conversa
 * da caixa ativa em `/admin`.
 */
export async function encerrarEArquivarConversaAdmin(entrada: {
  telefone: string;
  motivo: MotivoEncerramentoConversa;
  observacoes?: string;
  enviarMensagemCliente?: boolean;
  gerarProtocoloSeAusente?: boolean;
}): Promise<ResultadoAcaoAtendimento> {
  const permissao = await verificarPermissaoAdminServidor("atender_whatsapp");
  if (!permissao.permitido) {
    return { sucesso: false, mensagem: permissao.mensagem };
  }

  const validacao = esquemaEncerrarConversa.safeParse({
    telefone: entrada.telefone,
    motivo: entrada.motivo,
    observacoes: entrada.observacoes ?? "",
    enviarMensagemCliente: entrada.enviarMensagemCliente ?? true,
    gerarProtocoloSeAusente: entrada.gerarProtocoloSeAusente ?? false,
  });

  if (!validacao.success) {
    return {
      sucesso: false,
      mensagem:
        validacao.error.issues[0]?.message ??
        "Dados inválidos para encerramento da conversa.",
    };
  }

  const {
    telefone,
    motivo,
    observacoes,
    enviarMensagemCliente,
    gerarProtocoloSeAusente,
  } = validacao.data;

  const supabase = await criarClienteSupabaseServidor();

  const { data: sessao, error: erroSessao } = await supabase
    .from("whatsapp_sessions")
    .select(
      "phone, role, context, queue_id, bot_paused, protocol_number, purchase_started_at, updated_at"
    )
    .eq("phone", telefone)
    .maybeSingle();

  if (erroSessao) {
    return {
      sucesso: false,
      mensagem:
        "Rode a migração 0013_protocolo_compra_e_conversas_arquivadas.sql no Supabase antes de encerrar e arquivar conversas.",
    };
  }

  if (!sessao || sessao.bot_paused !== true) {
    return {
      sucesso: false,
      mensagem:
        "Assuma o atendimento humano antes de encerrar e arquivar esta conversa.",
    };
  }

  const [{ data: msgsAtivas }, { data: oficina }, { data: loja }, { data: fila }] =
    await Promise.all([
      supabase
        .from("whatsapp_messages")
        .select(
          "id, sender_type, sender_label, body, interactive_buttons, delivery_status, media_type, media_url, media_mime_type, media_duration_seconds, created_at"
        )
        .eq("phone", telefone)
        .is("archive_id", null)
        .order("created_at", { ascending: true })
        .limit(500),
      supabase
        .from("workshops")
        .select("name, city")
        .eq("phone", telefone)
        .maybeSingle(),
      supabase
        .from("suppliers")
        .select("name, city")
        .eq("phone", telefone)
        .maybeSingle(),
      sessao?.queue_id
        ? supabase
            .from("service_queues")
            .select("name")
            .eq("id", sessao.queue_id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

  let protocoloFinal: string | null = sessao?.protocol_number ?? null;
  let compraIniciadaEm: string | null = sessao?.purchase_started_at ?? null;

  if (!protocoloFinal && (motivo === "COMPRA_CONCLUIDA" || gerarProtocoloSeAusente)) {
    protocoloFinal = gerarNumeroProtocoloCompra();
    compraIniciadaEm = compraIniciadaEm || new Date().toISOString();
  }

  const contextoAtual =
    sessao?.context && typeof sessao.context === "object"
      ? (sessao.context as Record<string, unknown>)
      : {};
  const nomePerfil =
    typeof contextoAtual.nomePerfilWhatsapp === "string"
      ? contextoAtual.nomePerfilWhatsapp.trim()
      : "";

  const papelCliente: "OFICINA" | "LOJISTA" =
    sessao?.role === "SUPPLIER" ? "LOJISTA" : "OFICINA";
  const nomeCliente =
    (papelCliente === "LOJISTA" ? loja?.name : oficina?.name) ||
    nomePerfil ||
    (papelCliente === "LOJISTA" ? "Lojista WhatsApp" : "Oficina WhatsApp");
  const cidadeCliente =
    (papelCliente === "LOJISTA" ? loja?.city : oficina?.city) ||
    "Cidade não informada";

  const snapshotMensagens = (msgsAtivas ?? []).map((m) => ({
    id: m.id,
    tipoRemetente: m.sender_type,
    nomeRemetente: m.sender_label,
    texto: m.body,
    horario: new Intl.DateTimeFormat("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(m.created_at)),
    dataIso: m.created_at,
    botoes: Array.isArray(m.interactive_buttons)
      ? m.interactive_buttons
      : undefined,
    statusEntrega: m.delivery_status,
    tipoMidia: m.media_type ?? "TEXTO",
    urlMidia: m.media_url ?? null,
    mimeMidia: m.media_mime_type ?? null,
    duracaoSegundos: m.media_duration_seconds ?? null,
  }));

  // Opcionalmente envia mensagem de encerramento (com protocolo) ao cliente
  if (enviarMensagemCliente) {
    const textoDespedida = montarMensagemEncerramentoWhatsapp({
      protocolo: protocoloFinal,
      motivo,
    });
    const envio = await enviarTextoViaMetaSeConfigurado(
      telefone,
      textoDespedida
    );
    const agoraIso = new Date().toISOString();

    await supabase.from("whatsapp_messages").insert({
      phone: telefone,
      sender_type: "ATENDENTE",
      sender_label: `Encerramento (${permissao.email})`,
      body: textoDespedida,
      delivery_status: envio.status,
      wamid: envio.wamid ?? null,
    });

    snapshotMensagens.push({
      id: `enc-${Date.now()}`,
      tipoRemetente: "ATENDENTE",
      nomeRemetente: `Encerramento (${permissao.email})`,
      texto: textoDespedida,
      horario: new Intl.DateTimeFormat("pt-BR", {
        hour: "2-digit",
        minute: "2-digit",
      }).format(new Date(agoraIso)),
      dataIso: agoraIso,
      botoes: undefined,
      statusEntrega: envio.status,
      tipoMidia: "TEXTO",
      urlMidia: null,
      mimeMidia: null,
      duracaoSegundos: null,
    });
  }

  const iniciadaEm =
    snapshotMensagens[0]?.dataIso ?? sessao?.updated_at ?? new Date().toISOString();
  const ultimaPreview =
    snapshotMensagens[snapshotMensagens.length - 1]?.texto?.slice(0, 140) ??
    "Atendimento encerrado";

  // Grava o registro imutável em archived_conversations (com retry em colisão rara de protocolo)
  let arquivoCriado: { id: string } | null = null;
  let erroArquivo: { code?: string; message?: string } | null = null;

  for (let tentativa = 0; tentativa < 2; tentativa++) {
    const { data, error } = await supabase
      .from("archived_conversations")
      .insert({
        phone: telefone,
        customer_name: nomeCliente,
        customer_role: papelCliente,
        customer_city: cidadeCliente,
        protocol_number: protocoloFinal,
        queue_id: sessao?.queue_id ?? null,
        queue_name: fila?.name ?? null,
        closed_by_email: permissao.email,
        closure_reason: motivo,
        closure_notes: observacoes || null,
        purchase_started_at: compraIniciadaEm,
        started_at: iniciadaEm,
        closed_at: new Date().toISOString(),
        total_messages: snapshotMensagens.length,
        last_message_preview: ultimaPreview,
        messages_snapshot: snapshotMensagens,
      })
      .select("id")
      .single();

    if (!error && data) {
      arquivoCriado = data;
      erroArquivo = null;
      break;
    }

    erroArquivo = error;
    if (error?.code === "23505" && protocoloFinal) {
      protocoloFinal = gerarNumeroProtocoloCompra();
      continue;
    }
    break;
  }

  if (!arquivoCriado || erroArquivo) {
    return {
      sucesso: false,
      mensagem:
        "Não foi possível arquivar a conversa. Confirme se a migração 0013_protocolo_compra_e_conversas_arquivadas.sql foi aplicada no Supabase.",
    };
  }

  // Marca todas as mensagens deste ciclo como pertencentes ao arquivo criado
  await supabase
    .from("whatsapp_messages")
    .update({ archive_id: arquivoCriado.id })
    .eq("phone", telefone)
    .is("archive_id", null);

  // Encerra e limpa a sessão ativa (mantendo nome do perfil para um eventual novo contato futuro)
  await supabase
    .from("whatsapp_sessions")
    .update({
      status: "ENCERRADA",
      bot_paused: false,
      assigned_admin_email: null,
      current_step: "ENCERRADA",
      protocol_number: null,
      purchase_started_at: null,
      archived_at: new Date().toISOString(),
      last_message_preview: protocoloFinal
        ? `Encerrada • Protocolo ${protocoloFinal}`
        : "Atendimento encerrado e arquivado",
      context: {
        ...(nomePerfil ? { nomePerfilWhatsapp: nomePerfil } : {}),
        ultimoProtocoloArquivado: protocoloFinal,
      },
    })
    .eq("phone", telefone);

  revalidatePath("/admin");
  revalidatePath("/admin/arquivados");
  revalidatePath("/admin/filas");

  return {
    sucesso: true,
    arquivoId: arquivoCriado.id,
    numeroProtocolo: protocoloFinal,
    mensagem: protocoloFinal
      ? `Atendimento encerrado e arquivado com Protocolo ${protocoloFinal}!`
      : "Atendimento encerrado e movido para Conversas Arquivadas!",
  };
}

/**
 * Reabre na Central WhatsApp uma conversa arquivada para iniciar novo contato.
 */
export async function reabrirConversaArquivadaAdmin(
  dadosFormulario: FormData
): Promise<void> {
  const permissao = await verificarPermissaoAdminServidor("atender_whatsapp");
  if (!permissao.permitido) return;

  const telefoneBruto = String(dadosFormulario.get("telefone") ?? "").trim();
  const telefone = normalizarTelefoneBrasil(telefoneBruto);
  if (!/^[0-9]{10,15}$/.test(telefone)) return;

  const supabase = await criarClienteSupabaseServidor();
  await supabase
    .from("whatsapp_sessions")
    .update({
      status: "ABERTA",
      bot_paused: true,
      assigned_admin_email: permissao.email,
      current_step: "REABERTA_ATENDENTE",
      last_message_preview: `Conversa reaberta por ${permissao.email}`,
    })
    .eq("phone", telefone);

  await supabase.from("whatsapp_messages").insert({
    phone: telefone,
    sender_type: "SISTEMA",
    sender_label: "Sistema PedePeça",
    body: `Atendente (${permissao.email}) reabriu novo atendimento a partir do arquivo.`,
    delivery_status: "REGISTRADA",
  });

  revalidatePath("/admin");
  revalidatePath("/admin/arquivados");
  redirect(`/admin?conversa=${encodeURIComponent(telefone)}`);
}
