"use client";

import { useActionState, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  FlaskConical,
  KeyRound,
  Lock,
  MessageCircle,
  QrCode,
  Radio,
  RefreshCw,
  Send,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Webhook,
  XCircle,
} from "lucide-react";
import {
  ativarCanalWhatsappMetaAdmin,
  enviarMensagemTesteMetaAdmin,
  salvarCanalWhatsappMetaAdmin,
  testarConexaoCanalMetaAdmin,
} from "@/lib/whatsapp/acoesCanaisMeta";
import type { AmbienteCanalWhatsapp } from "@/lib/whatsapp/metaCloudApi";
import type { StatusPonteBaileysLocal } from "@/lib/whatsapp/baileysTesteLocal";
import { PainelBaileysTesteLocal } from "@/app/admin/(protegido)/canais/PainelBaileysTesteLocal";
import {
  NavegadorEtapasCanal,
  RodapeEtapasCanal,
  type DefinicaoEtapaCanal,
  type NumeroEtapaCanal,
} from "@/app/admin/(protegido)/canais/AssistenteEtapasCanal";

type AbaCanalSelecionada = AmbienteCanalWhatsapp | "BAILEYS_LOCAL";

export interface DadosCanalWhatsappView {
  salvoNoBanco: boolean;
  ambiente: AmbienteCanalWhatsapp;
  nomeExibicao: string;
  numeroExibicao: string;
  idNumeroTelefone: string;
  idContaComercial: string;
  versaoGraphApi: string;
  possuiTokenSalvo: boolean;
  possuiSegredoAppSalvo: boolean;
  tokenVerificacaoWebhook: string;
  telefonesTeste: string[];
  ativo: boolean;
  ultimaVerificacaoEm: string | null;
  ultimoStatusVerificacao: string;
  ultimaMensagemVerificacao: string | null;
}

interface RascunhoCanalMeta {
  nomeExibicao: string;
  versaoGraphApi: string;
  numeroExibicao: string;
  idNumeroTelefone: string;
  idContaComercial: string;
  tokenAcesso: string;
  segredoAplicativo: string;
  tokenVerificacaoWebhook: string;
  telefonesTesteTexto: string;
  ativarAgora: boolean;
}

interface EstadoDisparoAmbiente {
  telefoneDestino: string;
  modoEnvio: "TEMPLATE_HELLO_WORLD" | "TEXTO_LIVRE";
  textoLivre: string;
}

interface PropriedadesPainelCanais {
  canalTeste: DadosCanalWhatsappView;
  canalProducao: DadosCanalWhatsappView;
  fallbackEnvConfigurado: boolean;
  idNumeroFallbackEnv: string | null;
  baileysLocalHabilitado?: boolean;
  statusBaileysInicial?: StatusPonteBaileysLocal | null;
}

function formatarDataBr(iso?: string | null): string {
  if (!iso) return "Ainda não verificado";
  try {
    return new Intl.DateTimeFormat("pt-BR", {
      dateStyle: "short",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function gerarTokenWebhookAleatorio(): string {
  const bytes = new Uint8Array(12);
  if (typeof window !== "undefined" && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `pedepeca_wh_${hex}`;
}

function criarRascunhoInicial(
  canal: DadosCanalWhatsappView,
  nenhumCanalAtivo: boolean
): RascunhoCanalMeta {
  return {
    nomeExibicao: canal.nomeExibicao,
    versaoGraphApi: canal.versaoGraphApi || "v22.0",
    numeroExibicao: canal.numeroExibicao,
    idNumeroTelefone: canal.idNumeroTelefone,
    idContaComercial: canal.idContaComercial,
    tokenAcesso: "",
    segredoAplicativo: "",
    tokenVerificacaoWebhook: canal.tokenVerificacaoWebhook,
    telefonesTesteTexto: canal.telefonesTeste.join(", "),
    ativarAgora: canal.ativo || nenhumCanalAtivo,
  };
}

function calcularEtapaInicialMeta(
  canal: DadosCanalWhatsappView
): NumeroEtapaCanal {
  if (!canal.salvoNoBanco) return 1;
  if (!canal.possuiTokenSalvo) return 2;
  if (!canal.possuiSegredoAppSalvo) return 3;
  return 4;
}

/**
 * Garante que todas as entradas do rascunho controlado sejam enviadas no FormData
 * independentemente de qual etapa do assistente acionou o salvamento.
 */
function CamposOcultosCanalMeta({
  ambiente,
  rascunho,
  omitir = [],
}: {
  ambiente: AmbienteCanalWhatsapp;
  rascunho: RascunhoCanalMeta;
  omitir?: Array<keyof RascunhoCanalMeta>;
}) {
  const omitido = (campo: keyof RascunhoCanalMeta) => omitir.includes(campo);
  return (
    <>
      <input type="hidden" name="ambiente" value={ambiente} />
      {!omitido("nomeExibicao") && (
        <input type="hidden" name="nomeExibicao" value={rascunho.nomeExibicao} />
      )}
      {!omitido("versaoGraphApi") && (
        <input
          type="hidden"
          name="versaoGraphApi"
          value={rascunho.versaoGraphApi}
        />
      )}
      {!omitido("numeroExibicao") && (
        <input
          type="hidden"
          name="numeroExibicao"
          value={rascunho.numeroExibicao}
        />
      )}
      {!omitido("idNumeroTelefone") && (
        <input
          type="hidden"
          name="idNumeroTelefone"
          value={rascunho.idNumeroTelefone}
        />
      )}
      {!omitido("idContaComercial") && (
        <input
          type="hidden"
          name="idContaComercial"
          value={rascunho.idContaComercial}
        />
      )}
      {!omitido("tokenAcesso") && (
        <input type="hidden" name="tokenAcesso" value={rascunho.tokenAcesso} />
      )}
      {!omitido("segredoAplicativo") && (
        <input
          type="hidden"
          name="segredoAplicativo"
          value={rascunho.segredoAplicativo}
        />
      )}
      {!omitido("tokenVerificacaoWebhook") && (
        <input
          type="hidden"
          name="tokenVerificacaoWebhook"
          value={rascunho.tokenVerificacaoWebhook}
        />
      )}
      {!omitido("telefonesTesteTexto") && (
        <input
          type="hidden"
          name="telefonesTesteTexto"
          value={rascunho.telefonesTesteTexto}
        />
      )}
      {!omitido("ativarAgora") && rascunho.ativarAgora && (
        <input type="hidden" name="ativarAgora" value="on" />
      )}
    </>
  );
}

export function PainelCanaisWhatsapp({
  canalTeste,
  canalProducao,
  fallbackEnvConfigurado,
  idNumeroFallbackEnv,
  baileysLocalHabilitado = false,
  statusBaileysInicial = null,
}: PropriedadesPainelCanais) {
  const nenhumCanalMetaAtivo = !canalTeste.ativo && !canalProducao.ativo;

  const abaInicial: AbaCanalSelecionada =
    canalProducao.ativo && !canalTeste.ativo
      ? "PRODUCAO"
      : nenhumCanalMetaAtivo &&
          baileysLocalHabilitado &&
          statusBaileysInicial?.status === "CONECTADO"
        ? "BAILEYS_LOCAL"
        : "TESTE_META";

  const [abaAtiva, setAbaAtiva] = useState<AbaCanalSelecionada>(abaInicial);
  const [statusBaileysVivo, setStatusBaileysVivo] =
    useState<StatusPonteBaileysLocal | null>(statusBaileysInicial);
  const [origemAtual, setOrigemAtual] = useState<string>("");
  const [copiadoCampo, setCopiadoCampo] = useState<"url" | "token" | null>(null);
  const [mostrarToken, setMostrarToken] = useState(false);
  const [mostrarSegredo, setMostrarSegredo] = useState(false);
  const [anuncioVivo, setAnuncioVivo] = useState("");

  const [etapaMetaPorAmbiente, setEtapaMetaPorAmbiente] = useState<
    Record<AmbienteCanalWhatsapp, NumeroEtapaCanal>
  >({
    TESTE_META: calcularEtapaInicialMeta(canalTeste),
    PRODUCAO: calcularEtapaInicialMeta(canalProducao),
  });

  const [rascunhosMeta, setRascunhosMeta] = useState<
    Record<AmbienteCanalWhatsapp, RascunhoCanalMeta>
  >({
    TESTE_META: criarRascunhoInicial(canalTeste, nenhumCanalMetaAtivo),
    PRODUCAO: criarRascunhoInicial(canalProducao, nenhumCanalMetaAtivo),
  });

  const [disparoPorAmbiente, setDisparoPorAmbiente] = useState<
    Record<AmbienteCanalWhatsapp, EstadoDisparoAmbiente>
  >({
    TESTE_META: {
      telefoneDestino: canalTeste.telefonesTeste[0] ?? "",
      modoEnvio: "TEMPLATE_HELLO_WORLD",
      textoLivre:
        "Olá! Teste oficial do PedePeça conectado à Meta WhatsApp Cloud API. Responda esta mensagem para conferir o histórico na Central.",
    },
    PRODUCAO: {
      telefoneDestino: "",
      modoEnvio: "TEMPLATE_HELLO_WORLD",
      textoLivre:
        "Olá! Teste oficial do canal de Produção do PedePeça via Meta WhatsApp Cloud API.",
    },
  });

  const [ambienteUltimoSalvar, setAmbienteUltimoSalvar] =
    useState<AmbienteCanalWhatsapp | null>(null);
  const [ambienteUltimoTeste, setAmbienteUltimoTeste] =
    useState<AmbienteCanalWhatsapp | null>(null);
  const [ambienteUltimoDisparo, setAmbienteUltimoDisparo] =
    useState<AmbienteCanalWhatsapp | null>(null);

  const [estadoSalvar, acaoSalvar, salvando] = useActionState(
    salvarCanalWhatsappMetaAdmin,
    null
  );
  const [estadoTestar, acaoTestar, testando] = useActionState(
    testarConexaoCanalMetaAdmin,
    null
  );
  const [estadoDisparo, acaoDisparo, disparando] = useActionState(
    enviarMensagemTesteMetaAdmin,
    null
  );

  const refTopoAssistenteMeta = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setOrigemAtual(window.location.origin);
  }, []);

  // Atualiza numeroExibicao no rascunho se o teste na Graph API descobriu o número verificado
  useEffect(() => {
    if (canalTeste.numeroExibicao) {
      setRascunhosMeta((prev) =>
        prev.TESTE_META.numeroExibicao
          ? prev
          : {
              ...prev,
              TESTE_META: {
                ...prev.TESTE_META,
                numeroExibicao: canalTeste.numeroExibicao,
              },
            }
      );
    }
    if (canalProducao.numeroExibicao) {
      setRascunhosMeta((prev) =>
        prev.PRODUCAO.numeroExibicao
          ? prev
          : {
              ...prev,
              PRODUCAO: {
                ...prev.PRODUCAO,
                numeroExibicao: canalProducao.numeroExibicao,
              },
            }
      );
    }
  }, [canalTeste.numeroExibicao, canalProducao.numeroExibicao]);

  const ambienteMetaAtual: AmbienteCanalWhatsapp =
    abaAtiva === "PRODUCAO" ? "PRODUCAO" : "TESTE_META";
  const canalAtual =
    ambienteMetaAtual === "TESTE_META" ? canalTeste : canalProducao;
  const rascunhoAtual = rascunhosMeta[ambienteMetaAtual];
  const etapaAtualMeta = etapaMetaPorAmbiente[ambienteMetaAtual];
  const disparoAtual = disparoPorAmbiente[ambienteMetaAtual];

  const atualizarRascunho = useCallback(
    <K extends keyof RascunhoCanalMeta>(
      campo: K,
      valor: RascunhoCanalMeta[K]
    ) => {
      setRascunhosMeta((prev) => ({
        ...prev,
        [ambienteMetaAtual]: {
          ...prev[ambienteMetaAtual],
          [campo]: valor,
        },
      }));
    },
    [ambienteMetaAtual]
  );

  const irParaEtapaMeta = useCallback(
    (novaEtapa: NumeroEtapaCanal) => {
      setEtapaMetaPorAmbiente((prev) => ({
        ...prev,
        [ambienteMetaAtual]: novaEtapa,
      }));
      setAnuncioVivo(`Etapa ${novaEtapa} de 4 selecionada.`);
      refTopoAssistenteMeta.current?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    },
    [ambienteMetaAtual]
  );

  const urlWebhook = origemAtual
    ? `${origemAtual}/api/webhook/whatsapp`
    : "https://seu-dominio.vercel.app/api/webhook/whatsapp";
  const ehUrlLocal =
    origemAtual.includes("localhost") ||
    origemAtual.includes("127.0.0.1") ||
    origemAtual.includes("192.168.");

  const canalAtivoGlobal = canalProducao.ativo
    ? canalProducao
    : canalTeste.ativo
      ? canalTeste
      : null;

  const temAlteracoesNaoSalvas =
    rascunhoAtual.nomeExibicao !== canalAtual.nomeExibicao ||
    rascunhoAtual.versaoGraphApi !== canalAtual.versaoGraphApi ||
    rascunhoAtual.numeroExibicao !== canalAtual.numeroExibicao ||
    rascunhoAtual.idNumeroTelefone !== canalAtual.idNumeroTelefone ||
    rascunhoAtual.idContaComercial !== canalAtual.idContaComercial ||
    rascunhoAtual.tokenVerificacaoWebhook !==
      canalAtual.tokenVerificacaoWebhook ||
    rascunhoAtual.telefonesTesteTexto !==
      canalAtual.telefonesTeste.join(", ") ||
    rascunhoAtual.tokenAcesso.length > 0 ||
    rascunhoAtual.segredoAplicativo.length > 0;

  async function copiarTexto(valor: string, campo: "url" | "token") {
    try {
      await navigator.clipboard.writeText(valor);
      setCopiadoCampo(campo);
      setAnuncioVivo(
        campo === "url"
          ? "URL de Callback do Webhook copiada."
          : "Verify Token copiado."
      );
      setTimeout(() => setCopiadoCampo(null), 2200);
    } catch {
      // ignora sem clipboard
    }
  }

  const retornoSalvarAtual =
    ambienteUltimoSalvar === ambienteMetaAtual ? estadoSalvar : null;
  const retornoTesteAtual =
    ambienteUltimoTeste === ambienteMetaAtual ? estadoTestar : null;
  const retornoDisparoAtual =
    ambienteUltimoDisparo === ambienteMetaAtual ? estadoDisparo : null;

  const etapasMeta: DefinicaoEtapaCanal[] = [
    {
      numero: 1,
      rotuloMobile: "Conta",
      titulo: "1. Conta e Canal",
      subtitulo:
        ambienteMetaAtual === "TESTE_META"
          ? "App Meta e celulares teste"
          : "System User comercial",
      concluida:
        canalAtual.salvoNoBanco ||
        (rascunhoAtual.nomeExibicao.trim().length >= 2 &&
          /^v[0-9]{2}\.[0-9]$/.test(rascunhoAtual.versaoGraphApi.trim())),
    },
    {
      numero: 2,
      rotuloMobile: "Chaves",
      titulo: "2. Credenciais",
      subtitulo: "Phone ID, Token e App Secret",
      concluida:
        canalAtual.salvoNoBanco &&
        canalAtual.possuiTokenSalvo &&
        /^[0-9]{6,30}$/.test(rascunhoAtual.idNumeroTelefone.trim()),
    },
    {
      numero: 3,
      rotuloMobile: "Webhook",
      titulo: "3. Webhook",
      subtitulo: "Callback URL e Verify Token",
      concluida:
        canalAtual.salvoNoBanco &&
        rascunhoAtual.tokenVerificacaoWebhook.trim().length >= 8 &&
        rascunhoAtual.tokenVerificacaoWebhook ===
          canalAtual.tokenVerificacaoWebhook,
    },
    {
      numero: 4,
      rotuloMobile: "Testar",
      titulo: "4. Testar e Enviar",
      subtitulo: "Graph API e disparo real",
      concluida:
        canalAtual.ultimoStatusVerificacao === "CONECTADO" ||
        Boolean(retornoDisparoAtual?.sucesso),
    },
  ];

  const rotulosProximoMeta: Record<1 | 2 | 3, string> = {
    1: "Próximo: Credenciais e Chaves",
    2: "Próximo: Configurar Webhook",
    3: "Próximo: Testar e Disparar",
  };

  return (
    <div className="space-y-5">
      <div className="sr-only" aria-live="polite">
        {anuncioVivo}
      </div>

      {/* Cabeçalho da Página */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-green-200 bg-green-50 px-2.5 py-0.5 text-[11px] font-bold text-green-900 dark:border-green-500/35 dark:bg-green-500/15 dark:text-green-200">
            <ShieldCheck className="h-3.5 w-3.5" />
            Conexão Guiada em Etapas — API Oficial Meta e Laboratório Local
          </div>
          <h1 className="mt-1.5 text-xl font-extrabold tracking-tight text-[#0f294a] dark:text-white sm:text-2xl">
            Conectar WhatsApp — Login e Configurações
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Escolha o modo abaixo e siga as 4 abas em sequência para conectar e
            testar sem perder nenhum dado.
          </p>
        </div>

        <Link
          href="/admin"
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-extrabold text-[#0f294a] transition hover:bg-slate-50 dark:border-[#2a4365] dark:bg-[#122136] dark:text-slate-100 dark:hover:bg-[#192d48]"
        >
          <MessageCircle className="h-4 w-4 text-green-700 dark:text-green-400" />
          Voltar à Central WhatsApp
        </Link>
      </div>

      {/* Faixa de Status Global do Canal Ativo */}
      <div className="superficie-card flex flex-col justify-between gap-3 rounded-2xl p-4 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <span
            className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
              canalAtivoGlobal ||
              fallbackEnvConfigurado ||
              statusBaileysVivo?.status === "CONECTADO"
                ? "bg-green-100 text-green-800 dark:bg-green-500/20 dark:text-green-300"
                : "bg-orange-100 text-[#c2410c] dark:bg-orange-500/20 dark:text-orange-300"
            }`}
          >
            <Radio className="h-5 w-5" />
          </span>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              Canal ativo para envios na Central
            </p>
            {canalAtivoGlobal ? (
              <p className="mt-0.5 text-sm font-extrabold text-[#0f294a] dark:text-white">
                {canalAtivoGlobal.nomeExibicao}{" "}
                <span className="ml-1.5 inline-flex items-center rounded-md bg-green-100 px-2 py-0.5 text-[11px] font-bold text-green-900 dark:bg-green-500/20 dark:text-green-200">
                  {canalAtivoGlobal.ambiente === "TESTE_META"
                    ? "Teste Meta Gratuito"
                    : "Produção Oficial"}
                </span>
              </p>
            ) : fallbackEnvConfigurado ? (
              <p className="mt-0.5 text-sm font-extrabold text-[#0f294a] dark:text-white">
                Variáveis do Servidor (.env) — ID {idNumeroFallbackEnv}
              </p>
            ) : statusBaileysVivo?.status === "CONECTADO" ? (
              <p className="mt-0.5 text-sm font-extrabold text-[#0f294a] dark:text-white">
                Celular Teste QR (Baileys Local){" "}
                <span className="ml-1.5 inline-flex items-center rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-950 dark:bg-amber-500/20 dark:text-amber-200">
                  Somente Testes Locais
                </span>
              </p>
            ) : (
              <p className="mt-0.5 text-sm font-extrabold text-[#c2410c] dark:text-orange-300">
                Nenhum canal conectado ainda (Central em Modo Local)
              </p>
            )}
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
              {canalAtivoGlobal?.numeroExibicao
                ? `Número: ${canalAtivoGlobal.numeroExibicao} • Phone ID: ${canalAtivoGlobal.idNumeroTelefone}`
                : statusBaileysVivo?.status === "CONECTADO"
                  ? `Celular conectado: +${statusBaileysVivo.numeroConectado ?? "sessão local"}`
                  : "Selecione um modo abaixo e percorra as 4 etapas em sequência."}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
          <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-slate-700 dark:border-[#243955] dark:bg-[#0b1626] dark:text-slate-200">
            <Lock className="h-3.5 w-3.5 text-[#c2410c] dark:text-orange-400" />
            AES-256-GCM
          </span>
          <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-slate-700 dark:border-[#243955] dark:bg-[#0b1626] dark:text-slate-200">
            <ShieldCheck className="h-3.5 w-3.5 text-green-700 dark:text-green-400" />
            HMAC-SHA256 + wamid
          </span>
        </div>
      </div>

      {/* Seletor Superior de Modo (API Oficial Teste | API Oficial Produção | Baileys Local) */}
      <div
        role="tablist"
        aria-label="Modo de conexão do WhatsApp"
        className={`grid grid-cols-1 gap-3 ${
          baileysLocalHabilitado ? "sm:grid-cols-3" : "sm:grid-cols-2"
        }`}
      >
        <button
          type="button"
          role="tab"
          aria-selected={abaAtiva === "TESTE_META"}
          onClick={() => setAbaAtiva("TESTE_META")}
          className={`flex min-h-[64px] items-center justify-between gap-3 rounded-2xl border p-4 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ea580c] ${
            abaAtiva === "TESTE_META"
              ? "border-[#ea580c] bg-orange-50/75 ring-2 ring-[#ea580c]/20 dark:border-[#f97316] dark:bg-orange-500/15"
              : "border-slate-200 bg-white hover:border-slate-300 dark:border-[#243955] dark:bg-[#122136] dark:hover:border-[#345075]"
          }`}
        >
          <div className="flex items-center gap-3">
            <span
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                abaAtiva === "TESTE_META"
                  ? "bg-[#c2410c] text-white dark:bg-[#f97316] dark:text-[#0b1626]"
                  : "bg-slate-100 text-slate-700 dark:bg-[#0b1626] dark:text-slate-300"
              }`}
            >
              <FlaskConical className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-extrabold text-[#0f294a] dark:text-white">
                Teste Gratuito (Meta)
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                API Oficial • Até 5 celulares
              </p>
            </div>
          </div>
          {canalTeste.ativo && (
            <span className="shrink-0 rounded-full bg-green-700 px-2.5 py-1 text-[10px] font-extrabold text-white">
              ATIVO
            </span>
          )}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={abaAtiva === "PRODUCAO"}
          onClick={() => setAbaAtiva("PRODUCAO")}
          className={`flex min-h-[64px] items-center justify-between gap-3 rounded-2xl border p-4 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ea580c] ${
            abaAtiva === "PRODUCAO"
              ? "border-[#0f294a] bg-blue-50/75 ring-2 ring-[#0f294a]/20 dark:border-blue-400 dark:bg-blue-500/15"
              : "border-slate-200 bg-white hover:border-slate-300 dark:border-[#243955] dark:bg-[#122136] dark:hover:border-[#345075]"
          }`}
        >
          <div className="flex items-center gap-3">
            <span
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                abaAtiva === "PRODUCAO"
                  ? "bg-[#0f294a] text-white dark:bg-blue-500"
                  : "bg-slate-100 text-slate-700 dark:bg-[#0b1626] dark:text-slate-300"
              }`}
            >
              <Smartphone className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-extrabold text-[#0f294a] dark:text-white">
                Produção Oficial (Meta)
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Número comercial definitivo
              </p>
            </div>
          </div>
          {canalProducao.ativo && (
            <span className="shrink-0 rounded-full bg-green-700 px-2.5 py-1 text-[10px] font-extrabold text-white">
              ATIVO
            </span>
          )}
        </button>

        {baileysLocalHabilitado && statusBaileysInicial && (
          <button
            type="button"
            role="tab"
            aria-selected={abaAtiva === "BAILEYS_LOCAL"}
            onClick={() => setAbaAtiva("BAILEYS_LOCAL")}
            className={`flex min-h-[64px] items-center justify-between gap-3 rounded-2xl border p-4 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ea580c] ${
              abaAtiva === "BAILEYS_LOCAL"
                ? "border-amber-600 bg-amber-50/85 ring-2 ring-amber-500/25 dark:border-amber-400 dark:bg-amber-500/15"
                : "border-slate-200 bg-white hover:border-slate-300 dark:border-[#243955] dark:bg-[#122136] dark:hover:border-[#345075]"
            }`}
          >
            <div className="flex items-center gap-3">
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                  abaAtiva === "BAILEYS_LOCAL"
                    ? "bg-amber-700 text-white dark:bg-amber-400 dark:text-[#0b1626]"
                    : "bg-slate-100 text-slate-700 dark:bg-[#0b1626] dark:text-slate-300"
                }`}
              >
                <QrCode className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-extrabold text-[#0f294a] dark:text-white">
                  Celular Teste QR (Baileys)
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Somente seus testes locais
                </p>
              </div>
            </div>
            {statusBaileysVivo?.status === "CONECTADO" && (
              <span className="shrink-0 rounded-full bg-green-700 px-2.5 py-1 text-[10px] font-extrabold text-white">
                ONLINE
              </span>
            )}
          </button>
        )}
      </div>

      {/* CONTEÚDO: ASSISTENTE EM 4 ETAPAS (BAILEYS OU META OFICIAL) */}
      {abaAtiva === "BAILEYS_LOCAL" && statusBaileysInicial ? (
        <PainelBaileysTesteLocal
          statusInicial={statusBaileysInicial}
          aoAtualizarStatus={setStatusBaileysVivo}
        />
      ) : (
        <div ref={refTopoAssistenteMeta} className="space-y-4">
          <NavegadorEtapasCanal
            rotuloAcessivel={`Etapas de configuração — ${
              ambienteMetaAtual === "TESTE_META"
                ? "Teste Gratuito Meta"
                : "Produção Oficial Meta"
            }`}
            etapas={etapasMeta}
            etapaAtual={etapaAtualMeta}
            aoSelecionarEtapa={irParaEtapaMeta}
            corDestaque={ambienteMetaAtual === "PRODUCAO" ? "azul" : "laranja"}
          />

          <section className="superficie-card rounded-2xl p-5 sm:p-6">
            {/* ETAPA 1 — CONTA META E IDENTIFICAÇÃO DO CANAL */}
            {etapaAtualMeta === 1 && (
              <div className="space-y-5">
                <div className="border-b border-slate-200 pb-3 dark:border-[#243955]">
                  <h2 className="text-base font-extrabold text-[#0f294a] dark:text-white">
                    Etapa 1 — Preparar Conta Meta e Identificar o Canal
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                    Defina o nome do canal e confira o passo a passo no portal{" "}
                    <code>developers.facebook.com</code> antes de colar suas
                    chaves na Etapa 2.
                  </p>
                </div>

                {ambienteMetaAtual === "TESTE_META" ? (
                  <div className="rounded-2xl border border-orange-200 bg-orange-50/70 p-4 dark:border-orange-500/30 dark:bg-orange-500/10">
                    <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#c2410c] dark:text-orange-300">
                      <Sparkles className="h-4 w-4" />
                      Passo a passo gratuito na Meta (até 5 celulares reais)
                    </div>
                    <ol className="mt-2.5 grid gap-2 text-xs text-slate-700 dark:text-slate-200 sm:grid-cols-2 lg:grid-cols-4">
                      <li className="rounded-xl border border-orange-200/70 bg-white p-3 dark:border-[#243955] dark:bg-[#122136]">
                        <strong className="block text-[#0f294a] dark:text-orange-300">
                          1. Criar App Empresa
                        </strong>
                        Acesse <code>developers.facebook.com</code> e adicione o
                        produto <strong>WhatsApp</strong>.
                      </li>
                      <li className="rounded-xl border border-orange-200/70 bg-white p-3 dark:border-[#243955] dark:bg-[#122136]">
                        <strong className="block text-[#0f294a] dark:text-orange-300">
                          2. Copiar ID e Token
                        </strong>
                        Em <em>Configuração da API</em>, copie{" "}
                        <strong>Phone Number ID</strong> e{" "}
                        <strong>Token Temporário</strong>.
                      </li>
                      <li className="rounded-xl border border-orange-200/70 bg-white p-3 dark:border-[#243955] dark:bg-[#122136]">
                        <strong className="block text-[#0f294a] dark:text-orange-300">
                          3. Liberar seu Celular
                        </strong>
                        No campo <em>Para</em>, cadastre até 5 WhatsApps
                        pessoais para testes grátis.
                      </li>
                      <li className="rounded-xl border border-orange-200/70 bg-white p-3 dark:border-[#243955] dark:bg-[#122136]">
                        <strong className="block text-[#0f294a] dark:text-orange-300">
                          4. Copiar App Secret
                        </strong>
                        Em <em>Configurações → Básico</em>, copie a Chave
                        Secreta para validar o Webhook.
                      </li>
                    </ol>
                  </div>
                ) : (
                  <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-4 dark:border-blue-500/30 dark:bg-blue-500/10">
                    <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#0f294a] dark:text-blue-200">
                      <KeyRound className="h-4 w-4" />
                      Checklist do Número Comercial (Produção)
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                      Gere um{" "}
                      <strong>Token Permanente de System User</strong> no Meta
                      Business Manager com permissões{" "}
                      <code>whatsapp_business_messaging</code> e{" "}
                      <code>whatsapp_business_management</code>, mantenha o{" "}
                      <strong>App Secret</strong> obrigatório para validação
                      HMAC do webhook e cartão de cobrança ativo na Meta.
                    </p>
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="etapa1-nomeExibicao"
                      className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
                    >
                      Nome para identificar este canal *
                    </label>
                    <input
                      id="etapa1-nomeExibicao"
                      type="text"
                      value={rascunhoAtual.nomeExibicao}
                      onChange={(e) =>
                        atualizarRascunho("nomeExibicao", e.target.value)
                      }
                      placeholder="Ex.: Número de Teste Gratuito (Meta)"
                      className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 focus:border-[#ea580c] focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="etapa1-versaoGraphApi"
                      className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
                    >
                      Versão Graph API *
                    </label>
                    <input
                      id="etapa1-versaoGraphApi"
                      type="text"
                      value={rascunhoAtual.versaoGraphApi}
                      onChange={(e) =>
                        atualizarRascunho("versaoGraphApi", e.target.value)
                      }
                      placeholder="v22.0"
                      className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-base text-slate-900 focus:border-[#ea580c] focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="etapa1-numeroExibicao"
                    className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
                  >
                    Número de exibição (opcional — preenchido automaticamente ao
                    testar)
                  </label>
                  <input
                    id="etapa1-numeroExibicao"
                    type="text"
                    value={rascunhoAtual.numeroExibicao}
                    onChange={(e) =>
                      atualizarRascunho("numeroExibicao", e.target.value)
                    }
                    placeholder="Ex.: +1 555 019 2834 ou +55 48 99999-8888"
                    className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 focus:border-[#ea580c] focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
                  />
                </div>

                {ambienteMetaAtual === "TESTE_META" && (
                  <div>
                    <label
                      htmlFor="etapa1-telefonesTeste"
                      className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
                    >
                      Celulares liberados na lista de teste da Meta (até 5,
                      separados por vírgula)
                    </label>
                    <textarea
                      id="etapa1-telefonesTeste"
                      rows={2}
                      value={rascunhoAtual.telefonesTesteTexto}
                      onChange={(e) =>
                        atualizarRascunho("telefonesTesteTexto", e.target.value)
                      }
                      placeholder="Ex.: 48999998888, 51998887777"
                      className="w-full rounded-xl border border-slate-300 bg-white p-3 font-mono text-base text-slate-900 focus:border-[#ea580c] focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
                    />
                  </div>
                )}
              </div>
            )}

            {/* ETAPA 2 — CREDENCIAIS E SEGREDOS CRIPTOGRAFADOS */}
            {etapaAtualMeta === 2 && (
              <form
                action={acaoSalvar}
                onSubmit={() => setAmbienteUltimoSalvar(ambienteMetaAtual)}
                className="space-y-4"
              >
                <CamposOcultosCanalMeta
                  ambiente={ambienteMetaAtual}
                  rascunho={rascunhoAtual}
                  omitir={[
                    "idNumeroTelefone",
                    "idContaComercial",
                    "tokenAcesso",
                    "segredoAplicativo",
                    "ativarAgora",
                  ]}
                />

                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-[#243955]">
                  <div>
                    <h2 className="text-base font-extrabold text-[#0f294a] dark:text-white">
                      Etapa 2 — Credenciais Oficiais da Meta (AES-256-GCM)
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                      Cole os IDs e chaves do Meta for Developers. Seus segredos
                      são criptografados no servidor antes de gravar no banco.
                    </p>
                  </div>
                  {canalAtual.salvoNoBanco && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2.5 py-1 text-[11px] font-bold text-green-900 dark:bg-green-500/20 dark:text-green-200">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Salvo no banco
                    </span>
                  )}
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="etapa2-idNumeroTelefone"
                      className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
                    >
                      Phone Number ID (Meta) *
                    </label>
                    <input
                      id="etapa2-idNumeroTelefone"
                      name="idNumeroTelefone"
                      type="text"
                      inputMode="numeric"
                      required
                      autoComplete="off"
                      spellCheck={false}
                      value={rascunhoAtual.idNumeroTelefone}
                      onChange={(e) =>
                        atualizarRascunho("idNumeroTelefone", e.target.value)
                      }
                      placeholder="Ex.: 104928374651234"
                      className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-base text-slate-900 focus:border-[#ea580c] focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="etapa2-idContaComercial"
                      className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
                    >
                      WhatsApp Business Account ID (WABA)
                    </label>
                    <input
                      id="etapa2-idContaComercial"
                      name="idContaComercial"
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      spellCheck={false}
                      value={rascunhoAtual.idContaComercial}
                      onChange={(e) =>
                        atualizarRascunho("idContaComercial", e.target.value)
                      }
                      placeholder="Opcional — ex.: 293847561029384"
                      className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-base text-slate-900 focus:border-[#ea580c] focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
                    />
                  </div>
                </div>

                <div>
                  <div className="mb-1 flex flex-wrap items-center justify-between gap-1">
                    <label
                      htmlFor="etapa2-tokenAcesso"
                      className="text-xs font-bold text-slate-700 dark:text-slate-200"
                    >
                      Token de Acesso da Meta{" "}
                      {ambienteMetaAtual === "TESTE_META"
                        ? "(Temporário 24h ou Permanente)"
                        : "(System User Permanente)"}
                    </label>
                    {canalAtual.possuiTokenSalvo && (
                      <span className="text-[11px] font-bold text-green-800 dark:text-green-400">
                        ✓ Token criptografado salvo (deixe vazio para manter)
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      id="etapa2-tokenAcesso"
                      name="tokenAcesso"
                      type={mostrarToken ? "text" : "password"}
                      required={!canalAtual.possuiTokenSalvo}
                      autoComplete="off"
                      spellCheck={false}
                      value={rascunhoAtual.tokenAcesso}
                      onChange={(e) =>
                        atualizarRascunho("tokenAcesso", e.target.value)
                      }
                      placeholder={
                        canalAtual.possuiTokenSalvo
                          ? "••••••••••••••• (cole um novo token apenas para substituir)"
                          : "Cole aqui o Token EAA... copiado do Meta Developers"
                      }
                      className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white py-2 pr-12 pl-3 font-mono text-base text-slate-900 focus:border-[#ea580c] focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setMostrarToken((v) => !v)}
                      aria-pressed={mostrarToken}
                      aria-label={mostrarToken ? "Ocultar token" : "Mostrar token"}
                      className="absolute top-1/2 right-1 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10"
                    >
                      {mostrarToken ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <div className="mb-1 flex flex-wrap items-center justify-between gap-1">
                    <label
                      htmlFor="etapa2-segredoAplicativo"
                      className="text-xs font-bold text-slate-700 dark:text-slate-200"
                    >
                      App Secret da Meta (HMAC do Webhook){" "}
                      {ambienteMetaAtual === "PRODUCAO" ? "*" : "(recomendado)"}
                    </label>
                    {canalAtual.possuiSegredoAppSalvo && (
                      <span className="text-[11px] font-bold text-green-800 dark:text-green-400">
                        ✓ App Secret salvo com AES-256-GCM
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      id="etapa2-segredoAplicativo"
                      name="segredoAplicativo"
                      type={mostrarSegredo ? "text" : "password"}
                      required={
                        ambienteMetaAtual === "PRODUCAO" &&
                        !canalAtual.possuiSegredoAppSalvo
                      }
                      autoComplete="off"
                      spellCheck={false}
                      value={rascunhoAtual.segredoAplicativo}
                      onChange={(e) =>
                        atualizarRascunho("segredoAplicativo", e.target.value)
                      }
                      placeholder={
                        canalAtual.possuiSegredoAppSalvo
                          ? "••••••••••••••• (deixe vazio para manter o atual)"
                          : "Configurações do App → Básico → Chave Secreta do Aplicativo"
                      }
                      className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white py-2 pr-12 pl-3 font-mono text-base text-slate-900 focus:border-[#ea580c] focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setMostrarSegredo((v) => !v)}
                      aria-pressed={mostrarSegredo}
                      aria-label={
                        mostrarSegredo
                          ? "Ocultar App Secret"
                          : "Mostrar App Secret"
                      }
                      className="absolute top-1/2 right-1 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10"
                    >
                      {mostrarSegredo ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs font-semibold text-slate-700 dark:border-[#243955] dark:bg-[#0b1626] dark:text-slate-200">
                  <input
                    type="checkbox"
                    name="ativarAgora"
                    checked={rascunhoAtual.ativarAgora}
                    onChange={(e) =>
                      atualizarRascunho("ativarAgora", e.target.checked)
                    }
                    className="h-4 w-4 rounded border-slate-300 text-[#c2410c] focus:ring-[#ea580c]"
                  />
                  Ativar este canal imediatamente para envios da Central
                  WhatsApp
                </label>

                {retornoSalvarAtual && (
                  <div
                    role={retornoSalvarAtual.sucesso ? "status" : "alert"}
                    className={`flex items-start gap-2 rounded-xl border p-3 text-xs font-semibold ${
                      retornoSalvarAtual.sucesso
                        ? "border-green-200 bg-green-50 text-green-900 dark:border-green-500/35 dark:bg-green-500/15 dark:text-green-200"
                        : "border-red-200 bg-red-50 text-red-900 dark:border-red-500/35 dark:bg-red-500/15 dark:text-red-200"
                    }`}
                  >
                    {retornoSalvarAtual.sucesso ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                    ) : (
                      <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    )}
                    <span>{retornoSalvarAtual.mensagem}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={salvando}
                  className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#c2410c] px-4 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#9a3412] disabled:opacity-60 dark:bg-[#f97316] dark:text-[#0b1626] dark:hover:bg-[#fb923c]"
                >
                  <Lock className="h-4 w-4" />
                  {salvando
                    ? "Criptografando e salvando..."
                    : "Salvar Credenciais Criptografadas"}
                </button>
              </form>
            )}

            {/* ETAPA 3 — CONFIGURAR WEBHOOK OFICIAL */}
            {etapaAtualMeta === 3 && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-[#243955]">
                  <div className="flex items-center gap-2.5">
                    <Webhook className="h-5 w-5 text-[#0f294a] dark:text-orange-400" />
                    <div>
                      <h2 className="text-base font-extrabold text-[#0f294a] dark:text-white">
                        Etapa 3 — Configurar Webhook no Meta for Developers
                      </h2>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        Copie a URL de Callback e o Verify Token para receber
                        mensagens, fotos e áudios na Central.
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-[#0f294a] dark:bg-blue-500/20 dark:text-blue-200">
                    Assinar campo: <code>messages</code>
                  </span>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-[#243955] dark:bg-[#0b1626]">
                    <label
                      htmlFor="etapa3-callbackUrl"
                      className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400"
                    >
                      URL de Callback (Callback URL)
                    </label>
                    <div className="mt-1.5 flex items-center gap-2">
                      <input
                        id="etapa3-callbackUrl"
                        type="text"
                        readOnly
                        value={urlWebhook}
                        className="min-h-[44px] min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 font-mono text-base text-slate-800 dark:border-[#2a4365] dark:bg-[#122136] dark:text-slate-100 sm:text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => copiarTexto(urlWebhook, "url")}
                        className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-extrabold text-[#0f294a] transition hover:bg-slate-100 dark:border-[#2a4365] dark:bg-[#192d48] dark:text-white dark:hover:bg-[#223a5c]"
                      >
                        {copiadoCampo === "url" ? (
                          <>
                            <Check className="h-4 w-4 text-green-700 dark:text-green-400" />
                            Copiado
                          </>
                        ) : (
                          <>
                            <Copy className="h-4 w-4" />
                            Copiar
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  <form
                    action={acaoSalvar}
                    onSubmit={() => setAmbienteUltimoSalvar(ambienteMetaAtual)}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-[#243955] dark:bg-[#0b1626]"
                  >
                    <CamposOcultosCanalMeta
                      ambiente={ambienteMetaAtual}
                      rascunho={rascunhoAtual}
                      omitir={["tokenVerificacaoWebhook"]}
                    />
                    <label
                      htmlFor="etapa3-verifyToken"
                      className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400"
                    >
                      Token de Verificação (Verify Token) *
                    </label>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      <input
                        id="etapa3-verifyToken"
                        name="tokenVerificacaoWebhook"
                        type="text"
                        required
                        value={rascunhoAtual.tokenVerificacaoWebhook}
                        onChange={(e) =>
                          atualizarRascunho(
                            "tokenVerificacaoWebhook",
                            e.target.value
                          )
                        }
                        className="min-h-[44px] min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 font-mono text-base text-slate-800 dark:border-[#2a4365] dark:bg-[#122136] dark:text-slate-100 sm:text-xs"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          atualizarRascunho(
                            "tokenVerificacaoWebhook",
                            gerarTokenWebhookAleatorio()
                          )
                        }
                        className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 text-xs font-extrabold text-[#0f294a] hover:bg-slate-100 dark:border-[#2a4365] dark:bg-[#192d48] dark:text-white"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Gerar
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          copiarTexto(
                            rascunhoAtual.tokenVerificacaoWebhook,
                            "token"
                          )
                        }
                        className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 text-xs font-extrabold text-[#0f294a] hover:bg-slate-100 dark:border-[#2a4365] dark:bg-[#192d48] dark:text-white"
                      >
                        {copiadoCampo === "token" ? (
                          <Check className="h-4 w-4 text-green-700 dark:text-green-400" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                        {copiadoCampo === "token" ? "Copiado" : "Copiar"}
                      </button>
                    </div>

                    {(temAlteracoesNaoSalvas || !canalAtual.salvoNoBanco) && (
                      <button
                        type="submit"
                        disabled={salvando}
                        className="mt-3 inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#c2410c] px-4 text-xs font-extrabold text-white transition hover:bg-[#9a3412] disabled:opacity-60 dark:bg-[#f97316] dark:text-[#0b1626]"
                      >
                        <Lock className="h-3.5 w-3.5" />
                        {salvando
                          ? "Salvando Verify Token..."
                          : "Salvar Verify Token no Banco"}
                      </button>
                    )}
                  </form>
                </div>

                {retornoSalvarAtual && (
                  <div
                    role={retornoSalvarAtual.sucesso ? "status" : "alert"}
                    className={`flex items-start gap-2 rounded-xl border p-3 text-xs font-semibold ${
                      retornoSalvarAtual.sucesso
                        ? "border-green-200 bg-green-50 text-green-900 dark:border-green-500/35 dark:bg-green-500/15 dark:text-green-200"
                        : "border-red-200 bg-red-50 text-red-900 dark:border-red-500/35 dark:bg-red-500/15 dark:text-red-200"
                    }`}
                  >
                    {retornoSalvarAtual.sucesso ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                    ) : (
                      <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    )}
                    <span>{retornoSalvarAtual.mensagem}</span>
                  </div>
                )}

                <ol className="grid gap-2.5 text-xs text-slate-700 dark:text-slate-200 sm:grid-cols-3">
                  <li className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-[#243955] dark:bg-[#0b1626]">
                    <strong className="block text-[#0f294a] dark:text-white">
                      1. Salve o token acima
                    </strong>
                    Garanta que o Verify Token e o App Secret (Etapa 2) já foram
                    salvos no Supabase.
                  </li>
                  <li className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-[#243955] dark:bg-[#0b1626]">
                    <strong className="block text-[#0f294a] dark:text-white">
                      2. Cole no painel Meta
                    </strong>
                    Em <em>WhatsApp → Configuração</em>, clique em{" "}
                    <strong>Editar</strong>, cole a URL + Verify Token e clique
                    em <strong>Verificar e salvar</strong>.
                  </li>
                  <li className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-[#243955] dark:bg-[#0b1626]">
                    <strong className="block text-[#0f294a] dark:text-white">
                      3. Assine <code>messages</code>
                    </strong>
                    Clique em <strong>Gerenciar</strong> nos campos do Webhook e
                    marque <strong>Assinar</strong> na linha{" "}
                    <code>messages</code>.
                  </li>
                </ol>

                {ehUrlLocal && (
                  <p className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-950 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-100">
                    <strong>Ambiente local detectado:</strong> você já pode
                    testar o <strong>envio</strong> agora mesmo na Etapa 4. Para
                    a Meta <strong>devolver</strong> respostas ao webhook, use a
                    URL HTTPS da Vercel (após deploy) ou um túnel HTTPS
                    apontando para <code>localhost:3000</code>.
                  </p>
                )}
              </div>
            )}

            {/* ETAPA 4 — TESTAR CONEXÃO E DISPARAR MENSAGEM REAL */}
            {etapaAtualMeta === 4 && (
              <div className="space-y-5">
                <div className="border-b border-slate-200 pb-3 dark:border-[#243955]">
                  <h2 className="text-base font-extrabold text-[#0f294a] dark:text-white">
                    Etapa 4 — Testar Conexão e Disparar Mensagem Real
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                    Valide o token na Graph API oficial, ative o canal na
                    Central e envie uma mensagem real para conferir no celular.
                  </p>
                </div>

                {!canalAtual.salvoNoBanco && (
                  <div
                    role="alert"
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-100"
                  >
                    <span>
                      Salve o Phone Number ID e o Token na Etapa 2 antes de
                      testar a conexão ou disparar mensagens.
                    </span>
                    <button
                      type="button"
                      onClick={() => irParaEtapaMeta(2)}
                      className="min-h-[38px] rounded-xl bg-amber-700 px-3.5 text-xs font-extrabold text-white"
                    >
                      Ir para Etapa 2 (Credenciais)
                    </button>
                  </div>
                )}

                <div className="grid gap-5 lg:grid-cols-12">
                  {/* Esquerda: Diagnóstico e Ativação */}
                  <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-[#243955] dark:bg-[#0b1626] lg:col-span-5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-[#0f294a] dark:text-white">
                        Diagnóstico na Graph API
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                          canalAtual.ultimoStatusVerificacao === "CONECTADO"
                            ? "bg-green-100 text-green-900 dark:bg-green-500/20 dark:text-green-200"
                            : canalAtual.ultimoStatusVerificacao === "ERRO"
                              ? "bg-red-100 text-red-900 dark:bg-red-500/20 dark:text-red-200"
                              : "bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200"
                        }`}
                      >
                        {canalAtual.ultimoStatusVerificacao}
                      </span>
                    </div>

                    <p className="text-[11px] text-slate-600 dark:text-slate-300">
                      Última checagem: {formatarDataBr(canalAtual.ultimaVerificacaoEm)}
                    </p>
                    {canalAtual.ultimaMensagemVerificacao && (
                      <p className="rounded-xl border border-slate-200 bg-white p-2.5 text-xs font-medium text-slate-700 dark:border-[#243955] dark:bg-[#122136] dark:text-slate-200">
                        {canalAtual.ultimaMensagemVerificacao}
                      </p>
                    )}

                    {retornoTesteAtual && (
                      <div
                        role={retornoTesteAtual.sucesso ? "status" : "alert"}
                        className={`flex items-start gap-2 rounded-xl border p-3 text-xs font-semibold ${
                          retornoTesteAtual.sucesso
                            ? "border-green-200 bg-green-50 text-green-900 dark:border-green-500/35 dark:bg-green-500/15 dark:text-green-200"
                            : "border-red-200 bg-red-50 text-red-900 dark:border-red-500/35 dark:bg-red-500/15 dark:text-red-200"
                        }`}
                      >
                        {retornoTesteAtual.sucesso ? (
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                        ) : (
                          <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
                        )}
                        <span>{retornoTesteAtual.mensagem}</span>
                      </div>
                    )}

                    <form
                      action={acaoTestar}
                      onSubmit={() => setAmbienteUltimoTeste(ambienteMetaAtual)}
                    >
                      <input
                        type="hidden"
                        name="ambiente"
                        value={ambienteMetaAtual}
                      />
                      <button
                        type="submit"
                        disabled={testando || !canalAtual.salvoNoBanco}
                        className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#0f294a] px-4 text-xs font-extrabold text-white transition hover:bg-[#173b69] disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
                      >
                        <RefreshCw
                          className={`h-4 w-4 ${testando ? "animate-spin" : ""}`}
                        />
                        {testando
                          ? "Consultando graph.facebook.com..."
                          : "Testar Conexão na Meta"}
                      </button>
                    </form>

                    {canalAtual.salvoNoBanco && !canalAtual.ativo && (
                      <form action={ativarCanalWhatsappMetaAdmin}>
                        <input
                          type="hidden"
                          name="ambiente"
                          value={ambienteMetaAtual}
                        />
                        <button
                          type="submit"
                          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-green-300 bg-green-50 px-4 text-xs font-extrabold text-green-900 transition hover:bg-green-100 dark:border-green-500/40 dark:bg-green-500/15 dark:text-green-200"
                        >
                          <Radio className="h-4 w-4" />
                          Tornar este Canal o Ativo na Central
                        </button>
                      </form>
                    )}
                  </div>

                  {/* Direita: Disparar Mensagem Real */}
                  <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-[#243955] dark:bg-[#0b1626] lg:col-span-7">
                    <div className="flex items-center gap-2">
                      <Send className="h-4 w-4 text-green-700 dark:text-green-400" />
                      <h3 className="text-sm font-extrabold text-[#0f294a] dark:text-white">
                        Enviar Mensagem Real pelo WhatsApp
                      </h3>
                    </div>

                    {canalAtual.telefonesTeste.length > 0 && (
                      <div>
                        <p className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                          Preenchimento rápido (celulares liberados):
                        </p>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {canalAtual.telefonesTeste.map((tel) => (
                            <button
                              key={tel}
                              type="button"
                              onClick={() =>
                                setDisparoPorAmbiente((prev) => ({
                                  ...prev,
                                  [ambienteMetaAtual]: {
                                    ...prev[ambienteMetaAtual],
                                    telefoneDestino: tel,
                                  },
                                }))
                              }
                              className="min-h-[34px] rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-[11px] font-bold text-[#0f294a] hover:border-[#ea580c] dark:border-[#2a4365] dark:bg-[#122136] dark:text-slate-100"
                            >
                              +{tel}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <form
                      action={acaoDisparo}
                      onSubmit={() => setAmbienteUltimoDisparo(ambienteMetaAtual)}
                      className="space-y-3"
                    >
                      <input
                        type="hidden"
                        name="ambiente"
                        value={ambienteMetaAtual}
                      />

                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor="etapa4-telefoneDestino"
                            className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
                          >
                            WhatsApp de destino (com DDD) *
                          </label>
                          <input
                            id="etapa4-telefoneDestino"
                            name="telefoneDestino"
                            type="tel"
                            required
                            value={disparoAtual.telefoneDestino}
                            onChange={(e) =>
                              setDisparoPorAmbiente((prev) => ({
                                ...prev,
                                [ambienteMetaAtual]: {
                                  ...prev[ambienteMetaAtual],
                                  telefoneDestino: e.target.value,
                                },
                              }))
                            }
                            placeholder="Ex.: 48999998888"
                            className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-base text-slate-900 focus:border-green-700 focus:outline-none dark:border-[#2a4365] dark:bg-[#122136] dark:text-white sm:text-sm"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor="etapa4-modoEnvio"
                            className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
                          >
                            Tipo de disparo oficial
                          </label>
                          <select
                            id="etapa4-modoEnvio"
                            name="modoEnvio"
                            value={disparoAtual.modoEnvio}
                            onChange={(e) =>
                              setDisparoPorAmbiente((prev) => ({
                                ...prev,
                                [ambienteMetaAtual]: {
                                  ...prev[ambienteMetaAtual],
                                  modoEnvio:
                                    e.target.value === "TEXTO_LIVRE"
                                      ? "TEXTO_LIVRE"
                                      : "TEMPLATE_HELLO_WORLD",
                                },
                              }))
                            }
                            className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 focus:border-green-700 focus:outline-none dark:border-[#2a4365] dark:bg-[#122136] dark:text-white sm:text-sm"
                          >
                            <option value="TEMPLATE_HELLO_WORLD">
                              Template hello_world (1º disparo / 24h)
                            </option>
                            <option value="TEXTO_LIVRE">
                              Texto livre (após responder no WhatsApp)
                            </option>
                          </select>
                        </div>
                      </div>

                      {disparoAtual.modoEnvio === "TEXTO_LIVRE" && (
                        <div>
                          <label
                            htmlFor="etapa4-textoLivre"
                            className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
                          >
                            Mensagem de texto
                          </label>
                          <textarea
                            id="etapa4-textoLivre"
                            name="textoLivre"
                            rows={3}
                            value={disparoAtual.textoLivre}
                            onChange={(e) =>
                              setDisparoPorAmbiente((prev) => ({
                                ...prev,
                                [ambienteMetaAtual]: {
                                  ...prev[ambienteMetaAtual],
                                  textoLivre: e.target.value,
                                },
                              }))
                            }
                            className="w-full rounded-xl border border-slate-300 bg-white p-3 text-base text-slate-900 focus:border-green-700 focus:outline-none dark:border-[#2a4365] dark:bg-[#122136] dark:text-white sm:text-sm"
                          />
                        </div>
                      )}

                      {retornoDisparoAtual && (
                        <div
                          role={retornoDisparoAtual.sucesso ? "status" : "alert"}
                          className={`flex items-start gap-2 rounded-xl border p-3 text-xs font-semibold ${
                            retornoDisparoAtual.sucesso
                              ? "border-green-200 bg-green-50 text-green-900 dark:border-green-500/35 dark:bg-green-500/15 dark:text-green-200"
                              : "border-red-200 bg-red-50 text-red-900 dark:border-red-500/35 dark:bg-red-500/15 dark:text-red-200"
                          }`}
                        >
                          {retornoDisparoAtual.sucesso ? (
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                          ) : (
                            <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
                          )}
                          <span>{retornoDisparoAtual.mensagem}</span>
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={disparando || !canalAtual.salvoNoBanco}
                        className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-green-700 px-4 text-sm font-extrabold text-white shadow-sm transition hover:bg-green-800 disabled:opacity-50"
                      >
                        <Send className="h-4 w-4" />
                        {disparando
                          ? "Enviando pela API Oficial..."
                          : "Enviar Mensagem Real Agora"}
                      </button>
                    </form>
                  </div>
                </div>
              </div>
            )}

            <RodapeEtapasCanal
              etapaAtual={etapaAtualMeta}
              rotuloProximo={
                etapaAtualMeta < 4
                  ? rotulosProximoMeta[etapaAtualMeta as 1 | 2 | 3]
                  : undefined
              }
              aoVoltar={() =>
                irParaEtapaMeta(
                  Math.max(1, etapaAtualMeta - 1) as NumeroEtapaCanal
                )
              }
              aoAvancar={() =>
                irParaEtapaMeta(
                  Math.min(4, etapaAtualMeta + 1) as NumeroEtapaCanal
                )
              }
              temAlteracoesNaoSalvas={temAlteracoesNaoSalvas}
            />
          </section>
        </div>
      )}
    </div>
  );
}
