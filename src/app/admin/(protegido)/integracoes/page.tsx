import Link from "next/link";
import {
  Activity,
  CheckCircle2,
  Package,
  Plug,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { criarClienteSupabaseServidor } from "@/lib/supabase/clienteServidor";
import { verificarAdministradorServidor } from "@/lib/autenticacao/verificarAdministrador";
import { AcessoRestritoAdmin } from "@/app/admin/(protegido)/AcessoRestritoAdmin";
import { FormularioIntegracaoApi } from "@/app/admin/(protegido)/integracoes/FormularioIntegracaoApi";
import { GeradorChavePush } from "@/app/admin/(protegido)/integracoes/GeradorChavePush";
import { testarConexaoApiExternaAdmin } from "@/lib/estoque/acoesEstoqueIntegracoes";

export const metadata = {
  title: "APIs de Estoque (ERP) — PedePeça Admin",
};

interface RelacaoAfiliado {
  name?: string | null;
  city?: string | null;
}

function extrairAfiliado(
  valor: RelacaoAfiliado | RelacaoAfiliado[] | null
): RelacaoAfiliado | null {
  if (!valor) return null;
  return Array.isArray(valor) ? (valor[0] ?? null) : valor;
}

function formatarDataBr(iso?: string | null): string {
  if (!iso) return "Ainda não sincronizado";
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Sao_Paulo",
  }).format(new Date(iso));
}

export default async function PaginaIntegracoesAdmin() {
  const verificacao = await verificarAdministradorServidor();
  if (
    !verificacao.autorizado ||
    !verificacao.permissoes.gerenciar_lojas_estoque
  ) {
    return (
      <AcessoRestritoAdmin
        titulo="APIs de Estoque (ERP) restrito pelo perfil"
        descricao="Seu perfil não tem permissão para gerenciar integrações de API ou chaves Push de ERP."
      />
    );
  }

  const clienteSupabase = await criarClienteSupabaseServidor();

  const [{ data: afiliadosBanco }, { data: integracoesBanco, error: erroIntegracoes }] =
    await Promise.all([
      clienteSupabase
        .from("suppliers")
        .select("id, name, city")
        .order("name", { ascending: true }),
      clienteSupabase
        .from("supplier_api_integrations")
        .select(
          `
          id,
          provider,
          sync_mode,
          endpoint_url,
          auth_type,
          encrypted_secret,
          inbound_key_prefix,
          sync_interval_minutes,
          last_sync_at,
          last_sync_status,
          last_sync_message,
          is_active,
          suppliers ( name, city )
        `
        )
        .order("updated_at", { ascending: false }),
    ]);

  const afiliados = (afiliadosBanco ?? []).map((a) => ({
    id: a.id,
    nome: a.name,
    cidade: a.city,
  }));

  const integracoes = integracoesBanco ?? [];

  return (
    <div className="mx-auto max-w-6xl space-y-6 sm:space-y-8">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-[#0f294a] dark:text-white sm:text-2xl">
            Integrações de API de Estoque (ERP)
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Configure a conexão com o sistema de estoque atual de cada comerciante ou
            gere chaves de API para o ERP enviar peças automaticamente para o
            PedePeça.
          </p>
        </div>

        <Link
          href="/admin/estoque"
          className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-[#0f294a] transition hover:bg-slate-50 dark:border-[#2a4365] dark:bg-[#122136] dark:text-slate-100 dark:hover:bg-[#192d48]"
        >
          <Package className="h-4 w-4 text-orange-600 dark:text-orange-400" />
          Importar Planilha CSV
        </Link>
      </div>

      {erroIntegracoes && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-900 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-200">
          <strong>Atenção:</strong> A tabela{" "}
          <code>supplier_api_integrations</code> ainda não foi criada no seu
          Supabase. Rode o arquivo{" "}
          <code>supabase/migrations/0002_estoque_e_integracoes_api.sql</code> no{" "}
          <strong>SQL Editor</strong> do Supabase e recarregue esta página.
        </div>
      )}

      <FormularioIntegracaoApi afiliados={afiliados} />

      <GeradorChavePush afiliados={afiliados} />

      {/* Integrações Configuradas */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Plug className="h-5 w-5 text-[#0f294a] dark:text-blue-300" />
          <h2 className="text-base font-extrabold tracking-tight text-[#0f294a] dark:text-white">
            Integrações Configuradas{" "}
            <span className="numero-tabular text-slate-500 dark:text-slate-400">
              ({integracoes.length})
            </span>
          </h2>
        </div>

        {integracoes.length === 0 ? (
          <div className="superficie-card rounded-2xl border-dashed p-10 text-center text-xs text-slate-600 dark:text-slate-300">
            Nenhuma API configurada ainda. Use um dos blocos acima para conectar o
            ERP de uma loja ou gerar uma chave Push.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {integracoes.map((item) => {
              const loja = extrairAfiliado(
                item.suppliers as RelacaoAfiliado | RelacaoAfiliado[] | null
              );

              return (
                <article
                  key={item.id}
                  className="superficie-card flex h-full flex-col justify-between rounded-2xl p-5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-extrabold tracking-tight text-[#0f294a] dark:text-white">
                          {loja?.name ?? "Loja afiliada"}
                        </h3>
                        <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                          {loja?.city ?? "—"} • {item.provider} • {item.sync_mode}
                        </p>
                      </div>

                      <span
                        className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          item.last_sync_status === "SUCESSO"
                            ? "border border-green-200 bg-green-50 text-green-800 dark:border-green-500/30 dark:bg-green-500/15 dark:text-green-300"
                            : item.last_sync_status === "ERRO"
                              ? "border border-red-200 bg-red-50 text-red-700 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-300"
                              : "border border-slate-200 bg-slate-100 text-slate-700 dark:border-[#243955] dark:bg-[#0e1b2d] dark:text-slate-200"
                        }`}
                      >
                        {item.last_sync_status === "SUCESSO" && (
                          <CheckCircle2 className="h-3 w-3" />
                        )}
                        {item.last_sync_status === "ERRO" && (
                          <XCircle className="h-3 w-3" />
                        )}
                        {item.last_sync_status}
                      </span>
                    </div>

                    <dl className="mt-4 space-y-2.5 border-t border-slate-100 pt-3.5 text-xs dark:border-[#243955]">
                      <div>
                        <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                          Endpoint Externo (Pull)
                        </dt>
                        <dd className="mt-0.5 truncate font-mono font-medium text-slate-800 dark:text-slate-100">
                          {item.endpoint_url ?? "Somente Push para o PedePeça"}
                        </dd>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                            Credencial Externa
                          </dt>
                          <dd className="mt-0.5 inline-flex items-center gap-1 font-medium text-slate-800 dark:text-slate-100">
                            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#16a34a] dark:text-green-400" />
                            <span className="truncate">
                              {item.encrypted_secret
                                ? `Criptografada (${item.auth_type})`
                                : item.auth_type === "NONE"
                                  ? "Sem auth"
                                  : "Não informada"}
                            </span>
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                            Chave Push PedePeça
                          </dt>
                          <dd className="mt-0.5 truncate font-mono font-medium text-slate-800 dark:text-slate-100">
                            {item.inbound_key_prefix ?? "Não gerada"}
                          </dd>
                        </div>
                      </div>

                      <div>
                        <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                          Última validação ({formatarDataBr(item.last_sync_at)})
                        </dt>
                        <dd className="mt-0.5 text-slate-600 dark:text-slate-300">
                          {item.last_sync_message ?? "Aguardando primeiro teste."}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  {item.endpoint_url && (
                    <form
                      action={testarConexaoApiExternaAdmin}
                      className="mt-4 border-t border-slate-100 pt-3.5 dark:border-[#243955]"
                    >
                      <input type="hidden" name="integracaoId" value={item.id} />
                      <button
                        type="submit"
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-[#0f294a] transition hover:bg-blue-100 dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-200 dark:hover:bg-blue-500/25"
                      >
                        <Activity className="h-3.5 w-3.5 text-blue-700 dark:text-blue-300" />
                        Testar Conexão API Agora
                      </button>
                    </form>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
