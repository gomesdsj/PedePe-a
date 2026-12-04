import { criarClienteSupabaseServidor } from "@/lib/supabase/clienteServidor";
import { verificarAdministradorServidor } from "@/lib/autenticacao/verificarAdministrador";
import { AcessoRestritoAdmin } from "@/app/admin/(protegido)/AcessoRestritoAdmin";
import {
  PainelFilasAtendimento,
  type ConversaNaFilaResumo,
  type UsuarioEquipeOpcao,
} from "@/app/admin/(protegido)/filas/PainelFilasAtendimento";
import type {
  CorFilaAtendimento,
  FilaAtendimentoItem,
  ModoDistribuicaoFila,
} from "@/lib/filas/regrasFilasNotificacoes";
import type {
  ChaveLinhaWhatsapp,
  OpcaoLinhaWhatsapp,
} from "@/lib/fluxos/tiposVinculoFluxo";
import {
  baileysTesteLocalPermitido,
  consultarStatusBaileysLocal,
} from "@/lib/whatsapp/baileysTesteLocal";

export const metadata = {
  title: "Filas de Atendimento — PedePeça Admin",
};

export default async function PaginaFilasAtendimentoAdmin() {
  const verificacao = await verificarAdministradorServidor();
  if (!verificacao.autorizado || !verificacao.permissoes.atender_whatsapp) {
    return (
      <AcessoRestritoAdmin
        titulo="Filas de Atendimento restritas pelo perfil"
        descricao="Seu perfil não tem permissão para configurar filas de atendimento e notificações."
      />
    );
  }

  const supabase = await criarClienteSupabaseServidor();
  const baileysHabilitado = baileysTesteLocalPermitido();

  const [
    { data: filasBanco, error: erroFilas },
    { data: membrosBanco, error: erroMembros },
    { data: usuariosBanco },
    { data: sessoesBanco },
    { data: canaisMeta },
    statusBaileys,
  ] = await Promise.all([
    supabase
      .from("service_queues")
      .select(
        "id, name, description, color, whatsapp_line_key, distribution_mode, is_default, is_active, created_at"
      )
      .order("is_default", { ascending: false })
      .order("created_at", { ascending: true }),
    supabase
      .from("service_queue_members")
      .select(
        "queue_id, admin_user_id, admin_email, admin_name, notify_on_new_order"
      ),
    supabase
      .from("admin_users")
      .select("user_id, email, full_name, role, is_active")
      .order("created_at", { ascending: true }),
    supabase
      .from("whatsapp_sessions")
      .select(
        "phone, queue_id, current_step, last_message_preview, bot_paused, updated_at, context"
      )
      .order("updated_at", { ascending: false })
      .limit(30),
    supabase
      .from("whatsapp_channels")
      .select(
        "environment, display_name, phone_display, is_active, last_check_status"
      ),
    baileysHabilitado ? consultarStatusBaileysLocal() : Promise.resolve(null),
  ]);

  const migracao0012Pendente = Boolean(erroFilas || erroMembros);

  const usuariosEquipe: UsuarioEquipeOpcao[] = (usuariosBanco ?? [])
    .filter((u) => u.is_active !== false)
    .map((u) => ({
      userId: u.user_id,
      email: u.email,
      nome: u.full_name?.trim() || u.email.split("@")[0] || "Usuário",
      perfil: u.role ?? "ATENDENTE",
      ehUsuarioLogado: u.user_id === verificacao.usuarioId,
    }));

  const opcoesLinhas: OpcaoLinhaWhatsapp[] = [
    {
      chave: "TODAS",
      rotulo: "Todas as linhas WhatsApp (Padrão)",
      detalhe: "Recebe pedidos de qualquer linha conectada",
      conectada: true,
      tipo: "TODAS",
    },
  ];

  if (baileysHabilitado) {
    const conectado = statusBaileys?.status === "CONECTADO";
    const num = statusBaileys?.numeroConectado;
    opcoesLinhas.push({
      chave: "BAILEYS_LOCAL",
      rotulo: num
        ? `Baileys Teste Local (+${num})`
        : "Baileys Teste Local (QR Code)",
      detalhe: conectado ? "Conectada agora" : "Aguardando QR em Canais",
      conectada: conectado,
      tipo: "BAILEYS",
    });
  }

  const canalTeste = (canaisMeta ?? []).find(
    (c) => c.environment === "TESTE_META"
  );
  opcoesLinhas.push({
    chave: "META:TESTE_META",
    rotulo: canalTeste
      ? `${canalTeste.display_name}${canalTeste.phone_display ? ` (${canalTeste.phone_display})` : ""}`
      : "Meta Oficial — Teste Gratuito",
    detalhe: canalTeste?.is_active ? "Ativo" : "Não configurado",
    conectada: Boolean(
      canalTeste?.is_active && canalTeste.last_check_status === "CONECTADO"
    ),
    tipo: "META",
  });

  const canalProd = (canaisMeta ?? []).find(
    (c) => c.environment === "PRODUCAO"
  );
  opcoesLinhas.push({
    chave: "META:PRODUCAO",
    rotulo: canalProd
      ? `${canalProd.display_name}${canalProd.phone_display ? ` (${canalProd.phone_display})` : ""}`
      : "Meta Oficial — Produção",
    detalhe: canalProd?.is_active ? "Ativo" : "Não configurado",
    conectada: Boolean(
      canalProd?.is_active && canalProd.last_check_status === "CONECTADO"
    ),
    tipo: "META",
  });

  const contagemConversasPorFila = new Map<string, number>();
  for (const s of sessoesBanco ?? []) {
    if (s.queue_id) {
      contagemConversasPorFila.set(
        s.queue_id,
        (contagemConversasPorFila.get(s.queue_id) ?? 0) + 1
      );
    }
  }

  const filas: FilaAtendimentoItem[] = (!erroFilas && filasBanco ? filasBanco : []).map(
    (f) => {
      const membrosDaFila = (!erroMembros && membrosBanco ? membrosBanco : [])
        .filter((m) => m.queue_id === f.id)
        .map((m) => ({
          adminUserId: m.admin_user_id,
          email: m.admin_email,
          nome: m.admin_name || m.admin_email.split("@")[0] || "Atendente",
          notificarNovoPedido: m.notify_on_new_order !== false,
        }));

      return {
        id: f.id,
        nome: f.name,
        descricao: f.description ?? "",
        cor: (f.color as CorFilaAtendimento) ?? "LARANJA",
        chaveLinhaWhatsapp:
          (f.whatsapp_line_key as ChaveLinhaWhatsapp) ?? "TODAS",
        modoDistribuicao:
          (f.distribution_mode as ModoDistribuicaoFila) ?? "TODOS_DA_FILA",
        padrao: Boolean(f.is_default),
        ativa: Boolean(f.is_active),
        membros: membrosDaFila,
        conversasNaFila: contagemConversasPorFila.get(f.id) ?? 0,
      };
    }
  );

  const mapaNomeFila = new Map(filas.map((f) => [f.id, f.nome]));
  const conversasRecentes: ConversaNaFilaResumo[] = (sessoesBanco ?? [])
    .slice(0, 12)
    .map((s) => {
      const ctx =
        s.context && typeof s.context === "object"
          ? (s.context as Record<string, unknown>)
          : {};
      const nomePerfil =
        typeof ctx.nomePerfilWhatsapp === "string" &&
        ctx.nomePerfilWhatsapp.trim()
          ? ctx.nomePerfilWhatsapp.trim()
          : s.phone;
      return {
        telefone: s.phone,
        nomeCliente: nomePerfil,
        nomeFila: s.queue_id ? (mapaNomeFila.get(s.queue_id) ?? "Fila") : null,
        etapaAtual: s.current_step ?? "ATENDIMENTO",
        preview: s.last_message_preview ?? "Sem prévia",
        botPausado: Boolean(s.bot_paused),
        atualizadoEm: s.updated_at,
      };
    });

  return (
    <PainelFilasAtendimento
      usuarioLogadoId={verificacao.usuarioId}
      usuarioLogadoEmail={verificacao.email}
      filas={filas}
      usuariosEquipe={usuariosEquipe}
      opcoesLinhas={opcoesLinhas}
      conversasRecentes={conversasRecentes}
      migracao0012Pendente={migracao0012Pendente}
    />
  );
}
