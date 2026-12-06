import { criarClienteSupabaseServidor } from "@/lib/supabase/clienteServidor";
import { verificarAdministradorServidor } from "@/lib/autenticacao/verificarAdministrador";
import { AcessoRestritoAdmin } from "@/app/admin/(protegido)/AcessoRestritoAdmin";
import { PainelPedidosCotacoes } from "@/app/admin/(protegido)/pedidos/PainelPedidosCotacoes";
import { calcularSaldoDisponivelPeca } from "@/lib/erp/regrasErpPecas";
import type {
  CotacaoDetalhadaAdmin,
  OpcaoAfiliadoSelect,
  OpcaoOficinaSelect,
  OpcaoPecaErpSelect,
  PedidoDetalhadoAdmin,
} from "@/lib/pedidos/regrasPedidosCotacoes";
import type {
  CondicaoDesejada,
  CondicaoPeca,
  FormaPagamento,
  StatusCotacao,
  StatusPedido,
} from "@/types/dominio";

export const metadata = {
  title: "Pedidos e Cotações — PedePeça Admin",
};

function extrairPrimeiro<T>(valor: T | T[] | null | undefined): T | null {
  if (!valor) return null;
  return Array.isArray(valor) ? (valor[0] ?? null) : valor;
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

  const [
    { data: pedidosBanco },
    { data: cotacoesBanco },
    { data: oficinasBanco },
    { data: afiliadosBanco },
    { data: pecasBanco },
  ] = await Promise.all([
    clienteSupabase
      .from("orders")
      .select(
        `
        id,
        quote_request_id,
        workshop_id,
        supplier_id,
        price_cents,
        payment_method,
        status,
        created_at,
        workshops ( name, city, phone ),
        suppliers ( name, city ),
        quote_requests ( part_description )
      `
      )
      .order("created_at", { ascending: false })
      .limit(80),
    clienteSupabase
      .from("quote_requests")
      .select(
        `
        id,
        workshop_id,
        part_description,
        car_brand,
        desired_condition,
        status,
        expires_at,
        created_at,
        workshops ( name, city, phone ),
        quote_offers (
          id,
          supplier_id,
          condition,
          price_cents,
          delivery_minutes,
          rank_position,
          notes,
          created_at,
          suppliers ( name, city, cdv_code )
        ),
        quote_dispatches (
          id,
          supplier_id,
          match_score,
          status,
          suppliers ( name )
        )
      `
      )
      .order("created_at", { ascending: false })
      .limit(50),
    clienteSupabase
      .from("workshops")
      .select("id, name, city, phone")
      .eq("is_active", true)
      .order("name", { ascending: true })
      .limit(200),
    clienteSupabase
      .from("suppliers")
      .select("id, name, city, cdv_code, is_active")
      .order("name", { ascending: true })
      .limit(200),
    clienteSupabase
      .from("parts_catalog")
      .select(
        "id, supplier_id, name, condition, price_cents, delivery_minutes, stock_quantity, reserved_quantity, car_brand, suppliers ( name )"
      )
      .eq("in_stock", true)
      .order("name", { ascending: true })
      .limit(120),
  ]);

  const pedidos: PedidoDetalhadoAdmin[] = (pedidosBanco ?? []).map((p) => {
    const oficina = extrairPrimeiro(
      p.workshops as
        | { name?: string; city?: string; phone?: string }
        | Array<{ name?: string; city?: string; phone?: string }>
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
      cotacaoId: p.quote_request_id,
      descricaoPeca: cotacao?.part_description ?? "Peça cotada",
      oficinaId: p.workshop_id,
      nomeOficina: oficina?.name ?? "Oficina",
      cidadeOficina: oficina?.city ?? "—",
      telefoneOficina: oficina?.phone ?? "",
      afiliadoId: p.supplier_id,
      nomeLoja: loja?.name ?? "Loja Parceira",
      cidadeLoja: loja?.city ?? "—",
      precoCentavos: Number(p.price_cents ?? 0),
      metodoPagamento: p.payment_method as FormaPagamento,
      status: p.status as StatusPedido,
      criadoEm: p.created_at,
    };
  });

  const cotacoes: CotacaoDetalhadaAdmin[] = (cotacoesBanco ?? []).map((c) => {
    const oficina = extrairPrimeiro(
      c.workshops as
        | { name?: string; city?: string; phone?: string }
        | Array<{ name?: string; city?: string; phone?: string }>
        | null
    );
    const ofertasBrutas = Array.isArray(c.quote_offers) ? c.quote_offers : [];
    const disparosBrutos = Array.isArray(c.quote_dispatches)
      ? c.quote_dispatches
      : [];

    return {
      id: c.id,
      oficinaId: c.workshop_id,
      nomeOficina: oficina?.name ?? "Oficina",
      cidadeOficina: oficina?.city ?? "—",
      telefoneOficina: oficina?.phone ?? "",
      descricaoPeca: c.part_description,
      marcaVeiculo: c.car_brand ?? null,
      condicaoDesejada: c.desired_condition as CondicaoDesejada,
      status: c.status as StatusCotacao,
      expiraEm: c.expires_at,
      criadoEm: c.created_at,
      ofertas: ofertasBrutas.map((o) => {
        const sup = extrairPrimeiro(
          o.suppliers as
            | { name?: string; city?: string; cdv_code?: string | null }
            | Array<{ name?: string; city?: string; cdv_code?: string | null }>
            | null
        );
        return {
          id: o.id,
          afiliadoId: o.supplier_id,
          nomeLoja: sup?.name ?? "Loja Parceira",
          cidadeLoja: sup?.city ?? "—",
          ehCdv: Boolean(sup?.cdv_code),
          condicao: o.condition as CondicaoPeca,
          precoCentavos: Number(o.price_cents ?? 0),
          prazoEntregaMinutos: Number(o.delivery_minutes ?? 0),
          posicaoRanking: o.rank_position ? Number(o.rank_position) : null,
          observacoes: o.notes ?? null,
          criadoEm: o.created_at,
        };
      }),
      disparos: disparosBrutos.map((d) => {
        const sup = extrairPrimeiro(
          d.suppliers as { name?: string } | Array<{ name?: string }> | null
        );
        return {
          id: d.id,
          afiliadoId: d.supplier_id,
          nomeLoja: sup?.name ?? "Loja",
          pontuacaoAfinidade: Number(d.match_score ?? 0),
          status: d.status,
        };
      }),
    };
  });

  const oficinas: OpcaoOficinaSelect[] = (oficinasBanco ?? []).map((w) => ({
    id: w.id,
    nome: w.name,
    cidade: w.city,
    telefone: w.phone,
  }));

  const afiliados: OpcaoAfiliadoSelect[] = (afiliadosBanco ?? []).map((s) => ({
    id: s.id,
    nome: s.name,
    cidade: s.city,
    ehCdv: Boolean(s.cdv_code),
    ativo: Boolean(s.is_active),
  }));

  const pecasErp: OpcaoPecaErpSelect[] = (pecasBanco ?? []).map((p) => {
    const sup = extrairPrimeiro(
      p.suppliers as { name?: string } | Array<{ name?: string }> | null
    );
    return {
      id: p.id,
      afiliadoId: p.supplier_id,
      nomeLoja: sup?.name ?? "Loja",
      nome: p.name,
      condicao: p.condition as CondicaoPeca,
      precoCentavos: Number(p.price_cents ?? 0),
      prazoEntregaMinutos: Number(p.delivery_minutes ?? 60),
      saldoDisponivel: calcularSaldoDisponivelPeca(
        Number(p.stock_quantity ?? 1),
        Number(p.reserved_quantity ?? 0)
      ),
      marcaCarro: p.car_brand ?? null,
    };
  });

  return (
    <PainelPedidosCotacoes
      cotacoesIniciais={cotacoes}
      pedidosIniciais={pedidos}
      oficinas={oficinas}
      afiliados={afiliados}
      pecasErp={pecasErp}
      podeAbrirWhatsapp={verificacao.permissoes.atender_whatsapp}
      podeBaixarEstoqueErp={verificacao.permissoes.gerenciar_lojas_estoque}
    />
  );
}
