import crypto from "node:crypto";
import { z } from "zod";
import { criarClienteSupabaseAdministrador } from "@/lib/supabase/clienteAdministrador";
import {
  normalizarTelefoneBrasil,
  variantesTelefoneBrasil,
} from "@/lib/utilitarios/telefone";
import {
  TIPOS_AUDIO_PERMITIDOS,
  TIPOS_IMAGEM_PERMITIDOS,
} from "@/lib/storage/uploadMidia";
import { processarRespostaAutomaticaWhatsapp } from "@/lib/whatsapp/orquestradorRespostaAutomatica";
import { enfileirarENotificarPedidoWhatsapp } from "@/lib/filas/despacharNotificacaoFila";

export type EstadoConexaoBaileys =
  | "DESCONECTADO"
  | "CONECTANDO"
  | "AGUARDANDO_QR"
  | "CONECTADO";

export interface StatusPonteBaileysLocal {
  habilitadoLocal: boolean;
  ponteOnline: boolean;
  status: EstadoConexaoBaileys;
  numeroConectado: string | null;
  nomePerfil: string | null;
  qrDataUrl: string | null;
  ultimaAtualizacao: string | null;
  ultimoErro: string | null;
  totalMensagensRecebidas: number;
  totalMensagensEnviadas: number;
}

export const esquemaEventoWebhookBaileysLocal = z
  .object({
    wamid: z.string().trim().min(4).max(160),
    telefoneRemetente: z.string().trim().min(10).max(20),
    nomePerfil: z.string().trim().max(120).optional().default("Contato Teste"),
    tipoMidia: z.enum(["TEXTO", "IMAGEM", "AUDIO"]).default("TEXTO"),
    texto: z.string().max(4000).default(""),
    mimeTypeMidia: z.string().max(120).nullable().optional(),
    midiaBase64: z.string().max(14_000_000).nullable().optional(),
    duracaoSegundos: z.number().int().min(0).max(3600).nullable().optional(),
  })
  .superRefine((dados, ctx) => {
    if (dados.tipoMidia === "TEXTO" && dados.texto.trim().length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["texto"],
        message: "Mensagem de texto não pode estar vazia.",
      });
    }
  });

/**
 * Trava absoluta: o laboratório local do Baileys NUNCA roda em nuvem/produção
 * (Vercel, Railway, Render, Fly.io). Exige `BAILEYS_TESTE_LOCAL_ATIVO=true` no `.env.local`.
 */
export function baileysTesteLocalPermitido(): boolean {
  if (typeof window !== "undefined") {
    return false;
  }
  if (
    process.env.VERCEL === "1" ||
    process.env.VERCEL_ENV === "production" ||
    Boolean(process.env.RAILWAY_ENVIRONMENT) ||
    Boolean(process.env.RENDER) ||
    Boolean(process.env.FLY_APP_NAME)
  ) {
    return false;
  }
  return process.env.BAILEYS_TESTE_LOCAL_ATIVO === "true";
}

function obterConfiguracaoPonteLocal(): {
  urlBase: string;
  segredo: string;
} | null {
  if (!baileysTesteLocalPermitido()) return null;

  const urlBaseBruta = (
    process.env.BAILEYS_TESTE_URL_PONTE || "http://127.0.0.1:3001"
  ).replace(/\/+$/, "");

  // Bloqueio anti-SSRF: ponte de teste local só pode apontar para loopback
  let urlValidada: URL;
  try {
    urlValidada = new URL(urlBaseBruta);
  } catch {
    return null;
  }

  if (
    urlValidada.protocol !== "http:" ||
    (urlValidada.hostname !== "127.0.0.1" &&
      urlValidada.hostname !== "localhost")
  ) {
    return null;
  }

  const segredo = process.env.BAILEYS_TESTE_SEGREDO_LOCAL || "";
  if (segredo.length < 12) return null;

  return { urlBase: urlBaseBruta, segredo };
}

export function validarSegredoBaileysLocal(
  cabecalhoRecebido: string | null
): boolean {
  const config = obterConfiguracaoPonteLocal();
  if (!config || !cabecalhoRecebido) return false;
  const bufA = Buffer.from(cabecalhoRecebido, "utf8");
  const bufB = Buffer.from(config.segredo, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function statusOfflinePadrao(erro?: string): StatusPonteBaileysLocal {
  return {
    habilitadoLocal: baileysTesteLocalPermitido(),
    ponteOnline: false,
    status: "DESCONECTADO",
    numeroConectado: null,
    nomePerfil: null,
    qrDataUrl: null,
    ultimaAtualizacao: null,
    ultimoErro: erro ?? null,
    totalMensagensRecebidas: 0,
    totalMensagensEnviadas: 0,
  };
}

export async function consultarStatusBaileysLocal(): Promise<StatusPonteBaileysLocal> {
  const config = obterConfiguracaoPonteLocal();
  if (!config) {
    return statusOfflinePadrao();
  }

  const controlador = new AbortController();
  const timer = setTimeout(() => controlador.abort(), 3000);
  try {
    const resposta = await fetch(`${config.urlBase}/status`, {
      method: "GET",
      headers: {
        "x-baileys-teste-segredo": config.segredo,
      },
      cache: "no-store",
      signal: controlador.signal,
    });

    if (!resposta.ok) {
      return statusOfflinePadrao(
        `Ponte local respondeu HTTP ${resposta.status}. Verifique BAILEYS_TESTE_SEGREDO_LOCAL.`
      );
    }

    const dados = (await resposta.json().catch(() => ({}))) as Partial<StatusPonteBaileysLocal>;
    return {
      habilitadoLocal: true,
      ponteOnline: true,
      status: dados.status ?? "DESCONECTADO",
      numeroConectado: dados.numeroConectado ?? null,
      nomePerfil: dados.nomePerfil ?? null,
      qrDataUrl: dados.qrDataUrl ?? null,
      ultimaAtualizacao: dados.ultimaAtualizacao ?? null,
      ultimoErro: dados.ultimoErro ?? null,
      totalMensagensRecebidas: dados.totalMensagensRecebidas ?? 0,
      totalMensagensEnviadas: dados.totalMensagensEnviadas ?? 0,
    };
  } catch {
    return statusOfflinePadrao(
      "Ponte local do Baileys está desligada. Inicie com `npm run teste:baileys` no terminal."
    );
  } finally {
    clearTimeout(timer);
  }
}

export async function iniciarConexaoBaileysLocal(): Promise<{
  sucesso: boolean;
  mensagem: string;
}> {
  const config = obterConfiguracaoPonteLocal();
  if (!config) {
    return {
      sucesso: false,
      mensagem: "Laboratório local do Baileys desabilitado neste ambiente.",
    };
  }

  const controlador = new AbortController();
  const timer = setTimeout(() => controlador.abort(), 8000);
  try {
    const resposta = await fetch(`${config.urlBase}/conectar`, {
      method: "POST",
      headers: {
        "x-baileys-teste-segredo": config.segredo,
      },
      cache: "no-store",
      signal: controlador.signal,
    });

    const dados = (await resposta.json().catch(() => ({}))) as {
      sucesso?: boolean;
      mensagem?: string;
    };

    return {
      sucesso: resposta.ok && Boolean(dados.sucesso),
      mensagem:
        dados.mensagem ??
        "Comando enviado para a ponte local. Aguardando QR Code...",
    };
  } catch {
    return {
      sucesso: false,
      mensagem:
        "Ponte local do Baileys não respondeu em 127.0.0.1:3001. Rode `npm run teste:baileys`.",
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function desconectarBaileysLocal(): Promise<{
  sucesso: boolean;
  mensagem: string;
}> {
  const config = obterConfiguracaoPonteLocal();
  if (!config) {
    return {
      sucesso: false,
      mensagem: "Laboratório local do Baileys desabilitado neste ambiente.",
    };
  }

  const controlador = new AbortController();
  const timer = setTimeout(() => controlador.abort(), 8000);
  try {
    const resposta = await fetch(`${config.urlBase}/desconectar`, {
      method: "POST",
      headers: {
        "x-baileys-teste-segredo": config.segredo,
      },
      cache: "no-store",
      signal: controlador.signal,
    });

    const dados = (await resposta.json().catch(() => ({}))) as {
      sucesso?: boolean;
      mensagem?: string;
    };

    return {
      sucesso: resposta.ok && Boolean(dados.sucesso),
      mensagem: dados.mensagem ?? "Sessão de teste desconectada.",
    };
  } catch {
    return {
      sucesso: false,
      mensagem: "Não foi possível contatar a ponte local em 127.0.0.1:3001.",
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function enviarMensagemViaBaileysLocal(parametros: {
  telefone: string;
  tipo: "TEXTO" | "IMAGEM" | "AUDIO";
  texto?: string;
  urlMidia?: string;
  mimeType?: string;
}): Promise<{ sucesso: boolean; wamid?: string; mensagem: string }> {
  const config = obterConfiguracaoPonteLocal();
  if (!config) {
    return {
      sucesso: false,
      mensagem: "Laboratório local do Baileys não está habilitado.",
    };
  }

  const telefoneNormalizado = normalizarTelefoneBrasil(parametros.telefone);
  if (!/^[0-9]{10,15}$/.test(telefoneNormalizado)) {
    return { sucesso: false, mensagem: "Telefone de destino inválido." };
  }

  const controlador = new AbortController();
  const timer = setTimeout(() => controlador.abort(), 12_000);
  try {
    const resposta = await fetch(`${config.urlBase}/enviar`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-baileys-teste-segredo": config.segredo,
      },
      body: JSON.stringify({
        telefone: telefoneNormalizado,
        tipo: parametros.tipo,
        texto: parametros.texto ?? "",
        urlMidia: parametros.urlMidia,
        mimeType: parametros.mimeType,
      }),
      cache: "no-store",
      signal: controlador.signal,
    });

    const dados = (await resposta.json().catch(() => ({}))) as {
      sucesso?: boolean;
      wamid?: string;
      mensagem?: string;
    };

    return {
      sucesso: resposta.ok && Boolean(dados.sucesso),
      wamid: dados.wamid,
      mensagem:
        dados.mensagem ??
        (resposta.ok
          ? "Mensagem enviada pelo WhatsApp de teste (Baileys local)!"
          : "Falha ao enviar pelo Baileys local."),
    };
  } catch {
    return {
      sucesso: false,
      mensagem: "Ponte local do Baileys está desligada (127.0.0.1:3001).",
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Grava uma mensagem recebida pela ponte local do Baileys no mesmo fluxo do
 * painel `/admin` (`processed_webhook_events`, `whatsapp_sessions`, `whatsapp_messages`
 * e Storage `midias-whatsapp` para fotos e áudios).
 */
export async function processarMensagemRecebidaBaileysLocal(
  entradaBruta: unknown
): Promise<{
  statusHttp: number;
  processada: boolean;
  duplicada: boolean;
  erro?: string;
}> {
  const validacao = esquemaEventoWebhookBaileysLocal.safeParse(entradaBruta);
  if (!validacao.success) {
    return {
      statusHttp: 400,
      processada: false,
      duplicada: false,
      erro: validacao.error.issues[0]?.message ?? "Payload inválido.",
    };
  }

  const evento = validacao.data;
  const telefone = normalizarTelefoneBrasil(evento.telefoneRemetente);
  if (!/^[0-9]{10,15}$/.test(telefone)) {
    return {
      statusHttp: 400,
      processada: false,
      duplicada: false,
      erro: "Telefone remetente inválido.",
    };
  }

  let supabaseAdmin;
  try {
    supabaseAdmin = criarClienteSupabaseAdministrador();
  } catch {
    return {
      statusHttp: 500,
      processada: false,
      duplicada: false,
      erro: "Configuração administrativa do Supabase indisponível.",
    };
  }

  const { error: erroIdempotencia } = await supabaseAdmin
    .from("processed_webhook_events")
    .insert({
      wamid: evento.wamid,
      source: "baileys_teste_local",
    });

  if (erroIdempotencia) {
    if (erroIdempotencia.code === "23505") {
      return { statusHttp: 200, processada: false, duplicada: true };
    }
    return {
      statusHttp: 500,
      processada: false,
      duplicada: false,
      erro: "Erro ao registrar idempotência no banco.",
    };
  }

  let urlMidiaPublica: string | null = null;
  const mimeLimpo = evento.mimeTypeMidia
    ? evento.mimeTypeMidia.split(";")[0].trim().toLowerCase()
    : null;

  if (evento.tipoMidia !== "TEXTO" && evento.midiaBase64 && mimeLimpo) {
    const ehMimePermitido =
      evento.tipoMidia === "IMAGEM"
        ? TIPOS_IMAGEM_PERMITIDOS.has(mimeLimpo)
        : TIPOS_AUDIO_PERMITIDOS.has(mimeLimpo);

    const limiteBytes =
      evento.tipoMidia === "IMAGEM" ? 5 * 1024 * 1024 : 10 * 1024 * 1024;

    if (ehMimePermitido) {
      try {
        const buffer = Buffer.from(evento.midiaBase64, "base64");
        if (buffer.length > 0 && buffer.length <= limiteBytes) {
          const ext =
            mimeLimpo === "image/png"
              ? "png"
              : mimeLimpo === "image/webp"
                ? "webp"
                : mimeLimpo.startsWith("image/")
                  ? "jpg"
                  : mimeLimpo === "audio/mpeg"
                    ? "mp3"
                    : mimeLimpo === "audio/mp4"
                      ? "m4a"
                      : "ogg";
          const caminho = `${telefone}/${crypto.randomUUID()}.${ext}`;

          const { error: erroUpload } = await supabaseAdmin.storage
            .from("midias-whatsapp")
            .upload(caminho, buffer, {
              contentType: mimeLimpo,
              upsert: false,
            });

          if (!erroUpload) {
            const { data: pub } = supabaseAdmin.storage
              .from("midias-whatsapp")
              .getPublicUrl(caminho);
            urlMidiaPublica = pub.publicUrl;
          }
        }
      } catch {
        // registra mensagem mesmo se o bucket ainda não tiver sido criado
      }
    }
  }

  const preview =
    evento.tipoMidia === "IMAGEM"
      ? "📷 Foto recebida (Baileys)"
      : evento.tipoMidia === "AUDIO"
        ? "🎤 Áudio recebido (Baileys)"
        : evento.texto.slice(0, 140);

  const { data: sessaoExistente } = await supabaseAdmin
    .from("whatsapp_sessions")
    .select("phone")
    .eq("phone", telefone)
    .maybeSingle();

  if (sessaoExistente) {
    const { error: erroReabrir } = await supabaseAdmin
      .from("whatsapp_sessions")
      .update({
        status: "ABERTA",
        last_message_preview: preview,
      })
      .eq("phone", telefone);

    if (erroReabrir) {
      await supabaseAdmin
        .from("whatsapp_sessions")
        .update({ last_message_preview: preview })
        .eq("phone", telefone);
    }
  } else {
    const variantes = variantesTelefoneBrasil(telefone);
    const { data: loja } = await supabaseAdmin
      .from("suppliers")
      .select("id")
      .in("phone", variantes)
      .limit(1)
      .maybeSingle();

    const { error: erroSessao } = await supabaseAdmin
      .from("whatsapp_sessions")
      .insert({
        phone: telefone,
        role: loja ? "SUPPLIER" : "WORKSHOP",
        current_step: "TESTE_BAILEYS_LOCAL",
        context: {
          nomePerfilWhatsapp: evento.nomePerfil,
          origemTeste: "BAILEYS_LOCAL",
        },
        bot_paused: false,
        last_message_preview: preview,
      });

    if (erroSessao?.code === "23505") {
      await supabaseAdmin
        .from("whatsapp_sessions")
        .update({ last_message_preview: preview })
        .eq("phone", telefone);
    }
  }

  const corpoFinal =
    evento.texto.trim() ||
    (evento.tipoMidia === "IMAGEM" ? "📷 Foto recebida" : "🎤 Áudio recebido");

  const { error: erroMensagem } = await supabaseAdmin
    .from("whatsapp_messages")
    .insert({
      phone: telefone,
      sender_type: "USUARIO",
      sender_label: `${evento.nomePerfil} (Teste)`,
      body: corpoFinal,
      media_type: evento.tipoMidia,
      media_url: urlMidiaPublica,
      media_mime_type: mimeLimpo,
      media_duration_seconds: evento.duracaoSegundos ?? null,
      delivery_status: "ENTREGUE",
      wamid: evento.wamid,
    });

  if (erroMensagem) {
    await supabaseAdmin
      .from("processed_webhook_events")
      .delete()
      .eq("wamid", evento.wamid);
    return {
      statusHttp: 500,
      processada: false,
      duplicada: false,
      erro: "Falha ao gravar mensagem no histórico do banco.",
    };
  }

  // Dispara resposta automática (Fluxo Visual ou Chatbot com IA) pelo Baileys Local
  let origemAuto: string | undefined;
  try {
    const resAuto = await processarRespostaAutomaticaWhatsapp({
      telefone,
      textoRecebido: corpoFinal,
      nomePerfil: evento.nomePerfil,
      origemCanal: "BAILEYS_LOCAL",
    });
    origemAuto = resAuto.origemMotor;
  } catch {
    // Não bloqueia o registro da mensagem recebida
  }

  // Encaminha para a Fila de Atendimento e notifica os usuários vinculados
  try {
    await enfileirarENotificarPedidoWhatsapp({
      telefone,
      nomeCliente: evento.nomePerfil,
      resumoMensagem: corpoFinal,
      chaveLinhaRecebida: "BAILEYS_LOCAL",
      tipo:
        origemAuto === "TRANSFERENCIA_HUMANO"
          ? "TRANSBORDO_HUMANO"
          : sessaoExistente
            ? "NOVA_MENSAGEM_FILA"
            : "NOVO_PEDIDO_FILA",
    });
  } catch {
    // Não bloqueia o registro da mensagem recebida
  }

  return {
    statusHttp: 200,
    processada: true,
    duplicada: false,
  };
}
