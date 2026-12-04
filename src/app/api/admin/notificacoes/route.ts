import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { criarClienteSupabaseServidor } from "@/lib/supabase/clienteServidor";
import { verificarAdministradorServidor } from "@/lib/autenticacao/verificarAdministrador";
import type {
  NotificacaoUsuarioItem,
  TipoNotificacaoFila,
} from "@/lib/filas/regrasFilasNotificacoes";

export async function GET() {
  const verificacao = await verificarAdministradorServidor();
  if (!verificacao.autorizado) {
    return NextResponse.json(
      { erro: "Não autorizado." },
      { status: 401 }
    );
  }

  const supabase = await criarClienteSupabaseServidor();
  const { data, error } = await supabase
    .from("user_notifications")
    .select(
      "id, queue_id, queue_name, phone, notification_type, title, message, action_url, is_read, created_at"
    )
    .eq("recipient_user_id", verificacao.usuarioId)
    .order("created_at", { ascending: false })
    .limit(20);

  if (error) {
    return NextResponse.json({
      migracaoPendente: true,
      naoLidas: 0,
      notificacoes: [],
    });
  }

  const notificacoes: NotificacaoUsuarioItem[] = (data ?? []).map((n) => ({
    id: n.id,
    filaId: n.queue_id ?? null,
    nomeFila: n.queue_name ?? null,
    telefone: n.phone ?? null,
    tipo: (n.notification_type as TipoNotificacaoFila) ?? "NOVO_PEDIDO_FILA",
    titulo: n.title,
    mensagem: n.message,
    urlAcao: n.action_url || "/admin",
    lida: Boolean(n.is_read),
    criadaEm: n.created_at,
  }));

  const naoLidas = notificacoes.filter((n) => !n.lida).length;

  return NextResponse.json({
    migracaoPendente: false,
    naoLidas,
    notificacoes,
  });
}

const esquemaMarcarLida = z.object({
  notificacaoId: z.string().uuid().optional(),
  marcarTodas: z.boolean().optional(),
});

export async function PATCH(requisicao: NextRequest) {
  const verificacao = await verificarAdministradorServidor();
  if (!verificacao.autorizado) {
    return NextResponse.json(
      { erro: "Não autorizado." },
      { status: 401 }
    );
  }

  let corpo: unknown;
  try {
    corpo = await requisicao.json();
  } catch {
    return NextResponse.json({ erro: "JSON inválido." }, { status: 400 });
  }

  const validacao = esquemaMarcarLida.safeParse(corpo);
  if (!validacao.success) {
    return NextResponse.json({ erro: "Parâmetros inválidos." }, { status: 400 });
  }

  const supabase = await criarClienteSupabaseServidor();
  const agora = new Date().toISOString();

  if (validacao.data.marcarTodas) {
    await supabase
      .from("user_notifications")
      .update({ is_read: true, read_at: agora })
      .eq("recipient_user_id", verificacao.usuarioId)
      .eq("is_read", false);
  } else if (validacao.data.notificacaoId) {
    await supabase
      .from("user_notifications")
      .update({ is_read: true, read_at: agora })
      .eq("id", validacao.data.notificacaoId)
      .eq("recipient_user_id", verificacao.usuarioId);
  }

  return NextResponse.json({ sucesso: true });
}
