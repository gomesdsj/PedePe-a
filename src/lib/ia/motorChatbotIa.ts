import { z } from "zod";
import { descriptografarSegredoApi } from "@/lib/seguranca/criptografiaSegredos";
import {
  validarSintaxeUrlExternaSegura,
  validarUrlExternaContraSsrf,
} from "@/lib/seguranca/protecaoSsrf";
import type { ProvedorIaChatbot } from "@/lib/ia/tiposChatbotIa";

export {
  MODELOS_SUGERIDOS_POR_PROVEDOR,
  PROMPT_SISTEMA_IA_PADRAO,
  type ConfiguracaoChatbotIaView,
  type ModoOperacaoIa,
  type ProvedorIaChatbot,
} from "@/lib/ia/tiposChatbotIa";

export const esquemaConfiguracaoChatbotIa = z
  .object({
    habilitado: z.boolean().default(false),
    modoOperacao: z.enum([
      "DESLIGADO",
      "APENAS_SUGESTAO",
      "AUTO_BOT_ATIVO",
      "FALLBACK_FORA_FLUXO",
    ]),
    provedor: z.enum(["GEMINI", "OPENAI", "ANTHROPIC", "OPENAI_COMPATIVEL"]),
    modelo: z
      .string()
      .trim()
      .min(2, "Informe o nome do modelo de IA (ex.: gemini-2.5-flash ou gpt-4o-mini).")
      .max(80, "Nome do modelo muito longo."),
    urlBase: z.string().trim().max(250).optional().default(""),
    chaveApi: z.string().trim().max(500).optional().default(""),
    promptSistema: z
      .string()
      .trim()
      .min(20, "Escreva um prompt de sistema claro (mínimo 20 caracteres).")
      .max(4000, "Prompt de sistema muito longo (máximo 4000 caracteres)."),
    temperatura: z.preprocess(
      (valor) => (typeof valor === "string" && valor.trim() === "" ? undefined : valor),
      z.coerce
        .number({ message: "Informe uma temperatura numérica entre 0 e 1.5." })
        .min(0, "Temperatura mínima é 0.")
        .max(1.5, "Temperatura máxima é 1.5.")
    ),
    maxTokens: z.preprocess(
      (valor) => (typeof valor === "string" && valor.trim() === "" ? undefined : valor),
      z.coerce
        .number({ message: "Informe um limite inteiro de tokens (60 a 2048)." })
        .int()
        .min(60, "Mínimo de 60 tokens.")
        .max(2048, "Máximo de 2048 tokens.")
    ),
    palavrasTransferenciaTexto: z.string().trim().max(500).optional().default(""),
    mensagemFallback: z
      .string()
      .trim()
      .min(10, "Informe a mensagem de fallback caso a IA esteja indisponível.")
      .max(500, "Mensagem de fallback muito longa."),
    somenteHorarioComercial: z.boolean().default(false),
    horarioInicio: z
      .string()
      .regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/, "Horário inicial inválido (use 00:00 a 23:59).")
      .default("08:00"),
    horarioFim: z
      .string()
      .regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/, "Horário final inválido (use 00:00 a 23:59).")
      .default("18:00"),
    usarContextoCatalogo: z.boolean().default(true),
  })
  .superRefine((dados, ctx) => {
    if (dados.provedor === "OPENAI_COMPATIVEL") {
      if (!dados.urlBase) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["urlBase"],
          message:
            "Informe a URL Base HTTPS da API compatível com OpenAI (ex.: https://api.groq.com/openai/v1).",
        });
        return;
      }
      const validacaoUrl = validarSintaxeUrlExternaSegura(dados.urlBase);
      if (!validacaoUrl.valida) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["urlBase"],
          message: validacaoUrl.motivo ?? "URL Base não permitida por segurança.",
        });
      }
    }
  });

export function extrairPalavrasTransferencia(texto: string): string[] {
  const itens = texto
    .split(/[\n,;]+/)
    .map((p) => p.trim().toLowerCase())
    .filter((p) => p.length >= 2 && p.length <= 40);

  return Array.from(new Set(itens)).slice(0, 20);
}

/**
 * Detecta se a mensagem do cliente pede transferência imediata para atendente humano.
 */
export function deveTransferirParaHumano(
  mensagemCliente: string,
  palavrasGatilho: string[]
): boolean {
  const normalizada = mensagemCliente
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

  return palavrasGatilho.some((palavra) => {
    const gatilho = palavra
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
    return gatilho.length >= 2 && normalizada.includes(gatilho);
  });
}

export function estaDentroHorarioComercial(
  horaAtualHHMM: string,
  inicioHHMM: string,
  fimHHMM: string
): boolean {
  const paraMinutos = (hhmm: string) => {
    const [h, m] = hhmm.split(":").map(Number);
    return (h || 0) * 60 + (m || 0);
  };
  const atual = paraMinutos(horaAtualHHMM);
  const inicio = paraMinutos(inicioHHMM);
  const fim = paraMinutos(fimHHMM);
  if (inicio <= fim) {
    return atual >= inicio && atual <= fim;
  }
  return atual >= inicio || atual <= fim;
}

export interface ResultadoTesteRespostaIa {
  sucesso: boolean;
  transferirHumano: boolean;
  resposta: string;
  provedorUsado: ProvedorIaChatbot;
  modeloUsado: string;
  erro?: string;
}

/**
 * Executa uma chamada real ao provedor de IA configurado (Gemini, OpenAI, Anthropic
 * ou API Compatível OpenAI) usando a chave criptografada salva no servidor.
 */
export async function executarChamadaChatbotIa(parametros: {
  provedor: ProvedorIaChatbot;
  modelo: string;
  urlBase?: string | null;
  chaveApiCriptografada: string | null;
  promptSistema: string;
  temperatura: number;
  maxTokens: number;
  palavrasTransferencia: string[];
  mensagemFallback: string;
  mensagemUsuario: string;
  contextoExtra?: string;
}): Promise<ResultadoTesteRespostaIa> {
  if (
    deveTransferirParaHumano(
      parametros.mensagemUsuario,
      parametros.palavrasTransferencia
    )
  ) {
    return {
      sucesso: true,
      transferirHumano: true,
      resposta:
        "Entendi! Vou pausar o robô e chamar um atendente humano da equipe PedePeça para falar com você agora mesmo.",
      provedorUsado: parametros.provedor,
      modeloUsado: parametros.modelo,
    };
  }

  if (!parametros.chaveApiCriptografada) {
    return {
      sucesso: false,
      transferirHumano: false,
      resposta: parametros.mensagemFallback,
      provedorUsado: parametros.provedor,
      modeloUsado: parametros.modelo,
      erro: "Nenhuma chave de API (API Key) cadastrada para o provedor selecionado.",
    };
  }

  let chavePlana: string;
  try {
    chavePlana = descriptografarSegredoApi(parametros.chaveApiCriptografada);
  } catch {
    return {
      sucesso: false,
      transferirHumano: false,
      resposta: parametros.mensagemFallback,
      provedorUsado: parametros.provedor,
      modeloUsado: parametros.modelo,
      erro: "Não foi possível descriptografar a chave de API salva. Salve a chave novamente.",
    };
  }

  const sistemaCompleto = parametros.contextoExtra
    ? `${parametros.promptSistema}\n\nContexto do atendimento:\n${parametros.contextoExtra}`
    : parametros.promptSistema;

  const sanitizarErroProvedor = (bruto: string | undefined, fallback: string) => {
    if (!bruto) return fallback;
    // Remove eventuais tokens/URLs refletidos pelo provedor externo
    const limpo = bruto
      .replace(/https?:\/\/\S+/gi, "[url]")
      .replace(/key=[^\s&]+/gi, "key=***")
      .replace(/Bearer\s+\S+/gi, "Bearer ***")
      .slice(0, 180);
    return limpo || fallback;
  };

  const controlador = new AbortController();
  const temporizador = setTimeout(() => controlador.abort(), 15_000);

  try {
    if (parametros.provedor === "GEMINI") {
      const respostaHttp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(parametros.modelo)}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": chavePlana,
          },
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: sistemaCompleto }],
            },
            contents: [
              {
                role: "user",
                parts: [{ text: parametros.mensagemUsuario }],
              },
            ],
            generationConfig: {
              temperature: parametros.temperatura,
              maxOutputTokens: parametros.maxTokens,
            },
          }),
          redirect: "error",
          signal: controlador.signal,
          cache: "no-store",
        }
      );

      const dados = (await respostaHttp.json().catch(() => ({}))) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
        error?: { message?: string };
      };

      if (!respostaHttp.ok) {
        return {
          sucesso: false,
          transferirHumano: false,
          resposta: parametros.mensagemFallback,
          provedorUsado: parametros.provedor,
          modeloUsado: parametros.modelo,
          erro: sanitizarErroProvedor(
            dados.error?.message,
            `Gemini retornou HTTP ${respostaHttp.status}.`
          ),
        };
      }

      const texto =
        dados.candidates?.[0]?.content?.parts
          ?.map((p) => p.text ?? "")
          .join("")
          .trim() || parametros.mensagemFallback;

      return {
        sucesso: true,
        transferirHumano: false,
        resposta: texto,
        provedorUsado: parametros.provedor,
        modeloUsado: parametros.modelo,
      };
    }

    if (parametros.provedor === "ANTHROPIC") {
      const respostaHttp = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": chavePlana,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: parametros.modelo,
          max_tokens: parametros.maxTokens,
          temperature: Math.min(1, parametros.temperatura),
          system: sistemaCompleto,
          messages: [{ role: "user", content: parametros.mensagemUsuario }],
        }),
        redirect: "error",
        signal: controlador.signal,
        cache: "no-store",
      });

      const dados = (await respostaHttp.json().catch(() => ({}))) as {
        content?: Array<{ type?: string; text?: string }>;
        error?: { message?: string };
      };

      if (!respostaHttp.ok) {
        return {
          sucesso: false,
          transferirHumano: false,
          resposta: parametros.mensagemFallback,
          provedorUsado: parametros.provedor,
          modeloUsado: parametros.modelo,
          erro: sanitizarErroProvedor(
            dados.error?.message,
            `Anthropic retornou HTTP ${respostaHttp.status}.`
          ),
        };
      }

      const texto =
        dados.content
          ?.filter((b) => b.type === "text")
          .map((b) => b.text ?? "")
          .join("\n")
          .trim() || parametros.mensagemFallback;

      return {
        sucesso: true,
        transferirHumano: false,
        resposta: texto,
        provedorUsado: parametros.provedor,
        modeloUsado: parametros.modelo,
      };
    }

    // OPENAI ou OPENAI_COMPATIVEL
    let urlEndpoint = "https://api.openai.com/v1/chat/completions";
    if (parametros.provedor === "OPENAI_COMPATIVEL") {
      const baseLimpa = (parametros.urlBase ?? "").replace(/\/+$/, "");
      const checkUrl = await validarUrlExternaContraSsrf(baseLimpa);
      if (!checkUrl.valida) {
        return {
          sucesso: false,
          transferirHumano: false,
          resposta: parametros.mensagemFallback,
          provedorUsado: parametros.provedor,
          modeloUsado: parametros.modelo,
          erro: checkUrl.motivo ?? "URL base bloqueada por proteção anti-SSRF.",
        };
      }
      urlEndpoint = baseLimpa.endsWith("/chat/completions")
        ? baseLimpa
        : `${baseLimpa}/chat/completions`;
    }

    const respostaHttp = await fetch(urlEndpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${chavePlana}`,
      },
      body: JSON.stringify({
        model: parametros.modelo,
        temperature: parametros.temperatura,
        max_tokens: parametros.maxTokens,
        messages: [
          { role: "system", content: sistemaCompleto },
          { role: "user", content: parametros.mensagemUsuario },
        ],
      }),
      redirect: "error",
      signal: controlador.signal,
      cache: "no-store",
    });

    const dados = (await respostaHttp.json().catch(() => ({}))) as {
      choices?: Array<{ message?: { content?: string } }>;
      error?: { message?: string };
    };

    if (!respostaHttp.ok) {
      return {
        sucesso: false,
        transferirHumano: false,
        resposta: parametros.mensagemFallback,
        provedorUsado: parametros.provedor,
        modeloUsado: parametros.modelo,
        erro: sanitizarErroProvedor(
          dados.error?.message,
          `API OpenAI retornou HTTP ${respostaHttp.status}.`
        ),
      };
    }

    const texto =
      dados.choices?.[0]?.message?.content?.trim() ||
      parametros.mensagemFallback;

    return {
      sucesso: true,
      transferirHumano: false,
      resposta: texto,
      provedorUsado: parametros.provedor,
      modeloUsado: parametros.modelo,
    };
  } catch {
    return {
      sucesso: false,
      transferirHumano: false,
      resposta: parametros.mensagemFallback,
      provedorUsado: parametros.provedor,
      modeloUsado: parametros.modelo,
      erro: "Não foi possível conectar ao provedor de IA (timeout 15s, rede ou redirecionamento bloqueado).",
    };
  } finally {
    clearTimeout(temporizador);
  }
}
