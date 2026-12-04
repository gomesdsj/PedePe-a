export type ProvedorIaChatbot =
  | "GEMINI"
  | "OPENAI"
  | "ANTHROPIC"
  | "OPENAI_COMPATIVEL";

export type ModoOperacaoIa =
  | "DESLIGADO"
  | "APENAS_SUGESTAO"
  | "AUTO_BOT_ATIVO"
  | "FALLBACK_FORA_FLUXO";

export interface ConfiguracaoChatbotIaView {
  salvoNoBanco: boolean;
  habilitado: boolean;
  modoOperacao: ModoOperacaoIa;
  provedor: ProvedorIaChatbot;
  modelo: string;
  urlBase: string;
  possuiChaveSalva: boolean;
  promptSistema: string;
  temperatura: number;
  maxTokens: number;
  palavrasTransferencia: string[];
  mensagemFallback: string;
  somenteHorarioComercial: boolean;
  horarioInicio: string;
  horarioFim: string;
  usarContextoCatalogo: boolean;
  ultimoTesteEm: string | null;
  ultimoTesteStatus: "NAO_TESTADO" | "OK" | "ERRO";
  ultimoTesteMensagem: string | null;
}

export const PROMPT_SISTEMA_IA_PADRAO =
  "Você é o assistente técnico de balcão do PedePeça (Central Automotiva via WhatsApp em Criciúma/SC, São Leopoldo/RS e Novo Hamburgo/RS). Responda em português do Brasil de forma objetiva, educada e prática para mecânicos e oficinas. Sempre confirme modelo do veículo, ano, motorização, lado (esquerdo/direito) ou código OEM antes de fechar a peça. Nunca invente preços ou estoque sem confirmação.";

export const MODELOS_SUGERIDOS_POR_PROVEDOR: Record<ProvedorIaChatbot, string[]> = {
  GEMINI: ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-2.5-pro"],
  OPENAI: ["gpt-4o-mini", "gpt-4.1-mini", "gpt-4o"],
  ANTHROPIC: ["claude-3-5-haiku-latest", "claude-3-7-sonnet-latest"],
  OPENAI_COMPATIVEL: [
    "llama-3.3-70b-versatile",
    "deepseek-chat",
    "qwen-2.5-72b",
  ],
};
