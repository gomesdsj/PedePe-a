"use client";

import type { KeyboardEvent } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  MessageCircle,
} from "lucide-react";

export type NumeroEtapaCanal = 1 | 2 | 3 | 4;

export interface DefinicaoEtapaCanal {
  numero: NumeroEtapaCanal;
  rotuloMobile: string;
  titulo: string;
  subtitulo: string;
  concluida: boolean;
}

interface PropriedadesNavegadorEtapas {
  rotuloAcessivel: string;
  etapas: DefinicaoEtapaCanal[];
  etapaAtual: NumeroEtapaCanal;
  aoSelecionarEtapa: (etapa: NumeroEtapaCanal) => void;
  corDestaque?: "laranja" | "azul" | "ambar";
}

export function NavegadorEtapasCanal({
  rotuloAcessivel,
  etapas,
  etapaAtual,
  aoSelecionarEtapa,
  corDestaque = "laranja",
}: PropriedadesNavegadorEtapas) {
  const totalConcluidas = etapas.filter((e) => e.concluida).length;
  const percentual = Math.round((totalConcluidas / etapas.length) * 100);
  const infoEtapaAtual =
    etapas.find((e) => e.numero === etapaAtual) ?? etapas[0];

  const classesCor =
    corDestaque === "azul"
      ? {
          barra: "bg-[#0f294a] dark:bg-blue-500",
          cardAtivo:
            "border-[#0f294a] bg-blue-50/80 ring-2 ring-[#0f294a]/20 dark:border-blue-400 dark:bg-blue-500/15",
          circuloAtivo: "bg-[#0f294a] text-white dark:bg-blue-500 dark:text-white",
          textoAtual: "text-[#0f294a] dark:text-blue-200",
        }
      : corDestaque === "ambar"
        ? {
            barra: "bg-amber-600 dark:bg-amber-400",
            cardAtivo:
              "border-amber-600 bg-amber-50/90 ring-2 ring-amber-500/25 dark:border-amber-400 dark:bg-amber-500/15",
            circuloAtivo:
              "bg-amber-700 text-white dark:bg-amber-400 dark:text-[#0b1626]",
            textoAtual: "text-amber-900 dark:text-amber-200",
          }
        : {
            barra: "bg-[#ea580c] dark:bg-[#f97316]",
            cardAtivo:
              "border-[#ea580c] bg-orange-50/85 ring-2 ring-[#ea580c]/20 dark:border-[#f97316] dark:bg-orange-500/15",
            circuloAtivo:
              "bg-[#c2410c] text-white dark:bg-[#f97316] dark:text-[#0b1626]",
            textoAtual: "text-[#c2410c] dark:text-orange-300",
          };

  function lidarTeclado(
    evento: KeyboardEvent<HTMLButtonElement>,
    numero: NumeroEtapaCanal
  ) {
    if (evento.key === "ArrowRight" && numero < 4) {
      evento.preventDefault();
      aoSelecionarEtapa((numero + 1) as NumeroEtapaCanal);
    } else if (evento.key === "ArrowLeft" && numero > 1) {
      evento.preventDefault();
      aoSelecionarEtapa((numero - 1) as NumeroEtapaCanal);
    }
  }

  return (
    <nav
      aria-label={rotuloAcessivel}
      className="superficie-card rounded-2xl p-3 sm:p-4"
    >
      {/* Progresso Geral */}
      <div className="mb-3 flex items-center justify-between gap-2 text-xs">
        <span className="font-extrabold text-[#0f294a] dark:text-white">
          Passo a passo guiado
        </span>
        <span className="numero-tabular font-bold text-slate-600 dark:text-slate-300">
          {totalConcluidas} de {etapas.length} concluídas
        </span>
      </div>

      <div
        aria-hidden="true"
        className="mb-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-[#0b1626]"
      >
        <div
          className={`h-full rounded-full transition-all duration-300 ${classesCor.barra}`}
          style={{ width: `${Math.max(percentual, etapaAtual * 25 - 15)}%` }}
        />
      </div>

      {/* Mobile: 4 abas compactas sem scroll horizontal */}
      <ol className="grid grid-cols-4 gap-1.5 sm:hidden">
        {etapas.map((etapa) => {
          const ehAtual = etapa.numero === etapaAtual;
          return (
            <li key={etapa.numero}>
              <button
                type="button"
                aria-current={ehAtual ? "step" : undefined}
                onClick={() => aoSelecionarEtapa(etapa.numero)}
                onKeyDown={(e) => lidarTeclado(e, etapa.numero)}
                className={`flex min-h-[54px] w-full flex-col items-center justify-center gap-1 rounded-xl border px-1 py-1.5 text-center transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ea580c] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#122136] ${
                  ehAtual
                    ? classesCor.cardAtivo
                    : etapa.concluida
                      ? "border-green-300 bg-green-50/70 dark:border-green-500/40 dark:bg-green-500/10"
                      : "border-slate-200 bg-white dark:border-[#243955] dark:bg-[#0b1626]"
                }`}
              >
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-extrabold ${
                    etapa.concluida && !ehAtual
                      ? "bg-green-700 text-white dark:bg-green-500 dark:text-[#0b1626]"
                      : ehAtual
                        ? classesCor.circuloAtivo
                        : "bg-slate-200 text-slate-700 dark:bg-[#192d48] dark:text-slate-200"
                  }`}
                >
                  {etapa.concluida ? (
                    <Check className="h-3.5 w-3.5" strokeWidth={3} />
                  ) : (
                    etapa.numero
                  )}
                </span>
                <span
                  className={`truncate text-[11px] font-bold leading-tight ${
                    ehAtual
                      ? classesCor.textoAtual
                      : "text-slate-700 dark:text-slate-200"
                  }`}
                >
                  {etapa.rotuloMobile}
                </span>
                <span className="sr-only">
                  {etapa.concluida
                    ? " — Concluída"
                    : ehAtual
                      ? " — Etapa atual"
                      : " — Pendente"}
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      {/* Faixa título da etapa atual no mobile */}
      <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl bg-slate-100 px-3 py-2 text-xs dark:bg-[#0b1626] sm:hidden">
        <span className="font-extrabold text-[#0f294a] dark:text-white">
          {infoEtapaAtual.titulo}
        </span>
        <span className="numero-tabular shrink-0 rounded-full bg-white px-2 py-0.5 text-[11px] font-bold text-slate-700 dark:bg-[#192d48] dark:text-slate-200">
          {etapaAtual}/4
        </span>
      </div>

      {/* Desktop: 4 cards horizontais clicáveis em sequência */}
      <ol className="hidden sm:grid sm:grid-cols-4 sm:gap-2.5">
        {etapas.map((etapa) => {
          const ehAtual = etapa.numero === etapaAtual;
          return (
            <li key={etapa.numero}>
              <button
                type="button"
                aria-current={ehAtual ? "step" : undefined}
                onClick={() => aoSelecionarEtapa(etapa.numero)}
                onKeyDown={(e) => lidarTeclado(e, etapa.numero)}
                className={`flex min-h-[76px] w-full items-start gap-3 rounded-xl border p-3 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ea580c] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#122136] ${
                  ehAtual
                    ? classesCor.cardAtivo
                    : etapa.concluida
                      ? "border-green-300 bg-green-50/60 hover:border-green-400 dark:border-green-500/35 dark:bg-green-500/10 dark:hover:border-green-400/60"
                      : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 dark:border-[#243955] dark:bg-[#0b1626] dark:hover:border-[#345075] dark:hover:bg-[#192d48]"
                }`}
              >
                <span
                  className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${
                    etapa.concluida && !ehAtual
                      ? "bg-green-700 text-white dark:bg-green-500 dark:text-[#0b1626]"
                      : ehAtual
                        ? classesCor.circuloAtivo
                        : "bg-slate-200 text-slate-700 dark:bg-[#192d48] dark:text-slate-200"
                  }`}
                >
                  {etapa.concluida ? (
                    <Check className="h-4 w-4" strokeWidth={3} />
                  ) : (
                    etapa.numero
                  )}
                </span>

                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-1">
                    <span
                      className={`truncate text-xs font-extrabold ${
                        ehAtual
                          ? classesCor.textoAtual
                          : "text-[#0f294a] dark:text-white"
                      }`}
                    >
                      {etapa.titulo}
                    </span>
                  </span>
                  <span className="mt-0.5 block truncate text-[11px] text-slate-600 dark:text-slate-300">
                    {etapa.subtitulo}
                  </span>
                  <span
                    className={`mt-1 inline-block text-[10px] font-extrabold uppercase tracking-wider ${
                      etapa.concluida
                        ? "text-green-800 dark:text-green-300"
                        : ehAtual
                          ? classesCor.textoAtual
                          : "text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    {etapa.concluida
                      ? "Concluída"
                      : ehAtual
                        ? "Etapa atual"
                        : "Pendente"}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

interface PropriedadesRodapeEtapas {
  etapaAtual: NumeroEtapaCanal;
  rotuloProximo?: string;
  aoVoltar: () => void;
  aoAvancar: () => void;
  temAlteracoesNaoSalvas?: boolean;
}

export function RodapeEtapasCanal({
  etapaAtual,
  rotuloProximo,
  aoVoltar,
  aoAvancar,
  temAlteracoesNaoSalvas = false,
}: PropriedadesRodapeEtapas) {
  return (
    <div className="mt-6 flex flex-col gap-3 border-t border-slate-200 pt-4 dark:border-[#243955] sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="numero-tabular font-bold text-slate-600 dark:text-slate-300">
          Etapa {etapaAtual} de 4
        </span>
        {temAlteracoesNaoSalvas && (
          <span className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-200">
            Alterações não salvas
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:flex sm:items-center">
        {etapaAtual > 1 ? (
          <button
            type="button"
            onClick={aoVoltar}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 text-xs font-extrabold text-[#0f294a] transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ea580c] dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-slate-100 dark:hover:bg-[#192d48]"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar
          </button>
        ) : (
          <div className="hidden sm:block" />
        )}

        {etapaAtual < 4 ? (
          <button
            type="button"
            onClick={aoAvancar}
            className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#c2410c] px-4 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#9a3412] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ea580c] focus-visible:ring-offset-2 dark:bg-[#f97316] dark:text-[#0b1626] dark:hover:bg-[#fb923c] dark:focus-visible:ring-offset-[#122136] ${
              etapaAtual === 1 ? "col-span-2 sm:col-span-1" : ""
            }`}
          >
            <span>{rotuloProximo || `Ir para Etapa ${etapaAtual + 1}`}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        ) : (
          <Link
            href="/admin"
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-green-700 px-4 text-xs font-extrabold text-white shadow-sm transition hover:bg-green-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600 focus-visible:ring-offset-2 dark:bg-green-600 dark:text-white dark:hover:bg-green-500"
          >
            <MessageCircle className="h-4 w-4" />
            Abrir Central WhatsApp
          </Link>
        )}
      </div>
    </div>
  );
}
