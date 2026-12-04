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
    <div className="rounded-3xl border border-white/10 bg-[#121923] p-6">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-400/15 text-amber-300">
          <KeyRound className="h-5 w-5" />
        </span>
        <div>
          <h2 className="text-base font-extrabold text-white">
            Gerar Chave de API do PedePeça (Para o ERP da Loja Enviar Estoque — Push)
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Modo mais rápido e seguro: o sistema da loja envia atualizações direto
            para <code className="text-emerald-300">POST /api/integracoes/estoque</code>{" "}
            com <code className="text-slate-200">Authorization: Bearer &lt;chave&gt;</code>.
            Armazenamos apenas o hash SHA-256.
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
            className="block text-xs font-semibold text-slate-300"
          >
            Selecione a loja para gerar / rotacionar chave Push *
          </label>
          <select
            id="afiliado-push"
            name="afiliadoId"
            required
            className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#0b0f14] px-3.5 py-2.5 text-sm text-white focus:border-amber-300 focus:outline-none"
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
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-extrabold text-slate-950 transition hover:bg-amber-300 disabled:opacity-60"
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
              ? "border-amber-400/40 bg-amber-400/10 text-amber-100"
              : "border-rose-500/35 bg-rose-500/10 text-rose-200"
          }`}
        >
          <p className="font-bold">{estado.mensagem}</p>

          {estado.chaveGeradaUmaVez && (
            <div className="mt-3 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/15 bg-[#0b0f14] px-3.5 py-2.5">
                <code className="break-all font-mono text-xs text-emerald-300">
                  {estado.chaveGeradaUmaVez}
                </code>
                <button
                  type="button"
                  onClick={() => copiarChave(estado.chaveGeradaUmaVez!)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1.5 text-[11px] font-extrabold text-slate-950 hover:bg-emerald-400"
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

              <details className="rounded-xl border border-white/10 bg-[#0b0f14]/80 p-3 text-[11px] text-slate-300">
                <summary className="cursor-pointer font-bold text-white">
                  Ver exemplo JSON para enviar ao TI/ERP do comerciante
                </summary>
                <pre className="mt-2 overflow-x-auto text-[11px] text-cyan-200">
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
