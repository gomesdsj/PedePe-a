import { ShieldAlert } from "lucide-react";
import { criarClienteSupabaseServidor } from "@/lib/supabase/clienteServidor";
import { verificarAdministradorServidor } from "@/lib/autenticacao/verificarAdministrador";
import {
  MENSAGENS_RAPIDAS_PADRAO,
  type CategoriaMensagemRapida,
  type MensagemRapidaItem,
} from "@/lib/atendimento/mensagensRapidas";
import { PainelMensagensRapidas } from "@/app/admin/(protegido)/mensagens-rapidas/PainelMensagensRapidas";

export const metadata = {
  title: "Mensagens Rápidas — PedePeça Admin",
};

export default async function PaginaMensagensRapidasAdmin() {
  const verificacao = await verificarAdministradorServidor();
  if (
    !verificacao.autorizado ||
    !verificacao.permissoes.gerenciar_mensagens_rapidas
  ) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-200">
        <div className="flex items-center gap-2 font-extrabold">
          <ShieldAlert className="h-5 w-5" />
          Acesso restrito pelo perfil de permissão
        </div>
        <p className="mt-2 text-xs">
          Seu perfil atual não tem permissão para criar ou editar Mensagens
          Rápidas. Solicite liberação em{" "}
          <strong>Usuários e Permissões → Perfis e Permissões</strong>.
        </p>
      </div>
    );
  }

  const supabase = await criarClienteSupabaseServidor();
  const { data: linhas, error } = await supabase
    .from("quick_replies")
    .select(
      "id, shortcut, title, category, body, is_active, usage_count, created_by_email"
    )
    .order("is_active", { ascending: false })
    .order("category", { ascending: true })
    .order("title", { ascending: true });

  const migracaoPendente = Boolean(error);

  const mensagens: MensagemRapidaItem[] = migracaoPendente
    ? MENSAGENS_RAPIDAS_PADRAO
    : (linhas ?? []).map((item) => ({
        id: item.id,
        atalho: item.shortcut,
        titulo: item.title,
        categoria: item.category as CategoriaMensagemRapida,
        corpo: item.body,
        ativa: Boolean(item.is_active),
        totalUsos: Number(item.usage_count ?? 0),
        criadoPorEmail: item.created_by_email ?? null,
      }));

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      {migracaoPendente && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-900 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-200">
          <strong>Atenção:</strong> A tabela <code>quick_replies</code> ainda
          não foi criada no Supabase. Rode o arquivo{" "}
          <code>
            supabase/migrations/0008_usuarios_permissoes_mensagens_rapidas_ia.sql
          </code>{" "}
          no <strong>SQL Editor</strong> para salvar suas mensagens rápidas
          permanentemente. Exibindo modelos padrão abaixo.
        </div>
      )}

      <PainelMensagensRapidas
        mensagens={mensagens}
        migracaoPendente={migracaoPendente}
      />
    </div>
  );
}
