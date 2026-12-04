/**
 * Leitura centralizada das variáveis de ambiente em português.
 * Separa estritamente o que pode ir para o navegador (NEXT_PUBLIC_*)
 * do que só pode rodar no servidor (chaves secretas).
 */

export interface ConfiguracaoPublicaSupabase {
  urlBanco: string;
  chavePublica: string;
}

export interface ConfiguracaoSecretaSupabase {
  urlBanco: string;
  chaveSecreta: string;
}

export interface ConfiguracaoWhatsappServidor {
  idNumeroTelefone: string;
  tokenAcesso: string;
  segredoAplicativo: string;
  tokenVerificacaoWebhook: string;
}

export function obterConfiguracaoPublicaSupabase(): ConfiguracaoPublicaSupabase {
  const urlBanco = process.env.NEXT_PUBLIC_BANCO_SUPABASE_URL;
  const chavePublica = process.env.NEXT_PUBLIC_BANCO_SUPABASE_CHAVE_PUBLICA;

  if (!urlBanco || !chavePublica) {
    throw new Error(
      "Configuração pública do Supabase ausente. Verifique NEXT_PUBLIC_BANCO_SUPABASE_URL e NEXT_PUBLIC_BANCO_SUPABASE_CHAVE_PUBLICA no .env.local."
    );
  }

  return { urlBanco, chavePublica };
}

export function obterConfiguracaoSecretaSupabase(): ConfiguracaoSecretaSupabase {
  if (typeof window !== "undefined") {
    throw new Error(
      "Bloqueio de segurança: BANCO_SUPABASE_CHAVE_SECRETA nunca pode ser acessada no navegador."
    );
  }

  const urlBanco = process.env.NEXT_PUBLIC_BANCO_SUPABASE_URL;
  const chaveSecreta = process.env.BANCO_SUPABASE_CHAVE_SECRETA;

  if (!urlBanco || !chaveSecreta) {
    throw new Error(
      "Configuração secreta do Supabase ausente. Verifique NEXT_PUBLIC_BANCO_SUPABASE_URL e BANCO_SUPABASE_CHAVE_SECRETA no .env.local."
    );
  }

  return { urlBanco, chaveSecreta };
}

export function obterNumeroWhatsappCentral(): string {
  const numeroBruto = process.env.NEXT_PUBLIC_WHATSAPP_CENTRAL_NUMERO ?? "";
  return numeroBruto.replace(/\D/g, "");
}

export function obterConfiguracaoWhatsappServidor(): ConfiguracaoWhatsappServidor {
  if (typeof window !== "undefined") {
    throw new Error(
      "Bloqueio de segurança: credenciais da Meta Cloud API só podem rodar no servidor."
    );
  }

  const idNumeroTelefone = process.env.WHATSAPP_ID_NUMERO_TELEFONE ?? "";
  const tokenAcesso = process.env.WHATSAPP_TOKEN_ACESSO ?? "";
  const segredoAplicativo = process.env.WHATSAPP_SEGREDO_APLICATIVO ?? "";
  const tokenVerificacaoWebhook =
    process.env.WHATSAPP_TOKEN_VERIFICACAO_WEBHOOK ?? "";

  return {
    idNumeroTelefone,
    tokenAcesso,
    segredoAplicativo,
    tokenVerificacaoWebhook,
  };
}
