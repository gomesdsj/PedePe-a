"use client";

import { useActionState, useEffect, useRef } from "react";
import { CheckCircle2, Loader2, Plus } from "lucide-react";
import {
  cadastrarPecaAvulsaAdmin,
  type ResultadoIntegracaoAdmin,
} from "@/lib/estoque/acoesEstoqueIntegracoes";

interface OpcaoAfiliado {
  id: string;
  nome: string;
  cidade: string;
}

export function FormularioPecaAvulsa({
  afiliados,
}: {
  afiliados: OpcaoAfiliado[];
}) {
  const refForm = useRef<HTMLFormElement>(null);
  const [estado, acaoEnviar, enviando] = useActionState<
    ResultadoIntegracaoAdmin | null,
    FormData
  >(cadastrarPecaAvulsaAdmin, null);

  useEffect(() => {
    if (estado?.sucesso) {
      refForm.current?.reset();
    }
  }, [estado]);

  return (
    <form
      ref={refForm}
      action={acaoEnviar}
      className="rounded-3xl border border-white/10 bg-[#121923] p-6"
    >
      <h2 className="text-base font-extrabold text-white">
        Cadastrar Peça Avulsa (Teste Rápido)
      </h2>
      <p className="mt-0.5 text-xs text-slate-400">
        Adicione uma peça individual no catálogo para validação instantânea.
      </p>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className="block text-xs font-semibold text-slate-300">
            Loja / CDV *
          </label>
          <select
            name="afiliadoId"
            required
            className="mt-1 w-full rounded-xl border border-white/15 bg-[#0b0f14] px-3 py-2 text-xs text-white focus:border-emerald-400 focus:outline-none"
          >
            <option value="">Selecione...</option>
            {afiliados.map((a) => (
              <option key={a.id} value={a.id}>
                {a.nome} ({a.cidade})
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-2">
          <label className="block text-xs font-semibold text-slate-300">
            Nome / Descrição da Peça *
          </label>
          <input
            name="nome"
            type="text"
            required
            placeholder="Ex.: Farol Direito Onix 2021"
            className="mt-1 w-full rounded-xl border border-white/15 bg-[#0b0f14] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-300">
            SKU Externo (opcional)
          </label>
          <input
            name="skuExterno"
            type="text"
            placeholder="Ex.: SKU-102"
            className="mt-1 w-full rounded-xl border border-white/15 bg-[#0b0f14] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-300">
            Código OEM
          </label>
          <input
            name="codigoOem"
            type="text"
            placeholder="Ex.: 52165214"
            className="mt-1 w-full rounded-xl border border-white/15 bg-[#0b0f14] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-300">
            Marca do Carro
          </label>
          <input
            name="marcaCarro"
            type="text"
            placeholder="Ex.: Chevrolet"
            className="mt-1 w-full rounded-xl border border-white/15 bg-[#0b0f14] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-300">
            Condição *
          </label>
          <select
            name="condicao"
            defaultValue="PARALELA"
            className="mt-1 w-full rounded-xl border border-white/15 bg-[#0b0f14] px-3 py-2 text-xs text-white focus:border-emerald-400 focus:outline-none"
          >
            <option value="NOVA_ORIGINAL">Nova Original</option>
            <option value="PARALELA">Paralela</option>
            <option value="USADA_CDV">Usada (CDV)</option>
          </select>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-xs font-semibold text-slate-300">
              Preço (R$) *
            </label>
            <input
              name="precoTexto"
              type="text"
              required
              placeholder="320,00"
              className="mt-1 w-full rounded-xl border border-white/15 bg-[#0b0f14] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-300">
              Prazo (min) *
            </label>
            <input
              name="prazoEntregaMinutos"
              type="number"
              min={0}
              defaultValue={45}
              required
              className="mt-1 w-full rounded-xl border border-white/15 bg-[#0b0f14] px-3 py-2 text-xs text-white focus:border-emerald-400 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {estado && (
        <div
          role="status"
          className={`mt-4 flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
            estado.sucesso
              ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-200"
              : "border-rose-500/35 bg-rose-500/10 text-rose-200"
          }`}
        >
          {estado.sucesso && <CheckCircle2 className="h-4 w-4 shrink-0" />}
          <span>{estado.mensagem}</span>
        </div>
      )}

      <div className="mt-4 flex justify-end">
        <button
          type="submit"
          disabled={enviando || afiliados.length === 0}
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-4 py-2 text-xs font-bold text-white transition hover:bg-white/15 disabled:opacity-50"
        >
          {enviando ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Plus className="h-3.5 w-3.5" />
          )}
          Adicionar Peça
        </button>
      </div>
    </form>
  );
}
