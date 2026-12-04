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
  ArrowLeft,
  Bot,
  ClipboardList,
  GitBranch,
  Headset,
  Info,
  MapPin,
  Phone,
  Search,
  Send,
  ShieldCheck,
  Store,
  UserCheck,
  Wrench,
  X,
} from "lucide-react";
import {
  alternarModoAtendimentoAdmin,
  enviarMensagemAtendenteAdmin,
} from "@/lib/whatsapp/acoesAtendimento";
import type {
  DetalheConversaAtendimento,
  MensagemHistoricoConversa,
} from "@/lib/whatsapp/tiposAtendimento";

interface PropriedadesCentralWhatsapp {
  emailAdmin: string;
  whatsappMetaConectado: boolean;
  migracao0005Pendente: boolean;
  totalAfiliadosAtivos: number;
  totalPecasCatalogo: number;
  conversasIniciais: DetalheConversaAtendimento[];
}

const RESPOSTAS_RAPIDAS_ATENDENTE = [
  "Olá! Aqui é da equipe PedePeça, assumi seu atendimento para conferir isso agora.",
  "Pode nos enviar uma foto da peça antiga ou o número do chassi para validarmos certinho?",
  "Comprovante Pix verificado! Já avisamos a loja para liberar o motoboy.",
] as const;

function formatarTextoWhatsapp(texto: string) {
  const partes = texto.split(/(\*[^*]+\*)/g);
  return partes.map((parte, indice) => {
    if (parte.startsWith("*") && parte.endsWith("*") && parte.length > 2) {
      return (
        <strong key={indice} className="font-bold text-white">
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
  migracao0005Pendente,
  totalAfiliadosAtivos,
  totalPecasCatalogo,
  conversasIniciais,
}: PropriedadesCentralWhatsapp) {
  const [conversas, setConversas] =
    useState<DetalheConversaAtendimento[]>(conversasIniciais);
  const [filtroModo, setFiltroModo] = useState<"TODAS" | "HUMANO" | "BOT">(
    "TODAS"
  );
  const [termoBusca, setTermoBusca] = useState("");
  const [conversaId, setConversaId] = useState<string>(
    conversasIniciais[0]?.id ?? ""
  );
  // Mobile alterna em tela cheia: LISTA <-> CHAT, e pode abrir detalhes em gaveta
  const [visaoMobile, setVisaoMobile] = useState<"LISTA" | "CHAT">("LISTA");
  const [detalhesAbertoMobile, setDetalhesAbertoMobile] = useState(false);
  const [textoAtendente, setTextoAtendente] = useState("");
  const [avisoOperacao, setAvisoOperacao] = useState<string | null>(null);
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

  const conteudoDetalhesVerificacao = (
    <div className="flex h-full flex-col overflow-y-auto bg-[#0e151c] p-4">
      <div className="flex items-center justify-between border-b border-white/10 pb-3">
        <div className="flex items-center gap-2">
          <Info className="h-4 w-4 text-emerald-400" />
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-white">
            Detalhes para Verificação
          </h2>
        </div>
        <button
          type="button"
          onClick={() => setDetalhesAbertoMobile(false)}
          className="rounded-lg p-1 text-slate-400 hover:bg-white/5 hover:text-white xl:hidden"
          aria-label="Fechar detalhes"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Status Bot vs Humano */}
      <div className="mt-4 rounded-2xl border border-white/10 bg-[#121c25] p-3.5">
        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Modo atual da conversa
        </p>
        <div className="mt-2 flex items-center gap-2">
          {conversaAtual.botPausado ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/15 px-2.5 py-1 text-xs font-extrabold text-amber-200">
              <Headset className="h-3.5 w-3.5" />
              Atendimento Humano
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-extrabold text-emerald-300">
              <Bot className="h-3.5 w-3.5" />
              Bot Automático (Verificação)
            </span>
          )}
        </div>
        <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
          {conversaAtual.botPausado
            ? `Bot pausado. Responsável: ${conversaAtual.atendenteResponsavel ?? emailAdmin}.`
            : "O bot está respondendo automaticamente. Assuma apenas se precisar intervir com o cliente."}
        </p>
      </div>

      {/* Dados do Contato */}
      <div className="mt-3 space-y-2.5 rounded-2xl border border-white/10 bg-[#121c25] p-3.5 text-xs">
        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Usuário Final
        </p>
        <div className="flex items-center gap-2 text-slate-200">
          {conversaAtual.papel === "OFICINA" ? (
            <Wrench className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
          ) : (
            <Store className="h-3.5 w-3.5 shrink-0 text-amber-300" />
          )}
          <span className="font-bold text-white">
            {conversaAtual.nomeContato}
          </span>
        </div>
        <div className="flex items-center gap-2 text-slate-300">
          <Phone className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          <span className="font-mono text-[11px]">
            {conversaAtual.telefoneExibicao}
          </span>
        </div>
        <div className="flex items-center gap-2 text-slate-300">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          <span>{conversaAtual.cidade}</span>
        </div>
        <div className="rounded-lg bg-[#0b1016] px-2.5 py-1.5 text-[11px] text-slate-300">
          Etapa atual:{" "}
          <strong className="text-emerald-300">
            {conversaAtual.etapaAtual}
          </strong>
        </div>
      </div>

      {/* Resumo da Cotação / Verificação */}
      <div className="mt-3 space-y-2 rounded-2xl border border-white/10 bg-[#121c25] p-3.5 text-xs">
        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Verificação de Peça & Pagamento
        </p>
        <dl className="space-y-1.5 text-[11px]">
          <div>
            <dt className="text-slate-500">Peça solicitada</dt>
            <dd className="font-semibold text-white">
              {conversaAtual.resumoVerificacao.pecaAtual}
            </dd>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <dt className="text-slate-500">Condição</dt>
              <dd className="font-medium text-slate-200">
                {conversaAtual.resumoVerificacao.condicaoDesejada}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Ofertas</dt>
              <dd className="font-bold text-emerald-300">
                {conversaAtual.resumoVerificacao.totalOfertas} recebida(s)
              </dd>
            </div>
          </div>
          <div>
            <dt className="text-slate-500">Melhor opção / status</dt>
            <dd className="text-slate-200">
              {conversaAtual.resumoVerificacao.melhorOfertaResumo}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Pagamento</dt>
            <dd className="font-semibold text-amber-200">
              {conversaAtual.resumoVerificacao.pagamentoStatus}
            </dd>
          </div>
        </dl>
      </div>

      {/* Auditoria do Histórico */}
      <div className="mt-3 rounded-2xl border border-white/10 bg-[#121c25] p-3.5">
        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Histórico registrado ({contagemHistorico.total} msgs)
        </p>
        <div className="mt-2 grid grid-cols-3 gap-1.5 text-center text-[11px]">
          <div className="rounded-lg bg-[#0b1016] p-2">
            <span className="block font-extrabold text-white">
              {contagemHistorico.usuario}
            </span>
            <span className="text-[10px] text-slate-400">Cliente</span>
          </div>
          <div className="rounded-lg bg-[#0b1016] p-2">
            <span className="block font-extrabold text-emerald-300">
              {contagemHistorico.bot}
            </span>
            <span className="text-[10px] text-slate-400">Bot</span>
          </div>
          <div className="rounded-lg bg-[#0b1016] p-2">
            <span className="block font-extrabold text-amber-300">
              {contagemHistorico.atendente}
            </span>
            <span className="text-[10px] text-slate-400">Humano</span>
          </div>
        </div>
      </div>

      {/* Atalhos */}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Link
          href="/admin/fluxos"
          className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl border border-white/10 bg-white/5 px-2 text-[11px] font-bold text-slate-200 hover:bg-white/10"
        >
          <GitBranch className="h-3.5 w-3.5 text-amber-300" />
          Fluxo Bot
        </Link>
        <Link
          href="/admin/pedidos"
          className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl border border-white/10 bg-white/5 px-2 text-[11px] font-bold text-slate-200 hover:bg-white/10"
        >
          <ClipboardList className="h-3.5 w-3.5 text-sky-400" />
          Pedidos
        </Link>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col gap-3">
      {/* Cabeçalho Compacto de 1 Linha */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="hidden text-lg font-extrabold tracking-tight text-white lg:block">
            Central WhatsApp — Atendimento e Verificação
          </h1>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ${
              whatsappMetaConectado
                ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30"
                : "bg-amber-400/15 text-amber-200 ring-1 ring-amber-400/30"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                whatsappMetaConectado ? "bg-emerald-400" : "bg-amber-300"
              }`}
            />
            {whatsappMetaConectado ? "Meta Cloud API Online" : "Modo Local"}
          </span>
          <span className="hidden text-xs text-slate-400 sm:inline">
            • {totalAfiliadosAtivos} loja(s) • {totalPecasCatalogo} peça(s)
          </span>
        </div>

        <Link
          href="/admin/fluxos"
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-1.5 text-xs font-bold text-amber-200 transition hover:bg-amber-400/20"
        >
          <GitBranch className="h-3.5 w-3.5" />
          Configurar Fluxo do Bot
        </Link>
      </div>

      {migracao0005Pendente && (
        <div className="rounded-xl border border-amber-400/30 bg-amber-400/10 px-3.5 py-2 text-[11px] text-amber-200">
          <strong>Dica de banco:</strong> rode{" "}
          <code>supabase/migrations/0005_historico_conversas_atendimento.sql</code>{" "}
          no SQL Editor do Supabase para salvar permanentemente o histórico de
          mensagens (<code>whatsapp_messages</code>) e o status de pausa do bot.
        </div>
      )}

      {/* Workspace Travado na Altura da Viewport (3 Colunas Desktop / 2 Telas Mobile) */}
      <div className="relative flex h-[calc(100dvh-11.75rem)] min-h-[460px] flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#111b21] shadow-2xl shadow-black/50 sm:rounded-3xl lg:grid lg:h-[calc(100dvh-6.75rem)] lg:min-h-[540px] lg:grid-cols-12">
        {/* COLUNA 1: LISTA DE CONVERSAS */}
        <section
          aria-label="Lista de conversas e histórico"
          className={`${
            visaoMobile === "LISTA" ? "flex" : "hidden"
          } min-h-0 flex-1 flex-col bg-[#111b21] lg:col-span-4 lg:flex lg:h-full lg:border-r lg:border-white/10 xl:col-span-3`}
        >
          <div className="shrink-0 space-y-2.5 border-b border-white/10 p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={termoBusca}
                onChange={(e) => setTermoBusca(e.target.value)}
                placeholder="Buscar cliente, peça ou cidade..."
                className="w-full rounded-xl border border-white/10 bg-[#202c33] py-2 pl-9 pr-3 text-base text-white placeholder:text-slate-400 focus:border-[#00a884] focus:outline-none sm:text-xs"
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
                      ? "bg-[#00a884] text-slate-950"
                      : "bg-[#202c33] text-slate-300 hover:bg-[#2a3942]"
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

          <div className="min-h-0 flex-1 divide-y divide-white/[0.06] overflow-y-auto">
            {conversasFiltradas.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">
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
                        ? "lg:bg-[#2a3942]"
                        : "hover:bg-[#202c33]/75 active:bg-[#2a3942]"
                    }`}
                  >
                    <div className="relative shrink-0">
                      <span
                        className={`flex h-10 w-10 items-center justify-center rounded-full ${
                          conversa.papel === "OFICINA"
                            ? "bg-emerald-500/20 text-emerald-300"
                            : "bg-amber-400/20 text-amber-300"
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
                        className={`absolute right-0 bottom-0 h-3 w-3 rounded-full border-2 border-[#111b21] ${
                          conversa.botPausado ? "bg-amber-400" : "bg-emerald-400"
                        }`}
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-[13px] font-bold text-white">
                          {conversa.nomeContato}
                        </p>
                        <span className="shrink-0 text-[10px] text-slate-400">
                          {conversa.ultimoHorario}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-slate-400">
                        {conversa.ultimaMensagemPreview.replace(/\*/g, "")}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                            conversa.botPausado
                              ? "bg-amber-400/15 text-amber-200"
                              : "bg-emerald-500/15 text-emerald-300"
                          }`}
                        >
                          {conversa.botPausado ? "Humano" : "Bot"}
                        </span>
                        <span className="truncate rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] text-slate-300">
                          {conversa.cidade}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* COLUNA 2: HISTÓRICO & CONVERSA ATENDENTE <-> USUÁRIO FINAL */}
        <section
          aria-label="Histórico e atendimento da conversa"
          className={`${
            visaoMobile === "CHAT" ? "flex" : "hidden"
          } min-h-0 flex-1 flex-col lg:col-span-8 lg:flex lg:h-full xl:col-span-6 xl:border-r xl:border-white/10`}
        >
          {/* Cabeçalho Fixo da Conversa */}
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-[#202c33] px-3 py-2.5 sm:px-4">
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                type="button"
                onClick={() => setVisaoMobile("LISTA")}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-200 hover:bg-white/10 lg:hidden"
                aria-label="Voltar para lista de conversas"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>

              <div className="min-w-0 leading-tight">
                <div className="flex items-center gap-2">
                  <p className="truncate text-sm font-bold text-white">
                    {conversaAtual.nomeContato}
                  </p>
                  <span
                    className={`hidden rounded-full px-2 py-0.5 text-[10px] font-bold sm:inline-flex ${
                      conversaAtual.botPausado
                        ? "bg-amber-400/20 text-amber-200"
                        : "bg-emerald-500/20 text-emerald-300"
                    }`}
                  >
                    {conversaAtual.botPausado ? "Atendente ativo" : "Bot ativo"}
                  </span>
                </div>
                <p className="truncate text-[11px] text-slate-300">
                  {conversaAtual.cidade} • {conversaAtual.telefoneExibicao}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => setDetalhesAbertoMobile(true)}
                className="inline-flex h-9 items-center gap-1 rounded-xl border border-white/15 bg-[#111b21] px-2.5 text-[11px] font-bold text-slate-200 hover:bg-[#2a3942] xl:hidden"
              >
                <Info className="h-3.5 w-3.5 text-emerald-400" />
                <span className="hidden sm:inline">Detalhes</span>
              </button>

              {conversaAtual.botPausado ? (
                <button
                  type="button"
                  disabled={pendente}
                  onClick={() => alternarAssumirOuDevolver(false)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-400/15 px-3 text-[11px] font-extrabold text-amber-200 transition hover:bg-amber-400/25 disabled:opacity-50"
                >
                  <Bot className="h-3.5 w-3.5" />
                  <span>Devolver ao Bot</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={pendente}
                  onClick={() => alternarAssumirOuDevolver(true)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-emerald-500 px-3 text-[11px] font-extrabold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
                >
                  <Headset className="h-3.5 w-3.5" />
                  <span>Assumir</span>
                </button>
              )}
            </div>
          </div>

          {avisoOperacao && (
            <div className="shrink-0 border-b border-white/10 bg-[#182229] px-4 py-1.5 text-[11px] text-emerald-200">
              {avisoOperacao}
            </div>
          )}

          {/* Histórico Completo (Usuário Final à Esquerda / Bot e Atendente à Direita) */}
          <div
            ref={refAreaMensagens}
            className="fundo-whatsapp-dark min-h-0 flex-1 space-y-2.5 overflow-y-auto px-3 py-4 sm:px-5"
          >
            <div className="mb-2 flex justify-center">
              <span className="rounded-lg bg-[#182229]/95 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 shadow">
                Histórico da Conversa
              </span>
            </div>

            {conversaAtual.historico.map((msg) => {
              if (msg.tipoRemetente === "SISTEMA") {
                return (
                  <div key={msg.id} className="flex justify-center py-1">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#182229]/95 px-3 py-1 text-[11px] font-medium text-slate-300 shadow-sm">
                      <ShieldCheck className="h-3 w-3 text-emerald-400" />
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
                    className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed shadow-sm sm:max-w-[78%] ${
                      ehUsuarioFinal
                        ? "rounded-tl-xs bg-[#202c33] text-[#e9edef]"
                        : ehAtendente
                          ? "rounded-tr-xs bg-[#005c4b] text-[#e9edef]"
                          : "rounded-tr-xs border border-emerald-500/25 bg-[#12332c] text-[#e9edef]"
                    }`}
                  >
                    <p
                      className={`mb-1 flex items-center gap-1 text-[10px] font-bold ${
                        ehUsuarioFinal
                          ? "text-sky-300"
                          : ehAtendente
                            ? "text-amber-200"
                            : "text-emerald-300"
                      }`}
                    >
                      {ehUsuarioFinal ? null : ehAtendente ? (
                        <UserCheck className="h-3 w-3" />
                      ) : (
                        <Bot className="h-3 w-3" />
                      )}
                      {msg.nomeRemetente}
                    </p>

                    <p className="whitespace-pre-line break-words">
                      {formatarTextoWhatsapp(msg.texto)}
                    </p>

                    {msg.botoes && msg.botoes.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1 border-t border-white/10 pt-2">
                        {msg.botoes.map((botao) => (
                          <span
                            key={botao}
                            className="rounded-md border border-white/10 bg-black/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-200"
                          >
                            [{botao}]
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="mt-1 flex items-center justify-end gap-1 text-[10px] text-slate-300/75">
                      <span>{msg.horario}</span>
                      {!ehUsuarioFinal && (
                        <span className="font-bold text-sky-400">✓✓</span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Rodapé Fixo: Modo Somente Verificação (Bot) OU Barra do Atendente */}
          {!conversaAtual.botPausado ? (
            <div className="flex shrink-0 flex-col items-center justify-between gap-2.5 border-t border-white/10 bg-[#182229] px-4 py-3 sm:flex-row">
              <div className="flex items-center gap-2 text-xs text-slate-300">
                <Bot className="h-4 w-4 shrink-0 text-emerald-400" />
                <span>
                  <strong>Modo verificação:</strong> o Bot automático está
                  conduzindo esta conversa.
                </span>
              </div>
              <button
                type="button"
                disabled={pendente}
                onClick={() => alternarAssumirOuDevolver(true)}
                className="inline-flex min-h-[38px] w-full shrink-0 items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-4 text-xs font-extrabold text-slate-950 transition hover:bg-emerald-400 sm:w-auto"
              >
                <Headset className="h-3.5 w-3.5" />
                Assumir para falar com cliente
              </button>
            </div>
          ) : (
            <div className="shrink-0 border-t border-white/10 bg-[#202c33]">
              {/* Atalhos rápidos de resposta humana */}
              <div className="flex gap-1.5 overflow-x-auto border-b border-white/5 px-3 py-2">
                {RESPOSTAS_RAPIDAS_ATENDENTE.map((atalho, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setTextoAtendente(atalho)}
                    className="shrink-0 rounded-lg border border-white/10 bg-[#111b21] px-2.5 py-1 text-[11px] font-medium text-slate-300 transition hover:border-emerald-400/40 hover:text-white"
                  >
                    {idx === 0
                      ? "Saudação atendente"
                      : idx === 1
                        ? "Pedir foto/chassi"
                        : "Validar Pix e liberar"}
                  </button>
                ))}
              </div>

              <form
                onSubmit={lidarEnvioFormulario}
                className="flex items-center gap-2 px-3 py-2.5"
              >
                <input
                  type="text"
                  value={textoAtendente}
                  onChange={(e) => setTextoAtendente(e.target.value)}
                  placeholder={`Responder como atendente para ${conversaAtual.nomeContato}...`}
                  className="min-h-[42px] flex-1 rounded-xl bg-[#2a3942] px-4 py-2 text-base text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-[#00a884] sm:text-sm"
                />
                <button
                  type="submit"
                  disabled={pendente}
                  aria-label="Enviar mensagem para usuário final"
                  className="inline-flex h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#00a884] px-4 text-xs font-extrabold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                  <span className="hidden sm:inline">Enviar</span>
                </button>
              </form>
            </div>
          )}
        </section>

        {/* COLUNA 3 (Desktop XL): PAINEL FIXO DE DETALHES PARA VERIFICAÇÃO */}
        <aside
          aria-label="Detalhes da conversa para verificação"
          className="hidden min-h-0 xl:col-span-3 xl:block xl:h-full"
        >
          {conteudoDetalhesVerificacao}
        </aside>

        {/* Gaveta de Detalhes no Mobile / Tablet (< xl) */}
        {detalhesAbertoMobile && (
          <div className="fixed inset-0 z-50 flex justify-end xl:hidden">
            <button
              type="button"
              aria-label="Fechar detalhes"
              onClick={() => setDetalhesAbertoMobile(false)}
              className="flex-1 bg-black/60 backdrop-blur-xs"
            />
            <div className="h-full w-80 max-w-[90vw] border-l border-white/10 shadow-2xl">
              {conteudoDetalhesVerificacao}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
