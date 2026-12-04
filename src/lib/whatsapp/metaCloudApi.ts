import crypto from "node:crypto";
import { z } from "zod";
import { criarClienteSupabaseAdministrador } from "@/lib/supabase/clienteAdministrador";
import { obterConfiguracaoWhatsappServidor } from "@/lib/configuracao/ambiente";
import { descriptografarSegredoApi } from "@/lib/seguranca/criptografiaSegredos";
import { normalizarTelefoneBrasil } from "@/lib/utilitarios/telefone";
import {
  TIPOS_AUDIO_PERMITIDOS,
  TIPOS_IMAGEM_PERMITIDOS,
} from "@/lib/storage/uploadMidia";

export type AmbienteCanalWhatsapp = "PRODUCAO" | "TESTE_META";

export interface CredenciaisCanalMetaResolvidas {
  origem: "BANCO" | "AMBIENTE";
  ambiente: AmbienteCanalWhatsapp;
  nomeExibicao: string;
  idNumeroTelefone: string;
  versaoGraphApi: string;
  tokenAcesso: string;
  segredoAplicativo: string;
  tokenVerificacaoWebhook: string;
}

export interface EventoMensagemRecebidaMeta {
  wamid: string;
  idNumeroTelefoneDestino: string;
  telefoneRemetente: string;
  nomePerfil: string;
  tipoMidia: "TEXTO" | "IMAGEM" | "AUDIO";
  texto: string;
  idBotaoInterativo: string | null;
  idMidiaMeta: string | null;
  mimeTypeMidia: string | null;
}

export const esquemaSalvarCanalWhatsappMeta = z.object({
  ambiente: z.enum(["PRODUCAO", "TESTE_META"]),
  nomeExibicao: z
    .string()
    .trim()
    .min(2, "Informe um nome para identificar o canal.")
    .max(80, "Nome muito longo."),
  numeroExibicao: z.string().trim().max(32).optional().default(""),
  idNumeroTelefone: z
    .string()
    .trim()
    .regex(/^[0-9]{6,30}$/, "Phone Number ID da Meta deve conter apenas números (ex.: 104928374651234)."),
  idContaComercial: z
    .string()
    .trim()
    .max(30)
    .optional()
    .default(""),
  versaoGraphApi: z
    .string()
    .trim()
    .regex(/^v[0-9]{2}\.[0-9]$/, "Versão da Graph API inválida (ex.: v22.0).")
    .default("v22.0"),
  tokenAcesso: z.string().trim().max(2000).optional().default(""),
  segredoAplicativo: z.string().trim().max(200).optional().default(""),
  tokenVerificacaoWebhook: z
    .string()
    .trim()
    .min(8, "Token de verificação do Webhook deve ter ao menos 8 caracteres.")
    .max(120, "Token de verificação muito longo."),
  telefonesTesteTexto: z.string().trim().max(500).optional().default(""),
  ativarAgora: z.boolean().default(false),
});

/**
 * Compara tokens em tempo constante para evitar ataques de timing.
 */
export function compararTokenSeguro(recebido: string, esperado: string): boolean {
  if (!recebido || !esperado) return false;
  const bufA = Buffer.from(recebido, "utf8");
  const bufB = Buffer.from(esperado, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Valida o cabeçalho `X-Hub-Signature-256` enviado pela Meta usando HMAC-SHA256
 * com `crypto.timingSafeEqual` sobre o corpo bruto da requisição.
 */
export function validarAssinaturaWebhookMeta(
  corpoBruto: string,
  cabecalhoAssinatura: string | null,
  segredoAplicativo: string
): boolean {
  if (!cabecalhoAssinatura || !segredoAplicativo) {
    return false;
  }

  const prefixo = "sha256=";
  if (!cabecalhoAssinatura.startsWith(prefixo)) {
    return false;
  }

  const hexRecebido = cabecalhoAssinatura.slice(prefixo.length).trim();
  if (!/^[a-fA-F0-9]{64}$/.test(hexRecebido)) {
    return false;
  }

  const hexEsperado = crypto
    .createHmac("sha256", segredoAplicativo)
    .update(corpoBruto, "utf8")
    .digest("hex");

  const bufRecebido = Buffer.from(hexRecebido, "hex");
  const bufEsperado = Buffer.from(hexEsperado, "hex");

  if (bufRecebido.length !== bufEsperado.length) {
    return false;
  }

  return crypto.timingSafeEqual(bufRecebido, bufEsperado);
}

/**
 * Extrai mensagens (texto, clique em botão interativo, foto ou áudio) de um
 * payload oficial do webhook da Meta WhatsApp Cloud API.
 */
export function extrairEventosMensagemMeta(
  payloadDesconhecido: unknown
): EventoMensagemRecebidaMeta[] {
  if (!payloadDesconhecido || typeof payloadDesconhecido !== "object") {
    return [];
  }

  const payload = payloadDesconhecido as {
    object?: string;
    entry?: Array<{
      changes?: Array<{
        field?: string;
        value?: {
          metadata?: { phone_number_id?: string };
          contacts?: Array<{
            wa_id?: string;
            profile?: { name?: string };
          }>;
          messages?: Array<{
            id?: string;
            from?: string;
            type?: string;
            text?: { body?: string };
            interactive?: {
              type?: string;
              button_reply?: { id?: string; title?: string };
              list_reply?: { id?: string; title?: string };
            };
            button?: { payload?: string; text?: string };
            image?: { id?: string; mime_type?: string; caption?: string };
            audio?: { id?: string; mime_type?: string };
          }>;
        };
      }>;
    }>;
  };

  if (payload.object !== "whatsapp_business_account" || !Array.isArray(payload.entry)) {
    return [];
  }

  const eventos: EventoMensagemRecebidaMeta[] = [];

  for (const entrada of payload.entry) {
    for (const mudanca of entrada.changes ?? []) {
      if (mudanca.field !== "messages" || !mudanca.value) continue;

      const idNumeroDestino = mudanca.value.metadata?.phone_number_id ?? "";
      const mapaNomes = new Map<string, string>();
      for (const contato of mudanca.value.contacts ?? []) {
        if (contato.wa_id && contato.profile?.name) {
          mapaNomes.set(
            normalizarTelefoneBrasil(contato.wa_id),
            contato.profile.name.trim()
          );
        }
      }

      for (const msg of mudanca.value.messages ?? []) {
        if (!msg.id || !msg.from) continue;

        const telefoneRemetente = normalizarTelefoneBrasil(msg.from);
        if (!/^[0-9]{10,15}$/.test(telefoneRemetente)) continue;

        const nomePerfil =
          mapaNomes.get(telefoneRemetente) ?? "Contato WhatsApp";

        if (msg.type === "text") {
          const corpo = msg.text?.body?.trim() ?? "";
          if (!corpo) continue;
          eventos.push({
            wamid: msg.id,
            idNumeroTelefoneDestino: idNumeroDestino,
            telefoneRemetente,
            nomePerfil,
            tipoMidia: "TEXTO",
            texto: corpo,
            idBotaoInterativo: null,
            idMidiaMeta: null,
            mimeTypeMidia: null,
          });
          continue;
        }

        if (msg.type === "interactive") {
          const respostaBotao = msg.interactive?.button_reply;
          const respostaLista = msg.interactive?.list_reply;
          const titulo =
            respostaBotao?.title?.trim() ?? respostaLista?.title?.trim() ?? "";
          const idBotao =
            respostaBotao?.id?.trim() ?? respostaLista?.id?.trim() ?? null;
          if (!titulo && !idBotao) continue;
          eventos.push({
            wamid: msg.id,
            idNumeroTelefoneDestino: idNumeroDestino,
            telefoneRemetente,
            nomePerfil,
            tipoMidia: "TEXTO",
            texto: titulo || idBotao || "Botão selecionado",
            idBotaoInterativo: idBotao,
            idMidiaMeta: null,
            mimeTypeMidia: null,
          });
          continue;
        }

        if (msg.type === "button" && msg.button?.text) {
          eventos.push({
            wamid: msg.id,
            idNumeroTelefoneDestino: idNumeroDestino,
            telefoneRemetente,
            nomePerfil,
            tipoMidia: "TEXTO",
            texto: msg.button.text.trim(),
            idBotaoInterativo: msg.button.payload?.trim() ?? null,
            idMidiaMeta: null,
            mimeTypeMidia: null,
          });
          continue;
        }

        if (msg.type === "image" && msg.image?.id) {
          eventos.push({
            wamid: msg.id,
            idNumeroTelefoneDestino: idNumeroDestino,
            telefoneRemetente,
            nomePerfil,
            tipoMidia: "IMAGEM",
            texto: msg.image.caption?.trim() || "📷 Foto recebida via WhatsApp",
            idBotaoInterativo: null,
            idMidiaMeta: msg.image.id,
            mimeTypeMidia: msg.image.mime_type ?? "image/jpeg",
          });
          continue;
        }

        if (msg.type === "audio" && msg.audio?.id) {
          eventos.push({
            wamid: msg.id,
            idNumeroTelefoneDestino: idNumeroDestino,
            telefoneRemetente,
            nomePerfil,
            tipoMidia: "AUDIO",
            texto: "🎤 Áudio recebido via WhatsApp",
            idBotaoInterativo: null,
            idMidiaMeta: msg.audio.id,
            mimeTypeMidia: msg.audio.mime_type ?? "audio/ogg",
          });
        }
      }
    }
  }

  return eventos;
}

/**
 * Resolve as credenciais ativas da Meta Cloud API:
 * 1) Tenta ler o canal ativo salvo em `whatsapp_channels` (descriptografando AES-256-GCM);
 * 2) Se ainda não houver canal ativo no banco, usa o fallback das variáveis `WHATSAPP_*` no servidor.
 */
export async function obterCredenciaisCanalMetaAtivo(
  idNumeroEspecifico?: string
): Promise<CredenciaisCanalMetaResolvidas | null> {
  try {
    const supabaseAdmin = criarClienteSupabaseAdministrador();
    let consulta = supabaseAdmin
      .from("whatsapp_channels")
      .select(
        "environment, display_name, phone_number_id, graph_api_version, encrypted_access_token, encrypted_app_secret, webhook_verify_token, is_active"
      );

    if (idNumeroEspecifico) {
      consulta = consulta
        .eq("phone_number_id", idNumeroEspecifico)
        .eq("is_active", true);
    } else {
      consulta = consulta.eq("is_active", true);
    }

    const { data: canal } = await consulta.limit(1).maybeSingle();

    if (canal && canal.phone_number_id && canal.encrypted_access_token) {
      const tokenAcesso = descriptografarSegredoApi(canal.encrypted_access_token);
      const segredoAplicativo = canal.encrypted_app_secret
        ? descriptografarSegredoApi(canal.encrypted_app_secret)
        : "";

      return {
        origem: "BANCO",
        ambiente: canal.environment as AmbienteCanalWhatsapp,
        nomeExibicao: canal.display_name,
        idNumeroTelefone: canal.phone_number_id,
        versaoGraphApi: canal.graph_api_version || "v22.0",
        tokenAcesso,
        segredoAplicativo,
        tokenVerificacaoWebhook: canal.webhook_verify_token,
      };
    }
  } catch {
    // Fallback para variáveis de ambiente se a tabela 0007 ainda não foi criada
  }

  const envConfig = obterConfiguracaoWhatsappServidor();
  if (
    envConfig.idNumeroTelefone &&
    envConfig.tokenAcesso &&
    (!idNumeroEspecifico ||
      envConfig.idNumeroTelefone === idNumeroEspecifico)
  ) {
    return {
      origem: "AMBIENTE",
      ambiente: "PRODUCAO",
      nomeExibicao: "Meta Cloud API (.env)",
      idNumeroTelefone: envConfig.idNumeroTelefone,
      versaoGraphApi: "v22.0",
      tokenAcesso: envConfig.tokenAcesso,
      segredoAplicativo: envConfig.segredoAplicativo,
      tokenVerificacaoWebhook: envConfig.tokenVerificacaoWebhook,
    };
  }

  return null;
}

/**
 * Consulta a Graph API oficial da Meta para confirmar se o Phone Number ID e
 * o Token de Acesso estão válidos e ativos.
 */
export async function verificarConexaoNumeroMeta(parametros: {
  idNumeroTelefone: string;
  tokenAcesso: string;
  versaoGraphApi: string;
}): Promise<{
  conectado: boolean;
  numeroExibicao?: string;
  nomeVerificado?: string;
  qualidade?: string;
  mensagem: string;
}> {
  const { idNumeroTelefone, tokenAcesso, versaoGraphApi } = parametros;
  const versao = versaoGraphApi || "v22.0";

  const controlador = new AbortController();
  const temporizador = setTimeout(() => controlador.abort(), 10_000);
  try {
    const resposta = await fetch(
      `https://graph.facebook.com/${encodeURIComponent(versao)}/${encodeURIComponent(idNumeroTelefone)}?fields=display_phone_number,verified_name,quality_rating`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${tokenAcesso}`,
        },
        redirect: "error",
        signal: controlador.signal,
        cache: "no-store",
      }
    );

    const dados = (await resposta.json().catch(() => ({}))) as {
      display_phone_number?: string;
      verified_name?: string;
      quality_rating?: string;
      error?: { message?: string; code?: number };
    };

    if (!resposta.ok) {
      return {
        conectado: false,
        mensagem:
          dados.error?.message ??
          `A Meta retornou HTTP ${resposta.status}. Verifique o Token e o Phone Number ID.`,
      };
    }

    return {
      conectado: true,
      numeroExibicao: dados.display_phone_number,
      nomeVerificado: dados.verified_name,
      qualidade: dados.quality_rating,
      mensagem: `Conectado com sucesso: ${dados.verified_name ?? "WhatsApp Business"} (${dados.display_phone_number ?? idNumeroTelefone}).`,
    };
  } catch {
    return {
      conectado: false,
      mensagem:
        "Não foi possível alcançar graph.facebook.com (timeout 10s ou rede indisponível).",
    };
  } finally {
    clearTimeout(temporizador);
  }
}

/**
 * Envia mensagem de teste oficial pela Meta Cloud API (Template `hello_world`
 * para iniciar conversa com o Número de Teste Gratuito, ou texto livre na janela de 24h).
 */
export async function dispararMensagemTesteMeta(parametros: {
  idNumeroTelefone: string;
  tokenAcesso: string;
  versaoGraphApi: string;
  telefoneDestino: string;
  modo: "TEMPLATE_HELLO_WORLD" | "TEXTO_LIVRE";
  textoLivre?: string;
}): Promise<{ sucesso: boolean; wamid?: string; mensagem: string }> {
  const {
    idNumeroTelefone,
    tokenAcesso,
    versaoGraphApi,
    telefoneDestino,
    modo,
    textoLivre,
  } = parametros;

  const corpo =
    modo === "TEMPLATE_HELLO_WORLD"
      ? {
          messaging_product: "whatsapp",
          to: telefoneDestino,
          type: "template",
          template: {
            name: "hello_world",
            language: { code: "en_US" },
          },
        }
      : {
          messaging_product: "whatsapp",
          to: telefoneDestino,
          type: "text",
          text: {
            body:
              textoLivre?.trim() ||
              "Teste oficial PedePeça via Meta WhatsApp Cloud API! Responda esta mensagem para vê-la aparecer na Central.",
          },
        };

  const controlador = new AbortController();
  const temporizador = setTimeout(() => controlador.abort(), 12_000);
  try {
    const resposta = await fetch(
      `https://graph.facebook.com/${encodeURIComponent(versaoGraphApi || "v22.0")}/${encodeURIComponent(idNumeroTelefone)}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${tokenAcesso}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(corpo),
        redirect: "error",
        signal: controlador.signal,
      }
    );

    const dados = (await resposta.json().catch(() => ({}))) as {
      messages?: Array<{ id?: string }>;
      error?: { message?: string; code?: number };
    };

    if (!resposta.ok) {
      return {
        sucesso: false,
        mensagem:
          dados.error?.message ??
          `Falha HTTP ${resposta.status} ao enviar pela Meta.`,
      };
    }

    return {
      sucesso: true,
      wamid: dados.messages?.[0]?.id,
      mensagem:
        modo === "TEMPLATE_HELLO_WORLD"
          ? "Template oficial hello_world enviado! Confira no WhatsApp do celular de teste."
          : "Mensagem de texto enviada pela API Oficial da Meta!",
    };
  } catch {
    return {
      sucesso: false,
      mensagem: "Erro de rede ou timeout ao tentar enviar mensagem para graph.facebook.com.",
    };
  } finally {
    clearTimeout(temporizador);
  }
}

/**
 * Baixa o binário de uma foto ou áudio recebido no webhook da Meta e sobe para o
 * Supabase Storage (`midias-whatsapp`) para exibição segura no painel `/admin`.
 */
export async function baixarMidiaMetaParaStorage(parametros: {
  idMidiaMeta: string;
  tokenAcesso: string;
  versaoGraphApi: string;
  telefoneRemetente: string;
  mimeTypePadrao: string;
}): Promise<{ urlPublica: string | null; mimeType: string }> {
  const {
    idMidiaMeta,
    tokenAcesso,
    versaoGraphApi,
    telefoneRemetente,
    mimeTypePadrao,
  } = parametros;

  const hostMidiaMetaPermitido = (urlStr: string): boolean => {
    try {
      const u = new URL(urlStr);
      if (u.protocol !== "https:") return false;
      const h = u.hostname.toLowerCase();
      return (
        h === "lookaside.fbsbx.com" ||
        h.endsWith(".fbsbx.com") ||
        h.endsWith(".fbcdn.net") ||
        h.endsWith(".facebook.com") ||
        h.endsWith(".whatsapp.net")
      );
    } catch {
      return false;
    }
  };

  const controlador = new AbortController();
  const temporizador = setTimeout(() => controlador.abort(), 15_000);
  try {
    const resMetaInfo = await fetch(
      `https://graph.facebook.com/${encodeURIComponent(versaoGraphApi || "v22.0")}/${encodeURIComponent(idMidiaMeta)}`,
      {
        headers: { Authorization: `Bearer ${tokenAcesso}` },
        redirect: "error",
        signal: controlador.signal,
      }
    );
    if (!resMetaInfo.ok) {
      return { urlPublica: null, mimeType: mimeTypePadrao };
    }

    const info = (await resMetaInfo.json().catch(() => ({}))) as {
      url?: string;
      mime_type?: string;
    };
    if (!info.url || !hostMidiaMetaPermitido(info.url)) {
      return { urlPublica: null, mimeType: mimeTypePadrao };
    }

    const resBinario = await fetch(info.url, {
      headers: { Authorization: `Bearer ${tokenAcesso}` },
      redirect: "error",
      signal: controlador.signal,
    });
    if (!resBinario.ok) {
      return { urlPublica: null, mimeType: info.mime_type ?? mimeTypePadrao };
    }

    const mimeType = (info.mime_type ?? mimeTypePadrao).split(";")[0].trim().toLowerCase();
    const ehImagemValida = TIPOS_IMAGEM_PERMITIDOS.has(mimeType);
    const ehAudioValido = TIPOS_AUDIO_PERMITIDOS.has(mimeType);
    if (!ehImagemValida && !ehAudioValido) {
      return { urlPublica: null, mimeType };
    }

    const limiteBytes = ehImagemValida ? 5 * 1024 * 1024 : 10 * 1024 * 1024;
    const tamanhoHeader = Number(resBinario.headers.get("content-length") ?? 0);
    if (Number.isFinite(tamanhoHeader) && tamanhoHeader > limiteBytes) {
      return { urlPublica: null, mimeType };
    }

    const buffer = Buffer.from(await resBinario.arrayBuffer());
    if (buffer.length === 0 || buffer.length > limiteBytes) {
      return { urlPublica: null, mimeType };
    }

    const extensao =
      mimeType === "image/png"
        ? "png"
        : mimeType === "image/webp"
          ? "webp"
          : mimeType.startsWith("image/")
            ? "jpg"
            : mimeType === "audio/mpeg"
              ? "mp3"
              : mimeType === "audio/mp4"
                ? "m4a"
                : "ogg";

    const caminho = `${telefoneRemetente}/${crypto.randomUUID()}.${extensao}`;

    const supabaseAdmin = criarClienteSupabaseAdministrador();
    const { error: erroUpload } = await supabaseAdmin.storage
      .from("midias-whatsapp")
      .upload(caminho, buffer, {
        contentType: mimeType,
        upsert: false,
      });

    if (erroUpload) {
      return { urlPublica: null, mimeType };
    }

    const { data: pub } = supabaseAdmin.storage
      .from("midias-whatsapp")
      .getPublicUrl(caminho);

    return { urlPublica: pub.publicUrl, mimeType };
  } catch {
    return { urlPublica: null, mimeType: mimeTypePadrao };
  } finally {
    clearTimeout(temporizador);
  }
}
