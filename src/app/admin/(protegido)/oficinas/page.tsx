import { criarClienteSupabaseServidor } from "@/lib/supabase/clienteServidor";
import { verificarAdministradorServidor } from "@/lib/autenticacao/verificarAdministrador";
import { AcessoRestritoAdmin } from "@/app/admin/(protegido)/AcessoRestritoAdmin";
import { PainelOficinas } from "@/app/admin/(protegido)/oficinas/PainelOficinas";
import { formatarTelefoneLegivel } from "@/lib/whatsapp/tiposAtendimento";
import type { OficinaCadastradaItem } from "@/lib/oficinas/regrasOficinas";

export const metadata = {
  title: "Oficinas e Funilarias — PedePeça Admin",
};

export default async function PaginaOficinasAdmin() {
  const verificacao = await verificarAdministradorServidor();
  if (!verificacao.autorizado || !verificacao.permissoes.visualizar_pedidos) {
    return (
      <AcessoRestritoAdmin
        titulo="Oficinas e Funilarias restrito pelo perfil"
        descricao="Seu perfil não tem permissão para visualizar ou gerenciar o cadastro de oficinas compradoras."
      />
    );
  }

  const clienteSupabase = await criarClienteSupabaseServidor();

  const [{ data: oficinasBanco }, { data: cotacoesBanco }, { data: pedidosBanco }] =
    await Promise.all([
      clienteSupabase
        .from("workshops")
        .select("id, name, phone, city, region, address, is_active, created_at, updated_at")
        .order("created_at", { ascending: false })
        .limit(200),
      clienteSupabase.from("quote_requests").select("workshop_id"),
      clienteSupabase
        .from("orders")
        .select("workshop_id, price_cents, status"),
    ]);

  const cotacoesPorOficina = new Map<string, number>();
  for (const c of cotacoesBanco ?? []) {
    cotacoesPorOficina.set(
      c.workshop_id,
      (cotacoesPorOficina.get(c.workshop_id) ?? 0) + 1
    );
  }

  const pedidosPorOficina = new Map<string, { qtd: number; valorCentavos: number }>();
  for (const p of pedidosBanco ?? []) {
    if (p.status === "CANCELED") continue;
    const atual = pedidosPorOficina.get(p.workshop_id) ?? {
      qtd: 0,
      valorCentavos: 0,
    };
    atual.qtd += 1;
    atual.valorCentavos += Number(p.price_cents ?? 0);
    pedidosPorOficina.set(p.workshop_id, atual);
  }

  const oficinas: OficinaCadastradaItem[] = (oficinasBanco ?? []).map((w) => {
    const resumoPedidos = pedidosPorOficina.get(w.id);
    return {
      id: w.id,
      nome: w.name,
      telefone: w.phone,
      telefoneExibicao: formatarTelefoneLegivel(w.phone),
      cidade: w.city,
      regiao: w.region ?? null,
      endereco: w.address ?? null,
      ativo: Boolean(w.is_active),
      criadoEm: w.created_at,
      atualizadoEm: w.updated_at,
      totalCotacoes: cotacoesPorOficina.get(w.id) ?? 0,
      totalPedidos: resumoPedidos?.qtd ?? 0,
      valorTotalPedidosCentavos: resumoPedidos?.valorCentavos ?? 0,
    };
  });

  return (
    <PainelOficinas
      oficinasIniciais={oficinas}
      podeAbrirWhatsapp={verificacao.permissoes.atender_whatsapp}
    />
  );
}
