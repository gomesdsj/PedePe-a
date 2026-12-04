import Link from "next/link";
import { Image as ImageIcon, Package, Plug } from "lucide-react";
import { criarClienteSupabaseServidor } from "@/lib/supabase/clienteServidor";
import { verificarAdministradorServidor } from "@/lib/autenticacao/verificarAdministrador";
import { AcessoRestritoAdmin } from "@/app/admin/(protegido)/AcessoRestritoAdmin";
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
  const verificacao = await verificarAdministradorServidor();
  if (
    !verificacao.autorizado ||
    !verificacao.permissoes.gerenciar_lojas_estoque
  ) {
    return (
      <AcessoRestritoAdmin
        titulo="Estoque e CSV restrito pelo perfil"
        descricao="Seu perfil não tem permissão para gerenciar o catálogo de peças e planilhas CSV."
      />
    );
  }

  const clienteSupabase = await criarClienteSupabaseServidor();

  const [{ data: afiliadosBanco }, { data: pecasBanco, error: erroFotoColuna }] = await Promise.all([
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
        image_url,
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
    <div className="mx-auto max-w-6xl space-y-6 sm:space-y-8">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-[#0f294a] dark:text-white sm:text-2xl">
            Estoque de Peças e Importação CSV
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Importe planilhas de lojas que desejam migrar o catálogo ou cadastre peças
            com foto para cotação instantânea no WhatsApp.
          </p>
        </div>

        <Link
          href="/admin/integracoes"
          className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-xs font-bold text-[#0f294a] transition hover:bg-blue-100 dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-200 dark:hover:bg-blue-500/25"
        >
          <Plug className="h-4 w-4 text-blue-700 dark:text-blue-300" />
          Sincronizar via API do ERP
        </Link>
      </div>

      {erroFotoColuna && (
        <div className="rounded-2xl border border-orange-200 bg-orange-50 p-4 text-xs text-orange-900 dark:border-orange-500/35 dark:bg-orange-500/15 dark:text-orange-200">
          <strong>Para ativar fotos das peças:</strong> rode a migração{" "}
          <code>supabase/migrations/0006_midia_chat_e_foto_estoque.sql</code> no{" "}
          <strong>SQL Editor</strong> do Supabase e recarregue a página.
        </div>
      )}

      {afiliados.length === 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-200">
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
      <section className="space-y-3.5">
        <div className="flex items-center gap-2">
          <Package className="h-5 w-5 text-[#0f294a] dark:text-blue-300" />
          <h2 className="text-base font-extrabold tracking-tight text-[#0f294a] dark:text-white">
            Peças Cadastradas no Catálogo{" "}
            <span className="numero-tabular text-slate-500 dark:text-slate-400">
              ({pecas.length})
            </span>
          </h2>
        </div>

        {pecas.length === 0 ? (
          <div className="superficie-card rounded-2xl border-dashed p-10 text-center text-xs text-slate-600 dark:text-slate-300">
            Nenhuma peça no catálogo ainda. Faça a primeira importação CSV acima ou
            envie um lote pela API em{" "}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 font-semibold text-[#0f294a] dark:bg-[#0e1b2d] dark:text-orange-300">
              POST /api/integracoes/estoque
            </code>
            .
          </div>
        ) : (
          <>
            {/* Visão em Cards proporcionais para Celular / Tablet */}
            <div className="grid gap-3 sm:grid-cols-2 md:hidden">
              {pecas.map((peca) => {
                const loja = extrairLoja(
                  peca.suppliers as RelacaoLoja | RelacaoLoja[] | null
                );
                return (
                  <article
                    key={peca.id}
                    className="superficie-card flex h-full flex-col justify-between rounded-2xl p-4"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-start gap-3">
                          <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-[#243955] dark:bg-[#0b1626]">
                            {peca.image_url ? (
                              <a
                                href={peca.image_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="Abrir foto em tamanho real"
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={peca.image_url}
                                  alt={peca.name}
                                  className="h-14 w-14 object-cover"
                                />
                              </a>
                            ) : (
                              <ImageIcon className="h-5 w-5 text-slate-400 dark:text-slate-500" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-bold leading-snug text-[#0f294a] dark:text-white">
                              {peca.name}
                            </p>
                            <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                              {loja?.name ?? "—"} ({loja?.city ?? "—"})
                            </p>
                          </div>
                        </div>
                        <span className="numero-tabular shrink-0 text-sm font-extrabold text-green-700 dark:text-green-400">
                          {formatarCentavosParaReal(peca.price_cents)}
                        </span>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                        <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 dark:border-[#243955] dark:bg-[#0e1b2d]">
                          {peca.condition}
                        </span>
                        <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 dark:border-[#243955] dark:bg-[#0e1b2d]">
                          {formatarPrazoEntrega(peca.delivery_minutes)}
                        </span>
                        {peca.external_sku && (
                          <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono dark:border-[#243955] dark:bg-[#0e1b2d]">
                            SKU: {peca.external_sku}
                          </span>
                        )}
                      </div>
                    </div>

                    <form
                      action={alternarDisponibilidadePecaAdmin}
                      className="mt-3.5 flex justify-end border-t border-slate-100 pt-3 dark:border-[#243955]"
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
                            ? "border border-green-200 bg-green-50 text-green-800 dark:border-green-500/30 dark:bg-green-500/15 dark:text-green-300"
                            : "border border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300"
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
            <div className="superficie-card hidden overflow-x-auto rounded-2xl md:block">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-600 dark:border-[#243955] dark:bg-[#0e1b2d] dark:text-slate-300">
                  <tr>
                    <th className="px-4 py-3 font-bold">Foto</th>
                    <th className="px-4 py-3 font-bold">Peça / SKU / OEM</th>
                    <th className="px-4 py-3 font-bold">Loja / Cidade</th>
                    <th className="px-4 py-3 font-bold">Condição</th>
                    <th className="px-4 py-3 font-bold">Preço</th>
                    <th className="px-4 py-3 font-bold">Entrega</th>
                    <th className="px-4 py-3 font-bold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700 dark:divide-[#243955]/70 dark:text-slate-200">
                  {pecas.map((peca) => {
                    const loja = extrairLoja(
                      peca.suppliers as RelacaoLoja | RelacaoLoja[] | null
                    );
                    return (
                      <tr
                        key={peca.id}
                        className="transition hover:bg-slate-50 dark:hover:bg-white/[0.03]"
                      >
                        <td className="px-4 py-2.5">
                          <div className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-[#243955] dark:bg-[#0b1626]">
                            {peca.image_url ? (
                              <a
                                href={peca.image_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="Ver foto ampliada"
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={peca.image_url}
                                  alt={peca.name}
                                  className="h-11 w-11 object-cover transition hover:scale-105"
                                />
                              </a>
                            ) : (
                              <ImageIcon className="h-4 w-4 text-slate-400 dark:text-slate-500" />
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-bold text-[#0f294a] dark:text-white">
                            {peca.name}
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                            {peca.car_brand ? `${peca.car_brand} • ` : ""}
                            {peca.external_sku ? `SKU: ${peca.external_sku} • ` : ""}
                            {peca.oem_code ? `OEM: ${peca.oem_code}` : "Sem OEM"}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-slate-700 dark:text-slate-200">
                          {loja?.name ?? "—"} ({loja?.city ?? "—"})
                        </td>
                        <td className="px-4 py-3 font-medium">{peca.condition}</td>
                        <td className="numero-tabular px-4 py-3 font-extrabold text-green-700 dark:text-green-400">
                          {formatarCentavosParaReal(peca.price_cents)}
                        </td>
                        <td className="numero-tabular px-4 py-3 text-slate-700 dark:text-slate-200">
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
                                  ? "border border-green-200 bg-green-50 text-green-800 hover:bg-green-100 dark:border-green-500/30 dark:bg-green-500/15 dark:text-green-300 dark:hover:bg-green-500/25"
                                  : "border border-slate-200 bg-slate-100 text-slate-600 hover:bg-slate-200 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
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
