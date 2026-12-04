import { criarClienteSupabaseServidor } from "@/lib/supabase/clienteServidor";
import { verificarAdministradorServidor } from "@/lib/autenticacao/verificarAdministrador";
import { AcessoRestritoAdmin } from "@/app/admin/(protegido)/AcessoRestritoAdmin";
import { PainelErpPecas } from "@/app/admin/(protegido)/erp-pecas/PainelErpPecas";
import type {
  CategoriaPecaErp,
  MovimentacaoEstoqueItem,
  PecaErpItem,
  TipoMovimentacaoEstoque,
  UnidadePecaErp,
} from "@/lib/erp/regrasErpPecas";
import type { CondicaoPeca } from "@/types/dominio";

export const metadata = {
  title: "ERP de Peças e Estoque — PedePeça Admin",
};

interface RelacaoLoja {
  name?: string | null;
  city?: string | null;
}

interface RelacaoPeca {
  name?: string | null;
  external_sku?: string | null;
}

function extrairUnico<T>(valor: T | T[] | null | undefined): T | null {
  if (!valor) return null;
  return Array.isArray(valor) ? (valor[0] ?? null) : valor;
}

export default async function PaginaErpPecasAdmin() {
  const verificacao = await verificarAdministradorServidor();
  if (
    !verificacao.autorizado ||
    !verificacao.permissoes.gerenciar_lojas_estoque
  ) {
    return (
      <AcessoRestritoAdmin
        titulo="ERP de Peças restrito pelo perfil"
        descricao="Seu perfil não tem permissão para acessar o cadastro técnico, saldos e movimentações de estoque do ERP."
      />
    );
  }

  const supabase = await criarClienteSupabaseServidor();

  const [
    { data: lojasBanco },
    { data: pecasErpBanco, error: erroPecasErp },
    { data: movsBanco, error: erroMovs },
  ] = await Promise.all([
    supabase
      .from("suppliers")
      .select("id, name, city, cdv_code")
      .order("name", { ascending: true }),
    supabase
      .from("parts_catalog")
      .select(
        `
        id,
        supplier_id,
        external_sku,
        name,
        oem_code,
        barcode_ean,
        ncm_code,
        category,
        car_brand,
        vehicle_model,
        vehicle_year_from,
        vehicle_year_to,
        location_bin,
        condition,
        cost_cents,
        price_cents,
        stock_quantity,
        reserved_quantity,
        min_stock_quantity,
        unit,
        delivery_minutes,
        in_stock,
        image_url,
        notes,
        suppliers ( name, city )
      `
      )
      .order("updated_at", { ascending: false })
      .limit(250),
    supabase
      .from("stock_movements")
      .select(
        `
        id,
        part_id,
        movement_type,
        quantity,
        previous_quantity,
        new_quantity,
        unit_cost_cents,
        unit_price_cents,
        reference_code,
        reason,
        created_by_email,
        created_at,
        parts_catalog ( name, external_sku ),
        suppliers ( name )
      `
      )
      .order("created_at", { ascending: false })
      .limit(80),
  ]);

  const migracaoPendente = Boolean(erroPecasErp || erroMovs);

  const lojas = (lojasBanco ?? []).map((l) => ({
    id: l.id,
    nome: l.name,
    cidade: l.city,
    codigoCdv: l.cdv_code ?? null,
  }));

  let pecas: PecaErpItem[] = [];

  if (!erroPecasErp && pecasErpBanco) {
    pecas = pecasErpBanco.map((item) => {
      const loja = extrairUnico(
        item.suppliers as RelacaoLoja | RelacaoLoja[] | null
      );
      return {
        id: item.id,
        afiliadoId: item.supplier_id,
        nomeLoja: loja?.name ?? "Loja Parceira",
        cidadeLoja: loja?.city ?? "—",
        skuExterno: item.external_sku ?? null,
        nome: item.name,
        codigoOem: item.oem_code ?? null,
        codigoEan: item.barcode_ean ?? null,
        codigoNcm: item.ncm_code ?? null,
        categoria: (item.category as CategoriaPecaErp) ?? "GERAL",
        marcaCarro: item.car_brand ?? null,
        modeloVeiculo: item.vehicle_model ?? null,
        anoInicio:
          typeof item.vehicle_year_from === "number"
            ? item.vehicle_year_from
            : null,
        anoFim:
          typeof item.vehicle_year_to === "number"
            ? item.vehicle_year_to
            : null,
        localizacaoPrateleira: item.location_bin ?? null,
        condicao: item.condition as CondicaoPeca,
        custoCentavos: Number(item.cost_cents ?? 0),
        precoVendaCentavos: Number(item.price_cents ?? 0),
        saldoFisico: Number(item.stock_quantity ?? (item.in_stock ? 1 : 0)),
        saldoReservado: Number(item.reserved_quantity ?? 0),
        estoqueMinimo: Number(item.min_stock_quantity ?? 2),
        unidade: (item.unit as UnidadePecaErp) ?? "UN",
        prazoEntregaMinutos: Number(item.delivery_minutes ?? 60),
        emEstoque: Boolean(item.in_stock),
        fotoUrl: item.image_url ?? null,
        observacoes: item.notes ?? null,
      };
    });
  } else {
    // Fallback seguro caso a migração 0010 ainda não tenha sido executada no Supabase
    const { data: pecasLegado } = await supabase
      .from("parts_catalog")
      .select(
        `
        id,
        supplier_id,
        external_sku,
        name,
        oem_code,
        car_brand,
        condition,
        price_cents,
        delivery_minutes,
        in_stock,
        image_url,
        suppliers ( name, city )
      `
      )
      .order("updated_at", { ascending: false })
      .limit(200);

    pecas = (pecasLegado ?? []).map((item) => {
      const loja = extrairUnico(
        item.suppliers as RelacaoLoja | RelacaoLoja[] | null
      );
      return {
        id: item.id,
        afiliadoId: item.supplier_id,
        nomeLoja: loja?.name ?? "Loja Parceira",
        cidadeLoja: loja?.city ?? "—",
        skuExterno: item.external_sku ?? null,
        nome: item.name,
        codigoOem: item.oem_code ?? null,
        codigoEan: null,
        codigoNcm: null,
        categoria: "GERAL",
        marcaCarro: item.car_brand ?? null,
        modeloVeiculo: null,
        anoInicio: null,
        anoFim: null,
        localizacaoPrateleira: null,
        condicao: item.condition as CondicaoPeca,
        custoCentavos: 0,
        precoVendaCentavos: Number(item.price_cents ?? 0),
        saldoFisico: item.in_stock ? 1 : 0,
        saldoReservado: 0,
        estoqueMinimo: 2,
        unidade: "UN",
        prazoEntregaMinutos: Number(item.delivery_minutes ?? 60),
        emEstoque: Boolean(item.in_stock),
        fotoUrl: item.image_url ?? null,
        observacoes: null,
      };
    });
  }

  const movimentacoes: MovimentacaoEstoqueItem[] = (
    !erroMovs && movsBanco ? movsBanco : []
  ).map((m) => {
    const pecaRel = extrairUnico(
      m.parts_catalog as RelacaoPeca | RelacaoPeca[] | null
    );
    const lojaRel = extrairUnico(
      m.suppliers as RelacaoLoja | RelacaoLoja[] | null
    );
    return {
      id: m.id,
      pecaId: m.part_id,
      nomePeca: pecaRel?.name ?? "Peça removida",
      skuPeca: pecaRel?.external_sku ?? null,
      nomeLoja: lojaRel?.name ?? "—",
      tipo: m.movement_type as TipoMovimentacaoEstoque,
      quantidade: Number(m.quantity ?? 0),
      saldoAnterior: Number(m.previous_quantity ?? 0),
      saldoNovo: Number(m.new_quantity ?? 0),
      custoUnitarioCentavos:
        typeof m.unit_cost_cents === "number" ? m.unit_cost_cents : null,
      precoUnitarioCentavos:
        typeof m.unit_price_cents === "number" ? m.unit_price_cents : null,
      codigoReferencia: m.reference_code ?? null,
      motivo: m.reason,
      responsavelEmail: m.created_by_email ?? null,
      criadoEm: m.created_at,
    };
  });

  return (
    <PainelErpPecas
      lojas={lojas}
      pecas={pecas}
      movimentacoes={movimentacoes}
      migracaoPendente={migracaoPendente}
    />
  );
}
