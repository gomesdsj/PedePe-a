"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  MessageCircle,
  Power,
  QrCode,
  RefreshCw,
  Send,
  Smartphone,
  Terminal,
  Wifi,
  WifiOff,
  XCircle,
} from "lucide-react";
import type { StatusPonteBaileysLocal } from "@/lib/whatsapp/baileysTesteLocal";
import {
  NavegadorEtapasCanal,
  RodapeEtapasCanal,
  type DefinicaoEtapaCanal,
  type NumeroEtapaCanal,
} from "@/app/admin/(protegido)/canais/AssistenteEtapasCanal";

interface PropriedadesPainelBaileys {
  statusInicial: StatusPonteBaileysLocal;
  aoAtualizarStatus?: (status: StatusPonteBaileysLocal) => void;
}

function calcularEtapaInicialBaileys(
  status: StatusPonteBaileysLocal
): NumeroEtapaCanal {
  if (!status.ponteOnline) return 1;
  if (status.status !== "CONECTADO") return 2;
  return 3;
}

export function PainelBaileysTesteLocal({
  statusInicial,
  aoAtualizarStatus,
}: PropriedadesPainelBaileys) {
  const [estado, setEstado] = useState<StatusPonteBaileysLocal>(statusInicial);
  const [etapaAtual, setEtapaAtual] = useState<NumeroEtapaCanal>(() =>
    calcularEtapaInicialBaileys(statusInicial)
  );
  const [anuncioVivo, setAnuncioVivo] = useState("");
  const [copiadoComando, setCopiadoComando] = useState(false);

  const [carregandoAcao, setCarregandoAcao] = useState<
    "conectar" | "desconectar" | "enviar" | null
  >(null);
  const [mensagemRetorno, setMensagemRetorno] = useState<{
    sucesso: boolean;
    texto: string;
  } | null>(null);
  const [telefoneDestino, setTelefoneDestino] = useState("");
  const [textoTeste, setTextoTeste] = useState(
    "Olá! Mensagem de teste local do PedePeça via Baileys. Responda aqui para aparecer na Central WhatsApp!"
  );

  const ponteAnteriorRef = useRef<boolean>(statusInicial.ponteOnline);
  const statusAnteriorRef = useRef<string>(statusInicial.status);
  const etapaAtualRef = useRef<NumeroEtapaCanal>(etapaAtual);
  const refTopoAssistente = useRef<HTMLDivElement>(null);

  useEffect(() => {
    etapaAtualRef.current = etapaAtual;
  }, [etapaAtual]);

  const irParaEtapa = useCallback((novaEtapa: NumeroEtapaCanal) => {
    setEtapaAtual(novaEtapa);
    refTopoAssistente.current?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
    });
  }, []);

  const atualizarStatus = useCallback(async () => {
    try {
      const resposta = await fetch("/api/dev/baileys/status", {
        cache: "no-store",
      });
      if (!resposta.ok) return;
      const dados = (await resposta.json()) as StatusPonteBaileysLocal;
      setEstado(dados);
      aoAtualizarStatus?.(dados);

      // Avanço automático intuitivo apenas em transições reais (sem bloquear navegação livre)
      if (
        etapaAtualRef.current === 1 &&
        !ponteAnteriorRef.current &&
        dados.ponteOnline
      ) {
        setEtapaAtual(2);
        setAnuncioVivo("Ponte local online! Avançando para a etapa 2: Ler QR Code.");
      } else if (
        etapaAtualRef.current === 2 &&
        statusAnteriorRef.current !== "CONECTADO" &&
        dados.status === "CONECTADO"
      ) {
        setEtapaAtual(3);
        setAnuncioVivo("Celular conectado com sucesso! Avançando para a etapa 3.");
      }

      ponteAnteriorRef.current = dados.ponteOnline;
      statusAnteriorRef.current = dados.status;
    } catch {
      // ignora oscilação temporária de polling
    }
  }, [aoAtualizarStatus]);

  useEffect(() => {
    atualizarStatus();
    const intervalo = setInterval(() => {
      atualizarStatus();
    }, 2500);
    return () => clearInterval(intervalo);
  }, [atualizarStatus]);

  async function copiarComandoPonte() {
    try {
      await navigator.clipboard.writeText("npm run teste:baileys");
      setCopiadoComando(true);
      setAnuncioVivo("Comando npm run teste:baileys copiado.");
      setTimeout(() => setCopiadoComando(false), 2200);
    } catch {
      // ignora se sem permissão de clipboard
    }
  }

  async function executarAcao(acao: "conectar" | "desconectar") {
    setCarregandoAcao(acao);
    setMensagemRetorno(null);
    try {
      const resposta = await fetch("/api/dev/baileys/acao", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ acao }),
      });
      const dados = (await resposta.json().catch(() => ({}))) as {
        sucesso?: boolean;
        mensagem?: string;
        erro?: string;
      };
      setMensagemRetorno({
        sucesso: Boolean(dados.sucesso),
        texto: dados.mensagem ?? dados.erro ?? "Operação concluída.",
      });
      setTimeout(() => {
        atualizarStatus();
      }, 600);
    } catch {
      setMensagemRetorno({
        sucesso: false,
        texto: "Falha ao comunicar com a rota local do Baileys.",
      });
    } finally {
      setCarregandoAcao(null);
    }
  }

  async function enviarTeste(evento: FormEvent) {
    evento.preventDefault();
    setCarregandoAcao("enviar");
    setMensagemRetorno(null);
    try {
      const resposta = await fetch("/api/dev/baileys/acao", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          acao: "enviar_teste",
          telefoneDestino,
          texto: textoTeste,
        }),
      });
      const dados = (await resposta.json().catch(() => ({}))) as {
        sucesso?: boolean;
        mensagem?: string;
        erro?: string;
      };
      setMensagemRetorno({
        sucesso: Boolean(dados.sucesso),
        texto: dados.mensagem ?? dados.erro ?? "Retorno recebido.",
      });
      atualizarStatus();
    } catch {
      setMensagemRetorno({
        sucesso: false,
        texto: "Erro de rede ao disparar teste local.",
      });
    } finally {
      setCarregandoAcao(null);
    }
  }

  const etapasBaileys: DefinicaoEtapaCanal[] = [
    {
      numero: 1,
      rotuloMobile: "Ponte",
      titulo: "1. Ponte Local",
      subtitulo: estado.ponteOnline ? "127.0.0.1:3001 online" : "Ligar serviço local",
      concluida: estado.ponteOnline,
    },
    {
      numero: 2,
      rotuloMobile: "QR Code",
      titulo: "2. Ler QR Code",
      subtitulo:
        estado.status === "CONECTADO"
          ? "Aparelho pareado"
          : "Conectar WhatsApp teste",
      concluida: estado.status === "CONECTADO",
    },
    {
      numero: 3,
      rotuloMobile: "Sessão",
      titulo: "3. Sessão Ativa",
      subtitulo: estado.numeroConectado
        ? `+${estado.numeroConectado}`
        : "Status e contadores",
      concluida: estado.status === "CONECTADO",
    },
    {
      numero: 4,
      rotuloMobile: "Enviar",
      titulo: "4. Enviar Teste",
      subtitulo: "Validar chat na Central",
      concluida:
        estado.totalMensagensEnviadas > 0 || Boolean(mensagemRetorno?.sucesso),
    },
  ];

  const rotulosProximo: Record<1 | 2 | 3, string> = {
    1: "Próximo: Ler QR Code",
    2: "Próximo: Ver Sessão Ativa",
    3: "Próximo: Enviar Teste",
  };

  return (
    <div ref={refTopoAssistente} className="space-y-4">
      <div className="sr-only" aria-live="polite">
        {anuncioVivo}
      </div>

      {/* Aviso Compacto de Laboratório Local */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-950 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-100">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" />
        <p>
          <strong>Somente testes locais no seu computador</strong> (bloqueado
          automaticamente na Vercel/Produção). Use um{" "}
          <strong>chip secundário de teste</strong>; mensagens, fotos e áudios
          caem direto na <strong>Central WhatsApp (/admin)</strong>.
        </p>
      </div>

      {/* Navegador de 4 Etapas Clicáveis */}
      <NavegadorEtapasCanal
        rotuloAcessivel="Etapas de conexão Baileys Local (QR Code)"
        etapas={etapasBaileys}
        etapaAtual={etapaAtual}
        aoSelecionarEtapa={irParaEtapa}
        corDestaque="ambar"
      />

      {/* Card Focado da Etapa Atual */}
      <section className="superficie-card rounded-2xl p-5 sm:p-6">
        {/* ETAPA 1: PONTE LOCAL */}
        {etapaAtual === 1 && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-[#243955]">
              <div className="flex items-center gap-2.5">
                {estado.ponteOnline ? (
                  <Wifi className="h-5 w-5 text-green-700 dark:text-green-400" />
                ) : (
                  <WifiOff className="h-5 w-5 text-[#c2410c] dark:text-orange-400" />
                )}
                <div>
                  <h2 className="text-base font-extrabold text-[#0f294a] dark:text-white">
                    Etapa 1 — Verificar Ponte Local do Baileys
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    A ponte isolada em <code>127.0.0.1:3001</code> mantém o
                    WhatsApp de teste conectado sem interferir no Next.js.
                  </p>
                </div>
              </div>

              <span
                className={`rounded-full px-3 py-1 text-[11px] font-extrabold ${
                  estado.ponteOnline
                    ? "bg-green-100 text-green-900 dark:bg-green-500/20 dark:text-green-200"
                    : "bg-amber-100 text-amber-950 dark:bg-amber-500/20 dark:text-amber-200"
                }`}
              >
                {estado.ponteOnline ? "Ponte Online" : "Ponte Desligada"}
              </span>
            </div>

            {estado.ponteOnline ? (
              <div
                role="status"
                className="flex flex-col justify-between gap-3 rounded-2xl border border-green-200 bg-green-50 p-4 dark:border-green-500/35 dark:bg-green-500/15 sm:flex-row sm:items-center"
              >
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-green-700 dark:text-green-300" />
                  <div className="text-xs text-green-950 dark:text-green-100">
                    <p className="font-extrabold">
                      Ponte local respondendo perfeitamente em 127.0.0.1:3001!
                    </p>
                    <p className="mt-0.5">
                      Tudo pronto para gerar e escanear o QR Code na Etapa 2.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => irParaEtapa(2)}
                  className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl bg-green-700 px-4 text-xs font-extrabold text-white transition hover:bg-green-800"
                >
                  Ir para QR Code →
                </button>
              </div>
            ) : (
              <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-[#243955] dark:bg-[#0b1626]">
                <p className="text-xs font-bold text-[#0f294a] dark:text-white">
                  Para ligar a ponte local, execute este comando em um terminal
                  na pasta do projeto:
                </p>

                <div className="flex flex-wrap items-center gap-2">
                  <code className="inline-flex min-h-[44px] flex-1 items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 font-mono text-xs font-bold text-[#0f294a] dark:border-[#2a4365] dark:bg-[#122136] dark:text-orange-300">
                    <Terminal className="h-4 w-4 shrink-0" />
                    npm run teste:baileys
                  </code>
                  <button
                    type="button"
                    onClick={copiarComandoPonte}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-extrabold text-[#0f294a] transition hover:bg-slate-100 dark:border-[#2a4365] dark:bg-[#192d48] dark:text-white dark:hover:bg-[#223a5c]"
                  >
                    {copiadoComando ? (
                      <>
                        <Check className="h-4 w-4 text-green-700 dark:text-green-400" />
                        Copiado
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4" />
                        Copiar comando
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={atualizarStatus}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#0f294a] px-4 text-xs font-extrabold text-white transition hover:bg-[#173b69] dark:bg-blue-600 dark:hover:bg-blue-500"
                  >
                    <RefreshCw className="h-4 w-4" />
                    Verificar Agora
                  </button>
                </div>

                <p className="text-[11px] text-slate-600 dark:text-slate-300">
                  Assim que a ponte ficar online, esta tela avança
                  automaticamente para a Etapa 2.
                </p>
              </div>
            )}
          </div>
        )}

        {/* ETAPA 2: LER QR CODE */}
        {etapaAtual === 2 && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-[#243955]">
              <div className="flex items-center gap-2.5">
                <QrCode className="h-5 w-5 text-[#c2410c] dark:text-orange-400" />
                <div>
                  <h2 className="text-base font-extrabold text-[#0f294a] dark:text-white">
                    Etapa 2 — Gerar e Escanear QR Code no Celular Teste
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    O QR Code atualiza automaticamente a cada 2,5 segundos.
                  </p>
                </div>
              </div>

              <span className="rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-[11px] font-extrabold text-slate-700 dark:border-[#243955] dark:bg-[#0b1626] dark:text-slate-200">
                {estado.status === "CONECTADO"
                  ? "Conectado"
                  : estado.status === "AGUARDANDO_QR"
                    ? "Aguardando leitura"
                    : estado.status === "CONECTANDO"
                      ? "Gerando QR..."
                      : "Pronto para conectar"}
              </span>
            </div>

            {!estado.ponteOnline && (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-100"
              >
                <span>
                  A ponte local está desligada. Ligue primeiro na Etapa 1.
                </span>
                <button
                  type="button"
                  onClick={() => irParaEtapa(1)}
                  className="rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-extrabold text-white"
                >
                  Ir para Etapa 1
                </button>
              </div>
            )}

            <div className="grid gap-5 lg:grid-cols-12">
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-5 text-center dark:border-[#2a4365] dark:bg-[#0b1626] lg:col-span-7">
                {estado.status === "CONECTADO" ? (
                  <div className="space-y-3 py-4">
                    <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-300">
                      <CheckCircle2 className="h-8 w-8" />
                    </span>
                    <p className="text-sm font-extrabold text-[#0f294a] dark:text-white">
                      WhatsApp já conectado (+{estado.numeroConectado ?? "sessão"})
                    </p>
                    <div className="flex flex-wrap justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => irParaEtapa(3)}
                        className="inline-flex min-h-[44px] items-center rounded-xl bg-green-700 px-4 text-xs font-extrabold text-white hover:bg-green-800"
                      >
                        Ver Sessão Ativa →
                      </button>
                      <button
                        type="button"
                        disabled={carregandoAcao !== null}
                        onClick={() => executarAcao("desconectar")}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 text-xs font-extrabold text-red-700 hover:bg-red-100 dark:border-red-500/35 dark:bg-red-500/15 dark:text-red-200"
                      >
                        <Power className="h-4 w-4" />
                        Desconectar p/ novo QR
                      </button>
                    </div>
                  </div>
                ) : estado.qrDataUrl ? (
                  <div className="space-y-3">
                    <div className="inline-block rounded-2xl border-4 border-white bg-white p-3 shadow-lg">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={estado.qrDataUrl}
                        alt="QR Code do WhatsApp para conectar celular de teste local"
                        className="h-56 w-56 object-contain sm:h-64 sm:w-64"
                      />
                    </div>
                    <p className="text-xs font-bold text-[#0f294a] dark:text-white">
                      Aponte a câmera do WhatsApp para o QR Code acima
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3 py-6">
                    <QrCode className="mx-auto h-12 w-12 text-slate-400 dark:text-slate-400" />
                    <p className="text-sm font-extrabold text-[#0f294a] dark:text-white">
                      {estado.status === "CONECTANDO"
                        ? "Solicitando QR Code aos servidores do WhatsApp..."
                        : "Clique abaixo para gerar o QR Code"}
                    </p>
                    <button
                      type="button"
                      disabled={!estado.ponteOnline || carregandoAcao !== null}
                      onClick={() => executarAcao("conectar")}
                      className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#c2410c] px-5 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#9a3412] disabled:opacity-50 dark:bg-[#f97316] dark:text-[#0b1626] dark:hover:bg-[#fb923c]"
                    >
                      <QrCode className="h-4 w-4" />
                      {carregandoAcao === "conectar"
                        ? "Gerando QR Code..."
                        : "Gerar QR Code Agora"}
                    </button>
                  </div>
                )}
              </div>

              <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-[#243955] dark:bg-[#0b1626] lg:col-span-5">
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#0f294a] dark:text-orange-300">
                  Como ler no celular (3 passos)
                </p>
                <ol className="space-y-2.5 text-xs text-slate-700 dark:text-slate-200">
                  <li className="rounded-xl border border-slate-200 bg-white p-2.5 dark:border-[#243955] dark:bg-[#122136]">
                    <strong>1.</strong> Abra o WhatsApp no seu celular de teste.
                  </li>
                  <li className="rounded-xl border border-slate-200 bg-white p-2.5 dark:border-[#243955] dark:bg-[#122136]">
                    <strong>2.</strong> Toque em <strong>⋮ → Aparelhos conectados</strong>{" "}
                    (no iPhone: <em>Configurações → Aparelhos conectados</em>).
                  </li>
                  <li className="rounded-xl border border-slate-200 bg-white p-2.5 dark:border-[#243955] dark:bg-[#122136]">
                    <strong>3.</strong> Toque em <strong>Conectar aparelho</strong> e
                    aponte para o QR Code ao lado. Assim que parear, avançamos
                    sozinhos para a Etapa 3!
                  </li>
                </ol>

                {estado.ultimoErro && (
                  <p
                    role="alert"
                    className="rounded-xl border border-amber-300 bg-amber-50 p-2.5 text-xs font-semibold text-amber-950 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-100"
                  >
                    {estado.ultimoErro}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ETAPA 3: SESSÃO CONECTADA */}
        {etapaAtual === 3 && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-[#243955]">
              <div className="flex items-center gap-2.5">
                <Smartphone className="h-5 w-5 text-green-700 dark:text-green-400" />
                <div>
                  <h2 className="text-base font-extrabold text-[#0f294a] dark:text-white">
                    Etapa 3 — Sessão Conectada e Controles
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Acompanhe o número pareado e o tráfego de mensagens de teste.
                  </p>
                </div>
              </div>
            </div>

            {estado.status === "CONECTADO" ? (
              <div className="grid gap-4 lg:grid-cols-12">
                <div className="rounded-2xl border border-green-200 bg-green-50/70 p-5 dark:border-green-500/35 dark:bg-green-500/10 lg:col-span-7">
                  <div className="flex items-center gap-3">
                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-green-700 text-white">
                      <CheckCircle2 className="h-6 w-6" />
                    </span>
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-green-900 dark:text-green-300">
                        Sessão Ativa (Baileys Local)
                      </p>
                      <p className="font-mono text-lg font-extrabold text-[#0f294a] dark:text-white">
                        {estado.numeroConectado
                          ? `+${estado.numeroConectado}`
                          : "Número pareado"}
                      </p>
                      {estado.nomePerfil && (
                        <p className="text-xs text-slate-600 dark:text-slate-300">
                          Perfil: {estado.nomePerfil}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-3">
                    <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-[#243955] dark:bg-[#122136]">
                      <span className="numero-tabular block text-2xl font-extrabold text-[#0f294a] dark:text-white">
                        {estado.totalMensagensRecebidas}
                      </span>
                      <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                        Mensagens recebidas
                      </span>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-[#243955] dark:bg-[#122136]">
                      <span className="numero-tabular block text-2xl font-extrabold text-green-700 dark:text-green-400">
                        {estado.totalMensagensEnviadas}
                      </span>
                      <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                        Mensagens enviadas
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-5 dark:border-[#243955] dark:bg-[#0b1626] lg:col-span-5">
                  <div className="space-y-2 text-xs text-slate-700 dark:text-slate-200">
                    <p className="font-extrabold text-[#0f294a] dark:text-white">
                      Como a Central roteia seus envios:
                    </p>
                    <p>
                      Enquanto nenhum canal oficial da Meta estiver ativo, tudo
                      que você responder na <strong>Central WhatsApp</strong>{" "}
                      (texto, foto e áudio) sai automaticamente por este celular
                      de teste.
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={carregandoAcao !== null}
                    onClick={() => executarAcao("desconectar")}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-red-300 bg-red-50 px-4 text-xs font-extrabold text-red-800 transition hover:bg-red-100 disabled:opacity-50 dark:border-red-500/40 dark:bg-red-500/15 dark:text-red-200"
                  >
                    <Power className="h-4 w-4" />
                    {carregandoAcao === "desconectar"
                      ? "Desconectando..."
                      : "Desconectar e Trocar Celular"}
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 text-center dark:border-[#243955] dark:bg-[#0b1626]">
                <p className="text-sm font-extrabold text-[#0f294a] dark:text-white">
                  Nenhum celular conectado ainda
                </p>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                  Volte para a Etapa 2 e escaneie o QR Code com seu celular de
                  teste.
                </p>
                <button
                  type="button"
                  onClick={() => irParaEtapa(2)}
                  className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#c2410c] px-4 text-xs font-extrabold text-white hover:bg-[#9a3412] dark:bg-[#f97316] dark:text-[#0b1626]"
                >
                  ← Voltar para Ler QR Code
                </button>
              </div>
            )}
          </div>
        )}

        {/* ETAPA 4: ENVIAR TESTE E ABRIR CHAT */}
        {etapaAtual === 4 && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-[#243955]">
              <div className="flex items-center gap-2.5">
                <Send className="h-5 w-5 text-green-700 dark:text-green-400" />
                <div>
                  <h2 className="text-base font-extrabold text-[#0f294a] dark:text-white">
                    Etapa 4 — Disparar Mensagem Real e Testar na Central
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Envie para outro WhatsApp e responda de volta para ver o
                    chat completo ao vivo.
                  </p>
                </div>
              </div>
            </div>

            {estado.status !== "CONECTADO" && (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-100"
              >
                <span>
                  Conecte seu celular de teste na Etapa 2 antes de disparar.
                </span>
                <button
                  type="button"
                  onClick={() => irParaEtapa(2)}
                  className="rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-extrabold text-white"
                >
                  Ir para Etapa 2 (QR Code)
                </button>
              </div>
            )}

            <div className="grid gap-5 lg:grid-cols-12">
              <form onSubmit={enviarTeste} className="space-y-3 lg:col-span-7">
                <div>
                  <label
                    htmlFor="baileysTelefoneDestino"
                    className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
                  >
                    WhatsApp de destino (com DDD) *
                  </label>
                  <input
                    id="baileysTelefoneDestino"
                    type="tel"
                    required
                    value={telefoneDestino}
                    onChange={(e) => setTelefoneDestino(e.target.value)}
                    placeholder="Ex.: 48999998888"
                    className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-base text-slate-900 focus:border-green-700 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
                  />
                </div>

                <div>
                  <label
                    htmlFor="baileysTextoTeste"
                    className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
                  >
                    Mensagem de teste *
                  </label>
                  <textarea
                    id="baileysTextoTeste"
                    rows={4}
                    required
                    value={textoTeste}
                    onChange={(e) => setTextoTeste(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white p-3 text-base text-slate-900 focus:border-green-700 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
                  />
                </div>

                {mensagemRetorno && (
                  <div
                    role={mensagemRetorno.sucesso ? "status" : "alert"}
                    className={`flex items-start gap-2 rounded-xl border p-3 text-xs font-semibold ${
                      mensagemRetorno.sucesso
                        ? "border-green-200 bg-green-50 text-green-900 dark:border-green-500/35 dark:bg-green-500/15 dark:text-green-200"
                        : "border-red-200 bg-red-50 text-red-900 dark:border-red-500/35 dark:bg-red-500/15 dark:text-red-200"
                    }`}
                  >
                    {mensagemRetorno.sucesso ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                    ) : (
                      <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    )}
                    <span>{mensagemRetorno.texto}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={
                    estado.status !== "CONECTADO" || carregandoAcao !== null
                  }
                  className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-green-700 px-4 text-sm font-extrabold text-white shadow-sm transition hover:bg-green-800 disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                  {carregandoAcao === "enviar"
                    ? "Enviando pelo Baileys..."
                    : "Enviar Mensagem de Teste"}
                </button>
              </form>

              <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-[#243955] dark:bg-[#0b1626] lg:col-span-5">
                <div className="space-y-2 text-xs text-slate-700 dark:text-slate-200">
                  <p className="font-extrabold text-[#0f294a] dark:text-white">
                    Teste completo (ida e volta):
                  </p>
                  <p>
                    1. Dispare a mensagem ao lado para outro número seu.
                  </p>
                  <p>
                    2. Responda pelo WhatsApp enviando texto, uma foto ou um
                    áudio.
                  </p>
                  <p>
                    3. Abra a <strong>Central WhatsApp</strong> para ver tudo no
                    histórico e responder usando suas{" "}
                    <strong>Mensagens Rápidas (`/atalho`)</strong>!
                  </p>
                </div>

                <Link
                  href="/admin"
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-xs font-extrabold text-[#0f294a] transition hover:bg-slate-100 dark:border-[#2a4365] dark:bg-[#122136] dark:text-white dark:hover:bg-[#192d48]"
                >
                  <MessageCircle className="h-4 w-4 text-green-700 dark:text-green-400" />
                  Ir para Central WhatsApp
                </Link>
              </div>
            </div>
          </div>
        )}

        <RodapeEtapasCanal
          etapaAtual={etapaAtual}
          rotuloProximo={
            etapaAtual < 4
              ? rotulosProximo[etapaAtual as 1 | 2 | 3]
              : undefined
          }
          aoVoltar={() =>
            irParaEtapa(Math.max(1, etapaAtual - 1) as NumeroEtapaCanal)
          }
          aoAvancar={() =>
            irParaEtapa(Math.min(4, etapaAtual + 1) as NumeroEtapaCanal)
          }
        />
      </section>
    </div>
  );
}
