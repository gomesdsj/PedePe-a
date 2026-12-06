"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Archive,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  FileBadge2,
  MessageCircle,
  Mic,
  RotateCcw,
  Search,
  Store,
  Wrench,
} from "lucide-react";
import {
  MOTIVOS_ENCERRAMENTO_ATENDIMENTO,
  type ConversaArquivadaItem,
  type MotivoEncerramentoConversa,
} from "@/lib/whatsapp/protocoloEArquivo";
import { reabrirConversaArquivadaAdmin } from "@/lib/whatsapp/acoesAtendimento";

interface PainelArquivadasProps {
  arquivadas: ConversaArquivadaItem[];
  migracao0013Pendente: boolean;
}

function formatarDataHoraBr(iso: string): string {
  try {
    return new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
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

export function PainelConversasArquivadas({
  arquivadas,
  migracao0013Pendente,
}: PainelArquivadasProps) {
  const [busca, setBusca] = useState("");
  const [filtroMotivo, setFiltroMotivo] = useState<
    "TODOS" | MotivoEncerramentoConversa
  >("TODOS");
  const [apenasComProtocolo, setApenasComProtocolo] = useState(false);
  const [selecionadaId, setSelecionadaId] = useState<string>(
    arquivadas[0]?.id ?? ""
  );
  const [visaoMobile, setVisaoMobile] = useState<"LISTA" | "HISTORICO">(
    "LISTA"
  );
  const [copiadoId, setCopiadoId] = useState<string | null>(null);

  const filtradas = useMemo(() => {
    const termo = busca
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim()
      .toLowerCase();

    return arquivadas.filter((item) => {
      if (filtroMotivo !== "TODOS" && item.motivo !== filtroMotivo) {
        return false;
      }
      if (apenasComProtocolo && !item.numeroProtocolo) {
        return false;
      }
      if (!termo) return true;

      const conteudoMensagens = item.mensagens
        .map((m) => m.texto)
        .join(" ")
        .slice(0, 4000);
      const alvo = [
        item.numeroProtocolo,
        item.nomeCliente,
        item.telefone,
        item.telefoneExibicao,
        item.cidadeCliente,
        item.encerradoPorEmail,
        item.observacoes,
        conteudoMensagens,
      ]
        .filter(Boolean)
        .join(" ")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();

      return alvo.includes(termo);
    });
  }, [arquivadas, busca, filtroMotivo, apenasComProtocolo]);

  const selecionada =
    filtradas.find((a) => a.id === selecionadaId) ?? filtradas[0] ?? null;

  const totalCompras = arquivadas.filter(
    (a) => a.motivo === "COMPRA_CONCLUIDA"
  ).length;
  const totalProtocolos = arquivadas.filter((a) =>
    Boolean(a.numeroProtocolo)
  ).length;
  const totalMensagens = arquivadas.reduce(
    (acc, item) => acc + item.totalMensagens,
    0
  );

  async function copiarProtocolo(id: string, numero: string) {
    try {
      await navigator.clipboard.writeText(numero);
      setCopiadoId(id);
      setTimeout(() => setCopiadoId(null), 2000);
    } catch {
      // ignora erro clipboard
    }
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-5">
      {/* Cabeçalho */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-amber-900 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-200">
            <Archive className="h-3.5 w-3.5" />
            Arquivo Auditável e Protocolos
          </div>
          <h1 className="mt-2 text-xl font-extrabold tracking-tight text-[#0f294a] dark:text-white sm:text-2xl">
            Conversas Arquivadas e Protocolos de Compra
          </h1>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 sm:text-sm">
            Consulte todo atendimento encerrado, pesquise pelo{" "}
            <strong className="text-[#0f294a] dark:text-white">
              número do protocolo (PP-...)
            </strong>{" "}
            ou reabra a conversa na Central WhatsApp.
          </p>
        </div>

        <Link
          href="/admin"
          className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-2 rounded-xl border border-green-200 bg-green-50 px-4 text-xs font-bold text-green-800 transition hover:bg-green-100 dark:border-green-500/35 dark:bg-green-500/15 dark:text-green-200"
        >
          <MessageCircle className="h-4 w-4" />
          Voltar para Central WhatsApp
        </Link>
      </div>

      {/* Alerta Migração 0013 */}
      {migracao0013Pendente && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-100">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" />
            <div>
              <p className="font-extrabold">
                Migração SQL 0013 pendente no Supabase
              </p>
              <p className="mt-0.5">
                Execute{" "}
                <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono font-bold dark:bg-amber-900/50">
                  supabase/migrations/0013_protocolo_compra_e_conversas_arquivadas.sql
                </code>{" "}
                no <strong>SQL Editor</strong> do Supabase para ativar o
                encerramento de conversas, o arquivo permanente e os números de
                protocolo de compra.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 4 KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="superficie-card rounded-2xl p-4">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Atendimentos Arquivados
          </p>
          <p className="numero-tabular mt-1 text-2xl font-extrabold text-[#0f294a] dark:text-white">
            {arquivadas.length}
          </p>
        </div>
        <div className="superficie-card rounded-2xl p-4">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Compras Concluídas
          </p>
          <p className="numero-tabular mt-1 text-2xl font-extrabold text-green-700 dark:text-green-400">
            {totalCompras}
          </p>
        </div>
        <div className="superficie-card rounded-2xl p-4">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Protocolos Emitidos
          </p>
          <p className="numero-tabular mt-1 text-2xl font-extrabold text-[#c2410c] dark:text-[#f97316]">
            {totalProtocolos}
          </p>
        </div>
        <div className="superficie-card rounded-2xl p-4">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Mensagens Preservadas
          </p>
          <p className="numero-tabular mt-1 text-2xl font-extrabold text-blue-700 dark:text-blue-300">
            {totalMensagens}
          </p>
        </div>
      </div>

      {/* Filtros e Busca por Protocolo */}
      <div className="superficie-card grid gap-3 rounded-2xl p-4 md:grid-cols-12 md:items-center">
        <div className="relative md:col-span-6">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por protocolo (PP-2026...), cliente, telefone ou palavra da conversa..."
            aria-label="Buscar conversa arquivada ou protocolo"
            className="min-h-[42px] w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-[#0f294a] focus:outline-none dark:border-[#2c4364] dark:bg-[#0b1626] dark:text-white dark:placeholder:text-slate-500 sm:text-xs"
          />
        </div>

        <div className="md:col-span-3">
          <select
            value={filtroMotivo}
            onChange={(e) =>
              setFiltroMotivo(
                e.target.value as "TODOS" | MotivoEncerramentoConversa
              )
            }
            aria-label="Filtrar por motivo de encerramento"
            className="min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base font-semibold text-slate-800 dark:border-[#2c4364] dark:bg-[#0b1626] dark:text-white sm:text-xs"
          >
            <option value="TODOS">Todos os motivos</option>
            {MOTIVOS_ENCERRAMENTO_ATENDIMENTO.map((m) => (
              <option key={m.valor} value={m.valor}>
                {m.rotulo}
              </option>
            ))}
          </select>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200 md:col-span-3">
          <input
            type="checkbox"
            checked={apenasComProtocolo}
            onChange={(e) => setApenasComProtocolo(e.target.checked)}
            className="h-4 w-4 accent-orange-600"
          />
          Somente com Protocolo
        </label>
      </div>

      {/* Área Dividida: Lista de Arquivadas + Leitor do Histórico */}
      {filtradas.length === 0 ? (
        <div className="superficie-card rounded-2xl border-dashed p-10 text-center">
          <Archive className="mx-auto h-9 w-9 text-slate-400" />
          <p className="mt-3 text-sm font-extrabold text-[#0f294a] dark:text-white">
            Nenhuma conversa arquivada encontrada
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Quando você clicar em <strong>Encerrar</strong> na Central WhatsApp,
            todo o histórico e o número de protocolo ficarão salvos aqui.
          </p>
        </div>
      ) : (
        <div className="superficie-card grid h-[calc(100dvh-18rem)] min-h-[480px] overflow-hidden rounded-2xl lg:grid-cols-[360px_minmax(0,1fr)]">
          {/* Coluna Esquerda: Lista */}
          <div
            className={`${
              visaoMobile === "LISTA" ? "flex" : "hidden"
            } min-h-0 flex-col border-r border-slate-200 bg-white dark:border-[#243955] dark:bg-[#111b21] lg:flex`}
          >
            <div className="min-h-0 flex-1 divide-y divide-slate-100 overflow-y-auto dark:divide-white/[0.06]">
              {filtradas.map((item) => {
                const ativo = selecionada?.id === item.id;
                const metaMotivo = MOTIVOS_ENCERRAMENTO_ATENDIMENTO.find(
                  (m) => m.valor === item.motivo
                );
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSelecionadaId(item.id);
                      setVisaoMobile("HISTORICO");
                    }}
                    className={`w-full p-3.5 text-left transition ${
                      ativo
                        ? "border-l-4 border-l-orange-500 bg-blue-50/70 dark:bg-[#202c33]"
                        : "hover:bg-slate-50 dark:hover:bg-[#182229]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 truncate text-xs font-extrabold text-[#0f294a] dark:text-white">
                        {item.papelCliente === "LOJISTA" ? (
                          <Store className="h-3.5 w-3.5 shrink-0 text-orange-500" />
                        ) : (
                          <Wrench className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
                        )}
                        <span className="truncate">{item.nomeCliente}</span>
                      </span>
                      <span className="numero-tabular shrink-0 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                        {formatarDataHoraBr(item.encerradaEm)}
                      </span>
                    </div>

                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {item.telefoneExibicao} • {item.totalMensagens} msg(s)
                    </p>

                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      {item.numeroProtocolo && (
                        <span className="numero-tabular inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-emerald-900 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-200">
                          <FileBadge2 className="h-3 w-3" />
                          {item.numeroProtocolo}
                        </span>
                      )}
                      {metaMotivo && (
                        <span
                          className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${metaMotivo.corBadge}`}
                        >
                          {metaMotivo.rotulo}
                        </span>
                      )}
                    </div>

                    <p className="mt-1.5 truncate text-[11px] text-slate-600 dark:text-slate-300">
                      {item.previewUltimaMensagem}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Coluna Direita: Transcript Completo Arquivado */}
          {selecionada && (
            <div
              className={`${
                visaoMobile === "HISTORICO" ? "flex" : "hidden"
              } min-h-0 flex-col lg:flex`}
            >
              {/* Cabeçalho do Registro Arquivado */}
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-[#0f294a] px-4 py-3 text-white dark:border-[#243955] dark:bg-[#202c33]">
                <div className="flex min-w-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setVisaoMobile("LISTA")}
                    aria-label="Voltar à lista de arquivadas"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full hover:bg-white/15 lg:hidden"
                  >
                    <ArrowLeft className="h-5 w-5" />
                  </button>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-extrabold">
                        {selecionada.nomeCliente}
                      </p>
                      {selecionada.numeroProtocolo && (
                        <button
                          type="button"
                          onClick={() =>
                            copiarProtocolo(
                              selecionada.id,
                              selecionada.numeroProtocolo!
                            )
                          }
                          className="numero-tabular inline-flex items-center gap-1 rounded-full border border-emerald-300/40 bg-emerald-500/25 px-2.5 py-0.5 font-mono text-[11px] font-extrabold text-emerald-50 hover:bg-emerald-500/35"
                        >
                          {selecionada.numeroProtocolo}
                          {copiadoId === selecionada.id ? (
                            <Check className="h-3 w-3" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                        </button>
                      )}
                    </div>
                    <p className="truncate text-[11px] text-blue-100/85 dark:text-slate-300">
                      {selecionada.telefoneExibicao} • Encerrado por{" "}
                      {selecionada.encerradoPorEmail} em{" "}
                      {formatarDataHoraBr(selecionada.encerradaEm)}
                    </p>
                  </div>
                </div>

                <form action={reabrirConversaArquivadaAdmin}>
                  <input
                    type="hidden"
                    name="telefone"
                    value={selecionada.telefone}
                  />
                  <button
                    type="submit"
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-orange-500 px-3 text-xs font-extrabold text-white transition hover:bg-orange-600"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reabrir na Central
                  </button>
                </form>
              </div>

              {/* Faixa de Resumo do Encerramento */}
              {(selecionada.observacoes || selecionada.nomeFila) && (
                <div className="flex shrink-0 flex-wrap items-center gap-3 border-b border-slate-200 bg-slate-50 px-4 py-2 text-xs text-slate-700 dark:border-[#243955] dark:bg-[#182229] dark:text-slate-200">
                  {selecionada.nomeFila && (
                    <span className="font-bold">
                      Fila: <span className="text-[#c2410c] dark:text-[#f97316]">{selecionada.nomeFila}</span>
                    </span>
                  )}
                  {selecionada.observacoes && (
                    <span className="inline-flex items-center gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5 text-green-600 dark:text-green-400" />
                      Obs.: {selecionada.observacoes}
                    </span>
                  )}
                </div>
              )}

              {/* Mensagens Arquivadas */}
              <div className="fundo-whatsapp-claro min-h-0 flex-1 space-y-2.5 overflow-y-auto px-4 py-4">
                {selecionada.mensagens.length === 0 ? (
                  <p className="text-center text-xs text-slate-500 dark:text-slate-400">
                    Nenhuma mensagem gravada neste arquivo.
                  </p>
                ) : (
                  selecionada.mensagens.map((msg) => {
                    if (msg.tipoRemetente === "SISTEMA") {
                      return (
                        <div key={msg.id} className="flex justify-center py-1">
                          <span className="rounded-full border border-amber-200 bg-[#fff8dc] px-3 py-1 text-[11px] font-semibold text-amber-950 dark:border-white/10 dark:bg-[#182229] dark:text-amber-200">
                            {msg.texto}
                          </span>
                        </div>
                      );
                    }

                    const ehCliente = msg.tipoRemetente === "USUARIO";
                    return (
                      <div
                        key={msg.id}
                        className={`flex ${ehCliente ? "justify-start" : "justify-end"}`}
                      >
                        <div
                          className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed shadow-xs ${
                            ehCliente
                              ? "rounded-tl-xs border border-slate-200 bg-white text-slate-900 dark:border-white/10 dark:bg-[#202c33] dark:text-[#e9edef]"
                              : "rounded-tr-xs border border-green-200 bg-[#d9fdd3] text-slate-900 dark:border-transparent dark:bg-[#005c4b] dark:text-[#e9edef]"
                          }`}
                        >
                          <p className="mb-1 text-[10px] font-extrabold text-[#0f294a] dark:text-emerald-300">
                            {msg.nomeRemetente}
                          </p>

                          {msg.tipoMidia === "IMAGEM" && msg.urlMidia && (
                            <a
                              href={msg.urlMidia}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mb-2 block overflow-hidden rounded-xl border border-slate-200 dark:border-white/10"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={msg.urlMidia}
                                alt={msg.texto}
                                className="max-h-48 w-auto max-w-[260px] object-cover"
                              />
                            </a>
                          )}

                          {msg.tipoMidia === "AUDIO" && msg.urlMidia && (
                            <div className="mb-2 rounded-xl bg-black/5 p-2 dark:bg-black/25">
                              <span className="mb-1 inline-flex items-center gap-1 text-[10px] font-bold">
                                <Mic className="h-3 w-3" />
                                Áudio arquivado
                              </span>
                              <audio
                                controls
                                preload="metadata"
                                src={msg.urlMidia}
                                className="h-9 w-full max-w-[240px]"
                              />
                            </div>
                          )}

                          <p className="whitespace-pre-line break-words">
                            {formatarNegrito(msg.texto)}
                          </p>
                          <p className="numero-tabular mt-1 text-right text-[10px] text-slate-500 dark:text-slate-300/75">
                            {msg.horario}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
