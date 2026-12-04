import Link from "next/link";
import {
  CheckCircle2,
  ClipboardList,
  MapPin,
  MessageCircle,
  Plus,
  Store,
  TrendingUp,
  Wrench,
} from "lucide-react";
import { criarClienteSupabaseServidor } from "@/lib/supabase/clienteServidor";
import { formatarCentavosParaReal } from "@/lib/utilitarios/moeda";
import { normalizarTextoComparacao } from "@/lib/utilitarios/telefone";

export const metadata = {
  title: "Visão Geral do Piloto — PedePeça Admin",
};

const METAS_PILOTO = [
  { nome: "Criciúma", uf: "SC", regiao: "Sul Catarinense", metaLojas: 5 },
  { nome: "São Leopoldo", uf: "RS", regiao: "Vale dos Sinos", metaLojas: 5 },
  { nome: "Novo Hamburgo", uf: "RS", regiao: "Vale dos Sinos", metaLojas: 5 },
] as const;

export default async function PaginaVisaoGeralAdmin() {
  const clienteSupabase = await criarClienteSupabaseServidor();

  const [
    { data: afiliados },
    { count: totalOficinas },
    { data: cotacoes },
    { data: pedidos },
  ] = await Promise.all([
    clienteSupabase
      .from("suppliers")
      .select("id, city, is_active, plan_status, cdv_code"),
    clienteSupabase
      .from("workshops")
      .select("id", { count: "exact", head: true }),
    clienteSupabase.from("quote_requests").select("id, status"),
    clienteSupabase.from("orders").select("id, status, price_cents"),
  ]);

  const listaAfiliados = afiliados ?? [];
  const listaCotacoes = cotacoes ?? [];
  const listaPedidos = pedidos ?? [];

  const afiliadosAtivos = listaAfiliados.filter((a) => a.is_active);
  const totalCdvs = afiliadosAtivos.filter((a) => Boolean(a.cdv_code)).length;
  const totalEmTrial = afiliadosAtivos.filter(
    (a) => a.plan_status === "TRIAL"
  ).length;

  const cotacoesAbertas = listaCotacoes.filter(
    (c) => c.status === "WAITING_OFFERS" || c.status === "SENT_TOP3"
  ).length;

  const pedidosValidos = listaPedidos.filter((p) => p.status !== "CANCELED");
  const volumeTotalCentavos = pedidosValidos.reduce(
    (soma, pedido) => soma + Number(pedido.price_cents ?? 0),
    0
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold text-white">
            Visão Geral do Piloto
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Métricas reais de lojas, oficinas, cotações e pedidos fechados nas 3
            cidades-piloto.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Link
            href="/admin"
            className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-2.5 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/20"
          >
            <MessageCircle className="h-4 w-4" />
            Abrir Central WhatsApp
          </Link>
          <Link
            href="/admin/afiliados"
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-extrabold text-slate-950 transition hover:bg-emerald-400"
          >
            <Plus className="h-4 w-4" />
            Cadastrar Loja / CDV
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-white/10 bg-[#121923] p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-400">
            <span>Lojas e CDVs Ativos</span>
            <Store className="h-4 w-4 text-amber-300" />
          </div>
          <p className="mt-3 text-3xl font-extrabold text-white">
            {afiliadosAtivos.length}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {totalCdvs} CDV(s) • {totalEmTrial} em Trial 60 dias
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#121923] p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-400">
            <span>Oficinas Cadastradas</span>
            <Wrench className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="mt-3 text-3xl font-extrabold text-white">
            {totalOficinas ?? 0}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            100% gratuito para oficinas
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#121923] p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-400">
            <span>Cotações em Andamento</span>
            <ClipboardList className="h-4 w-4 text-sky-400" />
          </div>
          <p className="mt-3 text-3xl font-extrabold text-white">
            {cotacoesAbertas}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {listaCotacoes.length} cotação(ões) no histórico
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-500/25 bg-[#121923] p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-400">
            <span>Pedidos Confirmados</span>
            <TrendingUp className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="mt-3 text-3xl font-extrabold text-emerald-400">
            {pedidosValidos.length}
          </p>
          <p className="mt-1 text-xs text-slate-300">
            Volume:{" "}
            <strong>{formatarCentavosParaReal(volumeTotalCentavos)}</strong>
          </p>
        </div>
      </div>

      <section className="rounded-3xl border border-white/10 bg-[#121923] p-6">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-extrabold text-white">
              Cobertura nas Cidades-Piloto
            </h2>
            <p className="text-xs text-slate-400">
              Meta inicial: pelo menos 5 autopeças/CDVs ativos por cidade.
            </p>
          </div>
          <Link
            href="/admin/afiliados"
            className="text-xs font-semibold text-emerald-400 hover:text-emerald-300"
          >
            Gerenciar afiliados →
          </Link>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-3">
          {METAS_PILOTO.map((cidadeInfo) => {
            const quantidadeAtivos = afiliadosAtivos.filter(
              (a) =>
                normalizarTextoComparacao(a.city) ===
                normalizarTextoComparacao(cidadeInfo.nome)
            ).length;
            const percentual = Math.min(
              100,
              Math.round((quantidadeAtivos / cidadeInfo.metaLojas) * 100)
            );

            return (
              <div
                key={cidadeInfo.nome}
                className="rounded-2xl border border-white/10 bg-[#0b0f14] p-4"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-sm font-bold text-white">
                    <MapPin className="h-4 w-4 text-emerald-400" />
                    {cidadeInfo.nome} ({cidadeInfo.uf})
                  </span>
                  <span className="text-xs font-extrabold text-emerald-300">
                    {quantidadeAtivos}/{cidadeInfo.metaLojas}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-400">
                  Região: {cidadeInfo.regiao}
                </p>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all"
                    style={{ width: `${percentual}%` }}
                  />
                </div>
                {quantidadeAtivos >= cidadeInfo.metaLojas && (
                  <p className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Meta inicial atingida!
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
