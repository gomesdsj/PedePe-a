"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
  type FormEvent,
} from "react";
import Link from "next/link";
import {
  Archive,
  ArrowLeft,
  Bot,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileAudio,
  FileBadge2,
  GitBranch,
  Headset,
  Info,
  MapPin,
  Mic,
  PanelRightClose,
  PanelRightOpen,
  Phone,
  Radio,
  Search,
  Send,
  ShieldCheck,
  Square,
  Store,
  Trash2,
  UserCheck,
  Wrench,
  X,
} from "lucide-react";
import {
  alternarModoAtendimentoAdmin,
  encerrarEArquivarConversaAdmin,
  enviarMensagemAtendenteAdmin,
  enviarMidiaAtendenteAdmin,
  gerarProtocoloCompraConversaAdmin,
} from "@/lib/whatsapp/acoesAtendimento";
import {
  gerarNumeroProtocoloCompra,
  MOTIVOS_ENCERRAMENTO_ATENDIMENTO,
  type MotivoEncerramentoConversa,
} from "@/lib/whatsapp/protocoloEArquivo";
import type {
  DetalheConversaAtendimento,
  MensagemHistoricoConversa,
} from "@/lib/whatsapp/tiposAtendimento";
import {
  aplicarVariaveisMensagemRapida,
  MENSAGENS_RAPIDAS_PADRAO,
  type MensagemRapidaItem,
} from "@/lib/atendimento/mensagensRapidas";

interface PropriedadesCentralWhatsapp {
  emailAdmin: string;
  whatsappMetaConectado: boolean;
  rotuloCanalWhatsapp?: string;
  migracao0005Pendente: boolean;
  totalAfiliadosAtivos: number;
  totalPecasCatalogo: number;
  conversasIniciais: DetalheConversaAtendimento[];
  mensagensRapidas?: MensagemRapidaItem[];
  telefoneInicialSolicitado?: string;
  totalArquivadas?: number;
}

function formatarTextoWhatsapp(texto: string) {
  const partes = texto.split(/(\*[^*]+\*)/g);
  return partes.map((parte, indice) => {
    if (parte.startsWith("*") && parte.endsWith("*") && parte.length > 2) {
      return (
        <strong key={indice} className="font-bold text-slate-950 dark:text-white">
          {parte.slice(1, -1)}
        </strong>
      );
    }
    return <span key={indice}>{parte}</span>;
  });
}

function horaAgoraCurta(): string {
  return new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date());
}

export function CentralWhatsappPainel({
  emailAdmin,
  whatsappMetaConectado,
  rotuloCanalWhatsapp,
  migracao0005Pendente,
  totalAfiliadosAtivos,
  totalPecasCatalogo,
  conversasIniciais,
  mensagensRapidas = MENSAGENS_RAPIDAS_PADRAO,
  telefoneInicialSolicitado,
  totalArquivadas = 0,
}: PropriedadesCentralWhatsapp) {
  const [conversas, setConversas] =
    useState<DetalheConversaAtendimento[]>(conversasIniciais);
  const [filtroModo, setFiltroModo] = useState<"TODAS" | "HUMANO" | "BOT">(
    "TODAS"
  );
  const [termoBusca, setTermoBusca] = useState("");
  const conversaAlvoInicial = telefoneInicialSolicitado
    ? conversasIniciais.find(
        (c) =>
          c.telefone === telefoneInicialSolicitado ||
          c.id === telefoneInicialSolicitado
      )
    : undefined;
  const [conversaId, setConversaId] = useState<string>(
    conversaAlvoInicial?.id ?? conversasIniciais[0]?.id ?? ""
  );
  // Mobile alterna em tela cheia: LISTA <-> CHAT, e pode abrir detalhes em gaveta
  const [visaoMobile, setVisaoMobile] = useState<"LISTA" | "CHAT">(
    conversaAlvoInicial ? "CHAT" : "LISTA"
  );

  // Sincroniza quando o usuário clica em uma notificação de outro contato já estando em /admin
  useEffect(() => {
    setConversas(conversasIniciais);
    if (!telefoneInicialSolicitado) return;
    const encontrada = conversasIniciais.find(
      (c) =>
        c.telefone === telefoneInicialSolicitado ||
        c.id === telefoneInicialSolicitado
    );
    if (encontrada) {
      setConversaId(encontrada.id);
      setVisaoMobile("CHAT");
    }
  }, [conversasIniciais, telefoneInicialSolicitado]);
  const [detalhesAbertoMobile, setDetalhesAbertoMobile] = useState(false);
  const [mostrarDetalhesDesktop, setMostrarDetalhesDesktop] = useState(true);
  const [textoAtendente, setTextoAtendente] = useState("");
  const [avisoOperacao, setAvisoOperacao] = useState<string | null>(null);
  const [imagemAmpliada, setImagemAmpliada] = useState<{
    url: string;
    legenda: string;
  } | null>(null);

  // Encerramento, Arquivamento e Protocolo de Compra
  const [modalEncerrarAberto, setModalEncerrarAberto] = useState(false);
  const [motivoEncerramento, setMotivoEncerramento] =
    useState<MotivoEncerramentoConversa>("COMPRA_CONCLUIDA");
  const [obsEncerramento, setObsEncerramento] = useState("");
  const [enviarDespedidaCliente, setEnviarDespedidaCliente] = useState(true);
  const [gerarProtocoloAoEncerrar, setGerarProtocoloAoEncerrar] =
    useState(false);
  const [protocoloCopiado, setProtocoloCopiado] = useState(false);
  const [contadorArquivadas, setContadorArquivadas] = useState(totalArquivadas);

  // Gravação real de áudio pelo microfone + upload de foto/áudio
  const [gravandoAudio, setGravandoAudio] = useState(false);
  const [segundosGravacao, setSegundosGravacao] = useState(0);
  const refMediaRecorder = useRef<MediaRecorder | null>(null);
  const refChunksAudio = useRef<Blob[]>([]);
  const refTimerGravacao = useRef<ReturnType<typeof setInterval> | null>(null);
  const refInputFoto = useRef<HTMLInputElement>(null);
  const refInputAudio = useRef<HTMLInputElement>(null);

  const [pendente, iniciarTransicao] = useTransition();
  const refAreaMensagens = useRef<HTMLDivElement>(null);

  const conversasFiltradas = useMemo(() => {
    return conversas.filter((c) => {
      if (filtroModo === "HUMANO" && !c.botPausado) return false;
      if (filtroModo === "BOT" && c.botPausado) return false;
      if (termoBusca.trim().length > 0) {
        const q = termoBusca.toLowerCase();
        return (
          c.nomeContato.toLowerCase().includes(q) ||
          c.cidade.toLowerCase().includes(q) ||
          c.telefone.includes(q) ||
          (c.numeroProtocolo ?? "").toLowerCase().includes(q) ||
          c.resumoVerificacao.pecaAtual.toLowerCase().includes(q) ||
          c.ultimaMensagemPreview.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [conversas, filtroModo, termoBusca]);

  const conversaAtual =
    conversas.find((c) => c.id === conversaId) ?? conversas[0];

  useEffect(() => {
    const area = refAreaMensagens.current;
    if (!area) return;
    area.scrollTo({
      top: area.scrollHeight,
      behavior: "smooth",
    });
  }, [conversaAtual?.historico.length, conversaAtual?.id, visaoMobile]);

  if (!conversaAtual) {
    return null;
  }

  function atualizarConversaLocal(
    idAlvo: string,
    atualizador: (c: DetalheConversaAtendimento) => DetalheConversaAtendimento
  ) {
    setConversas((lista) =>
      lista.map((item) => (item.id === idAlvo ? atualizador(item) : item))
    );
  }

  function abrirConversa(id: string) {
    setConversaId(id);
    setVisaoMobile("CHAT");
    setAvisoOperacao(null);
  }

  function alternarAssumirOuDevolver(assumirHumano: boolean) {
    setAvisoOperacao(null);
    const agora = horaAgoraCurta();

    const eventoSistema: MensagemHistoricoConversa = {
      id: `sys-${Date.now()}`,
      tipoRemetente: "SISTEMA",
      nomeRemetente: "Sistema PedePeça",
      texto: assumirHumano
        ? `Atendente (${emailAdmin}) assumiu a conversa — Bot pausado.`
        : `Atendente (${emailAdmin}) devolveu a conversa ao Bot automático.`,
      horario: agora,
      statusEntrega: "REGISTRADA",
    };

    atualizarConversaLocal(conversaAtual.id, (atual) => ({
      ...atual,
      botPausado: assumirHumano,
      atendenteResponsavel: assumirHumano ? emailAdmin : null,
      historico: [...atual.historico, eventoSistema],
    }));

    if (conversaAtual.ehDemonstracao) {
      setAvisoOperacao(
        assumirHumano
          ? "Modo atendimento ativado nesta conversa de demonstração. Agora você fala diretamente como atendente."
          : "Conversa devolvida ao Bot automático (modo verificação)."
      );
      return;
    }

    iniciarTransicao(async () => {
      const resultado = await alternarModoAtendimentoAdmin({
        telefone: conversaAtual.telefone,
        assumirHumano,
      });
      setAvisoOperacao(resultado.mensagem);
    });
  }

  function enviarComoAtendente(textoParaEnviar: string) {
    const limpo = textoParaEnviar.trim();
    if (!limpo || !conversaAtual.botPausado) return;

    setAvisoOperacao(null);
    const agora = horaAgoraCurta();
    const novaMsg: MensagemHistoricoConversa = {
      id: `att-${Date.now()}`,
      tipoRemetente: "ATENDENTE",
      nomeRemetente: `Atendente (${emailAdmin})`,
      texto: limpo,
      horario: agora,
      statusEntrega: whatsappMetaConectado ? "ENVIADA_META" : "REGISTRADA",
    };

    atualizarConversaLocal(conversaAtual.id, (atual) => ({
      ...atual,
      ultimaMensagemPreview: limpo,
      ultimoHorario: agora,
      historico: [...atual.historico, novaMsg],
    }));

    if (conversaAtual.ehDemonstracao) {
      return;
    }

    iniciarTransicao(async () => {
      const resultado = await enviarMensagemAtendenteAdmin({
        telefone: conversaAtual.telefone,
        texto: limpo,
      });
      if (!resultado.sucesso) {
        setAvisoOperacao(resultado.mensagem);
      }
    });
  }

  function lidarEnvioFormulario(evento: FormEvent) {
    evento.preventDefault();
    if (!textoAtendente.trim()) return;
    const texto = textoAtendente;
    setTextoAtendente("");
    enviarComoAtendente(texto);
  }

  function publicarMidiaNaConversa(
    arquivo: File,
    tipoMidia: "IMAGEM" | "AUDIO",
    duracaoSegundos?: number
  ) {
    if (!conversaAtual.botPausado) return;
    setAvisoOperacao(null);
    const agora = horaAgoraCurta();
    const urlTemporaria = URL.createObjectURL(arquivo);
    const legenda =
      textoAtendente.trim() ||
      (tipoMidia === "IMAGEM" ? "Foto enviada pelo atendente" : "Mensagem de voz");
    setTextoAtendente("");

    const novaMsg: MensagemHistoricoConversa = {
      id: `midia-${Date.now()}`,
      tipoRemetente: "ATENDENTE",
      nomeRemetente: `Atendente (${emailAdmin})`,
      texto: legenda,
      horario: agora,
      tipoMidia,
      urlMidia: urlTemporaria,
      mimeMidia: arquivo.type,
      duracaoSegundos: duracaoSegundos ?? null,
      statusEntrega: whatsappMetaConectado ? "ENVIADA_META" : "REGISTRADA",
    };

    atualizarConversaLocal(conversaAtual.id, (atual) => ({
      ...atual,
      ultimaMensagemPreview:
        tipoMidia === "IMAGEM" ? `📷 ${legenda}` : "🎤 Mensagem de áudio",
      ultimoHorario: agora,
      historico: [...atual.historico, novaMsg],
    }));

    if (conversaAtual.ehDemonstracao) {
      return;
    }

    const formData = new FormData();
    formData.append("telefone", conversaAtual.telefone);
    formData.append("tipoMidia", tipoMidia);
    formData.append("legenda", legenda);
    if (duracaoSegundos) {
      formData.append("duracaoSegundos", String(duracaoSegundos));
    }
    formData.append("arquivo", arquivo);

    iniciarTransicao(async () => {
      const res = await enviarMidiaAtendenteAdmin(formData);
      if (!res.sucesso) {
        setAvisoOperacao(res.mensagem);
      }
    });
  }

  async function iniciarGravacaoMicrofone() {
    setAvisoOperacao(null);
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setAvisoOperacao(
        "Microfone direto requer HTTPS ou localhost. Use o botão ao lado para anexar um arquivo de áudio do aparelho."
      );
      refInputAudio.current?.click();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeSuportado = MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : MediaRecorder.isTypeSupported("audio/ogg")
          ? "audio/ogg"
          : "";
      const gravador = mimeSuportado
        ? new MediaRecorder(stream, { mimeType: mimeSuportado })
        : new MediaRecorder(stream);

      refChunksAudio.current = [];
      refMediaRecorder.current = gravador;
      setSegundosGravacao(0);
      setGravandoAudio(true);

      gravador.ondataavailable = (ev) => {
        if (ev.data.size > 0) refChunksAudio.current.push(ev.data);
      };

      gravador.start();
      refTimerGravacao.current = setInterval(() => {
        setSegundosGravacao((s) => s + 1);
      }, 1000);
    } catch {
      setAvisoOperacao(
        "Permissão de microfone negada ou indisponível nesta conexão. Você pode anexar um áudio gravado pelo ícone de arquivo."
      );
    }
  }

  function finalizarGravacaoMicrofone(cancelar: boolean) {
    if (refTimerGravacao.current) {
      clearInterval(refTimerGravacao.current);
      refTimerGravacao.current = null;
    }
    const gravador = refMediaRecorder.current;
    const duracaoFinal = Math.max(1, segundosGravacao);
    setGravandoAudio(false);

    if (!gravador) return;

    gravador.onstop = () => {
      gravador.stream.getTracks().forEach((track) => track.stop());
      if (cancelar || refChunksAudio.current.length === 0) {
        refChunksAudio.current = [];
        return;
      }
      const tipo = gravador.mimeType || "audio/webm";
      const blob = new Blob(refChunksAudio.current, { type: tipo });
      const extensao = tipo.includes("ogg") ? "ogg" : "webm";
      const arquivo = new File([blob], `audio-atendente.${extensao}`, {
        type: tipo,
      });
      publicarMidiaNaConversa(arquivo, "AUDIO", duracaoFinal);
    };

    if (gravador.state !== "inactive") {
      gravador.stop();
    }
  }

  const contagemHistorico = {
    total: conversaAtual.historico.filter((m) => m.tipoRemetente !== "SISTEMA")
      .length,
    usuario: conversaAtual.historico.filter((m) => m.tipoRemetente === "USUARIO")
      .length,
    bot: conversaAtual.historico.filter((m) => m.tipoRemetente === "BOT").length,
    atendente: conversaAtual.historico.filter(
      (m) => m.tipoRemetente === "ATENDENTE"
    ).length,
  };

  function emitirProtocoloManual(enviarAoCliente: boolean) {
    if (!conversaAtual) return;
    setAvisoOperacao(null);

    if (conversaAtual.ehDemonstracao) {
      const protoDemo =
        conversaAtual.numeroProtocolo || gerarNumeroProtocoloCompra();
      setConversas((ant) =>
        ant.map((c) =>
          c.id === conversaAtual.id
            ? {
                ...c,
                numeroProtocolo: protoDemo,
                compraIniciadaEm: new Date().toISOString(),
                historico: [
                  ...c.historico,
                  {
                    id: `proto-demo-${Date.now()}`,
                    tipoRemetente: "SISTEMA",
                    nomeRemetente: "Protocolo de Compra",
                    texto: `📋 Protocolo gerado (demonstração): ${protoDemo}`,
                    horario: horaAgoraCurta(),
                  },
                ],
              }
            : c
        )
      );
      setAvisoOperacao(`Protocolo ${protoDemo} gerado na conversa de demonstração.`);
      return;
    }

    iniciarTransicao(async () => {
      const res = await gerarProtocoloCompraConversaAdmin({
        telefone: conversaAtual.telefone,
        enviarAoCliente,
      });

      if (!res.sucesso) {
        setAvisoOperacao(res.mensagem);
        return;
      }

      const proto = res.numeroProtocolo ?? null;
      setConversas((ant) =>
        ant.map((c) =>
          c.id === conversaAtual.id
            ? {
                ...c,
                numeroProtocolo: proto,
                compraIniciadaEm: c.compraIniciadaEm ?? new Date().toISOString(),
                historico: [
                  ...c.historico,
                  {
                    id: `proto-${Date.now()}`,
                    tipoRemetente: enviarAoCliente ? "ATENDENTE" : "SISTEMA",
                    nomeRemetente: enviarAoCliente
                      ? `Atendente (${emailAdmin})`
                      : "Protocolo de Compra",
                    texto: enviarAoCliente
                      ? `📋 *Protocolo da sua compra PedePeça:* ${proto}`
                      : `📋 Protocolo de compra gerado: ${proto}`,
                    horario: horaAgoraCurta(),
                    statusEntrega: res.statusEntrega,
                  },
                ],
              }
            : c
        )
      );
      setAvisoOperacao(res.mensagem);
    });
  }

  function confirmarEncerramentoEArquivamento() {
    if (!conversaAtual) return;
    setAvisoOperacao(null);

    if (conversaAtual.ehDemonstracao) {
      const protoDemo =
        conversaAtual.numeroProtocolo ||
        (motivoEncerramento === "COMPRA_CONCLUIDA" || gerarProtocoloAoEncerrar
          ? gerarNumeroProtocoloCompra()
          : null);
      const restantes = conversas.filter((c) => c.id !== conversaAtual.id);
      setModalEncerrarAberto(false);
      setObsEncerramento("");
      if (restantes.length > 0) {
        setConversas(restantes);
        setConversaId(restantes[0].id);
      }
      setAvisoOperacao(
        protoDemo
          ? `Conversa de demonstração encerrada (Protocolo ${protoDemo}). Conversas reais do WhatsApp são salvas permanentemente em Conversas Arquivadas.`
          : "Conversa de demonstração encerrada. Conversas reais do WhatsApp são salvas permanentemente em Conversas Arquivadas."
      );
      return;
    }

    iniciarTransicao(async () => {
      const res = await encerrarEArquivarConversaAdmin({
        telefone: conversaAtual.telefone,
        motivo: motivoEncerramento,
        observacoes: obsEncerramento,
        enviarMensagemCliente: enviarDespedidaCliente,
        gerarProtocoloSeAusente: gerarProtocoloAoEncerrar,
      });

      if (!res.sucesso) {
        setAvisoOperacao(res.mensagem);
        return;
      }

      setModalEncerrarAberto(false);
      setObsEncerramento("");
      setGerarProtocoloAoEncerrar(false);
      setContadorArquivadas((n) => n + 1);

      const restantes = conversas.filter((c) => c.id !== conversaAtual.id);
      if (restantes.length > 0) {
        setConversas(restantes);
        setConversaId(restantes[0].id);
      }
      setVisaoMobile("LISTA");
      setAvisoOperacao(res.mensagem);
    });
  }

  async function copiarProtocoloAtual(numero: string) {
    try {
      await navigator.clipboard.writeText(numero);
      setProtocoloCopiado(true);
      setTimeout(() => setProtocoloCopiado(false), 2000);
    } catch {
      // ignora erro de permissão clipboard
    }
  }

  const conteudoDetalhesVerificacao = (
    <div className="flex h-full flex-col overflow-y-auto bg-slate-50 p-4 dark:bg-[#0e1b2d]">
      <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-[#243955]">
        <div className="flex items-center gap-2">
          <Info className="h-4 w-4 text-[#0f294a] dark:text-orange-400" />
          <h2 className="text-[11px] font-extrabold uppercase tracking-wider text-[#0f294a] dark:text-white">
            Detalhes para Verificação
          </h2>
        </div>
        <button
          type="button"
          onClick={() => setDetalhesAbertoMobile(false)}
          className="rounded-lg p-1 text-slate-500 hover:bg-slate-200 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white xl:hidden"
          aria-label="Fechar detalhes"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Status Bot vs Humano */}
      <div className="superficie-card mt-4 rounded-2xl p-3.5">
        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
          Modo atual da conversa
        </p>
        <div className="mt-2 flex items-center gap-2">
          {conversaAtual.botPausado ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-orange-200 bg-orange-50 px-2.5 py-1 text-xs font-bold text-orange-800 dark:border-orange-500/35 dark:bg-orange-500/15 dark:text-orange-200">
              <Headset className="h-3.5 w-3.5" />
              Atendimento Humano
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-green-200 bg-green-50 px-2.5 py-1 text-xs font-bold text-green-800 dark:border-green-500/35 dark:bg-green-500/15 dark:text-green-200">
              <Bot className="h-3.5 w-3.5" />
              Bot Automático (Verificação)
            </span>
          )}
        </div>
        <p className="mt-2 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
          {conversaAtual.botPausado
            ? `Bot pausado. Responsável: ${conversaAtual.atendenteResponsavel ?? emailAdmin}.`
            : "O bot está respondendo automaticamente. Assuma apenas se precisar intervir com o cliente."}
        </p>
      </div>

      {/* Protocolo de Compra da Conversa */}
      <div className="superficie-card mt-3 space-y-2 rounded-2xl p-3.5 text-xs">
        <div className="flex items-center justify-between gap-2">
          <p className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            <FileBadge2 className="h-3.5 w-3.5 text-[#c2410c] dark:text-[#f97316]" />
            Protocolo de Compra
          </p>
          {conversaAtual.numeroProtocolo && (
            <button
              type="button"
              onClick={() => copiarProtocoloAtual(conversaAtual.numeroProtocolo!)}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-bold text-[#0f294a] hover:bg-slate-100 dark:border-[#243955] dark:bg-[#0b1626] dark:text-slate-200"
            >
              {protocoloCopiado ? (
                <>
                  <Check className="h-3 w-3 text-green-600" />
                  Copiado
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  Copiar
                </>
              )}
            </button>
          )}
        </div>

        {conversaAtual.numeroProtocolo ? (
          <div className="rounded-xl border border-green-200 bg-green-50 px-3 py-2 dark:border-green-500/35 dark:bg-green-500/15">
            <p className="numero-tabular font-mono text-sm font-extrabold tracking-wide text-green-900 dark:text-green-200">
              {conversaAtual.numeroProtocolo}
            </p>
            <p className="mt-0.5 text-[10px] font-medium text-green-800/80 dark:text-green-300/80">
              Emitido a partir do momento da compra • preservado ao arquivar.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
              Emitido automaticamente quando o cliente confirmar compra/pagamento
              no fluxo, ou clique abaixo:
            </p>
            <button
              type="button"
              disabled={pendente}
              onClick={() => emitirProtocoloManual(true)}
              className="inline-flex min-h-[34px] w-full items-center justify-center gap-1.5 rounded-xl border border-orange-300 bg-orange-50 px-3 text-[11px] font-extrabold text-orange-900 transition hover:bg-orange-100 disabled:opacity-50 dark:border-orange-500/40 dark:bg-orange-500/15 dark:text-orange-200"
            >
              <FileBadge2 className="h-3.5 w-3.5" />
              Gerar e Enviar Protocolo
            </button>
          </div>
        )}
      </div>

      {/* Dados do Contato */}
      <div className="superficie-card mt-3 space-y-2.5 rounded-2xl p-3.5 text-xs">
        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
          Usuário Final
        </p>
        <div className="flex items-center gap-2 text-slate-800 dark:text-slate-100">
          {conversaAtual.papel === "OFICINA" ? (
            <Wrench className="h-3.5 w-3.5 shrink-0 text-[#0f294a] dark:text-blue-300" />
          ) : (
            <Store className="h-3.5 w-3.5 shrink-0 text-orange-600 dark:text-orange-400" />
          )}
          <span className="font-extrabold text-[#0f294a] dark:text-white">
            {conversaAtual.nomeContato}
          </span>
        </div>
        <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
          <Phone className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-slate-500" />
          <span className="numero-tabular font-mono text-[11px] font-medium">
            {conversaAtual.telefoneExibicao}
          </span>
        </div>
        <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-slate-500" />
          <span>{conversaAtual.cidade}</span>
        </div>
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-600 dark:border-[#243955] dark:bg-[#0b1626] dark:text-slate-300">
          Etapa atual:{" "}
          <strong className="text-[#0f294a] dark:text-orange-300">
            {conversaAtual.etapaAtual}
          </strong>
        </div>
      </div>

      {/* Resumo da Cotação / Verificação */}
      <div className="superficie-card mt-3 space-y-2 rounded-2xl p-3.5 text-xs">
        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
          Verificação de Peça & Pagamento
        </p>
        <dl className="space-y-1.5 text-[11px]">
          <div>
            <dt className="text-slate-500 dark:text-slate-400">Peça solicitada</dt>
            <dd className="font-bold text-[#0f294a] dark:text-white">
              {conversaAtual.resumoVerificacao.pecaAtual}
            </dd>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <dt className="text-slate-500 dark:text-slate-400">Condição</dt>
              <dd className="font-semibold text-slate-800 dark:text-slate-100">
                {conversaAtual.resumoVerificacao.condicaoDesejada}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500 dark:text-slate-400">Ofertas</dt>
              <dd className="numero-tabular font-extrabold text-green-700 dark:text-green-400">
                {conversaAtual.resumoVerificacao.totalOfertas} recebida(s)
              </dd>
            </div>
          </div>
          <div>
            <dt className="text-slate-500 dark:text-slate-400">
              Melhor opção / status
            </dt>
            <dd className="font-medium text-slate-800 dark:text-slate-200">
              {conversaAtual.resumoVerificacao.melhorOfertaResumo}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500 dark:text-slate-400">Pagamento</dt>
            <dd className="font-bold text-orange-700 dark:text-orange-300">
              {conversaAtual.resumoVerificacao.pagamentoStatus}
            </dd>
          </div>
        </dl>
      </div>

      {/* Auditoria do Histórico */}
      <div className="superficie-card mt-3 rounded-2xl p-3.5">
        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
          Histórico registrado ({contagemHistorico.total} msgs)
        </p>
        <div className="mt-2 grid grid-cols-3 gap-1.5 text-center text-[11px]">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-2 dark:border-[#243955] dark:bg-[#0b1626]">
            <span className="numero-tabular block font-extrabold text-[#0f294a] dark:text-white">
              {contagemHistorico.usuario}
            </span>
            <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
              Cliente
            </span>
          </div>
          <div className="rounded-lg border border-blue-100 bg-blue-50/70 p-2 dark:border-blue-500/30 dark:bg-blue-500/15">
            <span className="numero-tabular block font-extrabold text-blue-800 dark:text-blue-200">
              {contagemHistorico.bot}
            </span>
            <span className="text-[10px] font-medium text-slate-600 dark:text-slate-300">
              Bot
            </span>
          </div>
          <div className="rounded-lg border border-orange-100 bg-orange-50/70 p-2 dark:border-orange-500/30 dark:bg-orange-500/15">
            <span className="numero-tabular block font-extrabold text-orange-700 dark:text-orange-300">
              {contagemHistorico.atendente}
            </span>
            <span className="text-[10px] font-medium text-slate-600 dark:text-slate-300">
              Humano
            </span>
          </div>
        </div>
      </div>

      {/* Atalhos */}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Link
          href="/admin/fluxos"
          className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-2 text-[11px] font-bold text-[#0f294a] transition hover:border-orange-300 hover:bg-orange-50 dark:border-[#243955] dark:bg-[#122136] dark:text-slate-100 dark:hover:border-orange-400/50 dark:hover:bg-[#192d48]"
        >
          <GitBranch className="h-3.5 w-3.5 text-orange-600 dark:text-orange-400" />
          Fluxo Bot
        </Link>
        <Link
          href="/admin/arquivados"
          className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-2 text-[11px] font-bold text-[#0f294a] transition hover:border-amber-300 hover:bg-amber-50 dark:border-[#243955] dark:bg-[#122136] dark:text-slate-100 dark:hover:border-amber-400/50 dark:hover:bg-[#192d48]"
        >
          <Archive className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
          Arquivadas
        </Link>
      </div>

      {conversaAtual.botPausado && (
        <button
          type="button"
          disabled={pendente}
          onClick={() => {
            setDetalhesAbertoMobile(false);
            setModalEncerrarAberto(true);
          }}
          className="mt-2 inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 text-xs font-extrabold text-red-700 transition hover:bg-red-100 disabled:opacity-50 dark:border-red-500/35 dark:bg-red-500/15 dark:text-red-200 dark:hover:bg-red-500/25"
        >
          <CheckCircle2 className="h-4 w-4" />
          Encerrar e Arquivar Atendimento
        </button>
      )}
    </div>
  );

  return (
    <div className="flex flex-col gap-3">
      {/* Cabeçalho Compacto de 1 Linha */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="hidden text-lg font-extrabold tracking-tight text-[#0f294a] dark:text-white lg:block">
            Central WhatsApp — Atendimento e Verificação
          </h1>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ${
              whatsappMetaConectado
                ? "border border-green-200 bg-green-50 text-green-800 dark:border-green-500/35 dark:bg-green-500/15 dark:text-green-200"
                : "border border-orange-200 bg-orange-50 text-orange-800 dark:border-orange-500/35 dark:bg-orange-500/15 dark:text-orange-200"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                whatsappMetaConectado ? "bg-green-600 dark:bg-green-400" : "bg-orange-500"
              }`}
            />
            {whatsappMetaConectado
              ? rotuloCanalWhatsapp || "Meta Cloud API Online"
              : "Modo Local"}
          </span>
          <span className="numero-tabular hidden text-xs font-medium text-slate-500 dark:text-slate-400 sm:inline">
            • {totalAfiliadosAtivos} loja(s) • {totalPecasCatalogo} peça(s)
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/arquivados"
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-900 transition hover:bg-amber-100 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-200 dark:hover:bg-amber-500/25"
          >
            <Archive className="h-3.5 w-3.5 text-amber-700 dark:text-amber-300" />
            Arquivadas
            {contadorArquivadas > 0 && (
              <span className="numero-tabular rounded-full bg-amber-200/80 px-1.5 text-[10px] font-extrabold text-amber-950 dark:bg-amber-400/25 dark:text-amber-100">
                {contadorArquivadas}
              </span>
            )}
          </Link>

          <Link
            href="/admin/canais"
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-green-200 bg-green-50 px-3 py-1.5 text-xs font-bold text-green-800 transition hover:bg-green-100 dark:border-green-500/35 dark:bg-green-500/15 dark:text-green-200 dark:hover:bg-green-500/25"
          >
            <Radio className="h-3.5 w-3.5 text-green-600 dark:text-green-400" />
            Conectar WhatsApp
          </Link>

          <Link
            href="/admin/fluxos"
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-orange-200 bg-orange-50 px-3 py-1.5 text-xs font-bold text-orange-800 transition hover:bg-orange-100 dark:border-orange-500/35 dark:bg-orange-500/15 dark:text-orange-200 dark:hover:bg-orange-500/25"
          >
            <GitBranch className="h-3.5 w-3.5 text-orange-600 dark:text-orange-400" />
            Desenhar Fluxo do Bot
          </Link>
        </div>
      </div>

      {migracao0005Pendente && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-[11px] text-amber-900 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-200">
          <strong>Dica de banco:</strong> rode{" "}
          <code>supabase/migrations/0005_historico_conversas_atendimento.sql</code>{" "}
          no SQL Editor do Supabase para salvar permanentemente o histórico de
          mensagens (<code>whatsapp_messages</code>) e o status de pausa do bot.
        </div>
      )}

      {/* Workspace Travado na Altura e Largura Útil da Viewport (WhatsApp Claro/Escuro Real + Detalhes) */}
      <div
        className={`superficie-card relative flex h-[calc(100dvh-10.5rem)] min-h-[460px] flex-col overflow-hidden rounded-2xl bg-white dark:bg-[#111b21] lg:grid lg:h-[calc(100dvh-4.5rem)] lg:min-h-[560px] lg:grid-cols-[270px_minmax(0,1fr)] ${
          mostrarDetalhesDesktop
            ? "xl:grid-cols-[290px_minmax(0,1fr)_300px]"
            : "xl:grid-cols-[290px_minmax(0,1fr)]"
        }`}
      >
        {/* COLUNA 1: LISTA DE CONVERSAS */}
        <section
          aria-label="Lista de conversas e histórico"
          className={`${
            visaoMobile === "LISTA" ? "flex" : "hidden"
          } min-h-0 min-w-0 flex-1 flex-col bg-white dark:bg-[#111b21] lg:flex lg:h-full lg:border-r lg:border-slate-200 dark:lg:border-white/10`}
        >
          <div className="shrink-0 space-y-2.5 border-b border-slate-200 bg-slate-50/70 p-3 dark:border-white/10 dark:bg-[#111b21]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={termoBusca}
                onChange={(e) => setTermoBusca(e.target.value)}
                placeholder="Buscar cliente, peça ou cidade..."
                className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-[#075e54] focus:outline-none dark:border-white/10 dark:bg-[#202c33] dark:text-white dark:placeholder:text-slate-400 dark:focus:border-orange-400 sm:text-xs"
              />
            </div>

            <div className="grid grid-cols-3 gap-1.5 text-xs font-bold sm:text-[11px]">
              {(["TODAS", "HUMANO", "BOT"] as const).map((aba) => (
                <button
                  key={aba}
                  type="button"
                  onClick={() => setFiltroModo(aba)}
                  className={`min-h-[34px] rounded-lg transition ${
                    filtroModo === aba
                      ? "bg-[#0f294a] text-white shadow-xs dark:bg-orange-600"
                      : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:bg-[#202c33] dark:text-slate-200 dark:hover:bg-[#2a3942]"
                  }`}
                >
                  {aba === "TODAS"
                    ? "Todas"
                    : aba === "HUMANO"
                      ? "Humano"
                      : "Bot"}
                </button>
              ))}
            </div>
          </div>

          <div className="min-h-0 flex-1 divide-y divide-slate-100 overflow-y-auto dark:divide-white/[0.06]">
            {conversasFiltradas.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                Nenhuma conversa neste filtro.
              </div>
            ) : (
              conversasFiltradas.map((conversa) => {
                const selecionada = conversa.id === conversaAtual.id;
                return (
                  <button
                    key={conversa.id}
                    type="button"
                    onClick={() => abrirConversa(conversa.id)}
                    className={`flex min-h-[74px] w-full items-center gap-3 px-3.5 py-3 text-left transition ${
                      selecionada
                        ? "lg:border-l-4 lg:border-l-orange-500 lg:bg-blue-50/70 dark:lg:bg-[#2a3942]"
                        : "hover:bg-slate-50 active:bg-slate-100 dark:hover:bg-[#202c33]/80 dark:active:bg-[#2a3942]"
                    }`}
                  >
                    <div className="relative shrink-0">
                      <span
                        className={`flex h-10 w-10 items-center justify-center rounded-full ${
                          conversa.papel === "OFICINA"
                            ? "bg-blue-50 text-[#0f294a] ring-1 ring-blue-200 dark:bg-blue-500/20 dark:text-blue-200 dark:ring-blue-400/30"
                            : "bg-orange-50 text-orange-700 ring-1 ring-orange-200 dark:bg-orange-500/20 dark:text-orange-200 dark:ring-orange-400/30"
                        }`}
                      >
                        {conversa.papel === "OFICINA" ? (
                          <Wrench className="h-4 w-4" />
                        ) : (
                          <Store className="h-4 w-4" />
                        )}
                      </span>
                      <span
                        title={
                          conversa.botPausado
                            ? "Atendimento humano ativo"
                            : "Bot automático"
                        }
                        className={`absolute right-0 bottom-0 h-3 w-3 rounded-full border-2 border-white dark:border-[#111b21] ${
                          conversa.botPausado ? "bg-orange-500" : "bg-green-500"
                        }`}
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-[13px] font-extrabold text-[#0f294a] dark:text-white">
                          {conversa.nomeContato}
                        </p>
                        <span className="numero-tabular shrink-0 text-[10px] font-medium text-slate-500 dark:text-slate-400">
                          {conversa.ultimoHorario}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-slate-600 dark:text-slate-400">
                        {conversa.ultimaMensagemPreview.replace(/\*/g, "")}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                            conversa.botPausado
                              ? "bg-orange-100 text-orange-800 dark:bg-orange-500/20 dark:text-orange-200"
                              : "bg-green-100 text-green-800 dark:bg-green-500/20 dark:text-green-200"
                          }`}
                        >
                          {conversa.botPausado ? "Humano" : "Bot"}
                        </span>
                        <span className="truncate rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-white/10 dark:text-slate-300">
                          {conversa.cidade}
                        </span>
                        {conversa.numeroProtocolo && (
                          <span className="numero-tabular rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-emerald-800 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-200">
                            {conversa.numeroProtocolo}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* COLUNA 2: HISTÓRICO & CONVERSA ATENDENTE <-> USUÁRIO FINAL (WhatsApp Claro/Escuro) */}
        <section
          aria-label="Histórico e atendimento da conversa"
          className={`${
            visaoMobile === "CHAT" ? "flex" : "hidden"
          } min-h-0 min-w-0 flex-1 flex-col lg:flex lg:h-full ${
            mostrarDetalhesDesktop
              ? "xl:border-r xl:border-slate-200 dark:xl:border-white/10"
              : ""
          }`}
        >
          {/* Cabeçalho Fixo da Conversa */}
          <div className="flex shrink-0 items-center justify-between gap-2 bg-[#075e54] px-3 py-2.5 text-white dark:border-b dark:border-white/10 dark:bg-[#202c33] sm:px-4">
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                type="button"
                onClick={() => setVisaoMobile("LISTA")}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white hover:bg-white/15 lg:hidden"
                aria-label="Voltar para lista de conversas"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>

              <div className="min-w-0 leading-tight">
                <div className="flex items-center gap-2">
                  <p className="truncate text-sm font-extrabold text-white">
                    {conversaAtual.nomeContato}
                  </p>
                  <span
                    className={`hidden rounded-full px-2 py-0.5 text-[10px] font-bold sm:inline-flex ${
                      conversaAtual.botPausado
                        ? "bg-orange-500 text-white"
                        : "bg-white/20 text-emerald-50"
                    }`}
                  >
                    {conversaAtual.botPausado ? "Atendente ativo" : "Bot ativo"}
                  </span>
                  {conversaAtual.numeroProtocolo && (
                    <span className="numero-tabular hidden rounded-full border border-emerald-300/40 bg-emerald-500/25 px-2 py-0.5 font-mono text-[10px] font-extrabold text-emerald-50 md:inline-flex">
                      {conversaAtual.numeroProtocolo}
                    </span>
                  )}
                </div>
                <p className="truncate text-[11px] text-emerald-100 dark:text-slate-300">
                  {conversaAtual.cidade} • {conversaAtual.telefoneExibicao}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => setDetalhesAbertoMobile(true)}
                className="inline-flex h-9 items-center gap-1 rounded-xl border border-white/25 bg-white/15 px-2.5 text-[11px] font-bold text-white hover:bg-white/25 xl:hidden"
              >
                <Info className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Detalhes</span>
              </button>

              <button
                type="button"
                onClick={() => setMostrarDetalhesDesktop((v) => !v)}
                title={
                  mostrarDetalhesDesktop
                    ? "Ocultar painel de detalhes (expandir conversa)"
                    : "Mostrar painel de detalhes"
                }
                aria-pressed={mostrarDetalhesDesktop}
                className="hidden h-9 items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-2.5 text-[11px] font-bold text-white transition hover:bg-white/20 xl:inline-flex"
              >
                {mostrarDetalhesDesktop ? (
                  <>
                    <PanelRightClose className="h-3.5 w-3.5" />
                    <span>Expandir chat</span>
                  </>
                ) : (
                  <>
                    <PanelRightOpen className="h-3.5 w-3.5" />
                    <span>Detalhes</span>
                  </>
                )}
              </button>

              {conversaAtual.botPausado ? (
                <>
                  <button
                    type="button"
                    disabled={pendente}
                    onClick={() => alternarAssumirOuDevolver(false)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/30 bg-white/15 px-3 text-[11px] font-extrabold text-white transition hover:bg-white/25 disabled:opacity-50"
                  >
                    <Bot className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Devolver ao Bot</span>
                  </button>

                  <button
                    type="button"
                    disabled={pendente}
                    onClick={() => setModalEncerrarAberto(true)}
                    title="Encerrar conversa e arquivar histórico"
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-red-300/45 bg-red-600/90 px-3 text-[11px] font-extrabold text-white shadow-xs transition hover:bg-red-700 disabled:opacity-50"
                  >
                    <Archive className="h-3.5 w-3.5" />
                    <span>Encerrar</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={pendente}
                  onClick={() => alternarAssumirOuDevolver(true)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-orange-500 px-3 text-[11px] font-extrabold text-white shadow-xs transition hover:bg-orange-600 disabled:opacity-50"
                >
                  <Headset className="h-3.5 w-3.5" />
                  <span>Assumir</span>
                </button>
              )}
            </div>
          </div>

          {avisoOperacao && (
            <div className="shrink-0 border-b border-green-200 bg-green-50 px-4 py-1.5 text-[11px] font-semibold text-green-900 dark:border-white/10 dark:bg-[#182229] dark:text-green-200">
              {avisoOperacao}
            </div>
          )}

          {/* Histórico Completo (WhatsApp Claro/Escuro Real) */}
          <div
            ref={refAreaMensagens}
            className="fundo-whatsapp-claro min-h-0 flex-1 space-y-2.5 overflow-y-auto px-3 py-4 sm:px-5"
          >
            <div className="mb-2 flex justify-center">
              <span className="rounded-lg border border-slate-200/80 bg-white/95 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-600 shadow-xs dark:border-white/10 dark:bg-[#182229]/95 dark:text-slate-300">
                Histórico da Conversa
              </span>
            </div>

            {conversaAtual.historico.map((msg) => {
              if (msg.tipoRemetente === "SISTEMA") {
                return (
                  <div key={msg.id} className="flex justify-center py-1">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-[#fff8dc] px-3 py-1 text-[11px] font-semibold text-amber-950 shadow-xs dark:border-white/10 dark:bg-[#182229]/95 dark:text-amber-200">
                      <ShieldCheck className="h-3 w-3 text-amber-700 dark:text-orange-400" />
                      {msg.texto} • {msg.horario}
                    </span>
                  </div>
                );
              }

              const ehUsuarioFinal = msg.tipoRemetente === "USUARIO";
              const ehAtendente = msg.tipoRemetente === "ATENDENTE";

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    ehUsuarioFinal ? "items-start" : "items-end"
                  }`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed shadow-xs sm:max-w-[74%] xl:max-w-[66%] ${
                      ehUsuarioFinal
                        ? "rounded-tl-xs border border-slate-200/80 bg-white text-slate-900 dark:border-white/10 dark:bg-[#202c33] dark:text-[#e9edef]"
                        : ehAtendente
                          ? "rounded-tr-xs border border-green-200/80 bg-[#d9fdd3] text-slate-900 dark:border-transparent dark:bg-[#005c4b] dark:text-[#e9edef]"
                          : "rounded-tr-xs border border-sky-200 bg-[#e0f2fe] text-slate-900 dark:border-blue-400/25 dark:bg-[#14334a] dark:text-[#e9edef]"
                    }`}
                  >
                    <p
                      className={`mb-1 flex items-center gap-1 text-[10px] font-extrabold ${
                        ehUsuarioFinal
                          ? "text-[#0f294a] dark:text-sky-300"
                          : ehAtendente
                            ? "text-green-800 dark:text-orange-200"
                            : "text-blue-800 dark:text-blue-200"
                      }`}
                    >
                      {ehUsuarioFinal ? null : ehAtendente ? (
                        <UserCheck className="h-3 w-3" />
                      ) : (
                        <Bot className="h-3 w-3" />
                      )}
                      {msg.nomeRemetente}
                    </p>

                    {msg.tipoMidia === "IMAGEM" && msg.urlMidia && (
                      <button
                        type="button"
                        onClick={() =>
                          setImagemAmpliada({
                            url: msg.urlMidia!,
                            legenda: msg.texto,
                          })
                        }
                        className="mb-2 block overflow-hidden rounded-xl border border-slate-200 bg-slate-100 text-left transition hover:opacity-95 dark:border-white/10 dark:bg-black/30"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={msg.urlMidia}
                          alt={msg.texto || "Foto enviada no chat"}
                          className="max-h-48 w-full max-w-[300px] object-cover"
                        />
                        <span className="block bg-white px-2.5 py-1 text-[10px] font-bold text-[#075e54] dark:bg-black/40 dark:text-emerald-300">
                          Toque para ampliar foto
                        </span>
                      </button>
                    )}

                    {msg.tipoMidia === "AUDIO" && msg.urlMidia && (
                      <div className="mb-2 rounded-xl border border-slate-200/80 bg-black/[0.04] p-2.5 dark:border-white/10 dark:bg-black/25">
                        <div className="mb-1.5 flex items-center justify-between text-[10px] font-bold text-[#075e54] dark:text-emerald-300">
                          <span className="inline-flex items-center gap-1">
                            <Mic className="h-3 w-3" />
                            Áudio WhatsApp
                          </span>
                          {msg.duracaoSegundos ? (
                            <span className="numero-tabular">
                              0:{String(msg.duracaoSegundos).padStart(2, "0")}
                            </span>
                          ) : null}
                        </div>
                        <audio
                          controls
                          preload="metadata"
                          src={msg.urlMidia}
                          className="h-9 w-full max-w-[260px]"
                        />
                      </div>
                    )}

                    <p className="whitespace-pre-line break-words">
                      {formatarTextoWhatsapp(msg.texto)}
                    </p>

                    {msg.botoes && msg.botoes.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1 border-t border-slate-200/70 pt-2 dark:border-white/10">
                        {msg.botoes.map((botao) => (
                          <span
                            key={botao}
                            className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-bold text-[#008069] dark:border-white/15 dark:bg-black/25 dark:text-[#25d366]"
                          >
                            [{botao}]
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="mt-1 flex items-center justify-end gap-1 text-[10px] text-slate-500 dark:text-slate-300/75">
                      <span className="numero-tabular">{msg.horario}</span>
                      {!ehUsuarioFinal && (
                        <span className="font-bold text-sky-600 dark:text-sky-400">
                          ✓✓
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Rodapé Fixo: Modo Somente Verificação (Bot) OU Barra do Atendente */}
          {!conversaAtual.botPausado ? (
            <div className="flex shrink-0 flex-col items-center justify-between gap-2.5 border-t border-slate-200 bg-slate-50 px-4 py-3 dark:border-white/10 dark:bg-[#182229] sm:flex-row">
              <div className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                <Bot className="h-4 w-4 shrink-0 text-[#075e54] dark:text-green-400" />
                <span>
                  <strong className="text-[#0f294a] dark:text-white">
                    Modo verificação:
                  </strong>{" "}
                  o Bot automático está conduzindo esta conversa.
                </span>
              </div>
              <button
                type="button"
                disabled={pendente}
                onClick={() => alternarAssumirOuDevolver(true)}
                className="inline-flex min-h-[38px] w-full shrink-0 items-center justify-center gap-1.5 rounded-xl bg-orange-600 px-4 text-xs font-extrabold text-white shadow-xs transition hover:bg-orange-700 sm:w-auto"
              >
                <Headset className="h-3.5 w-3.5" />
                Assumir para falar com cliente
              </button>
            </div>
          ) : (
            <div className="relative shrink-0 border-t border-slate-200 bg-[#f0f2f5] dark:border-white/10 dark:bg-[#202c33]">
              {/* Menu flutuante ao digitar /atalho */}
              {textoAtendente.startsWith("/") && (
                <div className="border-b border-orange-200 bg-white px-3 py-2 shadow-sm dark:border-orange-500/30 dark:bg-[#111b21]">
                  <p className="mb-1.5 text-[10px] font-extrabold uppercase tracking-wider text-orange-700 dark:text-orange-300">
                    Atalhos de Mensagem Rápida
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {mensagensRapidas
                      .filter((m) =>
                        m.atalho
                          .toLowerCase()
                          .includes(
                            textoAtendente.slice(1).trim().toLowerCase()
                          )
                      )
                      .slice(0, 6)
                      .map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() =>
                            setTextoAtendente(
                              aplicarVariaveisMensagemRapida(m.corpo, {
                                nomeContato: conversaAtual.nomeContato,
                                pecaAtual:
                                  conversaAtual.resumoVerificacao.pecaAtual,
                              })
                            )
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg border border-orange-200 bg-orange-50 px-2.5 py-1 text-[11px] font-bold text-[#0f294a] hover:bg-orange-100 dark:border-orange-500/35 dark:bg-orange-500/15 dark:text-orange-100"
                        >
                          <span className="font-mono text-orange-700 dark:text-orange-300">
                            /{m.atalho}
                          </span>
                          <span>{m.titulo}</span>
                        </button>
                      ))}
                  </div>
                </div>
              )}

              {/* Atalhos rápidos dinâmicos cadastrados em /admin/mensagens-rapidas */}
              <div className="flex items-center gap-1.5 overflow-x-auto border-b border-slate-200 bg-white/70 px-3 py-2 dark:border-white/10 dark:bg-[#182229]/70">
                {mensagensRapidas.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      setTextoAtendente(
                        aplicarVariaveisMensagemRapida(item.corpo, {
                          nomeContato: conversaAtual.nomeContato,
                          pecaAtual: conversaAtual.resumoVerificacao.pecaAtual,
                        })
                      )
                    }
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:border-orange-300 hover:bg-orange-50 hover:text-orange-900 dark:border-white/10 dark:bg-[#111b21] dark:text-slate-200 dark:hover:border-orange-400/50 dark:hover:text-white"
                  >
                    <span className="font-mono text-[10px] font-extrabold text-orange-600 dark:text-orange-400">
                      /{item.atalho}
                    </span>
                    <span>{item.titulo}</span>
                  </button>
                ))}
                <Link
                  href="/admin/mensagens-rapidas"
                  className="shrink-0 rounded-lg border border-dashed border-orange-300 bg-orange-50/70 px-2.5 py-1 text-[11px] font-bold text-orange-800 transition hover:bg-orange-100 dark:border-orange-500/40 dark:bg-orange-500/10 dark:text-orange-200"
                >
                  + Criar rápida
                </Link>
              </div>

              {/* Inputs ocultos de foto (câmera/galeria) e arquivo de áudio */}
              <input
                ref={refInputFoto}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  const arq = e.target.files?.[0];
                  if (arq) publicarMidiaNaConversa(arq, "IMAGEM");
                  e.target.value = "";
                }}
              />
              <input
                ref={refInputAudio}
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={(e) => {
                  const arq = e.target.files?.[0];
                  if (arq) publicarMidiaNaConversa(arq, "AUDIO");
                  e.target.value = "";
                }}
              />

              {gravandoAudio ? (
                <div className="flex items-center justify-between gap-2 px-3 py-2.5">
                  <div className="flex items-center gap-2 text-xs font-extrabold text-red-700 dark:text-red-300">
                    <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-red-600" />
                    Gravando áudio • 0:
                    {String(segundosGravacao).padStart(2, "0")}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => finalizarGravacaoMicrofone(true)}
                      className="inline-flex h-10 items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 text-xs font-bold text-red-700 hover:bg-red-100 dark:border-red-500/40 dark:bg-red-500/15 dark:text-red-200"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={() => finalizarGravacaoMicrofone(false)}
                      className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#16a34a] px-4 text-xs font-extrabold text-white hover:bg-[#15803d]"
                    >
                      <Square className="h-3.5 w-3.5 fill-current" />
                      Enviar Áudio
                    </button>
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={lidarEnvioFormulario}
                  className="flex items-center gap-1.5 px-2.5 py-2.5 sm:gap-2 sm:px-3"
                >
                  <button
                    type="button"
                    disabled={pendente}
                    onClick={() => refInputFoto.current?.click()}
                    title="Enviar foto (peça / comprovante)"
                    aria-label="Enviar foto"
                    className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 transition hover:border-orange-400 hover:text-orange-600 dark:border-white/10 dark:bg-[#111b21] dark:text-slate-200 dark:hover:border-orange-400/50 dark:hover:text-orange-300"
                  >
                    <Camera className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    disabled={pendente}
                    onClick={iniciarGravacaoMicrofone}
                    title="Gravar áudio pelo microfone"
                    aria-label="Gravar áudio"
                    className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 transition hover:border-orange-400 hover:text-orange-600 dark:border-white/10 dark:bg-[#111b21] dark:text-slate-200 dark:hover:border-orange-400/50 dark:hover:text-orange-300"
                  >
                    <Mic className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    disabled={pendente}
                    onClick={() => refInputAudio.current?.click()}
                    title="Anexar arquivo de áudio (.ogg, .mp3, .m4a)"
                    aria-label="Anexar arquivo de áudio"
                    className="hidden h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 transition hover:border-orange-400 hover:text-orange-600 dark:border-white/10 dark:bg-[#111b21] dark:text-slate-200 dark:hover:border-orange-400/50 dark:hover:text-orange-300 sm:flex"
                  >
                    <FileAudio className="h-4 w-4" />
                  </button>

                  <input
                    type="text"
                    value={textoAtendente}
                    onChange={(e) => setTextoAtendente(e.target.value)}
                    placeholder={`Responder para ${conversaAtual.nomeContato} (ou digite / para atalhos)...`}
                    className="min-h-[42px] min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900 placeholder:text-slate-400 focus:border-[#075e54] focus:outline-none dark:border-white/10 dark:bg-[#2a3942] dark:text-white dark:placeholder:text-slate-400 dark:focus:border-orange-400 sm:text-sm"
                  />
                  <button
                    type="submit"
                    disabled={pendente}
                    aria-label="Enviar mensagem para usuário final"
                    className="inline-flex h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#16a34a] px-3.5 text-xs font-extrabold text-white transition hover:bg-[#15803d] disabled:opacity-50 sm:px-4"
                  >
                    <Send className="h-4 w-4" />
                    <span className="hidden sm:inline">Enviar</span>
                  </button>
                </form>
              )}
            </div>
          )}
        </section>

        {/* COLUNA 3 (Desktop XL): PAINEL RECOLHÍVEL DE DETALHES PARA VERIFICAÇÃO */}
        {mostrarDetalhesDesktop && (
          <aside
            aria-label="Detalhes da conversa para verificação"
            className="hidden min-h-0 min-w-0 xl:block xl:h-full"
          >
            {conteudoDetalhesVerificacao}
          </aside>
        )}

        {/* Gaveta de Detalhes no Mobile / Tablet (< xl) */}
        {detalhesAbertoMobile && (
          <div className="fixed inset-0 z-50 flex justify-end xl:hidden">
            <button
              type="button"
              aria-label="Fechar detalhes"
              onClick={() => setDetalhesAbertoMobile(false)}
              className="flex-1 bg-slate-950/60 backdrop-blur-xs"
            />
            <div className="h-full w-80 max-w-[90vw] border-l border-slate-200 shadow-2xl dark:border-[#243955]">
              {conteudoDetalhesVerificacao}
            </div>
          </div>
        )}
        {/* Modal de Encerramento e Arquivamento de Conversa (somente quando assumido por humano) */}
        {modalEncerrarAberto && conversaAtual.botPausado && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Encerrar e arquivar conversa"
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs"
          >
            <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-[#243955] dark:bg-[#122238]">
              <div className="flex items-center justify-between border-b border-slate-200 bg-[#0f294a] px-4 py-3 text-white dark:border-[#243955]">
                <div className="flex items-center gap-2">
                  <Archive className="h-4 w-4 text-orange-400" />
                  <div>
                    <p className="text-xs font-extrabold">
                      Encerrar e Arquivar Conversa
                    </p>
                    <p className="text-[11px] text-blue-200">
                      {conversaAtual.nomeContato} •{" "}
                      {conversaAtual.telefoneExibicao}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setModalEncerrarAberto(false)}
                  aria-label="Fechar modal de encerramento"
                  className="rounded-lg p-1 text-white hover:bg-white/15"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-4 p-4 text-xs">
                {conversaAtual.numeroProtocolo ? (
                  <div className="rounded-xl border border-green-200 bg-green-50 px-3 py-2 text-green-900 dark:border-green-500/35 dark:bg-green-500/15 dark:text-green-200">
                    <strong>Protocolo vinculado:</strong>{" "}
                    <span className="font-mono font-extrabold">
                      {conversaAtual.numeroProtocolo}
                    </span>
                  </div>
                ) : (
                  <div className="rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-blue-950 dark:border-blue-500/35 dark:bg-blue-500/15 dark:text-blue-200">
                    Ao encerrar como <strong>Compra concluída</strong>, o número
                    de protocolo será gerado automaticamente e salvo no arquivo.
                  </div>
                )}

                <div>
                  <label
                    htmlFor="motivo-encerramento"
                    className="mb-1 block font-bold text-slate-700 dark:text-slate-200"
                  >
                    Motivo / Resultado do Atendimento *
                  </label>
                  <select
                    id="motivo-encerramento"
                    value={motivoEncerramento}
                    onChange={(e) =>
                      setMotivoEncerramento(
                        e.target.value as MotivoEncerramentoConversa
                      )
                    }
                    className="min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base font-semibold text-slate-900 dark:border-[#2c4364] dark:bg-[#0b1626] dark:text-white sm:text-xs"
                  >
                    {MOTIVOS_ENCERRAMENTO_ATENDIMENTO.map((m) => (
                      <option key={m.valor} value={m.valor}>
                        {m.rotulo}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="obs-encerramento"
                    className="mb-1 block font-bold text-slate-700 dark:text-slate-200"
                  >
                    Observação interna (opcional)
                  </label>
                  <textarea
                    id="obs-encerramento"
                    rows={2}
                    value={obsEncerramento}
                    onChange={(e) => setObsEncerramento(e.target.value)}
                    placeholder="Ex.: Peça entregue pelo motoboy, NF 4821 emitida..."
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 dark:border-[#2c4364] dark:bg-[#0b1626] dark:text-white sm:text-xs"
                  />
                </div>

                <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-[#243955] dark:bg-[#0b1626]">
                  <label className="flex cursor-pointer items-center gap-2 font-bold text-slate-700 dark:text-slate-200">
                    <input
                      type="checkbox"
                      checked={enviarDespedidaCliente}
                      onChange={(e) =>
                        setEnviarDespedidaCliente(e.target.checked)
                      }
                      className="h-4 w-4 accent-orange-600"
                    />
                    Enviar mensagem de encerramento ao cliente no WhatsApp
                  </label>

                  {!conversaAtual.numeroProtocolo &&
                    motivoEncerramento !== "COMPRA_CONCLUIDA" && (
                      <label className="flex cursor-pointer items-center gap-2 font-semibold text-slate-600 dark:text-slate-300">
                        <input
                          type="checkbox"
                          checked={gerarProtocoloAoEncerrar}
                          onChange={(e) =>
                            setGerarProtocoloAoEncerrar(e.target.checked)
                          }
                          className="h-4 w-4 accent-orange-600"
                        />
                        Gerar número de protocolo mesmo sem compra fechada
                      </label>
                    )}
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setModalEncerrarAberto(false)}
                    className="min-h-[40px] rounded-xl border border-slate-300 px-4 font-bold text-slate-700 hover:bg-slate-50 dark:border-[#2c4364] dark:text-slate-200"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={pendente}
                    onClick={confirmarEncerramentoEArquivamento}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-red-600 px-4 font-extrabold text-white shadow-xs transition hover:bg-red-700 disabled:opacity-50"
                  >
                    <Archive className="h-4 w-4" />
                    {pendente ? "Arquivando..." : "Encerrar e Arquivar"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Lightbox em Tela Cheia para Conferir Fotos de Peças / Comprovantes Pix */}
        {imagemAmpliada && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-xs">
            <div className="relative max-h-[90dvh] w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-[#243955] dark:bg-[#122136]">
              <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3 dark:border-[#243955] dark:bg-[#0e1b2d]">
                <p className="truncate text-xs font-extrabold text-[#0f294a] dark:text-white">
                  {imagemAmpliada.legenda || "Foto do chat"}
                </p>
                <div className="flex items-center gap-2">
                  <a
                    href={imagemAmpliada.url}
                    download="foto-pedepeca"
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 text-[11px] font-bold text-[#0f294a] hover:bg-slate-100 dark:border-[#2a4365] dark:bg-[#192d48] dark:text-white dark:hover:bg-[#223b5e]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Baixar
                  </a>
                  <button
                    type="button"
                    onClick={() => setImagemAmpliada(null)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-white/10"
                    aria-label="Fechar imagem ampliada"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <div className="flex max-h-[75dvh] items-center justify-center bg-slate-950 p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imagemAmpliada.url}
                  alt={imagemAmpliada.legenda}
                  className="max-h-[70dvh] rounded-xl object-contain"
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
