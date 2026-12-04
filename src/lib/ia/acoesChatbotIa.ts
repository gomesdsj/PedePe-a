"use server";

import { revalidatePath } from "next/cache";
import { criarClienteSupabaseServidor } from "@/lib/supabase/clienteServidor";
import { verificarPermissaoAdminServidor } from "@/lib/autenticacao/verificarAdministrador";
import { criptografarSegredoApi } from "@/lib/seguranca/criptografiaSegredos";
import {
  esquemaConfiguracaoChatbotIa,
  executarChamadaChatbotIa,
  extrairPalavrasTransferencia,
  type ProvedorIaChatbot,
} from "@/lib/ia/motorChatbotIa";

export interface ResultadoAcaoChatbotIa {
  sucesso: boolean;
  mensagem: string;
  respostaGerada?: string;
  transferiuHumano?: boolean;
}

export async function salvarConfiguracaoChatbotIaAdmin(
  _estadoAnterior: ResultadoAcaoChatbotIa | null,
  dadosFormulario: FormData
): Promise<ResultadoAcaoChatbotIa> {
  const permissao = await verificarPermissaoAdminServidor(
    "configurar_chatbot_ia"
  );
  if (!permissao.permitido) {
    return { sucesso: false, mensagem: permissao.mensagem };
  }

  const validacao = esquemaConfiguracaoChatbotIa.safeParse({
    habilitado: dadosFormulario.get("habilitado") === "on",
    modoOperacao: String(dadosFormulario.get("modoOperacao") ?? "APENAS_SUGESTAO"),
    provedor: String(dadosFormulario.get("provedor") ?? "GEMINI"),
    modelo: String(dadosFormulario.get("modelo") ?? ""),
    urlBase: String(dadosFormulario.get("urlBase") ?? ""),
    chaveApi: String(dadosFormulario.get("chaveApi") ?? ""),
    promptSistema: String(dadosFormulario.get("promptSistema") ?? ""),
    temperatura: dadosFormulario.get("temperatura") ?? "0.3",
    maxTokens: dadosFormulario.get("maxTokens") ?? "320",
    palavrasTransferenciaTexto: String(
      dadosFormulario.get("palavrasTransferenciaTexto") ?? ""
    ),
    mensagemFallback: String(dadosFormulario.get("mensagemFallback") ?? ""),
    somenteHorarioComercial:
      dadosFormulario.get("somenteHorarioComercial") === "on",
    horarioInicio: String(dadosFormulario.get("horarioInicio") ?? "08:00"),
    horarioFim: String(dadosFormulario.get("horarioFim") ?? "18:00"),
    usarContextoCatalogo: dadosFormulario.get("usarContextoCatalogo") === "on",
  });

  if (!validacao.success) {
    return {
      sucesso: false,
      mensagem:
        validacao.error.issues[0]?.message ?? "Configuração do Chatbot IA inválida.",
    };
  }

  const dados = validacao.data;
  const supabase = await criarClienteSupabaseServidor();

  const { data: atual } = await supabase
    .from("ai_chatbot_settings")
    .select("provider, encrypted_api_key")
    .eq("scope", "GLOBAL")
    .maybeSingle();

  const trocouProvedor = Boolean(atual?.provider && atual.provider !== dados.provedor);
  let chaveCriptografada = trocouProvedor
    ? null
    : (atual?.encrypted_api_key ?? null);

  if (dados.chaveApi.length > 0) {
    try {
      chaveCriptografada = criptografarSegredoApi(dados.chaveApi);
    } catch (erro) {
      return {
        sucesso: false,
        mensagem:
          erro instanceof Error
            ? erro.message
            : "Verifique SEGURANCA_CHAVE_CRIPTOGRAFIA_APIS no .env.local.",
      };
    }
  } else if (trocouProvedor && dados.habilitado) {
    return {
      sucesso: false,
      mensagem:
        "Você alterou o provedor de IA. Informe a nova Chave de API (API Key) correspondente.",
    };
  }

  const palavrasTransferencia = extrairPalavrasTransferencia(
    dados.palavrasTransferenciaTexto
  );

  // Preserva operation_mode escolhido mesmo quando a IA é temporariamente pausada
  const modoPersistido =
    dados.modoOperacao === "DESLIGADO" ? "DESLIGADO" : dados.modoOperacao;

  const { error } = await supabase.from("ai_chatbot_settings").upsert(
    {
      scope: "GLOBAL",
      is_enabled: dados.habilitado && modoPersistido !== "DESLIGADO",
      operation_mode: modoPersistido,
      provider: dados.provedor,
      model_name: dados.modelo,
      base_url: dados.urlBase || null,
      encrypted_api_key: chaveCriptografada,
      system_prompt: dados.promptSistema,
      temperature: dados.temperatura,
      max_tokens: dados.maxTokens,
      handoff_keywords:
        palavrasTransferencia.length > 0
          ? palavrasTransferencia
          : ["atendente", "humano", "cancelar"],
      fallback_message: dados.mensagemFallback,
      business_hours_only: dados.somenteHorarioComercial,
      business_hours_start: dados.horarioInicio,
      business_hours_end: dados.horarioFim,
      use_catalog_context: dados.usarContextoCatalogo,
      updated_by_email: permissao.email,
    },
    { onConflict: "scope" }
  );

  if (error) {
    return {
      sucesso: false,
      mensagem:
        "Não foi possível salvar no Supabase. Confirme se a migração 0008_usuarios_permissoes_mensagens_rapidas_ia.sql foi aplicada.",
    };
  }

  revalidatePath("/admin/chatbot-ia");
  revalidatePath("/admin");

  return {
    sucesso: true,
    mensagem:
      "Configurações do Chatbot com IA salvas com chave criptografada (AES-256-GCM)!",
  };
}

export async function testarChatbotIaAdmin(
  _estadoAnterior: ResultadoAcaoChatbotIa | null,
  dadosFormulario: FormData
): Promise<ResultadoAcaoChatbotIa> {
  const permissao = await verificarPermissaoAdminServidor(
    "configurar_chatbot_ia"
  );
  if (!permissao.permitido) {
    return { sucesso: false, mensagem: permissao.mensagem };
  }

  const perguntaTeste = String(dadosFormulario.get("perguntaTeste") ?? "").trim();
  if (perguntaTeste.length < 3 || perguntaTeste.length > 1000) {
    return {
      sucesso: false,
      mensagem:
        "Digite uma mensagem de oficina entre 3 e 1000 caracteres para simular o Chatbot IA.",
    };
  }

  const supabase = await criarClienteSupabaseServidor();
  const { data: config } = await supabase
    .from("ai_chatbot_settings")
    .select(
      "provider, model_name, base_url, encrypted_api_key, system_prompt, temperature, max_tokens, handoff_keywords, fallback_message"
    )
    .eq("scope", "GLOBAL")
    .maybeSingle();

  if (!config) {
    return {
      sucesso: false,
      mensagem:
        "Salve primeiro as configurações da IA (e rode a migração 0008 no Supabase).",
    };
  }

  const resultado = await executarChamadaChatbotIa({
    provedor: config.provider as ProvedorIaChatbot,
    modelo: config.model_name,
    urlBase: config.base_url,
    chaveApiCriptografada: config.encrypted_api_key,
    promptSistema: config.system_prompt,
    temperatura: Number(config.temperature ?? 0.3),
    maxTokens: Number(config.max_tokens ?? 320),
    palavrasTransferencia: Array.isArray(config.handoff_keywords)
      ? (config.handoff_keywords as string[])
      : [],
    mensagemFallback: config.fallback_message,
    mensagemUsuario: perguntaTeste,
    contextoExtra:
      "Simulação do painel administrativo PedePeça. Responda como responderia a um mecânico no WhatsApp.",
  });

  await supabase
    .from("ai_chatbot_settings")
    .update({
      last_test_at: new Date().toISOString(),
      last_test_status: resultado.sucesso ? "OK" : "ERRO",
      last_test_message: resultado.sucesso
        ? `Resposta gerada via ${resultado.provedorUsado} (${resultado.modeloUsado}).`
        : (resultado.erro ?? "Erro ao testar provedor de IA."),
    })
    .eq("scope", "GLOBAL");

  revalidatePath("/admin/chatbot-ia");

  return {
    sucesso: resultado.sucesso,
    mensagem: resultado.sucesso
      ? resultado.transferirHumano
        ? "Gatilho de transferência detectado! O bot pausaria e chamaria um humano."
        : `IA respondeu normalmente (${resultado.provedorUsado} / ${resultado.modeloUsado}).`
      : (resultado.erro ?? "Falha ao chamar o provedor de IA."),
    respostaGerada: resultado.resposta,
    transferiuHumano: resultado.transferirHumano,
  };
}
