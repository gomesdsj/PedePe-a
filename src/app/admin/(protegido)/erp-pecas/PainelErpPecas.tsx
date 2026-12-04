"use client";

import Link from "next/link";
import { useActionState, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDownUp,
  Boxes,
  CheckCircle2,
  ClipboardList,
  DollarSign,
  Edit3,
  FileSpreadsheet,
  Image as ImageIcon,
  MapPin,
  PackageCheck,
  PackagePlus,
  Plug,
  Search,
  Trash2,
  TrendingUp,
  Upload,
} from "lucide-react";
import {
  aplicarMovimentacaoSaldo,
  calcularMargemLucroPercentual,
  calcularResumoFinanceiroEstoque,
  calcularSaldoDisponivelPeca,
  CATEGORIAS_ERP_PECAS,
  TIPOS_MOVIMENTACAO_ERP,
  UNIDADES_ERP_PECAS,
  type CategoriaPecaErp,
  type MovimentacaoEstoqueItem,
  type PecaErpItem,
  type TipoMovimentacaoEstoque,
} from "@/lib/erp/regrasErpPecas";
import {
  excluirPecaErpAdmin,
  registrarMovimentacaoEstoqueAdmin,
  salvarPecaErpAdmin,
} from "@/lib/erp/acoesErpPecas";
import {
  extrairPrecoCentavosDeTexto,
  formatarCentavosParaReal,
  formatarPrazoEntrega,
} from "@/lib/utilitarios/moeda";

interface LojaErpResumo {
  id: string;
  nome: string;
  cidade: string;
  codigoCdv: string | null;
}

interface PainelErpPecasProps {
  lojas: LojaErpResumo[];
  pecas: PecaErpItem[];
  movimentacoes: MovimentacaoEstoqueItem[];
  migracaoPendente: boolean;
}

type AbaErp = "INVENTARIO" | "FICHA" | "MOVIMENTACOES";
type FiltroStatusEstoque =
  | "TODOS"
  | "DISPONIVEL"
  | "ESTOQUE_BAIXO"
  | "ZERADO"
  | "COM_RESERVA";

function centavosParaInputReal(centavos: number): string {
  if (!centavos || centavos <= 0) return "";
  return (centavos / 100).toFixed(2).replace(".", ",");
}

function formatarCondicaoCurta(condicao: string): string {
  if (condicao === "NOVA_ORIGINAL") return "Nova Original";
  if (condicao === "USADA_CDV") return "Usada CDV";
  return "Paralela";
}

function formatarAplicacaoVeicular(peca: PecaErpItem): string {
  const partes = [peca.marcaCarro, peca.modeloVeiculo].filter(Boolean);
  let anos = "";
  if (peca.anoInicio && peca.anoFim) {
    anos = `${peca.anoInicio}–${peca.anoFim}`;
  } else if (peca.anoInicio) {
    anos = `${peca.anoInicio}+`;
  } else if (peca.anoFim) {
    anos = `até ${peca.anoFim}`;
  }
  const base = partes.join(" ");
  if (base && anos) return `${base} (${anos})`;
  return base || anos || "Aplicação geral";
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

export function PainelErpPecas({
  lojas,
  pecas,
  movimentacoes,
  migracaoPendente,
}: PainelErpPecasProps) {
  const [abaAtiva, setAbaAtiva] = useState<AbaErp>("INVENTARIO");

  // Filtros do Inventário
  const [busca, setBusca] = useState("");
  const [filtroLoja, setFiltroLoja] = useState("TODAS");
  const [filtroCategoria, setFiltroCategoria] = useState<
    "TODAS" | CategoriaPecaErp
  >("TODAS");
  const [filtroStatus, setFiltroStatus] =
    useState<FiltroStatusEstoque>("TODOS");

  // Ficha técnica (Criar / Editar)
  const [pecaEmEdicao, setPecaEmEdicao] = useState<PecaErpItem | null>(null);
  const [versaoFormFicha, setVersaoFormFicha] = useState(0);
  const [custoDigitado, setCustoDigitado] = useState("");
  const [vendaDigitada, setVendaDigitada] = useState("");
  const [confirmandoExclusaoId, setConfirmandoExclusaoId] = useState<
    string | null
  >(null);

  // Movimentação de Estoque
  const [pecaMovId, setPecaMovId] = useState<string>(pecas[0]?.id ?? "");
  const [tipoMov, setTipoMov] =
    useState<TipoMovimentacaoEstoque>("ENTRADA_COMPRA");
  const [quantidadeMov, setQuantidadeMov] = useState<number>(1);

  const [estadoSalvarPeca, acaoSalvarPeca, salvandoPeca] = useActionState(
    salvarPecaErpAdmin,
    null
  );
  const [estadoMov, acaoRegistrarMov, salvandoMov] = useActionState(
    registrarMovimentacaoEstoqueAdmin,
    null
  );

  const resumo = useMemo(
    () => calcularResumoFinanceiroEstoque(pecas),
    [pecas]
  );

  const pecasFiltradas = useMemo(() => {
    const termo = busca
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim()
      .toLowerCase();

    return pecas.filter((p) => {
      if (filtroLoja !== "TODAS" && p.afiliadoId !== filtroLoja) return false;
      if (filtroCategoria !== "TODAS" && p.categoria !== filtroCategoria) {
        return false;
      }

      const disponivel = calcularSaldoDisponivelPeca(
        p.saldoFisico,
        p.saldoReservado
      );
      if (filtroStatus === "DISPONIVEL" && disponivel <= 0) return false;
      if (
        filtroStatus === "ESTOQUE_BAIXO" &&
        !(disponivel > 0 && disponivel <= p.estoqueMinimo)
      ) {
        return false;
      }
      if (filtroStatus === "ZERADO" && disponivel > 0) return false;
      if (filtroStatus === "COM_RESERVA" && p.saldoReservado <= 0) return false;

      if (!termo) return true;
      const textoBuscavel = [
        p.nome,
        p.skuExterno,
        p.codigoOem,
        p.codigoEan,
        p.marcaCarro,
        p.modeloVeiculo,
        p.localizacaoPrateleira,
        p.nomeLoja,
      ]
        .filter(Boolean)
        .join(" ")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();

      return textoBuscavel.includes(termo);
    });
  }, [pecas, busca, filtroLoja, filtroCategoria, filtroStatus]);

  const margemEmTempoReal = useMemo(() => {
    const custo = extrairPrecoCentavosDeTexto(custoDigitado) ?? 0;
    const venda = extrairPrecoCentavosDeTexto(vendaDigitada) ?? 0;
    return {
      custo,
      venda,
      lucroCentavos: Math.max(0, venda - custo),
      margem: calcularMargemLucroPercentual(custo, venda),
    };
  }, [custoDigitado, vendaDigitada]);

  const pecaSelecionadaMov = useMemo(
    () => pecas.find((p) => p.id === pecaMovId) ?? pecas[0] ?? null,
    [pecas, pecaMovId]
  );

  const simulacaoMov = useMemo(() => {
    if (!pecaSelecionadaMov) return null;
    return aplicarMovimentacaoSaldo({
      saldoAtual: pecaSelecionadaMov.saldoFisico,
      reservadoAtual: pecaSelecionadaMov.saldoReservado,
      tipo: tipoMov,
      quantidade: quantidadeMov,
    });
  }, [pecaSelecionadaMov, tipoMov, quantidadeMov]);

  function abrirNovaPeca() {
    setPecaEmEdicao(null);
    setCustoDigitado("");
    setVendaDigitada("");
    setVersaoFormFicha((v) => v + 1);
    setAbaAtiva("FICHA");
  }

  function abrirEdicaoPeca(peca: PecaErpItem) {
    setPecaEmEdicao(peca);
    setCustoDigitado(centavosParaInputReal(peca.custoCentavos));
    setVendaDigitada(centavosParaInputReal(peca.precoVendaCentavos));
    setVersaoFormFicha((v) => v + 1);
    setAbaAtiva("FICHA");
  }

  function abrirMovimentacaoParaPeca(pecaId: string) {
    setPecaMovId(pecaId);
    setQuantidadeMov(1);
    setAbaAtiva("MOVIMENTACOES");
  }

  const classeInput =
    "min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900 placeholder:text-slate-400 focus:border-[#0f294a] focus:outline-none focus:ring-2 focus:ring-[#0f294a]/20 dark:border-[#2c4364] dark:bg-[#0b1626] dark:text-white dark:placeholder:text-slate-500 dark:focus:border-[#f97316] dark:focus:ring-[#f97316]/25 sm:text-sm";
  const classeLabel =
    "mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-300";

  return (
    <div className="mx-auto max-w-[1440px] space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-orange-200 bg-orange-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-[#c2410c] dark:border-orange-500/30 dark:bg-orange-500/15 dark:text-orange-300">
            <Boxes className="h-3.5 w-3.5" />
            ERP Automotivo Integrado ao WhatsApp
          </div>
          <h1 className="mt-2 text-xl font-extrabold tracking-tight text-[#0f294a] dark:text-white sm:text-2xl">
            ERP de Peças, Saldos e Livro-Razão
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Gerencie ficha técnica (OEM, EAN, NCM, aplicação veicular e
            prateleira), custo/margem, reservas e histórico auditável sincronizado
            com o Chatbot WhatsApp.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/estoque"
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 dark:border-[#243955] dark:bg-[#132238] dark:text-slate-200 dark:hover:bg-[#1a2f4d]"
          >
            <FileSpreadsheet className="h-4 w-4 text-slate-500 dark:text-slate-300" />
            Importar CSV
          </Link>
          <Link
            href="/admin/integracoes"
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-bold text-[#0f294a] transition hover:bg-blue-100 dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-200 dark:hover:bg-blue-500/25"
          >
            <Plug className="h-4 w-4 text-blue-700 dark:text-blue-300" />
            APIs ERP Externas
          </Link>
          <button
            type="button"
            onClick={abrirNovaPeca}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#c2410c] px-4 py-2 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#9a3412] dark:bg-[#f97316] dark:text-[#0b1626] dark:hover:bg-[#fb923c]"
          >
            <PackagePlus className="h-4 w-4" />
            Nova Peça no ERP
          </button>
        </div>
      </div>

      {/* Alertas de Pré-requisitos */}
      {migracaoPendente && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-100">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" />
            <div className="space-y-1">
              <p className="font-extrabold">
                Migração SQL 0010 pendente no Supabase
              </p>
              <p>
                Execute o arquivo{" "}
                <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono font-bold dark:bg-amber-900/50">
                  supabase/migrations/0010_erp_pecas_estoque_movimentacoes.sql
                </code>{" "}
                no <strong>SQL Editor</strong> do Supabase para liberar saldo
                físico/reservado, custo/margem, aplicação veicular, endereço na
                prateleira e livro-razão de movimentações.
              </p>
            </div>
          </div>
        </div>
      )}

      {lojas.length === 0 && (
        <div className="rounded-2xl border border-orange-200 bg-orange-50 p-4 text-xs text-orange-950 dark:border-orange-500/35 dark:bg-orange-500/15 dark:text-orange-200">
          Cadastre ao menos 1 autopeça ou desmanche em{" "}
          <Link href="/admin/afiliados" className="font-bold underline">
            Lojas e CDVs
          </Link>{" "}
          antes de registrar peças no ERP.
        </div>
      )}

      {/* 6 KPIs Executivos */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        <div className="superficie-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>SKUs no ERP</span>
            <Boxes className="h-4 w-4 text-[#0f294a] dark:text-blue-300" />
          </div>
          <p className="numero-tabular mt-2 text-2xl font-extrabold text-[#0f294a] dark:text-white">
            {resumo.totalSkus}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            {resumo.totalUnidadesFisicas} un. físicas totais
          </p>
        </div>

        <div className="superficie-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>Disponíveis</span>
            <PackageCheck className="h-4 w-4 text-green-600 dark:text-green-400" />
          </div>
          <p className="numero-tabular mt-2 text-2xl font-extrabold text-green-700 dark:text-green-400">
            {resumo.totalUnidadesDisponiveis}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            {resumo.totalUnidadesReservadas} un. reservadas
          </p>
        </div>

        <div className="superficie-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>Reposição</span>
            <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          </div>
          <p className="numero-tabular mt-2 text-2xl font-extrabold text-amber-700 dark:text-amber-400">
            {resumo.pecasEstoqueBaixo + resumo.pecasZeradas}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            {resumo.pecasEstoqueBaixo} baixo • {resumo.pecasZeradas} zerado(s)
          </p>
        </div>

        <div className="superficie-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>Estoque (Custo)</span>
            <DollarSign className="h-4 w-4 text-slate-500 dark:text-slate-300" />
          </div>
          <p className="numero-tabular mt-2 text-lg font-extrabold text-[#0f294a] dark:text-white sm:text-xl">
            {formatarCentavosParaReal(resumo.valorTotalCustoCentavos)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            Capital imobilizado
          </p>
        </div>

        <div className="superficie-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>Potencial Venda</span>
            <TrendingUp className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          </div>
          <p className="numero-tabular mt-2 text-lg font-extrabold text-blue-700 dark:text-blue-300 sm:text-xl">
            {formatarCentavosParaReal(resumo.valorTotalVendaCentavos)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            Valor total em balcão
          </p>
        </div>

        <div className="superficie-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>Margem Média</span>
            <TrendingUp className="h-4 w-4 text-[#c2410c] dark:text-[#f97316]" />
          </div>
          <p className="numero-tabular mt-2 text-2xl font-extrabold text-[#c2410c] dark:text-[#f97316]">
            {resumo.margemMediaPercentual}%
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            Lucro est.: {formatarCentavosParaReal(resumo.lucroPotencialCentavos)}
          </p>
        </div>
      </section>

      {/* Navegação por Abas */}
      <div
        role="tablist"
        aria-label="Módulos do ERP de Peças"
        className="superficie-card flex flex-wrap gap-1.5 rounded-2xl p-1.5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={abaAtiva === "INVENTARIO"}
          onClick={() => setAbaAtiva("INVENTARIO")}
          className={`flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl px-4 text-xs font-bold transition sm:flex-none ${
            abaAtiva === "INVENTARIO"
              ? "bg-[#0f294a] text-white shadow-sm dark:bg-[#f97316] dark:text-[#0b1626]"
              : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5"
          }`}
        >
          <Boxes className="h-4 w-4" />
          1. Inventário e Saldos
          <span className="numero-tabular rounded-full bg-black/10 px-2 py-0.5 text-[11px] dark:bg-black/20">
            {pecas.length}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={abaAtiva === "FICHA"}
          onClick={() => setAbaAtiva("FICHA")}
          className={`flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl px-4 text-xs font-bold transition sm:flex-none ${
            abaAtiva === "FICHA"
              ? "bg-[#0f294a] text-white shadow-sm dark:bg-[#f97316] dark:text-[#0b1626]"
              : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5"
          }`}
        >
          <PackagePlus className="h-4 w-4" />
          2. {pecaEmEdicao ? "Editando Ficha Técnica" : "Nova Peça / Ficha Técnica"}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={abaAtiva === "MOVIMENTACOES"}
          onClick={() => setAbaAtiva("MOVIMENTACOES")}
          className={`flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl px-4 text-xs font-bold transition sm:flex-none ${
            abaAtiva === "MOVIMENTACOES"
              ? "bg-[#0f294a] text-white shadow-sm dark:bg-[#f97316] dark:text-[#0b1626]"
              : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5"
          }`}
        >
          <ArrowDownUp className="h-4 w-4" />
          3. Movimentações (Livro-Razão)
          <span className="numero-tabular rounded-full bg-black/10 px-2 py-0.5 text-[11px] dark:bg-black/20">
            {movimentacoes.length}
          </span>
        </button>
      </div>

      {/* ================================================================== */}
      {/* ABA 1: INVENTÁRIO E SALDOS                                         */}
      {/* ================================================================== */}
      {abaAtiva === "INVENTARIO" && (
        <section className="space-y-4">
          {/* Barra de Busca e Filtros */}
          <div className="superficie-card grid gap-3 rounded-2xl p-4 sm:grid-cols-2 lg:grid-cols-12">
            <div className="relative sm:col-span-2 lg:col-span-5">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Buscar por nome, SKU, OEM, EAN, carro ou prateleira..."
                aria-label="Buscar peça no ERP"
                className={`${classeInput} pl-10`}
              />
            </div>

            <div className="lg:col-span-3">
              <select
                value={filtroLoja}
                onChange={(e) => setFiltroLoja(e.target.value)}
                aria-label="Filtrar por loja ou CDV"
                className={classeInput}
              >
                <option value="TODAS">Todas as lojas / CDVs</option>
                {lojas.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.nome} ({l.cidade})
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <select
                value={filtroCategoria}
                onChange={(e) =>
                  setFiltroCategoria(
                    e.target.value as "TODAS" | CategoriaPecaErp
                  )
                }
                aria-label="Filtrar por categoria"
                className={classeInput}
              >
                <option value="TODAS">Todas categorias</option>
                {CATEGORIAS_ERP_PECAS.map((c) => (
                  <option key={c.valor} value={c.valor}>
                    {c.rotulo}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <select
                value={filtroStatus}
                onChange={(e) =>
                  setFiltroStatus(e.target.value as FiltroStatusEstoque)
                }
                aria-label="Filtrar por status do estoque"
                className={classeInput}
              >
                <option value="TODOS">Todos os saldos</option>
                <option value="DISPONIVEL">Em estoque</option>
                <option value="ESTOQUE_BAIXO">Estoque baixo</option>
                <option value="ZERADO">Zerado / Sem saldo</option>
                <option value="COM_RESERVA">Com reserva ativa</option>
              </select>
            </div>
          </div>

          {pecasFiltradas.length === 0 ? (
            <div className="superficie-card rounded-2xl border-dashed p-10 text-center">
              <Boxes className="mx-auto h-9 w-9 text-slate-400 dark:text-slate-500" />
              <p className="mt-3 text-sm font-bold text-[#0f294a] dark:text-white">
                Nenhuma peça encontrada com esses filtros
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Ajuste a busca acima ou cadastre uma nova peça com ficha técnica
                completa no ERP.
              </p>
              <button
                type="button"
                onClick={abrirNovaPeca}
                className="mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#c2410c] px-4 text-xs font-extrabold text-white transition hover:bg-[#9a3412] dark:bg-[#f97316] dark:text-[#0b1626]"
              >
                <PackagePlus className="h-4 w-4" />
                Cadastrar primeira peça
              </button>
            </div>
          ) : (
            <>
              {/* Cards Mobile */}
              <div className="grid gap-3 sm:grid-cols-2 lg:hidden">
                {pecasFiltradas.map((peca) => {
                  const disponivel = calcularSaldoDisponivelPeca(
                    peca.saldoFisico,
                    peca.saldoReservado
                  );
                  const margem = calcularMargemLucroPercentual(
                    peca.custoCentavos,
                    peca.precoVendaCentavos
                  );
                  const statusBadge =
                    disponivel === 0
                      ? "border-red-200 bg-red-50 text-red-800 dark:border-red-500/35 dark:bg-red-500/15 dark:text-red-200"
                      : disponivel <= peca.estoqueMinimo
                        ? "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-200"
                        : "border-green-200 bg-green-50 text-green-800 dark:border-green-500/35 dark:bg-green-500/15 dark:text-green-200";

                  return (
                    <article
                      key={peca.id}
                      className="superficie-card flex flex-col justify-between rounded-2xl p-4"
                    >
                      <div>
                        <div className="flex items-start gap-3">
                          <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-[#243955] dark:bg-[#0b1626]">
                            {peca.fotoUrl ? (
                              /* eslint-disable-next-line @next/next/no-img-element */
                              <img
                                src={peca.fotoUrl}
                                alt={peca.nome}
                                className="h-14 w-14 object-cover"
                              />
                            ) : (
                              <ImageIcon className="h-5 w-5 text-slate-400" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-bold leading-snug text-[#0f294a] dark:text-white">
                              {peca.nome}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                              {formatarAplicacaoVeicular(peca)}
                            </p>
                            <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                              {peca.nomeLoja} ({peca.cidadeLoja})
                            </p>
                          </div>
                        </div>

                        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                          <span
                            className={`numero-tabular rounded-lg border px-2 py-0.5 font-bold ${statusBadge}`}
                          >
                            Disp: {disponivel} {peca.unidade}
                          </span>
                          <span className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-slate-700 dark:border-[#243955] dark:bg-[#0e1b2d] dark:text-slate-200">
                            {formatarCondicaoCurta(peca.condicao)}
                          </span>
                          {peca.localizacaoPrateleira && (
                            <span className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2 py-0.5 text-blue-900 dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-200">
                              <MapPin className="h-3 w-3" />
                              {peca.localizacaoPrateleira}
                            </span>
                          )}
                        </div>

                        <div className="mt-3 flex items-baseline justify-between border-t border-slate-100 pt-2.5 dark:border-[#243955]">
                          <div>
                            <p className="numero-tabular text-base font-extrabold text-green-700 dark:text-green-400">
                              {formatarCentavosParaReal(peca.precoVendaCentavos)}
                            </p>
                            <p className="numero-tabular text-[11px] text-slate-500 dark:text-slate-400">
                              Custo:{" "}
                              {formatarCentavosParaReal(peca.custoCentavos)} •
                              Margem: {margem}%
                            </p>
                          </div>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400">
                            Físico: {peca.saldoFisico} | Res.:{" "}
                            {peca.saldoReservado}
                          </span>
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3 dark:border-[#243955]">
                        <button
                          type="button"
                          onClick={() => abrirMovimentacaoParaPeca(peca.id)}
                          className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 text-xs font-bold text-[#0f294a] dark:border-blue-500/35 dark:bg-blue-500/15 dark:text-blue-200"
                        >
                          <ArrowDownUp className="h-3.5 w-3.5" />
                          Movimentar
                        </button>
                        <button
                          type="button"
                          onClick={() => abrirEdicaoPeca(peca)}
                          className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 dark:border-[#243955] dark:bg-[#0e1b2d] dark:text-slate-200"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Editar
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>

              {/* Tabela Desktop */}
              <div className="superficie-card hidden overflow-x-auto rounded-2xl lg:block">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-600 dark:border-[#243955] dark:bg-[#0e1b2d] dark:text-slate-300">
                    <tr>
                      <th className="px-4 py-3 font-bold">Peça / Códigos</th>
                      <th className="px-4 py-3 font-bold">
                        Aplicação & Prateleira
                      </th>
                      <th className="px-4 py-3 font-bold">Loja / Condição</th>
                      <th className="px-4 py-3 font-bold">Saldo Estoque</th>
                      <th className="px-4 py-3 font-bold">
                        Venda / Custo / Margem
                      </th>
                      <th className="px-4 py-3 text-right font-bold">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700 dark:divide-[#243955]/70 dark:text-slate-200">
                    {pecasFiltradas.map((peca) => {
                      const disponivel = calcularSaldoDisponivelPeca(
                        peca.saldoFisico,
                        peca.saldoReservado
                      );
                      const margem = calcularMargemLucroPercentual(
                        peca.custoCentavos,
                        peca.precoVendaCentavos
                      );
                      const statusBadge =
                        disponivel === 0
                          ? "border-red-200 bg-red-50 text-red-800 dark:border-red-500/35 dark:bg-red-500/15 dark:text-red-200"
                          : disponivel <= peca.estoqueMinimo
                            ? "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-200"
                            : "border-green-200 bg-green-50 text-green-800 dark:border-green-500/35 dark:bg-green-500/15 dark:text-green-200";

                      return (
                        <tr
                          key={peca.id}
                          className="transition hover:bg-slate-50/90 dark:hover:bg-white/[0.03]"
                        >
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-[#243955] dark:bg-[#0b1626]">
                                {peca.fotoUrl ? (
                                  <a
                                    href={peca.fotoUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title="Abrir foto original"
                                  >
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                      src={peca.fotoUrl}
                                      alt={peca.nome}
                                      className="h-11 w-11 object-cover"
                                    />
                                  </a>
                                ) : (
                                  <ImageIcon className="h-4 w-4 text-slate-400" />
                                )}
                              </div>
                              <div className="min-w-0">
                                <p className="font-bold text-[#0f294a] dark:text-white">
                                  {peca.nome}
                                </p>
                                <p className="mt-0.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                                  {peca.skuExterno
                                    ? `SKU: ${peca.skuExterno}`
                                    : "Sem SKU"}
                                  {peca.codigoOem
                                    ? ` • OEM: ${peca.codigoOem}`
                                    : ""}
                                  {peca.codigoNcm
                                    ? ` • NCM: ${peca.codigoNcm}`
                                    : ""}
                                </p>
                              </div>
                            </div>
                          </td>

                          <td className="px-4 py-3">
                            <p className="font-semibold text-slate-800 dark:text-slate-100">
                              {formatarAplicacaoVeicular(peca)}
                            </p>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 font-semibold text-slate-700 dark:bg-[#0e1b2d] dark:text-slate-300">
                                {peca.categoria}
                              </span>
                              {peca.localizacaoPrateleira && (
                                <span className="inline-flex items-center gap-1 font-mono font-semibold text-blue-700 dark:text-blue-300">
                                  <MapPin className="h-3 w-3" />
                                  {peca.localizacaoPrateleira}
                                </span>
                              )}
                            </div>
                          </td>

                          <td className="px-4 py-3">
                            <p className="font-semibold text-slate-800 dark:text-slate-100">
                              {peca.nomeLoja}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                              {formatarCondicaoCurta(peca.condicao)} •{" "}
                              {formatarPrazoEntrega(peca.prazoEntregaMinutos)}
                            </p>
                          </td>

                          <td className="px-4 py-3">
                            <span
                              className={`numero-tabular inline-flex rounded-lg border px-2 py-0.5 text-[11px] font-extrabold ${statusBadge}`}
                            >
                              {disponivel} {peca.unidade} disp.
                            </span>
                            <p className="numero-tabular mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                              Físico: {peca.saldoFisico} • Res.:{" "}
                              {peca.saldoReservado} • Mín.: {peca.estoqueMinimo}
                            </p>
                          </td>

                          <td className="px-4 py-3">
                            <p className="numero-tabular font-extrabold text-green-700 dark:text-green-400">
                              {formatarCentavosParaReal(peca.precoVendaCentavos)}
                            </p>
                            <p className="numero-tabular mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                              Custo:{" "}
                              {formatarCentavosParaReal(peca.custoCentavos)} •{" "}
                              <span className="font-bold text-[#c2410c] dark:text-[#f97316]">
                                {margem}%
                              </span>
                            </p>
                          </td>

                          <td className="px-4 py-3">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  abrirMovimentacaoParaPeca(peca.id)
                                }
                                title="Lançar entrada, saída ou reserva"
                                className="inline-flex h-8 items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 text-[11px] font-bold text-[#0f294a] transition hover:bg-blue-100 dark:border-blue-500/35 dark:bg-blue-500/15 dark:text-blue-200 dark:hover:bg-blue-500/25"
                              >
                                <ArrowDownUp className="h-3.5 w-3.5" />
                                Mov.
                              </button>
                              <button
                                type="button"
                                onClick={() => abrirEdicaoPeca(peca)}
                                title="Editar ficha técnica da peça"
                                className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-bold text-slate-700 transition hover:bg-slate-100 dark:border-[#243955] dark:bg-[#0e1b2d] dark:text-slate-200 dark:hover:bg-[#1a2f4d]"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                                Editar
                              </button>

                              {confirmandoExclusaoId === peca.id ? (
                                <form
                                  action={excluirPecaErpAdmin}
                                  className="inline-flex items-center gap-1"
                                >
                                  <input
                                    type="hidden"
                                    name="pecaId"
                                    value={peca.id}
                                  />
                                  <button
                                    type="submit"
                                    className="inline-flex h-8 items-center rounded-lg bg-red-600 px-2 text-[11px] font-bold text-white hover:bg-red-700"
                                  >
                                    Confirmar
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setConfirmandoExclusaoId(null)
                                    }
                                    className="inline-flex h-8 items-center rounded-lg border border-slate-300 px-2 text-[11px] font-semibold text-slate-600 dark:border-slate-600 dark:text-slate-300"
                                  >
                                    Não
                                  </button>
                                </form>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setConfirmandoExclusaoId(peca.id)
                                  }
                                  title="Excluir peça do catálogo"
                                  aria-label={`Excluir ${peca.nome}`}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 bg-red-50 text-red-700 transition hover:bg-red-100 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-300 dark:hover:bg-red-500/25"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      )}

      {/* ================================================================== */}
      {/* ABA 2: FICHA TÉCNICA ERP (CRIAR / EDITAR)                          */}
      {/* ================================================================== */}
      {abaAtiva === "FICHA" && (
        <section className="superficie-card rounded-2xl p-5 sm:p-6">
          <div className="mb-5 flex flex-col justify-between gap-3 border-b border-slate-200 pb-4 dark:border-[#243955] sm:flex-row sm:items-center">
            <div>
              <h2 className="text-base font-extrabold text-[#0f294a] dark:text-white">
                {pecaEmEdicao
                  ? `Editando Ficha ERP: ${pecaEmEdicao.nome}`
                  : "Cadastrar Nova Peça no ERP Automotivo"}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Preencha os códigos fiscais/técnicos, compatibilidade do veículo,
                endereço na prateleira e formação de preço.
              </p>
            </div>
            {pecaEmEdicao && (
              <button
                type="button"
                onClick={abrirNovaPeca}
                className="inline-flex min-h-[38px] items-center justify-center rounded-xl border border-slate-300 px-3.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-[#2c4364] dark:text-slate-200 dark:hover:bg-white/5"
              >
                Cancelar edição (Nova peça)
              </button>
            )}
          </div>

          {estadoSalvarPeca && (
            <div
              role="status"
              className={`mb-5 flex items-center gap-2.5 rounded-xl border p-3.5 text-xs font-semibold ${
                estadoSalvarPeca.sucesso
                  ? "border-green-200 bg-green-50 text-green-900 dark:border-green-500/35 dark:bg-green-500/15 dark:text-green-200"
                  : "border-red-200 bg-red-50 text-red-900 dark:border-red-500/35 dark:bg-red-500/15 dark:text-red-200"
              }`}
            >
              {estadoSalvarPeca.sucesso ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertTriangle className="h-4 w-4 shrink-0" />
              )}
              <span>{estadoSalvarPeca.mensagem}</span>
            </div>
          )}

          <form
            key={versaoFormFicha}
            action={acaoSalvarPeca}
            className="space-y-6"
          >
            <input type="hidden" name="id" value={pecaEmEdicao?.id ?? ""} />

            {/* Bloco 1: Identificação */}
            <div className="grid gap-4 md:grid-cols-12">
              <div className="md:col-span-4">
                <label htmlFor="erp-loja" className={classeLabel}>
                  Loja / Desmanche Proprietário *
                </label>
                <select
                  id="erp-loja"
                  name="afiliadoId"
                  required
                  defaultValue={pecaEmEdicao?.afiliadoId ?? lojas[0]?.id ?? ""}
                  className={classeInput}
                >
                  {lojas.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.nome} ({l.cidade})
                      {l.codigoCdv ? ` — CDV ${l.codigoCdv}` : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-5">
                <label htmlFor="erp-nome" className={classeLabel}>
                  Nome Completo da Peça *
                </label>
                <input
                  id="erp-nome"
                  name="nome"
                  type="text"
                  required
                  defaultValue={pecaEmEdicao?.nome ?? ""}
                  placeholder="Ex.: Farol Direito Máscara Negra Onix 2020-2024"
                  className={classeInput}
                />
              </div>

              <div className="md:col-span-3">
                <label htmlFor="erp-categoria" className={classeLabel}>
                  Categoria *
                </label>
                <select
                  id="erp-categoria"
                  name="categoria"
                  defaultValue={pecaEmEdicao?.categoria ?? "GERAL"}
                  className={classeInput}
                >
                  {CATEGORIAS_ERP_PECAS.map((c) => (
                    <option key={c.valor} value={c.valor}>
                      {c.rotulo}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-3">
                <label htmlFor="erp-condicao" className={classeLabel}>
                  Condição *
                </label>
                <select
                  id="erp-condicao"
                  name="condicao"
                  defaultValue={pecaEmEdicao?.condicao ?? "PARALELA"}
                  className={classeInput}
                >
                  <option value="NOVA_ORIGINAL">Nova Original</option>
                  <option value="PARALELA">Paralela / Reposição</option>
                  <option value="USADA_CDV">Usada CDV (exige Detran)</option>
                </select>
              </div>

              <div className="md:col-span-3">
                <label htmlFor="erp-sku" className={classeLabel}>
                  SKU Interno / ERP
                </label>
                <input
                  id="erp-sku"
                  name="skuExterno"
                  type="text"
                  defaultValue={pecaEmEdicao?.skuExterno ?? ""}
                  placeholder="Ex.: FAR-ONX-2021-LD"
                  className={classeInput}
                />
              </div>

              <div className="md:col-span-2">
                <label htmlFor="erp-oem" className={classeLabel}>
                  Código OEM
                </label>
                <input
                  id="erp-oem"
                  name="codigoOem"
                  type="text"
                  defaultValue={pecaEmEdicao?.codigoOem ?? ""}
                  placeholder="Ex.: 26284910"
                  className={classeInput}
                />
              </div>

              <div className="md:col-span-2">
                <label htmlFor="erp-ean" className={classeLabel}>
                  EAN / Barras
                </label>
                <input
                  id="erp-ean"
                  name="codigoEan"
                  type="text"
                  defaultValue={pecaEmEdicao?.codigoEan ?? ""}
                  placeholder="789..."
                  className={classeInput}
                />
              </div>

              <div className="md:col-span-2">
                <label htmlFor="erp-ncm" className={classeLabel}>
                  NCM Fiscal
                </label>
                <input
                  id="erp-ncm"
                  name="codigoNcm"
                  type="text"
                  defaultValue={pecaEmEdicao?.codigoNcm ?? ""}
                  placeholder="8512.20.11"
                  className={classeInput}
                />
              </div>
            </div>

            {/* Bloco 2: Aplicação Veicular & Prateleira */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-[#243955] dark:bg-[#0e1b2d]/60">
              <p className="mb-3 text-xs font-extrabold uppercase tracking-wider text-[#0f294a] dark:text-blue-300">
                Aplicação Veicular e Endereçamento no Galpão
              </p>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
                <div>
                  <label htmlFor="erp-marca" className={classeLabel}>
                    Montadora / Marca
                  </label>
                  <input
                    id="erp-marca"
                    name="marcaCarro"
                    type="text"
                    defaultValue={pecaEmEdicao?.marcaCarro ?? ""}
                    placeholder="Chevrolet, VW, Fiat..."
                    className={classeInput}
                  />
                </div>
                <div className="lg:col-span-2">
                  <label htmlFor="erp-modelo" className={classeLabel}>
                    Modelo / Motorização
                  </label>
                  <input
                    id="erp-modelo"
                    name="modeloVeiculo"
                    type="text"
                    defaultValue={pecaEmEdicao?.modeloVeiculo ?? ""}
                    placeholder="Ex.: Onix 1.0 Turbo / Gol G7"
                    className={classeInput}
                  />
                </div>
                <div>
                  <label htmlFor="erp-ano-ini" className={classeLabel}>
                    Ano Inicial
                  </label>
                  <input
                    id="erp-ano-ini"
                    name="anoInicio"
                    type="number"
                    min={1950}
                    max={2035}
                    defaultValue={pecaEmEdicao?.anoInicio ?? ""}
                    placeholder="2020"
                    className={classeInput}
                  />
                </div>
                <div>
                  <label htmlFor="erp-ano-fim" className={classeLabel}>
                    Ano Final
                  </label>
                  <input
                    id="erp-ano-fim"
                    name="anoFim"
                    type="number"
                    min={1950}
                    max={2035}
                    defaultValue={pecaEmEdicao?.anoFim ?? ""}
                    placeholder="2025"
                    className={classeInput}
                  />
                </div>
                <div>
                  <label htmlFor="erp-prateleira" className={classeLabel}>
                    Prateleira / Box
                  </label>
                  <input
                    id="erp-prateleira"
                    name="localizacaoPrateleira"
                    type="text"
                    defaultValue={pecaEmEdicao?.localizacaoPrateleira ?? ""}
                    placeholder="Ex.: A-02-P3"
                    className={classeInput}
                  />
                </div>
              </div>
            </div>

            {/* Bloco 3: Precificação, Margem & Saldos */}
            <div className="grid gap-4 md:grid-cols-12">
              <div className="md:col-span-2">
                <label htmlFor="erp-custo" className={classeLabel}>
                  Custo Unit. (R$)
                </label>
                <input
                  id="erp-custo"
                  name="custoTexto"
                  type="text"
                  value={custoDigitado}
                  onChange={(e) => setCustoDigitado(e.target.value)}
                  placeholder="185,00"
                  className={classeInput}
                />
              </div>

              <div className="md:col-span-2">
                <label htmlFor="erp-venda" className={classeLabel}>
                  Preço Venda (R$) *
                </label>
                <input
                  id="erp-venda"
                  name="precoVendaTexto"
                  type="text"
                  required
                  value={vendaDigitada}
                  onChange={(e) => setVendaDigitada(e.target.value)}
                  placeholder="320,00"
                  className={classeInput}
                />
              </div>

              <div className="flex flex-col justify-end md:col-span-2">
                <div className="flex min-h-[44px] flex-col justify-center rounded-xl border border-orange-200 bg-orange-50 px-3 py-1.5 dark:border-orange-500/35 dark:bg-orange-500/15">
                  <span className="text-[10px] font-bold uppercase text-orange-800 dark:text-orange-300">
                    Margem Bruta
                  </span>
                  <span className="numero-tabular text-sm font-extrabold text-[#c2410c] dark:text-[#f97316]">
                    {margemEmTempoReal.venda > 0
                      ? `${margemEmTempoReal.margem}% (${formatarCentavosParaReal(margemEmTempoReal.lucroCentavos)})`
                      : "Informe venda"}
                  </span>
                </div>
              </div>

              <div className="md:col-span-2">
                <label htmlFor="erp-saldo" className={classeLabel}>
                  Estoque Físico *
                </label>
                <input
                  id="erp-saldo"
                  name="saldoFisico"
                  type="number"
                  min={0}
                  max={100000}
                  required
                  defaultValue={pecaEmEdicao?.saldoFisico ?? 1}
                  className={classeInput}
                />
              </div>

              <div className="md:col-span-1">
                <label htmlFor="erp-min" className={classeLabel}>
                  Mínimo
                </label>
                <input
                  id="erp-min"
                  name="estoqueMinimo"
                  type="number"
                  min={0}
                  max={10000}
                  defaultValue={pecaEmEdicao?.estoqueMinimo ?? 2}
                  className={classeInput}
                />
              </div>

              <div className="md:col-span-1">
                <label htmlFor="erp-unidade" className={classeLabel}>
                  Unid.
                </label>
                <select
                  id="erp-unidade"
                  name="unidade"
                  defaultValue={pecaEmEdicao?.unidade ?? "UN"}
                  className={classeInput}
                >
                  {UNIDADES_ERP_PECAS.map((u) => (
                    <option key={u.valor} value={u.valor}>
                      {u.valor}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2">
                <label htmlFor="erp-prazo" className={classeLabel}>
                  Entrega (min)
                </label>
                <input
                  id="erp-prazo"
                  name="prazoEntregaMinutos"
                  type="number"
                  min={0}
                  max={43200}
                  defaultValue={pecaEmEdicao?.prazoEntregaMinutos ?? 60}
                  className={classeInput}
                />
              </div>
            </div>

            {/* Bloco 4: Foto & Observações */}
            <div className="grid gap-4 md:grid-cols-12">
              <div className="md:col-span-4">
                <label htmlFor="erp-foto-arquivo" className={classeLabel}>
                  Enviar Foto da Peça (JPG/PNG/WEBP)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="erp-foto-arquivo"
                    name="fotoArquivo"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-[#0f294a] file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-white dark:border-[#2c4364] dark:bg-[#0b1626] dark:text-slate-200 dark:file:bg-[#f97316] dark:file:text-[#0b1626]"
                  />
                </div>
              </div>

              <div className="md:col-span-4">
                <label htmlFor="erp-foto-url" className={classeLabel}>
                  Ou URL HTTPS da Foto
                </label>
                <input
                  id="erp-foto-url"
                  name="fotoUrl"
                  type="url"
                  defaultValue={pecaEmEdicao?.fotoUrl ?? ""}
                  placeholder="https://..."
                  className={classeInput}
                />
              </div>

              <div className="md:col-span-4">
                <label htmlFor="erp-obs" className={classeLabel}>
                  Observações Técnicas / Garantia
                </label>
                <input
                  id="erp-obs"
                  name="observacoes"
                  type="text"
                  defaultValue={pecaEmEdicao?.observacoes ?? ""}
                  placeholder="Ex.: Garantia 90 dias, acompanha conector."
                  className={classeInput}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 pt-4 dark:border-[#243955]">
              <button
                type="button"
                onClick={() => setAbaAtiva("INVENTARIO")}
                className="min-h-[44px] rounded-xl border border-slate-300 px-4 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-[#2c4364] dark:text-slate-200 dark:hover:bg-white/5"
              >
                Voltar ao Inventário
              </button>
              <button
                type="submit"
                disabled={salvandoPeca || lojas.length === 0}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#c2410c] px-5 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#9a3412] disabled:opacity-60 dark:bg-[#f97316] dark:text-[#0b1626] dark:hover:bg-[#fb923c]"
              >
                <Upload className="h-4 w-4" />
                {salvandoPeca
                  ? "Salvando no ERP..."
                  : pecaEmEdicao
                    ? "Salvar Alterações da Peça"
                    : "Cadastrar Peça no ERP"}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* ================================================================== */}
      {/* ABA 3: MOVIMENTAÇÕES DE ESTOQUE (LIVRO-RAZÃO)                      */}
      {/* ================================================================== */}
      {abaAtiva === "MOVIMENTACOES" && (
        <section className="grid gap-5 xl:grid-cols-12">
          {/* Formulário de Lançamento */}
          <div className="superficie-card rounded-2xl p-5 xl:col-span-4">
            <div className="mb-4 flex items-center gap-2">
              <ArrowDownUp className="h-5 w-5 text-[#c2410c] dark:text-[#f97316]" />
              <h2 className="text-base font-extrabold text-[#0f294a] dark:text-white">
                Lançar Movimentação
              </h2>
            </div>

            {estadoMov && (
              <div
                role="status"
                className={`mb-4 flex items-start gap-2 rounded-xl border p-3 text-xs font-semibold ${
                  estadoMov.sucesso
                    ? "border-green-200 bg-green-50 text-green-900 dark:border-green-500/35 dark:bg-green-500/15 dark:text-green-200"
                    : "border-red-200 bg-red-50 text-red-900 dark:border-red-500/35 dark:bg-red-500/15 dark:text-red-200"
                }`}
              >
                {estadoMov.sucesso ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                ) : (
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                )}
                <span>{estadoMov.mensagem}</span>
              </div>
            )}

            {pecas.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Cadastre ao menos uma peça na aba{" "}
                <strong>Ficha Técnica</strong> antes de lançar entradas ou
                saídas.
              </p>
            ) : (
              <form action={acaoRegistrarMov} className="space-y-4">
                <div>
                  <label htmlFor="mov-peca" className={classeLabel}>
                    Peça do Catálogo *
                  </label>
                  <select
                    id="mov-peca"
                    name="pecaId"
                    value={pecaSelecionadaMov?.id ?? ""}
                    onChange={(e) => setPecaMovId(e.target.value)}
                    className={classeInput}
                  >
                    {pecas.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nome} ({p.saldoFisico} fís. / {p.saldoReservado}{" "}
                        res.)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="mov-tipo" className={classeLabel}>
                    Tipo de Operação *
                  </label>
                  <select
                    id="mov-tipo"
                    name="tipo"
                    value={tipoMov}
                    onChange={(e) =>
                      setTipoMov(e.target.value as TipoMovimentacaoEstoque)
                    }
                    className={classeInput}
                  >
                    {TIPOS_MOVIMENTACAO_ERP.map((t) => (
                      <option key={t.valor} value={t.valor}>
                        {t.rotulo}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="mov-qtd" className={classeLabel}>
                      Quantidade *
                    </label>
                    <input
                      id="mov-qtd"
                      name="quantidade"
                      type="number"
                      min={1}
                      max={100000}
                      required
                      value={quantidadeMov}
                      onChange={(e) =>
                        setQuantidadeMov(Math.max(1, Number(e.target.value) || 1))
                      }
                      className={classeInput}
                    />
                  </div>
                  <div>
                    <label htmlFor="mov-ref" className={classeLabel}>
                      NF / Pedido Ref.
                    </label>
                    <input
                      id="mov-ref"
                      name="codigoReferencia"
                      type="text"
                      placeholder="Ex.: NF-4821"
                      className={classeInput}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="mov-motivo" className={classeLabel}>
                    Motivo / Histórico *
                  </label>
                  <input
                    id="mov-motivo"
                    name="motivo"
                    type="text"
                    required
                    placeholder="Ex.: Compra fornecedor, Venda WhatsApp, Balanço..."
                    className={classeInput}
                  />
                </div>

                {/* Simulação em Tempo Real */}
                {pecaSelecionadaMov && simulacaoMov && (
                  <div
                    className={`rounded-xl border p-3 text-xs ${
                      simulacaoMov.valido
                        ? "border-blue-200 bg-blue-50 text-blue-950 dark:border-blue-500/35 dark:bg-blue-500/15 dark:text-blue-100"
                        : "border-red-200 bg-red-50 text-red-900 dark:border-red-500/35 dark:bg-red-500/15 dark:text-red-200"
                    }`}
                  >
                    {simulacaoMov.valido ? (
                      <>
                        <p className="font-bold">Previsão após lançamento:</p>
                        <p className="numero-tabular mt-1">
                          Físico:{" "}
                          <strong>
                            {pecaSelecionadaMov.saldoFisico} →{" "}
                            {simulacaoMov.novoSaldo}
                          </strong>{" "}
                          • Reservado:{" "}
                          <strong>{simulacaoMov.novoReservado}</strong> •
                          Disponível:{" "}
                          <strong>
                            {calcularSaldoDisponivelPeca(
                              simulacaoMov.novoSaldo,
                              simulacaoMov.novoReservado
                            )}
                          </strong>
                        </p>
                      </>
                    ) : (
                      <p className="font-bold">{simulacaoMov.erro}</p>
                    )}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={
                    salvandoMov ||
                    migracaoPendente ||
                    !simulacaoMov?.valido
                  }
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#c2410c] px-4 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#9a3412] disabled:opacity-50 dark:bg-[#f97316] dark:text-[#0b1626] dark:hover:bg-[#fb923c]"
                >
                  <ArrowDownUp className="h-4 w-4" />
                  {salvandoMov
                    ? "Registrando no Livro-Razão..."
                    : "Confirmar Movimentação"}
                </button>
              </form>
            )}
          </div>

          {/* Livro-Razão Cronológico */}
          <div className="superficie-card rounded-2xl p-5 xl:col-span-8">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ClipboardList className="h-5 w-5 text-[#0f294a] dark:text-blue-300" />
                <h2 className="text-base font-extrabold text-[#0f294a] dark:text-white">
                  Histórico Auditável de Movimentações
                </h2>
              </div>
              <span className="numero-tabular text-xs font-semibold text-slate-500 dark:text-slate-400">
                Últimos {movimentacoes.length} lançamentos
              </span>
            </div>

            {movimentacoes.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500 dark:border-[#243955] dark:text-slate-400">
                Nenhuma movimentação registrada ainda. Toda entrada, venda,
                reserva ou ajuste aparece aqui com saldo anterior, saldo novo e
                responsável.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-600 dark:border-[#243955] dark:bg-[#0e1b2d] dark:text-slate-300">
                    <tr>
                      <th className="px-3 py-2.5 font-bold">Data</th>
                      <th className="px-3 py-2.5 font-bold">Operação</th>
                      <th className="px-3 py-2.5 font-bold">Peça / Loja</th>
                      <th className="px-3 py-2.5 font-bold">Saldo</th>
                      <th className="px-3 py-2.5 font-bold">Motivo / Ref.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700 dark:divide-[#243955]/70 dark:text-slate-200">
                    {movimentacoes.map((mov) => {
                      const metaTipo = TIPOS_MOVIMENTACAO_ERP.find(
                        (t) => t.valor === mov.tipo
                      );
                      return (
                        <tr key={mov.id}>
                          <td className="numero-tabular whitespace-nowrap px-3 py-2.5 text-[11px] text-slate-500 dark:text-slate-400">
                            {formatarDataHoraBr(mov.criadoEm)}
                          </td>
                          <td className="px-3 py-2.5">
                            <span
                              className={`inline-flex rounded-lg border px-2 py-0.5 text-[10px] font-bold ${
                                metaTipo?.corBadge ??
                                "border-slate-200 bg-slate-50 text-slate-700"
                              }`}
                            >
                              {metaTipo?.rotulo ?? mov.tipo}
                            </span>
                          </td>
                          <td className="px-3 py-2.5">
                            <p className="font-bold text-[#0f294a] dark:text-white">
                              {mov.nomePeca}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              {mov.nomeLoja}
                              {mov.skuPeca ? ` • SKU: ${mov.skuPeca}` : ""}
                            </p>
                          </td>
                          <td className="numero-tabular whitespace-nowrap px-3 py-2.5 font-bold">
                            <span className="text-slate-500 dark:text-slate-400">
                              {mov.saldoAnterior} →
                            </span>{" "}
                            <span className="text-[#0f294a] dark:text-white">
                              {mov.saldoNovo}
                            </span>{" "}
                            <span className="text-[11px] font-semibold text-slate-500">
                              (qtd {mov.quantidade})
                            </span>
                          </td>
                          <td className="px-3 py-2.5">
                            <p className="text-slate-700 dark:text-slate-200">
                              {mov.motivo}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              {mov.codigoReferencia
                                ? `Ref: ${mov.codigoReferencia} • `
                                : ""}
                              {mov.responsavelEmail ?? "Sistema"}
                            </p>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
