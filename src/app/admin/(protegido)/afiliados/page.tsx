import Link from "next/link";
import { MapPin, ShieldCheck, Store } from "lucide-react";
import { criarClienteSupabaseServidor } from "@/lib/supabase/clienteServidor";
import { verificarAdministradorServidor } from "@/lib/autenticacao/verificarAdministrador";
import { AcessoRestritoAdmin } from "@/app/admin/(protegido)/AcessoRestritoAdmin";
import { FormularioNovoAfiliado } from "@/app/admin/(protegido)/afiliados/FormularioNovoAfiliado";
import {
  alternarStatusAtivoAfiliado,
  atualizarPlanoAfiliado,
} from "@/lib/admin/acoesAdmin";
import { mascararChavePix } from "@/lib/admin/validacoesAdmin";
import { normalizarTextoComparacao } from "@/lib/utilitarios/telefone";

export const metadata = {
  title: "Lojas e CDVs Afiliados — PedePeça Admin",
};

const FILTROS_CIDADE = [
  "Todas",
  "Criciúma",
  "São Leopoldo",
  "Novo Hamburgo",
] as const;

const ROTULO_CONDICAO: Record<string, string> = {
  NOVA_ORIGINAL: "Nova Original",
  PARALELA: "Paralela",
  USADA_CDV: "Usada CDV",
};

const ROTULO_PLANO: Record<string, string> = {
  TRIAL: "Trial 60 dias",
  ACTIVE: "Ativo (Pago)",
  PAUSED: "Pausado",
  CANCELED: "Cancelado",
};

interface PropriedadesPaginaAfiliados {
  searchParams: Promise<{ cidade?: string }>;
}

export default async function PaginaAfiliadosAdmin({
  searchParams,
}: PropriedadesPaginaAfiliados) {
  const verificacao = await verificarAdministradorServidor();
  if (
    !verificacao.autorizado ||
    !verificacao.permissoes.gerenciar_lojas_estoque
  ) {
    return (
      <AcessoRestritoAdmin
        titulo="Lojas e CDVs restrito pelo perfil"
        descricao="Seu perfil não tem permissão para gerenciar lojas e CDVs credenciados."
      />
    );
  }

  const parametros = await searchParams;
  const filtroCidade = parametros.cidade ?? "Todas";

  const clienteSupabase = await criarClienteSupabaseServidor();
  const { data: afiliadosBanco } = await clienteSupabase
    .from("suppliers")
    .select(
      "id, name, phone, city, region, brands, part_types, specialties, cdv_code, pix_key, avg_response_minutes, rating, plan_status, is_active, created_at"
    )
    .order("created_at", { ascending: false });

  const todosAfiliados = afiliadosBanco ?? [];
  const afiliadosFiltrados =
    filtroCidade === "Todas"
      ? todosAfiliados
      : todosAfiliados.filter(
          (a) =>
            normalizarTextoComparacao(a.city) ===
            normalizarTextoComparacao(filtroCidade)
        );

  return (
    <div className="mx-auto max-w-6xl space-y-6 sm:space-y-8">
      <div>
        <h1 className="text-xl font-extrabold tracking-tight text-[#0f294a] dark:text-white sm:text-2xl">
          Lojas de Autopeças e Desmanches (CDVs)
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          Cadastre os afiliados das cidades-piloto para começar a disparar cotações
          pelo motor de Score.
        </p>
      </div>

      {/* Formulário de Novo Afiliado */}
      <FormularioNovoAfiliado />

      {/* Lista e Filtros */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-extrabold tracking-tight text-[#0f294a] dark:text-white">
            Afiliados Cadastrados{" "}
            <span className="numero-tabular text-slate-500 dark:text-slate-400">
              ({afiliadosFiltrados.length})
            </span>
          </h2>

          <div className="flex flex-wrap gap-1.5">
            {FILTROS_CIDADE.map((cidade) => {
              const selecionado =
                normalizarTextoComparacao(filtroCidade) ===
                normalizarTextoComparacao(cidade);
              const href =
                cidade === "Todas"
                  ? "/admin/afiliados"
                  : `/admin/afiliados?cidade=${encodeURIComponent(cidade)}`;

              return (
                <Link
                  key={cidade}
                  href={href}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                    selecionado
                      ? "bg-[#0f294a] text-white shadow-xs dark:bg-orange-600"
                      : "border border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 dark:border-[#243955] dark:bg-[#122136] dark:text-slate-200 dark:hover:bg-[#192d48]"
                  }`}
                >
                  {cidade}
                </Link>
              );
            })}
          </div>
        </div>

        {afiliadosFiltrados.length === 0 ? (
          <div className="superficie-card rounded-2xl border-dashed p-10 text-center">
            <Store className="mx-auto h-8 w-8 text-slate-400" />
            <p className="mt-3 text-sm font-bold text-slate-800 dark:text-slate-100">
              Nenhuma loja ou desmanche encontrado neste filtro
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Use o formulário acima para cadastrar as primeiras lojas de Criciúma,
              São Leopoldo e Novo Hamburgo.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {afiliadosFiltrados.map((afiliado) => {
              const tipos = (afiliado.part_types as string[] | null) ?? [];
              const marcas = (afiliado.brands as string[] | null) ?? [];
              const especialidades =
                (afiliado.specialties as string[] | null) ?? [];

              return (
                <article
                  key={afiliado.id}
                  className={`superficie-card flex h-full flex-col justify-between rounded-2xl p-5 transition ${
                    afiliado.is_active
                      ? "hover:border-slate-300 dark:hover:border-orange-500/40"
                      : "opacity-70"
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="truncate text-base font-extrabold tracking-tight text-[#0f294a] dark:text-white">
                          {afiliado.name}
                        </h3>
                        <p className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-orange-600 dark:text-orange-400" />
                          <span className="truncate">
                            {afiliado.city}
                            {afiliado.region ? ` • ${afiliado.region}` : ""}
                          </span>
                        </p>
                      </div>

                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          afiliado.is_active
                            ? "border border-green-200 bg-green-50 text-green-800 dark:border-green-500/30 dark:bg-green-500/15 dark:text-green-300"
                            : "border border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300"
                        }`}
                      >
                        {afiliado.is_active ? "Ativo" : "Pausado"}
                      </span>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {tipos.map((tipo) => (
                        <span
                          key={tipo}
                          className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                            tipo === "USADA_CDV"
                              ? "border border-orange-200 bg-orange-50 text-orange-800 dark:border-orange-500/30 dark:bg-orange-500/15 dark:text-orange-200"
                              : "border border-slate-200 bg-slate-50 text-slate-700 dark:border-[#243955] dark:bg-[#0e1b2d] dark:text-slate-200"
                          }`}
                        >
                          {ROTULO_CONDICAO[tipo] ?? tipo}
                        </span>
                      ))}
                      {afiliado.cdv_code && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-200">
                          <ShieldCheck className="h-3 w-3" />
                          {afiliado.cdv_code}
                        </span>
                      )}
                    </div>

                    <dl className="mt-4 grid grid-cols-2 gap-2.5 border-t border-slate-100 pt-3.5 text-xs text-slate-600 dark:border-[#243955] dark:text-slate-400">
                      <div>
                        <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                          WhatsApp
                        </dt>
                        <dd className="numero-tabular mt-0.5 font-mono font-semibold text-slate-800 dark:text-slate-100">
                          {afiliado.phone}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                          Pix (mascarado)
                        </dt>
                        <dd className="mt-0.5 truncate font-medium text-slate-800 dark:text-slate-100">
                          {mascararChavePix(afiliado.pix_key)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                          Marcas
                        </dt>
                        <dd className="mt-0.5 truncate font-medium text-slate-800 dark:text-slate-100">
                          {marcas.join(", ")}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                          Especialidades
                        </dt>
                        <dd className="mt-0.5 truncate font-medium text-slate-800 dark:text-slate-100">
                          {especialidades.join(", ")}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5 dark:border-[#243955]">
                    <form
                      action={atualizarPlanoAfiliado}
                      className="flex items-center gap-1.5"
                    >
                      <input type="hidden" name="afiliadoId" value={afiliado.id} />
                      <select
                        name="statusPlano"
                        defaultValue={afiliado.plan_status}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-slate-100"
                      >
                        {Object.entries(ROTULO_PLANO).map(([valor, rotulo]) => (
                          <option key={valor} value={valor}>
                            {rotulo}
                          </option>
                        ))}
                      </select>
                      <button
                        type="submit"
                        className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-800 transition hover:bg-slate-100 dark:border-[#2a4365] dark:bg-[#192d48] dark:text-slate-100 dark:hover:bg-[#223b5e]"
                      >
                        Salvar
                      </button>
                    </form>

                    <form action={alternarStatusAtivoAfiliado}>
                      <input type="hidden" name="afiliadoId" value={afiliado.id} />
                      <input
                        type="hidden"
                        name="proximoAtivo"
                        value={afiliado.is_active ? "false" : "true"}
                      />
                      <button
                        type="submit"
                        className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                          afiliado.is_active
                            ? "border border-orange-200 bg-orange-50 text-orange-800 hover:bg-orange-100 dark:border-orange-500/35 dark:bg-orange-500/15 dark:text-orange-200 dark:hover:bg-orange-500/25"
                            : "bg-[#16a34a] text-white hover:bg-[#15803d]"
                        }`}
                      >
                        {afiliado.is_active ? "Pausar" : "Reativar"}
                      </button>
                    </form>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
