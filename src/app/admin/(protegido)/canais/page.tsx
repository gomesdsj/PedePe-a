import crypto from "node:crypto";
import { criarClienteSupabaseServidor } from "@/lib/supabase/clienteServidor";
import { verificarAdministradorServidor } from "@/lib/autenticacao/verificarAdministrador";
import { AcessoRestritoAdmin } from "@/app/admin/(protegido)/AcessoRestritoAdmin";
import { obterConfiguracaoWhatsappServidor } from "@/lib/configuracao/ambiente";
import {
  baileysTesteLocalPermitido,
  consultarStatusBaileysLocal,
} from "@/lib/whatsapp/baileysTesteLocal";
import {
  PainelCanaisWhatsapp,
  type DadosCanalWhatsappView,
} from "@/app/admin/(protegido)/canais/PainelCanaisWhatsapp";
import type { AmbienteCanalWhatsapp } from "@/lib/whatsapp/metaCloudApi";

export const metadata = {
  title: "Conectar WhatsApp (Meta Oficial) — PedePeça Admin",
};

interface LinhaCanalBanco {
  id: string;
  environment: AmbienteCanalWhatsapp;
  display_name: string;
  phone_display: string | null;
  phone_number_id: string;
  waba_id: string | null;
  graph_api_version: string;
  encrypted_access_token: string | null;
  encrypted_app_secret: string | null;
  webhook_verify_token: string;
  test_recipient_phones: string[] | null;
  is_active: boolean;
  last_check_at: string | null;
  last_check_status: string | null;
  last_check_message: string | null;
}

function mapearCanalParaView(
  linha: LinhaCanalBanco | undefined,
  ambiente: AmbienteCanalWhatsapp,
  tokenSugerido: string
): DadosCanalWhatsappView {
  if (!linha) {
    return {
      salvoNoBanco: false,
      ambiente,
      nomeExibicao:
        ambiente === "TESTE_META"
          ? "Número de Teste Gratuito (Meta)"
          : "WhatsApp Oficial PedePeça (Produção)",
      numeroExibicao: "",
      idNumeroTelefone: "",
      idContaComercial: "",
      versaoGraphApi: "v22.0",
      possuiTokenSalvo: false,
      possuiSegredoAppSalvo: false,
      tokenVerificacaoWebhook: tokenSugerido,
      telefonesTeste: [],
      ativo: false,
      ultimaVerificacaoEm: null,
      ultimoStatusVerificacao: "NAO_TESTADO",
      ultimaMensagemVerificacao: null,
    };
  }

  return {
    salvoNoBanco: true,
    ambiente: linha.environment,
    nomeExibicao: linha.display_name,
    numeroExibicao: linha.phone_display ?? "",
    idNumeroTelefone: linha.phone_number_id,
    idContaComercial: linha.waba_id ?? "",
    versaoGraphApi: linha.graph_api_version || "v22.0",
    possuiTokenSalvo: Boolean(linha.encrypted_access_token),
    possuiSegredoAppSalvo: Boolean(linha.encrypted_app_secret),
    tokenVerificacaoWebhook: linha.webhook_verify_token || tokenSugerido,
    telefonesTeste: linha.test_recipient_phones ?? [],
    ativo: Boolean(linha.is_active),
    ultimaVerificacaoEm: linha.last_check_at,
    ultimoStatusVerificacao: linha.last_check_status ?? "NAO_TESTADO",
    ultimaMensagemVerificacao: linha.last_check_message,
  };
}

export default async function PaginaCanaisWhatsappAdmin() {
  const verificacao = await verificarAdministradorServidor();
  if (
    !verificacao.autorizado ||
    !verificacao.permissoes.configurar_api_whatsapp
  ) {
    return (
      <AcessoRestritoAdmin
        titulo="Configurações de API WhatsApp restritas pelo perfil"
        descricao="Seu perfil não tem permissão para acessar credenciais da Meta Cloud API, Webhook ou QR Code de teste."
      />
    );
  }

  const clienteSupabase = await criarClienteSupabaseServidor();

  const { data: canaisBanco, error: erroCanais } = await clienteSupabase
    .from("whatsapp_channels")
    .select(
      "id, environment, display_name, phone_display, phone_number_id, waba_id, graph_api_version, encrypted_access_token, encrypted_app_secret, webhook_verify_token, test_recipient_phones, is_active, last_check_at, last_check_status, last_check_message"
    );

  const lista = (canaisBanco ?? []) as LinhaCanalBanco[];
  const linhaTeste = lista.find((c) => c.environment === "TESTE_META");
  const linhaProducao = lista.find((c) => c.environment === "PRODUCAO");

  const envConfig = obterConfiguracaoWhatsappServidor();
  const tokenSugerido =
    envConfig.tokenVerificacaoWebhook ||
    `pedepeca_wh_${crypto.randomBytes(6).toString("hex")}`;

  const canalTeste = mapearCanalParaView(
    linhaTeste,
    "TESTE_META",
    tokenSugerido
  );
  const canalProducao = mapearCanalParaView(
    linhaProducao,
    "PRODUCAO",
    tokenSugerido
  );

  const fallbackEnvConfigurado = Boolean(
    envConfig.idNumeroTelefone && envConfig.tokenAcesso
  );

  const baileysLocalHabilitado = baileysTesteLocalPermitido();
  const statusBaileysInicial = baileysLocalHabilitado
    ? await consultarStatusBaileysLocal()
    : null;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {erroCanais && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-900 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-200">
          <strong>Atenção:</strong> A tabela <code>whatsapp_channels</code> ainda
          não foi criada no seu Supabase. Rode o arquivo{" "}
          <code>supabase/migrations/0007_canais_whatsapp_meta.sql</code> no{" "}
          <strong>SQL Editor</strong> do Supabase e recarregue esta página.
        </div>
      )}

      <PainelCanaisWhatsapp
        canalTeste={canalTeste}
        canalProducao={canalProducao}
        fallbackEnvConfigurado={fallbackEnvConfigurado}
        idNumeroFallbackEnv={envConfig.idNumeroTelefone || null}
        baileysLocalHabilitado={baileysLocalHabilitado}
        statusBaileysInicial={statusBaileysInicial}
      />
    </div>
  );
}
