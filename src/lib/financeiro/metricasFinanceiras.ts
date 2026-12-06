import {
  calcularResumoFinanceiroEstoque,
  type ResumoFinanceiroErp,
} from "@/lib/erp/regrasErpPecas";
import type {
  FormaPagamento,
  StatusPedido,
  StatusPlanoAfiliado,
} from "@/types/dominio";

export interface PedidoFinanceiroItem {
  id: number;
  descricaoPeca: string;
  nomeOficina: string;
  cidadeOficina: string;
  afiliadoId: string;
  nomeLoja: string;
  cidadeLoja: string;
  precoCentavos: number;
  metodoPagamento: FormaPagamento;
  status: StatusPedido;
  criadoEm: string;
}

export interface AfiliadoPlanoFinanceiroItem {
  id: string;
  nome: string;
  cidade: string;
  statusPlano: StatusPlanoAfiliado;
  fimTrialEm: string | null;
  ativo: boolean;
  ehCdv: boolean;
}

export interface ResumoFormaPagamento {
  metodo: FormaPagamento;
  quantidade: number;
  totalCentavos: number;
  percentualVolume: number;
}

export interface RankingLojaFinanceiro {
  afiliadoId: string;
  nomeLoja: string;
  cidadeLoja: string;
  totalPedidos: number;
  gmvCentavos: number;
}

export interface MetricasFinanceirasCentral {
  totalPedidosValidos: number;
  totalPedidosCancelados: number;
  gmvTotalConfirmadoCentavos: number;
  gmvEntregueCentavos: number;
  gmvEmAndamentoCentavos: number;
  gmvCanceladoCentavos: number;
  ticketMedioCentavos: number;
  porFormaPagamento: ResumoFormaPagamento[];
  rankingLojas: RankingLojaFinanceiro[];
  resumoPlanos: {
    ativos: number;
    trial: number;
    pausados: number;
    cancelados: number;
    mrrAtivoCentavos: number;
    mrrPotencialTrialCentavos: number;
  };
  resumoPatrimonioErp: ResumoFinanceiroErp;
}

export function calcularMetricasFinanceirasCentral(parametros: {
  pedidos: PedidoFinanceiroItem[];
  afiliados: AfiliadoPlanoFinanceiroItem[];
  pecasErp: Array<{
    custoCentavos: number;
    precoVendaCentavos: number;
    saldoFisico: number;
    saldoReservado: number;
    estoqueMinimo: number;
  }>;
  valorMensalidadeCentavos?: number;
}): MetricasFinanceirasCentral {
  const mensalidade = Math.max(
    0,
    Math.floor(parametros.valorMensalidadeCentavos ?? 19900)
  );

  let totalPedidosValidos = 0;
  let totalPedidosCancelados = 0;
  let gmvTotalConfirmadoCentavos = 0;
  let gmvEntregueCentavos = 0;
  let gmvEmAndamentoCentavos = 0;
  let gmvCanceladoCentavos = 0;

  const mapaPagamento: Record<
    FormaPagamento,
    { quantidade: number; totalCentavos: number }
  > = {
    PIX_LOJA: { quantidade: 0, totalCentavos: 0 },
    NA_ENTREGA: { quantidade: 0, totalCentavos: 0 },
    FATURADO: { quantidade: 0, totalCentavos: 0 },
  };

  const mapaLojas = new Map<string, RankingLojaFinanceiro>();

  for (const pedido of parametros.pedidos) {
    const valor = Math.max(0, Math.floor(pedido.precoCentavos));
    if (pedido.status === "CANCELED") {
      totalPedidosCancelados += 1;
      gmvCanceladoCentavos += valor;
      continue;
    }

    totalPedidosValidos += 1;
    gmvTotalConfirmadoCentavos += valor;
    if (pedido.status === "DELIVERED") {
      gmvEntregueCentavos += valor;
    } else {
      gmvEmAndamentoCentavos += valor;
    }

    if (mapaPagamento[pedido.metodoPagamento]) {
      mapaPagamento[pedido.metodoPagamento].quantidade += 1;
      mapaPagamento[pedido.metodoPagamento].totalCentavos += valor;
    }

    const atualLoja = mapaLojas.get(pedido.afiliadoId) ?? {
      afiliadoId: pedido.afiliadoId,
      nomeLoja: pedido.nomeLoja,
      cidadeLoja: pedido.cidadeLoja,
      totalPedidos: 0,
      gmvCentavos: 0,
    };
    atualLoja.totalPedidos += 1;
    atualLoja.gmvCentavos += valor;
    mapaLojas.set(pedido.afiliadoId, atualLoja);
  }

  const ticketMedioCentavos =
    totalPedidosValidos > 0
      ? Math.round(gmvTotalConfirmadoCentavos / totalPedidosValidos)
      : 0;

  const porFormaPagamento: ResumoFormaPagamento[] = (
    ["PIX_LOJA", "NA_ENTREGA", "FATURADO"] as FormaPagamento[]
  ).map((metodo) => {
    const dados = mapaPagamento[metodo];
    const percentualVolume =
      gmvTotalConfirmadoCentavos > 0
        ? Math.round((dados.totalCentavos / gmvTotalConfirmadoCentavos) * 1000) / 10
        : 0;
    return {
      metodo,
      quantidade: dados.quantidade,
      totalCentavos: dados.totalCentavos,
      percentualVolume,
    };
  });

  const rankingLojas = Array.from(mapaLojas.values()).sort(
    (a, b) => b.gmvCentavos - a.gmvCentavos
  );

  let ativos = 0;
  let trial = 0;
  let pausados = 0;
  let cancelados = 0;

  for (const a of parametros.afiliados) {
    if (a.statusPlano === "ACTIVE") ativos += 1;
    else if (a.statusPlano === "TRIAL") trial += 1;
    else if (a.statusPlano === "PAUSED") pausados += 1;
    else cancelados += 1;
  }

  return {
    totalPedidosValidos,
    totalPedidosCancelados,
    gmvTotalConfirmadoCentavos,
    gmvEntregueCentavos,
    gmvEmAndamentoCentavos,
    gmvCanceladoCentavos,
    ticketMedioCentavos,
    porFormaPagamento,
    rankingLojas,
    resumoPlanos: {
      ativos,
      trial,
      pausados,
      cancelados,
      mrrAtivoCentavos: ativos * mensalidade,
      mrrPotencialTrialCentavos: trial * mensalidade,
    },
    resumoPatrimonioErp: calcularResumoFinanceiroEstoque(parametros.pecasErp),
  };
}

/**
 * Sanitiza células CSV contra CSV Formula Injection (=, +, -, @, \t, \r)
 * e aplica escape RFC-4180 com separador ponto-e-vírgula (padrão Excel pt-BR).
 */
export function escaparCelulaCsvSeguro(valor: string | number | null | undefined): string {
  let texto = String(valor ?? "").replace(/\r?\n/g, " ").trim();
  if (/^[=+\-@\t]/.test(texto)) {
    texto = `'${texto}`;
  }
  const escapado = texto.replace(/"/g, '""');
  return `"${escapado}"`;
}

export function gerarCsvRelatorioPedidos(pedidos: PedidoFinanceiroItem[]): string {
  const cabecalho = [
    "Pedido",
    "Data",
    "Peca",
    "Oficina",
    "Cidade_Oficina",
    "Loja_CDV",
    "Cidade_Loja",
    "Valor_BRL",
    "Pagamento",
    "Status",
  ];

  const linhas = pedidos.map((p) => [
    `#${p.id}`,
    p.criadoEm,
    p.descricaoPeca,
    p.nomeOficina,
    p.cidadeOficina,
    p.nomeLoja,
    p.cidadeLoja,
    (p.precoCentavos / 100).toFixed(2).replace(".", ","),
    p.metodoPagamento,
    p.status,
  ]);

  const corpo = [cabecalho, ...linhas]
    .map((cols) => cols.map(escaparCelulaCsvSeguro).join(";"))
    .join("\r\n");

  // BOM UTF-8 para abrir com acentos perfeitos no Microsoft Excel em português
  return `\uFEFF${corpo}`;
}
