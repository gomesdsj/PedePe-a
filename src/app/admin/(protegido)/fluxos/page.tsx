import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { criarClienteSupabaseServidor } from "@/lib/supabase/clienteServidor";
import { verificarAdministradorServidor } from "@/lib/autenticacao/verificarAdministrador";
import { AcessoRestritoAdmin } from "@/app/admin/(protegido)/AcessoRestritoAdmin";
import { mascararChavePix } from "@/lib/admin/validacoesAdmin";
import {
  DEFINICAO_FLUXO_BOT_PADRAO,
  esquemaDefinicaoFluxoBot,
} from "@/lib/fluxos/motorFluxoBot";
import {
  rotuloPadraoLinhaWhatsapp,
  type ChaveLinhaWhatsapp,
  type FluxoCardItem,
  type ModoIaFluxo,
  type OpcaoLinhaWhatsapp,
} from "@/lib/fluxos/tiposVinculoFluxo";
import {
  baileysTesteLocalPermitido,
  consultarStatusBaileysLocal,
} from "@/lib/whatsapp/baileysTesteLocal";
import { GerenciadorFluxosCards } from "@/app/admin/(protegido)/fluxos/GerenciadorFluxosCards";
import type { LojaOpcaoFluxo } from "@/app/admin/(protegido)/fluxos/ConstrutorFluxoLojista";
import type { StatusIaGlobalResumo } from "@/app/admin/(protegido)/fluxos/SimuladorValidacaoIaDrawer";

export const metadata = {
  title: "Fluxos do Chatbot e Linhas — PedePeça Admin",
};

interface RelacaoLoja {
  name?: string | null;
  city?: string | null;
  pix_key?: string | null;
}

function extrairLoja(
  valor: RelacaoLoja | RelacaoLoja[] | null | undefined
): RelacaoLoja | null {
  if (!valor) return null;
  return Array.isArray(valor) ? (valor[0] ?? null) : valor;
}

export default async function PaginaFluxosLojistaAdmin() {
  const verificacao = await verificarAdministradorServidor();
  if (!verificacao.autorizado || !verificacao.permissoes.editar_fluxo_bot) {
    return (
      <AcessoRestritoAdmin
        titulo="Fluxo do Chatbot restrito pelo perfil"
        descricao="Seu perfil não tem permissão para editar o Fluxo do Chatbot. Solicite liberação em Usuários e Permissões → Perfis e Permissões."
      />
    );
  }

  const supabase = await criarClienteSupabaseServidor();
  const baileysHabilitado = baileysTesteLocalPermitido();

  const [
    { data: lojasBanco },
    { data: fluxosNovos, error: erro0011 },
    { data: canaisMeta },
    { data: configIa },
    statusBaileys,
  ] = await Promise.all([
    supabase
      .from("suppliers")
      .select("id, name, city, pix_key")
      .order("name", { ascending: true }),
    supabase
      .from("supplier_message_flows")
      .select(
        "id, supplier_id, flow_name, whatsapp_line_key, whatsapp_line_label, ai_mode, ai_instructions, use_built_in_ai_test, auto_check_catalog, is_active, flow_steps, updated_at, suppliers ( name, city, pix_key )"
      )
      .order("updated_at", { ascending: false })
      .limit(50),
    supabase
      .from("whatsapp_channels")
      .select(
        "environment, display_name, phone_display, is_active, last_check_status"
      ),
    supabase
      .from("ai_chatbot_settings")
      .select("is_enabled, provider, model_name, encrypted_api_key")
      .eq("scope", "GLOBAL")
      .maybeSingle(),
    baileysHabilitado ? consultarStatusBaileysLocal() : Promise.resolve(null),
  ]);

  const migracao0011Pendente = Boolean(erro0011);

  const lojas: LojaOpcaoFluxo[] = (lojasBanco ?? []).map((a) => ({
    id: a.id,
    nome: a.name,
    cidade: a.city,
    chavePix: a.pix_key ? mascararChavePix(a.pix_key) : null,
  }));

  // Monta opções reais de linhas WhatsApp disponíveis para vincular nos cards
  const opcoesLinhas: OpcaoLinhaWhatsapp[] = [];

  if (baileysHabilitado) {
    const conectado = statusBaileys?.status === "CONECTADO";
    const num = statusBaileys?.numeroConectado;
    opcoesLinhas.push({
      chave: "BAILEYS_LOCAL",
      rotulo: num
        ? `Baileys Teste Local (+${num})`
        : "Baileys Teste Local (QR Code)",
      detalhe: conectado
        ? "Conectada para testes locais"
        : "Escaneie o QR em API WhatsApp e Canais",
      conectada: conectado,
      tipo: "BAILEYS",
    });
  }

  const canalTesteMeta = (canaisMeta ?? []).find(
    (c) => c.environment === "TESTE_META"
  );
  opcoesLinhas.push({
    chave: "META:TESTE_META",
    rotulo: canalTesteMeta
      ? `${canalTesteMeta.display_name}${canalTesteMeta.phone_display ? ` (${canalTesteMeta.phone_display})` : ""}`
      : "Meta Oficial — Número de Teste",
    detalhe: canalTesteMeta?.is_active
      ? "Canal Meta Sandbox ativo"
      : "Configure em API WhatsApp e Canais",
    conectada: Boolean(
      canalTesteMeta?.is_active &&
        canalTesteMeta.last_check_status === "CONECTADO"
    ),
    tipo: "META",
  });

  const canalProducaoMeta = (canaisMeta ?? []).find(
    (c) => c.environment === "PRODUCAO"
  );
  opcoesLinhas.push({
    chave: "META:PRODUCAO",
    rotulo: canalProducaoMeta
      ? `${canalProducaoMeta.display_name}${canalProducaoMeta.phone_display ? ` (${canalProducaoMeta.phone_display})` : ""}`
      : "Meta Oficial — Produção",
    detalhe: canalProducaoMeta?.is_active
      ? "Canal Meta Produção ativo"
      : "Configure em API WhatsApp e Canais",
    conectada: Boolean(
      canalProducaoMeta?.is_active &&
        canalProducaoMeta.last_check_status === "CONECTADO"
    ),
    tipo: "META",
  });

  opcoesLinhas.push({
    chave: "TODAS",
    rotulo: "Todas as linhas conectadas (Padrão)",
    detalhe: "Fallback para qualquer linha sem fluxo exclusivo",
    conectada: opcoesLinhas.some((l) => l.conectada),
    tipo: "TODAS",
  });

  // Carrega fluxos (com fallback seguro se migração 0011 ainda não foi executada)
  let fluxosSalvos: FluxoCardItem[] = [];

  if (!erro0011 && fluxosNovos) {
    fluxosSalvos = fluxosNovos.map((reg) => {
      const parse = esquemaDefinicaoFluxoBot.safeParse(reg.flow_steps);
      const loja = extrairLoja(
        reg.suppliers as RelacaoLoja | RelacaoLoja[] | null
      );
      const chaveLinha =
        (reg.whatsapp_line_key as ChaveLinhaWhatsapp) ?? "TODAS";
      const opcaoAtual = opcoesLinhas.find((o) => o.chave === chaveLinha);
      return {
        id: reg.id,
        nomeFluxo: reg.flow_name,
        afiliadoId: reg.supplier_id ?? null,
        nomeLoja: loja?.name ?? null,
        cidadeLoja: loja?.city ?? null,
        chavePixLoja: loja?.pix_key ? mascararChavePix(loja.pix_key) : null,
        chaveLinhaWhatsapp: chaveLinha,
        rotuloLinhaWhatsapp:
          opcaoAtual?.rotulo ??
          reg.whatsapp_line_label ??
          rotuloPadraoLinhaWhatsapp(chaveLinha),
        modoIa: (reg.ai_mode as ModoIaFluxo) ?? "FLUXO_COM_IA",
        instrucoesIa: reg.ai_instructions ?? "",
        usarTesteIaIntegrado: reg.use_built_in_ai_test !== false,
        consultarCatalogoAutomatico: reg.auto_check_catalog !== false,
        ativo: Boolean(reg.is_active),
        definicaoFluxo: parse.success ? parse.data : DEFINICAO_FLUXO_BOT_PADRAO,
        atualizadoEm: reg.updated_at ?? new Date().toISOString(),
      };
    });
  } else {
    const { data: legado } = await supabase
      .from("supplier_message_flows")
      .select(
        "id, supplier_id, flow_name, auto_check_catalog, is_active, flow_steps, updated_at, suppliers ( name, city, pix_key )"
      )
      .order("updated_at", { ascending: false })
      .limit(30);

    fluxosSalvos = (legado ?? []).map((reg) => {
      const parse = esquemaDefinicaoFluxoBot.safeParse(reg.flow_steps);
      const loja = extrairLoja(
        reg.suppliers as RelacaoLoja | RelacaoLoja[] | null
      );
      return {
        id: reg.id,
        nomeFluxo: reg.flow_name,
        afiliadoId: reg.supplier_id ?? null,
        nomeLoja: loja?.name ?? null,
        cidadeLoja: loja?.city ?? null,
        chavePixLoja: loja?.pix_key ? mascararChavePix(loja.pix_key) : null,
        chaveLinhaWhatsapp: "TODAS",
        rotuloLinhaWhatsapp: "Todas as linhas conectadas (Padrão)",
        modoIa: "FLUXO_COM_IA",
        instrucoesIa: "",
        usarTesteIaIntegrado: true,
        consultarCatalogoAutomatico: reg.auto_check_catalog !== false,
        ativo: Boolean(reg.is_active),
        definicaoFluxo: parse.success ? parse.data : DEFINICAO_FLUXO_BOT_PADRAO,
        atualizadoEm: reg.updated_at ?? new Date().toISOString(),
      };
    });
  }

  const statusIaGlobal: StatusIaGlobalResumo = {
    possuiChaveReal: Boolean(configIa?.encrypted_api_key),
    provedor: configIa?.provider ?? "GEMINI",
    modelo: configIa?.model_name ?? "gemini-2.5-flash",
    habilitado: Boolean(configIa?.is_enabled),
  };

  return (
    <div className="mx-auto max-w-[1440px] space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-[#0f294a] dark:text-white sm:text-2xl">
            Fluxos do Chatbot, Linhas WhatsApp e Teste com IA
          </h1>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 sm:text-sm">
            Crie quantos fluxos precisar,{" "}
            <strong className="text-[#0f294a] dark:text-white">
              vincule cada card à sua linha WhatsApp
            </strong>{" "}
            (Baileys Teste ou Meta Oficial) e valide as respostas com{" "}
            <strong className="text-[#0f294a] dark:text-white">
              IA + estoque ERP
            </strong>
            .
          </p>
        </div>

        <Link
          href="/admin"
          className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-2 rounded-xl border border-green-200 bg-green-50 px-4 text-xs font-bold text-green-800 transition hover:bg-green-100 dark:border-green-500/30 dark:bg-green-500/15 dark:text-green-200 dark:hover:bg-green-500/25"
        >
          <MessageCircle className="h-4 w-4 text-[#16a34a] dark:text-green-400" />
          Abrir Central WhatsApp
        </Link>
      </div>

      <GerenciadorFluxosCards
        fluxosSalvos={fluxosSalvos}
        lojas={lojas}
        opcoesLinhas={opcoesLinhas}
        statusIaGlobal={statusIaGlobal}
        migracao0011Pendente={migracao0011Pendente}
      />
    </div>
  );
}
