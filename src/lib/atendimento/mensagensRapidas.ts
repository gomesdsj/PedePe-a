import { z } from "zod";

export type CategoriaMensagemRapida =
  | "SAUDACAO"
  | "COTACAO"
  | "COBRANCA_PIX"
  | "ENTREGA"
  | "ATENDIMENTO";

export interface MensagemRapidaItem {
  id: string;
  atalho: string;
  titulo: string;
  categoria: CategoriaMensagemRapida;
  corpo: string;
  ativa: boolean;
  totalUsos: number;
  criadoPorEmail: string | null;
  ehPadraoLocal?: boolean;
}

export const CATEGORIAS_MENSAGEM_RAPIDA: Array<{
  valor: CategoriaMensagemRapida;
  rotulo: string;
  corBadge: string;
}> = [
  {
    valor: "SAUDACAO",
    rotulo: "Saudação",
    corBadge:
      "border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-500/35 dark:bg-blue-500/15 dark:text-blue-200",
  },
  {
    valor: "COTACAO",
    rotulo: "Cotação / Peça",
    corBadge:
      "border-orange-200 bg-orange-50 text-orange-800 dark:border-orange-500/35 dark:bg-orange-500/15 dark:text-orange-200",
  },
  {
    valor: "COBRANCA_PIX",
    rotulo: "Pagamento / Pix",
    corBadge:
      "border-green-200 bg-green-50 text-green-800 dark:border-green-500/35 dark:bg-green-500/15 dark:text-green-200",
  },
  {
    valor: "ENTREGA",
    rotulo: "Motoboy / Entrega",
    corBadge:
      "border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-500/35 dark:bg-sky-500/15 dark:text-sky-200",
  },
  {
    valor: "ATENDIMENTO",
    rotulo: "Atendimento Geral",
    corBadge:
      "border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200",
  },
];

export const MENSAGENS_RAPIDAS_PADRAO: MensagemRapidaItem[] = [
  {
    id: "padrao-boasvindas",
    atalho: "boasvindas",
    titulo: "Assumir atendimento humano",
    categoria: "SAUDACAO",
    corpo:
      "Olá {nome}! Aqui é da equipe PedePeça, assumi seu atendimento agora para agilizar sua peça.",
    ativa: true,
    totalUsos: 0,
    criadoPorEmail: null,
    ehPadraoLocal: true,
  },
  {
    id: "padrao-foto",
    atalho: "foto",
    titulo: "Pedir foto da peça ou chassi",
    categoria: "COTACAO",
    corpo:
      "Pode nos enviar uma foto da peça antiga ou o número do chassi/placa? Assim confirmamos a aplicação exata sem risco de erro.",
    ativa: true,
    totalUsos: 0,
    criadoPorEmail: null,
    ehPadraoLocal: true,
  },
  {
    id: "padrao-pix",
    atalho: "pix",
    titulo: "Confirmar comprovante Pix",
    categoria: "COBRANCA_PIX",
    corpo:
      "Comprovante Pix recebido e conferido! Já avisamos a autopeça parceira para separar o pedido e chamar o motoboy.",
    ativa: true,
    totalUsos: 0,
    criadoPorEmail: null,
    ehPadraoLocal: true,
  },
  {
    id: "padrao-motoboy",
    atalho: "motoboy",
    titulo: "Motoboy a caminho",
    categoria: "ENTREGA",
    corpo:
      "Sua peça já saiu com o motoboy! Assim que chegar na oficina, confira a peça na entrega. Qualquer dúvida estamos por aqui.",
    ativa: true,
    totalUsos: 0,
    criadoPorEmail: null,
    ehPadraoLocal: true,
  },
];

export function normalizarAtalhoMensagemRapida(valor: string): string {
  return valor
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/^\/+/, "")
    .replace(/[^a-z0-9_-]+/g, "")
    .slice(0, 32);
}

export const esquemaSalvarMensagemRapida = z.object({
  id: z.string().uuid().optional(),
  atalho: z
    .string()
    .transform((v) => normalizarAtalhoMensagemRapida(v))
    .refine(
      (v) => /^[a-z0-9_-]{2,32}$/.test(v),
      "O atalho deve ter de 2 a 32 letras/números (ex.: pix, foto, boasvindas)."
    ),
  titulo: z
    .string()
    .trim()
    .min(3, "Informe um título com pelo menos 3 caracteres.")
    .max(80, "Título muito longo (máx. 80 caracteres)."),
  categoria: z.enum([
    "SAUDACAO",
    "COTACAO",
    "COBRANCA_PIX",
    "ENTREGA",
    "ATENDIMENTO",
  ]),
  corpo: z
    .string()
    .trim()
    .min(5, "Escreva o texto da mensagem rápida (mín. 5 caracteres).")
    .max(1500, "Mensagem rápida muito longa (máx. 1500 caracteres)."),
  ativa: z.boolean().default(true),
});

export function aplicarVariaveisMensagemRapida(
  texto: string,
  contexto: { nomeContato?: string; pecaAtual?: string }
): string {
  const primeiroNome = contexto.nomeContato?.trim().split(/\s+/)[0] || "";
  return texto
    .replace(/\{nome\}/gi, primeiroNome ? ` ${primeiroNome}`.trim() : "")
    .replace(/\{peca\}/gi, contexto.pecaAtual?.trim() || "sua peça")
    .replace(/\s{2,}/g, " ")
    .replace(/\s+([!?,.;:])/g, "$1")
    .trim();
}
