"use client";

import { useActionState, useState } from "react";
import { Check, Copy, KeyRound, Loader2 } from "lucide-react";
import {
  gerarChavePushAfiliadoAdmin,
  type ResultadoIntegracaoAdmin,
} from "@/lib/estoque/acoesEstoqueIntegracoes";

interface OpcaoAfiliado {
  id: string;
  nome: string;
  cidade: string;
}

export function GeradorChavePush({
  afiliados,
}: {
  afiliados: OpcaoAfiliado[];
}) {
  const [copiado, setCopiado] = useState(false);
  const [estado, acaoGerar, gerando] = useActionState<
    ResultadoIntegracaoAdmin | null,
    FormData
  >(gerarChavePushAfiliadoAdmin, null);

  async function copiarChave(valor: string) {
    try {
      await navigator.clipboard.writeText(valor);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      // Fallback silencioso
    }
  }

  return (
    <div className="superficie-card rounded-2xl p-4 sm:p-6">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-orange-200 bg-orange-50 text-orange-600 dark:border-orange-500/30 dark:bg-orange-500/15 dark:text-orange-300">
          <KeyRound className="h-5 w-5" />
        </span>
        <div>
          <h2 className="text-base font-extrabold tracking-tight text-[#0f294a] dark:text-white">
            Gerar Chave de API do PedePeça (Para o ERP da Loja Enviar Estoque — Push)
          </h2>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
            Modo mais rápido e seguro: o sistema da loja envia atualizações direto
            para{" "}
            <code className="rounded bg-slate-100 px-1 py-0.5 font-semibold text-green-800 dark:bg-[#0e1b2d] dark:text-green-300">
              POST /api/integracoes/estoque
            </code>{" "}
            com{" "}
            <code className="rounded bg-slate-100 px-1 py-0.5 font-semibold text-slate-800 dark:bg-[#0e1b2d] dark:text-slate-200">
              Authorization: Bearer &lt;chave&gt;
            </code>
            . Armazenamos apenas o hash SHA-256.
          </p>
        </div>
      </div>

      <form
        action={acaoGerar}
        className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end"
      >
        <div className="flex-1">
          <label
            htmlFor="afiliado-push"
            className="block text-xs font-bold text-slate-700 dark:text-slate-200"
          >
            Selecione a loja para gerar / rotacionar chave Push *
          </label>
          <select
            id="afiliado-push"
            name="afiliadoId"
            required
            className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
          >
            <option value="">Selecione um afiliado...</option>
            {afiliados.map((a) => (
              <option key={a.id} value={a.id}>
                {a.nome} — {a.cidade}
              </option>
            ))}
          </select>
        </div>

        <button
          type="submit"
          disabled={gerando || afiliados.length === 0}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-orange-600 px-5 py-2.5 text-xs font-extrabold text-white shadow-xs transition hover:bg-orange-700 disabled:opacity-60"
        >
          {gerando ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Gerando...
            </>
          ) : (
            <>
              <KeyRound className="h-4 w-4" />
              Gerar Chave API
            </>
          )}
        </button>
      </form>

      {estado && (
        <div
          role="status"
          className={`mt-4 rounded-2xl border p-4 text-xs ${
            estado.sucesso
              ? "border-orange-200 bg-orange-50 text-orange-950 dark:border-orange-500/35 dark:bg-orange-500/15 dark:text-orange-100"
              : "border-red-200 bg-red-50 text-red-700 dark:border-red-500/35 dark:bg-red-500/15 dark:text-red-200"
          }`}
        >
          <p className="font-bold">{estado.mensagem}</p>

          {estado.chaveGeradaUmaVez && (
            <div className="mt-3 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 dark:border-[#2a4365] dark:bg-[#0b1626]">
                <code className="break-all font-mono text-xs font-bold text-[#0f294a] dark:text-orange-300">
                  {estado.chaveGeradaUmaVez}
                </code>
                <button
                  type="button"
                  onClick={() => copiarChave(estado.chaveGeradaUmaVez!)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#0f294a] px-3 py-1.5 text-[11px] font-extrabold text-white hover:bg-[#173a66] dark:bg-orange-600 dark:hover:bg-orange-500"
                >
                  {copiado ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      Copiada!
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copiar Chave
                    </>
                  )}
                </button>
              </div>

              <details className="rounded-xl border border-slate-200 bg-white p-3 text-[11px] text-slate-700 dark:border-[#243955] dark:bg-[#0e1b2d] dark:text-slate-300">
                <summary className="cursor-pointer font-bold text-[#0f294a] dark:text-white">
                  Ver exemplo JSON para enviar ao TI/ERP do comerciante
                </summary>
                <pre className="mt-2 overflow-x-auto rounded-lg bg-slate-900 p-3 text-[11px] text-orange-200">
{`POST /api/integracoes/estoque
Authorization: Bearer ${estado.chaveGeradaUmaVez}
Content-Type: application/json

{
  "pecas": [
    {
      "skuExterno": "ERP-1029",
      "nome": "Farol Direito Onix 2021",
      "codigoOem": "52165214",
      "marcaCarro": "Chevrolet",
      "condicao": "PARALELA",
      "precoCentavos": 41000,
      "prazoEntregaMinutos": 45,
      "emEstoque": true
    }
  ]
}`}
                </pre>
              </details>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
