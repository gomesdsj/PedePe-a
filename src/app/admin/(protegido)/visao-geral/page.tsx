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
import { verificarAdministradorServidor } from "@/lib/autenticacao/verificarAdministrador";
import { AcessoRestritoAdmin } from "@/app/admin/(protegido)/AcessoRestritoAdmin";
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
  const verificacao = await verificarAdministradorServidor();
  if (!verificacao.autorizado || !verificacao.permissoes.visualizar_pedidos) {
    return (
      <AcessoRestritoAdmin
        titulo="Visão Geral restrita pelo perfil"
        descricao="Seu perfil não tem permissão para consultar os indicadores do piloto."
      />
    );
  }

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
    <div className="mx-auto max-w-6xl space-y-6 sm:space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-[#0f294a] dark:text-white sm:text-2xl">
            Visão Geral do Piloto
          </h1>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 sm:text-sm">
            Métricas reais de lojas, oficinas, cotações e pedidos fechados nas 3
            cidades-piloto.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin"
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-green-200 bg-green-50 px-4 text-xs font-bold text-green-800 transition hover:bg-green-100 dark:border-green-500/30 dark:bg-green-500/15 dark:text-green-200 dark:hover:bg-green-500/25"
          >
            <MessageCircle className="h-4 w-4 text-[#16a34a] dark:text-green-400" />
            Central WhatsApp
          </Link>
          <Link
            href="/admin/afiliados"
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-orange-600 px-4 text-xs font-extrabold text-white shadow-xs transition hover:bg-orange-700"
          >
            <Plus className="h-4 w-4" />
            Cadastrar Loja / CDV
          </Link>
        </div>
      </div>

      {/* KPIs 2x2 no celular e 4 colunas no desktop */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <div className="superficie-card flex flex-col justify-between rounded-2xl border-t-2 border-t-orange-500 p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-slate-600 dark:text-slate-300 sm:text-xs">
            <span>Lojas e CDVs</span>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-600 dark:bg-orange-500/15 dark:text-orange-300">
              <Store className="h-4 w-4" />
            </span>
          </div>
          <p className="numero-tabular mt-3 text-2xl font-extrabold tracking-tight text-[#0f294a] dark:text-white sm:text-3xl">
            {afiliadosAtivos.length}
          </p>
          <p className="mt-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {totalCdvs} CDV(s) • {totalEmTrial} em Trial
          </p>
        </div>

        <div className="superficie-card flex flex-col justify-between rounded-2xl border-t-2 border-t-[#0f294a] p-4 dark:border-t-blue-400 sm:p-5">
          <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-slate-600 dark:text-slate-300 sm:text-xs">
            <span>Oficinas</span>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#0f294a] dark:bg-blue-500/15 dark:text-blue-300">
              <Wrench className="h-4 w-4" />
            </span>
          </div>
          <p className="numero-tabular mt-3 text-2xl font-extrabold tracking-tight text-[#0f294a] dark:text-white sm:text-3xl">
            {totalOficinas ?? 0}
          </p>
          <p className="mt-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            100% gratuito
          </p>
        </div>

        <div className="superficie-card flex flex-col justify-between rounded-2xl border-t-2 border-t-blue-600 p-4 dark:border-t-sky-400 sm:p-5">
          <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-slate-600 dark:text-slate-300 sm:text-xs">
            <span>Cotações Ativas</span>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-blue-700 dark:bg-sky-500/15 dark:text-sky-300">
              <ClipboardList className="h-4 w-4" />
            </span>
          </div>
          <p className="numero-tabular mt-3 text-2xl font-extrabold tracking-tight text-[#0f294a] dark:text-white sm:text-3xl">
            {cotacoesAbertas}
          </p>
          <p className="mt-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {listaCotacoes.length} no histórico
          </p>
        </div>

        <div className="superficie-card flex flex-col justify-between rounded-2xl border-t-2 border-t-[#16a34a] p-4 dark:border-t-green-400 sm:p-5">
          <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-slate-600 dark:text-slate-300 sm:text-xs">
            <span>Pedidos</span>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-green-50 text-[#16a34a] dark:bg-green-500/15 dark:text-green-300">
              <TrendingUp className="h-4 w-4" />
            </span>
          </div>
          <p className="numero-tabular mt-3 text-2xl font-extrabold tracking-tight text-green-700 dark:text-green-400 sm:text-3xl">
            {pedidosValidos.length}
          </p>
          <p className="numero-tabular mt-1 truncate text-[11px] font-medium text-slate-600 dark:text-slate-300">
            Vol:{" "}
            <strong className="text-[#0f294a] dark:text-white">
              {formatarCentavosParaReal(volumeTotalCentavos)}
            </strong>
          </p>
        </div>
      </div>

      <section className="superficie-card rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-extrabold text-[#0f294a] dark:text-white">
              Cobertura nas Cidades-Piloto
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Meta inicial: pelo menos 5 autopeças/CDVs ativos por cidade.
            </p>
          </div>
          <Link
            href="/admin/afiliados"
            className="text-xs font-bold text-orange-700 hover:text-orange-800 dark:text-orange-400 dark:hover:text-orange-300"
          >
            Gerenciar afiliados →
          </Link>
        </div>

        <div className="mt-5 grid gap-3.5 md:grid-cols-3">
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
                className="flex h-full flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-[#243955] dark:bg-[#0e1b2d]"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#0f294a] dark:text-white">
                      <MapPin className="h-4 w-4 text-orange-600 dark:text-orange-400" />
                      {cidadeInfo.nome} ({cidadeInfo.uf})
                    </span>
                    <span className="numero-tabular rounded-full bg-white px-2.5 py-0.5 text-xs font-extrabold text-[#0f294a] ring-1 ring-slate-200 dark:bg-[#192d48] dark:text-white dark:ring-[#2a4365]">
                      {quantidadeAtivos}/{cidadeInfo.metaLojas}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Região: {cidadeInfo.regiao}
                  </p>
                </div>

                <div className="mt-4">
                  <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#0f294a] to-orange-500 transition-all dark:from-blue-500 dark:to-orange-400"
                      style={{ width: `${percentual}%` }}
                    />
                  </div>
                  {quantidadeAtivos >= cidadeInfo.metaLojas && (
                    <p className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-green-700 dark:text-green-400">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Meta inicial atingida!
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
