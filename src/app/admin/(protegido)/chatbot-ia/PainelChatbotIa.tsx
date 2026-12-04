"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import {
  Bot,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  GitBranch,
  Headset,
  Lock,
  Radio,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  XCircle,
} from "lucide-react";
import {
  salvarConfiguracaoChatbotIaAdmin,
  testarChatbotIaAdmin,
} from "@/lib/ia/acoesChatbotIa";
import {
  MODELOS_SUGERIDOS_POR_PROVEDOR,
  PROMPT_SISTEMA_IA_PADRAO,
  type ConfiguracaoChatbotIaView,
  type ProvedorIaChatbot,
} from "@/lib/ia/tiposChatbotIa";

interface PropriedadesPainelChatbotIa {
  configuracaoInicial: ConfiguracaoChatbotIaView;
  migracaoPendente: boolean;
}

const PERGUNTAS_EXEMPLO = [
  "Bom dia! Preciso de um farol esquerdo do Onix 2021, pode ser usado CDV.",
  "Qual o prazo de entrega em Criciúma?",
  "Quero falar com um atendente humano por favor.",
] as const;

export function PainelChatbotIa({
  configuracaoInicial,
  migracaoPendente,
}: PropriedadesPainelChatbotIa) {
  const [estadoSalvar, acaoSalvar, salvando] = useActionState(
    salvarConfiguracaoChatbotIaAdmin,
    null
  );
  const [estadoTeste, acaoTeste, testando] = useActionState(
    testarChatbotIaAdmin,
    null
  );

  const [provedor, setProvedor] = useState<ProvedorIaChatbot>(
    configuracaoInicial.provedor
  );
  const [modelo, setModelo] = useState(configuracaoInicial.modelo);
  const [promptSistema, setPromptSistema] = useState(
    configuracaoInicial.promptSistema
  );
  const [mostrarChave, setMostrarChave] = useState(false);
  const [perguntaTeste, setPerguntaTeste] = useState<string>(
    PERGUNTAS_EXEMPLO[0]
  );

  function selecionarProvedor(novoProvedor: ProvedorIaChatbot) {
    setProvedor(novoProvedor);
    const modelos = MODELOS_SUGERIDOS_POR_PROVEDOR[novoProvedor];
    if (modelos && modelos[0]) {
      setModelo(modelos[0]);
    }
  }

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-orange-200 bg-orange-50 px-2.5 py-0.5 text-[11px] font-bold text-orange-800 dark:border-orange-500/35 dark:bg-orange-500/15 dark:text-orange-200">
            <Sparkles className="h-3.5 w-3.5" />
            Assistente Automotivo com IA + Transbordo para Humano
          </div>
          <h1 className="mt-1.5 text-xl font-extrabold tracking-tight text-[#0f294a] dark:text-white sm:text-2xl">
            Configurações do Chatbot com IA
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Conecte Google Gemini, OpenAI, Anthropic ou API compatível para
            interpretar pedidos livres de oficinas no WhatsApp, respeitando as
            regras do seu balcão e transferindo para humano quando necessário.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/fluxos"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-bold text-[#0f294a] transition hover:bg-slate-50 dark:border-[#2a4365] dark:bg-[#122136] dark:text-slate-100 dark:hover:bg-[#192d48]"
          >
            <GitBranch className="h-3.5 w-3.5 text-orange-600 dark:text-orange-400" />
            Fluxo do Bot
          </Link>
          <Link
            href="/admin/canais"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-bold text-[#0f294a] transition hover:bg-slate-50 dark:border-[#2a4365] dark:bg-[#122136] dark:text-slate-100 dark:hover:bg-[#192d48]"
          >
            <Radio className="h-3.5 w-3.5 text-green-600 dark:text-green-400" />
            API WhatsApp
          </Link>
        </div>
      </div>

      {/* Faixa de Status */}
      <div className="superficie-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
        <div className="flex items-center gap-3">
          <span
            className={`flex h-10 w-10 items-center justify-center rounded-xl ${
              configuracaoInicial.habilitado
                ? "bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-300"
                : "bg-slate-100 text-slate-600 dark:bg-[#0b1626] dark:text-slate-400"
            }`}
          >
            <Bot className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-extrabold text-[#0f294a] dark:text-white">
              {configuracaoInicial.habilitado
                ? `IA Ativa — ${configuracaoInicial.provedor} (${configuracaoInicial.modelo})`
                : "Chatbot com IA desligado (operando somente no Fluxo Desenhado)"}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Modo: <strong>{configuracaoInicial.modoOperacao}</strong> • Chave
              API:{" "}
              <strong>
                {configuracaoInicial.possuiChaveSalva
                  ? "Criptografada (AES-256-GCM)"
                  : "Não configurada"}
              </strong>
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-bold text-slate-700 dark:border-[#243955] dark:bg-[#0b1626] dark:text-slate-200">
          <ShieldCheck className="h-3.5 w-3.5 text-green-600 dark:text-green-400" />
          Anti-SSRF + Chave nunca exposta no navegador
        </span>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Formulário Principal */}
        <section className="superficie-card rounded-2xl p-5 lg:col-span-7">
          <form action={acaoSalvar} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs font-extrabold text-[#0f294a] dark:border-[#243955] dark:bg-[#0b1626] dark:text-white">
                <input
                  type="checkbox"
                  name="habilitado"
                  defaultChecked={configuracaoInicial.habilitado}
                  className="h-4 w-4 rounded border-slate-300 text-orange-600 focus:ring-orange-500"
                />
                Ativar Chatbot com IA
              </label>

              <div>
                <label
                  htmlFor="modoOperacao"
                  className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
                >
                  Modo de atuação no WhatsApp
                </label>
                <select
                  id="modoOperacao"
                  name="modoOperacao"
                  defaultValue={configuracaoInicial.modoOperacao}
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
                >
                  <option value="APENAS_SUGESTAO">
                    Copiloto (apenas sugere para o atendente)
                  </option>
                  <option value="FALLBACK_FORA_FLUXO">
                    Fallback (atua quando foge do Fluxo do Bot)
                  </option>
                  <option value="AUTO_BOT_ATIVO">
                    Automático (responde enquanto Bot estiver ligado)
                  </option>
                  <option value="DESLIGADO">Desligado</option>
                </select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="provedor"
                  className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
                >
                  Provedor de IA *
                </label>
                <select
                  id="provedor"
                  name="provedor"
                  value={provedor}
                  onChange={(e) =>
                    selecionarProvedor(e.target.value as ProvedorIaChatbot)
                  }
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
                >
                  <option value="GEMINI">Google Gemini (Recomendado)</option>
                  <option value="OPENAI">OpenAI (ChatGPT API)</option>
                  <option value="ANTHROPIC">Anthropic (Claude API)</option>
                  <option value="OPENAI_COMPATIVEL">
                    API Compatível OpenAI (Groq / DeepSeek / OpenRouter)
                  </option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="modelo"
                  className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
                >
                  Modelo *
                </label>
                <input
                  id="modelo"
                  name="modelo"
                  type="text"
                  required
                  value={modelo}
                  onChange={(e) => setModelo(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-base text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
                />
              </div>
            </div>

            {/* Chips de modelos sugeridos */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                Sugestões:
              </span>
              {MODELOS_SUGERIDOS_POR_PROVEDOR[provedor].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setModelo(m)}
                  className={`rounded-lg border px-2 py-0.5 font-mono text-[11px] font-bold transition ${
                    modelo === m
                      ? "border-orange-500 bg-orange-50 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300"
                      : "border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 dark:border-[#243955] dark:bg-[#0b1626] dark:text-slate-300"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>

            {provedor === "OPENAI_COMPATIVEL" && (
              <div>
                <label
                  htmlFor="urlBase"
                  className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
                >
                  URL Base HTTPS (compatível OpenAI) *
                </label>
                <input
                  id="urlBase"
                  name="urlBase"
                  type="url"
                  required
                  defaultValue={configuracaoInicial.urlBase}
                  placeholder="Ex.: https://api.groq.com/openai/v1"
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-base text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
                />
              </div>
            )}

            <div>
              <div className="mb-1 flex flex-wrap items-center justify-between gap-1">
                <label
                  htmlFor="chaveApi"
                  className="text-xs font-bold text-slate-700 dark:text-slate-200"
                >
                  Chave de API (API Key)
                </label>
                {configuracaoInicial.possuiChaveSalva && (
                  <span className="text-[11px] font-bold text-green-700 dark:text-green-400">
                    ✓ Chave criptografada salva (deixe vazio para manter)
                  </span>
                )}
              </div>
              <div className="relative">
                <input
                  id="chaveApi"
                  name="chaveApi"
                  type={mostrarChave ? "text" : "password"}
                  placeholder={
                    configuracaoInicial.possuiChaveSalva
                      ? "••••••••••••••• (cole nova chave apenas para trocar)"
                      : "Cole a chave de API do provedor escolhido"
                  }
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white py-2 pr-11 pl-3 font-mono text-base text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
                />
                <button
                  type="button"
                  onClick={() => setMostrarChave((v) => !v)}
                  aria-label={mostrarChave ? "Ocultar chave" : "Mostrar chave"}
                  className="absolute top-1/2 right-2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/10"
                >
                  {mostrarChave ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <label
                  htmlFor="promptSistema"
                  className="text-xs font-bold text-slate-700 dark:text-slate-200"
                >
                  Instruções do Assistente (Prompt de Sistema) *
                </label>
                <button
                  type="button"
                  onClick={() => setPromptSistema(PROMPT_SISTEMA_IA_PADRAO)}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-orange-700 hover:underline dark:text-orange-300"
                >
                  <RotateCcw className="h-3 w-3" />
                  Restaurar padrão automotivo
                </button>
              </div>
              <textarea
                id="promptSistema"
                name="promptSistema"
                rows={5}
                required
                value={promptSistema}
                onChange={(e) => setPromptSistema(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white p-3 text-base leading-relaxed text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="temperatura"
                  className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
                >
                  Criatividade / Temperatura (0.0 a 1.5)
                </label>
                <input
                  id="temperatura"
                  name="temperatura"
                  type="number"
                  step="0.1"
                  min="0"
                  max="1.5"
                  defaultValue={configuracaoInicial.temperatura}
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="maxTokens"
                  className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
                >
                  Limite de Tokens por resposta
                </label>
                <input
                  id="maxTokens"
                  name="maxTokens"
                  type="number"
                  min="60"
                  max="2048"
                  defaultValue={configuracaoInicial.maxTokens}
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="palavrasTransferenciaTexto"
                className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                Palavras-gatilho para transferir imediatamente para humano
              </label>
              <input
                id="palavrasTransferenciaTexto"
                name="palavrasTransferenciaTexto"
                type="text"
                defaultValue={configuracaoInicial.palavrasTransferencia.join(
                  ", "
                )}
                placeholder="atendente, humano, falar com pessoa, reclamacao, cancelar"
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="mensagemFallback"
                className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                Mensagem de Fallback (caso a API de IA oscile)
              </label>
              <textarea
                id="mensagemFallback"
                name="mensagemFallback"
                rows={2}
                required
                defaultValue={configuracaoInicial.mensagemFallback}
                className="w-full rounded-xl border border-slate-300 bg-white p-3 text-base text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
              />
            </div>

            {/* Horário Comercial e Contexto do Catálogo */}
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-[#243955] dark:bg-[#0b1626]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
                  <input
                    type="checkbox"
                    name="somenteHorarioComercial"
                    defaultChecked={configuracaoInicial.somenteHorarioComercial}
                    className="h-4 w-4 rounded border-slate-300 text-orange-600 focus:ring-orange-500"
                  />
                  <Clock className="h-3.5 w-3.5 text-orange-600 dark:text-orange-400" />
                  Restringir respostas da IA ao horário comercial
                </label>

                <div className="flex items-center gap-2 text-xs">
                  <input
                    type="time"
                    name="horarioInicio"
                    defaultValue={configuracaoInicial.horarioInicio}
                    aria-label="Horário inicial"
                    className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-2 text-xs font-bold text-slate-800 dark:border-[#2a4365] dark:bg-[#122136] dark:text-white"
                  />
                  <span className="text-slate-500">até</span>
                  <input
                    type="time"
                    name="horarioFim"
                    defaultValue={configuracaoInicial.horarioFim}
                    aria-label="Horário final"
                    className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-2 text-xs font-bold text-slate-800 dark:border-[#2a4365] dark:bg-[#122136] dark:text-white"
                  />
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <input
                  type="checkbox"
                  name="usarContextoCatalogo"
                  defaultChecked={configuracaoInicial.usarContextoCatalogo}
                  className="h-4 w-4 rounded border-slate-300 text-orange-600 focus:ring-orange-500"
                />
                Permitir que a IA consulte peças cadastradas no estoque antes de
                responder
              </label>
            </div>

            {estadoSalvar && (
              <div
                className={`flex items-start gap-2 rounded-xl border p-3 text-xs font-semibold ${
                  estadoSalvar.sucesso
                    ? "border-green-200 bg-green-50 text-green-800 dark:border-green-500/35 dark:bg-green-500/15 dark:text-green-200"
                    : "border-red-200 bg-red-50 text-red-800 dark:border-red-500/35 dark:bg-red-500/15 dark:text-red-200"
                }`}
              >
                {estadoSalvar.sucesso ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                ) : (
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
                )}
                <span>{estadoSalvar.mensagem}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={salvando || migracaoPendente}
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-orange-600 px-4 text-sm font-extrabold text-white shadow-sm transition hover:bg-orange-700 disabled:opacity-50"
            >
              <Lock className="h-4 w-4" />
              {salvando
                ? "Criptografando e salvando..."
                : "Salvar Configurações do Chatbot IA"}
            </button>
          </form>
        </section>

        {/* Coluna Direita: Simulador Real da IA */}
        <section className="superficie-card flex flex-col justify-between rounded-2xl p-5 lg:col-span-5">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-orange-600 dark:text-orange-400" />
              <h2 className="text-base font-extrabold text-[#0f294a] dark:text-white">
                Simulador ao Vivo do Chatbot IA
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Salve as configurações ao lado e envie uma mensagem como se fosse
              um mecânico para testar o prompt, a chave de API e os gatilhos de
              transferência humana.
            </p>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {PERGUNTAS_EXEMPLO.map((exemplo) => (
                <button
                  key={exemplo}
                  type="button"
                  onClick={() => setPerguntaTeste(exemplo)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-left text-[11px] font-semibold text-slate-700 transition hover:border-orange-400 hover:bg-orange-50 dark:border-[#243955] dark:bg-[#0b1626] dark:text-slate-200"
                >
                  {exemplo.length > 48 ? `${exemplo.slice(0, 48)}…` : exemplo}
                </button>
              ))}
            </div>

            <form action={acaoTeste} className="mt-4 space-y-3">
              <div>
                <label
                  htmlFor="perguntaTeste"
                  className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
                >
                  Mensagem simulada da oficina
                </label>
                <textarea
                  id="perguntaTeste"
                  name="perguntaTeste"
                  rows={3}
                  required
                  value={perguntaTeste}
                  onChange={(e) => setPerguntaTeste(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white p-3 text-base text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={testando || migracaoPendente}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#0f294a] px-4 text-xs font-extrabold text-white transition hover:bg-[#173b69] disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                <Send className="h-4 w-4" />
                {testando ? "Consultando IA..." : "Testar Resposta da IA Agora"}
              </button>
            </form>

            {/* Resultado da Simulação */}
            {estadoTeste && (
              <div className="mt-4 space-y-3">
                <div
                  className={`flex items-start gap-2 rounded-xl border p-3 text-xs font-semibold ${
                    estadoTeste.sucesso
                      ? "border-green-200 bg-green-50 text-green-800 dark:border-green-500/35 dark:bg-green-500/15 dark:text-green-200"
                      : "border-red-200 bg-red-50 text-red-800 dark:border-red-500/35 dark:bg-red-500/15 dark:text-red-200"
                  }`}
                >
                  {estadoTeste.transferiuHumano ? (
                    <Headset className="mt-0.5 h-4 w-4 shrink-0 text-orange-600 dark:text-orange-300" />
                  ) : estadoTeste.sucesso ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  ) : (
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  )}
                  <span>{estadoTeste.mensagem}</span>
                </div>

                {estadoTeste.respostaGerada && (
                  <div className="fundo-whatsapp-claro space-y-2 rounded-2xl border border-slate-200 p-3.5 dark:border-[#243955]">
                    <div className="mr-auto max-w-[90%] rounded-xl rounded-tl-sm bg-white px-3 py-2 text-xs text-slate-800 shadow-xs dark:bg-[#202c33] dark:text-slate-100">
                      <span className="block text-[10px] font-extrabold text-slate-400">
                        Oficina (Teste)
                      </span>
                      {perguntaTeste}
                    </div>
                    <div className="ml-auto max-w-[92%] whitespace-pre-wrap rounded-xl rounded-tr-sm bg-[#d9fdd3] px-3 py-2 text-xs leading-relaxed text-slate-900 shadow-xs dark:bg-[#005c4b] dark:text-slate-100">
                      <span className="block text-[10px] font-extrabold text-green-800 dark:text-green-300">
                        Chatbot IA PedePeça
                      </span>
                      {estadoTeste.respostaGerada}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {configuracaoInicial.ultimoTesteMensagem && (
            <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-[11px] text-slate-600 dark:border-[#243955] dark:bg-[#0b1626] dark:text-slate-300">
              <strong>Último teste salvo:</strong>{" "}
              {configuracaoInicial.ultimoTesteMensagem}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
