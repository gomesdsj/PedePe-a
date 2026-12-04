import { criarClienteSupabaseAdministrador } from "@/lib/supabase/clienteAdministrador";
import type { ChaveLinhaWhatsapp } from "@/lib/fluxos/tiposVinculoFluxo";
import {
  definirDestinatariosNotificacaoFila,
  selecionarFilaParaLinha,
  type ModoDistribuicaoFila,
  type TipoNotificacaoFila,
} from "@/lib/filas/regrasFilasNotificacoes";

export interface ResultadoDespachoFila {
  notificados: number;
  filaId: string | null;
  nomeFila: string | null;
}

/**
 * Encaminha uma nova mensagem/pedido recebido do WhatsApp para a Fila de Atendimento
 * correspondente e cria notificações em tempo real para os usuários vinculados à fila.
 */
export async function enfileirarENotificarPedidoWhatsapp(parametros: {
  telefone: string;
  nomeCliente: string;
  resumoMensagem: string;
  chaveLinhaRecebida: Exclude<ChaveLinhaWhatsapp, "TODAS">;
  tipo?: TipoNotificacaoFila;
  filaForcadaId?: string | null;
  orderId?: string | null;
}): Promise<ResultadoDespachoFila> {
  const {
    telefone,
    nomeCliente,
    resumoMensagem,
    chaveLinhaRecebida,
    tipo = "NOVO_PEDIDO_FILA",
    filaForcadaId,
    orderId = null,
  } = parametros;

  let supabaseAdmin;
  try {
    supabaseAdmin = criarClienteSupabaseAdministrador();
  } catch {
    return { notificados: 0, filaId: null, nomeFila: null };
  }

  try {
    // 1. Carrega filas ativas
    const { data: filasBanco, error: erroFilas } = await supabaseAdmin
      .from("service_queues")
      .select(
        "id, name, whatsapp_line_key, distribution_mode, is_default, is_active, last_assigned_index"
      )
      .eq("is_active", true)
      .order("is_default", { ascending: false })
      .order("created_at", { ascending: true });

    if (erroFilas || !filasBanco || filasBanco.length === 0) {
      return { notificados: 0, filaId: null, nomeFila: null };
    }

    const filasMapeadas = filasBanco.map((f) => ({
      id: f.id,
      nome: f.name,
      chaveLinhaWhatsapp: (f.whatsapp_line_key as ChaveLinhaWhatsapp) ?? "TODAS",
      modoDistribuicao:
        (f.distribution_mode as ModoDistribuicaoFila) ?? "TODOS_DA_FILA",
      padrao: Boolean(f.is_default),
      ativa: Boolean(f.is_active),
      ultimoIndiceRodizio: Number(f.last_assigned_index ?? 0),
    }));

    const filaEscolhida = filaForcadaId
      ? (filasMapeadas.find((f) => f.id === filaForcadaId) ??
        selecionarFilaParaLinha(filasMapeadas, chaveLinhaRecebida))
      : selecionarFilaParaLinha(filasMapeadas, chaveLinhaRecebida);

    if (!filaEscolhida) {
      return { notificados: 0, filaId: null, nomeFila: null };
    }

    // 2. Carrega membros da fila que estejam ativos em admin_users
    const [{ data: membrosBanco }, { data: adminsAtivos }] = await Promise.all([
      supabaseAdmin
        .from("service_queue_members")
        .select("admin_user_id, admin_email, admin_name, notify_on_new_order")
        .eq("queue_id", filaEscolhida.id)
        .order("created_at", { ascending: true }),
      supabaseAdmin
        .from("admin_users")
        .select("user_id, email, is_active")
        .eq("is_active", true),
    ]);

    const mapaAdminsAtivos = new Set(
      (adminsAtivos ?? []).map((a) => a.user_id)
    );

    const membrosElegiveis = (membrosBanco ?? [])
      .filter((m) => mapaAdminsAtivos.has(m.admin_user_id))
      .map((m) => ({
        adminUserId: m.admin_user_id,
        email: m.admin_email,
        nome: m.admin_name ?? m.admin_email,
        notificarNovoPedido: m.notify_on_new_order !== false,
      }));

    const { destinatarios, proximoIndiceRodizio, atendenteSugerido } =
      definirDestinatariosNotificacaoFila({
        membros: membrosElegiveis,
        modoDistribuicao: filaEscolhida.modoDistribuicao,
        ultimoIndiceRodizio: filaEscolhida.ultimoIndiceRodizio,
      });

    // 3. Vincula a conversa à fila em whatsapp_sessions (ignora erro se coluna 0012 pendente)
    await supabaseAdmin
      .from("whatsapp_sessions")
      .update({
        queue_id: filaEscolhida.id,
        ...(atendenteSugerido
          ? { assigned_admin_email: atendenteSugerido.email }
          : {}),
      })
      .eq("phone", telefone);

    if (destinatarios.length === 0) {
      return {
        notificados: 0,
        filaId: filaEscolhida.id,
        nomeFila: filaEscolhida.nome,
      };
    }

    if (
      filaEscolhida.modoDistribuicao === "RODIZIO" &&
      proximoIndiceRodizio !== filaEscolhida.ultimoIndiceRodizio
    ) {
      await supabaseAdmin
        .from("service_queues")
        .update({ last_assigned_index: proximoIndiceRodizio })
        .eq("id", filaEscolhida.id);
    }

    const prefixoTitulo =
      tipo === "TRANSBORDO_HUMANO"
        ? "Atendimento humano solicitado"
        : tipo === "NOVA_MENSAGEM_FILA"
          ? "Nova mensagem na fila"
          : "Novo pedido na fila";

    const titulo = `${prefixoTitulo}: ${nomeCliente}`;
    const mensagem = resumoMensagem.trim().slice(0, 220) || "Nova interação recebida no WhatsApp.";
    const urlAcao = `/admin?conversa=${encodeURIComponent(telefone)}`;

    const linhasNotificacao = destinatarios.map((dest) => ({
      recipient_user_id: dest.adminUserId,
      recipient_email: dest.email,
      queue_id: filaEscolhida.id,
      queue_name: filaEscolhida.nome,
      phone: telefone,
      order_id: orderId,
      notification_type: tipo,
      title: titulo,
      message: mensagem,
      action_url: urlAcao,
      is_read: false,
    }));

    const { error: erroNotif } = await supabaseAdmin
      .from("user_notifications")
      .insert(linhasNotificacao);

    if (erroNotif) {
      return {
        notificados: 0,
        filaId: filaEscolhida.id,
        nomeFila: filaEscolhida.nome,
      };
    }

    return {
      notificados: linhasNotificacao.length,
      filaId: filaEscolhida.id,
      nomeFila: filaEscolhida.nome,
    };
  } catch {
    return { notificados: 0, filaId: null, nomeFila: null };
  }
}
