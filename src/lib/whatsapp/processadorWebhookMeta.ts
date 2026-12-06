import { criarClienteSupabaseAdministrador } from "@/lib/supabase/clienteAdministrador";
import { obterConfiguracaoWhatsappServidor } from "@/lib/configuracao/ambiente";
import { variantesTelefoneBrasil } from "@/lib/utilitarios/telefone";
import {
  baixarMidiaMetaParaStorage,
  compararTokenSeguro,
  extrairEventosMensagemMeta,
  obterCredenciaisCanalMetaAtivo,
  validarAssinaturaWebhookMeta,
  type CredenciaisCanalMetaResolvidas,
} from "@/lib/whatsapp/metaCloudApi";
import { processarRespostaAutomaticaWhatsapp } from "@/lib/whatsapp/orquestradorRespostaAutomatica";
import { enfileirarENotificarPedidoWhatsapp } from "@/lib/filas/despacharNotificacaoFila";

export interface ResultadoVerificacaoWebhookMeta {
  autorizado: boolean;
  desafio: string;
}

export interface ResultadoProcessamentoWebhookMeta {
  statusHttp: number;
  recebido: boolean;
  mensagensProcessadas: number;
  mensagensDuplicadas: number;
  erro?: string;
}

/**
 * Valida o desafio GET enviado pela Meta ao configurar a URL de Callback do Webhook.
 * Aceita tokens cadastrados em `whatsapp_channels` (Teste ou Produção) ou no `.env`.
 */
export async function verificarDesafioWebhookMeta(parametros: {
  modo: string | null;
  tokenRecebido: string | null;
  desafio: string | null;
}): Promise<ResultadoVerificacaoWebhookMeta> {
  const { modo, tokenRecebido, desafio } = parametros;

  if (modo !== "subscribe" || !tokenRecebido || !desafio) {
    return { autorizado: false, desafio: "" };
  }

  const tokensEsperados: string[] = [];

  try {
    const supabaseAdmin = criarClienteSupabaseAdministrador();
    const { data: canais } = await supabaseAdmin
      .from("whatsapp_channels")
      .select("webhook_verify_token");

    for (const canal of canais ?? []) {
      if (
        typeof canal.webhook_verify_token === "string" &&
        canal.webhook_verify_token.trim().length > 0
      ) {
        tokensEsperados.push(canal.webhook_verify_token.trim());
      }
    }
  } catch {
    // Segue para fallback de variável de ambiente se a tabela ainda não existir
  }

  const envConfig = obterConfiguracaoWhatsappServidor();
  if (envConfig.tokenVerificacaoWebhook) {
    tokensEsperados.push(envConfig.tokenVerificacaoWebhook);
  }

  const tokenValido = tokensEsperados.some((esperado) =>
    compararTokenSeguro(tokenRecebido, esperado)
  );

  return {
    autorizado: tokenValido,
    desafio: tokenValido ? desafio : "",
  };
}

function extrairPrimeiroPhoneNumberIdDoPayload(payload: unknown): string | undefined {
  if (!payload || typeof payload !== "object") return undefined;
  const corpo = payload as {
    entry?: Array<{
      changes?: Array<{
        value?: {
          metadata?: { phone_number_id?: string };
        };
      }>;
    }>;
  };

  for (const entrada of corpo.entry ?? []) {
    for (const mudanca of entrada.changes ?? []) {
      const id = mudanca.value?.metadata?.phone_number_id;
      if (typeof id === "string" && id.trim().length > 0) {
        return id.trim();
      }
    }
  }
  return undefined;
}

async function resolverCredenciaisParaWebhook(
  idNumeroDestino?: string
): Promise<{
  credenciais: CredenciaisCanalMetaResolvidas | null;
  segredoAplicativo: string;
}> {
  if (idNumeroDestino) {
    const credenciaisExatas =
      await obterCredenciaisCanalMetaAtivo(idNumeroDestino);
    if (credenciaisExatas) {
      return {
        credenciais: credenciaisExatas,
        segredoAplicativo: credenciaisExatas.segredoAplicativo || "",
      };
    }
    return { credenciais: null, segredoAplicativo: "" };
  }

  const credenciais = await obterCredenciaisCanalMetaAtivo();
  const envConfig = obterConfiguracaoWhatsappServidor();
  const segredoAplicativo =
    credenciais?.segredoAplicativo || envConfig.segredoAplicativo || "";

  return { credenciais, segredoAplicativo };
}

/**
 * Processa o POST oficial do webhook da Meta WhatsApp Cloud API:
 * 1. Valida assinatura HMAC-SHA256 (`X-Hub-Signature-256`) com `crypto.timingSafeEqual`;
 * 2. Garante idempotência por `wamid` na tabela `processed_webhook_events`;
 * 3. Baixa fotos e áudios recebidos para o Supabase Storage (`midias-whatsapp`);
 * 4. Atualiza/cria a sessão em `whatsapp_sessions` e grava o histórico em `whatsapp_messages`.
 */
export async function processarPayloadWebhookMeta(parametros: {
  corpoBruto: string;
  cabecalhoAssinatura: string | null;
}): Promise<ResultadoProcessamentoWebhookMeta> {
  const { corpoBruto, cabecalhoAssinatura } = parametros;

  let payloadJson: unknown;
  try {
    payloadJson = JSON.parse(corpoBruto);
  } catch {
    return {
      statusHttp: 400,
      recebido: false,
      mensagensProcessadas: 0,
      mensagensDuplicadas: 0,
      erro: "Corpo JSON inválido.",
    };
  }

  const idNumeroDestino = extrairPrimeiroPhoneNumberIdDoPayload(payloadJson);
  const { credenciais, segredoAplicativo } =
    await resolverCredenciaisParaWebhook(idNumeroDestino);

  const assinaturaValida = validarAssinaturaWebhookMeta(
    corpoBruto,
    cabecalhoAssinatura,
    segredoAplicativo
  );

  if (!assinaturaValida) {
    return {
      statusHttp: 401,
      recebido: false,
      mensagensProcessadas: 0,
      mensagensDuplicadas: 0,
      erro: "Assinatura HMAC X-Hub-Signature-256 inválida ou App Secret ausente.",
    };
  }

  const eventos = extrairEventosMensagemMeta(payloadJson);
  if (eventos.length === 0) {
    return {
      statusHttp: 200,
      recebido: true,
      mensagensProcessadas: 0,
      mensagensDuplicadas: 0,
    };
  }

  let supabaseAdmin;
  try {
    supabaseAdmin = criarClienteSupabaseAdministrador();
  } catch {
    return {
      statusHttp: 500,
      recebido: false,
      mensagensProcessadas: 0,
      mensagensDuplicadas: 0,
      erro: "Configuração administrativa do Supabase indisponível.",
    };
  }

  let mensagensProcessadas = 0;
  let mensagensDuplicadas = 0;

  for (const evento of eventos) {
    const { error: erroIdempotencia } = await supabaseAdmin
      .from("processed_webhook_events")
      .insert({
        wamid: evento.wamid,
        source: "meta_whatsapp",
      });

    if (erroIdempotencia) {
      if (erroIdempotencia.code === "23505") {
        mensagensDuplicadas += 1;
        continue;
      }
      // Falha transitória de banco: retorna 500 para permitir retry automático da Meta
      return {
        statusHttp: 500,
        recebido: false,
        mensagensProcessadas,
        mensagensDuplicadas,
        erro: "Falha temporária ao gravar idempotência do webhook.",
      };
    }

    let urlMidiaPublica: string | null = null;
    let mimeTypeMidia: string | null = evento.mimeTypeMidia
      ? evento.mimeTypeMidia.split(";")[0].trim()
      : null;

    if (
      evento.tipoMidia !== "TEXTO" &&
      evento.idMidiaMeta &&
      credenciais?.tokenAcesso
    ) {
      const resultadoMidia = await baixarMidiaMetaParaStorage({
        idMidiaMeta: evento.idMidiaMeta,
        tokenAcesso: credenciais.tokenAcesso,
        versaoGraphApi: credenciais.versaoGraphApi,
        telefoneRemetente: evento.telefoneRemetente,
        mimeTypePadrao: mimeTypeMidia ?? "application/octet-stream",
      });
      urlMidiaPublica = resultadoMidia.urlPublica;
      mimeTypeMidia = resultadoMidia.mimeType;
    }

    const previewCurto =
      evento.tipoMidia === "IMAGEM"
        ? "📷 Foto recebida"
        : evento.tipoMidia === "AUDIO"
          ? "🎤 Áudio recebido"
          : evento.texto.slice(0, 140);

    const { data: sessaoExistente } = await supabaseAdmin
      .from("whatsapp_sessions")
      .select("phone")
      .eq("phone", evento.telefoneRemetente)
      .maybeSingle();

    if (sessaoExistente) {
      const { error: erroReabrir } = await supabaseAdmin
        .from("whatsapp_sessions")
        .update({
          status: "ABERTA",
          last_message_preview: previewCurto,
        })
        .eq("phone", evento.telefoneRemetente);

      if (erroReabrir) {
        await supabaseAdmin
          .from("whatsapp_sessions")
          .update({ last_message_preview: previewCurto })
          .eq("phone", evento.telefoneRemetente);
      }
    } else {
      const variantes = variantesTelefoneBrasil(evento.telefoneRemetente);
      const { data: loja } = await supabaseAdmin
        .from("suppliers")
        .select("id")
        .in("phone", variantes)
        .limit(1)
        .maybeSingle();

      const { error: erroSessao } = await supabaseAdmin
        .from("whatsapp_sessions")
        .insert({
          phone: evento.telefoneRemetente,
          role: loja ? "SUPPLIER" : "WORKSHOP",
          current_step: "AGUARDANDO_INTERACAO",
          context: {
            nomePerfilWhatsapp: evento.nomePerfil,
          },
          bot_paused: false,
          last_message_preview: previewCurto,
        });

      // Trata corrida concorrente (2 mensagens simultâneas do mesmo telefone)
      if (erroSessao?.code === "23505") {
        await supabaseAdmin
          .from("whatsapp_sessions")
          .update({ last_message_preview: previewCurto })
          .eq("phone", evento.telefoneRemetente);
      }
    }

    const { error: erroMensagem } = await supabaseAdmin
      .from("whatsapp_messages")
      .insert({
        phone: evento.telefoneRemetente,
        sender_type: "USUARIO",
        sender_label: evento.nomePerfil,
        body: evento.texto,
        media_type: evento.tipoMidia,
        media_url: urlMidiaPublica,
        media_mime_type: mimeTypeMidia,
        delivery_status: "ENTREGUE",
        wamid: evento.wamid,
      });

    if (erroMensagem) {
      // Remove wamid da idempotência para a Meta conseguir reenviar com sucesso
      await supabaseAdmin
        .from("processed_webhook_events")
        .delete()
        .eq("wamid", evento.wamid);
      return {
        statusHttp: 500,
        recebido: false,
        mensagensProcessadas,
        mensagensDuplicadas,
        erro: "Falha temporária ao gravar mensagem no histórico.",
      };
    }

    mensagensProcessadas += 1;

    // Dispara resposta automática caso exista Fluxo Visual/IA ativo para esta linha
    let origemAuto: string | undefined;
    try {
      const resAuto = await processarRespostaAutomaticaWhatsapp({
        telefone: evento.telefoneRemetente,
        textoRecebido: evento.texto,
        nomePerfil: evento.nomePerfil,
        origemCanal: "META_OFICIAL",
        ambienteMeta: credenciais?.ambiente ?? "TESTE_META",
        credenciaisMeta: credenciais
          ? {
              idNumeroTelefone: credenciais.idNumeroTelefone,
              tokenAcesso: credenciais.tokenAcesso,
              versaoGraphApi: credenciais.versaoGraphApi,
            }
          : null,
      });
      origemAuto = resAuto.origemMotor;
    } catch {
      // Falha na auto-resposta não deve cancelar o ACK do webhook da Meta
    }

    // Encaminha para a Fila de Atendimento e notifica os usuários vinculados
    try {
      await enfileirarENotificarPedidoWhatsapp({
        telefone: evento.telefoneRemetente,
        nomeCliente: evento.nomePerfil,
        resumoMensagem: evento.texto || previewCurto,
        chaveLinhaRecebida:
          credenciais?.ambiente === "PRODUCAO"
            ? "META:PRODUCAO"
            : "META:TESTE_META",
        tipo:
          origemAuto === "TRANSFERENCIA_HUMANO"
            ? "TRANSBORDO_HUMANO"
            : sessaoExistente
              ? "NOVA_MENSAGEM_FILA"
              : "NOVO_PEDIDO_FILA",
      });
    } catch {
      // Falha na notificação não deve bloquear o ACK do webhook
    }
  }

  return {
    statusHttp: 200,
    recebido: true,
    mensagensProcessadas,
    mensagensDuplicadas,
  };
}
