import { ShieldAlert } from "lucide-react";
import { criarClienteSupabaseServidor } from "@/lib/supabase/clienteServidor";
import { verificarAdministradorServidor } from "@/lib/autenticacao/verificarAdministrador";
import {
  ORDEM_PERFIS_ADMIN,
  PERFIS_PADRAO,
  resolverPermissoesUsuario,
  type DefinicaoPerfilAdmin,
} from "@/lib/usuarios/permissoes";
import { PainelMatrizPermissoes } from "@/app/admin/(protegido)/usuarios/permissoes/PainelMatrizPermissoes";

export const metadata = {
  title: "Perfis e Permissões (RBAC) — PedePeça Admin",
};

export default async function PaginaPermissoesAdmin() {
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
          Apenas contas com permissão de gestão de equipe podem editar a matriz
          de permissões.
        </p>
      </div>
    );
  }

  const supabase = await criarClienteSupabaseServidor();
  const { data: linhasBanco, error } = await supabase
    .from("admin_role_permissions")
    .select("role, label, description, permissions");

  const migracaoPendente = Boolean(error);
  const mapaBanco = new Map((linhasBanco ?? []).map((r) => [r.role, r]));

  const perfis: DefinicaoPerfilAdmin[] = ORDEM_PERFIS_ADMIN.map((perfil) => {
    const padrao = PERFIS_PADRAO[perfil];
    const banco = mapaBanco.get(perfil);

    return {
      perfil,
      rotulo: banco?.label?.trim() || padrao.rotulo,
      descricao: banco?.description?.trim() || padrao.descricao,
      permissoes: resolverPermissoesUsuario({
        perfil,
        permissoesPerfilBanco:
          banco?.permissions && typeof banco.permissions === "object"
            ? (banco.permissions as Partial<Record<string, unknown>>)
            : null,
      }),
    };
  });

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      {migracaoPendente && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-900 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-200">
          <strong>Atenção:</strong> A tabela{" "}
          <code>admin_role_permissions</code> ainda não foi criada no Supabase.
          Rode{" "}
          <code>
            supabase/migrations/0008_usuarios_permissoes_mensagens_rapidas_ia.sql
          </code>{" "}
          no <strong>SQL Editor</strong> para salvar personalizações de
          permissões.
        </div>
      )}

      <PainelMatrizPermissoes
        perfis={perfis}
        migracaoPendente={migracaoPendente}
      />
    </div>
  );
}
