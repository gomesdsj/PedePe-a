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
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold text-white">
            Integrações de API de Estoque (ERP)
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Configure a conexão com o sistema de estoque atual de cada comerciante ou
            gere chaves de API para o ERP enviar peças automaticamente para o
            PedePeça.
          </p>
        </div>

        <Link
          href="/admin/estoque"
          className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-bold text-slate-200 transition hover:border-white/30 hover:text-white"
        >
          <Package className="h-4 w-4 text-violet-300" />
          Importar Planilha CSV
        </Link>
      </div>

      {erroIntegracoes && (
        <div className="rounded-2xl border border-amber-400/35 bg-amber-400/10 p-4 text-xs leading-relaxed text-amber-200">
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
          <Plug className="h-5 w-5 text-cyan-300" />
          <h2 className="text-base font-extrabold text-white">
            Integrações Configuradas ({integracoes.length})
          </h2>
        </div>

        {integracoes.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-white/15 bg-[#121923]/60 p-8 text-center text-xs text-slate-400">
            Nenhuma API configurada ainda. Use um dos blocos acima para conectar o
            ERP de uma loja ou gerar uma chave Push.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {integracoes.map((item) => {
              const loja = extrairAfiliado(
                item.suppliers as RelacaoAfiliado | RelacaoAfiliado[] | null
              );

              return (
                <article
                  key={item.id}
                  className="rounded-2xl border border-white/10 bg-[#121923] p-5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-extrabold text-white">
                        {loja?.name ?? "Loja afiliada"}
                      </h3>
                      <p className="text-xs text-slate-400">
                        {loja?.city ?? "—"} • {item.provider} • {item.sync_mode}
                      </p>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        item.last_sync_status === "SUCESSO"
                          ? "bg-emerald-500/15 text-emerald-300"
                          : item.last_sync_status === "ERRO"
                            ? "bg-rose-500/15 text-rose-300"
                            : "bg-white/10 text-slate-300"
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

                  <dl className="mt-4 space-y-2 border-t border-white/10 pt-3 text-xs">
                    <div>
                      <dt className="text-[10px] uppercase tracking-wider text-slate-500">
                        Endpoint Externo (Pull)
                      </dt>
                      <dd className="truncate font-mono text-slate-200">
                        {item.endpoint_url ?? "Somente Push para o PedePeça"}
                      </dd>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <dt className="text-[10px] uppercase tracking-wider text-slate-500">
                          Credencial Externa
                        </dt>
                        <dd className="inline-flex items-center gap-1 text-slate-200">
                          <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                          {item.encrypted_secret
                            ? `Criptografada (${item.auth_type})`
                            : item.auth_type === "NONE"
                              ? "Sem auth"
                              : "Não informada"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[10px] uppercase tracking-wider text-slate-500">
                          Chave Push PedePeça
                        </dt>
                        <dd className="font-mono text-slate-200">
                          {item.inbound_key_prefix ?? "Não gerada"}
                        </dd>
                      </div>
                    </div>

                    <div>
                      <dt className="text-[10px] uppercase tracking-wider text-slate-500">
                        Última validação ({formatarDataBr(item.last_sync_at)})
                      </dt>
                      <dd className="text-slate-300">
                        {item.last_sync_message ?? "Aguardando primeiro teste."}
                      </dd>
                    </div>
                  </dl>

                  {item.endpoint_url && (
                    <form
                      action={testarConexaoApiExternaAdmin}
                      className="mt-4 border-t border-white/10 pt-3"
                    >
                      <input type="hidden" name="integracaoId" value={item.id} />
                      <button
                        type="submit"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/35 bg-cyan-400/10 px-3 py-1.5 text-xs font-bold text-cyan-200 transition hover:bg-cyan-400/20"
                      >
                        <Activity className="h-3.5 w-3.5" />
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
