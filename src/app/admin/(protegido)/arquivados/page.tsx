import { criarClienteSupabaseServidor } from "@/lib/supabase/clienteServidor";
import { verificarAdministradorServidor } from "@/lib/autenticacao/verificarAdministrador";
import { AcessoRestritoAdmin } from "@/app/admin/(protegido)/AcessoRestritoAdmin";
import { PainelConversasArquivadas } from "@/app/admin/(protegido)/arquivados/PainelConversasArquivadas";
import {
  formatarTelefoneLegivel,
  type MensagemHistoricoConversa,
} from "@/lib/whatsapp/tiposAtendimento";
import type {
  ConversaArquivadaItem,
  MotivoEncerramentoConversa,
} from "@/lib/whatsapp/protocoloEArquivo";

export const metadata = {
  title: "Conversas Arquivadas e Protocolos — PedePeça Admin",
};

export default async function PaginaConversasArquivadasAdmin() {
  const verificacao = await verificarAdministradorServidor();
  if (!verificacao.autorizado || !verificacao.permissoes.atender_whatsapp) {
    return (
      <AcessoRestritoAdmin
        titulo="Conversas Arquivadas restritas pelo perfil"
        descricao="Seu perfil não tem permissão para consultar atendimentos encerrados e protocolos."
      />
    );
  }

  const supabase = await criarClienteSupabaseServidor();
  const { data: arquivosBanco, error } = await supabase
    .from("archived_conversations")
    .select(
      "id, phone, customer_name, customer_role, customer_city, protocol_number, queue_name, closed_by_email, closure_reason, closure_notes, purchase_started_at, started_at, closed_at, total_messages, last_message_preview, messages_snapshot"
    )
    .order("closed_at", { ascending: false })
    .limit(200);

  const migracao0013Pendente = Boolean(error);

  const conversasArquivadas: ConversaArquivadaItem[] = (
    !error && arquivosBanco ? arquivosBanco : []
  ).map((item) => ({
    id: item.id,
    telefone: item.phone,
    telefoneExibicao: formatarTelefoneLegivel(item.phone),
    nomeCliente: item.customer_name,
    papelCliente: item.customer_role === "LOJISTA" ? "LOJISTA" : "OFICINA",
    cidadeCliente: item.customer_city ?? "Cidade não informada",
    numeroProtocolo: item.protocol_number ?? null,
    nomeFila: item.queue_name ?? null,
    encerradoPorEmail: item.closed_by_email,
    motivo: (item.closure_reason as MotivoEncerramentoConversa) ?? "COMPRA_CONCLUIDA",
    observacoes: item.closure_notes ?? null,
    compraIniciadaEm: item.purchase_started_at ?? null,
    iniciadaEm: item.started_at ?? null,
    encerradaEm: item.closed_at,
    totalMensagens: Number(item.total_messages ?? 0),
    previewUltimaMensagem: item.last_message_preview ?? "Atendimento encerrado",
    mensagens: Array.isArray(item.messages_snapshot)
      ? (item.messages_snapshot as MensagemHistoricoConversa[])
      : [],
  }));

  return (
    <PainelConversasArquivadas
      arquivadas={conversasArquivadas}
      migracao0013Pendente={migracao0013Pendente}
    />
  );
}
