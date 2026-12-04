"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  BellRing,
  CheckCheck,
  ExternalLink,
  Inbox,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import type { NotificacaoUsuarioItem } from "@/lib/filas/regrasFilasNotificacoes";

interface RespostaApiNotificacoes {
  migracaoPendente?: boolean;
  naoLidas?: number;
  notificacoes?: NotificacaoUsuarioItem[];
}

function tocarSomNotificacaoSuave() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const ganho = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(659.25, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.14);
    ganho.gain.setValueAtTime(0.08, ctx.currentTime);
    ganho.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.32);
    osc.connect(ganho);
    ganho.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.34);
  } catch {
    // Navegador pode bloquear áudio antes de interação
  }
}

function formatarTempoCurto(iso: string): string {
  try {
    const diffSeg = Math.max(
      0,
      Math.floor((Date.now() - new Date(iso).getTime()) / 1000)
    );
    if (diffSeg < 60) return "agora";
    const diffMin = Math.floor(diffSeg / 60);
    if (diffMin < 60) return `${diffMin} min`;
    const diffHoras = Math.floor(diffMin / 60);
    if (diffHoras < 24) return `${diffHoras}h`;
    return new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

export function useNotificacoesFila() {
  const [notificacoes, setNotificacoes] = useState<NotificacaoUsuarioItem[]>(
    []
  );
  const [naoLidas, setNaoLidas] = useState(0);
  const [migracaoPendente, setMigracaoPendente] = useState(false);
  const [toastAtual, setToastAtual] = useState<NotificacaoUsuarioItem | null>(
    null
  );
  const [somAtivo, setSomAtivo] = useState(true);

  const idsConhecidosRef = useRef<Set<string>>(new Set());
  const inicializadoRef = useRef(false);
  const somAtivoRef = useRef(true);
  const timerToastRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    somAtivoRef.current = somAtivo;
  }, [somAtivo]);

  const buscarNotificacoes = useCallback(async () => {
    try {
      const resp = await fetch("/api/admin/notificacoes", {
        cache: "no-store",
      });
      if (!resp.ok) return;
      const dados = (await resp.json()) as RespostaApiNotificacoes;
      if (dados.migracaoPendente) {
        setMigracaoPendente(true);
        return;
      }

      setMigracaoPendente(false);
      const lista = dados.notificacoes ?? [];
      setNotificacoes(lista);
      setNaoLidas(dados.naoLidas ?? 0);

      // Detecta novas notificações não lidas para disparar Toast + som suave
      const novasNaoLidas = lista.filter(
        (n) => !n.lida && !idsConhecidosRef.current.has(n.id)
      );

      for (const n of lista) {
        idsConhecidosRef.current.add(n.id);
      }

      if (inicializadoRef.current && novasNaoLidas.length > 0) {
        const maisRecente = novasNaoLidas[0];
        setToastAtual(maisRecente);
        if (somAtivoRef.current) {
          tocarSomNotificacaoSuave();
        }
        if (timerToastRef.current) clearTimeout(timerToastRef.current);
        timerToastRef.current = setTimeout(() => {
          setToastAtual(null);
        }, 9000);
      }

      inicializadoRef.current = true;
    } catch {
      // Silencioso em falhas transitórias de rede
    }
  }, []);

  useEffect(() => {
    void buscarNotificacoes();
    const intervalo = setInterval(() => {
      if (document.visibilityState === "visible") {
        void buscarNotificacoes();
      }
    }, 4000);

    const aoFocar = () => void buscarNotificacoes();
    window.addEventListener("focus", aoFocar);
    window.addEventListener("pedepeca:atualizar-notificacoes", aoFocar);

    return () => {
      clearInterval(intervalo);
      window.removeEventListener("focus", aoFocar);
      window.removeEventListener("pedepeca:atualizar-notificacoes", aoFocar);
      if (timerToastRef.current) clearTimeout(timerToastRef.current);
    };
  }, [buscarNotificacoes]);

  const marcarComoLida = useCallback(async (notificacaoId: string) => {
    setNotificacoes((ant) =>
      ant.map((n) => (n.id === notificacaoId ? { ...n, lida: true } : n))
    );
    setNaoLidas((n) => Math.max(0, n - 1));
    try {
      await fetch("/api/admin/notificacoes", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notificacaoId }),
      });
    } catch {
      // Ignora erro transitório
    }
  }, []);

  const marcarTodasComoLidas = useCallback(async () => {
    setNotificacoes((ant) => ant.map((n) => ({ ...n, lida: true })));
    setNaoLidas(0);
    setToastAtual(null);
    try {
      await fetch("/api/admin/notificacoes", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ marcarTodas: true }),
      });
    } catch {
      // Ignora erro transitório
    }
  }, []);

  return {
    notificacoes,
    naoLidas,
    migracaoPendente,
    toastAtual,
    fecharToast: () => setToastAtual(null),
    somAtivo,
    alternarSom: () => setSomAtivo((v) => !v),
    marcarComoLida,
    marcarTodasComoLidas,
    recarregar: buscarNotificacoes,
  };
}

export function PainelEToastNotificacoesFila({
  aberto,
  onFechar,
  notificacoes,
  naoLidas,
  migracaoPendente,
  toastAtual,
  fecharToast,
  somAtivo,
  alternarSom,
  marcarComoLida,
  marcarTodasComoLidas,
}: {
  aberto: boolean;
  onFechar: () => void;
  notificacoes: NotificacaoUsuarioItem[];
  naoLidas: number;
  migracaoPendente: boolean;
  toastAtual: NotificacaoUsuarioItem | null;
  fecharToast: () => void;
  somAtivo: boolean;
  alternarSom: () => void;
  marcarComoLida: (id: string) => Promise<void>;
  marcarTodasComoLidas: () => Promise<void>;
}) {
  const router = useRouter();

  async function abrirNotificacao(item: NotificacaoUsuarioItem) {
    if (!item.lida) {
      await marcarComoLida(item.id);
    }
    fecharToast();
    onFechar();
    router.push(item.urlAcao || "/admin");
    router.refresh();
  }

  return (
    <>
      {/* TOAST FLUTUANTE AO VIVO (quando chegar novo pedido/mensagem na fila) */}
      {toastAtual && (
        <div
          role="alert"
          className="fixed right-3 top-16 z-50 w-[calc(100vw-1.5rem)] max-w-sm rounded-2xl border-2 border-orange-500 bg-white p-3.5 text-slate-900 shadow-2xl dark:border-[#f97316] dark:bg-[#122238] dark:text-white lg:bottom-5 lg:right-5 lg:top-auto"
        >
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-600 text-white shadow-sm">
              <BellRing className="h-4 w-4 animate-bounce" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-md bg-orange-100 px-1.5 py-0.5 text-[10px] font-extrabold uppercase text-orange-900 dark:bg-orange-500/20 dark:text-orange-200">
                  {toastAtual.nomeFila ?? "Fila de Atendimento"}
                </span>
                <button
                  type="button"
                  onClick={fecharToast}
                  aria-label="Fechar aviso"
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <p className="mt-1 text-xs font-extrabold leading-snug text-[#0f294a] dark:text-white">
                {toastAtual.titulo}
              </p>
              <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-600 dark:text-slate-300">
                {toastAtual.mensagem}
              </p>
              <div className="mt-2.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void abrirNotificacao(toastAtual)}
                  className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-[#c2410c] px-3 text-[11px] font-extrabold text-white hover:bg-[#9a3412] dark:bg-[#f97316] dark:text-[#0b1626]"
                >
                  Abrir Atendimento
                  <ExternalLink className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void marcarComoLida(toastAtual.id);
                    fecharToast();
                  }}
                  className="text-[11px] font-semibold text-slate-500 hover:underline dark:text-slate-400"
                >
                  Marcar lida
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* GAVETA DE NOTIFICAÇÕES DA FILA */}
      {aberto && (
        <div className="fixed inset-0 z-50 flex">
          <div className="flex h-full w-full max-w-sm flex-col border-r border-slate-200 bg-white shadow-2xl dark:border-[#243955] dark:bg-[#0e1b2d] lg:ml-[264px]">
            <div className="flex shrink-0 items-center justify-between border-b border-slate-200 bg-[#0f294a] px-4 py-3 text-white dark:border-[#243955]">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-orange-400" />
                <div>
                  <p className="text-xs font-extrabold">
                    Notificações da Fila ({naoLidas})
                  </p>
                  <p className="text-[10px] text-blue-200/80">
                    Alertas em tempo real para seu usuário
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={alternarSom}
                  title={somAtivo ? "Silenciar som de alerta" : "Ativar som de alerta"}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-blue-100 hover:bg-white/15"
                >
                  {somAtivo ? (
                    <Volume2 className="h-4 w-4" />
                  ) : (
                    <VolumeX className="h-4 w-4 text-slate-400" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={onFechar}
                  aria-label="Fechar notificações"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-white hover:bg-white/15"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {naoLidas > 0 && (
              <div className="flex shrink-0 items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2 text-[11px] dark:border-[#243955] dark:bg-[#122238]">
                <span className="font-semibold text-slate-600 dark:text-slate-300">
                  {naoLidas} alerta(s) pendente(s)
                </span>
                <button
                  type="button"
                  onClick={() => void marcarTodasComoLidas()}
                  className="inline-flex items-center gap-1 font-bold text-[#c2410c] hover:underline dark:text-[#f97316]"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  Marcar todas como lidas
                </button>
              </div>
            )}

            <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3">
              {migracaoPendente ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-200">
                  Rode a migração{" "}
                  <code>0012_filas_atendimento_e_notificacoes.sql</code> no
                  Supabase para ativar notificações em tempo real.
                </div>
              ) : notificacoes.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 p-8 text-center dark:border-[#243955]">
                  <Inbox className="mx-auto h-8 w-8 text-slate-400" />
                  <p className="mt-2 text-xs font-bold text-[#0f294a] dark:text-white">
                    Nenhuma notificação ainda
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    Quando um pedido ou mensagem chegar em uma fila da qual seu
                    usuário participa, o alerta aparecerá aqui instantaneamente.
                  </p>
                </div>
              ) : (
                notificacoes.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => void abrirNotificacao(item)}
                    className={`w-full rounded-xl border p-3 text-left transition ${
                      item.lida
                        ? "border-slate-200 bg-white hover:bg-slate-50 dark:border-[#243955] dark:bg-[#122238]/60 dark:hover:bg-[#172b46]"
                        : "border-orange-300 bg-orange-50/70 hover:bg-orange-50 dark:border-orange-500/40 dark:bg-orange-500/15 dark:hover:bg-orange-500/20"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-[#0f294a] dark:bg-white/10 dark:text-orange-200">
                        {item.nomeFila ?? "Fila de Atendimento"}
                      </span>
                      <span className="numero-tabular shrink-0 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                        {formatarTempoCurto(item.criadaEm)}
                      </span>
                    </div>
                    <p className="mt-1.5 flex items-center gap-1.5 text-xs font-extrabold text-[#0f294a] dark:text-white">
                      {!item.lida && (
                        <span className="h-2 w-2 shrink-0 rounded-full bg-orange-500" />
                      )}
                      <span className="truncate">{item.titulo}</span>
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-600 dark:text-slate-300">
                      {item.mensagem}
                    </p>
                  </button>
                ))
              )}
            </div>
          </div>

          <button
            type="button"
            aria-label="Fechar fundo de notificações"
            onClick={onFechar}
            className="flex-1 bg-slate-950/40 backdrop-blur-2xs"
          />
        </div>
      )}
    </>
  );
}
