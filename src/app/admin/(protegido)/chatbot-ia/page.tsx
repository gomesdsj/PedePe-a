import Link from "next/link";
import { GitBranch, ShieldAlert } from "lucide-react";
import { criarClienteSupabaseServidor } from "@/lib/supabase/clienteServidor";
import { verificarAdministradorServidor } from "@/lib/autenticacao/verificarAdministrador";
import {
  PROMPT_SISTEMA_IA_PADRAO,
  type ConfiguracaoChatbotIaView,
  type ModoOperacaoIa,
  type ProvedorIaChatbot,
} from "@/lib/ia/tiposChatbotIa";
import { PainelChatbotIa } from "@/app/admin/(protegido)/chatbot-ia/PainelChatbotIa";

export const metadata = {
  title: "Chatbot com IA — PedePeça Admin",
};

export default async function PaginaChatbotIaAdmin() {
  const verificacao = await verificarAdministradorServidor();
  if (
    !verificacao.autorizado ||
    !verificacao.permissoes.configurar_chatbot_ia
  ) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-200">
        <div className="flex items-center gap-2 font-extrabold">
          <ShieldAlert className="h-5 w-5" />
          Acesso restrito pelo perfil de permissão
        </div>
        <p className="mt-2 text-xs">
          Seu perfil atual não tem permissão para configurar o Chatbot com IA.
          Solicite liberação em{" "}
          <strong>Usuários e Permissões → Perfis e Permissões</strong>.
        </p>
      </div>
    );
  }

  const supabase = await criarClienteSupabaseServidor();
  const { data: linha, error } = await supabase
    .from("ai_chatbot_settings")
    .select(
      "is_enabled, operation_mode, provider, model_name, base_url, encrypted_api_key, system_prompt, temperature, max_tokens, handoff_keywords, fallback_message, business_hours_only, business_hours_start, business_hours_end, use_catalog_context, last_test_at, last_test_status, last_test_message"
    )
    .eq("scope", "GLOBAL")
    .maybeSingle();

  const migracaoPendente = Boolean(error);

  const configuracao: ConfiguracaoChatbotIaView = linha
    ? {
        salvoNoBanco: true,
        habilitado: Boolean(linha.is_enabled),
        modoOperacao: (linha.operation_mode as ModoOperacaoIa) ?? "APENAS_SUGESTAO",
        provedor: (linha.provider as ProvedorIaChatbot) ?? "GEMINI",
        modelo: linha.model_name ?? "gemini-2.5-flash",
        urlBase: linha.base_url ?? "",
        possuiChaveSalva: Boolean(linha.encrypted_api_key),
        promptSistema: linha.system_prompt ?? PROMPT_SISTEMA_IA_PADRAO,
        temperatura: Number(linha.temperature ?? 0.3),
        maxTokens: Number(linha.max_tokens ?? 320),
        palavrasTransferencia: Array.isArray(linha.handoff_keywords)
          ? (linha.handoff_keywords as string[])
          : ["atendente", "humano", "falar com pessoa", "reclamacao", "cancelar"],
        mensagemFallback:
          linha.fallback_message ??
          "Recebi sua mensagem! Um atendente da equipe PedePeça vai continuar seu atendimento agora mesmo.",
        somenteHorarioComercial: Boolean(linha.business_hours_only),
        horarioInicio: linha.business_hours_start ?? "08:00",
        horarioFim: linha.business_hours_end ?? "18:00",
        usarContextoCatalogo: Boolean(linha.use_catalog_context),
        ultimoTesteEm: linha.last_test_at ?? null,
        ultimoTesteStatus:
          (linha.last_test_status as "NAO_TESTADO" | "OK" | "ERRO") ??
          "NAO_TESTADO",
        ultimoTesteMensagem: linha.last_test_message ?? null,
      }
    : {
        salvoNoBanco: false,
        habilitado: false,
        modoOperacao: "APENAS_SUGESTAO",
        provedor: "GEMINI",
        modelo: "gemini-2.5-flash",
        urlBase: "",
        possuiChaveSalva: false,
        promptSistema: PROMPT_SISTEMA_IA_PADRAO,
        temperatura: 0.3,
        maxTokens: 320,
        palavrasTransferencia: [
          "atendente",
          "humano",
          "falar com pessoa",
          "reclamacao",
          "cancelar",
        ],
        mensagemFallback:
          "Recebi sua mensagem! Um atendente da equipe PedePeça vai continuar seu atendimento agora mesmo.",
        somenteHorarioComercial: false,
        horarioInicio: "08:00",
        horarioFim: "18:00",
        usarContextoCatalogo: true,
        ultimoTesteEm: null,
        ultimoTesteStatus: "NAO_TESTADO",
        ultimoTesteMensagem: null,
      };

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      {migracaoPendente && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-900 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-200">
          <strong>Atenção:</strong> A tabela <code>ai_chatbot_settings</code>{" "}
          ainda não foi criada no Supabase. Rode o arquivo{" "}
          <code>
            supabase/migrations/0008_usuarios_permissoes_mensagens_rapidas_ia.sql
          </code>{" "}
          no <strong>SQL Editor</strong> e recarregue esta página.
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-orange-200 bg-orange-50 px-4 py-3 text-xs text-orange-950 dark:border-orange-500/35 dark:bg-orange-500/15 dark:text-orange-100">
        <div>
          <p className="font-extrabold">
            Validação com IA já integrada aos seus Cards de Fluxo e Linhas WhatsApp!
          </p>
          <p className="mt-0.5 text-[11px] opacity-90">
            Você pode testar a validação das mensagens agora mesmo sem chave paga usando o Validador IA Integrado ao Plano, ou cadastrar sua API Key (Gemini/OpenAI/Anthropic) abaixo para respostas generativas reais.
          </p>
        </div>
        <Link
          href="/admin/fluxos"
          className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl bg-[#c2410c] px-3.5 text-xs font-extrabold text-white hover:bg-[#9a3412] dark:bg-[#f97316] dark:text-[#0b1626]"
        >
          <GitBranch className="h-3.5 w-3.5" />
          Vincular em Fluxos / Linhas
        </Link>
      </div>

      <PainelChatbotIa
        configuracaoInicial={configuracao}
        migracaoPendente={migracaoPendente}
      />
    </div>
  );
}
