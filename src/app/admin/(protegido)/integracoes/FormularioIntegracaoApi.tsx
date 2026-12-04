"use client";

import { useActionState, useState } from "react";
import { CheckCircle2, Loader2, Lock, Plug } from "lucide-react";
import {
  salvarIntegracaoApiAdmin,
  type ResultadoIntegracaoAdmin,
} from "@/lib/estoque/acoesEstoqueIntegracoes";

interface OpcaoAfiliado {
  id: string;
  nome: string;
  cidade: string;
}

export function FormularioIntegracaoApi({
  afiliados,
}: {
  afiliados: OpcaoAfiliado[];
}) {
  const [modoSincronizacao, setModoSincronizacao] = useState("PULL_EXTERNO");
  const [tipoAuth, setTipoAuth] = useState("BEARER");

  const [estado, acaoEnviar, enviando] = useActionState<
    ResultadoIntegracaoAdmin | null,
    FormData
  >(salvarIntegracaoApiAdmin, null);

  return (
    <form
      action={acaoEnviar}
      className="superficie-card rounded-2xl p-4 sm:p-6"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-extrabold tracking-tight text-[#0f294a] dark:text-white">
            Conectar API Externa do Estoque do Comerciante (ERP / Sistema Atual)
          </h2>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
            Para lojistas que querem continuar gerenciando o estoque no ERP atual.
            Somente URLs{" "}
            <code className="rounded bg-slate-100 px-1 py-0.5 font-semibold text-[#0f294a] dark:bg-[#0e1b2d] dark:text-orange-300">
              https://
            </code>{" "}
            são aceitas e credenciais são salvas criptografadas (AES-256-GCM).
          </p>
        </div>
        <span className="hidden shrink-0 items-center gap-1 rounded-full border border-green-200 bg-green-50 px-2.5 py-1 text-[11px] font-bold text-green-800 dark:border-green-500/30 dark:bg-green-500/15 dark:text-green-300 sm:inline-flex">
          <Lock className="h-3 w-3" />
          AES-256-GCM + Anti-SSRF
        </span>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label
            htmlFor="afiliado-api"
            className="block text-xs font-bold text-slate-700 dark:text-slate-200"
          >
            Loja / CDV Afiliado *
          </label>
          <select
            id="afiliado-api"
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

        <div>
          <label
            htmlFor="provedor-api"
            className="block text-xs font-bold text-slate-700 dark:text-slate-200"
          >
            Sistema / ERP do Comerciante *
          </label>
          <select
            id="provedor-api"
            name="provedor"
            defaultValue="API_PROPRIA_JSON"
            className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
          >
            <option value="API_PROPRIA_JSON">API Própria REST (JSON)</option>
            <option value="BLING">Bling ERP</option>
            <option value="TINY">Tiny ERP</option>
            <option value="OMIE">Omie ERP</option>
            <option value="FEED_CSV_URL">Feed CSV/JSON Remoto (URL HTTPS)</option>
            <option value="WEBHOOK_ENTRADA">Somente Push para o PedePeça</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="modo-sinc"
            className="block text-xs font-bold text-slate-700 dark:text-slate-200"
          >
            Modo de Sincronização *
          </label>
          <select
            id="modo-sinc"
            name="modoSincronizacao"
            value={modoSincronizacao}
            onChange={(e) => setModoSincronizacao(e.target.value)}
            className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
          >
            <option value="PULL_EXTERNO">
              Pull — PedePeça consulta a API da loja
            </option>
            <option value="PUSH_PEDEPECA">
              Push — ERP da loja envia para o PedePeça
            </option>
            <option value="HIBRIDO">Híbrido (Pull + Push)</option>
          </select>
        </div>

        <div className="sm:col-span-2">
          <label
            htmlFor="endpoint-api"
            className="block text-xs font-bold text-slate-700 dark:text-slate-200"
          >
            URL do Endpoint de Estoque (HTTPS)
            {modoSincronizacao !== "PUSH_PEDEPECA" ? " *" : " (opcional)"}
          </label>
          <input
            id="endpoint-api"
            name="endpointUrl"
            type="url"
            required={modoSincronizacao !== "PUSH_PEDEPECA"}
            placeholder="https://api.suautopeca.com.br/v1/estoque"
            className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-base text-slate-900 placeholder:text-slate-400 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white dark:placeholder:text-slate-500 sm:text-xs"
          />
        </div>

        <div>
          <label
            htmlFor="intervalo-api"
            className="block text-xs font-bold text-slate-700 dark:text-slate-200"
          >
            Intervalo de Sincronização (min)
          </label>
          <input
            id="intervalo-api"
            name="intervaloMinutos"
            type="number"
            min={15}
            max={1440}
            defaultValue={60}
            className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
          />
        </div>

        <div>
          <label
            htmlFor="tipo-auth"
            className="block text-xs font-bold text-slate-700 dark:text-slate-200"
          >
            Autenticação da API Externa
          </label>
          <select
            id="tipo-auth"
            name="tipoAutenticacao"
            value={tipoAuth}
            onChange={(e) => setTipoAuth(e.target.value)}
            className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
          >
            <option value="BEARER">Bearer Token (Authorization)</option>
            <option value="API_KEY_HEADER">Chave em Header customizado</option>
            <option value="BASIC">Basic Auth (usuario:senha)</option>
            <option value="NONE">Sem autenticação (feed público HTTPS)</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="nome-header"
            className="block text-xs font-bold text-slate-700 dark:text-slate-200"
          >
            Nome do Cabeçalho HTTP
          </label>
          <input
            id="nome-header"
            name="nomeCabecalhoAuth"
            type="text"
            defaultValue={tipoAuth === "API_KEY_HEADER" ? "X-API-Key" : "Authorization"}
            className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-base text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-xs"
          />
        </div>

        <div>
          <label
            htmlFor="segredo-api"
            className="block text-xs font-bold text-slate-700 dark:text-slate-200"
          >
            Token / Chave Secreta da API
          </label>
          <input
            id="segredo-api"
            name="segredoApi"
            type="password"
            autoComplete="new-password"
            disabled={tipoAuth === "NONE"}
            placeholder={
              tipoAuth === "NONE"
                ? "Não necessário"
                : "Cole o token (será criptografado)"
            }
            className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-orange-500 focus:outline-none disabled:bg-slate-100 disabled:opacity-60 dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white dark:placeholder:text-slate-500 dark:disabled:bg-[#0e1b2d] sm:text-xs"
          />
        </div>
      </div>

      {estado && (
        <div
          role="status"
          className={`mt-4 flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-bold ${
            estado.sucesso
              ? "border-green-200 bg-green-50 text-green-800 dark:border-green-500/35 dark:bg-green-500/15 dark:text-green-200"
              : "border-red-200 bg-red-50 text-red-700 dark:border-red-500/35 dark:bg-red-500/15 dark:text-red-200"
          }`}
        >
          {estado.sucesso && <CheckCircle2 className="h-4 w-4 shrink-0" />}
          <span>{estado.mensagem}</span>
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
              Criptografando e salvando...
            </>
          ) : (
            <>
              <Plug className="h-4 w-4" />
              Salvar Configuração de API
            </>
          )}
        </button>
      </div>
    </form>
  );
}
