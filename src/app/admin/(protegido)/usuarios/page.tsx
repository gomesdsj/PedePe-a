import { ShieldAlert } from "lucide-react";
import { criarClienteSupabaseServidor } from "@/lib/supabase/clienteServidor";
import { verificarAdministradorServidor } from "@/lib/autenticacao/verificarAdministrador";
import {
  normalizarPerfilAdmin,
  type PerfilUsuarioAdmin,
} from "@/lib/usuarios/permissoes";
import {
  PainelUsuariosEquipe,
  type UsuarioEquipeView,
} from "@/app/admin/(protegido)/usuarios/PainelUsuariosEquipe";

export const metadata = {
  title: "Equipe e Usuários — PedePeça Admin",
};

export default async function PaginaUsuariosEquipeAdmin() {
  const verificacao = await verificarAdministradorServidor();
  if (
    !verificacao.autorizado ||
    !verificacao.permissoes.gerenciar_usuarios_permissoes
  ) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-200">
        <div className="flex items-center gap-2 font-extrabold">
          <ShieldAlert className="h-5 w-5" />
          Acesso restrito a Administradores Gerais
        </div>
        <p className="mt-2 text-xs">
          Seu perfil não tem permissão para gerenciar contas da equipe ou
          permissões de acesso.
        </p>
      </div>
    );
  }

  const supabase = await criarClienteSupabaseServidor();
  const tentativaRbac = await supabase
    .from("admin_users")
    .select("user_id, email, full_name, role, is_active, created_at")
    .order("created_at", { ascending: true });

  let migracaoPendente = false;
  let usuarios: UsuarioEquipeView[] = [];

  if (tentativaRbac.error) {
    migracaoPendente = true;
    const { data: legado } = await supabase
      .from("admin_users")
      .select("user_id, email, created_at")
      .order("created_at", { ascending: true });

    usuarios = (legado ?? []).map((u) => ({
      userId: u.user_id,
      email: u.email,
      nome: u.email.split("@")[0] ?? "Administrador",
      perfil: "SUPER_ADMIN" as PerfilUsuarioAdmin,
      ativo: true,
      criadoEm: u.created_at,
    }));
  } else {
    usuarios = (tentativaRbac.data ?? []).map((u) => ({
      userId: u.user_id,
      email: u.email,
      nome: u.full_name?.trim() || u.email.split("@")[0] || "Usuário",
      perfil: normalizarPerfilAdmin(u.role),
      ativo: u.is_active !== false,
      criadoEm: u.created_at,
    }));
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      {migracaoPendente && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-900 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-200">
          <strong>Atenção:</strong> As colunas de perfil e status ativo em{" "}
          <code>admin_users</code> ainda não foram aplicadas. Rode{" "}
          <code>
            supabase/migrations/0008_usuarios_permissoes_mensagens_rapidas_ia.sql
          </code>{" "}
          no <strong>SQL Editor</strong> do Supabase para liberar a gestão
          completa de perfis e permissões.
        </div>
      )}

      <PainelUsuariosEquipe
        usuarios={usuarios}
        usuarioLogadoId={verificacao.usuarioId}
        migracaoPendente={migracaoPendente}
      />
    </div>
  );
}
