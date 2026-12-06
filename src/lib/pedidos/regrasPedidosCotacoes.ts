import { z } from "zod";
import type {
  CondicaoDesejada,
  CondicaoPeca,
  FormaPagamento,
  StatusCotacao,
  StatusPedido,
} from "@/types/dominio";
import { extrairPrecoCentavosDeTexto } from "@/lib/utilitarios/moeda";

export interface OpcaoOficinaSelect {
  id: string;
  nome: string;
  cidade: string;
  telefone: string;
}

export interface OpcaoAfiliadoSelect {
  id: string;
  nome: string;
  cidade: string;
  ehCdv: boolean;
  ativo: boolean;
}

export interface OpcaoPecaErpSelect {
  id: string;
  afiliadoId: string;
  nomeLoja: string;
  nome: string;
  condicao: CondicaoPeca;
  precoCentavos: number;
  prazoEntregaMinutos: number;
  saldoDisponivel: number;
  marcaCarro: string | null;
}

export interface OfertaCotacaoAdminItem {
  id: string;
  afiliadoId: string;
  nomeLoja: string;
  cidadeLoja: string;
  ehCdv: boolean;
  condicao: CondicaoPeca;
  precoCentavos: number;
  prazoEntregaMinutos: number;
  posicaoRanking: number | null;
  observacoes: string | null;
  criadoEm: string;
}

export interface DisparoCotacaoResumo {
  id: string;
  afiliadoId: string;
  nomeLoja: string;
  pontuacaoAfinidade: number;
  status: string;
}

export interface CotacaoDetalhadaAdmin {
  id: string;
  oficinaId: string;
  nomeOficina: string;
  cidadeOficina: string;
  telefoneOficina: string;
  descricaoPeca: string;
  marcaVeiculo: string | null;
  condicaoDesejada: CondicaoDesejada;
  status: StatusCotacao;
  expiraEm: string;
  criadoEm: string;
  ofertas: OfertaCotacaoAdminItem[];
  disparos: DisparoCotacaoResumo[];
}

export interface PedidoDetalhadoAdmin {
  id: number;
  cotacaoId: string;
  descricaoPeca: string;
  oficinaId: string;
  nomeOficina: string;
  cidadeOficina: string;
  telefoneOficina: string;
  afiliadoId: string;
  nomeLoja: string;
  cidadeLoja: string;
  precoCentavos: number;
  metodoPagamento: FormaPagamento;
  status: StatusPedido;
  criadoEm: string;
}

export const ROTULO_CONDICAO_PECA: Record<CondicaoPeca, string> = {
  NOVA_ORIGINAL: "Nova Original",
  PARALELA: "Paralela Nova",
  USADA_CDV: "Usada CDV",
};

export const ROTULO_CONDICAO_DESEJADA: Record<CondicaoDesejada, string> = {
  QUALQUER: "Qualquer (Nova, Paralela ou CDV)",
  NOVA_OU_PARALELA: "Nova ou Paralela",
  NOVA_ORIGINAL: "Somente Nova Original",
  PARALELA: "Somente Paralela",
  USADA_CDV: "Somente Usada CDV",
};

export const ROTULO_PAGAMENTO_PEDIDO: Record<FormaPagamento, string> = {
  PIX_LOJA: "Pix p/ Loja",
  NA_ENTREGA: "Na Entrega (Motoboy)",
  FATURADO: "Faturado (Cadastro)",
};

export const ROTULO_STATUS_PEDIDO: Record<StatusPedido, string> = {
  CONFIRMED: "Confirmado",
  DISPATCHED: "Despachado",
  DELIVERED: "Entregue",
  CANCELED: "Cancelado",
};

export const ROTULO_STATUS_COTACAO: Record<StatusCotacao, string> = {
  WAITING_OFFERS: "Aguardando Ofertas",
  SENT_TOP3: "Top 3 Pronto",
  CLOSED: "Fechada (Pedido)",
  EXPIRED: "Expirada",
  CANCELED: "Cancelada",
};

export const esquemaCriarCotacaoAdmin = z.object({
  oficinaId: z.string().uuid("Selecione uma oficina cadastrada."),
  descricaoPeca: z
    .string()
    .trim()
    .min(3, "Descreva a peça desejada (mín. 3 caracteres).")
    .max(240, "Descrição muito longa (máx. 240 caracteres)."),
  marcaVeiculo: z.string().trim().max(60).optional().default(""),
  condicaoDesejada: z
    .enum([
      "QUALQUER",
      "NOVA_OU_PARALELA",
      "NOVA_ORIGINAL",
      "PARALELA",
      "USADA_CDV",
    ])
    .default("QUALQUER"),
  prazoExpiracaoMinutos: z.coerce
    .number()
    .int()
    .min(5, "Prazo mínimo de 5 minutos.")
    .max(1440, "Prazo máximo de 24 horas (1440 min).")
    .default(60),
});

export const esquemaRegistrarOfertaCotacao = z
  .object({
    cotacaoId: z.string().uuid("Cotação inválida."),
    afiliadoId: z.string().uuid("Selecione a autopeça ou desmanche (CDV)."),
    condicao: z.enum(["NOVA_ORIGINAL", "PARALELA", "USADA_CDV"]),
    precoTexto: z.string().trim().min(1, "Informe o preço da oferta."),
    prazoEntregaMinutos: z.coerce
      .number()
      .int()
      .min(0, "Prazo não pode ser negativo.")
      .max(43_200, "Prazo muito alto.")
      .default(45),
    observacoes: z.string().trim().max(300).optional().default(""),
  })
  .superRefine((dados, ctx) => {
    const centavos = extrairPrecoCentavosDeTexto(dados.precoTexto);
    if (!centavos || centavos <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["precoTexto"],
        message: "Informe um preço válido maior que zero (ex.: 320,00).",
      });
    }
  });

export const esquemaFecharPedidoDeOferta = z.object({
  cotacaoId: z.string().uuid("Cotação inválida."),
  ofertaId: z.string().uuid("Oferta inválida."),
  metodoPagamento: z.enum(["PIX_LOJA", "NA_ENTREGA", "FATURADO"]),
  pecaErpId: z.string().uuid().optional().or(z.literal("")),
});

export const esquemaAtualizarStatusCotacao = z.object({
  cotacaoId: z.string().uuid("Cotação inválida."),
  status: z.enum([
    "WAITING_OFFERS",
    "SENT_TOP3",
    "CLOSED",
    "EXPIRED",
    "CANCELED",
  ]),
});

export interface ResumoPedidosCotacoes {
  cotacoesAbertas: number;
  cotacoesFechadas: number;
  totalCotacoes: number;
  pedidosAtivos: number;
  pedidosEntregues: number;
  gmvConfirmadoCentavos: number;
  taxaConversaoPercentual: number;
}

export function calcularResumoPedidosECotacoes(parametros: {
  cotacoes: Array<{ status: StatusCotacao }>;
  pedidos: Array<{ status: StatusPedido; precoCentavos: number }>;
}): ResumoPedidosCotacoes {
  let cotacoesAbertas = 0;
  let cotacoesFechadas = 0;

  for (const c of parametros.cotacoes) {
    if (c.status === "WAITING_OFFERS" || c.status === "SENT_TOP3") {
      cotacoesAbertas += 1;
    } else if (c.status === "CLOSED") {
      cotacoesFechadas += 1;
    }
  }

  let pedidosAtivos = 0;
  let pedidosEntregues = 0;
  let gmvConfirmadoCentavos = 0;

  for (const p of parametros.pedidos) {
    if (p.status === "CANCELED") continue;
    gmvConfirmadoCentavos += Math.max(0, p.precoCentavos);
    if (p.status === "DELIVERED") {
      pedidosEntregues += 1;
    } else {
      pedidosAtivos += 1;
    }
  }

  const totalCotacoes = parametros.cotacoes.length;
  const taxaConversaoPercentual =
    totalCotacoes > 0
      ? Math.round((cotacoesFechadas / totalCotacoes) * 1000) / 10
      : 0;

  return {
    cotacoesAbertas,
    cotacoesFechadas,
    totalCotacoes,
    pedidosAtivos,
    pedidosEntregues,
    gmvConfirmadoCentavos,
    taxaConversaoPercentual,
  };
}
