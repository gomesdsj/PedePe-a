"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Building2,
  CheckCircle2,
  MapPin,
  MessageCircle,
  PauseCircle,
  Pencil,
  PlayCircle,
  Plus,
  Search,
  Trash2,
  Wrench,
  X,
} from "lucide-react";
import {
  alternarStatusOficinaAdmin,
  excluirOficinaAdmin,
  salvarOficinaAdmin,
} from "@/lib/oficinas/acoesOficinas";
import {
  CIDADES_SUGERIDAS_OFICINAS,
  calcularResumoOficinas,
  type OficinaCadastradaItem,
} from "@/lib/oficinas/regrasOficinas";
import { formatarCentavosParaReal } from "@/lib/utilitarios/moeda";

interface PropriedadesPainelOficinas {
  oficinasIniciais: OficinaCadastradaItem[];
  podeAbrirWhatsapp: boolean;
}

export function PainelOficinas({
  oficinasIniciais,
  podeAbrirWhatsapp,
}: PropriedadesPainelOficinas) {
  const router = useRouter();
  const [pendente, iniciarTransicao] = useTransition();

  const [busca, setBusca] = useState("");
  const [filtroCidade, setFiltroCidade] = useState("TODAS");
  const [filtroStatus, setFiltroStatus] = useState<"TODAS" | "ATIVAS" | "PAUSADAS">(
    "TODAS"
  );

  const [formularioAberto, setFormularioAberto] = useState(
    oficinasIniciais.length === 0
  );
  const [idEdicao, setIdEdicao] = useState<string | null>(null);
  const [nome, setNome] = useState("");
  const [telefone, setTelefone] = useState("");
  const [cidade, setCidade] = useState("Criciúma");
  const [regiao, setRegiao] = useState("");
  const [endereco, setEndereco] = useState("");

  const [feedback, setFeedback] = useState<{
    tipo: "sucesso" | "erro";
    texto: string;
  } | null>(null);

  const resumo = useMemo(
    () => calcularResumoOficinas(oficinasIniciais),
    [oficinasIniciais]
  );

  const cidadesDisponiveis = useMemo(() => {
    const conjunto = new Set<string>();
    for (const o of oficinasIniciais) {
      if (o.cidade.trim()) conjunto.add(o.cidade.trim());
    }
    return Array.from(conjunto).sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [oficinasIniciais]);

  const oficinasFiltradas = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return oficinasIniciais.filter((o) => {
      if (filtroStatus === "ATIVAS" && !o.ativo) return false;
      if (filtroStatus === "PAUSADAS" && o.ativo) return false;
      if (filtroCidade !== "TODAS" && o.cidade !== filtroCidade) return false;
      if (!termo) return true;
      return (
        o.nome.toLowerCase().includes(termo) ||
        o.telefone.includes(termo.replace(/\D/g, "")) ||
        o.cidade.toLowerCase().includes(termo) ||
        (o.endereco ?? "").toLowerCase().includes(termo)
      );
    });
  }, [oficinasIniciais, busca, filtroCidade, filtroStatus]);

  function abrirNovoCadastro() {
    setIdEdicao(null);
    setNome("");
    setTelefone("");
    setCidade("Criciúma");
    setRegiao("");
    setEndereco("");
    setFeedback(null);
    setFormularioAberto(true);
  }

  function abrirEdicao(oficina: OficinaCadastradaItem) {
    setIdEdicao(oficina.id);
    setNome(oficina.nome);
    setTelefone(oficina.telefone);
    setCidade(oficina.cidade);
    setRegiao(oficina.regiao ?? "");
    setEndereco(oficina.endereco ?? "");
    setFeedback(null);
    setFormularioAberto(true);
  }

  function enviarFormulario(evento: React.FormEvent) {
    evento.preventDefault();
    setFeedback(null);

    iniciarTransicao(async () => {
      const resultado = await salvarOficinaAdmin({
        id: idEdicao ?? undefined,
        nome,
        telefone,
        cidade,
        regiao,
        endereco,
      });

      if (resultado.sucesso) {
        setFeedback({ tipo: "sucesso", texto: resultado.mensagem });
        setIdEdicao(null);
        setNome("");
        setTelefone("");
        setRegiao("");
        setEndereco("");
        setFormularioAberto(false);
        router.refresh();
      } else {
        setFeedback({ tipo: "erro", texto: resultado.mensagem });
      }
    });
  }

  function handleAlternarStatus(oficina: OficinaCadastradaItem) {
    setFeedback(null);
    iniciarTransicao(async () => {
      const resultado = await alternarStatusOficinaAdmin({
        oficinaId: oficina.id,
        ativo: !oficina.ativo,
      });
      setFeedback({
        tipo: resultado.sucesso ? "sucesso" : "erro",
        texto: resultado.mensagem,
      });
      if (resultado.sucesso) router.refresh();
    });
  }

  function handleExcluir(oficina: OficinaCadastradaItem) {
    const confirmou = window.confirm(
      `Excluir definitivamente o cadastro de "${oficina.nome}"?`
    );
    if (!confirmou) return;

    setFeedback(null);
    iniciarTransicao(async () => {
      const resultado = await excluirOficinaAdmin(oficina.id);
      setFeedback({
        tipo: resultado.sucesso ? "sucesso" : "erro",
        texto: resultado.mensagem,
      });
      if (resultado.sucesso) router.refresh();
    });
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300">
            <Wrench className="h-3.5 w-3.5" />
            Carteira B2B de Compradores
          </span>
          <h1 className="mt-1.5 text-xl font-extrabold tracking-tight text-[#0f294a] dark:text-white sm:text-2xl">
            Oficinas Mecânicas e Funilarias
          </h1>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 sm:text-sm">
            Cadastre oficinas compradoras, endereços de entrega por motoboy e inicie
            cotações ou conversas no WhatsApp em 1 clique.
          </p>
        </div>

        <button
          type="button"
          onClick={() => (formularioAberto ? setFormularioAberto(false) : abrirNovoCadastro())}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-orange-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-orange-700"
        >
          {formularioAberto ? (
            <>
              <X className="h-4 w-4" />
              Fechar formulário
            </>
          ) : (
            <>
              <Plus className="h-4 w-4" />
              Cadastrar Oficina
            </>
          )}
        </button>
      </div>

      {/* KPIs */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="superficie-card rounded-2xl p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Oficinas Cadastradas
          </p>
          <p className="numero-tabular mt-1.5 text-2xl font-black text-[#0f294a] dark:text-white">
            {resumo.totalOficinas}
          </p>
          <p className="mt-0.5 text-[11px] text-emerald-700 dark:text-emerald-400">
            {resumo.ativas} ativa(s) • {resumo.inativas} pausada(s)
          </p>
        </div>

        <div className="superficie-card rounded-2xl p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Cidades Atendidas
          </p>
          <p className="numero-tabular mt-1.5 text-2xl font-black text-[#0f294a] dark:text-white">
            {resumo.totalCidades}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            Cobertura regional ativa
          </p>
        </div>

        <div className="superficie-card rounded-2xl p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Oficinas c/ Pedidos
          </p>
          <p className="numero-tabular mt-1.5 text-2xl font-black text-orange-600 dark:text-orange-400">
            {resumo.comPedidos}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            Compradores recorrentes
          </p>
        </div>

        <div className="superficie-card rounded-2xl p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Volume Comprado
          </p>
          <p className="numero-tabular mt-1.5 text-2xl font-black text-green-700 dark:text-green-400">
            {formatarCentavosParaReal(resumo.volumeTotalPedidosCentavos)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            Soma de pedidos confirmados
          </p>
        </div>
      </section>

      {/* Feedback */}
      {feedback && (
        <div
          role="status"
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-semibold ${
            feedback.tipo === "sucesso"
              ? "border-green-200 bg-green-50 text-green-900 dark:border-green-500/35 dark:bg-green-500/15 dark:text-green-200"
              : "border-red-200 bg-red-50 text-red-900 dark:border-red-500/35 dark:bg-red-500/15 dark:text-red-200"
          }`}
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {feedback.texto}
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Fechar aviso"
            className="rounded-lg p-1 opacity-75 hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Formulário de Cadastro / Edição */}
      {formularioAberto && (
        <section className="superficie-card rounded-2xl border-orange-200/80 p-5 dark:border-orange-500/30 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold text-[#0f294a] dark:text-white">
                {idEdicao ? "Editar Oficina / Funilaria" : "Cadastrar Nova Oficina / Funilaria"}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                O endereço completo só é enviado à loja escolhida após a confirmação do
                pedido (LGPD).
              </p>
            </div>
            {idEdicao && (
              <button
                type="button"
                onClick={abrirNovoCadastro}
                className="text-xs font-bold text-orange-600 hover:underline dark:text-orange-400"
              >
                Limpar edição
              </button>
            )}
          </div>

          <form onSubmit={enviarFormulario} className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="oficina-nome"
                className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                Nome da Oficina / Funilaria *
              </label>
              <input
                id="oficina-nome"
                type="text"
                required
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                placeholder="Ex.: Auto Mecânica Silva"
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="oficina-telefone"
                className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                WhatsApp com DDD *
              </label>
              <input
                id="oficina-telefone"
                type="tel"
                required
                value={telefone}
                onChange={(e) => setTelefone(e.target.value)}
                placeholder="Ex.: 48 99911-2233 ou 51 99266-5199"
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="oficina-cidade"
                className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                Cidade *
              </label>
              <input
                id="oficina-cidade"
                type="text"
                list="lista-cidades-oficinas"
                required
                value={cidade}
                onChange={(e) => setCidade(e.target.value)}
                placeholder="Ex.: Criciúma"
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
              />
              <datalist id="lista-cidades-oficinas">
                {CIDADES_SUGERIDAS_OFICINAS.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>

            <div>
              <label
                htmlFor="oficina-regiao"
                className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                Região (opcional — auto preenchida nas cidades-piloto)
              </label>
              <input
                id="oficina-regiao"
                type="text"
                value={regiao}
                onChange={(e) => setRegiao(e.target.value)}
                placeholder="Ex.: Sul Catarinense ou Vale dos Sinos"
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="oficina-endereco"
                className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                Endereço Completo para Entrega Motoboy
              </label>
              <input
                id="oficina-endereco"
                type="text"
                value={endereco}
                onChange={(e) => setEndereco(e.target.value)}
                placeholder="Rua, número, bairro e ponto de referência (ex.: Av. Centenário, 1450 — Centro)"
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
              />
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 sm:col-span-2">
              <button
                type="button"
                onClick={() => setFormularioAberto(false)}
                className="min-h-[44px] rounded-xl border border-slate-300 px-4 text-xs font-bold text-slate-700 transition hover:bg-slate-100 dark:border-[#2a4365] dark:text-slate-200 dark:hover:bg-white/5"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={pendente}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#0f294a] px-5 text-xs font-extrabold text-white transition hover:bg-[#173a66] disabled:opacity-50 dark:bg-orange-600 dark:hover:bg-orange-500"
              >
                {pendente
                  ? "Salvando..."
                  : idEdicao
                    ? "Salvar Alterações"
                    : "Cadastrar Oficina"}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Filtros */}
      <section className="superficie-card flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por nome, WhatsApp, cidade ou endereço..."
            aria-label="Buscar oficina"
            className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 text-base text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Filtrar por cidade"
            value={filtroCidade}
            onChange={(e) => setFiltroCidade(e.target.value)}
            className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-slate-100"
          >
            <option value="TODAS">Todas as cidades</option>
            {cidadesDisponiveis.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Filtrar por status"
            value={filtroStatus}
            onChange={(e) =>
              setFiltroStatus(e.target.value as "TODAS" | "ATIVAS" | "PAUSADAS")
            }
            className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-slate-100"
          >
            <option value="TODAS">Todos os status</option>
            <option value="ATIVAS">Somente ativas</option>
            <option value="PAUSADAS">Somente pausadas</option>
          </select>
        </div>
      </section>

      {/* Lista de Oficinas */}
      {oficinasFiltradas.length === 0 ? (
        <div className="superficie-card rounded-2xl border-dashed p-10 text-center">
          <Building2 className="mx-auto h-9 w-9 text-slate-400" />
          <p className="mt-3 text-sm font-extrabold text-[#0f294a] dark:text-white">
            {oficinasIniciais.length === 0
              ? "Nenhuma oficina cadastrada ainda"
              : "Nenhuma oficina encontrada com os filtros atuais"}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Cadastre sua primeira oficina parceira para abrir cotações manuais ou vincular
            conversas do WhatsApp.
          </p>
        </div>
      ) : (
        <>
          {/* Cards Mobile */}
          <div className="grid gap-3 md:hidden">
            {oficinasFiltradas.map((oficina) => (
              <article
                key={oficina.id}
                className="superficie-card space-y-3 rounded-2xl p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-extrabold text-[#0f294a] dark:text-white">
                      {oficina.nome}
                    </h3>
                    <p className="font-mono text-xs text-slate-600 dark:text-slate-300">
                      {oficina.telefoneExibicao}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      oficina.ativo
                        ? "bg-green-100 text-green-800 dark:bg-green-500/20 dark:text-green-300"
                        : "bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300"
                    }`}
                  >
                    {oficina.ativo ? "Ativa" : "Pausada"}
                  </span>
                </div>

                <div className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                  <p className="flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-orange-500" />
                    {oficina.cidade}
                    {oficina.regiao ? ` • ${oficina.regiao}` : ""}
                  </p>
                  {oficina.endereco && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {oficina.endereco}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-[11px] dark:bg-[#0e1b2d]">
                  <span>
                    <strong className="numero-tabular text-[#0f294a] dark:text-white">
                      {oficina.totalCotacoes}
                    </strong>{" "}
                    cotações •{" "}
                    <strong className="numero-tabular text-[#0f294a] dark:text-white">
                      {oficina.totalPedidos}
                    </strong>{" "}
                    pedidos
                  </span>
                  <span className="numero-tabular font-extrabold text-green-700 dark:text-green-400">
                    {formatarCentavosParaReal(oficina.valorTotalPedidosCentavos)}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  {podeAbrirWhatsapp && (
                    <Link
                      href={`/admin?conversa=${oficina.telefone}`}
                      className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#16a34a] px-3 text-xs font-extrabold text-white"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      WhatsApp
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => abrirEdicao(oficina)}
                    className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-xl border border-slate-300 px-3 text-xs font-bold text-slate-700 dark:border-[#2a4365] dark:text-slate-200"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Editar
                  </button>
                  <button
                    type="button"
                    disabled={pendente}
                    onClick={() => handleAlternarStatus(oficina)}
                    className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-xl border border-slate-300 px-3 text-xs font-bold text-slate-700 dark:border-[#2a4365] dark:text-slate-200"
                  >
                    {oficina.ativo ? "Pausar" : "Ativar"}
                  </button>
                </div>
              </article>
            ))}
          </div>

          {/* Tabela Desktop */}
          <div className="superficie-card hidden overflow-x-auto rounded-2xl md:block">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-600 dark:border-[#243955] dark:bg-[#0e1b2d] dark:text-slate-300">
                <tr>
                  <th className="px-4 py-3 font-bold">Oficina / Funilaria</th>
                  <th className="px-4 py-3 font-bold">WhatsApp</th>
                  <th className="px-4 py-3 font-bold">Cidade / Endereço</th>
                  <th className="px-4 py-3 font-bold">Histórico</th>
                  <th className="px-4 py-3 font-bold">Status</th>
                  <th className="px-4 py-3 text-right font-bold">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700 dark:divide-[#243955]/70 dark:text-slate-200">
                {oficinasFiltradas.map((oficina) => (
                  <tr
                    key={oficina.id}
                    className="transition hover:bg-slate-50 dark:hover:bg-white/[0.03]"
                  >
                    <td className="px-4 py-3.5">
                      <p className="font-extrabold text-[#0f294a] dark:text-white">
                        {oficina.nome}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {oficina.regiao ?? "Região livre"}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-[11px] font-semibold">
                      {oficina.telefoneExibicao}
                    </td>
                    <td className="max-w-xs px-4 py-3.5">
                      <p className="font-bold text-slate-800 dark:text-slate-100">
                        {oficina.cidade}
                      </p>
                      <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {oficina.endereco ?? "Endereço ainda não informado"}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="numero-tabular font-extrabold text-green-700 dark:text-green-400">
                        {formatarCentavosParaReal(oficina.valorTotalPedidosCentavos)}
                      </p>
                      <p className="numero-tabular text-[11px] text-slate-500 dark:text-slate-400">
                        {oficina.totalCotacoes} cotação(ões) • {oficina.totalPedidos}{" "}
                        pedido(s)
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          oficina.ativo
                            ? "bg-green-100 text-green-800 dark:bg-green-500/20 dark:text-green-300"
                            : "bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300"
                        }`}
                      >
                        {oficina.ativo ? "Ativa" : "Pausada"}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        {podeAbrirWhatsapp && (
                          <Link
                            href={`/admin?conversa=${oficina.telefone}`}
                            title="Abrir conversa na Central WhatsApp"
                            className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#16a34a] px-2.5 text-[11px] font-bold text-white transition hover:bg-[#15803d]"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                            Chat
                          </Link>
                        )}
                        <button
                          type="button"
                          onClick={() => abrirEdicao(oficina)}
                          title="Editar oficina"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-100 dark:border-[#2a4365] dark:text-slate-300 dark:hover:bg-white/10"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={pendente}
                          onClick={() => handleAlternarStatus(oficina)}
                          title={oficina.ativo ? "Pausar oficina" : "Reativar oficina"}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-100 dark:border-[#2a4365] dark:text-slate-300 dark:hover:bg-white/10"
                        >
                          {oficina.ativo ? (
                            <PauseCircle className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                          ) : (
                            <PlayCircle className="h-3.5 w-3.5 text-green-600 dark:text-green-400" />
                          )}
                        </button>
                        {oficina.totalCotacoes === 0 && oficina.totalPedidos === 0 && (
                          <button
                            type="button"
                            disabled={pendente}
                            onClick={() => handleExcluir(oficina)}
                            title="Excluir cadastro sem histórico"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 text-red-600 transition hover:bg-red-50 dark:border-red-500/30 dark:text-red-400 dark:hover:bg-red-500/15"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
