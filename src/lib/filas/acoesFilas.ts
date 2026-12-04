"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { criarClienteSupabaseServidor } from "@/lib/supabase/clienteServidor";
import { verificarPermissaoAdminServidor } from "@/lib/autenticacao/verificarAdministrador";
import { esquemaSalvarFilaAtendimento } from "@/lib/filas/regrasFilasNotificacoes";

export interface ResultadoAcaoFila {
  sucesso: boolean;
  mensagem: string;
}

export async function salvarFilaAtendimentoAdmin(
  _estadoAnterior: ResultadoAcaoFila | null,
  dadosFormulario: FormData
): Promise<ResultadoAcaoFila> {
  const permissao = await verificarPermissaoAdminServidor("atender_whatsapp");
  if (!permissao.permitido) {
    return { sucesso: false, mensagem: permissao.mensagem };
  }

  const idBruto = String(dadosFormulario.get("id") ?? "").trim();
  const membrosBrutos = dadosFormulario
    .getAll("membrosIds")
    .map((v) => String(v).trim())
    .filter(Boolean);

  const validacao = esquemaSalvarFilaAtendimento.safeParse({
    id: idBruto || undefined,
    nome: String(dadosFormulario.get("nome") ?? ""),
    descricao: String(dadosFormulario.get("descricao") ?? ""),
    cor: String(dadosFormulario.get("cor") ?? "LARANJA"),
    chaveLinhaWhatsapp: String(
      dadosFormulario.get("chaveLinhaWhatsapp") ?? "TODAS"
    ),
    modoDistribuicao: String(
      dadosFormulario.get("modoDistribuicao") ?? "TODOS_DA_FILA"
    ),
    padrao: dadosFormulario.get("padrao") === "on",
    ativa: dadosFormulario.get("ativa") === "on",
    membrosIds: Array.from(new Set(membrosBrutos)),
  });

  if (!validacao.success) {
    return {
      sucesso: false,
      mensagem:
        validacao.error.issues[0]?.message ??
        "Verifique o nome da fila e selecione ao menos 1 usuário.",
    };
  }

  const dados = validacao.data;
  const supabase = await criarClienteSupabaseServidor();

  // Carrega dados dos usuários selecionados para validar existência
  const { data: usuariosValidos } = await supabase
    .from("admin_users")
    .select("user_id, email, full_name, is_active")
    .in("user_id", dados.membrosIds)
    .eq("is_active", true);

  if (!usuariosValidos || usuariosValidos.length === 0) {
    return {
      sucesso: false,
      mensagem:
        "Nenhum dos usuários selecionados está ativo na equipe. Verifique em Usuários e Permissões.",
    };
  }

  if (dados.padrao) {
    await supabase
      .from("service_queues")
      .update({ is_default: false })
      .neq("id", dados.id ?? "00000000-0000-0000-0000-000000000000");
  }

  let filaId = dados.id;

  if (filaId) {
    const { error } = await supabase
      .from("service_queues")
      .update({
        name: dados.nome,
        description: dados.descricao || null,
        color: dados.cor,
        whatsapp_line_key: dados.chaveLinhaWhatsapp,
        distribution_mode: dados.modoDistribuicao,
        is_default: dados.padrao,
        is_active: dados.ativa,
      })
      .eq("id", filaId);

    if (error) {
      return {
        sucesso: false,
        mensagem:
          "Erro ao atualizar fila. Confirme se a migração 0012_filas_atendimento_e_notificacoes.sql foi rodada no Supabase.",
      };
    }
  } else {
    const { data: criada, error } = await supabase
      .from("service_queues")
      .insert({
        name: dados.nome,
        description: dados.descricao || null,
        color: dados.cor,
        whatsapp_line_key: dados.chaveLinhaWhatsapp,
        distribution_mode: dados.modoDistribuicao,
        is_default: dados.padrao,
        is_active: dados.ativa,
      })
      .select("id")
      .single();

    if (error || !criada) {
      return {
        sucesso: false,
        mensagem:
          "Não foi possível criar a fila. Rode a migração 0012_filas_atendimento_e_notificacoes.sql no SQL Editor do Supabase.",
      };
    }
    filaId = criada.id;
  }

  // Sincroniza membros (substitui a lista da fila pela nova seleção)
  await supabase.from("service_queue_members").delete().eq("queue_id", filaId);

  const linhasMembros = usuariosValidos.map((u) => ({
    queue_id: filaId!,
    admin_user_id: u.user_id,
    admin_email: u.email,
    admin_name: u.full_name || u.email.split("@")[0],
    notify_on_new_order: true,
  }));

  const { error: erroMembros } = await supabase
    .from("service_queue_members")
    .insert(linhasMembros);

  if (erroMembros) {
    return {
      sucesso: false,
      mensagem: "Fila salva, mas houve erro ao vincular os usuários selecionados.",
    };
  }

  revalidatePath("/admin/filas");
  revalidatePath("/admin");

  return {
    sucesso: true,
    mensagem: `Fila "${dados.nome}" salva com ${linhasMembros.length} usuário(s) vinculado(s)!`,
  };
}

export async function excluirFilaAtendimentoAdmin(
  dadosFormulario: FormData
): Promise<void> {
  const permissao = await verificarPermissaoAdminServidor("atender_whatsapp");
  if (!permissao.permitido) return;

  const filaId = String(dadosFormulario.get("filaId") ?? "").trim();
  if (!z.string().uuid().safeParse(filaId).success) return;

  const supabase = await criarClienteSupabaseServidor();
  await supabase.from("service_queues").delete().eq("id", filaId);

  revalidatePath("/admin/filas");
  revalidatePath("/admin");
}

export async function enviarNotificacaoTesteFilaAdmin(
  _estadoAnterior: ResultadoAcaoFila | null,
  dadosFormulario: FormData
): Promise<ResultadoAcaoFila> {
  const permissao = await verificarPermissaoAdminServidor("atender_whatsapp");
  if (!permissao.permitido) {
    return { sucesso: false, mensagem: permissao.mensagem };
  }

  const filaId = String(dadosFormulario.get("filaId") ?? "").trim();
  if (!z.string().uuid().safeParse(filaId).success) {
    return { sucesso: false, mensagem: "Fila inválida para envio de teste." };
  }

  const supabase = await criarClienteSupabaseServidor();

  const [{ data: fila }, { data: membros }] = await Promise.all([
    supabase
      .from("service_queues")
      .select("id, name")
      .eq("id", filaId)
      .maybeSingle(),
    supabase
      .from("service_queue_members")
      .select("admin_user_id, admin_email")
      .eq("queue_id", filaId),
  ]);

  if (!fila) {
    return {
      sucesso: false,
      mensagem: "Fila não encontrada. Recarregue a página.",
    };
  }

  if (!membros || membros.length === 0) {
    return {
      sucesso: false,
      mensagem:
        "Esta fila não tem usuários vinculados. Edite a fila e adicione seu usuário primeiro.",
    };
  }

  const horario = new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(new Date());

  const notificacoes = membros.map((m) => ({
    recipient_user_id: m.admin_user_id,
    recipient_email: m.admin_email,
    queue_id: fila.id,
    queue_name: fila.name,
    phone: null,
    notification_type: "TESTE_FILA",
    title: `Pedido de Teste — ${fila.name}`,
    message: `Oficina Teste enviou cotação: Farol Direito Onix 2021 (${horario}). Clique para abrir a Central WhatsApp.`,
    action_url: "/admin",
    is_read: false,
  }));

  const { error } = await supabase
    .from("user_notifications")
    .insert(notificacoes);

  if (error) {
    return {
      sucesso: false,
      mensagem:
        "Erro ao disparar notificação. Confirme se a migração 0012 foi rodada no Supabase.",
    };
  }

  const incluiUsuarioAtual = membros.some(
    (m) => m.admin_user_id === permissao.usuarioId
  );

  revalidatePath("/admin/filas");

  return {
    sucesso: true,
    mensagem: incluiUsuarioAtual
      ? `Notificação enviada para ${notificacoes.length} usuário(s) da fila "${fila.name}" — confira o alerta no topo/sino agora!`
      : `Notificação enviada para ${notificacoes.length} usuário(s) da fila "${fila.name}" (seu usuário logado não está nesta fila).`,
  };
}
