"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Camera, CheckCircle2, ImagePlus, Loader2, Plus, X } from "lucide-react";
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
  const [previaFoto, setPreviaFoto] = useState<string | null>(null);
  const [estado, acaoEnviar, enviando] = useActionState<
    ResultadoIntegracaoAdmin | null,
    FormData
  >(cadastrarPecaAvulsaAdmin, null);

  useEffect(() => {
    if (estado?.sucesso) {
      refForm.current?.reset();
      setPreviaFoto(null);
    }
  }, [estado]);

  function aoSelecionarFoto(arquivo?: File) {
    if (previaFoto) {
      URL.revokeObjectURL(previaFoto);
    }
    if (!arquivo) {
      setPreviaFoto(null);
      return;
    }
    setPreviaFoto(URL.createObjectURL(arquivo));
  }

  return (
    <form
      ref={refForm}
      action={acaoEnviar}
      className="superficie-card rounded-2xl p-4 sm:p-6"
    >
      <div className="flex items-start gap-2.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-orange-200 bg-orange-50 text-orange-600 dark:border-orange-500/30 dark:bg-orange-500/15 dark:text-orange-300">
          <Camera className="h-4 w-4" />
        </span>
        <div>
          <h2 className="text-base font-extrabold tracking-tight text-[#0f294a] dark:text-white">
            Cadastrar Peça com Foto (Câmera ou Galeria)
          </h2>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
            Tire foto da peça no balcão/pátio (JPG, PNG ou WEBP até 5 MB) ou
            informe o link HTTPS da imagem.
          </p>
        </div>
      </div>

      <div className="mt-4 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
            Loja / CDV *
          </label>
          <select
            name="afiliadoId"
            required
            className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-xs"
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
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
            Nome / Descrição da Peça *
          </label>
          <input
            name="nome"
            type="text"
            required
            placeholder="Ex.: Farol Direito Onix 2021"
            className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white dark:placeholder:text-slate-500 sm:text-xs"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
            SKU Externo (opcional)
          </label>
          <input
            name="skuExterno"
            type="text"
            placeholder="Ex.: SKU-102"
            className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white dark:placeholder:text-slate-500 sm:text-xs"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
            Código OEM
          </label>
          <input
            name="codigoOem"
            type="text"
            placeholder="Ex.: 52165214"
            className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white dark:placeholder:text-slate-500 sm:text-xs"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
            Marca do Carro
          </label>
          <input
            name="marcaCarro"
            type="text"
            placeholder="Ex.: Chevrolet"
            className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white dark:placeholder:text-slate-500 sm:text-xs"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
            Condição *
          </label>
          <select
            name="condicao"
            defaultValue="PARALELA"
            className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-xs"
          >
            <option value="NOVA_ORIGINAL">Nova Original</option>
            <option value="PARALELA">Paralela</option>
            <option value="USADA_CDV">Usada (CDV)</option>
          </select>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
              Preço (R$) *
            </label>
            <input
              name="precoTexto"
              type="text"
              required
              placeholder="320,00"
              className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white dark:placeholder:text-slate-500 sm:text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
              Prazo (min) *
            </label>
            <input
              name="prazoEntregaMinutos"
              type="number"
              min={0}
              defaultValue={45}
              required
              className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-xs"
            />
          </div>
        </div>

        {/* Bloco da Foto da Peça */}
        <div className="sm:col-span-2">
          <label
            htmlFor="foto-arquivo-peca"
            className="block text-xs font-bold text-slate-700 dark:text-slate-200"
          >
            Foto da Peça (upload / câmera do celular)
          </label>
          <div className="mt-1 flex items-center gap-3">
            <input
              id="foto-arquivo-peca"
              name="fotoArquivo"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => aoSelecionarFoto(e.target.files?.[0])}
              className="block min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-orange-50 file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-orange-800 hover:file:bg-orange-100 dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-slate-200 dark:file:bg-orange-500/20 dark:file:text-orange-200"
            />
            {previaFoto && (
              <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-orange-300 bg-slate-100 dark:border-orange-500/40 dark:bg-[#0b1626]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previaFoto}
                  alt="Prévia da foto da peça"
                  className="h-full w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => aoSelecionarFoto(undefined)}
                  aria-label="Remover prévia"
                  className="absolute top-0.5 right-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-slate-900/80 text-white"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="sm:col-span-2">
          <label
            htmlFor="foto-url-peca"
            className="flex items-center gap-1 text-xs font-bold text-slate-700 dark:text-slate-200"
          >
            <ImagePlus className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
            Ou link HTTPS da foto (opcional)
          </label>
          <input
            id="foto-url-peca"
            name="fotoUrl"
            type="url"
            placeholder="https://cdn.suautopeca.com.br/fotos/farol-onix.jpg"
            className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white dark:placeholder:text-slate-500 sm:text-xs"
          />
        </div>
      </div>

      {estado && (
        <div
          role="status"
          className={`mt-4 flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-bold ${
            estado.sucesso
              ? "border-green-200 bg-green-50 text-green-800 dark:border-green-500/35 dark:bg-green-500/15 dark:text-green-200"
              : "border-red-200 bg-red-50 text-red-700 dark:border-red-500/35 dark:bg-red-500/15 dark:text-red-200"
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
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-orange-600 px-5 text-xs font-extrabold text-white shadow-xs transition hover:bg-orange-700 disabled:opacity-50 sm:w-auto"
        >
          {enviando ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Plus className="h-4 w-4" />
          )}
          Salvar Peça no Estoque
        </button>
      </div>
    </form>
  );
}
