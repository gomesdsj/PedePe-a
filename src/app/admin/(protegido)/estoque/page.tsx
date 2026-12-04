import Link from "next/link";
import { Package, Plug } from "lucide-react";
import { criarClienteSupabaseServidor } from "@/lib/supabase/clienteServidor";
import { FormularioImportarCsv } from "@/app/admin/(protegido)/estoque/FormularioImportarCsv";
import { FormularioPecaAvulsa } from "@/app/admin/(protegido)/estoque/FormularioPecaAvulsa";
import { alternarDisponibilidadePecaAdmin } from "@/lib/estoque/acoesEstoqueIntegracoes";
import {
  formatarCentavosParaReal,
  formatarPrazoEntrega,
} from "@/lib/utilitarios/moeda";

export const metadata = {
  title: "Estoque e Importação CSV — PedePeça Admin",
};

interface RelacaoLoja {
  name?: string | null;
  city?: string | null;
}

function extrairLoja(valor: RelacaoLoja | RelacaoLoja[] | null): RelacaoLoja | null {
  if (!valor) return null;
  return Array.isArray(valor) ? (valor[0] ?? null) : valor;
}

export default async function PaginaEstoqueAdmin() {
  const clienteSupabase = await criarClienteSupabaseServidor();

  const [{ data: afiliadosBanco }, { data: pecasBanco }] = await Promise.all([
    clienteSupabase
      .from("suppliers")
      .select("id, name, city, cdv_code")
      .order("name", { ascending: true }),
    clienteSupabase
      .from("parts_catalog")
      .select(
        `
        id,
        external_sku,
        name,
        oem_code,
        car_brand,
        condition,
        price_cents,
        delivery_minutes,
        in_stock,
        suppliers ( name, city )
      `
      )
      .order("updated_at", { ascending: false })
      .limit(100),
  ]);

  const afiliados = (afiliadosBanco ?? []).map((a) => ({
    id: a.id,
    nome: a.name,
    cidade: a.city,
    codigoCdv: a.cdv_code,
  }));

  const pecas = pecasBanco ?? [];

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold text-white">
            Estoque de Peças e Importação CSV
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Importe planilhas de lojas que desejam migrar o catálogo ou cadastre peças
            para cotação instantânea no WhatsApp.
          </p>
        </div>

        <Link
          href="/admin/integracoes"
          className="inline-flex items-center gap-2 rounded-xl border border-cyan-400/35 bg-cyan-400/10 px-4 py-2.5 text-xs font-bold text-cyan-200 transition hover:bg-cyan-400/20"
        >
          <Plug className="h-4 w-4" />
          Prefere sincronizar via API do ERP?
        </Link>
      </div>

      {afiliados.length === 0 && (
        <div className="rounded-2xl border border-amber-400/30 bg-amber-400/10 p-4 text-xs text-amber-200">
          Cadastre pelo menos 1 autopeça ou desmanche em{" "}
          <Link href="/admin/afiliados" className="font-bold underline">
            Lojas e CDVs
          </Link>{" "}
          antes de importar peças.
        </div>
      )}

      <FormularioImportarCsv afiliados={afiliados} />

      <FormularioPecaAvulsa afiliados={afiliados} />

      {/* Tabela de Peças no Catálogo */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Package className="h-5 w-5 text-violet-300" />
          <h2 className="text-base font-extrabold text-white">
            Peças Cadastradas no Catálogo ({pecas.length})
          </h2>
        </div>

        {pecas.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-white/15 bg-[#121923]/60 p-8 text-center text-xs text-slate-400">
            Nenhuma peça no catálogo ainda. Faça a primeira importação CSV acima ou
            envie um lote pela API em{" "}
            <code className="text-slate-200">POST /api/integracoes/estoque</code>.
          </div>
        ) : (
          <>
            {/* Visão em Cards otimizada para Celular (zero scroll horizontal) */}
            <div className="space-y-3 md:hidden">
              {pecas.map((peca) => {
                const loja = extrairLoja(
                  peca.suppliers as RelacaoLoja | RelacaoLoja[] | null
                );
                return (
                  <article
                    key={peca.id}
                    className="rounded-2xl border border-white/10 bg-[#121923] p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-white">{peca.name}</p>
                        <p className="mt-0.5 text-xs text-slate-400">
                          {loja?.name ?? "—"} ({loja?.city ?? "—"})
                        </p>
                      </div>
                      <span className="shrink-0 text-sm font-extrabold text-emerald-300">
                        {formatarCentavosParaReal(peca.price_cents)}
                      </span>
                    </div>

                    <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px] text-slate-300">
                      <span className="rounded-md bg-white/5 px-2 py-0.5">
                        {peca.condition}
                      </span>
                      <span className="rounded-md bg-white/5 px-2 py-0.5">
                        {formatarPrazoEntrega(peca.delivery_minutes)}
                      </span>
                      {peca.external_sku && (
                        <span className="rounded-md bg-white/5 px-2 py-0.5 font-mono">
                          SKU: {peca.external_sku}
                        </span>
                      )}
                    </div>

                    <form
                      action={alternarDisponibilidadePecaAdmin}
                      className="mt-3 flex justify-end border-t border-white/10 pt-3"
                    >
                      <input type="hidden" name="pecaId" value={peca.id} />
                      <input
                        type="hidden"
                        name="proximoEmEstoque"
                        value={peca.in_stock ? "false" : "true"}
                      />
                      <button
                        type="submit"
                        className={`min-h-[38px] rounded-xl px-3.5 text-xs font-bold transition ${
                          peca.in_stock
                            ? "bg-emerald-500/15 text-emerald-300"
                            : "bg-slate-700/60 text-slate-300"
                        }`}
                      >
                        {peca.in_stock ? "Em estoque (pausar)" : "Indisponível (ativar)"}
                      </button>
                    </form>
                  </article>
                );
              })}
            </div>

            {/* Visão em Tabela limpa para Desktop */}
            <div className="hidden overflow-x-auto rounded-2xl border border-white/10 bg-[#121923] md:block">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 bg-[#0e141c] text-[11px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Peça / SKU / OEM</th>
                    <th className="px-4 py-3">Loja / Cidade</th>
                    <th className="px-4 py-3">Condição</th>
                    <th className="px-4 py-3">Preço</th>
                    <th className="px-4 py-3">Entrega</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 text-slate-300">
                  {pecas.map((peca) => {
                    const loja = extrairLoja(
                      peca.suppliers as RelacaoLoja | RelacaoLoja[] | null
                    );
                    return (
                      <tr key={peca.id} className="hover:bg-white/[0.02]">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-white">{peca.name}</p>
                          <p className="mt-0.5 text-[11px] text-slate-400">
                            {peca.car_brand ? `${peca.car_brand} • ` : ""}
                            {peca.external_sku ? `SKU: ${peca.external_sku} • ` : ""}
                            {peca.oem_code ? `OEM: ${peca.oem_code}` : "Sem OEM"}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          {loja?.name ?? "—"} ({loja?.city ?? "—"})
                        </td>
                        <td className="px-4 py-3">{peca.condition}</td>
                        <td className="px-4 py-3 font-bold text-emerald-300">
                          {formatarCentavosParaReal(peca.price_cents)}
                        </td>
                        <td className="px-4 py-3">
                          {formatarPrazoEntrega(peca.delivery_minutes)}
                        </td>
                        <td className="px-4 py-3">
                          <form action={alternarDisponibilidadePecaAdmin}>
                            <input type="hidden" name="pecaId" value={peca.id} />
                            <input
                              type="hidden"
                              name="proximoEmEstoque"
                              value={peca.in_stock ? "false" : "true"}
                            />
                            <button
                              type="submit"
                              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                                peca.in_stock
                                  ? "bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25"
                                  : "bg-slate-700/60 text-slate-300 hover:bg-slate-600/60"
                              }`}
                            >
                              {peca.in_stock ? "Em estoque" : "Indisponível"}
                            </button>
                          </form>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
