"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Award,
  CheckCircle2,
  ClipboardList,
  Clock,
  MessageCircle,
  PackageCheck,
  Plus,
  Search,
  Sparkles,
  Store,
  X,
} from "lucide-react";
import {
  atualizarStatusCotacaoAdmin,
  atualizarStatusPedidoRapidoAdmin,
  criarCotacaoAdmin,
  fecharPedidoDeOfertaAdmin,
  registrarOfertaCotacaoAdmin,
} from "@/lib/pedidos/acoesPedidosCotacoes";
import {
  calcularResumoPedidosECotacoes,
  ROTULO_CONDICAO_DESEJADA,
  ROTULO_CONDICAO_PECA,
  ROTULO_PAGAMENTO_PEDIDO,
  ROTULO_STATUS_COTACAO,
  ROTULO_STATUS_PEDIDO,
  type CotacaoDetalhadaAdmin,
  type OfertaCotacaoAdminItem,
  type OpcaoAfiliadoSelect,
  type OpcaoOficinaSelect,
  type OpcaoPecaErpSelect,
  type PedidoDetalhadoAdmin,
} from "@/lib/pedidos/regrasPedidosCotacoes";
import {
  formatarCentavosParaReal,
  formatarPrazoEntrega,
} from "@/lib/utilitarios/moeda";
import type {
  CondicaoDesejada,
  CondicaoPeca,
  FormaPagamento,
  StatusCotacao,
  StatusPedido,
} from "@/types/dominio";

interface PropriedadesPainelPedidosCotacoes {
  cotacoesIniciais: CotacaoDetalhadaAdmin[];
  pedidosIniciais: PedidoDetalhadoAdmin[];
  oficinas: OpcaoOficinaSelect[];
  afiliados: OpcaoAfiliadoSelect[];
  pecasErp: OpcaoPecaErpSelect[];
  podeAbrirWhatsapp: boolean;
  podeBaixarEstoqueErp: boolean;
}

function formatarDataHoraBr(dataIso: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Sao_Paulo",
  }).format(new Date(dataIso));
}

function corBadgeStatusPedido(status: StatusPedido): string {
  switch (status) {
    case "DELIVERED":
      return "border-green-200 bg-green-50 text-green-900 dark:border-green-500/35 dark:bg-green-500/15 dark:text-green-200";
    case "DISPATCHED":
      return "border-sky-200 bg-sky-50 text-sky-900 dark:border-sky-500/35 dark:bg-sky-500/15 dark:text-sky-200";
    case "CANCELED":
      return "border-red-200 bg-red-50 text-red-900 dark:border-red-500/35 dark:bg-red-500/15 dark:text-red-200";
    default:
      return "border-orange-200 bg-orange-50 text-orange-900 dark:border-orange-500/35 dark:bg-orange-500/15 dark:text-orange-200";
  }
}

function corBadgeStatusCotacao(status: StatusCotacao): string {
  switch (status) {
    case "SENT_TOP3":
      return "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-200";
    case "CLOSED":
      return "border-blue-200 bg-blue-50 text-blue-900 dark:border-blue-500/35 dark:bg-blue-500/15 dark:text-blue-200";
    case "EXPIRED":
    case "CANCELED":
      return "border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300";
    default:
      return "border-amber-200 bg-amber-50 text-amber-950 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-200";
  }
}

export function PainelPedidosCotacoes({
  cotacoesIniciais,
  pedidosIniciais,
  oficinas,
  afiliados,
  pecasErp,
  podeAbrirWhatsapp,
  podeBaixarEstoqueErp,
}: PropriedadesPainelPedidosCotacoes) {
  const router = useRouter();
  const [pendente, iniciarTransicao] = useTransition();

  const [abaAtiva, setAbaAtiva] = useState<"COTACOES" | "PEDIDOS">("COTACOES");
  const [busca, setBusca] = useState("");
  const [filtroStatusPedido, setFiltroStatusPedido] = useState<string>("TODOS");
  const [filtroStatusCotacao, setFiltroStatusCotacao] = useState<string>("TODAS");

  // Formulário Nova Cotação
  const [modalNovaCotacaoAberto, setModalNovaCotacaoAberto] = useState(false);
  const [oficinaId, setOficinaId] = useState(oficinas[0]?.id ?? "");
  const [descricaoPeca, setDescricaoPeca] = useState("");
  const [marcaVeiculo, setMarcaVeiculo] = useState("");
  const [condicaoDesejada, setCondicaoDesejada] =
    useState<CondicaoDesejada>("QUALQUER");
  const [prazoExpiracaoMinutos, setPrazoExpiracaoMinutos] = useState("60");

  // Formulário Registrar Oferta (por cotação aberta)
  const [cotacaoOfertaAbertaId, setCotacaoOfertaAbertaId] = useState<string | null>(
    null
  );
  const [ofertaAfiliadoId, setOfertaAfiliadoId] = useState(afiliados[0]?.id ?? "");
  const [ofertaCondicao, setOfertaCondicao] = useState<CondicaoPeca>("PARALELA");
  const [ofertaPrecoTexto, setOfertaPrecoTexto] = useState("");
  const [ofertaPrazoMinutos, setOfertaPrazoMinutos] = useState("45");
  const [ofertaObservacoes, setOfertaObservacoes] = useState("");

  // Modal / Box Fechar Pedido de uma Oferta
  const [fechamentoAlvo, setFechamentoAlvo] = useState<{
    cotacao: CotacaoDetalhadaAdmin;
    oferta: OfertaCotacaoAdminItem;
  } | null>(null);
  const [metodoPagamentoFechamento, setMetodoPagamentoFechamento] =
    useState<FormaPagamento>("PIX_LOJA");
  const [pecaErpBaixaId, setPecaErpBaixaId] = useState("");

  const [feedback, setFeedback] = useState<{
    tipo: "sucesso" | "erro";
    texto: string;
  } | null>(null);

  const resumo = useMemo(
    () =>
      calcularResumoPedidosECotacoes({
        cotacoes: cotacoesIniciais,
        pedidos: pedidosIniciais,
      }),
    [cotacoesIniciais, pedidosIniciais]
  );

  const cotacoesFiltradas = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return cotacoesIniciais.filter((c) => {
      if (filtroStatusCotacao !== "TODAS" && c.status !== filtroStatusCotacao) {
        return false;
      }
      if (!termo) return true;
      return (
        c.descricaoPeca.toLowerCase().includes(termo) ||
        c.nomeOficina.toLowerCase().includes(termo) ||
        c.cidadeOficina.toLowerCase().includes(termo) ||
        (c.marcaVeiculo ?? "").toLowerCase().includes(termo)
      );
    });
  }, [cotacoesIniciais, busca, filtroStatusCotacao]);

  const pedidosFiltrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return pedidosIniciais.filter((p) => {
      if (filtroStatusPedido !== "TODOS" && p.status !== filtroStatusPedido) {
        return false;
      }
      if (!termo) return true;
      return (
        String(p.id).includes(termo) ||
        p.descricaoPeca.toLowerCase().includes(termo) ||
        p.nomeOficina.toLowerCase().includes(termo) ||
        p.nomeLoja.toLowerCase().includes(termo)
      );
    });
  }, [pedidosIniciais, busca, filtroStatusPedido]);

  function preencherOfertaPorPecaErp(pecaId: string) {
    const peca = pecasErp.find((p) => p.id === pecaId);
    if (!peca) return;
    setOfertaAfiliadoId(peca.afiliadoId);
    setOfertaCondicao(peca.condicao);
    setOfertaPrecoTexto((peca.precoCentavos / 100).toFixed(2).replace(".", ","));
    setOfertaPrazoMinutos(String(peca.prazoEntregaMinutos));
    setOfertaObservacoes(
      `Peça do estoque ERP: ${peca.nome} (${peca.saldoDisponivel} disponível)`
    );
  }

  function handleCriarCotacao(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    iniciarTransicao(async () => {
      const res = await criarCotacaoAdmin({
        oficinaId,
        descricaoPeca,
        marcaVeiculo,
        condicaoDesejada,
        prazoExpiracaoMinutos: Number(prazoExpiracaoMinutos) || 60,
      });
      setFeedback({ tipo: res.sucesso ? "sucesso" : "erro", texto: res.mensagem });
      if (res.sucesso) {
        setDescricaoPeca("");
        setMarcaVeiculo("");
        setModalNovaCotacaoAberto(false);
        setAbaAtiva("COTACOES");
        router.refresh();
      }
    });
  }

  function handleRegistrarOferta(e: React.FormEvent, cotacaoId: string) {
    e.preventDefault();
    setFeedback(null);
    iniciarTransicao(async () => {
      const res = await registrarOfertaCotacaoAdmin({
        cotacaoId,
        afiliadoId: ofertaAfiliadoId,
        condicao: ofertaCondicao,
        precoTexto: ofertaPrecoTexto,
        prazoEntregaMinutos: Number(ofertaPrazoMinutos) || 0,
        observacoes: ofertaObservacoes,
      });
      setFeedback({ tipo: res.sucesso ? "sucesso" : "erro", texto: res.mensagem });
      if (res.sucesso) {
        setOfertaPrecoTexto("");
        setOfertaObservacoes("");
        setCotacaoOfertaAbertaId(null);
        router.refresh();
      }
    });
  }

  function handleConfirmarFechamento(e: React.FormEvent) {
    e.preventDefault();
    if (!fechamentoAlvo) return;
    setFeedback(null);
    iniciarTransicao(async () => {
      const res = await fecharPedidoDeOfertaAdmin({
        cotacaoId: fechamentoAlvo.cotacao.id,
        ofertaId: fechamentoAlvo.oferta.id,
        metodoPagamento: metodoPagamentoFechamento,
        pecaErpId: pecaErpBaixaId || undefined,
      });
      setFeedback({ tipo: res.sucesso ? "sucesso" : "erro", texto: res.mensagem });
      if (res.sucesso) {
        setFechamentoAlvo(null);
        setPecaErpBaixaId("");
        setAbaAtiva("PEDIDOS");
        router.refresh();
      }
    });
  }

  function handleMudarStatusPedido(pedidoId: number, status: StatusPedido) {
    setFeedback(null);
    iniciarTransicao(async () => {
      const res = await atualizarStatusPedidoRapidoAdmin({ pedidoId, status });
      setFeedback({ tipo: res.sucesso ? "sucesso" : "erro", texto: res.mensagem });
      if (res.sucesso) router.refresh();
    });
  }

  function handleMudarStatusCotacao(cotacaoId: string, status: StatusCotacao) {
    setFeedback(null);
    iniciarTransicao(async () => {
      const res = await atualizarStatusCotacaoAdmin({ cotacaoId, status });
      setFeedback({ tipo: res.sucesso ? "sucesso" : "erro", texto: res.mensagem });
      if (res.sucesso) router.refresh();
    });
  }

  const pecasDaLojaFechamento = useMemo(() => {
    if (!fechamentoAlvo) return [];
    return pecasErp.filter(
      (p) =>
        p.afiliadoId === fechamentoAlvo.oferta.afiliadoId && p.saldoDisponivel > 0
    );
  }, [fechamentoAlvo, pecasErp]);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-[11px] font-bold text-sky-800 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300">
            <ClipboardList className="h-3.5 w-3.5" />
            Mesa de Cotações, Ranking Top 3 e Pedidos
          </span>
          <h1 className="mt-1.5 text-xl font-extrabold tracking-tight text-[#0f294a] dark:text-white sm:text-2xl">
            Pedidos e Cotações
          </h1>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 sm:text-sm">
            Abra cotações, compare ofertas ranqueadas automaticamente (60% preço + 40%
            entrega), feche pedidos com baixa opcional no ERP e acompanhe o despacho.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setModalNovaCotacaoAberto((v) => !v)}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-orange-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-orange-700"
        >
          {modalNovaCotacaoAberto ? (
            <>
              <X className="h-4 w-4" />
              Fechar
            </>
          ) : (
            <>
              <Plus className="h-4 w-4" />
              Nova Cotação Manual
            </>
          )}
        </button>
      </div>

      {/* KPIs */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="superficie-card rounded-2xl p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Cotações em Aberto
          </p>
          <p className="numero-tabular mt-1.5 text-2xl font-black text-orange-600 dark:text-orange-400">
            {resumo.cotacoesAbertas}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            de {resumo.totalCotacoes} registrada(s)
          </p>
        </div>

        <div className="superficie-card rounded-2xl p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Pedidos em Andamento
          </p>
          <p className="numero-tabular mt-1.5 text-2xl font-black text-[#0f294a] dark:text-white">
            {resumo.pedidosAtivos}
          </p>
          <p className="mt-0.5 text-[11px] text-emerald-700 dark:text-emerald-400">
            {resumo.pedidosEntregues} entregue(s)
          </p>
        </div>

        <div className="superficie-card rounded-2xl p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Volume Fechado (GMV)
          </p>
          <p className="numero-tabular mt-1.5 text-2xl font-black text-green-700 dark:text-green-400">
            {formatarCentavosParaReal(resumo.gmvConfirmadoCentavos)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            Exclui pedidos cancelados
          </p>
        </div>

        <div className="superficie-card rounded-2xl p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Taxa de Conversão
          </p>
          <p className="numero-tabular mt-1.5 text-2xl font-black text-[#0f294a] dark:text-white">
            {resumo.taxaConversaoPercentual}%
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            {resumo.cotacoesFechadas} cotação(ões) convertida(s)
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

      {/* Formulário Nova Cotação */}
      {modalNovaCotacaoAberto && (
        <section className="superficie-card rounded-2xl border-orange-200/80 p-5 dark:border-orange-500/30 sm:p-6">
          <h2 className="text-base font-extrabold text-[#0f294a] dark:text-white">
            Abrir Nova Cotação de Peça
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Ao salvar, o motor de roteamento pontua automaticamente até 5 lojas locais
            compatíveis na cidade/região da oficina.
          </p>

          {oficinas.length === 0 ? (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-200">
              Você ainda não possui nenhuma oficina cadastrada.{" "}
              <Link href="/admin/oficinas" className="font-extrabold underline">
                Cadastre sua primeira oficina aqui
              </Link>{" "}
              para abrir cotações manuais.
            </div>
          ) : (
            <form
              onSubmit={handleCriarCotacao}
              className="mt-4 grid gap-4 sm:grid-cols-2"
            >
              <div>
                <label
                  htmlFor="cotacao-oficina"
                  className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
                >
                  Oficina Solicitante *
                </label>
                <select
                  id="cotacao-oficina"
                  required
                  value={oficinaId}
                  onChange={(e) => setOficinaId(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
                >
                  {oficinas.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.nome} — {o.cidade}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="cotacao-condicao"
                  className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
                >
                  Condição Desejada *
                </label>
                <select
                  id="cotacao-condicao"
                  value={condicaoDesejada}
                  onChange={(e) =>
                    setCondicaoDesejada(e.target.value as CondicaoDesejada)
                  }
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
                >
                  {Object.entries(ROTULO_CONDICAO_DESEJADA).map(([v, r]) => (
                    <option key={v} value={v}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="cotacao-descricao"
                  className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
                >
                  Descrição da Peça (modelo, ano, lado, código OEM se tiver) *
                </label>
                <input
                  id="cotacao-descricao"
                  type="text"
                  required
                  value={descricaoPeca}
                  onChange={(e) => setDescricaoPeca(e.target.value)}
                  placeholder="Ex.: Farol direito Onix 2021 máscara negra"
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="cotacao-marca"
                  className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
                >
                  Marca do Veículo (opcional)
                </label>
                <input
                  id="cotacao-marca"
                  type="text"
                  value={marcaVeiculo}
                  onChange={(e) => setMarcaVeiculo(e.target.value)}
                  placeholder="Ex.: Chevrolet, VW, Fiat, Hyundai"
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="cotacao-validade"
                  className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
                >
                  Validade da Cotação (minutos)
                </label>
                <input
                  id="cotacao-validade"
                  type="number"
                  min={5}
                  max={1440}
                  value={prazoExpiracaoMinutos}
                  onChange={(e) => setPrazoExpiracaoMinutos(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 sm:col-span-2">
                <button
                  type="button"
                  onClick={() => setModalNovaCotacaoAberto(false)}
                  className="min-h-[44px] rounded-xl border border-slate-300 px-4 text-xs font-bold text-slate-700 dark:border-[#2a4365] dark:text-slate-200"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={pendente}
                  className="min-h-[44px] rounded-xl bg-[#0f294a] px-5 text-xs font-extrabold text-white transition hover:bg-[#173a66] disabled:opacity-50 dark:bg-orange-600 dark:hover:bg-orange-500"
                >
                  {pendente ? "Abrindo..." : "Abrir Cotação e Ranquear Lojas"}
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      {/* Abas + Busca */}
      <div className="superficie-card flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-[#0b1626]">
          <button
            type="button"
            onClick={() => setAbaAtiva("COTACOES")}
            className={`min-h-[40px] flex-1 rounded-lg px-3.5 text-xs font-extrabold transition sm:flex-none ${
              abaAtiva === "COTACOES"
                ? "bg-white text-[#0f294a] shadow-xs dark:bg-[#162840] dark:text-white"
                : "text-slate-600 hover:text-[#0f294a] dark:text-slate-400 dark:hover:text-white"
            }`}
          >
            Cotações e Top 3 ({cotacoesIniciais.length})
          </button>
          <button
            type="button"
            onClick={() => setAbaAtiva("PEDIDOS")}
            className={`min-h-[40px] flex-1 rounded-lg px-3.5 text-xs font-extrabold transition sm:flex-none ${
              abaAtiva === "PEDIDOS"
                ? "bg-white text-[#0f294a] shadow-xs dark:bg-[#162840] dark:text-white"
                : "text-slate-600 hover:text-[#0f294a] dark:text-slate-400 dark:hover:text-white"
            }`}
          >
            Pedidos Confirmados ({pedidosIniciais.length})
          </button>
        </div>

        <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
          <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar peça, oficina, loja ou #ID..."
              aria-label="Buscar cotações ou pedidos"
              className="min-h-[40px] w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 text-base text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
            />
          </div>

          {abaAtiva === "COTACOES" ? (
            <select
              aria-label="Filtrar status de cotação"
              value={filtroStatusCotacao}
              onChange={(e) => setFiltroStatusCotacao(e.target.value)}
              className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-slate-100"
            >
              <option value="TODAS">Todos os status</option>
              {Object.entries(ROTULO_STATUS_COTACAO).map(([v, r]) => (
                <option key={v} value={v}>
                  {r}
                </option>
              ))}
            </select>
          ) : (
            <select
              aria-label="Filtrar status de pedido"
              value={filtroStatusPedido}
              onChange={(e) => setFiltroStatusPedido(e.target.value)}
              className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-slate-100"
            >
              <option value="TODOS">Todos os status</option>
              {Object.entries(ROTULO_STATUS_PEDIDO).map(([v, r]) => (
                <option key={v} value={v}>
                  {r}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* ABA 1: COTAÇÕES E COMPARADOR TOP 3 */}
      {abaAtiva === "COTACOES" && (
        <section className="space-y-4">
          {cotacoesFiltradas.length === 0 ? (
            <div className="superficie-card rounded-2xl border-dashed p-10 text-center">
              <ClipboardList className="mx-auto h-9 w-9 text-slate-400" />
              <p className="mt-3 text-sm font-extrabold text-[#0f294a] dark:text-white">
                Nenhuma cotação encontrada
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Clique em &quot;Nova Cotação Manual&quot; acima ou envie um pedido pelo
                WhatsApp para iniciar o fluxo Top 3.
              </p>
            </div>
          ) : (
            cotacoesFiltradas.map((cotacao) => {
              const abertaParaOferta =
                cotacao.status !== "CLOSED" && cotacao.status !== "CANCELED";
              const formOfertaAberto = cotacaoOfertaAbertaId === cotacao.id;
              const ofertasOrdenadas = [...cotacao.ofertas].sort((a, b) => {
                const posA = a.posicaoRanking ?? 99;
                const posB = b.posicaoRanking ?? 99;
                if (posA !== posB) return posA - posB;
                return a.precoCentavos - b.precoCentavos;
              });

              return (
                <article
                  key={cotacao.id}
                  className="superficie-card space-y-4 rounded-2xl p-4 sm:p-5"
                >
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${corBadgeStatusCotacao(
                            cotacao.status
                          )}`}
                        >
                          {ROTULO_STATUS_COTACAO[cotacao.status]}
                        </span>
                        {cotacao.marcaVeiculo && (
                          <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-bold text-slate-700 dark:border-[#243955] dark:bg-[#0e1b2d] dark:text-slate-200">
                            {cotacao.marcaVeiculo}
                          </span>
                        )}
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          {ROTULO_CONDICAO_DESEJADA[cotacao.condicaoDesejada]}
                        </span>
                      </div>

                      <h3 className="text-base font-extrabold text-[#0f294a] dark:text-white">
                        {cotacao.descricaoPeca}
                      </h3>

                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        Oficina:{" "}
                        <strong className="text-slate-900 dark:text-white">
                          {cotacao.nomeOficina}
                        </strong>{" "}
                        ({cotacao.cidadeOficina}) • Aberta em{" "}
                        {formatarDataHoraBr(cotacao.criadoEm)}
                      </p>

                      {cotacao.disparos.length > 0 && (
                        <p className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          <Sparkles className="h-3.5 w-3.5 text-orange-500" />
                          <span>Lojas acionadas pelo roteamento:</span>
                          {cotacao.disparos.map((d) => (
                            <span
                              key={d.id}
                              className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700 dark:border-[#243955] dark:bg-[#0e1b2d] dark:text-slate-300"
                            >
                              {d.nomeLoja} ({d.pontuacaoAfinidade} pts)
                            </span>
                          ))}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {podeAbrirWhatsapp && cotacao.telefoneOficina && (
                        <Link
                          href={`/admin?conversa=${cotacao.telefoneOficina}`}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#16a34a] px-3 text-xs font-bold text-white transition hover:bg-[#15803d]"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          WhatsApp
                        </Link>
                      )}
                      {abertaParaOferta && (
                        <button
                          type="button"
                          onClick={() =>
                            setCotacaoOfertaAbertaId(
                              formOfertaAberto ? null : cotacao.id
                            )
                          }
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#0f294a] px-3 text-xs font-extrabold text-white transition hover:bg-[#173a66] dark:bg-orange-600 dark:hover:bg-orange-500"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          {formOfertaAberto ? "Fechar Oferta" : "Registrar Oferta"}
                        </button>
                      )}
                      {abertaParaOferta && (
                        <button
                          type="button"
                          disabled={pendente}
                          onClick={() =>
                            handleMudarStatusCotacao(cotacao.id, "CANCELED")
                          }
                          className="min-h-[38px] rounded-xl border border-slate-300 px-3 text-xs font-bold text-slate-600 transition hover:bg-slate-100 dark:border-[#2a4365] dark:text-slate-300 dark:hover:bg-white/5"
                        >
                          Cancelar
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Formulário Inline para Registrar Oferta */}
                  {formOfertaAberto && (
                    <form
                      onSubmit={(e) => handleRegistrarOferta(e, cotacao.id)}
                      className="space-y-3 rounded-xl border border-orange-200 bg-orange-50/40 p-4 dark:border-orange-500/30 dark:bg-orange-500/5"
                    >
                      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                        <p className="text-xs font-extrabold text-[#0f294a] dark:text-white">
                          Registrar Oferta de Autopeça / CDV
                        </p>
                        {pecasErp.length > 0 && (
                          <select
                            aria-label="Preencher rapidamente pelo estoque ERP"
                            defaultValue=""
                            onChange={(e) => preencherOfertaPorPecaErp(e.target.value)}
                            className="min-h-[36px] rounded-lg border border-orange-300 bg-white px-2.5 text-[11px] font-bold text-orange-900 dark:border-orange-500/40 dark:bg-[#0b1626] dark:text-orange-200"
                          >
                            <option value="">
                              ⚡ Preencher direto do Estoque ERP...
                            </option>
                            {pecasErp.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.nome} — {p.nomeLoja} (
                                {formatarCentavosParaReal(p.precoCentavos)} •{" "}
                                {p.saldoDisponivel} un)
                              </option>
                            ))}
                          </select>
                        )}
                      </div>

                      {afiliados.length === 0 ? (
                        <p className="text-xs text-amber-800 dark:text-amber-300">
                          Cadastre pelo menos uma loja em{" "}
                          <Link href="/admin/afiliados" className="font-bold underline">
                            Lojas e CDVs
                          </Link>{" "}
                          para registrar ofertas.
                        </p>
                      ) : (
                        <div className="grid gap-3 sm:grid-cols-4">
                          <div className="sm:col-span-2">
                            <label className="mb-1 block text-[11px] font-bold text-slate-700 dark:text-slate-200">
                              Loja / CDV *
                            </label>
                            <select
                              required
                              value={ofertaAfiliadoId}
                              onChange={(e) => setOfertaAfiliadoId(e.target.value)}
                              className="min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
                            >
                              {afiliados.map((a) => (
                                <option key={a.id} value={a.id}>
                                  {a.nome} ({a.cidade})
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="mb-1 block text-[11px] font-bold text-slate-700 dark:text-slate-200">
                              Condição *
                            </label>
                            <select
                              value={ofertaCondicao}
                              onChange={(e) =>
                                setOfertaCondicao(e.target.value as CondicaoPeca)
                              }
                              className="min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
                            >
                              <option value="NOVA_ORIGINAL">Nova Original</option>
                              <option value="PARALELA">Paralela Nova</option>
                              <option value="USADA_CDV">Usada CDV</option>
                            </select>
                          </div>

                          <div>
                            <label className="mb-1 block text-[11px] font-bold text-slate-700 dark:text-slate-200">
                              Preço (R$) *
                            </label>
                            <input
                              type="text"
                              required
                              value={ofertaPrecoTexto}
                              onChange={(e) => setOfertaPrecoTexto(e.target.value)}
                              placeholder="Ex.: 320,00"
                              className="min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
                            />
                          </div>

                          <div>
                            <label className="mb-1 block text-[11px] font-bold text-slate-700 dark:text-slate-200">
                              Prazo (minutos) *
                            </label>
                            <input
                              type="number"
                              min={0}
                              max={43200}
                              required
                              value={ofertaPrazoMinutos}
                              onChange={(e) => setOfertaPrazoMinutos(e.target.value)}
                              className="min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
                            />
                          </div>

                          <div className="sm:col-span-2">
                            <label className="mb-1 block text-[11px] font-bold text-slate-700 dark:text-slate-200">
                              Observações (garantia, marca, etiqueta CDV)
                            </label>
                            <input
                              type="text"
                              value={ofertaObservacoes}
                              onChange={(e) => setOfertaObservacoes(e.target.value)}
                              placeholder="Ex.: Arteb original, garantia 90 dias"
                              className="min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
                            />
                          </div>

                          <div className="flex items-end">
                            <button
                              type="submit"
                              disabled={pendente}
                              className="min-h-[42px] w-full rounded-xl bg-orange-600 px-4 text-xs font-extrabold text-white transition hover:bg-orange-700 disabled:opacity-50"
                            >
                              {pendente ? "Salvando..." : "Salvar & Ranquear"}
                            </button>
                          </div>
                        </div>
                      )}
                    </form>
                  )}

                  {/* Lista de Ofertas Ranqueadas (Top 3) */}
                  {ofertasOrdenadas.length > 0 ? (
                    <div className="space-y-2 border-t border-slate-100 pt-3 dark:border-[#243955]/70">
                      <p className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        <Award className="h-3.5 w-3.5 text-orange-500" />
                        Ofertas Recebidas — Ranking Automático (60% Preço + 40% Entrega)
                      </p>
                      <div className="grid gap-2.5 md:grid-cols-3">
                        {ofertasOrdenadas.map((oferta) => (
                          <div
                            key={oferta.id}
                            className={`flex flex-col justify-between rounded-xl border p-3.5 ${
                              oferta.posicaoRanking === 1
                                ? "border-green-300 bg-green-50/50 dark:border-green-500/40 dark:bg-green-500/10"
                                : "border-slate-200 bg-slate-50/60 dark:border-[#243955] dark:bg-[#0e1b2d]"
                            }`}
                          >
                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="rounded-md bg-[#0f294a] px-2 py-0.5 text-[10px] font-extrabold text-white dark:bg-orange-600">
                                  {oferta.posicaoRanking
                                    ? `Top ${oferta.posicaoRanking}`
                                    : "Oferta"}
                                </span>
                                <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                                  {ROTULO_CONDICAO_PECA[oferta.condicao]}
                                </span>
                              </div>

                              <p className="numero-tabular text-lg font-black text-green-700 dark:text-green-400">
                                {formatarCentavosParaReal(oferta.precoCentavos)}
                              </p>

                              <p className="flex items-center gap-1.5 text-xs font-bold text-[#0f294a] dark:text-white">
                                <Store className="h-3.5 w-3.5 text-orange-500" />
                                {oferta.nomeLoja}
                              </p>
                              <p className="flex items-center gap-1 text-[11px] text-slate-600 dark:text-slate-300">
                                <Clock className="h-3 w-3" />
                                {formatarPrazoEntrega(oferta.prazoEntregaMinutos)} •{" "}
                                {oferta.cidadeLoja}
                              </p>
                              {oferta.observacoes && (
                                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                  {oferta.observacoes}
                                </p>
                              )}
                            </div>

                            {abertaParaOferta && (
                              <button
                                type="button"
                                onClick={() => {
                                  setFechamentoAlvo({ cotacao, oferta });
                                  setPecaErpBaixaId("");
                                }}
                                className="mt-3 min-h-[38px] w-full rounded-xl bg-[#16a34a] px-3 text-xs font-extrabold text-white transition hover:bg-[#15803d]"
                              >
                                Fechar Pedido com esta Oferta
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <p className="rounded-xl border border-dashed border-slate-200 px-3.5 py-2.5 text-xs text-slate-500 dark:border-[#243955] dark:text-slate-400">
                      Nenhuma oferta registrada ainda para esta cotação. Clique em
                      &quot;Registrar Oferta&quot; para comparar preços e gerar o Top 3.
                    </p>
                  )}
                </article>
              );
            })
          )}
        </section>
      )}

      {/* ABA 2: PEDIDOS CONFIRMADOS */}
      {abaAtiva === "PEDIDOS" && (
        <section className="space-y-3">
          {pedidosFiltrados.length === 0 ? (
            <div className="superficie-card rounded-2xl border-dashed p-10 text-center">
              <PackageCheck className="mx-auto h-9 w-9 text-slate-400" />
              <p className="mt-3 text-sm font-extrabold text-[#0f294a] dark:text-white">
                Nenhum pedido encontrado
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Feche uma oferta na aba &quot;Cotações e Top 3&quot; ou conclua uma compra
                pelo WhatsApp para ver o pedido aqui.
              </p>
            </div>
          ) : (
            pedidosFiltrados.map((pedido) => (
              <article
                key={pedido.id}
                className="superficie-card flex flex-col justify-between gap-4 rounded-2xl p-4 sm:flex-row sm:items-center sm:p-5"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 font-mono text-xs font-extrabold text-[#0f294a] dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-200">
                      Pedido #{pedido.id}
                    </span>
                    <span className="numero-tabular text-sm font-black text-green-700 dark:text-green-400">
                      {formatarCentavosParaReal(pedido.precoCentavos)}
                    </span>
                    <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:border-[#243955] dark:bg-[#0e1b2d] dark:text-slate-200">
                      {ROTULO_PAGAMENTO_PEDIDO[pedido.metodoPagamento]}
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${corBadgeStatusPedido(
                        pedido.status
                      )}`}
                    >
                      {ROTULO_STATUS_PEDIDO[pedido.status]}
                    </span>
                  </div>

                  <p className="text-sm font-extrabold text-[#0f294a] dark:text-white">
                    {pedido.descricaoPeca}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Oficina:{" "}
                    <strong className="text-slate-900 dark:text-white">
                      {pedido.nomeOficina}
                    </strong>{" "}
                    ({pedido.cidadeOficina}) → Loja:{" "}
                    <strong className="text-slate-900 dark:text-white">
                      {pedido.nomeLoja}
                    </strong>{" "}
                    ({pedido.cidadeLoja})
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Criado em {formatarDataHoraBr(pedido.criadoEm)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {podeAbrirWhatsapp && pedido.telefoneOficina && (
                    <Link
                      href={`/admin?conversa=${pedido.telefoneOficina}`}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#16a34a] px-3 text-xs font-bold text-white transition hover:bg-[#15803d]"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      Chat
                    </Link>
                  )}

                  <select
                    aria-label={`Status do Pedido ${pedido.id}`}
                    disabled={pendente}
                    value={pedido.status}
                    onChange={(e) =>
                      handleMudarStatusPedido(
                        pedido.id,
                        e.target.value as StatusPedido
                      )
                    }
                    className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-800 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-slate-100"
                  >
                    {Object.entries(ROTULO_STATUS_PEDIDO).map(([valor, rotulo]) => (
                      <option key={valor} value={valor}>
                        {rotulo}
                      </option>
                    ))}
                  </select>
                </div>
              </article>
            ))
          )}
        </section>
      )}

      {/* Modal de Confirmação de Fechamento de Pedido */}
      {fechamentoAlvo && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="titulo-fechar-pedido"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
        >
          <div className="superficie-card w-full max-w-lg space-y-4 rounded-2xl p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2
                  id="titulo-fechar-pedido"
                  className="text-base font-extrabold text-[#0f294a] dark:text-white"
                >
                  Confirmar Fechamento do Pedido
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  O valor será congelado no histórico financeiro e a cotação será
                  encerrada.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFechamentoAlvo(null)}
                aria-label="Fechar modal"
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-1 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs dark:border-[#243955] dark:bg-[#0e1b2d]">
              <p className="font-extrabold text-[#0f294a] dark:text-white">
                {fechamentoAlvo.cotacao.descricaoPeca}
              </p>
              <p className="text-slate-600 dark:text-slate-300">
                Oficina: <strong>{fechamentoAlvo.cotacao.nomeOficina}</strong> → Loja:{" "}
                <strong>{fechamentoAlvo.oferta.nomeLoja}</strong>
              </p>
              <p className="numero-tabular pt-1 text-base font-black text-green-700 dark:text-green-400">
                {formatarCentavosParaReal(fechamentoAlvo.oferta.precoCentavos)} •{" "}
                {formatarPrazoEntrega(fechamentoAlvo.oferta.prazoEntregaMinutos)}
              </p>
            </div>

            <form onSubmit={handleConfirmarFechamento} className="space-y-4">
              <div>
                <label
                  htmlFor="fechamento-pagamento"
                  className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
                >
                  Forma de Pagamento (direto para a loja) *
                </label>
                <select
                  id="fechamento-pagamento"
                  value={metodoPagamentoFechamento}
                  onChange={(e) =>
                    setMetodoPagamentoFechamento(e.target.value as FormaPagamento)
                  }
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
                >
                  {Object.entries(ROTULO_PAGAMENTO_PEDIDO).map(([v, r]) => (
                    <option key={v} value={v}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              {podeBaixarEstoqueErp && pecasDaLojaFechamento.length > 0 && (
                <div>
                  <label
                    htmlFor="fechamento-erp-peca"
                    className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
                  >
                    Dar baixa automática de 1 un. no ERP de Peças (opcional)
                  </label>
                  <select
                    id="fechamento-erp-peca"
                    value={pecaErpBaixaId}
                    onChange={(e) => setPecaErpBaixaId(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
                  >
                    <option value="">Não baixar estoque automaticamente</option>
                    {pecasDaLojaFechamento.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nome} ({p.saldoDisponivel} disponível)
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setFechamentoAlvo(null)}
                  className="min-h-[44px] rounded-xl border border-slate-300 px-4 text-xs font-bold text-slate-700 dark:border-[#2a4365] dark:text-slate-200"
                >
                  Voltar
                </button>
                <button
                  type="submit"
                  disabled={pendente}
                  className="min-h-[44px] rounded-xl bg-[#16a34a] px-5 text-xs font-extrabold text-white transition hover:bg-[#15803d] disabled:opacity-50"
                >
                  {pendente ? "Confirmando..." : "Confirmar Pedido"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
