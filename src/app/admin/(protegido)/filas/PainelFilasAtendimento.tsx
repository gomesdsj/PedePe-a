"use client";

import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Edit3,
  Inbox,
  MessageCircle,
  Plus,
  Smartphone,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import {
  CORES_FILA_ATENDIMENTO,
  MODOS_DISTRIBUICAO_FILA,
  type CorFilaAtendimento,
  type FilaAtendimentoItem,
  type ModoDistribuicaoFila,
} from "@/lib/filas/regrasFilasNotificacoes";
import {
  enviarNotificacaoTesteFilaAdmin,
  excluirFilaAtendimentoAdmin,
  salvarFilaAtendimentoAdmin,
} from "@/lib/filas/acoesFilas";
import type {
  ChaveLinhaWhatsapp,
  OpcaoLinhaWhatsapp,
} from "@/lib/fluxos/tiposVinculoFluxo";

export interface UsuarioEquipeOpcao {
  userId: string;
  email: string;
  nome: string;
  perfil: string;
  ehUsuarioLogado: boolean;
}

export interface ConversaNaFilaResumo {
  telefone: string;
  nomeCliente: string;
  nomeFila: string | null;
  etapaAtual: string;
  preview: string;
  botPausado: boolean;
  atualizadoEm: string;
}

interface PainelFilasProps {
  usuarioLogadoId: string;
  usuarioLogadoEmail: string;
  filas: FilaAtendimentoItem[];
  usuariosEquipe: UsuarioEquipeOpcao[];
  opcoesLinhas: OpcaoLinhaWhatsapp[];
  conversasRecentes: ConversaNaFilaResumo[];
  migracao0012Pendente: boolean;
}

export function PainelFilasAtendimento({
  usuarioLogadoId,
  usuarioLogadoEmail,
  filas,
  usuariosEquipe,
  opcoesLinhas,
  conversasRecentes,
  migracao0012Pendente,
}: PainelFilasProps) {
  const [filaEditando, setFilaEditando] = useState<FilaAtendimentoItem | null>(
    null
  );
  const [nome, setNome] = useState("");
  const [descricao, setDescricao] = useState("");
  const [cor, setCor] = useState<CorFilaAtendimento>("LARANJA");
  const [chaveLinha, setChaveLinha] = useState<ChaveLinhaWhatsapp>("TODAS");
  const [modoDistribuicao, setModoDistribuicao] =
    useState<ModoDistribuicaoFila>("TODOS_DA_FILA");
  const [padrao, setPadrao] = useState(filas.length === 0);
  const [ativa, setAtiva] = useState(true);
  // Por padrão já marca o usuário logado para garantir recebimento imediato das notificações
  const [membrosSelecionados, setMembrosSelecionados] = useState<string[]>(() =>
    usuariosEquipe.map((u) => u.userId)
  );
  const [confirmandoExclusaoId, setConfirmandoExclusaoId] = useState<
    string | null
  >(null);

  const [estadoSalvar, acaoSalvar, salvando] = useActionState(
    salvarFilaAtendimentoAdmin,
    null
  );
  const [estadoTeste, acaoTestarNotif, testandoNotif] = useActionState(
    enviarNotificacaoTesteFilaAdmin,
    null
  );

  useEffect(() => {
    if (estadoTeste?.sucesso) {
      window.dispatchEvent(new Event("pedepeca:atualizar-notificacoes"));
    }
  }, [estadoTeste]);

  function iniciarNovaFila() {
    setFilaEditando(null);
    setNome("");
    setDescricao("");
    setCor("LARANJA");
    setChaveLinha("TODAS");
    setModoDistribuicao("TODOS_DA_FILA");
    setPadrao(filas.length === 0);
    setAtiva(true);
    setMembrosSelecionados(usuariosEquipe.map((u) => u.userId));
  }

  function carregarFilaParaEdicao(fila: FilaAtendimentoItem) {
    setFilaEditando(fila);
    setNome(fila.nome);
    setDescricao(fila.descricao);
    setCor(fila.cor);
    setChaveLinha(fila.chaveLinhaWhatsapp);
    setModoDistribuicao(fila.modoDistribuicao);
    setPadrao(fila.padrao);
    setAtiva(fila.ativa);
    setMembrosSelecionados(fila.membros.map((m) => m.adminUserId));
  }

  function alternarMembro(userId: string) {
    setMembrosSelecionados((atual) =>
      atual.includes(userId)
        ? atual.filter((id) => id !== userId)
        : [...atual, userId]
    );
  }

  const filasDoUsuarioLogado = filas.filter(
    (f) =>
      f.ativa && f.membros.some((m) => m.adminUserId === usuarioLogadoId)
  );

  const classeInput =
    "min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900 placeholder:text-slate-400 focus:border-[#0f294a] focus:outline-none focus:ring-2 focus:ring-[#0f294a]/20 dark:border-[#2c4364] dark:bg-[#0b1626] dark:text-white dark:placeholder:text-slate-500 dark:focus:border-[#f97316] sm:text-xs";

  return (
    <div className="mx-auto max-w-[1440px] space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-orange-200 bg-orange-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-[#c2410c] dark:border-orange-500/30 dark:bg-orange-500/15 dark:text-orange-300">
            <Inbox className="h-3.5 w-3.5" />
            Filas e Alertas em Tempo Real
          </div>
          <h1 className="mt-2 text-xl font-extrabold tracking-tight text-[#0f294a] dark:text-white sm:text-2xl">
            Filas de Atendimento e Notificações
          </h1>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 sm:text-sm">
            Adicione <strong>um ou mais usuários</strong> em cada fila. Assim
            que um pedido ou mensagem chegar pelo WhatsApp, todos os usuários
            vinculados recebem a notificação no painel ao vivo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/usuarios"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-[#243955] dark:bg-[#132238] dark:text-slate-200 dark:hover:bg-[#1a2f4d]"
          >
            <UserPlus className="h-4 w-4 text-sky-600 dark:text-sky-400" />
            Adicionar Usuários na Equipe
          </Link>
          <Link
            href="/admin"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-green-200 bg-green-50 px-3.5 text-xs font-bold text-green-800 hover:bg-green-100 dark:border-green-500/35 dark:bg-green-500/15 dark:text-green-200"
          >
            <MessageCircle className="h-4 w-4" />
            Central WhatsApp
          </Link>
        </div>
      </div>

      {/* Alerta Migração 0012 */}
      {migracao0012Pendente && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-100">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" />
            <div>
              <p className="font-extrabold">
                Migração SQL 0012 pendente no Supabase
              </p>
              <p className="mt-0.5">
                Rode{" "}
                <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono font-bold dark:bg-amber-900/50">
                  supabase/migrations/0012_filas_atendimento_e_notificacoes.sql
                </code>{" "}
                no <strong>SQL Editor</strong> do Supabase para ativar as filas,
                vincular múltiplos usuários e receber as notificações no sino ao
                vivo.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Status do Usuário Logado */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="superficie-card rounded-2xl p-4">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Seu Usuário Logado
          </p>
          <p className="mt-1 truncate text-sm font-extrabold text-[#0f294a] dark:text-white">
            {usuarioLogadoEmail}
          </p>
          <p className="mt-1 text-[11px] font-bold text-green-700 dark:text-green-400">
            {filasDoUsuarioLogado.length > 0
              ? `✓ Recebendo notificações em ${filasDoUsuarioLogado.length} fila(s)`
              : "⚠ Adicione seu usuário em uma fila para receber alertas"}
          </p>
        </div>

        <div className="superficie-card rounded-2xl p-4">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Filas Ativas / Total
          </p>
          <p className="numero-tabular mt-1 text-2xl font-extrabold text-[#0f294a] dark:text-white">
            {filas.filter((f) => f.ativa).length}{" "}
            <span className="text-sm font-semibold text-slate-400">
              / {filas.length}
            </span>
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            {usuariosEquipe.length} usuário(s) ativo(s) disponíveis na equipe
          </p>
        </div>

        <div className="superficie-card rounded-2xl p-4">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Conversas / Pedidos em Fila
          </p>
          <p className="numero-tabular mt-1 text-2xl font-extrabold text-[#c2410c] dark:text-[#f97316]">
            {conversasRecentes.length}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            Acompanhe pelo sino na lateral ou na Central WhatsApp
          </p>
        </div>
      </div>

      {estadoTeste && (
        <div
          role="status"
          className={`flex items-center gap-2 rounded-2xl border px-4 py-3 text-xs font-bold ${
            estadoTeste.sucesso
              ? "border-green-200 bg-green-50 text-green-900 dark:border-green-500/35 dark:bg-green-500/15 dark:text-green-200"
              : "border-red-200 bg-red-50 text-red-800 dark:border-red-500/35 dark:bg-red-500/15 dark:text-red-200"
          }`}
        >
          {estadoTeste.sucesso ? (
            <BellRing className="h-4 w-4 shrink-0" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0" />
          )}
          <span>{estadoTeste.mensagem}</span>
        </div>
      )}

      {/* Grid Principal: Formulário (Esquerda) + Cards das Filas (Direita) */}
      <div className="grid gap-6 xl:grid-cols-12">
        {/* FORMULÁRIO CRIAR / EDITAR FILA COM MÚLTIPLOS USUÁRIOS */}
        <section className="superficie-card rounded-2xl p-5 xl:col-span-5">
          <div className="mb-4 flex items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-[#243955]">
            <div className="flex items-center gap-2">
              <Plus className="h-4 w-4 text-[#c2410c] dark:text-[#f97316]" />
              <h2 className="text-sm font-extrabold text-[#0f294a] dark:text-white">
                {filaEditando
                  ? `Editando Fila: ${filaEditando.nome}`
                  : "Criar Nova Fila de Atendimento"}
              </h2>
            </div>
            {filaEditando && (
              <button
                type="button"
                onClick={iniciarNovaFila}
                className="text-xs font-bold text-slate-500 underline hover:text-[#0f294a] dark:text-slate-400"
              >
                Nova fila
              </button>
            )}
          </div>

          {estadoSalvar && (
            <div
              role="status"
              className={`mb-4 flex items-center gap-2 rounded-xl border p-3 text-xs font-bold ${
                estadoSalvar.sucesso
                  ? "border-green-200 bg-green-50 text-green-900 dark:border-green-500/35 dark:bg-green-500/15 dark:text-green-200"
                  : "border-red-200 bg-red-50 text-red-800 dark:border-red-500/35 dark:bg-red-500/15 dark:text-red-200"
              }`}
            >
              {estadoSalvar.sucesso ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertTriangle className="h-4 w-4 shrink-0" />
              )}
              <span>{estadoSalvar.mensagem}</span>
            </div>
          )}

          <form action={acaoSalvar} className="space-y-4">
            <input type="hidden" name="id" value={filaEditando?.id ?? ""} />

            <div>
              <label
                htmlFor="fila-nome"
                className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                Nome da Fila *
              </label>
              <input
                id="fila-nome"
                name="nome"
                type="text"
                required
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                placeholder="Ex.: Fila Balcão — Pedidos e Cotações"
                className={classeInput}
              />
            </div>

            <div>
              <label
                htmlFor="fila-desc"
                className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                Descrição curta
              </label>
              <input
                id="fila-desc"
                name="descricao"
                type="text"
                value={descricao}
                onChange={(e) => setDescricao(e.target.value)}
                placeholder="Ex.: Recebe pedidos urgentes de oficinas no WhatsApp"
                className={classeInput}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="fila-linha"
                  className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
                >
                  Linha WhatsApp da Fila
                </label>
                <select
                  id="fila-linha"
                  name="chaveLinhaWhatsapp"
                  value={chaveLinha}
                  onChange={(e) =>
                    setChaveLinha(e.target.value as ChaveLinhaWhatsapp)
                  }
                  className={classeInput}
                >
                  {opcoesLinhas.map((op) => (
                    <option key={op.chave} value={op.chave}>
                      {op.rotulo}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="fila-cor"
                  className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
                >
                  Cor da Tag
                </label>
                <select
                  id="fila-cor"
                  name="cor"
                  value={cor}
                  onChange={(e) => setCor(e.target.value as CorFilaAtendimento)}
                  className={classeInput}
                >
                  {CORES_FILA_ATENDIMENTO.map((c) => (
                    <option key={c.valor} value={c.valor}>
                      {c.rotulo}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="fila-modo"
                className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                Como notificar os usuários desta fila
              </label>
              <select
                id="fila-modo"
                name="modoDistribuicao"
                value={modoDistribuicao}
                onChange={(e) =>
                  setModoDistribuicao(e.target.value as ModoDistribuicaoFila)
                }
                className={classeInput}
              >
                {MODOS_DISTRIBUICAO_FILA.map((m) => (
                  <option key={m.valor} value={m.valor}>
                    {m.rotulo}
                  </option>
                ))}
              </select>
            </div>

            {/* SELETOR DE MÚLTIPLOS USUÁRIOS NA FILA */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-[#243955] dark:bg-[#0b1626]/70">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0f294a] dark:text-white">
                  <Users className="h-4 w-4 text-[#c2410c] dark:text-[#f97316]" />
                  Usuários nesta Fila ({membrosSelecionados.length}) *
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setMembrosSelecionados(usuariosEquipe.map((u) => u.userId))
                  }
                  className="text-[11px] font-bold text-[#0f294a] underline dark:text-blue-300"
                >
                  Marcar todos
                </button>
              </div>

              <div className="max-h-52 space-y-1.5 overflow-y-auto pr-1">
                {usuariosEquipe.map((u) => {
                  const marcado = membrosSelecionados.includes(u.userId);
                  return (
                    <label
                      key={u.userId}
                      className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs transition ${
                        marcado
                          ? "border-orange-300 bg-orange-50/80 dark:border-orange-500/40 dark:bg-orange-500/15"
                          : "border-slate-200 bg-white hover:bg-slate-50 dark:border-[#243955] dark:bg-[#122238]"
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <input
                          type="checkbox"
                          name="membrosIds"
                          value={u.userId}
                          checked={marcado}
                          onChange={() => alternarMembro(u.userId)}
                          className="h-4 w-4 accent-orange-600"
                        />
                        <span className="min-w-0">
                          <span className="block truncate font-bold text-[#0f294a] dark:text-white">
                            {u.nome}{" "}
                            {u.ehUsuarioLogado && (
                              <span className="ml-1 rounded bg-green-100 px-1.5 py-0.5 text-[10px] font-extrabold text-green-800 dark:bg-green-500/20 dark:text-green-300">
                                Você (logado)
                              </span>
                            )}
                          </span>
                          <span className="block truncate text-[11px] text-slate-500 dark:text-slate-400">
                            {u.email} • {u.perfil}
                          </span>
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>

              <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                Precisa colocar mais atendentes?{" "}
                <Link
                  href="/admin/usuarios"
                  className="font-bold text-[#c2410c] underline dark:text-[#f97316]"
                >
                  Cadastre novos usuários em Equipe e Usuários
                </Link>{" "}
                e eles aparecem automaticamente aqui.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs font-bold text-slate-700 dark:text-slate-200">
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  name="padrao"
                  checked={padrao}
                  onChange={(e) => setPadrao(e.target.checked)}
                  className="accent-orange-600"
                />
                Fila Padrão
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  name="ativa"
                  checked={ativa}
                  onChange={(e) => setAtiva(e.target.checked)}
                  className="accent-orange-600"
                />
                Fila Ativa
              </label>
            </div>

            <button
              type="submit"
              disabled={salvando || migracao0012Pendente}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#c2410c] px-4 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#9a3412] disabled:opacity-50 dark:bg-[#f97316] dark:text-[#0b1626] dark:hover:bg-[#fb923c]"
            >
              <Inbox className="h-4 w-4" />
              {salvando
                ? "Salvando Fila..."
                : filaEditando
                  ? "Salvar Alterações da Fila"
                  : "Criar Fila e Vincular Usuários"}
            </button>
          </form>
        </section>

        {/* CARDS DAS FILAS CADASTRADAS */}
        <section className="space-y-4 xl:col-span-7">
          <h2 className="text-sm font-extrabold uppercase tracking-wide text-slate-600 dark:text-slate-300">
            Filas Cadastradas ({filas.length})
          </h2>

          {filas.length === 0 ? (
            <div className="superficie-card rounded-2xl border-dashed p-8 text-center text-xs text-slate-500 dark:text-slate-400">
              Nenhuma fila encontrada ainda. Rode a migração{" "}
              <code>0012</code> ou crie sua primeira fila ao lado.
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {filas.map((fila) => {
                const metaCor =
                  CORES_FILA_ATENDIMENTO.find((c) => c.valor === fila.cor) ??
                  CORES_FILA_ATENDIMENTO[0];
                const usuarioEstaNaFila = fila.membros.some(
                  (m) => m.adminUserId === usuarioLogadoId
                );
                const rotuloLinha =
                  opcoesLinhas.find((l) => l.chave === fila.chaveLinhaWhatsapp)
                    ?.rotulo ?? fila.chaveLinhaWhatsapp;

                return (
                  <article
                    key={fila.id}
                    className="superficie-card flex flex-col justify-between rounded-2xl p-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${metaCor.badge}`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${metaCor.ponto}`}
                              />
                              {fila.ativa ? "Ativa" : "Pausada"}
                            </span>
                            {fila.padrao && (
                              <span className="rounded-full bg-[#0f294a] px-2 py-0.5 text-[10px] font-extrabold text-white dark:bg-blue-500/30 dark:text-blue-200">
                                Padrão
                              </span>
                            )}
                            {usuarioEstaNaFila && (
                              <span className="rounded-full border border-green-200 bg-green-50 px-2 py-0.5 text-[10px] font-extrabold text-green-800 dark:border-green-500/35 dark:bg-green-500/15 dark:text-green-300">
                                ✓ Você notificado
                              </span>
                            )}
                          </div>
                          <h3 className="mt-2 text-sm font-extrabold text-[#0f294a] dark:text-white">
                            {fila.nome}
                          </h3>
                          {fila.descricao && (
                            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                              {fila.descricao}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                        <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 font-semibold dark:border-[#243955] dark:bg-[#0e1b2d]">
                          <Smartphone className="h-3 w-3 text-[#c2410c] dark:text-[#f97316]" />
                          {rotuloLinha}
                        </span>
                        <span className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 font-semibold dark:border-[#243955] dark:bg-[#0e1b2d]">
                          {fila.modoDistribuicao === "RODIZIO"
                            ? "Rodízio"
                            : "Notifica todos"}
                        </span>
                        <span className="numero-tabular font-bold text-[#0f294a] dark:text-blue-300">
                          {fila.conversasNaFila} conversa(s)
                        </span>
                      </div>

                      {/* Lista de Usuários na Fila */}
                      <div>
                        <p className="mb-1.5 text-[10px] font-extrabold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                          Usuários nesta fila ({fila.membros.length})
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {fila.membros.map((m) => (
                            <span
                              key={m.adminUserId}
                              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold ${
                                m.adminUserId === usuarioLogadoId
                                  ? "border-orange-300 bg-orange-50 text-orange-900 dark:border-orange-500/40 dark:bg-orange-500/15 dark:text-orange-200"
                                  : "border-slate-200 bg-white text-slate-700 dark:border-[#243955] dark:bg-[#0b1626] dark:text-slate-200"
                              }`}
                            >
                              {m.nome}
                              {m.adminUserId === usuarioLogadoId && " (Você)"}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Ações da Fila */}
                    <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3 dark:border-[#243955]">
                      <form action={acaoTestarNotif} className="flex-1">
                        <input type="hidden" name="filaId" value={fila.id} />
                        <button
                          type="submit"
                          disabled={testandoNotif}
                          className="inline-flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-xl bg-orange-600 px-3 text-xs font-extrabold text-white transition hover:bg-orange-700 disabled:opacity-50"
                        >
                          <BellRing className="h-3.5 w-3.5" />
                          Testar Notificação
                        </button>
                      </form>

                      <button
                        type="button"
                        onClick={() => carregarFilaParaEdicao(fila)}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-[#243955] dark:bg-[#0e1b2d] dark:text-slate-200"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Editar
                      </button>

                      {confirmandoExclusaoId === fila.id ? (
                        <form
                          action={excluirFilaAtendimentoAdmin}
                          className="inline-flex items-center gap-1"
                        >
                          <input type="hidden" name="filaId" value={fila.id} />
                          <button
                            type="submit"
                            className="h-9 rounded-xl bg-red-600 px-2.5 text-[11px] font-bold text-white"
                          >
                            Confirmar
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
                          onClick={() => setConfirmandoExclusaoId(fila.id)}
                          aria-label={`Excluir fila ${fila.nome}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Conversas Recentes Enfileiradas */}
          {conversasRecentes.length > 0 && (
            <div className="superficie-card rounded-2xl p-4">
              <h3 className="mb-3 text-xs font-extrabold uppercase tracking-wide text-[#0f294a] dark:text-blue-300">
                Últimos Pedidos / Conversas nas Filas
              </h3>
              <div className="divide-y divide-slate-100 dark:divide-[#243955]/70">
                {conversasRecentes.map((conv) => (
                  <div
                    key={conv.telefone}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-extrabold text-[#0f294a] dark:text-white">
                          {conv.nomeCliente}
                        </span>
                        {conv.nomeFila && (
                          <span className="rounded bg-orange-50 px-1.5 py-0.5 text-[10px] font-bold text-orange-800 dark:bg-orange-500/15 dark:text-orange-200">
                            {conv.nomeFila}
                          </span>
                        )}
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-[#0e1b2d] dark:text-slate-300">
                          {conv.botPausado ? "Humano" : conv.etapaAtual}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {conv.preview}
                      </p>
                    </div>
                    <Link
                      href={`/admin?conversa=${encodeURIComponent(conv.telefone)}`}
                      className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-xl border border-green-200 bg-green-50 px-3 text-[11px] font-bold text-green-800 hover:bg-green-100 dark:border-green-500/35 dark:bg-green-500/15 dark:text-green-200"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      Atender
                    </Link>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
