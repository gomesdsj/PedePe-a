"use client";

import { useActionState, useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Flag,
  GitBranch,
  Loader2,
  MessageCircle,
  Paperclip,
  Plus,
  RefreshCw,
  Save,
  Send,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  DEFINICAO_FLUXO_BOT_PADRAO,
  METADADOS_TIPO_ETAPA,
  MODELOS_FLUXO_BOT,
  VARIAVEIS_DISPONIVEIS_BOT,
  avancarEtapaFluxoBot,
  obterMensagemInicialFluxoBot,
  type DefinicaoFluxoBot,
  type EtapaFluxoBot,
  type TipoEtapaBot,
} from "@/lib/fluxos/motorFluxoBot";
import {
  LIMITE_BOTOES_META,
  LIMITE_CARACTERES_BOTAO_META,
} from "@/lib/fluxos/validacoesFluxoLojista";
import {
  salvarFluxoInternoLojistaAdmin,
  type ResultadoSalvarFluxo,
} from "@/lib/fluxos/acoesFluxoLojista";

export interface AfiliadoComFluxoBot {
  id: string;
  nome: string;
  cidade: string;
  chavePix: string | null;
  nomeFluxo: string;
  consultarCatalogoAutomatico: boolean;
  ativo: boolean;
  definicaoFluxo: DefinicaoFluxoBot | null;
}

interface MensagemSimulacao {
  id: string;
  autor: "CLIENTE" | "BOT";
  texto: string;
  horario: string;
  botoes?: string[];
}

function clonarDefinicao(definicao: DefinicaoFluxoBot): DefinicaoFluxoBot {
  return JSON.parse(JSON.stringify(definicao)) as DefinicaoFluxoBot;
}

function formatarNegritoWhatsapp(texto: string) {
  const partes = texto.split(/(\*[^*]+\*)/g);
  return partes.map((parte, idx) => {
    if (parte.startsWith("*") && parte.endsWith("*") && parte.length > 2) {
      return (
        <strong key={idx} className="font-bold text-white">
          {parte.slice(1, -1)}
        </strong>
      );
    }
    return <span key={idx}>{parte}</span>;
  });
}

function horaCurtaAgora(): string {
  return new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date());
}

export function ConstrutorFluxoLojista({
  afiliados,
}: {
  afiliados: AfiliadoComFluxoBot[];
}) {
  const primeiraLoja = afiliados[0];

  const [afiliadoId, setAfiliadoId] = useState(primeiraLoja?.id ?? "");
  const [nomeFluxo, setNomeFluxo] = useState(
    primeiraLoja?.nomeFluxo ?? "Autopeça Rápida"
  );
  const [consultarCatalogo, setConsultarCatalogo] = useState(
    primeiraLoja?.consultarCatalogoAutomatico ?? true
  );
  const [ativo, setAtivo] = useState(primeiraLoja?.ativo ?? true);
  const [definicao, setDefinicao] = useState<DefinicaoFluxoBot>(() =>
    clonarDefinicao(primeiraLoja?.definicaoFluxo ?? DEFINICAO_FLUXO_BOT_PADRAO)
  );
  const [etapaExpandidaId, setEtapaExpandidaId] = useState<string>(
    (primeiraLoja?.definicaoFluxo ?? DEFINICAO_FLUXO_BOT_PADRAO).etapaInicialId
  );
  const [abaMobile, setAbaMobile] = useState<"FLUXO" | "TESTE">("FLUXO");

  // Estado do Simulador Clicável Ao Vivo
  const lojaAtual = afiliados.find((a) => a.id === afiliadoId);
  const variaveisLoja = {
    loja: lojaAtual?.nome ?? "AutoPeças Sul Criciúma",
    chave_pix: lojaAtual?.chavePix ?? "financeiro@suautopeca.com.br",
  };

  const criarChatInicial = (def: DefinicaoFluxoBot) => {
    const inicial = obterMensagemInicialFluxoBot(def, variaveisLoja);
    return {
      etapaId: inicial.etapa.id,
      encerrado:
        inicial.botoes.length === 0 && !inicial.etapa.aguardarEntradaLivre,
      mensagens: [
        {
          id: `init-${Date.now()}`,
          autor: "BOT" as const,
          texto: inicial.texto,
          horario: horaCurtaAgora(),
          botoes: inicial.botoes,
        },
      ],
    };
  };

  const [etapaSimuladorId, setEtapaSimuladorId] = useState<string>(
    () => criarChatInicial(definicao).etapaId
  );
  const [simuladorEncerrado, setSimuladorEncerrado] = useState<boolean>(false);
  const [mensagensSimulador, setMensagensSimulador] = useState<
    MensagemSimulacao[]
  >(() => criarChatInicial(definicao).mensagens);
  const [entradaTeste, setEntradaTeste] = useState("");
  const refChatSimulador = useRef<HTMLDivElement>(null);

  const [estadoSalvar, acaoSalvar, salvando] = useActionState<
    ResultadoSalvarFluxo | null,
    FormData
  >(salvarFluxoInternoLojistaAdmin, null);

  useEffect(() => {
    const el = refChatSimulador.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [mensagensSimulador.length, abaMobile]);

  function reiniciarSimulador(novaDefinicao = definicao) {
    const inicio = criarChatInicial(novaDefinicao);
    setEtapaSimuladorId(inicio.etapaId);
    setSimuladorEncerrado(inicio.encerrado);
    setMensagensSimulador(inicio.mensagens);
  }

  function trocarLoja(novoId: string) {
    setAfiliadoId(novoId);
    const loja = afiliados.find((a) => a.id === novoId);
    const novaDef = clonarDefinicao(
      loja?.definicaoFluxo ?? DEFINICAO_FLUXO_BOT_PADRAO
    );
    setNomeFluxo(loja?.nomeFluxo ?? "Autopeça Rápida");
    setConsultarCatalogo(loja?.consultarCatalogoAutomatico ?? true);
    setAtivo(loja?.ativo ?? true);
    setDefinicao(novaDef);
    setEtapaExpandidaId(novaDef.etapaInicialId);
    reiniciarSimulador(novaDef);
  }

  function aplicarModeloPronto(modeloId: string) {
    const modelo = MODELOS_FLUXO_BOT.find((m) => m.id === modeloId);
    if (!modelo) return;
    const copia = clonarDefinicao(modelo.definicao);
    setNomeFluxo(modelo.nome);
    setDefinicao(copia);
    setEtapaExpandidaId(copia.etapaInicialId);
    reiniciarSimulador(copia);
  }

  function atualizarEtapa(
    etapaId: string,
    atualizador: (etapa: EtapaFluxoBot) => EtapaFluxoBot
  ) {
    setDefinicao((anterior) => ({
      ...anterior,
      etapas: anterior.etapas.map((e) =>
        e.id === etapaId ? atualizador(e) : e
      ),
    }));
  }

  function adicionarNovaEtapa() {
    if (definicao.etapas.length >= 12) return;
    const novoId = `etapa-${Date.now()}`;
    const novaEtapa: EtapaFluxoBot = {
      id: novoId,
      titulo: `Nova Etapa ${definicao.etapas.length + 1}`,
      tipo: "CONFIRMACAO_OFERTA",
      mensagem:
        "Olá! Atualização sobre *{{peca}}* na *{{loja}}*: confirme abaixo como deseja prosseguir.",
      aguardarEntradaLivre: false,
      proximaEtapaAutomaticaId: null,
      botoes: [
        {
          id: `btn-${Date.now()}`,
          rotulo: "Continuar",
          proximaEtapaId: null,
        },
      ],
    };
    setDefinicao((anterior) => ({
      ...anterior,
      etapas: [...anterior.etapas, novaEtapa],
    }));
    setEtapaExpandidaId(novoId);
  }

  function moverEtapa(indice: number, direcao: -1 | 1) {
    const novoIndice = indice + direcao;
    if (novoIndice < 0 || novoIndice >= definicao.etapas.length) return;
    setDefinicao((anterior) => {
      const lista = [...anterior.etapas];
      const [item] = lista.splice(indice, 1);
      lista.splice(novoIndice, 0, item);
      return { ...anterior, etapas: lista };
    });
  }

  function removerEtapa(etapaId: string) {
    if (definicao.etapas.length <= 1) return;
    setDefinicao((anterior) => {
      const restantes = anterior.etapas
        .filter((e) => e.id !== etapaId)
        .map((e) => ({
          ...e,
          proximaEtapaAutomaticaId:
            e.proximaEtapaAutomaticaId === etapaId
              ? null
              : e.proximaEtapaAutomaticaId,
          botoes: e.botoes.map((b) => ({
            ...b,
            proximaEtapaId: b.proximaEtapaId === etapaId ? null : b.proximaEtapaId,
          })),
        }));
      const novaInicial =
        anterior.etapaInicialId === etapaId
          ? restantes[0].id
          : anterior.etapaInicialId;
      return {
        ...anterior,
        etapaInicialId: novaInicial,
        etapas: restantes,
      };
    });
  }

  function adicionarBotaoNaEtapa(etapaId: string) {
    atualizarEtapa(etapaId, (etapa) => {
      if (etapa.botoes.length >= LIMITE_BOTOES_META) return etapa;
      return {
        ...etapa,
        botoes: [
          ...etapa.botoes,
          {
            id: `btn-${Date.now()}-${etapa.botoes.length}`,
            rotulo: `Opção ${etapa.botoes.length + 1}`,
            proximaEtapaId: null,
          },
        ],
      };
    });
  }

  function inserirVariavelNaMensagem(etapaId: string, token: string) {
    atualizarEtapa(etapaId, (etapa) => ({
      ...etapa,
      mensagem: etapa.mensagem.endsWith(" ")
        ? `${etapa.mensagem}${token}`
        : `${etapa.mensagem} ${token}`,
    }));
  }

  function enviarNoSimulador(texto: string) {
    const limpo = texto.trim();
    if (!limpo) return;
    const agora = horaCurtaAgora();

    const passo = avancarEtapaFluxoBot(
      definicao,
      etapaSimuladorId,
      limpo,
      variaveisLoja
    );

    const msgCliente: MensagemSimulacao = {
      id: `cli-${Date.now()}`,
      autor: "CLIENTE",
      texto: limpo,
      horario: agora,
    };

    const msgBot: MensagemSimulacao = {
      id: `bot-${Date.now() + 1}`,
      autor: "BOT",
      texto: passo.mensagemBotRenderizada,
      horario: agora,
      botoes: passo.botoesProximos,
    };

    setMensagensSimulador((anterior) => [...anterior, msgCliente, msgBot]);
    if (passo.proximaEtapa) {
      setEtapaSimuladorId(passo.proximaEtapa.id);
    }
    setSimuladorEncerrado(passo.fluxoEncerrado);
  }

  function lidarEnvioSimulador(evento: FormEvent) {
    evento.preventDefault();
    if (!entradaTeste.trim()) return;
    const valor = entradaTeste;
    setEntradaTeste("");
    enviarNoSimulador(valor);
  }

  const etapaAtualSimulador = definicao.etapas.find(
    (e) => e.id === etapaSimuladorId
  );

  const obterRotuloDestino = (idDestino: string | null) => {
    if (!idDestino) return "Finalizar fluxo";
    const idx = definicao.etapas.findIndex((e) => e.id === idDestino);
    if (idx === -1) return "Finalizar fluxo";
    return `Etapa ${idx + 1}: ${definicao.etapas[idx].titulo}`;
  };

  return (
    <div className="space-y-5">
      {/* Barra Superior: Escolha da Loja + Salvar + Modelos 1-Clique */}
      <form
        action={acaoSalvar}
        className="space-y-4 rounded-3xl border border-white/10 bg-[#121923] p-4 sm:p-5"
      >
        <input
          type="hidden"
          name="definicaoFluxoJson"
          value={JSON.stringify(definicao)}
        />

        <div className="grid gap-3 md:grid-cols-12 md:items-end">
          <div className="md:col-span-4">
            <label
              htmlFor="seletor-loja-bot"
              className="block text-xs font-semibold text-slate-300"
            >
              Loja / CDV
            </label>
            <select
              id="seletor-loja-bot"
              name="afiliadoId"
              required
              value={afiliadoId}
              onChange={(e) => trocarLoja(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#090d12] px-3.5 text-base text-white focus:border-emerald-400 focus:outline-none sm:text-sm"
            >
              {afiliados.length === 0 ? (
                <option value="">Cadastre uma loja em Lojas e CDVs...</option>
              ) : (
                afiliados.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.nome} — {a.cidade}
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="md:col-span-4">
            <label
              htmlFor="nome-fluxo-bot"
              className="block text-xs font-semibold text-slate-300"
            >
              Nome do Fluxo
            </label>
            <input
              id="nome-fluxo-bot"
              name="nomeFluxo"
              type="text"
              required
              value={nomeFluxo}
              onChange={(e) => setNomeFluxo(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#090d12] px-3.5 text-base text-white focus:border-emerald-400 focus:outline-none sm:text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 md:col-span-4 md:justify-end">
            <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 text-xs font-semibold text-slate-200">
              <input
                type="checkbox"
                name="consultarCatalogoAutomatico"
                checked={consultarCatalogo}
                onChange={(e) => setConsultarCatalogo(e.target.checked)}
                className="accent-emerald-500"
              />
              Usar CSV/API
            </label>
            <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 text-xs font-semibold text-slate-200">
              <input
                type="checkbox"
                name="ativo"
                checked={ativo}
                onChange={(e) => setAtivo(e.target.checked)}
                className="accent-emerald-500"
              />
              Ativo
            </label>
            <button
              type="submit"
              disabled={salvando || afiliados.length === 0}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 text-xs font-extrabold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50 sm:flex-none"
            >
              {salvando ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Salvando...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  Salvar Fluxo
                </>
              )}
            </button>
          </div>
        </div>

        {estadoSalvar && (
          <div
            role="status"
            className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
              estadoSalvar.sucesso
                ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-200"
                : "border-rose-500/35 bg-rose-500/10 text-rose-200"
            }`}
          >
            {estadoSalvar.sucesso && (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            )}
            <span>{estadoSalvar.mensagem}</span>
          </div>
        )}

        {/* Modelos Prontos em 1 Clique */}
        <div className="border-t border-white/10 pt-3.5">
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            <Sparkles className="h-3.5 w-3.5 text-amber-300" />
            Comece simples com 1 clique (Modelos Prontos ajustáveis)
          </p>
          <div className="mt-2.5 grid gap-2 sm:grid-cols-3">
            {MODELOS_FLUXO_BOT.map((modelo) => (
              <button
                key={modelo.id}
                type="button"
                onClick={() => aplicarModeloPronto(modelo.id)}
                className="rounded-2xl border border-white/10 bg-[#090d12] p-3 text-left transition hover:border-emerald-400/40 hover:bg-white/[0.03] active:scale-[0.99]"
              >
                <p className="text-xs font-extrabold text-white">
                  {modelo.nome}
                </p>
                <p className="mt-0.5 text-[11px] leading-snug text-slate-400">
                  {modelo.descricaoCurta}
                </p>
              </button>
            ))}
          </div>
        </div>
      </form>

      {/* Alternador Mobile: Montar Fluxo vs Testar Bot */}
      <div className="grid grid-cols-2 gap-2 rounded-2xl border border-white/10 bg-[#121923] p-1.5 xl:hidden">
        <button
          type="button"
          onClick={() => setAbaMobile("FLUXO")}
          className={`min-h-[42px] rounded-xl text-xs font-extrabold transition ${
            abaMobile === "FLUXO"
              ? "bg-emerald-500 text-slate-950"
              : "text-slate-300"
          }`}
        >
          1. Montar Fluxo ({definicao.etapas.length})
        </button>
        <button
          type="button"
          onClick={() => {
            reiniciarSimulador();
            setAbaMobile("TESTE");
          }}
          className={`min-h-[42px] rounded-xl text-xs font-extrabold transition ${
            abaMobile === "TESTE"
              ? "bg-amber-400 text-slate-950"
              : "text-slate-300"
          }`}
        >
          2. Testar Bot no WhatsApp
        </button>
      </div>

      {/* Área Principal: Blocos Conectados (Esquerda) + Simulador Clicável (Direita) */}
      <div className="grid gap-6 xl:grid-cols-12">
        {/* COLUNA ESQUERDA: FLUXO VISUAL DE BLOCOS */}
        <section
          aria-label="Blocos do fluxo do bot"
          className={`${
            abaMobile === "FLUXO" ? "block" : "hidden"
          } space-y-2 xl:col-span-7 xl:block`}
        >
          {definicao.etapas.map((etapa, indice) => {
            const meta = METADADOS_TIPO_ETAPA[etapa.tipo];
            const expandida = etapaExpandidaId === etapa.id;
            const ehInicial = definicao.etapaInicialId === etapa.id;
            const ativaNoSimulador =
              !simuladorEncerrado && etapaSimuladorId === etapa.id;

            return (
              <div key={etapa.id} className="relative">
                {/* Seta conectora entre blocos */}
                {indice > 0 && (
                  <div className="flex justify-center py-1">
                    <div className="flex flex-col items-center text-slate-600">
                      <span className="h-3 w-px bg-white/15" />
                      <ChevronDown className="-mt-1 h-4 w-4 text-emerald-500/60" />
                    </div>
                  </div>
                )}

                <div
                  className={`overflow-hidden rounded-2xl border transition ${
                    ativaNoSimulador
                      ? "border-emerald-400/60 bg-[#121c26] ring-1 ring-emerald-400/25"
                      : expandida
                        ? "border-white/25 bg-[#121923]"
                        : "border-white/10 bg-[#121923]/85 hover:border-white/20"
                  }`}
                >
                  {/* Cabeçalho Clicável do Bloco */}
                  <div className="flex items-center justify-between gap-2 p-3.5 sm:p-4">
                    <button
                      type="button"
                      onClick={() =>
                        setEtapaExpandidaId(expandida ? "" : etapa.id)
                      }
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-black ${
                          ehInicial
                            ? "bg-emerald-500 text-slate-950"
                            : "bg-white/10 text-slate-200"
                        }`}
                      >
                        {indice + 1}
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-sm font-extrabold text-white">
                            {etapa.titulo}
                          </span>
                          <span
                            className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${meta.corBadge}`}
                          >
                            {meta.rotulo}
                          </span>
                          {ehInicial && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                              <Flag className="h-2.5 w-2.5" />
                              Início
                            </span>
                          )}
                          {ativaNoSimulador && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-400/20 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
                              ● Ativa no teste
                            </span>
                          )}
                        </div>

                        {/* Resumo das conexões do bloco */}
                        <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px] text-slate-400">
                          {etapa.botoes.length > 0 ? (
                            etapa.botoes.map((b) => (
                              <span
                                key={b.id}
                                className="inline-flex items-center gap-1 rounded-lg bg-[#090d12] px-2 py-0.5 text-[10px] text-slate-300"
                              >
                                <strong className="text-emerald-300">
                                  {b.rotulo}
                                </strong>
                                <ArrowRight className="h-2.5 w-2.5 text-slate-500" />
                                <span className="max-w-[130px] truncate">
                                  {obterRotuloDestino(b.proximaEtapaId)}
                                </span>
                              </span>
                            ))
                          ) : etapa.aguardarEntradaLivre ? (
                            <span className="text-[11px] text-sky-300">
                              Aguarda foto/comprovante →{" "}
                              {obterRotuloDestino(
                                etapa.proximaEtapaAutomaticaId
                              )}
                            </span>
                          ) : (
                            <span className="text-[11px] text-slate-500">
                              Etapa final do fluxo
                            </span>
                          )}
                        </div>
                      </div>

                      {expandida ? (
                        <ChevronUp className="h-4 w-4 shrink-0 text-slate-400" />
                      ) : (
                        <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
                      )}
                    </button>

                    {/* Botões rápidos de ordem */}
                    <div className="hidden items-center gap-1 sm:flex">
                      <button
                        type="button"
                        disabled={indice === 0}
                        onClick={() => moverEtapa(indice, -1)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#090d12] text-slate-300 hover:text-white disabled:opacity-30"
                        aria-label="Mover etapa para cima"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={indice === definicao.etapas.length - 1}
                        onClick={() => moverEtapa(indice, 1)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#090d12] text-slate-300 hover:text-white disabled:opacity-30"
                        aria-label="Mover etapa para baixo"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Corpo Editável da Etapa */}
                  {expandida && (
                    <div className="space-y-4 border-t border-white/10 bg-[#0d131b] p-4">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-300">
                            Título da Etapa
                          </label>
                          <input
                            type="text"
                            value={etapa.titulo}
                            onChange={(e) =>
                              atualizarEtapa(etapa.id, (atual) => ({
                                ...atual,
                                titulo: e.target.value,
                              }))
                            }
                            className="mt-1 min-h-[42px] w-full rounded-xl border border-white/15 bg-[#090d12] px-3 text-base text-white focus:border-emerald-400 focus:outline-none sm:text-xs"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-slate-300">
                            Função da Etapa
                          </label>
                          <select
                            value={etapa.tipo}
                            onChange={(e) =>
                              atualizarEtapa(etapa.id, (atual) => ({
                                ...atual,
                                tipo: e.target.value as TipoEtapaBot,
                              }))
                            }
                            className="mt-1 min-h-[42px] w-full rounded-xl border border-white/15 bg-[#090d12] px-3 text-base text-white focus:border-emerald-400 focus:outline-none sm:text-xs"
                          >
                            {(
                              Object.entries(METADADOS_TIPO_ETAPA) as Array<
                                [
                                  TipoEtapaBot,
                                  (typeof METADADOS_TIPO_ETAPA)[TipoEtapaBot],
                                ]
                              >
                            ).map(([chave, info]) => (
                              <option key={chave} value={chave}>
                                {info.rotulo} — {info.descricao}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {/* Mensagem + Pílulas Clicáveis de Variáveis */}
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-1">
                          <label className="text-[11px] font-semibold text-slate-300">
                            Mensagem que o bot envia no WhatsApp
                          </label>
                          <span className="text-[10px] text-slate-500">
                            Use *palavra* para negrito
                          </span>
                        </div>
                        <textarea
                          rows={3}
                          value={etapa.mensagem}
                          onChange={(e) =>
                            atualizarEtapa(etapa.id, (atual) => ({
                              ...atual,
                              mensagem: e.target.value,
                            }))
                          }
                          className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#090d12] p-3 text-base text-white focus:border-emerald-400 focus:outline-none sm:text-xs"
                        />
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {VARIAVEIS_DISPONIVEIS_BOT.map((v) => (
                            <button
                              key={v.token}
                              type="button"
                              onClick={() =>
                                inserirVariavelNaMensagem(etapa.id, v.token)
                              }
                              className="rounded-lg border border-white/10 bg-white/[0.04] px-2 py-1 text-[10px] font-bold text-slate-200 transition hover:border-emerald-400/40 hover:text-emerald-300"
                            >
                              {v.rotulo}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Regra de Aguardar Foto / Comprovante / Texto */}
                      <div className="space-y-2.5 rounded-xl border border-white/10 bg-[#090d12] p-3">
                        <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-200">
                          <input
                            type="checkbox"
                            checked={etapa.aguardarEntradaLivre}
                            onChange={(e) =>
                              atualizarEtapa(etapa.id, (atual) => ({
                                ...atual,
                                aguardarEntradaLivre: e.target.checked,
                              }))
                            }
                            className="accent-emerald-500"
                          />
                          Aguardar cliente enviar foto, chassi ou comprovante Pix
                        </label>

                        {etapa.aguardarEntradaLivre && (
                          <div>
                            <label className="block text-[11px] text-slate-400">
                              Quando o cliente enviar, avançar automaticamente
                              para:
                            </label>
                            <select
                              value={etapa.proximaEtapaAutomaticaId ?? ""}
                              onChange={(e) =>
                                atualizarEtapa(etapa.id, (atual) => ({
                                  ...atual,
                                  proximaEtapaAutomaticaId:
                                    e.target.value || null,
                                }))
                              }
                              className="mt-1 min-h-[40px] w-full rounded-lg border border-white/15 bg-[#121923] px-3 text-base text-white focus:border-emerald-400 focus:outline-none sm:text-xs"
                            >
                              <option value="">Encerrar fluxo</option>
                              {definicao.etapas.map((dest, idxDest) => (
                                <option key={dest.id} value={dest.id}>
                                  Etapa {idxDest + 1}: {dest.titulo}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}
                      </div>

                      {/* Botões Clicáveis e Destinos */}
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold text-slate-300">
                            Botões para o cliente clicar (máx.{" "}
                            {LIMITE_BOTOES_META} • regra Meta)
                          </span>
                          {etapa.botoes.length < LIMITE_BOTOES_META && (
                            <button
                              type="button"
                              onClick={() => adicionarBotaoNaEtapa(etapa.id)}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-300 hover:bg-emerald-500/25"
                            >
                              <Plus className="h-3 w-3" />
                              Adicionar botão
                            </button>
                          )}
                        </div>

                        {etapa.botoes.length === 0 ? (
                          <p className="text-[11px] text-slate-500">
                            Nenhum botão nesta etapa (ideal para mensagens finais
                            de despacho).
                          </p>
                        ) : (
                          <div className="space-y-2">
                            {etapa.botoes.map((botao, idxBotao) => {
                              const excedeu =
                                botao.rotulo.length >
                                LIMITE_CARACTERES_BOTAO_META;
                              return (
                                <div
                                  key={botao.id}
                                  className="grid gap-2 rounded-xl border border-white/10 bg-[#090d12] p-2.5 sm:grid-cols-12 sm:items-center"
                                >
                                  <div className="sm:col-span-5">
                                    <input
                                      type="text"
                                      maxLength={24}
                                      value={botao.rotulo}
                                      onChange={(e) =>
                                        atualizarEtapa(etapa.id, (atual) => ({
                                          ...atual,
                                          botoes: atual.botoes.map((b, i) =>
                                            i === idxBotao
                                              ? { ...b, rotulo: e.target.value }
                                              : b
                                          ),
                                        }))
                                      }
                                      placeholder="Texto do botão"
                                      className={`min-h-[38px] w-full rounded-lg border bg-[#121923] px-2.5 text-base text-white focus:outline-none sm:text-xs ${
                                        excedeu
                                          ? "border-rose-500 text-rose-200"
                                          : "border-white/15 focus:border-emerald-400"
                                      }`}
                                    />
                                    <span
                                      className={`mt-0.5 block text-right text-[10px] ${
                                        excedeu
                                          ? "font-bold text-rose-400"
                                          : "text-slate-500"
                                      }`}
                                    >
                                      {botao.rotulo.length}/
                                      {LIMITE_CARACTERES_BOTAO_META}
                                    </span>
                                  </div>

                                  <div className="sm:col-span-6">
                                    <select
                                      value={botao.proximaEtapaId ?? ""}
                                      onChange={(e) =>
                                        atualizarEtapa(etapa.id, (atual) => ({
                                          ...atual,
                                          botoes: atual.botoes.map((b, i) =>
                                            i === idxBotao
                                              ? {
                                                  ...b,
                                                  proximaEtapaId:
                                                    e.target.value || null,
                                                }
                                              : b
                                          ),
                                        }))
                                      }
                                      className="min-h-[38px] w-full rounded-lg border border-white/15 bg-[#121923] px-2.5 text-base text-slate-200 focus:border-emerald-400 focus:outline-none sm:text-xs"
                                    >
                                      <option value="">→ Encerrar fluxo</option>
                                      {definicao.etapas.map((dest, idxDest) => (
                                        <option key={dest.id} value={dest.id}>
                                          → Etapa {idxDest + 1}: {dest.titulo}
                                        </option>
                                      ))}
                                    </select>
                                  </div>

                                  <div className="flex justify-end sm:col-span-1">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        atualizarEtapa(etapa.id, (atual) => ({
                                          ...atual,
                                          botoes: atual.botoes.filter(
                                            (_, i) => i !== idxBotao
                                          ),
                                        }))
                                      }
                                      aria-label="Remover botão"
                                      className="flex h-8 w-8 items-center justify-center rounded-lg text-rose-300 hover:bg-rose-500/15"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* Rodapé da Etapa */}
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
                        <div className="flex items-center gap-2">
                          {!ehInicial && (
                            <button
                              type="button"
                              onClick={() =>
                                setDefinicao((ant) => ({
                                  ...ant,
                                  etapaInicialId: etapa.id,
                                }))
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-bold text-emerald-300 hover:bg-emerald-500/20"
                            >
                              <Flag className="h-3 w-3" />
                              Definir como início
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              reiniciarSimulador();
                              setAbaMobile("TESTE");
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-bold text-slate-200 hover:bg-white/10"
                          >
                            <RefreshCw className="h-3 w-3" />
                            Atualizar teste
                          </button>
                        </div>

                        {definicao.etapas.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removerEtapa(etapa.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-500/25 bg-rose-500/10 px-2.5 py-1.5 text-[11px] font-bold text-rose-300 hover:bg-rose-500/20"
                          >
                            <Trash2 className="h-3 w-3" />
                            Remover etapa
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {/* Botão + Nova Etapa */}
          <div className="pt-3">
            <button
              type="button"
              disabled={definicao.etapas.length >= 12}
              onClick={adicionarNovaEtapa}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-emerald-500/40 bg-emerald-500/5 text-xs font-extrabold text-emerald-300 transition hover:bg-emerald-500/10 disabled:opacity-40"
            >
              <Plus className="h-4 w-4" />
              Adicionar Nova Etapa ao Fluxo ({definicao.etapas.length}/12)
            </button>
          </div>
        </section>

        {/* COLUNA DIREITA: SIMULADOR WHATSAPP AO VIVO EXECUTANDO O FLUXO */}
        <section
          aria-label="Simulador clicável do fluxo do bot"
          className={`${
            abaMobile === "TESTE" ? "block" : "hidden"
          } xl:col-span-5 xl:block`}
        >
          <div className="flex h-[calc(100dvh-13.5rem)] min-h-[480px] flex-col overflow-hidden rounded-3xl border border-white/15 bg-[#111b21] shadow-2xl xl:sticky xl:top-6 xl:h-[calc(100dvh-8rem)]">
            {/* Topo WhatsApp */}
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-[#202c33] px-4 py-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#00a884]/20 text-[#00a884]">
                  <MessageCircle className="h-5 w-5" />
                </span>
                <div className="min-w-0 leading-tight">
                  <p className="truncate text-xs font-extrabold text-white">
                    Teste Real do Bot ({variaveisLoja.loja})
                  </p>
                  <p className="truncate text-[11px] text-emerald-300">
                    <GitBranch className="mr-1 inline h-3 w-3" />
                    {simuladorEncerrado
                      ? "Fluxo finalizado"
                      : `Etapa atual: ${etapaAtualSimulador?.titulo ?? "Início"}`}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => reiniciarSimulador()}
                className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-white/15 bg-[#111b21] px-2.5 text-[11px] font-bold text-slate-200 hover:bg-[#2a3942]"
              >
                <RefreshCw className="h-3 w-3" />
                Reiniciar
              </button>
            </div>

            {/* Mensagens com rolagem interna */}
            <div
              ref={refChatSimulador}
              className="fundo-whatsapp-dark min-h-0 flex-1 space-y-2.5 overflow-y-auto px-3.5 py-4"
            >
              {mensagensSimulador.map((msg) => {
                const ehCliente = msg.autor === "CLIENTE";
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${
                      ehCliente ? "items-end" : "items-start"
                    }`}
                  >
                    <div
                      className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed shadow-sm ${
                        ehCliente
                          ? "rounded-tr-xs bg-[#005c4b] text-[#e9edef]"
                          : "rounded-tl-xs bg-[#202c33] text-[#e9edef]"
                      }`}
                    >
                      <p className="whitespace-pre-line break-words">
                        {formatarNegritoWhatsapp(msg.texto)}
                      </p>
                      <div className="mt-1 flex items-center justify-end gap-1 text-[10px] text-slate-300/75">
                        <span>{msg.horario}</span>
                        {ehCliente && (
                          <span className="font-bold text-sky-400">✓✓</span>
                        )}
                      </div>
                    </div>

                    {msg.botoes && msg.botoes.length > 0 && (
                      <div className="mt-1.5 flex w-full max-w-[90%] flex-col gap-1.5">
                        {msg.botoes.map((botao) => (
                          <button
                            key={botao}
                            type="button"
                            onClick={() => enviarNoSimulador(botao)}
                            className="min-h-[38px] rounded-xl border border-white/10 bg-[#202c33] px-3 py-2 text-center text-xs font-bold text-[#00a884] shadow-sm transition hover:bg-[#2a3942] active:scale-[0.98]"
                          >
                            {botao}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Atalho rápido se a etapa espera foto/comprovante */}
            {!simuladorEncerrado && etapaAtualSimulador?.aguardarEntradaLivre && (
              <div className="shrink-0 border-t border-white/10 bg-[#182229] px-3 py-2">
                <button
                  type="button"
                  onClick={() =>
                    enviarNoSimulador(
                      etapaAtualSimulador.tipo === "INSTRUCAO_PIX"
                        ? "📎 Comprovante Pix enviado (R$ 320,00)"
                        : "📸 Foto da peça antiga enviada"
                    )
                  }
                  className="inline-flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-400/15 px-3 text-xs font-bold text-amber-200 hover:bg-amber-400/25"
                >
                  <Paperclip className="h-3.5 w-3.5" />
                  {etapaAtualSimulador.tipo === "INSTRUCAO_PIX"
                    ? "Simular envio de comprovante Pix"
                    : "Simular envio de foto / chassi"}
                </button>
              </div>
            )}

            {/* Barra Fixa de Entrada do Simulador */}
            <form
              onSubmit={lidarEnvioSimulador}
              className="flex shrink-0 items-center gap-2 border-t border-white/10 bg-[#202c33] p-2.5"
            >
              <input
                type="text"
                value={entradaTeste}
                onChange={(e) => setEntradaTeste(e.target.value)}
                placeholder={
                  etapaAtualSimulador?.dicaEntradaLivre ??
                  "Clique nos botões acima ou digite..."
                }
                className="min-h-[40px] flex-1 rounded-xl bg-[#2a3942] px-3.5 text-base text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-[#00a884] sm:text-xs"
              />
              <button
                type="submit"
                aria-label="Enviar mensagem no simulador"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#00a884] text-slate-950 transition hover:bg-emerald-400"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        </section>
      </div>
    </div>
  );
}
