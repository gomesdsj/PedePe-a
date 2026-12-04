import { ClipboardList, PackageCheck } from "lucide-react";
import { criarClienteSupabaseServidor } from "@/lib/supabase/clienteServidor";
import { verificarAdministradorServidor } from "@/lib/autenticacao/verificarAdministrador";
import { AcessoRestritoAdmin } from "@/app/admin/(protegido)/AcessoRestritoAdmin";
import { atualizarStatusPedidoAdmin } from "@/lib/admin/acoesAdmin";
import { formatarCentavosParaReal } from "@/lib/utilitarios/moeda";

export const metadata = {
  title: "Pedidos e Cotações — PedePeça Admin",
};

const ROTULO_PAGAMENTO: Record<string, string> = {
  PIX_LOJA: "Pix p/ Loja",
  NA_ENTREGA: "Na Entrega",
  FATURADO: "Faturado",
};

const ROTULO_STATUS_PEDIDO: Record<string, string> = {
  CONFIRMED: "Confirmado",
  DISPATCHED: "Despachado",
  DELIVERED: "Entregue",
  CANCELED: "Cancelado",
};

const ROTULO_STATUS_COTACAO: Record<string, string> = {
  WAITING_OFFERS: "Aguardando Ofertas",
  SENT_TOP3: "Top 3 Enviado",
  CLOSED: "Fechada",
  EXPIRED: "Expirada",
  CANCELED: "Cancelada",
};

interface RelacaoSimples {
  name?: string | null;
  city?: string | null;
}

interface RelacaoCotacao {
  part_description?: string | null;
}

function extrairPrimeiro<T>(valor: T | T[] | null | undefined): T | null {
  if (!valor) return null;
  return Array.isArray(valor) ? (valor[0] ?? null) : valor;
}

function formatarDataHoraBr(dataIso: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Sao_Paulo",
  }).format(new Date(dataIso));
}

export default async function PaginaPedidosAdmin() {
  const verificacao = await verificarAdministradorServidor();
  if (!verificacao.autorizado || !verificacao.permissoes.visualizar_pedidos) {
    return (
      <AcessoRestritoAdmin
        titulo="Pedidos e Cotações restrito pelo perfil"
        descricao="Seu perfil não tem permissão para visualizar ou atualizar pedidos e cotações."
      />
    );
  }

  const clienteSupabase = await criarClienteSupabaseServidor();

  const [{ data: pedidosBanco }, { data: cotacoesBanco }] = await Promise.all([
    clienteSupabase
      .from("orders")
      .select(
        `
        id,
        price_cents,
        payment_method,
        status,
        created_at,
        workshops ( name, city ),
        suppliers ( name, city ),
        quote_requests ( part_description )
      `
      )
      .order("created_at", { ascending: false })
      .limit(50),
    clienteSupabase
      .from("quote_requests")
      .select(
        `
        id,
        part_description,
        car_brand,
        desired_condition,
        status,
        created_at,
        workshops ( name, city ),
        quote_offers ( id )
      `
      )
      .order("created_at", { ascending: false })
      .limit(30),
  ]);

  const pedidos = pedidosBanco ?? [];
  const cotacoes = cotacoesBanco ?? [];

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div>
        <h1 className="text-xl font-extrabold tracking-tight text-[#0f294a] dark:text-white sm:text-2xl">
          Pedidos Fechados e Cotações
        </h1>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 sm:text-sm">
          Acompanhe pedidos confirmados entre oficinas e afiliados e o andamento das
          cotações recentes.
        </p>
      </div>

      {/* Seção 1: Pedidos Confirmados */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <PackageCheck className="h-5 w-5 text-[#16a34a] dark:text-green-400" />
          <h2 className="text-base font-extrabold text-[#0f294a] dark:text-white">
            Pedidos Confirmados{" "}
            <span className="numero-tabular text-slate-500 dark:text-slate-400">
              ({pedidos.length})
            </span>
          </h2>
        </div>

        {pedidos.length === 0 ? (
          <div className="superficie-card rounded-2xl border-dashed p-8 text-center">
            <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
              Nenhum pedido fechado ainda
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Assim que uma oficina confirmar uma opção do Top 3 no WhatsApp, o
              pedido aparecerá aqui com valor e status.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {pedidos.map((pedido) => {
              const oficina = extrairPrimeiro(
                pedido.workshops as RelacaoSimples | RelacaoSimples[] | null
              );
              const afiliado = extrairPrimeiro(
                pedido.suppliers as RelacaoSimples | RelacaoSimples[] | null
              );
              const cotacao = extrairPrimeiro(
                pedido.quote_requests as RelacaoCotacao | RelacaoCotacao[] | null
              );

              return (
                <article
                  key={pedido.id}
                  className="superficie-card flex flex-col justify-between gap-4 rounded-2xl p-4 sm:flex-row sm:items-center sm:p-5"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 font-mono text-xs font-extrabold text-[#0f294a] dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-200">
                        Pedido #{pedido.id}
                      </span>
                      <span className="numero-tabular text-sm font-extrabold text-green-700 dark:text-green-400">
                        {formatarCentavosParaReal(pedido.price_cents)}
                      </span>
                      <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:border-[#243955] dark:bg-[#0e1b2d] dark:text-slate-200">
                        {ROTULO_PAGAMENTO[pedido.payment_method] ??
                          pedido.payment_method}
                      </span>
                    </div>

                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                      {cotacao?.part_description ?? "Peça cotada"}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      Oficina:{" "}
                      <strong className="text-slate-900 dark:text-white">
                        {oficina?.name ?? "—"}
                      </strong>{" "}
                      ({oficina?.city ?? "—"}) → Loja:{" "}
                      <strong className="text-slate-900 dark:text-white">
                        {afiliado?.name ?? "—"}
                      </strong>{" "}
                      ({afiliado?.city ?? "—"})
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Criado em {formatarDataHoraBr(pedido.created_at)}
                    </p>
                  </div>

                  <form
                    action={atualizarStatusPedidoAdmin}
                    className="flex items-center gap-2"
                  >
                    <input type="hidden" name="pedidoId" value={pedido.id} />
                    <select
                      name="status"
                      defaultValue={pedido.status}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-slate-100"
                    >
                      {Object.entries(ROTULO_STATUS_PEDIDO).map(
                        ([valor, rotulo]) => (
                          <option key={valor} value={valor}>
                            {rotulo}
                          </option>
                        )
                      )}
                    </select>
                    <button
                      type="submit"
                      className="rounded-lg bg-[#0f294a] px-3.5 py-2 text-xs font-extrabold text-white transition hover:bg-[#173a66] dark:bg-orange-600 dark:hover:bg-orange-500"
                    >
                      Atualizar
                    </button>
                  </form>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Seção 2: Cotações Recentes */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <ClipboardList className="h-5 w-5 text-orange-600 dark:text-orange-400" />
          <h2 className="text-base font-extrabold text-[#0f294a] dark:text-white">
            Cotações Recentes{" "}
            <span className="numero-tabular text-slate-500 dark:text-slate-400">
              ({cotacoes.length})
            </span>
          </h2>
        </div>

        {cotacoes.length === 0 ? (
          <div className="superficie-card rounded-2xl border-dashed p-8 text-center">
            <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
              Nenhuma cotação registrada ainda
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              As solicitações das oficinas no WhatsApp aparecerão aqui em tempo real.
            </p>
          </div>
        ) : (
          <>
            {/* Cards Mobile para Cotações */}
            <div className="grid gap-3 sm:grid-cols-2 md:hidden">
              {cotacoes.map((cotacao) => {
                const oficina = extrairPrimeiro(
                  cotacao.workshops as RelacaoSimples | RelacaoSimples[] | null
                );
                const totalOfertas = Array.isArray(cotacao.quote_offers)
                  ? cotacao.quote_offers.length
                  : 0;
                return (
                  <article
                    key={cotacao.id}
                    className="superficie-card rounded-2xl p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-bold text-[#0f294a] dark:text-white">
                        {cotacao.part_description}
                      </p>
                      <span className="shrink-0 rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700 dark:border-[#243955] dark:bg-[#0e1b2d] dark:text-slate-200">
                        {ROTULO_STATUS_COTACAO[cotacao.status] ?? cotacao.status}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                      {oficina?.name ?? "—"} ({oficina?.city ?? "—"}) •{" "}
                      <strong className="text-green-700 dark:text-green-400">
                        {totalOfertas} oferta(s)
                      </strong>
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                      {cotacao.desired_condition} •{" "}
                      {formatarDataHoraBr(cotacao.created_at)}
                    </p>
                  </article>
                );
              })}
            </div>

            {/* Tabela Desktop para Cotações */}
            <div className="superficie-card hidden overflow-x-auto rounded-2xl md:block">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-600 dark:border-[#243955] dark:bg-[#0e1b2d] dark:text-slate-300">
                  <tr>
                    <th className="px-4 py-3 font-bold">Peça</th>
                    <th className="px-4 py-3 font-bold">Oficina / Cidade</th>
                    <th className="px-4 py-3 font-bold">Condição</th>
                    <th className="px-4 py-3 font-bold">Ofertas</th>
                    <th className="px-4 py-3 font-bold">Status</th>
                    <th className="px-4 py-3 font-bold">Data</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700 dark:divide-[#243955]/70 dark:text-slate-200">
                  {cotacoes.map((cotacao) => {
                    const oficina = extrairPrimeiro(
                      cotacao.workshops as RelacaoSimples | RelacaoSimples[] | null
                    );
                    const totalOfertas = Array.isArray(cotacao.quote_offers)
                      ? cotacao.quote_offers.length
                      : 0;

                    return (
                      <tr
                        key={cotacao.id}
                        className="transition hover:bg-slate-50 dark:hover:bg-white/[0.03]"
                      >
                        <td className="px-4 py-3 font-bold text-[#0f294a] dark:text-white">
                          {cotacao.part_description}
                          {cotacao.car_brand && (
                            <span className="ml-2 rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:border-[#243955] dark:bg-[#0e1b2d] dark:text-slate-300">
                              {cotacao.car_brand}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {oficina?.name ?? "—"} ({oficina?.city ?? "—"})
                        </td>
                        <td className="px-4 py-3">{cotacao.desired_condition}</td>
                        <td className="numero-tabular px-4 py-3 font-extrabold text-green-700 dark:text-green-400">
                          {totalOfertas}
                        </td>
                        <td className="px-4 py-3">
                          <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700 dark:border-[#243955] dark:bg-[#0e1b2d] dark:text-slate-200">
                            {ROTULO_STATUS_COTACAO[cotacao.status] ??
                              cotacao.status}
                          </span>
                        </td>
                        <td className="numero-tabular px-4 py-3 text-slate-500 dark:text-slate-400">
                          {formatarDataHoraBr(cotacao.created_at)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
