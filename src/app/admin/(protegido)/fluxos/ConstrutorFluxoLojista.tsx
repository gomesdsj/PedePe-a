"use client";

import {
  useActionState,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  ArrowLeft,
  Bot,
  CheckCircle2,
  Flag,
  GripVertical,
  LayoutGrid,
  Link2,
  Loader2,
  Paperclip,
  Pencil,
  Plus,
  Save,
  Smartphone,
  Sparkles,
  Trash2,
  Unlink,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  METADADOS_TIPO_ETAPA,
  MODELOS_FLUXO_BOT,
  VARIAVEIS_DISPONIVEIS_BOT,
  autoOrganizarPosicoesFluxo,
  type DefinicaoFluxoBot,
  type EtapaFluxoBot,
  type TipoEtapaBot,
} from "@/lib/fluxos/motorFluxoBot";
import {
  METADADOS_MODO_IA_FLUXO,
  type ChaveLinhaWhatsapp,
  type ModoIaFluxo,
  type OpcaoLinhaWhatsapp,
} from "@/lib/fluxos/tiposVinculoFluxo";
import {
  LIMITE_BOTOES_META,
  LIMITE_CARACTERES_BOTAO_META,
} from "@/lib/fluxos/validacoesFluxoLojista";
import {
  salvarFluxoInternoLojistaAdmin,
  type ResultadoSalvarFluxo,
} from "@/lib/fluxos/acoesFluxoLojista";
import type {
  DadosFluxoParaSimulacao,
  StatusIaGlobalResumo,
} from "@/app/admin/(protegido)/fluxos/SimuladorValidacaoIaDrawer";

export interface LojaOpcaoFluxo {
  id: string;
  nome: string;
  cidade: string;
  chavePix: string | null;
}

export interface RascunhoFluxoEditor {
  fluxoId?: string;
  nomeFluxo: string;
  afiliadoId: string;
  chaveLinhaWhatsapp: ChaveLinhaWhatsapp;
  rotuloLinhaWhatsapp: string;
  modoIa: ModoIaFluxo;
  instrucoesIa: string;
  usarTesteIaIntegrado: boolean;
  consultarCatalogoAutomatico: boolean;
  ativo: boolean;
  definicaoFluxo: DefinicaoFluxoBot;
}

interface OrigemConexaoPendente {
  etapaOrigemId: string;
  tipoSaida: "BOTAO" | "AUTOMATICA";
  botaoId?: string;
  rotuloOrigem: string;
}

const LARGURA_BLOCO = 264;
const ALTURA_BASE_CABECALHO = 96;
const ALTURA_LINHA_SAIDA = 34;

function garantirPosicoes(definicao: DefinicaoFluxoBot): DefinicaoFluxoBot {
  const copia = JSON.parse(JSON.stringify(definicao)) as DefinicaoFluxoBot;
  const faltaPosicao = copia.etapas.some((e) => !e.posicao);
  return faltaPosicao ? autoOrganizarPosicoesFluxo(copia) : copia;
}

export function ConstrutorFluxoLojista({
  rascunhoInicial,
  lojas,
  opcoesLinhas,
  statusIaGlobal,
  onMinimizar,
  onSalvoComSucesso,
  onAbrirValidadorIa,
}: {
  rascunhoInicial: RascunhoFluxoEditor;
  lojas: LojaOpcaoFluxo[];
  opcoesLinhas: OpcaoLinhaWhatsapp[];
  statusIaGlobal: StatusIaGlobalResumo;
  onMinimizar: () => void;
  onSalvoComSucesso: (mensagem: string) => void;
  onAbrirValidadorIa: (dados: DadosFluxoParaSimulacao) => void;
}) {
  const [afiliadoId, setAfiliadoId] = useState(rascunhoInicial.afiliadoId);
  const [nomeFluxo, setNomeFluxo] = useState(rascunhoInicial.nomeFluxo);
  const [chaveLinha, setChaveLinha] = useState<ChaveLinhaWhatsapp>(
    rascunhoInicial.chaveLinhaWhatsapp
  );
  const [modoIa, setModoIa] = useState<ModoIaFluxo>(rascunhoInicial.modoIa);
  const [instrucoesIa, setInstrucoesIa] = useState(
    rascunhoInicial.instrucoesIa
  );
  const [usarTesteIaIntegrado, setUsarTesteIaIntegrado] = useState(
    rascunhoInicial.usarTesteIaIntegrado
  );
  const [consultarCatalogo, setConsultarCatalogo] = useState(
    rascunhoInicial.consultarCatalogoAutomatico
  );
  const [ativo, setAtivo] = useState(rascunhoInicial.ativo);
  const [definicao, setDefinicao] = useState<DefinicaoFluxoBot>(() =>
    garantirPosicoes(rascunhoInicial.definicaoFluxo)
  );

  // Estado visual do Canvas desenhado
  const [zoom, setZoom] = useState<number>(1);
  const [etapaEditandoId, setEtapaEditandoId] = useState<string | null>(null);
  const [conexaoPendente, setConexaoPendente] =
    useState<OrigemConexaoPendente | null>(null);
  const [arrastando, setArrastando] = useState<{
    etapaId: string;
    inicioMouseX: number;
    inicioMouseY: number;
    origemX: number;
    origemY: number;
  } | null>(null);

  const lojaAtual = lojas.find((l) => l.id === afiliadoId);
  const linhaAtual = opcoesLinhas.find((l) => l.chave === chaveLinha);
  const rotuloLinhaAtual =
    linhaAtual?.rotulo ?? rascunhoInicial.rotuloLinhaWhatsapp;

  const [estadoSalvar, acaoSalvar, salvando] = useActionState<
    ResultadoSalvarFluxo | null,
    FormData
  >(salvarFluxoInternoLojistaAdmin, null);

  const ultimoSalvoNotificadoRef = useRef<ResultadoSalvarFluxo | null>(null);

  // Ao salvar com sucesso, minimiza automaticamente para a grade de cards!
  useEffect(() => {
    if (
      estadoSalvar?.sucesso &&
      ultimoSalvoNotificadoRef.current !== estadoSalvar
    ) {
      ultimoSalvoNotificadoRef.current = estadoSalvar;
      onSalvoComSucesso(estadoSalvar.mensagem);
    }
  }, [estadoSalvar, onSalvoComSucesso]);

  // Arraste suave de blocos (mouse + toque)
  useEffect(() => {
    if (!arrastando) return;

    function aoMover(ev: PointerEvent) {
      if (!arrastando) return;
      const dx = (ev.clientX - arrastando.inicioMouseX) / zoom;
      const dy = (ev.clientY - arrastando.inicioMouseY) / zoom;
      const novoX = Math.max(20, Math.round(arrastando.origemX + dx));
      const novoY = Math.max(20, Math.round(arrastando.origemY + dy));

      setDefinicao((ant) => ({
        ...ant,
        etapas: ant.etapas.map((etapa) =>
          etapa.id === arrastando.etapaId
            ? { ...etapa, posicao: { x: novoX, y: novoY } }
            : etapa
        ),
      }));
    }

    function aoSoltar() {
      setArrastando(null);
    }

    window.addEventListener("pointermove", aoMover);
    window.addEventListener("pointerup", aoSoltar);
    return () => {
      window.removeEventListener("pointermove", aoMover);
      window.removeEventListener("pointerup", aoSoltar);
    };
  }, [arrastando, zoom]);

  function aplicarModeloPronto(modeloId: string) {
    const modelo = MODELOS_FLUXO_BOT.find((m) => m.id === modeloId);
    if (!modelo) return;
    const organizada = autoOrganizarPosicoesFluxo(
      JSON.parse(JSON.stringify(modelo.definicao)) as DefinicaoFluxoBot
    );
    setNomeFluxo(modelo.nome);
    setDefinicao(organizada);
    setEtapaEditandoId(null);
    setConexaoPendente(null);
  }

  function dispararValidadorIa() {
    setEtapaEditandoId(null);
    onAbrirValidadorIa({
      nomeFluxo: nomeFluxo || "Rascunho de Fluxo",
      rotuloLinhaWhatsapp: rotuloLinhaAtual,
      modoIa,
      instrucoesIa,
      usarTesteIaIntegrado,
      consultarCatalogoAutomatico: consultarCatalogo,
      nomeLoja: lojaAtual?.nome ?? "PedePeça Central",
      chavePixLoja: lojaAtual?.chavePix ?? "Consulte no balcão",
      definicaoFluxo: definicao,
    });
  }

  function atualizarEtapa(
    etapaId: string,
    atualizador: (etapa: EtapaFluxoBot) => EtapaFluxoBot
  ) {
    setDefinicao((ant) => ({
      ...ant,
      etapas: ant.etapas.map((e) => (e.id === etapaId ? atualizador(e) : e)),
    }));
  }

  function adicionarNovoBloco() {
    if (definicao.etapas.length >= 12) return;
    const novoId = `etapa-${Date.now()}`;
    const maiorX = Math.max(
      48,
      ...definicao.etapas.map((e) => e.posicao?.x ?? 48)
    );
    const novoBloco: EtapaFluxoBot = {
      id: novoId,
      titulo: `Bloco ${definicao.etapas.length + 1}`,
      tipo: "CONFIRMACAO_OFERTA",
      mensagem:
        "Olá! Atualização sobre *{{peca}}* na *{{loja}}*. Toque abaixo para confirmar:",
      aguardarEntradaLivre: false,
      proximaEtapaAutomaticaId: null,
      botoes: [
        {
          id: `btn-${Date.now()}`,
          rotulo: "Confirmar",
          proximaEtapaId: null,
        },
      ],
      posicao: { x: maiorX + 40, y: 120 },
    };

    setDefinicao((ant) => ({
      ...ant,
      etapas: [...ant.etapas, novoBloco],
    }));
    setEtapaEditandoId(novoId);
  }

  function removerEtapa(etapaId: string) {
    if (definicao.etapas.length <= 1) return;
    setDefinicao((ant) => {
      const restantes = ant.etapas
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
      return {
        ...ant,
        etapaInicialId:
          ant.etapaInicialId === etapaId ? restantes[0].id : ant.etapaInicialId,
        etapas: restantes,
      };
    });
    if (etapaEditandoId === etapaId) setEtapaEditandoId(null);
  }

  function concluirConexaoEm(etapaDestinoId: string) {
    if (!conexaoPendente) return;
    if (conexaoPendente.etapaOrigemId === etapaDestinoId) {
      setConexaoPendente(null);
      return;
    }

    atualizarEtapa(conexaoPendente.etapaOrigemId, (origem) => {
      if (conexaoPendente.tipoSaida === "AUTOMATICA") {
        return { ...origem, proximaEtapaAutomaticaId: etapaDestinoId };
      }
      return {
        ...origem,
        botoes: origem.botoes.map((b) =>
          b.id === conexaoPendente.botaoId
            ? { ...b, proximaEtapaId: etapaDestinoId }
            : b
        ),
      };
    });

    setConexaoPendente(null);
  }

  function desconectarLinha(
    etapaOrigemId: string,
    tipoSaida: "BOTAO" | "AUTOMATICA",
    botaoId?: string
  ) {
    atualizarEtapa(etapaOrigemId, (origem) => {
      if (tipoSaida === "AUTOMATICA") {
        return { ...origem, proximaEtapaAutomaticaId: null };
      }
      return {
        ...origem,
        botoes: origem.botoes.map((b) =>
          b.id === botaoId ? { ...b, proximaEtapaId: null } : b
        ),
      };
    });
  }

  function iniciarArrasteBloco(
    ev: ReactPointerEvent,
    etapa: EtapaFluxoBot
  ) {
    ev.stopPropagation();
    const pos = etapa.posicao ?? { x: 48, y: 48 };
    setArrastando({
      etapaId: etapa.id,
      inicioMouseX: ev.clientX,
      inicioMouseY: ev.clientY,
      origemX: pos.x,
      origemY: pos.y,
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

  // Calcula dimensões dinâmicas do Canvas e todas as linhas SVG Bézier
  const { larguraCanvas, alturaCanvas, conexoesSvg } = useMemo(() => {
    const mapa = new Map(definicao.etapas.map((e) => [e.id, e]));
    let maxX = 1100;
    let maxY = 640;

    for (const etapa of definicao.etapas) {
      const px = etapa.posicao?.x ?? 48;
      const py = etapa.posicao?.y ?? 48;
      const alturaEst =
        ALTURA_BASE_CABECALHO +
        (etapa.botoes.length + (etapa.aguardarEntradaLivre ? 1 : 0)) *
          ALTURA_LINHA_SAIDA +
        36;
      if (px + LARGURA_BLOCO + 140 > maxX) maxX = px + LARGURA_BLOCO + 140;
      if (py + alturaEst + 120 > maxY) maxY = py + alturaEst + 120;
    }

    const linhas: Array<{
      chave: string;
      etapaOrigemId: string;
      tipoSaida: "BOTAO" | "AUTOMATICA";
      botaoId?: string;
      rotulo: string;
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      ativaNoTeste: boolean;
    }> = [];

    for (const origem of definicao.etapas) {
      const ox = origem.posicao?.x ?? 48;
      const oy = origem.posicao?.y ?? 48;

      origem.botoes.forEach((botao, idxBotao) => {
        if (!botao.proximaEtapaId) return;
        const destino = mapa.get(botao.proximaEtapaId);
        if (!destino) return;
        const dx = destino.posicao?.x ?? 48;
        const dy = destino.posicao?.y ?? 48;

        linhas.push({
          chave: `${origem.id}-${botao.id}-${destino.id}`,
          etapaOrigemId: origem.id,
          tipoSaida: "BOTAO",
          botaoId: botao.id,
          rotulo: botao.rotulo,
          x1: ox + LARGURA_BLOCO,
          y1: oy + ALTURA_BASE_CABECALHO + idxBotao * ALTURA_LINHA_SAIDA + 17,
          x2: dx,
          y2: dy + 32,
          ativaNoTeste: false,
        });
      });

      if (origem.aguardarEntradaLivre && origem.proximaEtapaAutomaticaId) {
        const destino = mapa.get(origem.proximaEtapaAutomaticaId);
        if (destino) {
          const dx = destino.posicao?.x ?? 48;
          const dy = destino.posicao?.y ?? 48;
          linhas.push({
            chave: `${origem.id}-auto-${destino.id}`,
            etapaOrigemId: origem.id,
            tipoSaida: "AUTOMATICA",
            rotulo: "Foto / Comprovante",
            x1: ox + LARGURA_BLOCO,
            y1:
              oy +
              ALTURA_BASE_CABECALHO +
              origem.botoes.length * ALTURA_LINHA_SAIDA +
              17,
            x2: dx,
            y2: dy + 32,
            ativaNoTeste: false,
          });
        }
      }
    }

    return { larguraCanvas: maxX, alturaCanvas: maxY, conexoesSvg: linhas };
  }, [definicao]);

  const etapaEmEdicao = definicao.etapas.find((e) => e.id === etapaEditandoId);

  return (
    <div className="space-y-4">
      {/* Barra Superior: Minimizar + Nome + Linha WhatsApp + Modo IA + Salvar */}
      <form
        action={acaoSalvar}
        className="superficie-card space-y-4 rounded-2xl p-4"
      >
        <input
          type="hidden"
          name="fluxoId"
          value={rascunhoInicial.fluxoId ?? ""}
        />
        <input
          type="hidden"
          name="rotuloLinhaWhatsapp"
          value={rotuloLinhaAtual}
        />
        <input
          type="hidden"
          name="definicaoFluxoJson"
          value={JSON.stringify(definicao)}
        />

        {/* Linha 1: Voltar/Minimizar + Ações */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-[#243955]">
          <button
            type="button"
            onClick={onMinimizar}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-extrabold text-[#0f294a] transition hover:bg-slate-50 dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-slate-100 dark:hover:bg-[#162943]"
          >
            <ArrowLeft className="h-4 w-4" />
            Minimizar para Cards
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={dispararValidadorIa}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-orange-300 bg-orange-50 px-3.5 text-xs font-extrabold text-orange-900 transition hover:bg-orange-100 dark:border-orange-500/40 dark:bg-orange-500/15 dark:text-orange-200 dark:hover:bg-orange-500/25"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Testar Validação c/ IA
            </button>

            <button
              type="submit"
              disabled={salvando}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#c2410c] px-4 text-xs font-extrabold text-white shadow-xs transition hover:bg-[#9a3412] disabled:opacity-50 dark:bg-[#f97316] dark:text-[#0b1626] dark:hover:bg-[#fb923c]"
            >
              {salvando ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Salvando...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  Salvar e Minimizar Card
                </>
              )}
            </button>
          </div>
        </div>

        {/* Linha 2: Nome, Vínculo de Linha WhatsApp, Modo IA e Loja (opcional) */}
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-12">
          <div className="xl:col-span-3">
            <label
              htmlFor="nome-fluxo-canvas"
              className="block text-[11px] font-bold text-slate-700 dark:text-slate-200"
            >
              Nome do Fluxo *
            </label>
            <input
              id="nome-fluxo-canvas"
              name="nomeFluxo"
              type="text"
              required
              value={nomeFluxo}
              onChange={(e) => setNomeFluxo(e.target.value)}
              placeholder="Ex.: Atendimento Linha Teste + IA"
              className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-xs"
            />
          </div>

          <div className="xl:col-span-3">
            <label
              htmlFor="seletor-linha-whatsapp"
              className="flex items-center gap-1 text-[11px] font-bold text-slate-700 dark:text-slate-200"
            >
              <Smartphone className="h-3.5 w-3.5 text-[#c2410c] dark:text-[#f97316]" />
              Linha WhatsApp Vinculada *
            </label>
            <select
              id="seletor-linha-whatsapp"
              name="chaveLinhaWhatsapp"
              value={chaveLinha}
              onChange={(e) =>
                setChaveLinha(e.target.value as ChaveLinhaWhatsapp)
              }
              className="mt-1 min-h-[42px] w-full rounded-xl border border-orange-300 bg-orange-50/40 px-3 text-base font-semibold text-slate-900 focus:border-orange-500 focus:outline-none dark:border-orange-500/40 dark:bg-[#0b1626] dark:text-white sm:text-xs"
            >
              {opcoesLinhas.map((op) => (
                <option key={op.chave} value={op.chave}>
                  {op.rotulo}
                  {op.conectada ? " (Online)" : ""}
                </option>
              ))}
            </select>
          </div>

          <div className="xl:col-span-3">
            <label
              htmlFor="seletor-modo-ia"
              className="flex items-center gap-1 text-[11px] font-bold text-slate-700 dark:text-slate-200"
            >
              <Bot className="h-3.5 w-3.5 text-purple-600 dark:text-purple-400" />
              Vínculo com IA / Validação *
            </label>
            <select
              id="seletor-modo-ia"
              name="modoIa"
              value={modoIa}
              onChange={(e) => setModoIa(e.target.value as ModoIaFluxo)}
              className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base font-semibold text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-xs"
            >
              {(
                Object.keys(METADADOS_MODO_IA_FLUXO) as ModoIaFluxo[]
              ).map((chaveModo) => (
                <option key={chaveModo} value={chaveModo}>
                  {METADADOS_MODO_IA_FLUXO[chaveModo].rotulo}
                </option>
              ))}
            </select>
          </div>

          <div className="xl:col-span-3">
            <label
              htmlFor="seletor-loja-canvas"
              className="block text-[11px] font-bold text-slate-700 dark:text-slate-200"
            >
              Loja / CDV (opcional)
            </label>
            <select
              id="seletor-loja-canvas"
              name="afiliadoId"
              value={afiliadoId}
              onChange={(e) => setAfiliadoId(e.target.value)}
              className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-xs"
            >
              <option value="">Central Geral (Todas as lojas)</option>
              {lojas.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.nome} — {l.cidade}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Linha 3: Checkboxes + Instruções IA (quando IA estiver vinculada) */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs dark:border-[#243955] dark:bg-[#0b1626]/70">
          <label className="inline-flex cursor-pointer items-center gap-1.5 font-bold text-slate-700 dark:text-slate-200">
            <input
              type="checkbox"
              name="ativo"
              checked={ativo}
              onChange={(e) => setAtivo(e.target.checked)}
              className="accent-orange-600"
            />
            Ativo na linha WhatsApp
          </label>

          <label className="inline-flex cursor-pointer items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
            <input
              type="checkbox"
              name="consultarCatalogoAutomatico"
              checked={consultarCatalogo}
              onChange={(e) => setConsultarCatalogo(e.target.checked)}
              className="accent-orange-600"
            />
            Consultar estoque do ERP automaticamente
          </label>

          <label className="inline-flex cursor-pointer items-center gap-1.5 font-semibold text-orange-800 dark:text-orange-300">
            <input
              type="checkbox"
              name="usarTesteIaIntegrado"
              checked={usarTesteIaIntegrado}
              onChange={(e) => setUsarTesteIaIntegrado(e.target.checked)}
              className="accent-orange-600"
            />
            Validador IA integrado ao plano (
            {statusIaGlobal.possuiChaveReal
              ? `backup de ${statusIaGlobal.provedor}`
              : "funciona sem API Key paga"}
            )
          </label>
        </div>

        {modoIa !== "FLUXO_VISUAL" && (
          <div>
            <label
              htmlFor="instrucoes-ia-fluxo"
              className="block text-[11px] font-bold text-slate-700 dark:text-slate-200"
            >
              Instruções da IA para validar mensagens neste fluxo
            </label>
            <textarea
              id="instrucoes-ia-fluxo"
              name="instrucoesIa"
              rows={2}
              value={instrucoesIa}
              onChange={(e) => setInstrucoesIa(e.target.value)}
              placeholder="Ex.: Sempre peça modelo, ano e lado da peça; se houver no estoque ERP, informe preço e prazo..."
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-xs"
            />
          </div>
        )}

        {/* Modelos Prontos 1-Clique */}
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-2.5 dark:border-[#243955]">
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 dark:text-slate-300">
            <Sparkles className="h-3.5 w-3.5 text-orange-600 dark:text-orange-400" />
            Modelos desenhados (1 clique):
          </span>
          {MODELOS_FLUXO_BOT.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => aplicarModeloPronto(m.id)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-[#0f294a] transition hover:border-orange-300 hover:bg-orange-50 hover:text-orange-800 dark:border-[#243955] dark:bg-[#0b1626] dark:text-slate-200 dark:hover:border-orange-400/50 dark:hover:bg-orange-500/15 dark:hover:text-orange-200"
            >
              {m.nome}
            </button>
          ))}
        </div>

        {estadoSalvar && (
          <div
            role="status"
            className={`flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold ${
              estadoSalvar.sucesso
                ? "border-green-200 bg-green-50 text-green-800 dark:border-green-500/35 dark:bg-green-500/15 dark:text-green-200"
                : "border-red-200 bg-red-50 text-red-700 dark:border-red-500/35 dark:bg-red-500/15 dark:text-red-200"
            }`}
          >
            {estadoSalvar.sucesso && (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            )}
            <span>{estadoSalvar.mensagem}</span>
          </div>
        )}
      </form>

      {/* QUADRO VISUAL DESENHADO DO FLUXO (CANVAS INTERATIVO CLARO/ESCURO) */}
      <div className="superficie-card relative overflow-hidden rounded-2xl">
        {/* Barra flutuante de ferramentas do Canvas */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-3.5 py-2.5 dark:border-[#243955] dark:bg-[#122136]">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={adicionarNovoBloco}
              disabled={definicao.etapas.length >= 12}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-orange-600 px-3 text-xs font-extrabold text-white shadow-xs transition hover:bg-orange-700 disabled:opacity-40"
            >
              <Plus className="h-4 w-4" />
              Novo Bloco ({definicao.etapas.length}/12)
            </button>

            <button
              type="button"
              onClick={() =>
                setDefinicao((ant) => autoOrganizarPosicoesFluxo(ant))
              }
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs font-bold text-[#0f294a] transition hover:bg-slate-100 dark:border-[#2a4365] dark:bg-[#192d48] dark:text-slate-100 dark:hover:bg-[#223b5e]"
            >
              <LayoutGrid className="h-3.5 w-3.5 text-orange-600 dark:text-orange-400" />
              Auto-organizar
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="hidden text-[11px] font-medium text-slate-500 dark:text-slate-400 md:inline">
              Arraste os blocos • Clique na bolinha ● para ligar setas
            </span>
            <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 p-0.5 dark:border-[#2a4365] dark:bg-[#0b1626]">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.65, Number((z - 0.1).toFixed(2))))}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-600 hover:bg-white dark:text-slate-300 dark:hover:bg-white/10"
                aria-label="Diminuir zoom"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <span className="numero-tabular px-2 font-mono text-[11px] font-bold text-[#0f294a] dark:text-white">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(1.25, Number((z + 0.1).toFixed(2))))}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-600 hover:bg-white dark:text-slate-300 dark:hover:bg-white/10"
                aria-label="Aumentar zoom"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Banner de ajuda quando estiver conectando uma seta */}
        {conexaoPendente && (
          <div className="flex items-center justify-between gap-2 border-b border-orange-200 bg-orange-50 px-4 py-2 text-xs text-orange-950 dark:border-orange-500/35 dark:bg-orange-500/15 dark:text-orange-100">
            <span className="inline-flex items-center gap-2 font-bold">
              <Link2 className="h-4 w-4 animate-pulse text-orange-600 dark:text-orange-400" />
              Ligando saída &quot;{conexaoPendente.rotuloOrigem}&quot; → clique em
              qualquer bloco de destino para conectar a seta!
            </span>
            <button
              type="button"
              onClick={() => setConexaoPendente(null)}
              className="rounded-lg border border-orange-300 bg-white px-2.5 py-1 text-[11px] font-bold text-orange-900 hover:bg-orange-100 dark:border-orange-400/40 dark:bg-black/30 dark:text-white"
            >
              Cancelar
            </button>
          </div>
        )}

        {/* Área do Canvas com Rolagem Livre + Grade Pontilhada (Claro / Escuro) */}
        <div
          onClick={() => {
            if (conexaoPendente) setConexaoPendente(null);
          }}
          className="fundo-canvas-fluxo relative h-[calc(100dvh-19rem)] min-h-[470px] overflow-auto"
        >
          <div
            style={{
              width: larguraCanvas * zoom,
              height: alturaCanvas * zoom,
              position: "relative",
            }}
          >
            <div
              style={{
                width: larguraCanvas,
                height: alturaCanvas,
                transform: `scale(${zoom})`,
                transformOrigin: "0 0",
                position: "relative",
              }}
            >
              {/* CAMADA SVG: CURVAS BÉZIER E SETAS CONECTANDO OS BLOCOS */}
              <svg
                width={larguraCanvas}
                height={alturaCanvas}
                className="pointer-events-none absolute inset-0 overflow-visible"
              >
                <defs>
                  <marker
                    id="seta-verde"
                    viewBox="0 0 10 10"
                    refX="8"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="#2563eb" />
                  </marker>
                  <marker
                    id="seta-azul"
                    viewBox="0 0 10 10"
                    refX="8"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="#0ea5e9" />
                  </marker>
                  <marker
                    id="seta-ativa"
                    viewBox="0 0 10 10"
                    refX="8"
                    refY="5"
                    markerWidth="7"
                    markerHeight="7"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="#f97316" />
                  </marker>
                </defs>

                {conexoesSvg.map((linha) => {
                  const delta = Math.max(70, Math.abs(linha.x2 - linha.x1) * 0.45);
                  const d = `M ${linha.x1} ${linha.y1} C ${linha.x1 + delta} ${linha.y1}, ${linha.x2 - delta} ${linha.y2}, ${linha.x2} ${linha.y2}`;
                  const corLinha = linha.ativaNoTeste
                    ? "#f97316"
                    : linha.tipoSaida === "AUTOMATICA"
                      ? "#0ea5e9"
                      : "#2563eb";
                  const marcador = linha.ativaNoTeste
                    ? "url(#seta-ativa)"
                    : linha.tipoSaida === "AUTOMATICA"
                      ? "url(#seta-azul)"
                      : "url(#seta-verde)";

                  const meioX = (linha.x1 + linha.x2) / 2;
                  const meioY = (linha.y1 + linha.y2) / 2;

                  return (
                    <g key={linha.chave}>
                      <path
                        d={d}
                        fill="none"
                        stroke={corLinha}
                        strokeWidth={linha.ativaNoTeste ? 3.5 : 2.25}
                        strokeOpacity={linha.ativaNoTeste ? 1 : 0.85}
                        strokeDasharray={
                          linha.tipoSaida === "AUTOMATICA" ? "6 5" : undefined
                        }
                        markerEnd={marcador}
                      />
                      <circle cx={linha.x1} cy={linha.y1} r="4" fill={corLinha} />

                      {/* Botão pequeno para desconectar a seta clicando no meio */}
                      <foreignObject
                        x={meioX - 11}
                        y={meioY - 11}
                        width={22}
                        height={22}
                        className="pointer-events-auto overflow-visible"
                      >
                        <button
                          type="button"
                          title={`Remover conexão "${linha.rotulo}"`}
                          onClick={(ev) => {
                            ev.stopPropagation();
                            desconectarLinha(
                              linha.etapaOrigemId,
                              linha.tipoSaida,
                              linha.botaoId
                            );
                          }}
                          className="flex h-[22px] w-[22px] items-center justify-center rounded-full border border-slate-300 bg-white text-slate-500 shadow-xs transition hover:border-red-400 hover:bg-red-50 hover:text-red-600 dark:border-[#2a4365] dark:bg-[#122136] dark:text-slate-300 dark:hover:border-red-400 dark:hover:bg-red-500/20 dark:hover:text-red-200"
                        >
                          <Unlink className="h-2.5 w-2.5" />
                        </button>
                      </foreignObject>
                    </g>
                  );
                })}
              </svg>

              {/* CAMADA DOS BLOCOS ARRASTÁVEIS */}
              {definicao.etapas.map((etapa, indice) => {
                const pos = etapa.posicao ?? { x: 48, y: 48 };
                const meta = METADADOS_TIPO_ETAPA[etapa.tipo];
                const ehInicial = definicao.etapaInicialId === etapa.id;
                const selecionado = etapaEditandoId === etapa.id;
                const ativoNoTeste = false;
                const alvoDeConexao =
                  conexaoPendente &&
                  conexaoPendente.etapaOrigemId !== etapa.id;

                return (
                  <div
                    key={etapa.id}
                    onClick={(ev) => {
                      ev.stopPropagation();
                      if (alvoDeConexao) {
                        concluirConexaoEm(etapa.id);
                      }
                    }}
                    style={{
                      left: pos.x,
                      top: pos.y,
                      width: LARGURA_BLOCO,
                    }}
                    className={`absolute select-none rounded-2xl border bg-white shadow-md transition-shadow dark:bg-[#122136] dark:shadow-black/50 ${
                      ativoNoTeste
                        ? "border-orange-500 ring-2 ring-orange-500/35 shadow-orange-500/20"
                        : alvoDeConexao
                          ? "cursor-pointer border-blue-500 ring-2 ring-blue-500/35"
                          : selecionado
                            ? "border-[#0f294a] ring-2 ring-[#0f294a]/20 dark:border-orange-400 dark:ring-orange-400/25"
                            : "border-slate-300 hover:border-slate-400 hover:shadow-lg dark:border-[#2a4365] dark:hover:border-blue-400/60"
                    }`}
                  >
                    {/* Porta de Entrada à Esquerda */}
                    <button
                      type="button"
                      title="Entrada deste bloco"
                      onClick={(ev) => {
                        ev.stopPropagation();
                        if (alvoDeConexao) concluirConexaoEm(etapa.id);
                      }}
                      className={`absolute -left-2.5 top-6 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white shadow-xs transition dark:border-[#091322] ${
                        alvoDeConexao
                          ? "scale-125 bg-orange-500"
                          : "bg-slate-400"
                      }`}
                    />

                    {/* Cabeçalho Arrastável */}
                    <div
                      onPointerDown={(ev) => iniciarArrasteBloco(ev, etapa)}
                      className={`flex cursor-grab items-center justify-between gap-2 rounded-t-2xl border-b px-3 py-2.5 active:cursor-grabbing ${
                        ehInicial
                          ? "border-blue-900 bg-[#0f294a] text-white"
                          : "border-slate-200 bg-slate-100 text-[#0f294a] dark:border-[#243955] dark:bg-[#192d48] dark:text-white"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-1.5">
                        <GripVertical
                          className={`h-3.5 w-3.5 shrink-0 ${
                            ehInicial
                              ? "text-blue-200/70"
                              : "text-slate-400 dark:text-slate-400"
                          }`}
                        />
                        <span
                          className={`numero-tabular flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[10px] font-black ${
                            ehInicial
                              ? "bg-orange-500 text-white"
                              : "bg-[#0f294a] text-white dark:bg-blue-600"
                          }`}
                        >
                          {indice + 1}
                        </span>
                        <span className="truncate text-xs font-extrabold">
                          {etapa.titulo}
                        </span>
                      </div>

                      <button
                        type="button"
                        onPointerDown={(ev) => ev.stopPropagation()}
                        onClick={(ev) => {
                          ev.stopPropagation();
                          setEtapaEditandoId(etapa.id);
                        }}
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition ${
                          ehInicial
                            ? "border-white/20 bg-white/10 text-white hover:bg-white/20"
                            : "border-slate-300 bg-white text-slate-600 hover:border-orange-400 hover:text-orange-600 dark:border-white/15 dark:bg-[#0b1626] dark:text-slate-200 dark:hover:border-orange-400 dark:hover:text-orange-300"
                        }`}
                        title="Editar texto e botões deste bloco"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {/* Corpo do Bloco: Badge + Resumo */}
                    <div
                      onDoubleClick={() => {
                        setEtapaEditandoId(etapa.id);
                      }}
                      className="px-3 py-2"
                    >
                      <div className="flex flex-wrap items-center gap-1">
                        <span
                          className={`rounded-md border px-1.5 py-0.5 text-[9px] font-bold ${meta.corBadge}`}
                        >
                          {meta.rotulo}
                        </span>
                        {ehInicial && (
                          <span className="inline-flex items-center gap-0.5 rounded-md border border-orange-200 bg-orange-50 px-1.5 py-0.5 text-[9px] font-bold text-orange-800 dark:border-orange-500/35 dark:bg-orange-500/20 dark:text-orange-200">
                            <Flag className="h-2.5 w-2.5" />
                            Início
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 line-clamp-2 text-[11px] leading-snug text-slate-600 dark:text-slate-300">
                        {etapa.mensagem.replace(/\*/g, "")}
                      </p>
                    </div>

                    {/* Portas de Saída (Botões + Foto/Comprovante) */}
                    <div className="space-y-1 border-t border-slate-100 px-2.5 py-2 dark:border-[#243955]">
                      {etapa.botoes.map((botao) => {
                        const conectandoEste =
                          conexaoPendente?.etapaOrigemId === etapa.id &&
                          conexaoPendente?.botaoId === botao.id;

                        return (
                          <div
                            key={botao.id}
                            className="relative flex h-[28px] items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-[11px] dark:border-[#243955] dark:bg-[#0b1626]"
                          >
                            <span className="truncate font-bold text-[#0f294a] dark:text-blue-200">
                              {botao.rotulo}
                            </span>

                            <button
                              type="button"
                              title="Clique aqui e depois no bloco de destino para ligar a seta"
                              onClick={(ev) => {
                                ev.stopPropagation();
                                setConexaoPendente({
                                  etapaOrigemId: etapa.id,
                                  tipoSaida: "BOTAO",
                                  botaoId: botao.id,
                                  rotuloOrigem: botao.rotulo,
                                });
                              }}
                              className={`-mr-4 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 border-white shadow-xs transition dark:border-[#091322] ${
                                conectandoEste
                                  ? "scale-125 bg-orange-500"
                                  : botao.proximaEtapaId
                                    ? "bg-blue-600 hover:scale-125"
                                    : "bg-slate-400 hover:scale-125 hover:bg-blue-600"
                              }`}
                            />
                          </div>
                        );
                      })}

                      {etapa.aguardarEntradaLivre && (
                        <div className="relative flex h-[28px] items-center justify-between rounded-lg border border-sky-200 bg-sky-50 px-2.5 text-[11px] dark:border-sky-500/35 dark:bg-sky-500/15">
                          <span className="inline-flex items-center gap-1 truncate font-bold text-sky-800 dark:text-sky-200">
                            <Paperclip className="h-3 w-3" />
                            Foto / Comprovante
                          </span>
                          <button
                            type="button"
                            title="Ligar destino ao receber foto/comprovante"
                            onClick={(ev) => {
                              ev.stopPropagation();
                              setConexaoPendente({
                                etapaOrigemId: etapa.id,
                                tipoSaida: "AUTOMATICA",
                                rotuloOrigem: "Foto / Comprovante",
                              });
                            }}
                            className={`-mr-4 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 border-white shadow-xs transition dark:border-[#091322] ${
                              etapa.proximaEtapaAutomaticaId
                                ? "bg-sky-500 hover:scale-125"
                                : "bg-slate-400 hover:scale-125 hover:bg-sky-500"
                            }`}
                          />
                        </div>
                      )}

                      {etapa.botoes.length === 0 && !etapa.aguardarEntradaLivre && (
                        <p className="py-1 text-center text-[10px] font-semibold text-slate-400 dark:text-slate-500">
                          Fim do fluxo
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* GAVETA LATERAL: INSPETOR DO BLOCO SELECIONADO */}
        {etapaEmEdicao && (
          <div className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-[#243955] dark:bg-[#0e1b2d]">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3.5 dark:border-[#243955] dark:bg-[#122136]">
              <div className="flex items-center gap-2">
                <Pencil className="h-4 w-4 text-orange-600 dark:text-orange-400" />
                <h2 className="text-sm font-extrabold tracking-tight text-[#0f294a] dark:text-white">
                  Editar Bloco: {etapaEmEdicao.titulo}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEtapaEditandoId(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                  Título do Bloco
                </label>
                <input
                  type="text"
                  value={etapaEmEdicao.titulo}
                  onChange={(e) =>
                    atualizarEtapa(etapaEmEdicao.id, (at) => ({
                      ...at,
                      titulo: e.target.value,
                    }))
                  }
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                  Tipo do Bloco
                </label>
                <select
                  value={etapaEmEdicao.tipo}
                  onChange={(e) =>
                    atualizarEtapa(etapaEmEdicao.id, (at) => ({
                      ...at,
                      tipo: e.target.value as TipoEtapaBot,
                    }))
                  }
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-xs"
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

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                  Mensagem enviada pelo Bot
                </label>
                <textarea
                  rows={4}
                  value={etapaEmEdicao.mensagem}
                  onChange={(e) =>
                    atualizarEtapa(etapaEmEdicao.id, (at) => ({
                      ...at,
                      mensagem: e.target.value,
                    }))
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-3 text-base text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-xs"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {VARIAVEIS_DISPONIVEIS_BOT.map((v) => (
                    <button
                      key={v.token}
                      type="button"
                      onClick={() =>
                        inserirVariavelNaMensagem(etapaEmEdicao.id, v.token)
                      }
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] font-bold text-[#0f294a] hover:border-orange-300 hover:bg-orange-50 hover:text-orange-800 dark:border-[#243955] dark:bg-[#122136] dark:text-slate-200 dark:hover:border-orange-400/50 dark:hover:text-orange-300"
                    >
                      {v.rotulo}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-[#243955] dark:bg-[#122136]">
                <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-100">
                  <input
                    type="checkbox"
                    checked={etapaEmEdicao.aguardarEntradaLivre}
                    onChange={(e) =>
                      atualizarEtapa(etapaEmEdicao.id, (at) => ({
                        ...at,
                        aguardarEntradaLivre: e.target.checked,
                      }))
                    }
                    className="accent-orange-600"
                  />
                  Aguardar cliente enviar foto, áudio ou comprovante Pix
                </label>

                {etapaEmEdicao.aguardarEntradaLivre && (
                  <select
                    value={etapaEmEdicao.proximaEtapaAutomaticaId ?? ""}
                    onChange={(e) =>
                      atualizarEtapa(etapaEmEdicao.id, (at) => ({
                        ...at,
                        proximaEtapaAutomaticaId: e.target.value || null,
                      }))
                    }
                    className="min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-base text-slate-900 dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-xs"
                  >
                    <option value="">Ao receber → Encerrar</option>
                    {definicao.etapas.map((dest, idx) => (
                      <option key={dest.id} value={dest.id}>
                        Ao receber → Bloco {idx + 1}: {dest.titulo}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    Botões de saída (máx. {LIMITE_BOTOES_META})
                  </span>
                  {etapaEmEdicao.botoes.length < LIMITE_BOTOES_META && (
                    <button
                      type="button"
                      onClick={() => adicionarBotaoNaEtapa(etapaEmEdicao.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-orange-200 bg-orange-50 px-2.5 py-1 text-[11px] font-bold text-orange-800 hover:bg-orange-100 dark:border-orange-500/35 dark:bg-orange-500/15 dark:text-orange-200"
                    >
                      <Plus className="h-3 w-3" />
                      Botão
                    </button>
                  )}
                </div>

                {etapaEmEdicao.botoes.map((botao, idxBotao) => {
                  const excedeu =
                    botao.rotulo.length > LIMITE_CARACTERES_BOTAO_META;
                  return (
                    <div
                      key={botao.id}
                      className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-[#243955] dark:bg-[#122136]"
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          maxLength={24}
                          value={botao.rotulo}
                          onChange={(e) =>
                            atualizarEtapa(etapaEmEdicao.id, (at) => ({
                              ...at,
                              botoes: at.botoes.map((b, i) =>
                                i === idxBotao
                                  ? { ...b, rotulo: e.target.value }
                                  : b
                              ),
                            }))
                          }
                          className={`min-h-[36px] flex-1 rounded-lg border bg-white px-2.5 text-base text-slate-900 dark:bg-[#0b1626] dark:text-white sm:text-xs ${
                            excedeu
                              ? "border-red-500"
                              : "border-slate-300 dark:border-[#2a4365]"
                          }`}
                        />
                        <span
                          className={`numero-tabular text-[10px] font-bold ${
                            excedeu
                              ? "text-red-600 dark:text-red-400"
                              : "text-slate-500 dark:text-slate-400"
                          }`}
                        >
                          {botao.rotulo.length}/{LIMITE_CARACTERES_BOTAO_META}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            atualizarEtapa(etapaEmEdicao.id, (at) => ({
                              ...at,
                              botoes: at.botoes.filter((_, i) => i !== idxBotao),
                            }))
                          }
                          className="rounded-lg p-1.5 text-red-600 hover:bg-red-50 dark:text-red-300 dark:hover:bg-red-500/15"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <select
                        value={botao.proximaEtapaId ?? ""}
                        onChange={(e) =>
                          atualizarEtapa(etapaEmEdicao.id, (at) => ({
                            ...at,
                            botoes: at.botoes.map((b, i) =>
                              i === idxBotao
                                ? { ...b, proximaEtapaId: e.target.value || null }
                                : b
                            ),
                          }))
                        }
                        className="min-h-[36px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-base text-slate-800 dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-slate-100 sm:text-xs"
                      >
                        <option value="">→ Encerrar fluxo</option>
                        {definicao.etapas.map((dest, idxDest) => (
                          <option key={dest.id} value={dest.id}>
                            → Bloco {idxDest + 1}: {dest.titulo}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 p-4 dark:border-[#243955] dark:bg-[#122136]">
              {definicao.etapaInicialId !== etapaEmEdicao.id ? (
                <button
                  type="button"
                  onClick={() =>
                    setDefinicao((ant) => ({
                      ...ant,
                      etapaInicialId: etapaEmEdicao.id,
                    }))
                  }
                  className="inline-flex items-center gap-1 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-bold text-[#0f294a] hover:bg-blue-100 dark:border-blue-500/35 dark:bg-blue-500/15 dark:text-blue-200"
                >
                  <Flag className="h-3.5 w-3.5 text-orange-600 dark:text-orange-400" />
                  Definir Início
                </button>
              ) : (
                <span className="text-xs font-extrabold text-green-700 dark:text-green-400">
                  ✓ Bloco inicial
                </span>
              )}

              {definicao.etapas.length > 1 && (
                <button
                  type="button"
                  onClick={() => removerEtapa(etapaEmEdicao.id)}
                  className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700 hover:bg-red-100 dark:border-red-500/35 dark:bg-red-500/15 dark:text-red-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Excluir Bloco
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
