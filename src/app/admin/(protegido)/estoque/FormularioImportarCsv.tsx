"use client";

import { useActionState, useRef } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Loader2,
  Upload,
} from "lucide-react";
import {
  importarCsvEstoqueAdmin,
  type ResultadoImportacaoCsv,
} from "@/lib/estoque/acoesEstoqueIntegracoes";
import { MODELO_CSV_ESTOQUE } from "@/lib/estoque/importadorCsv";

interface OpcaoAfiliado {
  id: string;
  nome: string;
  cidade: string;
  codigoCdv: string | null;
}

export function FormularioImportarCsv({
  afiliados,
}: {
  afiliados: OpcaoAfiliado[];
}) {
  const refFormulario = useRef<HTMLFormElement>(null);
  const [estado, acaoEnviar, enviando] = useActionState<
    ResultadoImportacaoCsv | null,
    FormData
  >(importarCsvEstoqueAdmin, null);

  function baixarModeloCsv() {
    const blob = new Blob([`\uFEFF${MODELO_CSV_ESTOQUE}`], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const ancora = document.createElement("a");
    ancora.href = url;
    ancora.download = "modelo-estoque-pedepeca.csv";
    document.body.appendChild(ancora);
    ancora.click();
    ancora.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <form
      ref={refFormulario}
      action={acaoEnviar}
      className="superficie-card rounded-2xl p-4 sm:p-6"
    >
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-base font-extrabold tracking-tight text-[#0f294a] dark:text-white">
            Importar Estoque em Lote (Planilha CSV / Excel)
          </h2>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
            Ideal para comerciantes migrarem o catálogo em 2 minutos. Itens com{" "}
            <code className="rounded bg-slate-100 px-1 py-0.5 font-semibold text-[#0f294a] dark:bg-[#0e1b2d] dark:text-orange-300">
              sku_externo
            </code>{" "}
            são atualizados automaticamente sem duplicar.
          </p>
        </div>

        <button
          type="button"
          onClick={baixarModeloCsv}
          className="inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-bold text-[#0f294a] transition hover:bg-slate-100 dark:border-[#2a4365] dark:bg-[#192d48] dark:text-slate-100 dark:hover:bg-[#223b5e]"
        >
          <Download className="h-4 w-4 text-orange-600 dark:text-orange-400" />
          Baixar Modelo CSV
        </button>
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <div>
          <label
            htmlFor="afiliado-csv"
            className="block text-xs font-bold text-slate-700 dark:text-slate-200"
          >
            Loja ou Desmanche (CDV) de destino *
          </label>
          <select
            id="afiliado-csv"
            name="afiliadoId"
            required
            className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
          >
            <option value="">Selecione um afiliado...</option>
            {afiliados.map((a) => (
              <option key={a.id} value={a.id}>
                {a.nome} — {a.cidade}
                {a.codigoCdv ? ` (${a.codigoCdv})` : ""}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="arquivo-csv"
            className="block text-xs font-bold text-slate-700 dark:text-slate-200"
          >
            Arquivo .CSV (até 2 MB / 1.000 peças por vez)
          </label>
          <input
            id="arquivo-csv"
            name="arquivoCsv"
            type="file"
            accept=".csv,text/csv"
            className="mt-1.5 block min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-orange-50 file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-orange-800 hover:file:bg-orange-100 dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-slate-200 dark:file:bg-orange-500/20 dark:file:text-orange-200"
          />
        </div>

        <div className="md:col-span-2">
          <label
            htmlFor="csv-colado"
            className="block text-xs font-bold text-slate-700 dark:text-slate-200"
          >
            Ou cole as linhas CSV diretamente aqui (opcional)
          </label>
          <textarea
            id="csv-colado"
            name="csvColado"
            rows={4}
            placeholder={MODELO_CSV_ESTOQUE}
            className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 p-3 font-mono text-base text-slate-800 placeholder:text-slate-400 focus:border-orange-500 focus:bg-white focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-[#0b1626] sm:text-xs"
          />
        </div>
      </div>

      {estado && (
        <div
          role="status"
          className={`mt-4 rounded-xl border px-4 py-3 text-xs ${
            estado.sucesso
              ? "border-green-200 bg-green-50 text-green-800 dark:border-green-500/35 dark:bg-green-500/15 dark:text-green-200"
              : "border-red-200 bg-red-50 text-red-700 dark:border-red-500/35 dark:bg-red-500/15 dark:text-red-200"
          }`}
        >
          <div className="flex items-center gap-2 font-bold">
            {estado.sucesso ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0" />
            )}
            <span>{estado.mensagem}</span>
          </div>

          {estado.erros && estado.erros.length > 0 && (
            <ul className="mt-2 list-disc space-y-1 pl-5 text-[11px] text-amber-800 dark:text-amber-200">
              {estado.erros.map((erro, idx) => (
                <li key={`${erro.linha}-${idx}`}>
                  Linha {erro.linha}: {erro.motivo}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="mt-5 flex justify-end">
        <button
          type="submit"
          disabled={enviando || afiliados.length === 0}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#0f294a] px-5 py-2.5 text-xs font-extrabold text-white shadow-xs transition hover:bg-[#173a66] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-500 sm:w-auto"
        >
          {enviando ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Importando estoque...
            </>
          ) : (
            <>
              <Upload className="h-4 w-4" />
              Validar e Importar CSV
            </>
          )}
        </button>
      </div>
    </form>
  );
}
