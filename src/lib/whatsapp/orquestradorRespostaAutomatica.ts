import { criarClienteSupabaseAdministrador } from "@/lib/supabase/clienteAdministrador";
import {
  avancarEtapaFluxoBot,
  DEFINICAO_FLUXO_BOT_PADRAO,
  esquemaDefinicaoFluxoBot,
  obterMensagemInicialFluxoBot,
  type DefinicaoFluxoBot,
} from "@/lib/fluxos/motorFluxoBot";
import {
  selecionarFluxoParaLinhaWhatsapp,
  type ChaveLinhaWhatsapp,
  type ModoIaFluxo,
} from "@/lib/fluxos/tiposVinculoFluxo";
import {
  deveTransferirParaHumano,
  estaDentroHorarioComercial,
  executarChamadaChatbotIa,
} from "@/lib/ia/motorChatbotIa";
import {
  executarValidacaoIaTestePlano,
  type DiagnosticoValidacaoIa,
} from "@/lib/ia/validadorIaTestePlano";
import type {
  ModoOperacaoIa,
  ProvedorIaChatbot,
} from "@/lib/ia/tiposChatbotIa";
import {
  baileysTesteLocalPermitido,
  enviarMensagemViaBaileysLocal,
} from "@/lib/whatsapp/baileysTesteLocal";
import {
  formatarCentavosParaReal,
  formatarPrazoEntrega,
} from "@/lib/utilitarios/moeda";
import {
  etapaOuMensagemIniciaCompra,
  gerarNumeroProtocoloCompra,
} from "@/lib/whatsapp/protocoloEArquivo";

export interface PecaEncontradaErp {
  nome: string;
  condicao: string;
  precoCentavos: number;
  prazoMinutos: number;
  estoqueDisponivel: number;
  nomeLoja: string;
}

export type OrigemMotorResposta =
  | "CHATBOT_IA"
  | "IA_TESTE_PLANO"
  | "FLUXO_VISUAL"
  | "TRANSFERENCIA_HUMANO";

export interface ResultadoRespostaAutomatica {
  respondeu: boolean;
  origemMotor?: OrigemMotorResposta;
  fluxoUsado?: string;
  motivo?: string;
}

export interface ResultadoSimulacaoFluxoComIa {
  resposta: string;
  botoes: string[];
  origemMotor: OrigemMotorResposta;
  proximaEtapaId: string | null;
  nomeEtapaAtual: string;
  fluxoEncerrado: boolean;
  transferirHumano: boolean;
  provedorDetalhe: string;
  diagnosticoIa?: DiagnosticoValidacaoIa;
  pecasErpEncontradas: number;
}

const EMOJIS_NUMEROS = ["1️⃣", "2️⃣", "3️⃣", "4️⃣", "5️⃣"] as const;

const COMANDOS_REINICIO = new Set([
  "menu",
  "inicio",
  "reiniciar",
  "voltar ao inicio",
  "comecar",
  "0",
]);

export function ehComandoReiniciarFluxo(texto: string): boolean {
  const norm = texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
  return COMANDOS_REINICIO.has(norm);
}

/**
 * Formata uma mensagem com opções numeradas claras para canais sem botões
 * nativos clicáveis (ex.: testes locais via Baileys).
 */
export function formatarMensagemComOpcoesNumeradas(
  texto: string,
  botoes: string[]
): string {
  if (!botoes || botoes.length === 0) return texto;
  const linhasOpcoes = botoes.map(
    (rotulo, idx) => `${EMOJIS_NUMEROS[idx] ?? `${idx + 1}.`} ${rotulo}`
  );
  return `${texto}\n\n*Responda com o número ou o texto da opção:*\n${linhasOpcoes.join("\n")}`;
}

export function montarContextoPecasErpParaPrompt(
  pecas: PecaEncontradaErp[]
): string {
  if (pecas.length === 0) {
    return "Nenhuma peça correspondente encontrada em pronta entrega no catálogo no momento.";
  }

  const linhas = pecas.map((p, idx) => {
    const cond =
      p.condicao === "NOVA_ORIGINAL"
        ? "Nova Original"
        : p.condicao === "USADA_CDV"
          ? "Usada CDV"
          : "Paralela";
    return `${idx + 1}. ${p.nome} (${cond}) — ${formatarCentavosParaReal(p.precoCentavos)} • Prazo: ${formatarPrazoEntrega(p.prazoMinutos)} • Saldo: ${p.estoqueDisponivel} un. • Loja: ${p.nomeLoja}`;
  });

  return `Peças disponíveis agora no ERP PedePeça:\n${linhas.join("\n")}`;
}

function obterHoraAtualSaoPauloHHMM(): string {
  try {
    const partes = new Intl.DateTimeFormat("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: "America/Sao_Paulo",
    }).formatToParts(new Date());
    const h = partes.find((p) => p.type === "hour")?.value ?? "12";
    const m = partes.find((p) => p.type === "minute")?.value ?? "00";
    return `${h.padStart(2, "0")}:${m.padStart(2, "0")}`;
  } catch {
    return "12:00";
  }
}

export async function buscarPecasDisponiveisNoErp(
  textoUsuario: string
): Promise<PecaEncontradaErp[]> {
  const termos = textoUsuario
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(
      (t) =>
        t.length >= 3 &&
        ![
          "ola",
          "bom",
          "dia",
          "boa",
          "tarde",
          "noite",
          "preciso",
          "quero",
          "tem",
          "uma",
          "para",
          "com",
          "por",
          "favor",
        ].includes(t)
    )
    .slice(0, 4);

  if (termos.length === 0) return [];

  try {
    const supabaseAdmin = criarClienteSupabaseAdministrador();
    const filtroOrErp = termos
      .flatMap((t) => [
        `name.ilike.%${t}%`,
        `oem_code.ilike.%${t}%`,
        `car_brand.ilike.%${t}%`,
        `vehicle_model.ilike.%${t}%`,
      ])
      .join(",");

    const filtroOrLegado = termos
      .flatMap((t) => [
        `name.ilike.%${t}%`,
        `oem_code.ilike.%${t}%`,
        `car_brand.ilike.%${t}%`,
      ])
      .join(",");

    const { data, error } = await supabaseAdmin
      .from("parts_catalog")
      .select(
        "name, condition, price_cents, delivery_minutes, stock_quantity, reserved_quantity, suppliers ( name )"
      )
      .eq("in_stock", true)
      .or(filtroOrErp)
      .order("price_cents", { ascending: true })
      .limit(5);

    if (error || !data) {
      const { data: legado } = await supabaseAdmin
        .from("parts_catalog")
        .select(
          "name, condition, price_cents, delivery_minutes, suppliers ( name )"
        )
        .eq("in_stock", true)
        .or(filtroOrLegado)
        .order("price_cents", { ascending: true })
        .limit(5);

      return (legado ?? []).map((item) => {
        const lojaRel = Array.isArray(item.suppliers)
          ? item.suppliers[0]
          : item.suppliers;
        return {
          nome: item.name,
          condicao: item.condition,
          precoCentavos: item.price_cents,
          prazoMinutos: item.delivery_minutes,
          estoqueDisponivel: 1,
          nomeLoja: lojaRel?.name ?? "Autopeça Parceira",
        };
      });
    }

    return data
      .map((item) => {
        const lojaRel = Array.isArray(item.suppliers)
          ? item.suppliers[0]
          : item.suppliers;
        const disponivel = Math.max(
          0,
          Number(item.stock_quantity ?? 1) - Number(item.reserved_quantity ?? 0)
        );
        return {
          nome: item.name,
          condicao: item.condition,
          precoCentavos: item.price_cents,
          prazoMinutos: item.delivery_minutes,
          estoqueDisponivel: disponivel,
          nomeLoja: lojaRel?.name ?? "Autopeça Parceira",
        };
      })
      .filter((p) => p.estoqueDisponivel > 0);
  } catch {
    return [];
  }
}

async function dispararRespostaViaMetaOficial(parametros: {
  idNumeroTelefone: string;
  tokenAcesso: string;
  versaoGraphApi: string;
  telefoneDestino: string;
  texto: string;
  botoes: string[];
}): Promise<{ sucesso: boolean; wamid?: string }> {
  const botoesValidos = parametros.botoes
    .map((b) => b.trim().slice(0, 20))
    .filter((b) => b.length > 0)
    .slice(0, 3);

  const corpo =
    botoesValidos.length > 0
      ? {
          messaging_product: "whatsapp",
          to: parametros.telefoneDestino,
          type: "interactive",
          interactive: {
            type: "button",
            body: { text: parametros.texto.slice(0, 1024) },
            action: {
              buttons: botoesValidos.map((rotulo, idx) => ({
                type: "reply",
                reply: { id: `btn_${idx + 1}`, title: rotulo },
              })),
            },
          },
        }
      : {
          messaging_product: "whatsapp",
          to: parametros.telefoneDestino,
          type: "text",
          text: { body: parametros.texto.slice(0, 4000) },
        };

  const controlador = new AbortController();
  const timer = setTimeout(() => controlador.abort(), 12_000);
  try {
    const resposta = await fetch(
      `https://graph.facebook.com/${encodeURIComponent(parametros.versaoGraphApi || "v22.0")}/${encodeURIComponent(parametros.idNumeroTelefone)}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${parametros.tokenAcesso}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(corpo),
        redirect: "error",
        signal: controlador.signal,
      }
    );

    if (!resposta.ok) return { sucesso: false };
    const dados = (await resposta.json().catch(() => ({}))) as {
      messages?: Array<{ id?: string }>;
    };
    return { sucesso: true, wamid: dados.messages?.[0]?.id };
  } catch {
    return { sucesso: false };
  } finally {
    clearTimeout(timer);
  }
}

interface FluxoResolvidoBanco {
  id: string;
  nomeFluxo: string;
  chaveLinhaWhatsapp: ChaveLinhaWhatsapp;
  modoIa: ModoIaFluxo;
  instrucoesIa: string | null;
  usarTesteIaIntegrado: boolean;
  consultarCatalogo: boolean;
  ativo: boolean;
  definicao: DefinicaoFluxoBot;
  nomeLoja: string;
  chavePixLoja: string;
}

async function carregarFluxoAtivoParaLinha(
  chaveLinhaRecebida: Exclude<ChaveLinhaWhatsapp, "TODAS">
): Promise<FluxoResolvidoBanco | null> {
  const supabaseAdmin = criarClienteSupabaseAdministrador();

  const { data: fluxosNovos, error: erro0011 } = await supabaseAdmin
    .from("supplier_message_flows")
    .select(
      "id, flow_name, flow_steps, is_active, auto_check_catalog, whatsapp_line_key, ai_mode, ai_instructions, use_built_in_ai_test, suppliers ( name, pix_key )"
    )
    .eq("is_active", true)
    .order("updated_at", { ascending: false })
    .limit(30);

  if (!erro0011 && fluxosNovos) {
    const normalizados: FluxoResolvidoBanco[] = fluxosNovos.map((reg) => {
      const parse = esquemaDefinicaoFluxoBot.safeParse(reg.flow_steps);
      const lojaRel = Array.isArray(reg.suppliers)
        ? reg.suppliers[0]
        : reg.suppliers;
      return {
        id: reg.id,
        nomeFluxo: reg.flow_name,
        chaveLinhaWhatsapp:
          (reg.whatsapp_line_key as ChaveLinhaWhatsapp) ?? "TODAS",
        modoIa: (reg.ai_mode as ModoIaFluxo) ?? "FLUXO_COM_IA",
        instrucoesIa: reg.ai_instructions ?? null,
        usarTesteIaIntegrado: reg.use_built_in_ai_test !== false,
        consultarCatalogo: reg.auto_check_catalog !== false,
        ativo: Boolean(reg.is_active),
        definicao: parse.success ? parse.data : DEFINICAO_FLUXO_BOT_PADRAO,
        nomeLoja: lojaRel?.name ?? "PedePeça Central",
        chavePixLoja: lojaRel?.pix_key ?? "Consulte com o atendente",
      };
    });

    return selecionarFluxoParaLinhaWhatsapp(normalizados, chaveLinhaRecebida);
  }

  // Fallback legado caso a migração 0011 ainda não tenha sido aplicada
  const { data: fluxosLegado } = await supabaseAdmin
    .from("supplier_message_flows")
    .select(
      "id, flow_name, flow_steps, is_active, auto_check_catalog, suppliers ( name, pix_key )"
    )
    .eq("is_active", true)
    .order("updated_at", { ascending: false })
    .limit(1);

  const primeiro = fluxosLegado?.[0];
  if (!primeiro) return null;

  const parse = esquemaDefinicaoFluxoBot.safeParse(primeiro.flow_steps);
  const lojaRel = Array.isArray(primeiro.suppliers)
    ? primeiro.suppliers[0]
    : primeiro.suppliers;

  return {
    id: primeiro.id,
    nomeFluxo: primeiro.flow_name,
    chaveLinhaWhatsapp: "TODAS",
    modoIa: "FLUXO_COM_IA",
    instrucoesIa: null,
    usarTesteIaIntegrado: true,
    consultarCatalogo: primeiro.auto_check_catalog !== false,
    ativo: true,
    definicao: parse.success ? parse.data : DEFINICAO_FLUXO_BOT_PADRAO,
    nomeLoja: lojaRel?.name ?? "PedePeça Central",
    chavePixLoja: lojaRel?.pix_key ?? "Consulte com o atendente",
  };
}

interface ConfigIaBanco {
  is_enabled?: boolean | null;
  operation_mode?: string | null;
  provider?: string | null;
  model_name?: string | null;
  base_url?: string | null;
  encrypted_api_key?: string | null;
  system_prompt?: string | null;
  temperature?: number | null;
  max_tokens?: number | null;
  handoff_keywords?: unknown;
  fallback_message?: string | null;
  business_hours_only?: boolean | null;
  business_hours_start?: string | null;
  business_hours_end?: string | null;
  use_catalog_context?: boolean | null;
}

async function executarIaRealOuTestePlano(parametros: {
  configIa: ConfigIaBanco | null;
  mensagemUsuario: string;
  nomePerfil: string;
  nomeLoja: string;
  historicoResumo?: string;
  pecasErp: PecaEncontradaErp[];
  instrucoesFluxo?: string | null;
  permitirTesteIntegrado: boolean;
  palavrasTransferencia: string[];
}): Promise<{
  resposta: string;
  transferirHumano: boolean;
  origemMotor: OrigemMotorResposta;
  provedorDetalhe: string;
  botoesSugeridos: string[];
  diagnosticoIa?: DiagnosticoValidacaoIa;
}> {
  const {
    configIa,
    mensagemUsuario,
    nomePerfil,
    nomeLoja,
    historicoResumo,
    pecasErp,
    instrucoesFluxo,
    permitirTesteIntegrado,
    palavrasTransferencia,
  } = parametros;

  // 1. Se existe API Key real cadastrada em /admin/chatbot-ia, tenta o provedor real primeiro
  if (configIa?.encrypted_api_key) {
    const blocosContexto = [
      `Nome do contato no WhatsApp: ${nomePerfil}`,
      `Loja / Central: ${nomeLoja}`,
      instrucoesFluxo ? `Instruções específicas deste fluxo:\n${instrucoesFluxo}` : "",
      historicoResumo ? `Últimas mensagens:\n${historicoResumo}` : "",
      configIa.use_catalog_context !== false
        ? montarContextoPecasErpParaPrompt(pecasErp)
        : "",
    ].filter(Boolean);

    const resIa = await executarChamadaChatbotIa({
      provedor: (configIa.provider as ProvedorIaChatbot) ?? "GEMINI",
      modelo: configIa.model_name ?? "gemini-2.5-flash",
      urlBase: configIa.base_url ?? null,
      chaveApiCriptografada: configIa.encrypted_api_key,
      promptSistema:
        configIa.system_prompt ??
        "Você é o assistente técnico automotivo do PedePeça.",
      temperatura: Number(configIa.temperature ?? 0.3),
      maxTokens: Number(configIa.max_tokens ?? 320),
      palavrasTransferencia,
      mensagemFallback:
        configIa.fallback_message ??
        "Recebi sua mensagem! Um atendente da equipe PedePeça vai continuar seu atendimento agora mesmo.",
      mensagemUsuario,
      contextoExtra: blocosContexto.join("\n\n"),
    });

    if (resIa.sucesso) {
      return {
        resposta: resIa.resposta,
        transferirHumano: resIa.transferirHumano,
        origemMotor: resIa.transferirHumano
          ? "TRANSFERENCIA_HUMANO"
          : "CHATBOT_IA",
        provedorDetalhe: `${resIa.provedorUsado} (${resIa.modeloUsado})`,
        botoesSugeridos: [],
      };
    }
  }

  // 2. Se não há API Key configurada (ou falhou) e o Modo Validação Integrada do Plano está ativo
  if (permitirTesteIntegrado) {
    const validacaoLocal = executarValidacaoIaTestePlano({
      mensagemUsuario,
      nomeLoja,
      palavrasTransferencia,
      pecasErp,
      instrucoesExtras: instrucoesFluxo,
    });

    return {
      resposta: validacaoLocal.resposta,
      transferirHumano: validacaoLocal.transferirHumano,
      origemMotor: validacaoLocal.transferirHumano
        ? "TRANSFERENCIA_HUMANO"
        : "IA_TESTE_PLANO",
      provedorDetalhe: "Validador IA Integrado ao Plano (Modo Teste)",
      botoesSugeridos: validacaoLocal.botoesSugeridos,
      diagnosticoIa: validacaoLocal.diagnostico,
    };
  }

  return {
    resposta:
      configIa?.fallback_message ??
      "Recebi sua mensagem! Um atendente da equipe PedePeça vai responder agora mesmo.",
    transferirHumano: false,
    origemMotor: "CHATBOT_IA",
    provedorDetalhe: "Fallback (sem chave de API configurada)",
    botoesSugeridos: [],
  };
}

/**
 * Executa a simulação completa de validação de mensagem (usada na gaveta
 * "Testar com IA" dentro de /admin/fluxos) com o MESMO motor do webhook real,
 * sem enviar mensagens externas no WhatsApp.
 */
export async function simularRespostaFluxoComIa(parametros: {
  mensagemUsuario: string;
  definicaoFluxo: DefinicaoFluxoBot;
  etapaAtualId: string | null;
  modoIa: ModoIaFluxo;
  instrucoesIa?: string | null;
  usarTesteIaIntegrado: boolean;
  consultarCatalogo: boolean;
  nomeLoja: string;
  chavePixLoja: string;
}): Promise<ResultadoSimulacaoFluxoComIa> {
  const {
    mensagemUsuario,
    definicaoFluxo,
    etapaAtualId,
    modoIa,
    instrucoesIa,
    usarTesteIaIntegrado,
    consultarCatalogo,
    nomeLoja,
    chavePixLoja,
  } = parametros;

  let configIa: ConfigIaBanco | null = null;
  try {
    const supabaseAdmin = criarClienteSupabaseAdministrador();
    const { data } = await supabaseAdmin
      .from("ai_chatbot_settings")
      .select(
        "is_enabled, operation_mode, provider, model_name, base_url, encrypted_api_key, system_prompt, temperature, max_tokens, handoff_keywords, fallback_message, use_catalog_context"
      )
      .eq("scope", "GLOBAL")
      .maybeSingle();
    configIa = data ?? null;
  } catch {
    configIa = null;
  }

  const pecasErp = consultarCatalogo
    ? await buscarPecasDisponiveisNoErp(mensagemUsuario)
    : [];

  const palavrasTransferencia = Array.isArray(configIa?.handoff_keywords)
    ? (configIa.handoff_keywords as string[])
    : ["atendente", "humano", "falar com pessoa", "reclamacao", "cancelar"];

  if (deveTransferirParaHumano(mensagemUsuario, palavrasTransferencia)) {
    return {
      resposta:
        "Entendido! Pausei o atendimento automático e já chamei um atendente da equipe PedePeça para falar com você agora mesmo.",
      botoes: [],
      origemMotor: "TRANSFERENCIA_HUMANO",
      proximaEtapaId: etapaAtualId,
      nomeEtapaAtual: "AGUARDANDO_HUMANO",
      fluxoEncerrado: true,
      transferirHumano: true,
      provedorDetalhe: "Gatilho de transbordo humano",
      pecasErpEncontradas: pecasErp.length,
    };
  }

  // Modo IA Completa: a IA conduz 100% da conversa
  if (modoIa === "IA_COMPLETA") {
    const res = await executarIaRealOuTestePlano({
      configIa,
      mensagemUsuario,
      nomePerfil: "Oficina Teste",
      nomeLoja,
      pecasErp,
      instrucoesFluxo: instrucoesIa,
      permitirTesteIntegrado: usarTesteIaIntegrado,
      palavrasTransferencia,
    });

    return {
      resposta: res.resposta,
      botoes: res.botoesSugeridos,
      origemMotor: res.origemMotor,
      proximaEtapaId: null,
      nomeEtapaAtual: res.transferirHumano
        ? "AGUARDANDO_HUMANO"
        : "IA_COMPLETA",
      fluxoEncerrado: res.transferirHumano,
      transferirHumano: res.transferirHumano,
      provedorDetalhe: res.provedorDetalhe,
      diagnosticoIa: res.diagnosticoIa,
      pecasErpEncontradas: pecasErp.length,
    };
  }

  // Modos FLUXO_VISUAL ou FLUXO_COM_IA
  const melhorPeca = pecasErp[0];
  const variaveisFluxo: Partial<Record<string, string>> = {
    loja: melhorPeca?.nomeLoja || nomeLoja,
    peca: melhorPeca?.nome || mensagemUsuario.slice(0, 60),
    veiculo: "seu veículo",
    condicao:
      melhorPeca?.condicao === "NOVA_ORIGINAL"
        ? "Nova Original"
        : melhorPeca?.condicao === "USADA_CDV"
          ? "Usada CDV"
          : "Paralela",
    preco: melhorPeca
      ? formatarCentavosParaReal(melhorPeca.precoCentavos)
      : "R$ 320,00 (exemplo)",
    prazo: melhorPeca
      ? formatarPrazoEntrega(melhorPeca.prazoMinutos)
      : "Hoje em 45 min",
    chave_pix: chavePixLoja,
    pedido_id: "1048",
    endereco_oficina: "Rua das Oficinas, 240",
  };

  if (!etapaAtualId || ehComandoReiniciarFluxo(mensagemUsuario)) {
    const inicial = obterMensagemInicialFluxoBot(definicaoFluxo, variaveisFluxo);
    return {
      resposta: inicial.texto,
      botoes: inicial.botoes,
      origemMotor: "FLUXO_VISUAL",
      proximaEtapaId: inicial.etapa.id,
      nomeEtapaAtual: inicial.etapa.titulo,
      fluxoEncerrado:
        inicial.botoes.length === 0 && !inicial.etapa.aguardarEntradaLivre,
      transferirHumano: inicial.etapa.tipo === "ATENDENTE_HUMANO",
      provedorDetalhe: "Fluxo Visual Desenhado",
      pecasErpEncontradas: pecasErp.length,
    };
  }

  const passo = avancarEtapaFluxoBot(
    definicaoFluxo,
    etapaAtualId,
    mensagemUsuario,
    variaveisFluxo
  );

  const naoEntendeuOpcao =
    passo.proximaEtapa?.id === etapaAtualId &&
    passo.mensagemBotRenderizada.startsWith("Não entendi essa opção");

  if (naoEntendeuOpcao && modoIa === "FLUXO_COM_IA") {
    const res = await executarIaRealOuTestePlano({
      configIa,
      mensagemUsuario,
      nomePerfil: "Oficina Teste",
      nomeLoja,
      pecasErp,
      instrucoesFluxo: instrucoesIa,
      permitirTesteIntegrado: usarTesteIaIntegrado,
      palavrasTransferencia,
    });

    return {
      resposta: res.resposta,
      botoes:
        passo.botoesProximos.length > 0
          ? passo.botoesProximos
          : res.botoesSugeridos,
      origemMotor: res.origemMotor,
      proximaEtapaId: etapaAtualId,
      nomeEtapaAtual: res.transferirHumano
        ? "AGUARDANDO_HUMANO"
        : passo.proximaEtapa?.titulo ?? "Validação IA",
      fluxoEncerrado: res.transferirHumano,
      transferirHumano: res.transferirHumano,
      provedorDetalhe: res.provedorDetalhe,
      diagnosticoIa: res.diagnosticoIa,
      pecasErpEncontradas: pecasErp.length,
    };
  }

  return {
    resposta: passo.mensagemBotRenderizada,
    botoes: passo.botoesProximos,
    origemMotor: "FLUXO_VISUAL",
    proximaEtapaId:
      passo.fluxoEncerrado || !passo.proximaEtapa
        ? null
        : passo.proximaEtapa.id,
    nomeEtapaAtual:
      passo.fluxoEncerrado || !passo.proximaEtapa
        ? "FLUXO_CONCLUIDO"
        : passo.proximaEtapa.titulo,
    fluxoEncerrado: passo.fluxoEncerrado,
    transferirHumano: passo.proximaEtapa?.tipo === "ATENDENTE_HUMANO",
    provedorDetalhe: "Fluxo Visual Desenhado",
    pecasErpEncontradas: pecasErp.length,
  };
}

/**
 * Orquestrador principal de resposta automática no WhatsApp.
 * Dispara automaticamente sempre que uma mensagem chegar de um cliente e:
 * - o atendimento não estiver pausado por humano (`bot_paused = false`);
 * - houver um Fluxo ativo vinculado àquela linha (`BAILEYS_LOCAL`, `META:TESTE_META`,
 *   `META:PRODUCAO` ou `TODAS`) e/ou o Chatbot IA global ativo.
 */
export async function processarRespostaAutomaticaWhatsapp(parametros: {
  telefone: string;
  textoRecebido: string;
  nomePerfil: string;
  origemCanal: "META_OFICIAL" | "BAILEYS_LOCAL";
  ambienteMeta?: "PRODUCAO" | "TESTE_META";
  credenciaisMeta?: {
    idNumeroTelefone: string;
    tokenAcesso: string;
    versaoGraphApi: string;
  } | null;
}): Promise<ResultadoRespostaAutomatica> {
  const {
    telefone,
    textoRecebido,
    nomePerfil,
    origemCanal,
    ambienteMeta,
    credenciaisMeta,
  } = parametros;

  let supabaseAdmin;
  try {
    supabaseAdmin = criarClienteSupabaseAdministrador();
  } catch {
    return { respondeu: false, motivo: "SUPABASE_INDISPONIVEL" };
  }

  // 1. Verifica sessão, protocolo atual e pausa humana (com fallback se 0013 pendente)
  let sessao: {
    phone: string;
    current_step: string;
    context: unknown;
    bot_paused: boolean;
    protocol_number?: string | null;
    purchase_started_at?: string | null;
  } | null = null;

  const { data: sessaoComProtocolo, error: erroColunasProtocolo } =
    await supabaseAdmin
      .from("whatsapp_sessions")
      .select(
        "phone, current_step, context, bot_paused, protocol_number, purchase_started_at"
      )
      .eq("phone", telefone)
      .maybeSingle();

  if (erroColunasProtocolo) {
    const { data: sessaoLegado } = await supabaseAdmin
      .from("whatsapp_sessions")
      .select("phone, current_step, context, bot_paused")
      .eq("phone", telefone)
      .maybeSingle();
    sessao = sessaoLegado ?? null;
  } else {
    sessao = sessaoComProtocolo ?? null;
  }

  if (sessao?.bot_paused === true) {
    return { respondeu: false, motivo: "BOT_PAUSADO_HUMANO" };
  }

  const colunas0013Disponiveis = !erroColunasProtocolo;
  let protocoloAtual: string | null = sessao?.protocol_number ?? null;
  let compraIniciadaEm: string | null = sessao?.purchase_started_at ?? null;
  let protocoloGeradoNestaMensagem = false;

  const garantirProtocoloCompra = () => {
    if (!protocoloAtual) {
      protocoloAtual = gerarNumeroProtocoloCompra();
      compraIniciadaEm = new Date().toISOString();
      protocoloGeradoNestaMensagem = true;
    }
    return protocoloAtual;
  };

  const contextoAtual =
    sessao?.context && typeof sessao.context === "object"
      ? ({ ...(sessao.context as Record<string, unknown>) } as Record<
          string,
          unknown
        >)
      : {};

  const chaveLinhaRecebida: Exclude<ChaveLinhaWhatsapp, "TODAS"> =
    origemCanal === "BAILEYS_LOCAL"
      ? "BAILEYS_LOCAL"
      : ambienteMeta === "PRODUCAO"
        ? "META:PRODUCAO"
        : "META:TESTE_META";

  // 2. Carrega configurações globais da IA, fluxo vinculado à linha e estoque ERP
  const [{ data: configIa }, fluxoVinculado, pecasErp] = await Promise.all([
    supabaseAdmin
      .from("ai_chatbot_settings")
      .select(
        "is_enabled, operation_mode, provider, model_name, base_url, encrypted_api_key, system_prompt, temperature, max_tokens, handoff_keywords, fallback_message, business_hours_only, business_hours_start, business_hours_end, use_catalog_context"
      )
      .eq("scope", "GLOBAL")
      .maybeSingle(),
    carregarFluxoAtivoParaLinha(chaveLinhaRecebida),
    buscarPecasDisponiveisNoErp(textoRecebido),
  ]);

  const modoIaGlobal = (configIa?.operation_mode as ModoOperacaoIa) ?? "DESLIGADO";
  const iaGlobalHabilitadaAuto = Boolean(
    configIa?.is_enabled &&
      (modoIaGlobal === "AUTO_BOT_ATIVO" ||
        modoIaGlobal === "FALLBACK_FORA_FLUXO")
  );

  const dentroHorarioIa =
    !configIa?.business_hours_only ||
    estaDentroHorarioComercial(
      obterHoraAtualSaoPauloHHMM(),
      configIa.business_hours_start ?? "08:00",
      configIa.business_hours_end ?? "18:00"
    );

  const iaGlobalPodeResponder = iaGlobalHabilitadaAuto && dentroHorarioIa;

  // Só responde automaticamente se existir Fluxo ativo para esta linha OU IA global ativa
  if (!fluxoVinculado && !iaGlobalPodeResponder) {
    return { respondeu: false, motivo: "SEM_FLUXO_OU_IA_ATIVO_PARA_LINHA" };
  }

  const palavrasTransferencia = Array.isArray(configIa?.handoff_keywords)
    ? (configIa.handoff_keywords as string[])
    : ["atendente", "humano", "falar com pessoa", "reclamacao", "cancelar"];

  const carregarHistoricoCurto = async () => {
    const { data: ultimasMsgs, error: erroFiltroArquivo } = await supabaseAdmin
      .from("whatsapp_messages")
      .select("sender_type, body")
      .eq("phone", telefone)
      .is("archive_id", null)
      .order("created_at", { ascending: false })
      .limit(6);

    const lista = erroFiltroArquivo
      ? (
          await supabaseAdmin
            .from("whatsapp_messages")
            .select("sender_type, body")
            .eq("phone", telefone)
            .order("created_at", { ascending: false })
            .limit(6)
        ).data ?? []
      : ultimasMsgs ?? [];

    return [...lista]
      .reverse()
      .map((m) => `${m.sender_type === "USUARIO" ? "Cliente" : "Bot"}: ${m.body}`)
      .join("\n");
  };

  let textoResposta = "";
  let botoesResposta: string[] = [];
  let origemMotor: OrigemMotorResposta = "FLUXO_VISUAL";
  let rotuloBot = "Bot PedePeça";
  let pausarBotDepois = false;
  let novaEtapaFluxoId: string | null =
    typeof contextoAtual.etapaFluxoAtualId === "string"
      ? contextoAtual.etapaFluxoAtualId
      : null;

  // Se o cliente mudou de fluxo vinculado, reinicia etapa do fluxo visual
  if (
    fluxoVinculado &&
    typeof contextoAtual.fluxoIdAtual === "string" &&
    contextoAtual.fluxoIdAtual !== fluxoVinculado.id
  ) {
    novaEtapaFluxoId = null;
  }

  let nomeEtapaSessao = sessao?.current_step ?? "ATENDIMENTO_BOT";

  // 3. Gatilho imediato de transferência para humano
  if (deveTransferirParaHumano(textoRecebido, palavrasTransferencia)) {
    textoResposta =
      "Entendido! Pausei o atendimento automático e já chamei um atendente da equipe PedePeça para falar com você agora mesmo.";
    origemMotor = "TRANSFERENCIA_HUMANO";
    rotuloBot = "Bot PedePeça";
    pausarBotDepois = true;
    nomeEtapaSessao = "AGUARDANDO_HUMANO";
  } else if (fluxoVinculado) {
    // 4A. Fluxo vinculado à linha encontrado!
    if (fluxoVinculado.modoIa === "IA_COMPLETA") {
      const historico = await carregarHistoricoCurto();
      const resIa = await executarIaRealOuTestePlano({
        configIa: configIa ?? null,
        mensagemUsuario: textoRecebido,
        nomePerfil,
        nomeLoja: fluxoVinculado.nomeLoja,
        historicoResumo: historico,
        pecasErp: fluxoVinculado.consultarCatalogo ? pecasErp : [],
        instrucoesFluxo: fluxoVinculado.instrucoesIa,
        permitirTesteIntegrado: fluxoVinculado.usarTesteIaIntegrado,
        palavrasTransferencia,
      });

      textoResposta = resIa.resposta;
      botoesResposta = resIa.botoesSugeridos;
      origemMotor = resIa.origemMotor;
      rotuloBot =
        resIa.origemMotor === "IA_TESTE_PLANO"
          ? "IA Teste PedePeça"
          : "Chatbot IA PedePeça";
      pausarBotDepois = resIa.transferirHumano;
      nomeEtapaSessao = resIa.transferirHumano
        ? "AGUARDANDO_HUMANO"
        : `IA: ${fluxoVinculado.nomeFluxo}`;

      if (
        etapaOuMensagemIniciaCompra({
          textoUsuario: textoRecebido,
          intencaoIa: resIa.diagnosticoIa?.intencao,
        })
      ) {
        garantirProtocoloCompra();
      }
    } else {
      // FLUXO_VISUAL ou FLUXO_COM_IA
      if (etapaOuMensagemIniciaCompra({ textoUsuario: textoRecebido })) {
        garantirProtocoloCompra();
      }

      const melhorPeca = fluxoVinculado.consultarCatalogo ? pecasErp[0] : undefined;
      const variaveisFluxo: Partial<Record<string, string>> = {
        loja: melhorPeca?.nomeLoja || fluxoVinculado.nomeLoja,
        peca: melhorPeca?.nome || textoRecebido.slice(0, 60),
        veiculo: "seu veículo",
        condicao:
          melhorPeca?.condicao === "NOVA_ORIGINAL"
            ? "Nova Original"
            : melhorPeca?.condicao === "USADA_CDV"
              ? "Usada CDV"
              : "Paralela",
        preco: melhorPeca
          ? formatarCentavosParaReal(melhorPeca.precoCentavos)
          : "sob consulta",
        prazo: melhorPeca
          ? formatarPrazoEntrega(melhorPeca.prazoMinutos)
          : "Hoje (a confirmar)",
        chave_pix: fluxoVinculado.chavePixLoja,
        pedido_id: protocoloAtual || String(Math.floor(1000 + (Date.now() % 9000))),
        protocolo: protocoloAtual || "Em emissão",
        endereco_oficina: "endereço cadastrado",
      };

      const etapaAtualFluxo = novaEtapaFluxoId;

      if (!etapaAtualFluxo || ehComandoReiniciarFluxo(textoRecebido)) {
        const inicial = obterMensagemInicialFluxoBot(
          fluxoVinculado.definicao,
          variaveisFluxo
        );
        if (etapaOuMensagemIniciaCompra({ tipoEtapa: inicial.etapa.tipo })) {
          garantirProtocoloCompra();
        }
        textoResposta = inicial.texto;
        botoesResposta = inicial.botoes;
        novaEtapaFluxoId = inicial.etapa.id;
        nomeEtapaSessao = inicial.etapa.titulo;
        pausarBotDepois = inicial.etapa.tipo === "ATENDENTE_HUMANO";
        origemMotor = "FLUXO_VISUAL";
      } else {
        const passo = avancarEtapaFluxoBot(
          fluxoVinculado.definicao,
          etapaAtualFluxo,
          textoRecebido,
          variaveisFluxo
        );

        if (etapaOuMensagemIniciaCompra({ tipoEtapa: passo.proximaEtapa?.tipo })) {
          garantirProtocoloCompra();
        }

        const naoEntendeuOpcao =
          passo.proximaEtapa?.id === etapaAtualFluxo &&
          passo.mensagemBotRenderizada.startsWith("Não entendi essa opção");

        const deveAcionarIaFallback =
          naoEntendeuOpcao &&
          (fluxoVinculado.modoIa === "FLUXO_COM_IA" ||
            (iaGlobalPodeResponder && modoIaGlobal === "FALLBACK_FORA_FLUXO"));

        if (deveAcionarIaFallback) {
          const historico = await carregarHistoricoCurto();
          const resIa = await executarIaRealOuTestePlano({
            configIa: configIa ?? null,
            mensagemUsuario: textoRecebido,
            nomePerfil,
            nomeLoja: fluxoVinculado.nomeLoja,
            historicoResumo: historico,
            pecasErp: fluxoVinculado.consultarCatalogo ? pecasErp : [],
            instrucoesFluxo: fluxoVinculado.instrucoesIa,
            permitirTesteIntegrado: fluxoVinculado.usarTesteIaIntegrado,
            palavrasTransferencia,
          });
          if (
            etapaOuMensagemIniciaCompra({
              textoUsuario: textoRecebido,
              intencaoIa: resIa.diagnosticoIa?.intencao,
            })
          ) {
            garantirProtocoloCompra();
          }
          textoResposta = resIa.resposta;
          botoesResposta =
            passo.botoesProximos.length > 0
              ? passo.botoesProximos
              : resIa.botoesSugeridos;
          origemMotor = resIa.origemMotor;
          rotuloBot =
            resIa.origemMotor === "IA_TESTE_PLANO"
              ? "IA Teste PedePeça"
              : "Chatbot IA PedePeça";
          pausarBotDepois = resIa.transferirHumano;
        } else {
          // Se o protocolo foi emitido ao entrar nesta etapa de compra, re-renderiza com o protocolo real
          const passoFinal = protocoloGeradoNestaMensagem
            ? avancarEtapaFluxoBot(
                fluxoVinculado.definicao,
                etapaAtualFluxo,
                textoRecebido,
                {
                  ...variaveisFluxo,
                  pedido_id: protocoloAtual!,
                  protocolo: protocoloAtual!,
                }
              )
            : passo;

          textoResposta = passoFinal.mensagemBotRenderizada;
          botoesResposta = passoFinal.botoesProximos;
          origemMotor = "FLUXO_VISUAL";

          if (passoFinal.fluxoEncerrado || !passoFinal.proximaEtapa) {
            novaEtapaFluxoId = null;
            nomeEtapaSessao = "FLUXO_CONCLUIDO";
          } else {
            novaEtapaFluxoId = passoFinal.proximaEtapa.id;
            nomeEtapaSessao = passoFinal.proximaEtapa.titulo;
            pausarBotDepois = passoFinal.proximaEtapa.tipo === "ATENDENTE_HUMANO";
          }
        }
      }
    }
  } else if (iaGlobalPodeResponder) {
    // 4B. Sem fluxo card vinculado à linha, mas Chatbot IA global está ligado
    const historico = await carregarHistoricoCurto();
    const resIa = await executarIaRealOuTestePlano({
      configIa: configIa ?? null,
      mensagemUsuario: textoRecebido,
      nomePerfil,
      nomeLoja: "PedePeça Central",
      historicoResumo: historico,
      pecasErp,
      permitirTesteIntegrado: true,
      palavrasTransferencia,
    });

    if (
      etapaOuMensagemIniciaCompra({
        textoUsuario: textoRecebido,
        intencaoIa: resIa.diagnosticoIa?.intencao,
      })
    ) {
      garantirProtocoloCompra();
    }

    textoResposta = resIa.resposta;
    botoesResposta = resIa.botoesSugeridos;
    origemMotor = resIa.origemMotor;
    rotuloBot =
      resIa.origemMotor === "IA_TESTE_PLANO"
        ? "IA Teste PedePeça"
        : "Chatbot IA PedePeça";
    pausarBotDepois = resIa.transferirHumano;
    nomeEtapaSessao = resIa.transferirHumano
      ? "AGUARDANDO_HUMANO"
      : "CHATBOT_IA_ATIVO";
  }

  if (!textoResposta.trim()) {
    return { respondeu: false, motivo: "RESPOSTA_VAZIA" };
  }

  // Ao emitir o protocolo no momento da compra, garante que o cliente receba o código na resposta
  if (
    protocoloGeradoNestaMensagem &&
    protocoloAtual &&
    !textoResposta.includes(protocoloAtual)
  ) {
    textoResposta = `${textoResposta}\n\n📋 *Protocolo da compra:* ${protocoloAtual}`;
  }

  // 5. Dispara a resposta real pelo canal de origem
  let statusEntrega: "ENVIADA_META" | "ENTREGUE" | "FALHA" = "FALHA";
  let wamidResposta: string | null = null;

  if (origemCanal === "META_OFICIAL" && credenciaisMeta) {
    const envioMeta = await dispararRespostaViaMetaOficial({
      idNumeroTelefone: credenciaisMeta.idNumeroTelefone,
      tokenAcesso: credenciaisMeta.tokenAcesso,
      versaoGraphApi: credenciaisMeta.versaoGraphApi,
      telefoneDestino: telefone,
      texto: textoResposta,
      botoes: botoesResposta,
    });
    statusEntrega = envioMeta.sucesso ? "ENVIADA_META" : "FALHA";
    wamidResposta = envioMeta.wamid ?? null;
  } else if (origemCanal === "BAILEYS_LOCAL" && baileysTesteLocalPermitido()) {
    const textoBaileys = formatarMensagemComOpcoesNumeradas(
      textoResposta,
      botoesResposta
    );
    const envioBaileys = await enviarMensagemViaBaileysLocal({
      telefone,
      tipo: "TEXTO",
      texto: textoBaileys,
    });
    statusEntrega = envioBaileys.sucesso ? "ENTREGUE" : "FALHA";
    wamidResposta = envioBaileys.wamid ?? null;
  }

  // 6. Registra resposta automática no histórico da Central e atualiza sessão
  await supabaseAdmin.from("whatsapp_messages").insert({
    phone: telefone,
    sender_type: "BOT",
    sender_label: rotuloBot,
    body: textoResposta,
    interactive_buttons: botoesResposta.length > 0 ? botoesResposta : null,
    delivery_status: statusEntrega,
    wamid: wamidResposta,
  });

  await supabaseAdmin
    .from("whatsapp_sessions")
    .update({
      current_step: nomeEtapaSessao,
      bot_paused: pausarBotDepois,
      last_message_preview: textoResposta.slice(0, 140),
      ...(colunas0013Disponiveis
        ? {
            status: "ABERTA",
            protocol_number: protocoloAtual,
            purchase_started_at: compraIniciadaEm,
          }
        : {}),
      context: {
        ...contextoAtual,
        nomePerfilWhatsapp: nomePerfil,
        fluxoIdAtual: fluxoVinculado?.id ?? null,
        etapaFluxoAtualId: novaEtapaFluxoId,
        ultimoMotorResposta: origemMotor,
      },
    })
    .eq("phone", telefone);

  return {
    respondeu: true,
    origemMotor,
    fluxoUsado: fluxoVinculado?.nomeFluxo,
  };
}
