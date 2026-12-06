import { criarClienteSupabaseAdministrador } from "@/lib/supabase/clienteAdministrador";
import { verificarAdministradorServidor } from "@/lib/autenticacao/verificarAdministrador";
import { obterCredenciaisCanalMetaAtivo } from "@/lib/whatsapp/metaCloudApi";
import { AcessoRestritoAdmin } from "@/app/admin/(protegido)/AcessoRestritoAdmin";
import { PainelConfiguracoesCentral } from "@/app/admin/(protegido)/configuracoes/PainelConfiguracoesCentral";
import type {
  ItemDiagnosticoAmbiente,
  ItemDiagnosticoTabela,
  ResumoDiagnosticoSistema,
} from "@/lib/configuracoes/regrasConfiguracoes";

export const metadata = {
  title: "Configurações e Minha Conta — PedePeça Admin",
};

const TABELAS_MONITORADAS: Array<{
  tabela: string;
  modulo: string;
  migracao: string;
  rotaRelacionada: string;
}> = [
  { tabela: "admin_users", modulo: "Usuários Admin", migracao: "0001/0008", rotaRelacionada: "/admin/usuarios" },
  { tabela: "workshops", modulo: "Oficinas e Funilarias", migracao: "0001", rotaRelacionada: "/admin/oficinas" },
  { tabela: "suppliers", modulo: "Lojas e CDVs", migracao: "0001", rotaRelacionada: "/admin/afiliados" },
  { tabela: "parts_catalog", modulo: "ERP / Catálogo Peças", migracao: "0001/0010", rotaRelacionada: "/admin/erp-pecas" },
  { tabela: "quote_requests", modulo: "Cotações", migracao: "0001", rotaRelacionada: "/admin/pedidos" },
  { tabela: "orders", modulo: "Pedidos Fechados", migracao: "0001", rotaRelacionada: "/admin/pedidos" },
  { tabela: "whatsapp_sessions", modulo: "Sessões WhatsApp", migracao: "0001/0013", rotaRelacionada: "/admin" },
  { tabela: "whatsapp_messages", modulo: "Histórico Mensagens", migracao: "0005/0013", rotaRelacionada: "/admin" },
  { tabela: "whatsapp_channels", modulo: "Canais Meta API", migracao: "0006", rotaRelacionada: "/admin/canais" },
  { tabela: "supplier_message_flows", modulo: "Fluxos do Bot", migracao: "0003/0011", rotaRelacionada: "/admin/fluxos" },
  { tabela: "ai_chatbot_settings", modulo: "Chatbot com IA", migracao: "0007", rotaRelacionada: "/admin/chatbot-ia" },
  { tabela: "quick_replies", modulo: "Mensagens Rápidas", migracao: "0007", rotaRelacionada: "/admin/mensagens-rapidas" },
  { tabela: "stock_movements", modulo: "Livro-Razão Estoque", migracao: "0010", rotaRelacionada: "/admin/erp-pecas" },
  { tabela: "service_queues", modulo: "Filas de Atendimento", migracao: "0012", rotaRelacionada: "/admin/filas" },
  { tabela: "archived_conversations", modulo: "Conversas Arquivadas", migracao: "0013", rotaRelacionada: "/admin/arquivados" },
];

export default async function PaginaConfiguracoesAdmin() {
  const verificacao = await verificarAdministradorServidor();
  if (!verificacao.autorizado) {
    return (
      <AcessoRestritoAdmin
        titulo="Acesso restrito"
        descricao="Faça login com um usuário administrador ativo para gerenciar sua conta."
      />
    );
  }

  const podeVerDiagnostico =
    verificacao.perfil === "SUPER_ADMIN" ||
    verificacao.permissoes.configurar_api_whatsapp ||
    verificacao.permissoes.gerenciar_usuarios_permissoes;

  let diagnostico: ResumoDiagnosticoSistema | null = null;

  if (podeVerDiagnostico) {
    const clienteAdmin = criarClienteSupabaseAdministrador();

    const [resultadosTabelas, canalMeta, resFluxosAtivos, resIa, resFilas] =
      await Promise.all([
        Promise.all(
          TABELAS_MONITORADAS.map(async (item): Promise<ItemDiagnosticoTabela> => {
            const { count, error } = await clienteAdmin
              .from(item.tabela)
              .select("*", { count: "exact", head: true });
            return {
              ...item,
              ok: !error,
              totalRegistros: error ? 0 : (count ?? 0),
            };
          })
        ),
        obterCredenciaisCanalMetaAtivo().catch(() => null),
        clienteAdmin
          .from("supplier_message_flows")
          .select("id", { count: "exact", head: true })
          .eq("is_active", true),
        clienteAdmin
          .from("ai_chatbot_settings")
          .select("is_enabled")
          .eq("is_enabled", true)
          .limit(1),
        clienteAdmin
          .from("service_queues")
          .select("id", { count: "exact", head: true })
          .eq("is_active", true),
      ]);

    const variaveis: ItemDiagnosticoAmbiente[] = [
      {
        chave: "NEXT_PUBLIC_BANCO_SUPABASE_URL",
        descricao: "URL pública do banco PostgreSQL Supabase",
        obrigatoria: true,
        configurada: Boolean(process.env.NEXT_PUBLIC_BANCO_SUPABASE_URL),
      },
      {
        chave: "NEXT_PUBLIC_BANCO_SUPABASE_CHAVE_PUBLICA",
        descricao: "Chave pública (anon/publishable) com RLS ativo",
        obrigatoria: true,
        configurada: Boolean(process.env.NEXT_PUBLIC_BANCO_SUPABASE_CHAVE_PUBLICA),
      },
      {
        chave: "BANCO_SUPABASE_CHAVE_SECRETA",
        descricao: "Service Role (server-only) para Webhook e operações internas",
        obrigatoria: true,
        configurada: Boolean(process.env.BANCO_SUPABASE_CHAVE_SECRETA),
      },
      {
        chave: "SEGURANCA_CHAVE_CRIPTOGRAFIA_APIS",
        descricao: "Chave AES-256-GCM para criptografar tokens de APIs e IA",
        obrigatoria: true,
        configurada: Boolean(process.env.SEGURANCA_CHAVE_CRIPTOGRAFIA_APIS),
      },
      {
        chave: "NEXT_PUBLIC_WHATSAPP_CENTRAL_NUMERO",
        descricao: "Número exibido nos botões da página inicial pública",
        obrigatoria: false,
        configurada: Boolean(process.env.NEXT_PUBLIC_WHATSAPP_CENTRAL_NUMERO),
      },
      {
        chave: "META_WHATSAPP_CLOUD_API",
        descricao: "Credenciais da API Oficial Meta (via .env ou /admin/canais)",
        obrigatoria: false,
        configurada: Boolean(canalMeta),
        origemDetalhe: canalMeta
          ? canalMeta.origem === "AMBIENTE"
            ? "Via .env"
            : "Via Banco (/canais)"
          : undefined,
      },
    ];

    const dominioBase =
      process.env.NEXT_PUBLIC_URL_SITE?.replace(/\/$/, "") ||
      "https://pedepeca.vercel.app";

    diagnostico = {
      tabelas: resultadosTabelas,
      variaveis,
      urlWebhookProducao: `${dominioBase}/api/webhook/whatsapp`,
      canalMetaAtivo: Boolean(canalMeta),
      iaAtivaBanco: Boolean(resIa.data && resIa.data.length > 0),
      totalFluxosAtivos: resFluxosAtivos.count ?? 0,
      totalFilasAtivas: resFilas.count ?? 0,
      totalTabelasOk: resultadosTabelas.filter((t) => t.ok).length,
    };
  }

  return (
    <PainelConfiguracoesCentral
      usuario={{
        email: verificacao.email,
        nome: verificacao.nome,
        perfil: verificacao.perfil,
        permissoes: verificacao.permissoes,
      }}
      diagnostico={diagnostico}
    />
  );
}
