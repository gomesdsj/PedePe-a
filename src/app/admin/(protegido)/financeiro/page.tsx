import { criarClienteSupabaseServidor } from "@/lib/supabase/clienteServidor";
import { verificarAdministradorServidor } from "@/lib/autenticacao/verificarAdministrador";
import { AcessoRestritoAdmin } from "@/app/admin/(protegido)/AcessoRestritoAdmin";
import { PainelFinanceiro } from "@/app/admin/(protegido)/financeiro/PainelFinanceiro";
import type {
  AfiliadoPlanoFinanceiroItem,
  PedidoFinanceiroItem,
} from "@/lib/financeiro/metricasFinanceiras";
import type {
  FormaPagamento,
  StatusPedido,
  StatusPlanoAfiliado,
} from "@/types/dominio";

export const metadata = {
  title: "Financeiro e Planos — PedePeça Admin",
};

function extrairPrimeiro<T>(valor: T | T[] | null | undefined): T | null {
  if (!valor) return null;
  return Array.isArray(valor) ? (valor[0] ?? null) : valor;
}

export default async function PaginaFinanceiroAdmin() {
  const verificacao = await verificarAdministradorServidor();
  if (!verificacao.autorizado || !verificacao.permissoes.visualizar_pedidos) {
    return (
      <AcessoRestritoAdmin
        titulo="Financeiro e Planos restrito pelo perfil"
        descricao="Seu perfil não tem permissão para visualizar os indicadores financeiros e de pedidos."
      />
    );
  }

  const clienteSupabase = await criarClienteSupabaseServidor();

  const [{ data: pedidosBanco }, { data: afiliadosBanco }, { data: pecasBanco }] =
    await Promise.all([
      clienteSupabase
        .from("orders")
        .select(
          `
          id,
          supplier_id,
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
        .limit(500),
      clienteSupabase
        .from("suppliers")
        .select("id, name, city, plan_status, trial_ends_at, is_active, cdv_code")
        .order("name", { ascending: true })
        .limit(200),
      clienteSupabase
        .from("parts_catalog")
        .select(
          "cost_cents, price_cents, stock_quantity, reserved_quantity, min_stock_quantity"
        )
        .limit(1000),
    ]);

  const pedidos: PedidoFinanceiroItem[] = (pedidosBanco ?? []).map((p) => {
    const oficina = extrairPrimeiro(
      p.workshops as
        | { name?: string; city?: string }
        | Array<{ name?: string; city?: string }>
        | null
    );
    const loja = extrairPrimeiro(
      p.suppliers as
        | { name?: string; city?: string }
        | Array<{ name?: string; city?: string }>
        | null
    );
    const cotacao = extrairPrimeiro(
      p.quote_requests as
        | { part_description?: string }
        | Array<{ part_description?: string }>
        | null
    );

    return {
      id: Number(p.id),
      descricaoPeca: cotacao?.part_description ?? "Peça automotiva",
      nomeOficina: oficina?.name ?? "Oficina",
      cidadeOficina: oficina?.city ?? "—",
      afiliadoId: p.supplier_id,
      nomeLoja: loja?.name ?? "Loja Parceira",
      cidadeLoja: loja?.city ?? "—",
      precoCentavos: Number(p.price_cents ?? 0),
      metodoPagamento: p.payment_method as FormaPagamento,
      status: p.status as StatusPedido,
      criadoEm: p.created_at,
    };
  });

  const afiliados: AfiliadoPlanoFinanceiroItem[] = (afiliadosBanco ?? []).map(
    (s) => ({
      id: s.id,
      nome: s.name,
      cidade: s.city,
      statusPlano: s.plan_status as StatusPlanoAfiliado,
      fimTrialEm: s.trial_ends_at ?? null,
      ativo: Boolean(s.is_active),
      ehCdv: Boolean(s.cdv_code),
    })
  );

  const pecasErp = (pecasBanco ?? []).map((item) => ({
    custoCentavos: Number(item.cost_cents ?? 0),
    precoVendaCentavos: Number(item.price_cents ?? 0),
    saldoFisico: Number(item.stock_quantity ?? 1),
    saldoReservado: Number(item.reserved_quantity ?? 0),
    estoqueMinimo: Number(item.min_stock_quantity ?? 2),
  }));

  return (
    <PainelFinanceiro
      pedidos={pedidos}
      afiliados={afiliados}
      pecasErp={pecasErp}
      podeGerenciarPlanos={verificacao.permissoes.gerenciar_lojas_estoque}
    />
  );
}
