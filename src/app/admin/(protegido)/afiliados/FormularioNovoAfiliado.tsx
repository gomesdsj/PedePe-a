"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { CheckCircle2, Loader2, Plus, ShieldCheck } from "lucide-react";
import {
  cadastrarAfiliadoAdmin,
  type ResultadoAcaoAdmin,
} from "@/lib/admin/acoesAdmin";

const CIDADES_SUGERIDAS = [
  "Criciúma",
  "São Leopoldo",
  "Novo Hamburgo",
] as const;

export function FormularioNovoAfiliado() {
  const referenciaFormulario = useRef<HTMLFormElement>(null);
  const [cidadeSelecionada, setCidadeSelecionada] = useState<string>("Criciúma");
  const [outraCidade, setOutraCidade] = useState<string>("");
  const [vendeUsadaCdv, setVendeUsadaCdv] = useState<boolean>(false);

  const [estadoAcao, acaoEnviar, enviando] = useActionState<
    ResultadoAcaoAdmin | null,
    FormData
  >(cadastrarAfiliadoAdmin, null);

  useEffect(() => {
    if (estadoAcao?.sucesso) {
      referenciaFormulario.current?.reset();
      setCidadeSelecionada("Criciúma");
      setOutraCidade("");
      setVendeUsadaCdv(false);
    }
  }, [estadoAcao]);

  const cidadeFinal =
    cidadeSelecionada === "OUTRA" ? outraCidade : cidadeSelecionada;

  return (
    <form
      ref={referenciaFormulario}
      action={acaoEnviar}
      className="superficie-card rounded-2xl p-4 sm:p-6"
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-extrabold text-[#0f294a] dark:text-white">
            Cadastrar Nova Autopeça ou Desmanche (CDV)
          </h2>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
            Telefones são normalizados automaticamente para o padrão E.164 (ex.:
            5548999998888).
          </p>
        </div>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label
            htmlFor="nome-afiliado"
            className="block text-xs font-bold text-slate-700 dark:text-slate-200"
          >
            Nome da Loja ou CDV *
          </label>
          <input
            id="nome-afiliado"
            name="nome"
            type="text"
            required
            placeholder="Ex.: AutoPeças Sul Criciúma"
            className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white dark:placeholder:text-slate-500 sm:text-sm"
          />
        </div>

        <div>
          <label
            htmlFor="telefone-afiliado"
            className="block text-xs font-bold text-slate-700 dark:text-slate-200"
          >
            WhatsApp (com DDD) *
          </label>
          <input
            id="telefone-afiliado"
            name="telefone"
            type="tel"
            required
            placeholder="Ex.: (48) 99999-8888"
            className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white dark:placeholder:text-slate-500 sm:text-sm"
          />
        </div>

        <div>
          <label
            htmlFor="seletor-cidade"
            className="block text-xs font-bold text-slate-700 dark:text-slate-200"
          >
            Cidade *
          </label>
          <select
            id="seletor-cidade"
            value={cidadeSelecionada}
            onChange={(e) => setCidadeSelecionada(e.target.value)}
            className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
          >
            {CIDADES_SUGERIDAS.map((cidade) => (
              <option key={cidade} value={cidade}>
                {cidade}
              </option>
            ))}
            <option value="OUTRA">Outra cidade...</option>
          </select>
          <input type="hidden" name="cidade" value={cidadeFinal} />
        </div>

        {cidadeSelecionada === "OUTRA" && (
          <div>
            <label
              htmlFor="outra-cidade"
              className="block text-xs font-bold text-slate-700 dark:text-slate-200"
            >
              Digite a cidade *
            </label>
            <input
              id="outra-cidade"
              type="text"
              required
              value={outraCidade}
              onChange={(e) => setOutraCidade(e.target.value)}
              placeholder="Ex.: Içara ou Campo Bom"
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white dark:placeholder:text-slate-500 sm:text-sm"
            />
          </div>
        )}

        <div>
          <label
            htmlFor="marcas-afiliado"
            className="block text-xs font-bold text-slate-700 dark:text-slate-200"
          >
            Marcas atendidas (separadas por vírgula)
          </label>
          <input
            id="marcas-afiliado"
            name="marcasTexto"
            type="text"
            defaultValue="TODAS"
            placeholder="Ex.: Chevrolet, Volkswagen, Fiat ou TODAS"
            className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white dark:placeholder:text-slate-500 sm:text-sm"
          />
        </div>

        <div>
          <label
            htmlFor="especialidades-afiliado"
            className="block text-xs font-bold text-slate-700 dark:text-slate-200"
          >
            Especialidades (separadas por vírgula)
          </label>
          <input
            id="especialidades-afiliado"
            name="especialidadesTexto"
            type="text"
            defaultValue="GERAL"
            placeholder="Ex.: Funilaria, Faróis, Motor, Suspensão"
            className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white dark:placeholder:text-slate-500 sm:text-sm"
          />
        </div>

        <div>
          <label
            htmlFor="plano-afiliado"
            className="block text-xs font-bold text-slate-700 dark:text-slate-200"
          >
            Plano inicial
          </label>
          <select
            id="plano-afiliado"
            name="statusPlano"
            defaultValue="TRIAL"
            className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
          >
            <option value="TRIAL">Trial — 60 dias grátis (Piloto)</option>
            <option value="ACTIVE">Ativo (Plano Pago)</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="pix-afiliado"
            className="block text-xs font-bold text-slate-700 dark:text-slate-200"
          >
            Chave Pix comercial (opcional)
          </label>
          <input
            id="pix-afiliado"
            name="chavePix"
            type="text"
            placeholder="CNPJ, e-mail ou telefone Pix"
            className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white dark:placeholder:text-slate-500 sm:text-sm"
          />
        </div>

        <div className="sm:col-span-2">
          <span className="block text-xs font-bold text-slate-700 dark:text-slate-200">
            Tipos de peça que esta loja fornece *
          </span>
          <div className="mt-2 flex flex-wrap gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:border-[#243955] dark:bg-[#0e1b2d] dark:text-slate-100">
              <input
                type="checkbox"
                name="tiposPeca"
                value="NOVA_ORIGINAL"
                defaultChecked
                className="accent-orange-600"
              />
              Nova Original
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:border-[#243955] dark:bg-[#0e1b2d] dark:text-slate-100">
              <input
                type="checkbox"
                name="tiposPeca"
                value="PARALELA"
                defaultChecked
                className="accent-orange-600"
              />
              Paralela / Reposição
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-orange-200 bg-orange-50 px-3.5 py-2 text-xs font-bold text-orange-800 dark:border-orange-500/35 dark:bg-orange-500/15 dark:text-orange-200">
              <input
                type="checkbox"
                name="tiposPeca"
                value="USADA_CDV"
                checked={vendeUsadaCdv}
                onChange={(e) => setVendeUsadaCdv(e.target.checked)}
                className="accent-orange-600"
              />
              Usada (Desmanche CDV)
            </label>
          </div>
        </div>

        {vendeUsadaCdv && (
          <div className="sm:col-span-2 lg:col-span-3">
            <label
              htmlFor="codigo-cdv"
              className="flex items-center gap-1.5 text-xs font-bold text-orange-800 dark:text-orange-300"
            >
              <ShieldCheck className="h-4 w-4 text-orange-600 dark:text-orange-400" />
              Código de Credenciamento CDV (Detran) * — obrigatório para peças usadas
            </label>
            <input
              id="codigo-cdv"
              name="codigoCdv"
              type="text"
              required={vendeUsadaCdv}
              placeholder="Ex.: CDV-SC-0142 ou CDV-RS-0891"
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-orange-300 bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-orange-500 focus:outline-none dark:border-orange-500/40 dark:bg-[#0b1626] dark:text-white dark:placeholder:text-slate-500 sm:max-w-md sm:text-sm"
            />
          </div>
        )}
      </div>

      {estadoAcao && (
        <div
          role="status"
          className={`mt-4 flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-bold ${
            estadoAcao.sucesso
              ? "border-green-200 bg-green-50 text-green-800 dark:border-green-500/35 dark:bg-green-500/15 dark:text-green-200"
              : "border-red-200 bg-red-50 text-red-700 dark:border-red-500/35 dark:bg-red-500/15 dark:text-red-200"
          }`}
        >
          {estadoAcao.sucesso && <CheckCircle2 className="h-4 w-4 shrink-0" />}
          <span>{estadoAcao.mensagem}</span>
        </div>
      )}

      <div className="mt-5 flex justify-end">
        <button
          type="submit"
          disabled={enviando}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-orange-600 px-5 py-2.5 text-xs font-extrabold text-white shadow-xs transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
        >
          {enviando ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Salvando no Supabase...
            </>
          ) : (
            <>
              <Plus className="h-4 w-4" />
              Salvar Afiliado
            </>
          )}
        </button>
      </div>
    </form>
  );
}
