"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  Bot,
  CheckCircle2,
  GitBranch,
  Loader2,
  Package,
  RefreshCw,
  Send,
  ShieldAlert,
  Smartphone,
  Sparkles,
  UserRound,
  X,
} from "lucide-react";
import type { DefinicaoFluxoBot } from "@/lib/fluxos/motorFluxoBot";
import {
  METADADOS_MODO_IA_FLUXO,
  type ModoIaFluxo,
} from "@/lib/fluxos/tiposVinculoFluxo";
import { simularMensagemFluxoComIaAdmin } from "@/lib/fluxos/acoesFluxoLojista";
import type { DiagnosticoValidacaoIa } from "@/lib/ia/validadorIaTestePlano";
import type { OrigemMotorResposta } from "@/lib/whatsapp/orquestradorRespostaAutomatica";

export interface DadosFluxoParaSimulacao {
  nomeFluxo: string;
  rotuloLinhaWhatsapp: string;
  modoIa: ModoIaFluxo;
  instrucoesIa: string;
  usarTesteIaIntegrado: boolean;
  consultarCatalogoAutomatico: boolean;
  nomeLoja: string;
  chavePixLoja: string;
  definicaoFluxo: DefinicaoFluxoBot;
}

export interface StatusIaGlobalResumo {
  possuiChaveReal: boolean;
  provedor: string;
  modelo: string;
  habilitado: boolean;
}

interface MensagemValidacaoChat {
  id: string;
  autor: "CLIENTE" | "BOT";
  texto: string;
  horario: string;
  botoes?: string[];
  origemMotor?: OrigemMotorResposta;
  provedorDetalhe?: string;
  diagnosticoIa?: DiagnosticoValidacaoIa;
  pecasErpEncontradas?: number;
  transferirHumano?: boolean;
}

const SUGESTOES_TESTE_RAPIDO = [
  "Olá",
  "Preciso do farol direito do Onix 2021",
  "Tem pastilha de freio?",
  "1",
  "Enviei o comprovante Pix",
  "Quero falar com atendente",
];

function horaAtualCurta(): string {
  return new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date());
}

function formatarNegrito(texto: string) {
  const partes = texto.split(/(\*[^*]+\*)/g);
  return partes.map((parte, idx) => {
    if (parte.startsWith("*") && parte.endsWith("*") && parte.length > 2) {
      return (
        <strong key={idx} className="font-bold text-slate-950 dark:text-white">
          {parte.slice(1, -1)}
        </strong>
      );
    }
    return <span key={idx}>{parte}</span>;
  });
}

function badgeOrigemMotor(origem?: OrigemMotorResposta) {
  switch (origem) {
    case "CHATBOT_IA":
      return {
        rotulo: "IA Real",
        classe:
          "border-purple-200 bg-purple-50 text-purple-900 dark:border-purple-500/35 dark:bg-purple-500/15 dark:text-purple-200",
      };
    case "IA_TESTE_PLANO":
      return {
        rotulo: "IA Integrada (Plano Teste)",
        classe:
          "border-orange-200 bg-orange-50 text-orange-900 dark:border-orange-500/35 dark:bg-orange-500/15 dark:text-orange-200",
      };
    case "TRANSFERENCIA_HUMANO":
      return {
        rotulo: "Transbordo Humano",
        classe:
          "border-amber-200 bg-amber-50 text-amber-950 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-200",
      };
    default:
      return {
        rotulo: "Fluxo Visual",
        classe:
          "border-blue-200 bg-blue-50 text-blue-900 dark:border-blue-500/35 dark:bg-blue-500/15 dark:text-blue-200",
      };
  }
}

export function SimuladorValidacaoIaDrawer({
  fluxo,
  statusIaGlobal,
  onFechar,
  onMudarEtapaAtiva,
}: {
  fluxo: DadosFluxoParaSimulacao;
  statusIaGlobal: StatusIaGlobalResumo;
  onFechar: () => void;
  onMudarEtapaAtiva?: (etapaId: string | null) => void;
}) {
  const [mensagens, setMensagens] = useState<MensagemValidacaoChat[]>([]);
  const [etapaAtualId, setEtapaAtualId] = useState<string | null>(null);
  const [nomeEtapaAtual, setNomeEtapaAtual] = useState<string>(
    fluxo.modoIa === "IA_COMPLETA" ? "Pronto para IA" : "Aguardando 1ª mensagem"
  );
  const [entrada, setEntrada] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erroSimulacao, setErroSimulacao] = useState<string | null>(null);
  const refLista = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = refLista.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [mensagens.length, enviando]);

  function reiniciarConversa() {
    setMensagens([]);
    setEtapaAtualId(null);
    setNomeEtapaAtual(
      fluxo.modoIa === "IA_COMPLETA"
        ? "Pronto para IA"
        : "Aguardando 1ª mensagem"
    );
    setErroSimulacao(null);
    onMudarEtapaAtiva?.(null);
  }

  async function dispararMensagemTeste(textoBruto: string) {
    const texto = textoBruto.trim();
    if (!texto || enviando) return;

    const hora = horaAtualCurta();
    setErroSimulacao(null);
    setEnviando(true);
    setMensagens((ant) => [
      ...ant,
      {
        id: `cli-${Date.now()}`,
        autor: "CLIENTE",
        texto,
        horario: hora,
      },
    ]);

    try {
      const resp = await simularMensagemFluxoComIaAdmin({
        mensagemUsuario: texto,
        definicaoFluxo: fluxo.definicaoFluxo,
        etapaAtualId,
        modoIa: fluxo.modoIa,
        instrucoesIa: fluxo.instrucoesIa,
        usarTesteIaIntegrado: fluxo.usarTesteIaIntegrado,
        consultarCatalogo: fluxo.consultarCatalogoAutomatico,
        nomeLoja: fluxo.nomeLoja,
        chavePixLoja: fluxo.chavePixLoja,
      });

      if (!resp.sucesso) {
        setErroSimulacao(resp.erro);
        return;
      }

      const r = resp.resultado;
      setEtapaAtualId(r.proximaEtapaId);
      setNomeEtapaAtual(r.nomeEtapaAtual);
      onMudarEtapaAtiva?.(r.proximaEtapaId);

      setMensagens((ant) => [
        ...ant,
        {
          id: `bot-${Date.now() + 1}`,
          autor: "BOT",
          texto: r.resposta,
          horario: horaAtualCurta(),
          botoes: r.botoes,
          origemMotor: r.origemMotor,
          provedorDetalhe: r.provedorDetalhe,
          diagnosticoIa: r.diagnosticoIa,
          pecasErpEncontradas: r.pecasErpEncontradas,
          transferirHumano: r.transferirHumano,
        },
      ]);
    } catch {
      setErroSimulacao("Falha ao executar validação no servidor.");
    } finally {
      setEnviando(false);
    }
  }

  function aoSubmeter(e: FormEvent) {
    e.preventDefault();
    if (!entrada.trim()) return;
    const valor = entrada;
    setEntrada("");
    void dispararMensagemTeste(valor);
  }

  const metaModo = METADADOS_MODO_IA_FLUXO[fluxo.modoIa];

  return (
    <div
      role="dialog"
      aria-label="Validador de Mensagens com IA"
      className="fixed inset-y-0 right-0 z-50 flex w-full max-w-lg flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-[#243955] dark:bg-[#0d1a2d]"
    >
      {/* Cabeçalho */}
      <div className="flex shrink-0 items-center justify-between bg-[#0f294a] px-4 py-3 text-white dark:border-b dark:border-[#243955] dark:bg-[#122238]">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 shrink-0 text-[#f97316]" />
            <p className="truncate text-xs font-extrabold">
              Teste & Validação IA — {fluxo.nomeFluxo}
            </p>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] text-slate-200">
            <span className="inline-flex items-center gap-1 rounded bg-white/10 px-1.5 py-0.5 font-semibold">
              <Smartphone className="h-3 w-3 text-emerald-300" />
              {fluxo.rotuloLinhaWhatsapp}
            </span>
            <span className="inline-flex items-center gap-1 rounded bg-white/10 px-1.5 py-0.5 font-semibold">
              <GitBranch className="h-3 w-3 text-orange-300" />
              {nomeEtapaAtual}
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={reiniciarConversa}
            title="Reiniciar teste"
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/20 bg-white/10 px-2.5 text-[11px] font-bold text-white hover:bg-white/20"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Limpar
          </button>
          <button
            type="button"
            onClick={onFechar}
            aria-label="Fechar validador IA"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-white hover:bg-white/15"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Faixa de Status da IA vinculada ao plano */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2 text-[11px] dark:border-[#243955] dark:bg-[#0b1626]">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={`rounded-md border px-2 py-0.5 font-bold ${metaModo.corBadge}`}
          >
            {metaModo.rotuloCurto}
          </span>
          {statusIaGlobal.possuiChaveReal ? (
            <span className="inline-flex items-center gap-1 font-semibold text-green-700 dark:text-green-400">
              <CheckCircle2 className="h-3.5 w-3.5" />
              IA Real: {statusIaGlobal.provedor} ({statusIaGlobal.modelo})
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 font-semibold text-orange-800 dark:text-orange-300">
              <Bot className="h-3.5 w-3.5" />
              IA Integrada ao Plano ativa (sem API Key paga)
            </span>
          )}
        </div>
        <Link
          href="/admin/chatbot-ia"
          className="font-bold text-[#0f294a] underline hover:text-[#c2410c] dark:text-blue-300 dark:hover:text-orange-300"
        >
          Chave IA
        </Link>
      </div>

      {/* Mensagens de Teste */}
      <div
        ref={refLista}
        className="fundo-whatsapp-claro min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4"
      >
        {mensagens.length === 0 && (
          <div className="rounded-2xl border border-slate-200 bg-white/95 p-4 text-xs shadow-xs dark:border-[#243955] dark:bg-[#132238]/95">
            <p className="font-extrabold text-[#0f294a] dark:text-white">
              Pronto para validar suas mensagens!
            </p>
            <p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-300">
              Clique em um exemplo abaixo ou digite como se fosse uma oficina
              enviando mensagem para{" "}
              <strong>{fluxo.rotuloLinhaWhatsapp}</strong>. O painel usa o{" "}
              <strong>mesmo motor do WhatsApp real</strong> e mostra exatamente
              o que foi validado (peça, veículo, ano, lado, saldo ERP e
              transbordo).
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {SUGESTOES_TESTE_RAPIDO.map((sugestao) => (
                <button
                  key={sugestao}
                  type="button"
                  onClick={() => void dispararMensagemTeste(sugestao)}
                  className="rounded-xl border border-orange-200 bg-orange-50 px-2.5 py-1.5 text-[11px] font-bold text-orange-900 transition hover:bg-orange-100 dark:border-orange-500/35 dark:bg-orange-500/15 dark:text-orange-200 dark:hover:bg-orange-500/25"
                >
                  {sugestao}
                </button>
              ))}
            </div>
          </div>
        )}

        {mensagens.map((msg) => {
          const ehCli = msg.autor === "CLIENTE";
          const metaOrigem = badgeOrigemMotor(msg.origemMotor);
          return (
            <div
              key={msg.id}
              className={`flex flex-col ${ehCli ? "items-end" : "items-start"}`}
            >
              <div
                className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed shadow-xs ${
                  ehCli
                    ? "rounded-tr-xs border border-green-200 bg-[#d9fdd3] text-slate-900 dark:border-transparent dark:bg-[#005c4b] dark:text-[#e9edef]"
                    : "rounded-tl-xs border border-slate-200 bg-white text-slate-900 dark:border-white/10 dark:bg-[#202c33] dark:text-[#e9edef]"
                }`}
              >
                {!ehCli && (
                  <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                    <span
                      className={`rounded-md border px-1.5 py-0.5 text-[10px] font-extrabold ${metaOrigem.classe}`}
                    >
                      {metaOrigem.rotulo}
                    </span>
                    {typeof msg.pecasErpEncontradas === "number" &&
                      msg.pecasErpEncontradas > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-200">
                          <Package className="h-2.5 w-2.5" />
                          {msg.pecasErpEncontradas} no ERP
                        </span>
                      )}
                  </div>
                )}

                <p className="whitespace-pre-line">
                  {formatarNegrito(msg.texto)}
                </p>

                {/* Diagnóstico estruturado da Validação IA */}
                {!ehCli && msg.diagnosticoIa && (
                  <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50 p-2 text-[10px] text-slate-700 dark:border-white/10 dark:bg-black/25 dark:text-slate-200">
                    <p className="font-extrabold uppercase tracking-wide text-[#0f294a] dark:text-orange-300">
                      Validação IA ({msg.diagnosticoIa.intencao})
                    </p>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {msg.diagnosticoIa.pecaDetectada && (
                        <span className="rounded bg-white px-1.5 py-0.5 font-semibold shadow-2xs dark:bg-white/10">
                          Peça: {msg.diagnosticoIa.pecaDetectada}
                        </span>
                      )}
                      {msg.diagnosticoIa.veiculoDetectado && (
                        <span className="rounded bg-white px-1.5 py-0.5 font-semibold shadow-2xs dark:bg-white/10">
                          Veículo: {msg.diagnosticoIa.veiculoDetectado}
                        </span>
                      )}
                      {msg.diagnosticoIa.anoDetectado && (
                        <span className="rounded bg-white px-1.5 py-0.5 font-semibold shadow-2xs dark:bg-white/10">
                          Ano: {msg.diagnosticoIa.anoDetectado}
                        </span>
                      )}
                      {msg.diagnosticoIa.ladoDetectado && (
                        <span className="rounded bg-white px-1.5 py-0.5 font-semibold shadow-2xs dark:bg-white/10">
                          {msg.diagnosticoIa.ladoDetectado}
                        </span>
                      )}
                    </div>
                    {msg.diagnosticoIa.camposFaltantes.length > 0 && (
                      <p className="mt-1 font-semibold text-amber-800 dark:text-amber-300">
                        Pendente confirmar:{" "}
                        {msg.diagnosticoIa.camposFaltantes.join(", ")}
                      </p>
                    )}
                  </div>
                )}

                {msg.transferirHumano && (
                  <div className="mt-2 flex items-center gap-1.5 rounded-lg bg-amber-100 px-2 py-1 text-[10px] font-bold text-amber-950 dark:bg-amber-500/20 dark:text-amber-200">
                    <UserRound className="h-3 w-3" />
                    Bot pausado automaticamente para atendimento humano.
                  </div>
                )}

                <div className="mt-1 flex justify-end gap-1 text-[10px] text-slate-500 dark:text-slate-300/75">
                  <span className="numero-tabular">{msg.horario}</span>
                  {ehCli && (
                    <span className="font-bold text-sky-600 dark:text-sky-400">
                      ✓✓
                    </span>
                  )}
                </div>
              </div>

              {msg.botoes && msg.botoes.length > 0 && (
                <div className="mt-1.5 flex w-full max-w-[92%] flex-col gap-1.5">
                  {msg.botoes.map((botao, idx) => (
                    <button
                      key={`${msg.id}-${botao}-${idx}`}
                      type="button"
                      disabled={enviando}
                      onClick={() => void dispararMensagemTeste(botao)}
                      className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-center text-xs font-bold text-[#008069] shadow-xs transition hover:bg-emerald-50 disabled:opacity-50 dark:border-white/10 dark:bg-[#202c33] dark:text-[#25d366] dark:hover:bg-[#2a3942]"
                    >
                      {idx + 1}. {botao}
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}

        {enviando && (
          <div className="flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300">
            <Loader2 className="h-4 w-4 animate-spin text-[#c2410c] dark:text-[#f97316]" />
            Validando mensagem com fluxo e IA...
          </div>
        )}

        {erroSimulacao && (
          <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-bold text-red-800 dark:border-red-500/35 dark:bg-red-500/15 dark:text-red-200">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span>{erroSimulacao}</span>
          </div>
        )}
      </div>

      {/* Barra rápida + Input */}
      <div className="shrink-0 border-t border-slate-200 bg-[#f0f2f5] p-3 dark:border-white/10 dark:bg-[#182229]">
        {mensagens.length > 0 && (
          <div className="mb-2 flex gap-1.5 overflow-x-auto pb-1">
            {SUGESTOES_TESTE_RAPIDO.slice(1, 5).map((chip) => (
              <button
                key={chip}
                type="button"
                disabled={enviando}
                onClick={() => void dispararMensagemTeste(chip)}
                className="shrink-0 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[10px] font-bold text-slate-700 hover:border-orange-400 hover:text-orange-800 dark:border-white/15 dark:bg-[#202c33] dark:text-slate-200"
              >
                {chip}
              </button>
            ))}
          </div>
        )}

        <form onSubmit={aoSubmeter} className="flex items-center gap-2">
          <input
            type="text"
            value={entrada}
            onChange={(e) => setEntrada(e.target.value)}
            placeholder="Digite qualquer mensagem para validar com o fluxo/IA..."
            className="min-h-[42px] flex-1 rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-[#0f294a] focus:outline-none dark:border-white/15 dark:bg-[#2a3942] dark:text-white dark:placeholder:text-slate-400 sm:text-xs"
          />
          <button
            type="submit"
            disabled={enviando || !entrada.trim()}
            aria-label="Enviar mensagem de validação"
            className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl bg-[#16a34a] text-white transition hover:bg-[#15803d] disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
