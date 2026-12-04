import Link from "next/link";
import { MapPin, ShieldCheck, Store } from "lucide-react";
import { criarClienteSupabaseServidor } from "@/lib/supabase/clienteServidor";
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
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-extrabold text-white">
          Lojas de Autopeças e Desmanches (CDVs)
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Cadastre os afiliados das cidades-piloto para começar a disparar cotações
          pelo motor de Score.
        </p>
      </div>

      {/* Formulário de Novo Afiliado */}
      <FormularioNovoAfiliado />

      {/* Lista e Filtros */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-extrabold text-white">
            Afiliados Cadastrados ({afiliadosFiltrados.length})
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
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    selecionado
                      ? "bg-emerald-500 text-slate-950"
                      : "border border-white/10 bg-[#121923] text-slate-300 hover:border-white/25 hover:text-white"
                  }`}
                >
                  {cidade}
                </Link>
              );
            })}
          </div>
        </div>

        {afiliadosFiltrados.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-white/15 bg-[#121923]/60 p-10 text-center">
            <Store className="mx-auto h-8 w-8 text-slate-500" />
            <p className="mt-3 text-sm font-bold text-slate-200">
              Nenhuma loja ou desmanche encontrado neste filtro
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Use o formulário acima para cadastrar as primeiras lojas de Criciúma,
              São Leopoldo e Novo Hamburgo.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {afiliadosFiltrados.map((afiliado) => {
              const tipos = (afiliado.part_types as string[] | null) ?? [];
              const marcas = (afiliado.brands as string[] | null) ?? [];
              const especialidades =
                (afiliado.specialties as string[] | null) ?? [];

              return (
                <article
                  key={afiliado.id}
                  className={`rounded-2xl border p-5 transition ${
                    afiliado.is_active
                      ? "border-white/10 bg-[#121923]"
                      : "border-white/5 bg-[#0e141c] opacity-70"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-base font-extrabold text-white">
                        {afiliado.name}
                      </h3>
                      <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-slate-400">
                        <MapPin className="h-3.5 w-3.5 text-emerald-400" />
                        {afiliado.city}
                        {afiliado.region ? ` • ${afiliado.region}` : ""}
                      </p>
                    </div>

                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        afiliado.is_active
                          ? "bg-emerald-500/15 text-emerald-300"
                          : "bg-slate-700/60 text-slate-300"
                      }`}
                    >
                      {afiliado.is_active ? "Ativo" : "Pausado"}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {tipos.map((tipo) => (
                      <span
                        key={tipo}
                        className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                          tipo === "USADA_CDV"
                            ? "bg-amber-400/15 text-amber-200"
                            : "bg-white/5 text-slate-300"
                        }`}
                      >
                        {ROTULO_CONDICAO[tipo] ?? tipo}
                      </span>
                    ))}
                    {afiliado.cdv_code && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-amber-400/30 bg-amber-400/10 px-2 py-0.5 text-[11px] font-bold text-amber-200">
                        <ShieldCheck className="h-3 w-3" />
                        {afiliado.cdv_code}
                      </span>
                    )}
                  </div>

                  <dl className="mt-4 grid grid-cols-2 gap-2 border-t border-white/10 pt-3 text-xs text-slate-400">
                    <div>
                      <dt className="text-[10px] uppercase tracking-wider text-slate-500">
                        WhatsApp
                      </dt>
                      <dd className="font-mono text-slate-200">
                        {afiliado.phone}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10px] uppercase tracking-wider text-slate-500">
                        Pix (mascarado)
                      </dt>
                      <dd className="text-slate-200">
                        {mascararChavePix(afiliado.pix_key)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10px] uppercase tracking-wider text-slate-500">
                        Marcas
                      </dt>
                      <dd className="truncate text-slate-200">
                        {marcas.join(", ")}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10px] uppercase tracking-wider text-slate-500">
                        Especialidades
                      </dt>
                      <dd className="truncate text-slate-200">
                        {especialidades.join(", ")}
                      </dd>
                    </div>
                  </dl>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
                    <form
                      action={atualizarPlanoAfiliado}
                      className="flex items-center gap-1.5"
                    >
                      <input type="hidden" name="afiliadoId" value={afiliado.id} />
                      <select
                        name="statusPlano"
                        defaultValue={afiliado.plan_status}
                        className="rounded-lg border border-white/15 bg-[#0b0f14] px-2.5 py-1.5 text-xs text-slate-200 focus:border-emerald-400 focus:outline-none"
                      >
                        {Object.entries(ROTULO_PLANO).map(([valor, rotulo]) => (
                          <option key={valor} value={valor}>
                            {rotulo}
                          </option>
                        ))}
                      </select>
                      <button
                        type="submit"
                        className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/10"
                      >
                        Salvar plano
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
                            ? "border border-amber-400/35 bg-amber-400/10 text-amber-200 hover:bg-amber-400/20"
                            : "bg-emerald-500 text-slate-950 hover:bg-emerald-400"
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
