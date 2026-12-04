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
      className="rounded-3xl border border-white/10 bg-[#121923] p-6"
    >
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-base font-extrabold text-white">
            Importar Estoque em Lote (Planilha CSV / Excel)
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Ideal para comerciantes migrarem o catálogo em 2 minutos. Itens com{" "}
            <code className="text-slate-200">sku_externo</code> são atualizados
            automaticamente sem duplicar.
          </p>
        </div>

        <button
          type="button"
          onClick={baixarModeloCsv}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/20"
        >
          <Download className="h-4 w-4" />
          Baixar Modelo CSV
        </button>
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <div>
          <label
            htmlFor="afiliado-csv"
            className="block text-xs font-semibold text-slate-300"
          >
            Loja ou Desmanche (CDV) de destino *
          </label>
          <select
            id="afiliado-csv"
            name="afiliadoId"
            required
            className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0f14] px-3.5 py-2.5 text-base text-white focus:border-emerald-400 focus:outline-none sm:text-sm"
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
            className="block text-xs font-semibold text-slate-300"
          >
            Arquivo .CSV (até 2 MB / 1.000 peças por vez)
          </label>
          <input
            id="arquivo-csv"
            name="arquivoCsv"
            type="file"
            accept=".csv,text/csv"
            className="mt-1.5 block w-full rounded-xl border border-white/15 bg-[#0b0f14] px-3 py-2 text-xs text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-500/20 file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-emerald-300 hover:file:bg-emerald-500/30"
          />
        </div>

        <div className="md:col-span-2">
          <label
            htmlFor="csv-colado"
            className="block text-xs font-semibold text-slate-300"
          >
            Ou cole as linhas CSV diretamente aqui (opcional)
          </label>
          <textarea
            id="csv-colado"
            name="csvColado"
            rows={4}
            placeholder={MODELO_CSV_ESTOQUE}
            className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#0b0f14] p-3 font-mono text-xs text-slate-200 placeholder:text-slate-600 focus:border-emerald-400 focus:outline-none"
          />
        </div>
      </div>

      {estado && (
        <div
          role="status"
          className={`mt-4 rounded-xl border px-4 py-3 text-xs ${
            estado.sucesso
              ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-200"
              : "border-rose-500/35 bg-rose-500/10 text-rose-200"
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
            <ul className="mt-2 list-disc space-y-1 pl-5 text-[11px] text-amber-200">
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
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-xs font-extrabold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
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
