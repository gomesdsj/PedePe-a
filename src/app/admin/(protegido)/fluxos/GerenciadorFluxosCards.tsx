"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Copy,
  Edit3,
  GitBranch,
  Layers,
  Pause,
  Play,
  Plus,
  Smartphone,
  Sparkles,
  Store,
  Trash2,
  Wifi,
} from "lucide-react";
import {
  DEFINICAO_FLUXO_BOT_PADRAO,
  MODELOS_FLUXO_BOT,
  autoOrganizarPosicoesFluxo,
  type DefinicaoFluxoBot,
} from "@/lib/fluxos/motorFluxoBot";
import {
  METADADOS_MODO_IA_FLUXO,
  type ChaveLinhaWhatsapp,
  type FluxoCardItem,
  type ModoIaFluxo,
  type OpcaoLinhaWhatsapp,
} from "@/lib/fluxos/tiposVinculoFluxo";
import {
  alternarStatusFluxoAdmin,
  excluirFluxoBotAdmin,
  vincularLinhaFluxoRapidoAdmin,
} from "@/lib/fluxos/acoesFluxoLojista";
import {
  ConstrutorFluxoLojista,
  type LojaOpcaoFluxo,
  type RascunhoFluxoEditor,
} from "@/app/admin/(protegido)/fluxos/ConstrutorFluxoLojista";
import {
  SimuladorValidacaoIaDrawer,
  type DadosFluxoParaSimulacao,
  type StatusIaGlobalResumo,
} from "@/app/admin/(protegido)/fluxos/SimuladorValidacaoIaDrawer";

interface GerenciadorFluxosCardsProps {
  fluxosSalvos: FluxoCardItem[];
  lojas: LojaOpcaoFluxo[];
  opcoesLinhas: OpcaoLinhaWhatsapp[];
  statusIaGlobal: StatusIaGlobalResumo;
  migracao0011Pendente: boolean;
}

export function GerenciadorFluxosCards({
  fluxosSalvos,
  lojas,
  opcoesLinhas,
  statusIaGlobal,
  migracao0011Pendente,
}: GerenciadorFluxosCardsProps) {
  const router = useRouter();
  const [rascunhoAberto, setRascunhoAberto] =
    useState<RascunhoFluxoEditor | null>(null);
  const [simulacaoAberta, setSimulacaoAberta] =
    useState<DadosFluxoParaSimulacao | null>(null);
  const [avisoSucesso, setAvisoSucesso] = useState<string | null>(null);
  const [confirmandoExclusaoId, setConfirmandoExclusaoId] = useState<
    string | null
  >(null);
  const [filtroLinha, setFiltroLinha] = useState<"FILTRO_TODAS" | ChaveLinhaWhatsapp>(
    "FILTRO_TODAS"
  );

  // Linha padrão inteligente: prioriza a linha conectada agora (ex.: Baileys Local)
  const linhaPadraoConectada =
    opcoesLinhas.find((l) => l.conectada && l.chave !== "TODAS") ??
    opcoesLinhas.find((l) => l.chave === "BAILEYS_LOCAL") ??
    opcoesLinhas[0];

  function criarNovoFluxo(opcoes?: {
    nome?: string;
    modoIa?: ModoIaFluxo;
    modeloId?: string;
    instrucoesIa?: string;
  }) {
    const modelo = opcoes?.modeloId
      ? MODELOS_FLUXO_BOT.find((m) => m.id === opcoes.modeloId)
      : MODELOS_FLUXO_BOT[0];

    const definicaoBase: DefinicaoFluxoBot = autoOrganizarPosicoesFluxo(
      JSON.parse(
        JSON.stringify(modelo?.definicao ?? DEFINICAO_FLUXO_BOT_PADRAO)
      ) as DefinicaoFluxoBot
    );

    setAvisoSucesso(null);
    setRascunhoAberto({
      fluxoId: undefined,
      nomeFluxo:
        opcoes?.nome ??
        `Fluxo ${fluxosSalvos.length + 1} (${linhaPadraoConectada?.tipo === "BAILEYS" ? "Teste WhatsApp" : "Atendimento"})`,
      afiliadoId: lojas[0]?.id ?? "",
      chaveLinhaWhatsapp: linhaPadraoConectada?.chave ?? "TODAS",
      rotuloLinhaWhatsapp:
        linhaPadraoConectada?.rotulo ?? "Todas as linhas conectadas",
      modoIa: opcoes?.modoIa ?? "FLUXO_COM_IA",
      instrucoesIa:
        opcoes?.instrucoesIa ??
        "Valide sempre o nome da peça, modelo do veículo, ano e lado (esquerdo/direito) antes de encerrar. Consulte o estoque ERP e ofereça opções claras.",
      usarTesteIaIntegrado: true,
      consultarCatalogoAutomatico: true,
      ativo: true,
      definicaoFluxo: definicaoBase,
    });
  }

  function abrirEdicaoCard(card: FluxoCardItem) {
    setAvisoSucesso(null);
    setRascunhoAberto({
      fluxoId: card.id,
      nomeFluxo: card.nomeFluxo,
      afiliadoId: card.afiliadoId ?? "",
      chaveLinhaWhatsapp: card.chaveLinhaWhatsapp,
      rotuloLinhaWhatsapp: card.rotuloLinhaWhatsapp,
      modoIa: card.modoIa,
      instrucoesIa: card.instrucoesIa,
      usarTesteIaIntegrado: card.usarTesteIaIntegrado,
      consultarCatalogoAutomatico: card.consultarCatalogoAutomatico,
      ativo: card.ativo,
      definicaoFluxo: card.definicaoFluxo,
    });
  }

  function duplicarCard(card: FluxoCardItem) {
    setAvisoSucesso(null);
    setRascunhoAberto({
      fluxoId: undefined,
      nomeFluxo: `${card.nomeFluxo} (Cópia)`,
      afiliadoId: card.afiliadoId ?? "",
      chaveLinhaWhatsapp: card.chaveLinhaWhatsapp,
      rotuloLinhaWhatsapp: card.rotuloLinhaWhatsapp,
      modoIa: card.modoIa,
      instrucoesIa: card.instrucoesIa,
      usarTesteIaIntegrado: card.usarTesteIaIntegrado,
      consultarCatalogoAutomatico: card.consultarCatalogoAutomatico,
      ativo: false,
      definicaoFluxo: JSON.parse(
        JSON.stringify(card.definicaoFluxo)
      ) as DefinicaoFluxoBot,
    });
  }

  function abrirTesteIaDoCard(card: FluxoCardItem) {
    setSimulacaoAberta({
      nomeFluxo: card.nomeFluxo,
      rotuloLinhaWhatsapp: card.rotuloLinhaWhatsapp,
      modoIa: card.modoIa,
      instrucoesIa: card.instrucoesIa,
      usarTesteIaIntegrado: card.usarTesteIaIntegrado,
      consultarCatalogoAutomatico: card.consultarCatalogoAutomatico,
      nomeLoja: card.nomeLoja ?? "PedePeça Central",
      chavePixLoja: card.chavePixLoja ?? "Consulte no balcão",
      definicaoFluxo: card.definicaoFluxo,
    });
  }

  const fluxosFiltrados =
    filtroLinha === "FILTRO_TODAS"
      ? fluxosSalvos
      : fluxosSalvos.filter((f) => f.chaveLinhaWhatsapp === filtroLinha);

  const totalAtivos = fluxosSalvos.filter((f) => f.ativo).length;

  return (
    <div className="space-y-5">
      {/* Alerta da Migração 0011 se pendente */}
      {migracao0011Pendente && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs leading-relaxed text-amber-950 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-100">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" />
            <div>
              <p className="font-extrabold">
                Rode a migração 0011 no Supabase para salvar múltiplos fluxos e
                vínculos de linha/IA
              </p>
              <p className="mt-0.5">
                Execute{" "}
                <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono font-bold dark:bg-amber-900/50">
                  supabase/migrations/0011_fluxos_multiplos_vinculo_linha_e_ia.sql
                </code>{" "}
                no <strong>SQL Editor</strong>. Enquanto isso, você já pode
                desenhar e testar a validação com IA aqui mesmo!
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Aviso de sucesso quando um fluxo é salvo e minimizado para card */}
      {avisoSucesso && !rascunhoAberto && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-green-200 bg-green-50 px-4 py-3 text-xs font-bold text-green-900 dark:border-green-500/35 dark:bg-green-500/15 dark:text-green-200"
        >
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {avisoSucesso}
          </span>
          <button
            type="button"
            onClick={() => setAvisoSucesso(null)}
            className="text-[11px] underline"
          >
            Fechar
          </button>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODO 1: EDITOR EXPANDIDO (sob demanda ao criar ou editar um card)    */}
      {/* ==================================================================== */}
      {rascunhoAberto ? (
        <ConstrutorFluxoLojista
          rascunhoInicial={rascunhoAberto}
          lojas={lojas}
          opcoesLinhas={opcoesLinhas}
          statusIaGlobal={statusIaGlobal}
          onMinimizar={() => setRascunhoAberto(null)}
          onSalvoComSucesso={(mensagem) => {
            setAvisoSucesso(mensagem);
            setRascunhoAberto(null);
            router.refresh();
          }}
          onAbrirValidadorIa={(dados) => setSimulacaoAberta(dados)}
        />
      ) : (
        /* ================================================================== */
        /* MODO 2: CARDS MINIMIZADOS (visão padrão para gerir vários fluxos)  */
        /* ================================================================== */
        <div className="space-y-5">
          {/* Painel de Linhas Disponíveis + Status IA + Botão Novo Fluxo */}
          <div className="superficie-card flex flex-col justify-between gap-4 rounded-2xl p-4 lg:flex-row lg:items-center">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-[#0f294a] dark:border-[#243955] dark:bg-[#0e1b2d] dark:text-slate-100">
                  <Layers className="h-3.5 w-3.5 text-[#c2410c] dark:text-[#f97316]" />
                  {fluxosSalvos.length} fluxo(s) • {totalAtivos} ativo(s)
                </span>

                {statusIaGlobal.possuiChaveReal ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-purple-200 bg-purple-50 px-2.5 py-1 text-[11px] font-bold text-purple-900 dark:border-purple-500/35 dark:bg-purple-500/15 dark:text-purple-200">
                    <Sparkles className="h-3.5 w-3.5" />
                    IA Real: {statusIaGlobal.provedor} ({statusIaGlobal.modelo})
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-orange-200 bg-orange-50 px-2.5 py-1 text-[11px] font-bold text-orange-900 dark:border-orange-500/35 dark:bg-orange-500/15 dark:text-orange-200">
                    <Bot className="h-3.5 w-3.5" />
                    Teste com IA Integrado ao Plano ativo
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="font-semibold text-slate-500 dark:text-slate-400">
                  Linhas para vincular:
                </span>
                {opcoesLinhas
                  .filter((l) => l.chave !== "TODAS")
                  .map((linha) => (
                    <span
                      key={linha.chave}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 font-semibold ${
                        linha.conectada
                          ? "border-green-200 bg-green-50 text-green-800 dark:border-green-500/35 dark:bg-green-500/15 dark:text-green-200"
                          : "border-slate-200 bg-slate-50 text-slate-600 dark:border-[#243955] dark:bg-[#0e1b2d] dark:text-slate-400"
                      }`}
                    >
                      <Wifi className="h-3 w-3" />
                      {linha.rotulo}
                    </span>
                  ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/admin/canais"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-[#243955] dark:bg-[#0e1b2d] dark:text-slate-200 dark:hover:bg-[#1a2f4d]"
              >
                <Smartphone className="h-3.5 w-3.5" />
                Linhas WhatsApp
              </Link>
              <Link
                href="/admin/chatbot-ia"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-purple-200 bg-purple-50 px-3.5 text-xs font-bold text-purple-900 hover:bg-purple-100 dark:border-purple-500/35 dark:bg-purple-500/15 dark:text-purple-200 dark:hover:bg-purple-500/25"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Config. IA
              </Link>
              <button
                type="button"
                onClick={() => criarNovoFluxo()}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#c2410c] px-4 text-xs font-extrabold text-white shadow-xs transition hover:bg-[#9a3412] dark:bg-[#f97316] dark:text-[#0b1626] dark:hover:bg-[#fb923c]"
              >
                <Plus className="h-4 w-4" />
                Novo Fluxo
              </button>
            </div>
          </div>

          {/* Filtro por Linha (quando houver mais de 1 fluxo) */}
          {fluxosSalvos.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setFiltroLinha("FILTRO_TODAS")}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  filtroLinha === "FILTRO_TODAS"
                    ? "bg-[#0f294a] text-white dark:bg-[#f97316] dark:text-[#0b1626]"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-[#243955] dark:bg-[#132238] dark:text-slate-300"
                }`}
              >
                Todos ({fluxosSalvos.length})
              </button>
              {opcoesLinhas.map((l) => {
                const qtd = fluxosSalvos.filter(
                  (f) => f.chaveLinhaWhatsapp === l.chave
                ).length;
                if (qtd === 0) return null;
                return (
                  <button
                    key={l.chave}
                    type="button"
                    onClick={() => setFiltroLinha(l.chave)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                      filtroLinha === l.chave
                        ? "bg-[#0f294a] text-white dark:bg-[#f97316] dark:text-[#0b1626]"
                        : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-[#243955] dark:bg-[#132238] dark:text-slate-300"
                    }`}
                  >
                    {l.rotulo} ({qtd})
                  </button>
                );
              })}
            </div>
          )}

          {/* Grade de Cards Minimizados */}
          {fluxosFiltrados.length === 0 ? (
            <div className="superficie-card rounded-2xl border-dashed p-6 sm:p-8">
              <div className="mx-auto max-w-2xl text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-50 text-[#c2410c] dark:bg-orange-500/15 dark:text-[#f97316]">
                  <GitBranch className="h-6 w-6" />
                </div>
                <h2 className="mt-3 text-base font-extrabold text-[#0f294a] dark:text-white">
                  Crie seu primeiro fluxo vinculado à linha do WhatsApp
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  Depois de salvar, cada fluxo fica{" "}
                  <strong>minimizado em formato de card</strong> aqui para você
                  adicionar quantos fluxos quiser, vincular cada um a uma linha
                  (Baileys Teste, Meta Teste ou Produção) e testar a validação
                  de mensagens com IA.
                </p>
              </div>

              <div className="mt-6 grid gap-3 md:grid-cols-3">
                <button
                  type="button"
                  onClick={() =>
                    criarNovoFluxo({
                      nome: "Atendimento Balcão + Validação IA",
                      modoIa: "FLUXO_COM_IA",
                      modeloId: "autopeca-rapida",
                    })
                  }
                  className="flex flex-col items-start rounded-2xl border border-orange-200 bg-orange-50/70 p-4 text-left transition hover:border-orange-400 hover:bg-orange-50 dark:border-orange-500/30 dark:bg-orange-500/10 dark:hover:bg-orange-500/15"
                >
                  <span className="rounded-md bg-[#c2410c] px-2 py-0.5 text-[10px] font-extrabold text-white dark:bg-[#f97316] dark:text-[#0b1626]">
                    RECOMENDADO
                  </span>
                  <p className="mt-2 text-sm font-extrabold text-[#0f294a] dark:text-white">
                    Fluxo Visual + Validação IA
                  </p>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                    Combina blocos desenhados (peça, foto, Pix, motoboy) com
                    validação inteligente de mensagens livres e estoque ERP.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    criarNovoFluxo({
                      nome: "Validador 100% IA — Linha Teste",
                      modoIa: "IA_COMPLETA",
                      modeloId: "autopeca-rapida",
                    })
                  }
                  className="flex flex-col items-start rounded-2xl border border-purple-200 bg-purple-50/70 p-4 text-left transition hover:border-purple-400 hover:bg-purple-50 dark:border-purple-500/30 dark:bg-purple-500/10 dark:hover:bg-purple-500/15"
                >
                  <span className="rounded-md bg-purple-700 px-2 py-0.5 text-[10px] font-extrabold text-white dark:bg-purple-400 dark:text-[#0b1626]">
                    100% IA
                  </span>
                  <p className="mt-2 text-sm font-extrabold text-[#0f294a] dark:text-white">
                    Chatbot IA Livre + ERP
                  </p>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                    A IA interpreta qualquer mensagem de oficina, valida peça,
                    veículo, ano e lado e busca opções no estoque ERP.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    criarNovoFluxo({
                      nome: "Desmanche CDV (Foto + Garantia)",
                      modoIa: "FLUXO_COM_IA",
                      modeloId: "desmanche-cdv",
                    })
                  }
                  className="flex flex-col items-start rounded-2xl border border-blue-200 bg-blue-50/70 p-4 text-left transition hover:border-blue-400 hover:bg-blue-50 dark:border-blue-500/30 dark:bg-blue-500/10 dark:hover:bg-blue-500/15"
                >
                  <span className="rounded-md bg-[#0f294a] px-2 py-0.5 text-[10px] font-extrabold text-white dark:bg-blue-400 dark:text-[#0b1626]">
                    CDV / USADAS
                  </span>
                  <p className="mt-2 text-sm font-extrabold text-[#0f294a] dark:text-white">
                    Fluxo Desmanche CDV + IA
                  </p>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                    Pede conferência obrigatória de foto/lado da peça antiga
                    antes de separar no pátio e liberar Pix/entrega.
                  </p>
                </button>
              </div>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {fluxosFiltrados.map((card) => {
                const metaIa = METADADOS_MODO_IA_FLUXO[card.modoIa];
                const linhaInfo = opcoesLinhas.find(
                  (l) => l.chave === card.chaveLinhaWhatsapp
                );

                return (
                  <article
                    key={card.id}
                    className={`superficie-card flex flex-col justify-between rounded-2xl p-4 transition ${
                      card.ativo
                        ? "border-slate-200 dark:border-[#243955]"
                        : "opacity-80"
                    }`}
                  >
                    <div className="space-y-3">
                      {/* Topo do Card */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                                card.ativo
                                  ? "border border-green-200 bg-green-50 text-green-800 dark:border-green-500/35 dark:bg-green-500/15 dark:text-green-300"
                                  : "border border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300"
                              }`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${
                                  card.ativo ? "bg-green-500" : "bg-slate-400"
                                }`}
                              />
                              {card.ativo ? "Ativo no WhatsApp" : "Pausado"}
                            </span>
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${metaIa.corBadge}`}
                            >
                              {metaIa.rotuloCurto}
                            </span>
                          </div>
                          <h3 className="mt-2 truncate text-sm font-extrabold text-[#0f294a] dark:text-white">
                            {card.nomeFluxo}
                          </h3>
                        </div>

                        <span className="numero-tabular shrink-0 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] font-bold text-slate-600 dark:border-[#243955] dark:bg-[#0e1b2d] dark:text-slate-300">
                          {card.definicaoFluxo.etapas.length} blocos
                        </span>
                      </div>

                      {/* Caixa de Vínculo de Linha WhatsApp (alteração rápida direto no card) */}
                      <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-2.5 dark:border-[#243955] dark:bg-[#0b1626]/80">
                        <div className="flex items-center justify-between gap-1 text-[10px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                          <span className="inline-flex items-center gap-1">
                            <Smartphone className="h-3 w-3 text-[#c2410c] dark:text-[#f97316]" />
                            Linha WhatsApp Vinculada
                          </span>
                          {linhaInfo?.conectada && (
                            <span className="text-green-700 dark:text-green-400">
                              ● Online
                            </span>
                          )}
                        </div>

                        <form
                          action={vincularLinhaFluxoRapidoAdmin}
                          className="mt-1.5 flex items-center gap-1.5"
                        >
                          <input type="hidden" name="fluxoId" value={card.id} />
                          <select
                            name="chaveLinhaWhatsapp"
                            defaultValue={card.chaveLinhaWhatsapp}
                            aria-label={`Linha vinculada ao fluxo ${card.nomeFluxo}`}
                            className="min-h-[34px] min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2 text-xs font-semibold text-slate-800 dark:border-[#2c4364] dark:bg-[#122238] dark:text-slate-100"
                          >
                            {opcoesLinhas.map((op) => (
                              <option key={op.chave} value={op.chave}>
                                {op.rotulo}
                              </option>
                            ))}
                          </select>
                          <button
                            type="submit"
                            className="min-h-[34px] shrink-0 rounded-lg border border-slate-300 bg-white px-2.5 text-[11px] font-bold text-[#0f294a] hover:bg-slate-100 dark:border-[#2c4364] dark:bg-[#192d48] dark:text-slate-100 dark:hover:bg-[#233d61]"
                          >
                            Vincular
                          </button>
                        </form>
                      </div>

                      {/* Metadados compactos */}
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600 dark:text-slate-300">
                        <span className="inline-flex items-center gap-1">
                          <Store className="h-3.5 w-3.5 text-slate-400" />
                          {card.nomeLoja ?? "Central Geral (Todas as lojas)"}
                        </span>
                        {card.consultarCatalogoAutomatico && (
                          <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                            • Consulta ERP
                          </span>
                        )}
                        {card.usarTesteIaIntegrado &&
                          card.modoIa !== "FLUXO_VISUAL" && (
                            <span className="font-semibold text-orange-700 dark:text-orange-300">
                              • Validação IA pronta
                            </span>
                          )}
                      </div>
                    </div>

                    {/* Ações do Card Minimizado */}
                    <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3 dark:border-[#243955]">
                      <button
                        type="button"
                        onClick={() => abrirEdicaoCard(card)}
                        className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0f294a] px-3 text-xs font-extrabold text-white transition hover:bg-[#173a66] dark:bg-blue-600 dark:hover:bg-blue-500"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Editar
                      </button>

                      <button
                        type="button"
                        onClick={() => abrirTesteIaDoCard(card)}
                        className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-orange-300 bg-orange-50 px-3 text-xs font-extrabold text-orange-900 transition hover:bg-orange-100 dark:border-orange-500/40 dark:bg-orange-500/15 dark:text-orange-200 dark:hover:bg-orange-500/25"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        Testar c/ IA
                      </button>

                      <form action={alternarStatusFluxoAdmin}>
                        <input type="hidden" name="fluxoId" value={card.id} />
                        <input
                          type="hidden"
                          name="proximoAtivo"
                          value={card.ativo ? "false" : "true"}
                        />
                        <button
                          type="submit"
                          title={card.ativo ? "Pausar fluxo" : "Ativar fluxo"}
                          aria-label={
                            card.ativo
                              ? `Pausar ${card.nomeFluxo}`
                              : `Ativar ${card.nomeFluxo}`
                          }
                          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-[#243955] dark:bg-[#0e1b2d] dark:text-slate-200"
                        >
                          {card.ativo ? (
                            <Pause className="h-3.5 w-3.5" />
                          ) : (
                            <Play className="h-3.5 w-3.5 text-green-600 dark:text-green-400" />
                          )}
                        </button>
                      </form>

                      <button
                        type="button"
                        onClick={() => duplicarCard(card)}
                        title="Duplicar fluxo para criar outro"
                        aria-label={`Duplicar ${card.nomeFluxo}`}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-[#243955] dark:bg-[#0e1b2d] dark:text-slate-200"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>

                      {confirmandoExclusaoId === card.id ? (
                        <form
                          action={excluirFluxoBotAdmin}
                          className="inline-flex items-center gap-1"
                        >
                          <input type="hidden" name="fluxoId" value={card.id} />
                          <button
                            type="submit"
                            className="h-9 rounded-xl bg-red-600 px-2.5 text-[11px] font-bold text-white hover:bg-red-700"
                          >
                            Excluir
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmandoExclusaoId(null)}
                            className="h-9 rounded-xl border border-slate-300 px-2 text-[11px] font-semibold text-slate-600 dark:border-slate-600 dark:text-slate-300"
                          >
                            Não
                          </button>
                        </form>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmandoExclusaoId(card.id)}
                          title="Excluir fluxo"
                          aria-label={`Excluir ${card.nomeFluxo}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}

              {/* Card tracejado "+ Adicionar Outro Fluxo" */}
              <button
                type="button"
                onClick={() => criarNovoFluxo()}
                className="flex min-h-[220px] flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/50 p-6 text-center transition hover:border-[#c2410c] hover:bg-orange-50/50 dark:border-[#243955] dark:bg-[#0e1b2d]/40 dark:hover:border-[#f97316] dark:hover:bg-orange-500/10"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-orange-100 text-[#c2410c] dark:bg-orange-500/20 dark:text-[#f97316]">
                  <Plus className="h-6 w-6" />
                </span>
                <span className="text-sm font-extrabold text-[#0f294a] dark:text-white">
                  Adicionar Novo Fluxo
                </span>
                <span className="max-w-[220px] text-xs text-slate-500 dark:text-slate-400">
                  Vincule outra linha WhatsApp ou crie um fluxo exclusivo de IA
                  ou balcão.
                </span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Gaveta Global de Validação com IA (funciona direto dos cards ou do editor) */}
      {simulacaoAberta && (
        <SimuladorValidacaoIaDrawer
          fluxo={simulacaoAberta}
          statusIaGlobal={statusIaGlobal}
          onFechar={() => setSimulacaoAberta(null)}
        />
      )}
    </div>
  );
}
