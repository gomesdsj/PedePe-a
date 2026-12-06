"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Boxes,
  Download,
  Info,
  Store,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { atualizarPlanoAfiliado } from "@/lib/admin/acoesAdmin";
import {
  calcularMetricasFinanceirasCentral,
  gerarCsvRelatorioPedidos,
  type AfiliadoPlanoFinanceiroItem,
  type PedidoFinanceiroItem,
} from "@/lib/financeiro/metricasFinanceiras";
import {
  ROTULO_PAGAMENTO_PEDIDO,
  ROTULO_STATUS_PEDIDO,
} from "@/lib/pedidos/regrasPedidosCotacoes";
import { formatarCentavosParaReal } from "@/lib/utilitarios/moeda";

interface PropriedadesPainelFinanceiro {
  pedidos: PedidoFinanceiroItem[];
  afiliados: AfiliadoPlanoFinanceiroItem[];
  pecasErp: Array<{
    custoCentavos: number;
    precoVendaCentavos: number;
    saldoFisico: number;
    saldoReservado: number;
    estoqueMinimo: number;
  }>;
  podeGerenciarPlanos: boolean;
}

const ROTULO_PLANO: Record<string, string> = {
  TRIAL: "Piloto Grátis (60d)",
  ACTIVE: "Assinatura Ativa",
  PAUSED: "Pausado",
  CANCELED: "Cancelado",
};

const OPCOES_MENSALIDADE = [
  { centavos: 14900, rotulo: "R$ 149/mês" },
  { centavos: 19900, rotulo: "R$ 199/mês" },
  { centavos: 29900, rotulo: "R$ 299/mês" },
];

export function PainelFinanceiro({
  pedidos,
  afiliados,
  pecasErp,
  podeGerenciarPlanos,
}: PropriedadesPainelFinanceiro) {
  const [periodoDias, setPeriodoDias] = useState<"7" | "30" | "90" | "TODOS">(
    "30"
  );
  const [mensalidadeCentavos, setMensalidadeCentavos] = useState(19900);

  const pedidosPeriodo = useMemo(() => {
    if (periodoDias === "TODOS") return pedidos;
    const limiteMs = Date.now() - Number(periodoDias) * 86_400_000;
    return pedidos.filter((p) => new Date(p.criadoEm).getTime() >= limiteMs);
  }, [pedidos, periodoDias]);

  const metricas = useMemo(
    () =>
      calcularMetricasFinanceirasCentral({
        pedidos: pedidosPeriodo,
        afiliados,
        pecasErp,
        valorMensalidadeCentavos: mensalidadeCentavos,
      }),
    [pedidosPeriodo, afiliados, pecasErp, mensalidadeCentavos]
  );

  function exportarRelatorioCsv() {
    const csv = gerarCsvRelatorioPedidos(pedidosPeriodo);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const hoje = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `pedepeca-financeiro-pedidos-${hoje}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-200">
            <Wallet className="h-3.5 w-3.5" />
            GMV B2B, Assinaturas e Patrimônio ERP
          </span>
          <h1 className="mt-1.5 text-xl font-extrabold tracking-tight text-[#0f294a] dark:text-white sm:text-2xl">
            Financeiro e Planos das Lojas
          </h1>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 sm:text-sm">
            Acompanhe o volume transacionado entre oficinas e lojas, a receita recorrente
            de assinaturas (MRR) e a margem do estoque ERP.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filtrar período financeiro"
            value={periodoDias}
            onChange={(e) =>
              setPeriodoDias(e.target.value as "7" | "30" | "90" | "TODOS")
            }
            className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-800 dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-slate-100"
          >
            <option value="7">Últimos 7 dias</option>
            <option value="30">Últimos 30 dias</option>
            <option value="90">Últimos 90 dias</option>
            <option value="TODOS">Todo o histórico</option>
          </select>

          <button
            type="button"
            onClick={exportarRelatorioCsv}
            disabled={pedidosPeriodo.length === 0}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#0f294a] px-4 text-xs font-extrabold text-white transition hover:bg-[#173a66] disabled:opacity-50 dark:bg-orange-600 dark:hover:bg-orange-500"
          >
            <Download className="h-4 w-4" />
            Exportar CSV ({pedidosPeriodo.length})
          </button>
        </div>
      </div>

      {/* Aviso Modelo de Negócio (Compliance Fiscal) */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-blue-200 bg-blue-50/70 p-4 text-xs text-blue-950 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-100">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-blue-300" />
        <p>
          <strong>Modelo B2B sem bitributação:</strong> o pagamento das peças e a emissão
          de Nota Fiscal ocorrem diretamente entre a oficina e a loja/CDV (Pix p/ Loja,
          Motoboy ou Faturado). A receita própria do PedePeça vem da{" "}
          <strong>mensalidade fixa das lojas ativas</strong> (zero comissão por venda).
        </p>
      </div>

      {/* KPIs Executivos */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="superficie-card rounded-2xl p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            GMV Transacionado
          </p>
          <p className="numero-tabular mt-1.5 text-2xl font-black text-green-700 dark:text-green-400">
            {formatarCentavosParaReal(metricas.gmvTotalConfirmadoCentavos)}
          </p>
          <p className="numero-tabular mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            {metricas.totalPedidosValidos} pedido(s) válido(s)
          </p>
        </div>

        <div className="superficie-card rounded-2xl p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Ticket Médio
          </p>
          <p className="numero-tabular mt-1.5 text-2xl font-black text-[#0f294a] dark:text-white">
            {formatarCentavosParaReal(metricas.ticketMedioCentavos)}
          </p>
          <p className="numero-tabular mt-0.5 text-[11px] text-emerald-700 dark:text-emerald-400">
            Entregue: {formatarCentavosParaReal(metricas.gmvEntregueCentavos)}
          </p>
        </div>

        <div className="superficie-card rounded-2xl p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            MRR Assinaturas Ativas
          </p>
          <p className="numero-tabular mt-1.5 text-2xl font-black text-orange-600 dark:text-orange-400">
            {formatarCentavosParaReal(metricas.resumoPlanos.mrrAtivoCentavos)}
          </p>
          <p className="numero-tabular mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            + {formatarCentavosParaReal(metricas.resumoPlanos.mrrPotencialTrialCentavos)}{" "}
            em piloto ({metricas.resumoPlanos.trial} lojas)
          </p>
        </div>

        <div className="superficie-card rounded-2xl p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Valor Estoque ERP
          </p>
          <p className="numero-tabular mt-1.5 text-2xl font-black text-[#0f294a] dark:text-white">
            {formatarCentavosParaReal(
              metricas.resumoPatrimonioErp.valorTotalVendaCentavos
            )}
          </p>
          <p className="numero-tabular mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            Margem média: {metricas.resumoPatrimonioErp.margemMediaPercentual}% (
            {metricas.resumoPatrimonioErp.totalSkus} SKUs)
          </p>
        </div>
      </section>

      {/* Grade 2 Colunas: Meios de Pagamento + Ranking de Lojas */}
      <section className="grid gap-5 lg:grid-cols-2">
        <div className="superficie-card space-y-4 rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-[#0f294a] dark:text-white">
              <TrendingUp className="h-4 w-4 text-green-600 dark:text-green-400" />
              Volume por Forma de Pagamento
            </h2>
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Cancelados: {metricas.totalPedidosCancelados} (
              {formatarCentavosParaReal(metricas.gmvCanceladoCentavos)})
            </span>
          </div>

          <div className="space-y-3">
            {metricas.porFormaPagamento.map((item) => (
              <div key={item.metodo} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-800 dark:text-slate-100">
                    {ROTULO_PAGAMENTO_PEDIDO[item.metodo]}
                  </span>
                  <span className="numero-tabular font-extrabold text-[#0f294a] dark:text-white">
                    {formatarCentavosParaReal(item.totalCentavos)}{" "}
                    <span className="font-semibold text-slate-500 dark:text-slate-400">
                      ({item.quantidade} ped. • {item.percentualVolume}%)
                    </span>
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-[#0b1626]">
                  <div
                    className="h-full rounded-full bg-orange-500 transition-all"
                    style={{ width: `${Math.min(100, item.percentualVolume)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-[#243955] dark:bg-[#0e1b2d]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                Simulador de Mensalidade por Loja Ativa:
              </span>
              <div className="flex gap-1.5">
                {OPCOES_MENSALIDADE.map((op) => (
                  <button
                    key={op.centavos}
                    type="button"
                    onClick={() => setMensalidadeCentavos(op.centavos)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition ${
                      mensalidadeCentavos === op.centavos
                        ? "bg-orange-600 text-white"
                        : "border border-slate-300 bg-white text-slate-700 dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-slate-200"
                    }`}
                  >
                    {op.rotulo}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Ranking de Lojas por GMV */}
        <div className="superficie-card space-y-4 rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-[#0f294a] dark:text-white">
              <Store className="h-4 w-4 text-orange-500" />
              Lojas / CDVs com Maior Volume no Período
            </h2>
            <Link
              href="/admin/pedidos"
              className="text-xs font-bold text-orange-600 hover:underline dark:text-orange-400"
            >
              Ver pedidos →
            </Link>
          </div>

          {metricas.rankingLojas.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500 dark:border-[#243955] dark:text-slate-400">
              Nenhum pedido fechado neste período ainda.
            </div>
          ) : (
            <div className="space-y-2.5">
              {metricas.rankingLojas.slice(0, 6).map((loja, idx) => (
                <div
                  key={loja.afiliadoId}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 dark:border-[#243955] dark:bg-[#0e1b2d]"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#0f294a] text-[11px] font-black text-white dark:bg-orange-600">
                      {idx + 1}
                    </span>
                    <div>
                      <p className="text-xs font-extrabold text-[#0f294a] dark:text-white">
                        {loja.nomeLoja}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {loja.cidadeLoja} • {loja.totalPedidos} pedido(s)
                      </p>
                    </div>
                  </div>
                  <span className="numero-tabular text-xs font-black text-green-700 dark:text-green-400">
                    {formatarCentavosParaReal(loja.gmvCentavos)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Patrimônio ERP + Situação dos Planos das Lojas */}
      <section className="superficie-card space-y-4 rounded-2xl p-5">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <h2 className="flex items-center gap-2 text-sm font-extrabold text-[#0f294a] dark:text-white">
            <Boxes className="h-4 w-4 text-sky-500" />
            Gestão de Planos das Lojas Parceiras ({afiliados.length})
          </h2>
          <div className="flex flex-wrap gap-2 text-[11px] font-bold">
            <span className="rounded-full bg-green-100 px-2.5 py-0.5 text-green-800 dark:bg-green-500/20 dark:text-green-300">
              Ativas: {metricas.resumoPlanos.ativos}
            </span>
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200">
              Piloto (Trial): {metricas.resumoPlanos.trial}
            </span>
            <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-slate-700 dark:bg-slate-700 dark:text-slate-200">
              Pausadas: {metricas.resumoPlanos.pausados}
            </span>
          </div>
        </div>

        {afiliados.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Nenhuma loja cadastrada ainda.{" "}
            <Link href="/admin/afiliados" className="font-bold text-orange-600 underline">
              Cadastrar lojas e CDVs
            </Link>
            .
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500 dark:border-[#243955] dark:text-slate-400">
                <tr>
                  <th className="py-2.5 pr-4 font-bold">Loja / CDV</th>
                  <th className="py-2.5 pr-4 font-bold">Cidade</th>
                  <th className="py-2.5 pr-4 font-bold">Plano Atual</th>
                  <th className="py-2.5 pr-4 font-bold">Fim do Piloto</th>
                  {podeGerenciarPlanos && (
                    <th className="py-2.5 text-right font-bold">Alterar Plano</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#243955]/70">
                {afiliados.map((loja) => (
                  <tr key={loja.id}>
                    <td className="py-3 pr-4 font-extrabold text-[#0f294a] dark:text-white">
                      {loja.nome}
                      {loja.ehCdv && (
                        <span className="ml-2 rounded bg-orange-100 px-1.5 py-0.5 text-[10px] font-bold text-orange-800 dark:bg-orange-500/20 dark:text-orange-300">
                          CDV
                        </span>
                      )}
                    </td>
                    <td className="py-3 pr-4 text-slate-600 dark:text-slate-300">
                      {loja.cidade}
                    </td>
                    <td className="py-3 pr-4">
                      <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-bold text-slate-700 dark:border-[#243955] dark:bg-[#0e1b2d] dark:text-slate-200">
                        {ROTULO_PLANO[loja.statusPlano] ?? loja.statusPlano}
                      </span>
                    </td>
                    <td className="numero-tabular py-3 pr-4 text-slate-500 dark:text-slate-400">
                      {loja.fimTrialEm
                        ? new Intl.DateTimeFormat("pt-BR", {
                            dateStyle: "short",
                            timeZone: "America/Sao_Paulo",
                          }).format(new Date(loja.fimTrialEm))
                        : "—"}
                    </td>
                    {podeGerenciarPlanos && (
                      <td className="py-3 text-right">
                        <form
                          action={atualizarPlanoAfiliado}
                          className="inline-flex items-center gap-1.5"
                        >
                          <input type="hidden" name="afiliadoId" value={loja.id} />
                          <select
                            name="statusPlano"
                            defaultValue={loja.statusPlano}
                            aria-label={`Alterar plano de ${loja.nome}`}
                            className="min-h-[34px] rounded-lg border border-slate-300 bg-white px-2 text-[11px] font-semibold text-slate-800 dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-slate-100"
                          >
                            {Object.entries(ROTULO_PLANO).map(([v, r]) => (
                              <option key={v} value={v}>
                                {r}
                              </option>
                            ))}
                          </select>
                          <button
                            type="submit"
                            className="min-h-[34px] rounded-lg bg-[#0f294a] px-2.5 text-[11px] font-bold text-white transition hover:bg-[#173a66] dark:bg-orange-600 dark:hover:bg-orange-500"
                          >
                            Salvar
                          </button>
                        </form>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Extrato Rápido dos Últimos Pedidos do Período */}
      {pedidosPeriodo.length > 0 && (
        <section className="superficie-card space-y-3 rounded-2xl p-5">
          <h2 className="text-sm font-extrabold text-[#0f294a] dark:text-white">
            Extrato de Pedidos no Período ({pedidosPeriodo.length})
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500 dark:border-[#243955] dark:text-slate-400">
                <tr>
                  <th className="py-2 pr-3 font-bold">Pedido</th>
                  <th className="py-2 pr-3 font-bold">Peça</th>
                  <th className="py-2 pr-3 font-bold">Oficina → Loja</th>
                  <th className="py-2 pr-3 font-bold">Pagamento</th>
                  <th className="py-2 pr-3 font-bold">Status</th>
                  <th className="py-2 text-right font-bold">Valor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#243955]/70">
                {pedidosPeriodo.slice(0, 20).map((p) => (
                  <tr key={p.id}>
                    <td className="py-2.5 pr-3 font-mono font-bold text-[#0f294a] dark:text-blue-300">
                      #{p.id}
                    </td>
                    <td className="py-2.5 pr-3 font-semibold text-slate-800 dark:text-slate-100">
                      {p.descricaoPeca}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-600 dark:text-slate-300">
                      {p.nomeOficina} → {p.nomeLoja}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-600 dark:text-slate-300">
                      {ROTULO_PAGAMENTO_PEDIDO[p.metodoPagamento]}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-600 dark:text-slate-300">
                      {ROTULO_STATUS_PEDIDO[p.status]}
                    </td>
                    <td className="numero-tabular py-2.5 text-right font-extrabold text-green-700 dark:text-green-400">
                      {formatarCentavosParaReal(p.precoCentavos)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
