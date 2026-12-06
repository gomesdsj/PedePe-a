import { z } from "zod";
import { normalizarTelefoneBrasil } from "@/lib/utilitarios/telefone";
import type { MensagemHistoricoConversa } from "@/lib/whatsapp/tiposAtendimento";

export type MotivoEncerramentoConversa =
  | "COMPRA_CONCLUIDA"
  | "COTACAO_ENVIADA"
  | "SEM_ESTOQUE"
  | "DUVIDA_RESOLVIDA"
  | "DESISTENCIA";

export interface ConversaArquivadaItem {
  id: string;
  telefone: string;
  telefoneExibicao: string;
  nomeCliente: string;
  papelCliente: "OFICINA" | "LOJISTA";
  cidadeCliente: string;
  numeroProtocolo: string | null;
  nomeFila: string | null;
  encerradoPorEmail: string;
  motivo: MotivoEncerramentoConversa;
  observacoes: string | null;
  compraIniciadaEm: string | null;
  iniciadaEm: string | null;
  encerradaEm: string;
  totalMensagens: number;
  previewUltimaMensagem: string;
  mensagens: MensagemHistoricoConversa[];
}

export const MOTIVOS_ENCERRAMENTO_ATENDIMENTO: Array<{
  valor: MotivoEncerramentoConversa;
  rotulo: string;
  descricao: string;
  corBadge: string;
  geraProtocoloAutomatico: boolean;
}> = [
  {
    valor: "COMPRA_CONCLUIDA",
    rotulo: "Compra concluída",
    descricao: "Pedido confirmado/fechado (gera nº de protocolo se ainda não existir).",
    corBadge:
      "border-green-200 bg-green-50 text-green-900 dark:border-green-500/35 dark:bg-green-500/15 dark:text-green-200",
    geraProtocoloAutomatico: true,
  },
  {
    valor: "COTACAO_ENVIADA",
    rotulo: "Cotação enviada",
    descricao: "Preços enviados para a oficina avaliar e retornar depois.",
    corBadge:
      "border-blue-200 bg-blue-50 text-blue-900 dark:border-blue-500/35 dark:bg-blue-500/15 dark:text-blue-200",
    geraProtocoloAutomatico: false,
  },
  {
    valor: "SEM_ESTOQUE",
    rotulo: "Peça indisponível",
    descricao: "Sem disponibilidade no estoque ERP e nas lojas parceiras.",
    corBadge:
      "border-amber-200 bg-amber-50 text-amber-950 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-200",
    geraProtocoloAutomatico: false,
  },
  {
    valor: "DUVIDA_RESOLVIDA",
    rotulo: "Dúvida / suporte resolvido",
    descricao: "Atendimento informativo finalizado sem abertura de pedido.",
    corBadge:
      "border-slate-200 bg-slate-100 text-slate-800 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200",
    geraProtocoloAutomatico: false,
  },
  {
    valor: "DESISTENCIA",
    rotulo: "Cancelado / desistência",
    descricao: "Cliente optou por não prosseguir com a cotação.",
    corBadge:
      "border-red-200 bg-red-50 text-red-900 dark:border-red-500/35 dark:bg-red-500/15 dark:text-red-200",
    geraProtocoloAutomatico: false,
  },
];

/**
 * Gera um número de protocolo legível e único no formato `PP-AAAAMMDD-NNNN`
 * (ex.: `PP-20261205-4821`), usando a data no fuso de São Paulo.
 */
export function gerarNumeroProtocoloCompra(dataReferencia = new Date()): string {
  let ano = String(dataReferencia.getFullYear());
  let mes = String(dataReferencia.getMonth() + 1).padStart(2, "0");
  let dia = String(dataReferencia.getDate()).padStart(2, "0");

  try {
    const partes = new Intl.DateTimeFormat("en-CA", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      timeZone: "America/Sao_Paulo",
    }).formatToParts(dataReferencia);
    ano = partes.find((p) => p.type === "year")?.value ?? ano;
    mes = partes.find((p) => p.type === "month")?.value ?? mes;
    dia = partes.find((p) => p.type === "day")?.value ?? dia;
  } catch {
    // Fallback para relógio local
  }

  let numeroAleatorio = 1000 + Math.floor(Math.random() * 9000);
  if (typeof globalThis.crypto?.getRandomValues === "function") {
    const arr = new Uint32Array(1);
    globalThis.crypto.getRandomValues(arr);
    numeroAleatorio = 1000 + (arr[0] % 9000);
  }

  return `PP-${ano}${mes}${dia}-${numeroAleatorio}`;
}

const ETAPAS_INICIO_COMPRA = new Set([
  "ESCOLHA_PAGAMENTO",
  "INSTRUCAO_PIX",
  "LIBERACAO_DESPACHO",
]);

const FRASES_INICIO_COMPRA = [
  "confirmar peca",
  "confirmar opcao",
  "fechar pedido",
  "pode fechar",
  "vou comprar",
  "quero comprar",
  "pix p/ loja",
  "pagar na entrega",
  "faturado",
  "enviei comprovante",
  "comprovante pix",
  "paguei",
  "ja paguei",
];

/**
 * Detecta se a conversa atingiu o momento de compra (confirmação de peça,
 * escolha de pagamento, Pix ou despacho) para emitir o protocolo automaticamente.
 */
export function etapaOuMensagemIniciaCompra(parametros: {
  tipoEtapa?: string | null;
  textoUsuario?: string | null;
  intencaoIa?: string | null;
}): boolean {
  if (parametros.tipoEtapa && ETAPAS_INICIO_COMPRA.has(parametros.tipoEtapa)) {
    return true;
  }
  if (parametros.intencaoIa === "CONFIRMACAO_PAGAMENTO") {
    return true;
  }
  if (parametros.textoUsuario) {
    const norm = parametros.textoUsuario
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
    if (FRASES_INICIO_COMPRA.some((frase) => norm.includes(frase))) {
      return true;
    }
  }
  return false;
}

export function montarMensagemEncerramentoWhatsapp(parametros: {
  protocolo?: string | null;
  motivo: MotivoEncerramentoConversa;
}): string {
  const { protocolo, motivo } = parametros;
  const linhaProtocolo = protocolo
    ? `\n📋 *Protocolo da compra:* ${protocolo}`
    : "";

  if (motivo === "COMPRA_CONCLUIDA") {
    return `✅ Atendimento e pedido finalizados pela equipe *PedePeça*!${linhaProtocolo}\n\nObrigado pela confiança! Sempre que precisar de outra peça, é só mandar uma nova mensagem aqui.`;
  }

  return `✅ Atendimento encerrado pela equipe *PedePeça*.${linhaProtocolo}\n\nSe precisar retomar a cotação ou buscar outra peça, basta enviar uma nova mensagem neste WhatsApp.`;
}

export const esquemaGerarProtocoloManual = z.object({
  telefone: z
    .string()
    .trim()
    .transform(normalizarTelefoneBrasil)
    .refine(
      (valor) => /^[0-9]{10,15}$/.test(valor),
      "Telefone da conversa inválido."
    ),
  enviarAoCliente: z.boolean().default(true),
});

export const esquemaEncerrarConversa = z.object({
  telefone: z
    .string()
    .trim()
    .transform(normalizarTelefoneBrasil)
    .refine(
      (valor) => /^[0-9]{10,15}$/.test(valor),
      "Telefone da conversa inválido."
    ),
  motivo: z
    .enum([
      "COMPRA_CONCLUIDA",
      "COTACAO_ENVIADA",
      "SEM_ESTOQUE",
      "DUVIDA_RESOLVIDA",
      "DESISTENCIA",
    ])
    .default("COMPRA_CONCLUIDA"),
  observacoes: z.string().trim().max(400).optional().default(""),
  enviarMensagemCliente: z.boolean().default(true),
  gerarProtocoloSeAusente: z.boolean().default(false),
});
