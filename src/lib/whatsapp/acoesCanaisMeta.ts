"use server";

import { revalidatePath } from "next/cache";
import { criarClienteSupabaseServidor } from "@/lib/supabase/clienteServidor";
import { verificarPermissaoAdminServidor } from "@/lib/autenticacao/verificarAdministrador";
import {
  criptografarSegredoApi,
  descriptografarSegredoApi,
} from "@/lib/seguranca/criptografiaSegredos";
import { normalizarTelefoneBrasil } from "@/lib/utilitarios/telefone";
import {
  dispararMensagemTesteMeta,
  esquemaSalvarCanalWhatsappMeta,
  verificarConexaoNumeroMeta,
  type AmbienteCanalWhatsapp,
} from "@/lib/whatsapp/metaCloudApi";

export interface ResultadoAcaoCanalMeta {
  sucesso: boolean;
  mensagem: string;
}

function extrairTelefonesTesteValidos(texto: string): string[] {
  const partes = texto
    .split(/[\n,;]+/)
    .map((item) => normalizarTelefoneBrasil(item))
    .filter((tel) => /^[0-9]{10,15}$/.test(tel));

  return Array.from(new Set(partes)).slice(0, 5);
}

export async function salvarCanalWhatsappMetaAdmin(
  _estadoAnterior: ResultadoAcaoCanalMeta | null,
  dadosFormulario: FormData
): Promise<ResultadoAcaoCanalMeta> {
  const permissao = await verificarPermissaoAdminServidor(
    "configurar_api_whatsapp"
  );
  if (!permissao.permitido) {
    return { sucesso: false, mensagem: permissao.mensagem };
  }

  const entradaBruta = {
    ambiente: String(dadosFormulario.get("ambiente") ?? "TESTE_META"),
    nomeExibicao: String(dadosFormulario.get("nomeExibicao") ?? ""),
    numeroExibicao: String(dadosFormulario.get("numeroExibicao") ?? ""),
    idNumeroTelefone: String(dadosFormulario.get("idNumeroTelefone") ?? ""),
    idContaComercial: String(dadosFormulario.get("idContaComercial") ?? ""),
    versaoGraphApi: String(dadosFormulario.get("versaoGraphApi") ?? "v22.0"),
    tokenAcesso: String(dadosFormulario.get("tokenAcesso") ?? ""),
    segredoAplicativo: String(dadosFormulario.get("segredoAplicativo") ?? ""),
    tokenVerificacaoWebhook: String(
      dadosFormulario.get("tokenVerificacaoWebhook") ?? ""
    ),
    telefonesTesteTexto: String(
      dadosFormulario.get("telefonesTesteTexto") ?? ""
    ),
    ativarAgora: dadosFormulario.get("ativarAgora") === "on",
  };

  const validacao = esquemaSalvarCanalWhatsappMeta.safeParse(entradaBruta);
  if (!validacao.success) {
    return {
      sucesso: false,
      mensagem: validacao.error.issues[0]?.message ?? "Dados do canal inválidos.",
    };
  }

  const dados = validacao.data;
  const clienteSupabase = await criarClienteSupabaseServidor();

  const { data: canalExistente } = await clienteSupabase
    .from("whatsapp_channels")
    .select("id, encrypted_access_token, encrypted_app_secret")
    .eq("environment", dados.ambiente)
    .maybeSingle();

  let tokenCriptografado = canalExistente?.encrypted_access_token ?? null;
  let segredoAppCriptografado = canalExistente?.encrypted_app_secret ?? null;

  try {
    if (dados.tokenAcesso.length > 0) {
      tokenCriptografado = criptografarSegredoApi(dados.tokenAcesso);
    }
    if (dados.segredoAplicativo.length > 0) {
      segredoAppCriptografado = criptografarSegredoApi(dados.segredoAplicativo);
    }
  } catch (erro) {
    return {
      sucesso: false,
      mensagem:
        erro instanceof Error
          ? erro.message
          : "Verifique SEGURANCA_CHAVE_CRIPTOGRAFIA_APIS no .env.local.",
    };
  }

  if (!tokenCriptografado) {
    return {
      sucesso: false,
      mensagem:
        "Informe o Token de Acesso da Meta (temporário para teste ou permanente do System User para produção).",
    };
  }

  if (dados.ativarAgora) {
    await clienteSupabase
      .from("whatsapp_channels")
      .update({ is_active: false })
      .neq("environment", dados.ambiente);
  }

  const telefonesTeste = extrairTelefonesTesteValidos(dados.telefonesTesteTexto);

  const { error: erroUpsert } = await clienteSupabase
    .from("whatsapp_channels")
    .upsert(
      {
        environment: dados.ambiente,
        display_name: dados.nomeExibicao,
        phone_display: dados.numeroExibicao || null,
        phone_number_id: dados.idNumeroTelefone,
        waba_id: dados.idContaComercial || null,
        graph_api_version: dados.versaoGraphApi,
        encrypted_access_token: tokenCriptografado,
        encrypted_app_secret: segredoAppCriptografado,
        webhook_verify_token: dados.tokenVerificacaoWebhook,
        test_recipient_phones: telefonesTeste,
        is_active: dados.ativarAgora,
      },
      { onConflict: "environment" }
    );

  if (erroUpsert) {
    return {
      sucesso: false,
      mensagem:
        "Não foi possível salvar o canal. Confirme se a migração 0007_canais_whatsapp_meta.sql foi rodada no Supabase.",
    };
  }

  revalidatePath("/admin/canais");
  revalidatePath("/admin");

  if (dados.ambiente === "PRODUCAO" && !segredoAppCriptografado) {
    return {
      sucesso: false,
      mensagem:
        "Em Produção, informe o App Secret da Meta (obrigatório para validação HMAC do webhook).",
    };
  }

  const avisoSemAppSecret = !segredoAppCriptografado
    ? " Atenção: sem o App Secret da Meta, o webhook POST rejeitará mensagens recebidas com HTTP 401."
    : "";

  return {
    sucesso: true,
    mensagem:
      (dados.ambiente === "TESTE_META"
        ? "Número de Teste Gratuito da Meta salvo com criptografia AES-256-GCM!"
        : "Canal de Produção da Meta Cloud API salvo com criptografia AES-256-GCM!") +
      avisoSemAppSecret,
  };
}

export async function ativarCanalWhatsappMetaAdmin(
  dadosFormulario: FormData
): Promise<void> {
  const permissao = await verificarPermissaoAdminServidor(
    "configurar_api_whatsapp"
  );
  if (!permissao.permitido) return;

  const ambienteBruto = String(dadosFormulario.get("ambiente") ?? "");
  if (ambienteBruto !== "PRODUCAO" && ambienteBruto !== "TESTE_META") return;

  const clienteSupabase = await criarClienteSupabaseServidor();
  const { data: alvo } = await clienteSupabase
    .from("whatsapp_channels")
    .select("id")
    .eq("environment", ambienteBruto)
    .maybeSingle();

  if (!alvo) return;

  const { error: erroDesativar } = await clienteSupabase
    .from("whatsapp_channels")
    .update({ is_active: false })
    .neq("environment", ambienteBruto);
  if (erroDesativar) return;

  await clienteSupabase
    .from("whatsapp_channels")
    .update({ is_active: true })
    .eq("environment", ambienteBruto);

  revalidatePath("/admin/canais");
  revalidatePath("/admin");
}

export async function testarConexaoCanalMetaAdmin(
  _estadoAnterior: ResultadoAcaoCanalMeta | null,
  dadosFormulario: FormData
): Promise<ResultadoAcaoCanalMeta> {
  const permissao = await verificarPermissaoAdminServidor(
    "configurar_api_whatsapp"
  );
  if (!permissao.permitido) {
    return { sucesso: false, mensagem: permissao.mensagem };
  }

  const ambiente = String(
    dadosFormulario.get("ambiente") ?? ""
  ) as AmbienteCanalWhatsapp;
  if (ambiente !== "PRODUCAO" && ambiente !== "TESTE_META") {
    return { sucesso: false, mensagem: "Ambiente inválido." };
  }

  const clienteSupabase = await criarClienteSupabaseServidor();
  const { data: canal } = await clienteSupabase
    .from("whatsapp_channels")
    .select(
      "id, phone_number_id, graph_api_version, encrypted_access_token"
    )
    .eq("environment", ambiente)
    .maybeSingle();

  if (!canal || !canal.encrypted_access_token) {
    return {
      sucesso: false,
      mensagem: "Salve as credenciais deste canal antes de testar a conexão.",
    };
  }

  let tokenPlano: string;
  try {
    tokenPlano = descriptografarSegredoApi(canal.encrypted_access_token);
  } catch {
    return {
      sucesso: false,
      mensagem: "Erro ao descriptografar o token salvo. Salve o token novamente.",
    };
  }

  const resultado = await verificarConexaoNumeroMeta({
    idNumeroTelefone: canal.phone_number_id,
    tokenAcesso: tokenPlano,
    versaoGraphApi: canal.graph_api_version,
  });

  const dadosCheck: Record<string, unknown> = {
    last_check_at: new Date().toISOString(),
    last_check_status: resultado.conectado ? "CONECTADO" : "ERRO",
    last_check_message: resultado.mensagem,
  };
  if (resultado.numeroExibicao) {
    dadosCheck.phone_display = resultado.numeroExibicao;
  }

  await clienteSupabase
    .from("whatsapp_channels")
    .update(dadosCheck)
    .eq("id", canal.id);

  revalidatePath("/admin/canais");
  revalidatePath("/admin");

  return {
    sucesso: resultado.conectado,
    mensagem: resultado.mensagem,
  };
}

export async function enviarMensagemTesteMetaAdmin(
  _estadoAnterior: ResultadoAcaoCanalMeta | null,
  dadosFormulario: FormData
): Promise<ResultadoAcaoCanalMeta> {
  const permissao = await verificarPermissaoAdminServidor(
    "configurar_api_whatsapp"
  );
  if (!permissao.permitido) {
    return { sucesso: false, mensagem: permissao.mensagem };
  }

  const ambiente = String(
    dadosFormulario.get("ambiente") ?? ""
  ) as AmbienteCanalWhatsapp;
  if (ambiente !== "PRODUCAO" && ambiente !== "TESTE_META") {
    return { sucesso: false, mensagem: "Ambiente inválido." };
  }

  const telefoneDestino = normalizarTelefoneBrasil(
    String(dadosFormulario.get("telefoneDestino") ?? "")
  );
  if (!/^[0-9]{10,15}$/.test(telefoneDestino)) {
    return {
      sucesso: false,
      mensagem: "Informe um WhatsApp de destino válido com DDD (ex.: 48999998888).",
    };
  }

  const modoBruto = String(
    dadosFormulario.get("modoEnvio") ?? "TEMPLATE_HELLO_WORLD"
  );
  const modo =
    modoBruto === "TEXTO_LIVRE" ? "TEXTO_LIVRE" : "TEMPLATE_HELLO_WORLD";
  const textoLivre = String(dadosFormulario.get("textoLivre") ?? "");

  const clienteSupabase = await criarClienteSupabaseServidor();
  const { data: canal } = await clienteSupabase
    .from("whatsapp_channels")
    .select("phone_number_id, graph_api_version, encrypted_access_token")
    .eq("environment", ambiente)
    .maybeSingle();

  if (!canal || !canal.encrypted_access_token) {
    return {
      sucesso: false,
      mensagem: "Salve primeiro o Phone Number ID e o Token deste canal.",
    };
  }

  let tokenPlano: string;
  try {
    tokenPlano = descriptografarSegredoApi(canal.encrypted_access_token);
  } catch {
    return {
      sucesso: false,
      mensagem: "Falha ao descriptografar o token salvo.",
    };
  }

  const disparo = await dispararMensagemTesteMeta({
    idNumeroTelefone: canal.phone_number_id,
    tokenAcesso: tokenPlano,
    versaoGraphApi: canal.graph_api_version,
    telefoneDestino,
    modo,
    textoLivre,
  });

  if (disparo.sucesso) {
    const corpoRegistrado =
      modo === "TEMPLATE_HELLO_WORLD"
        ? "[Template oficial hello_world enviado via Meta Cloud API]"
        : textoLivre.trim() || "Mensagem de teste PedePeça via Meta Cloud API";

    const { data: sessaoAtual } = await clienteSupabase
      .from("whatsapp_sessions")
      .select("phone")
      .eq("phone", telefoneDestino)
      .maybeSingle();

    if (sessaoAtual) {
      await clienteSupabase
        .from("whatsapp_sessions")
        .update({ last_message_preview: corpoRegistrado.slice(0, 120) })
        .eq("phone", telefoneDestino);
    } else {
      await clienteSupabase.from("whatsapp_sessions").insert({
        phone: telefoneDestino,
        role: "WORKSHOP",
        current_step: "TESTE_META_OFICIAL",
        bot_paused: false,
        last_message_preview: corpoRegistrado.slice(0, 120),
      });
    }

    await clienteSupabase.from("whatsapp_messages").insert({
      phone: telefoneDestino,
      sender_type: "ATENDENTE",
      sender_label: `Teste ${ambiente === "TESTE_META" ? "Meta Sandbox" : "Produção"}`,
      body: corpoRegistrado,
      delivery_status: "ENVIADA_META",
      wamid: disparo.wamid ?? null,
    });
    revalidatePath("/admin");
  }

  return {
    sucesso: disparo.sucesso,
    mensagem: disparo.mensagem,
  };
}
