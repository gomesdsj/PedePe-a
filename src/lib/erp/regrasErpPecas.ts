import { z } from "zod";
import type { CondicaoPeca } from "@/types/dominio";
import { validarUrlHttpsPublicaSintaxe } from "@/lib/seguranca/urlPublicaSintaxe";

export type CategoriaPecaErp =
  | "MOTOR"
  | "FREIO"
  | "SUSPENSAO"
  | "LATARIA"
  | "ILUMINACAO"
  | "ELETRICA"
  | "TRANSMISSAO"
  | "ARREFECIMENTO"
  | "ACABAMENTO"
  | "GERAL";

export type UnidadePecaErp = "UN" | "PAR" | "KIT" | "JG" | "LT";

export type TipoMovimentacaoEstoque =
  | "ENTRADA_COMPRA"
  | "SAIDA_VENDA"
  | "RESERVA_PEDIDO"
  | "LIBERACAO_RESERVA"
  | "AJUSTE_POSITIVO"
  | "AJUSTE_NEGATIVO"
  | "DEVOLUCAO";

export interface PecaErpItem {
  id: string;
  afiliadoId: string;
  nomeLoja: string;
  cidadeLoja: string;
  skuExterno: string | null;
  nome: string;
  codigoOem: string | null;
  codigoEan: string | null;
  codigoNcm: string | null;
  categoria: CategoriaPecaErp;
  marcaCarro: string | null;
  modeloVeiculo: string | null;
  anoInicio: number | null;
  anoFim: number | null;
  localizacaoPrateleira: string | null;
  condicao: CondicaoPeca;
  custoCentavos: number;
  precoVendaCentavos: number;
  saldoFisico: number;
  saldoReservado: number;
  estoqueMinimo: number;
  unidade: UnidadePecaErp;
  prazoEntregaMinutos: number;
  emEstoque: boolean;
  fotoUrl: string | null;
  observacoes: string | null;
}

export interface MovimentacaoEstoqueItem {
  id: string;
  pecaId: string;
  nomePeca: string;
  skuPeca: string | null;
  nomeLoja: string;
  tipo: TipoMovimentacaoEstoque;
  quantidade: number;
  saldoAnterior: number;
  saldoNovo: number;
  custoUnitarioCentavos: number | null;
  precoUnitarioCentavos: number | null;
  codigoReferencia: string | null;
  motivo: string;
  responsavelEmail: string | null;
  criadoEm: string;
}

export const CATEGORIAS_ERP_PECAS: Array<{
  valor: CategoriaPecaErp;
  rotulo: string;
}> = [
  { valor: "MOTOR", rotulo: "Motor e Injeção" },
  { valor: "FREIO", rotulo: "Freios e Pastilhas" },
  { valor: "SUSPENSAO", rotulo: "Suspensão e Direção" },
  { valor: "LATARIA", rotulo: "Lataria e Para-choques" },
  { valor: "ILUMINACAO", rotulo: "Faróis e Lanternas" },
  { valor: "ELETRICA", rotulo: "Elétrica e Sensores" },
  { valor: "TRANSMISSAO", rotulo: "Câmbio e Embreagem" },
  { valor: "ARREFECIMENTO", rotulo: "Radiador e Arrefecimento" },
  { valor: "ACABAMENTO", rotulo: "Retrovisores e Acabamento" },
  { valor: "GERAL", rotulo: "Geral / Diversos" },
];

export const UNIDADES_ERP_PECAS: Array<{
  valor: UnidadePecaErp;
  rotulo: string;
}> = [
  { valor: "UN", rotulo: "Unidade (UN)" },
  { valor: "PAR", rotulo: "Par (PAR)" },
  { valor: "KIT", rotulo: "Kit (KIT)" },
  { valor: "JG", rotulo: "Jogo (JG)" },
  { valor: "LT", rotulo: "Litro (LT)" },
];

export const TIPOS_MOVIMENTACAO_ERP: Array<{
  valor: TipoMovimentacaoEstoque;
  rotulo: string;
  efeito: "SOMA" | "SUBTRAI" | "RESERVA" | "LIBERA";
  corBadge: string;
}> = [
  {
    valor: "ENTRADA_COMPRA",
    rotulo: "Entrada (Compra / NF)",
    efeito: "SOMA",
    corBadge:
      "border-green-200 bg-green-50 text-green-900 dark:border-green-500/35 dark:bg-green-500/15 dark:text-green-200",
  },
  {
    valor: "SAIDA_VENDA",
    rotulo: "Saída (Venda Balcão / WhatsApp)",
    efeito: "SUBTRAI",
    corBadge:
      "border-orange-200 bg-orange-50 text-orange-900 dark:border-orange-500/35 dark:bg-orange-500/15 dark:text-orange-200",
  },
  {
    valor: "RESERVA_PEDIDO",
    rotulo: "Reservar para Cotação/Pedido",
    efeito: "RESERVA",
    corBadge:
      "border-blue-200 bg-blue-50 text-blue-900 dark:border-blue-500/35 dark:bg-blue-500/15 dark:text-blue-200",
  },
  {
    valor: "LIBERACAO_RESERVA",
    rotulo: "Liberar Reserva",
    efeito: "LIBERA",
    corBadge:
      "border-sky-200 bg-sky-50 text-sky-900 dark:border-sky-500/35 dark:bg-sky-500/15 dark:text-sky-200",
  },
  {
    valor: "AJUSTE_POSITIVO",
    rotulo: "Ajuste Inventário (+)",
    efeito: "SOMA",
    corBadge:
      "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-200",
  },
  {
    valor: "AJUSTE_NEGATIVO",
    rotulo: "Ajuste Inventário / Perda (-)",
    efeito: "SUBTRAI",
    corBadge:
      "border-red-200 bg-red-50 text-red-900 dark:border-red-500/35 dark:bg-red-500/15 dark:text-red-200",
  },
  {
    valor: "DEVOLUCAO",
    rotulo: "Devolução de Cliente (+)",
    efeito: "SOMA",
    corBadge:
      "border-amber-200 bg-amber-50 text-amber-950 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-200",
  },
];

export function calcularSaldoDisponivelPeca(
  saldoFisico: number,
  saldoReservado: number
): number {
  return Math.max(0, Math.floor(saldoFisico) - Math.floor(saldoReservado));
}

export function calcularMargemLucroPercentual(
  custoCentavos: number,
  precoVendaCentavos: number
): number {
  if (precoVendaCentavos <= 0) return 0;
  if (custoCentavos <= 0) return 100;
  const margem = ((precoVendaCentavos - custoCentavos) / precoVendaCentavos) * 100;
  return Math.round(margem * 10) / 10;
}

export interface ResumoFinanceiroErp {
  totalSkus: number;
  totalUnidadesFisicas: number;
  totalUnidadesDisponiveis: number;
  totalUnidadesReservadas: number;
  pecasEstoqueBaixo: number;
  pecasZeradas: number;
  valorTotalCustoCentavos: number;
  valorTotalVendaCentavos: number;
  lucroPotencialCentavos: number;
  margemMediaPercentual: number;
}

export function calcularResumoFinanceiroEstoque(
  pecas: Array<{
    custoCentavos: number;
    precoVendaCentavos: number;
    saldoFisico: number;
    saldoReservado: number;
    estoqueMinimo: number;
  }>
): ResumoFinanceiroErp {
  let totalUnidadesFisicas = 0;
  let totalUnidadesReservadas = 0;
  let totalUnidadesDisponiveis = 0;
  let pecasEstoqueBaixo = 0;
  let pecasZeradas = 0;
  let valorTotalCustoCentavos = 0;
  let valorTotalVendaCentavos = 0;

  for (const p of pecas) {
    const fisico = Math.max(0, p.saldoFisico);
    const reservado = Math.max(0, p.saldoReservado);
    const disponivel = calcularSaldoDisponivelPeca(fisico, reservado);

    totalUnidadesFisicas += fisico;
    totalUnidadesReservadas += reservado;
    totalUnidadesDisponiveis += disponivel;

    if (disponivel === 0) {
      pecasZeradas += 1;
    } else if (disponivel <= p.estoqueMinimo) {
      pecasEstoqueBaixo += 1;
    }

    valorTotalCustoCentavos += fisico * Math.max(0, p.custoCentavos);
    valorTotalVendaCentavos += fisico * Math.max(0, p.precoVendaCentavos);
  }

  const lucroPotencialCentavos = Math.max(
    0,
    valorTotalVendaCentavos - valorTotalCustoCentavos
  );

  return {
    totalSkus: pecas.length,
    totalUnidadesFisicas,
    totalUnidadesDisponiveis,
    totalUnidadesReservadas,
    pecasEstoqueBaixo,
    pecasZeradas,
    valorTotalCustoCentavos,
    valorTotalVendaCentavos,
    lucroPotencialCentavos,
    margemMediaPercentual: calcularMargemLucroPercentual(
      valorTotalCustoCentavos,
      valorTotalVendaCentavos
    ),
  };
}

/**
 * Regra pura de movimentação de saldo físico e reservado do ERP.
 * Garante invariantes: nunca permite saldo físico negativo, reserva acima do
 * saldo disponível nem liberação acima do reservado atual.
 */
export function aplicarMovimentacaoSaldo(parametros: {
  saldoAtual: number;
  reservadoAtual: number;
  tipo: TipoMovimentacaoEstoque;
  quantidade: number;
}): {
  valido: boolean;
  erro?: string;
  novoSaldo: number;
  novoReservado: number;
  emEstoque: boolean;
} {
  const { saldoAtual, reservadoAtual, tipo, quantidade } = parametros;
  const qtd = Math.floor(quantidade);
  if (!Number.isFinite(qtd) || qtd <= 0) {
    return {
      valido: false,
      erro: "A quantidade deve ser um número inteiro maior que zero.",
      novoSaldo: saldoAtual,
      novoReservado: reservadoAtual,
      emEstoque: calcularSaldoDisponivelPeca(saldoAtual, reservadoAtual) > 0,
    };
  }

  let novoSaldo = saldoAtual;
  let novoReservado = reservadoAtual;

  if (
    tipo === "ENTRADA_COMPRA" ||
    tipo === "AJUSTE_POSITIVO" ||
    tipo === "DEVOLUCAO"
  ) {
    novoSaldo = saldoAtual + qtd;
  } else if (tipo === "SAIDA_VENDA" || tipo === "AJUSTE_NEGATIVO") {
    if (qtd > saldoAtual) {
      return {
        valido: false,
        erro: `Saldo insuficiente: existem apenas ${saldoAtual} unidade(s) no estoque físico.`,
        novoSaldo: saldoAtual,
        novoReservado: reservadoAtual,
        emEstoque: calcularSaldoDisponivelPeca(saldoAtual, reservadoAtual) > 0,
      };
    }
    novoSaldo = saldoAtual - qtd;
    novoReservado = Math.min(novoReservado, novoSaldo);
  } else if (tipo === "RESERVA_PEDIDO") {
    const disponivel = calcularSaldoDisponivelPeca(saldoAtual, reservadoAtual);
    if (qtd > disponivel) {
      return {
        valido: false,
        erro: `Saldo disponível insuficiente para reserva (${disponivel} disponível).`,
        novoSaldo: saldoAtual,
        novoReservado: reservadoAtual,
        emEstoque: disponivel > 0,
      };
    }
    novoReservado = reservadoAtual + qtd;
  } else if (tipo === "LIBERACAO_RESERVA") {
    if (qtd > reservadoAtual) {
      return {
        valido: false,
        erro: `Há apenas ${reservadoAtual} unidade(s) reservada(s) para liberar.`,
        novoSaldo: saldoAtual,
        novoReservado: reservadoAtual,
        emEstoque: calcularSaldoDisponivelPeca(saldoAtual, reservadoAtual) > 0,
      };
    }
    novoReservado = reservadoAtual - qtd;
  }

  const novoDisponivel = calcularSaldoDisponivelPeca(novoSaldo, novoReservado);
  return {
    valido: true,
    novoSaldo,
    novoReservado,
    emEstoque: novoDisponivel > 0,
  };
}

export const esquemaSalvarPecaErp = z
  .object({
    id: z.string().uuid().optional(),
    afiliadoId: z.string().uuid("Selecione a loja ou CDV proprietária da peça."),
    skuExterno: z.string().trim().max(60).optional().default(""),
    nome: z
      .string()
      .trim()
      .min(3, "Informe o nome completo da peça (mín. 3 caracteres).")
      .max(160, "Nome da peça muito longo."),
    codigoOem: z.string().trim().max(60).optional().default(""),
    codigoEan: z.string().trim().max(32).optional().default(""),
    codigoNcm: z.string().trim().max(16).optional().default(""),
    categoria: z.enum([
      "MOTOR",
      "FREIO",
      "SUSPENSAO",
      "LATARIA",
      "ILUMINACAO",
      "ELETRICA",
      "TRANSMISSAO",
      "ARREFECIMENTO",
      "ACABAMENTO",
      "GERAL",
    ]),
    marcaCarro: z.string().trim().max(60).optional().default(""),
    modeloVeiculo: z.string().trim().max(80).optional().default(""),
    anoInicio: z.preprocess(
      (v) => (v === "" || v === null || v === undefined ? null : Number(v)),
      z.number().int().min(1950).max(2035).nullable()
    ),
    anoFim: z.preprocess(
      (v) => (v === "" || v === null || v === undefined ? null : Number(v)),
      z.number().int().min(1950).max(2035).nullable()
    ),
    localizacaoPrateleira: z.string().trim().max(40).optional().default(""),
    condicao: z.enum(["NOVA_ORIGINAL", "PARALELA", "USADA_CDV"]),
    custoTexto: z.string().trim().optional().default("0"),
    precoVendaTexto: z.string().trim().min(1, "Informe o preço de venda."),
    saldoFisico: z.coerce.number().int().min(0).max(100_000).default(1),
    estoqueMinimo: z.coerce.number().int().min(0).max(10_000).default(2),
    unidade: z.enum(["UN", "PAR", "KIT", "JG", "LT"]).default("UN"),
    prazoEntregaMinutos: z.coerce.number().int().min(0).max(43_200).default(60),
    fotoUrl: z.string().trim().max(500).optional().default(""),
    observacoes: z.string().trim().max(500).optional().default(""),
  })
  .superRefine((dados, ctx) => {
    if (dados.anoInicio && dados.anoFim && dados.anoFim < dados.anoInicio) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["anoFim"],
        message: "Ano final não pode ser menor que o ano inicial.",
      });
    }
    if (dados.fotoUrl && !validarUrlHttpsPublicaSintaxe(dados.fotoUrl).valida) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["fotoUrl"],
        message: "URL da foto inválida (somente links HTTPS públicos).",
      });
    }
  });

export const esquemaRegistrarMovimentacaoEstoque = z.object({
  pecaId: z.string().uuid("Peça inválida."),
  tipo: z.enum([
    "ENTRADA_COMPRA",
    "SAIDA_VENDA",
    "RESERVA_PEDIDO",
    "LIBERACAO_RESERVA",
    "AJUSTE_POSITIVO",
    "AJUSTE_NEGATIVO",
    "DEVOLUCAO",
  ]),
  quantidade: z.coerce
    .number()
    .int()
    .min(1, "Quantidade mínima é 1.")
    .max(100_000),
  codigoReferencia: z.string().trim().max(60).optional().default(""),
  motivo: z
    .string()
    .trim()
    .min(3, "Informe o motivo (ex.: Compra NF 1204, Venda WhatsApp, Balanço).")
    .max(240),
});
