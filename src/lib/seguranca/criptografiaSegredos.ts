import crypto from "node:crypto";

const ALGORITMO_AES = "aes-256-gcm";
const TAMANHO_IV_BYTES = 12;

function derivarChaveMestra32Bytes(segredoBruto?: string): Buffer {
  const segredo =
    segredoBruto ?? process.env.SEGURANCA_CHAVE_CRIPTOGRAFIA_APIS ?? "";

  if (segredo.trim().length < 16) {
    throw new Error(
      "SEGURANCA_CHAVE_CRIPTOGRAFIA_APIS ausente ou curta demais (mínimo 16 caracteres) no .env.local."
    );
  }

  return crypto.createHash("sha256").update(segredo.trim(), "utf8").digest();
}

/**
 * Criptografa uma credencial de API externa com AES-256-GCM antes de salvar no banco.
 * Formato retornado: `v1:<iv_base64>:<tag_base64>:<cifra_base64>`.
 */
export function criptografarSegredoApi(
  textoPlano: string,
  chaveCustomizada?: string
): string {
  const chave = derivarChaveMestra32Bytes(chaveCustomizada);
  const iv = crypto.randomBytes(TAMANHO_IV_BYTES);
  const cifrador = crypto.createCipheriv(ALGORITMO_AES, chave, iv);

  const cifrado = Buffer.concat([
    cifrador.update(textoPlano, "utf8"),
    cifrador.final(),
  ]);
  const tagAutenticacao = cifrador.getAuthTag();

  return [
    "v1",
    iv.toString("base64"),
    tagAutenticacao.toString("base64"),
    cifrado.toString("base64"),
  ].join(":");
}

/**
 * Descriptografa um segredo salvo no banco exclusivamente no servidor.
 */
export function descriptografarSegredoApi(
  valorCifrado: string,
  chaveCustomizada?: string
): string {
  const partes = valorCifrado.split(":");
  if (partes.length !== 4 || partes[0] !== "v1") {
    throw new Error("Formato de segredo criptografado inválido.");
  }

  const chave = derivarChaveMestra32Bytes(chaveCustomizada);
  const iv = Buffer.from(partes[1], "base64");
  const tagAutenticacao = Buffer.from(partes[2], "base64");
  const cifrado = Buffer.from(partes[3], "base64");

  const decifrador = crypto.createDecipheriv(ALGORITMO_AES, chave, iv);
  decifrador.setAuthTag(tagAutenticacao);

  const decifrado = Buffer.concat([
    decifrador.update(cifrado),
    decifrador.final(),
  ]);

  return decifrado.toString("utf8");
}

/**
 * Gera uma chave de API exclusiva para o ERP do comerciante empurrar estoque
 * para o PedePeça. Apenas o hash SHA-256 e o prefixo são armazenados no banco.
 */
export function gerarChaveEntradaEstoque(): {
  chaveCompletaExibirUmaVez: string;
  hashSha256: string;
  prefixoExibicao: string;
} {
  const aleatorioHex = crypto.randomBytes(24).toString("hex");
  const chaveCompletaExibirUmaVez = `pp_live_${aleatorioHex}`;
  const hashSha256 = gerarHashChaveApi(chaveCompletaExibirUmaVez);
  const prefixoExibicao = `${chaveCompletaExibirUmaVez.slice(0, 14)}...`;

  return {
    chaveCompletaExibirUmaVez,
    hashSha256,
    prefixoExibicao,
  };
}

export function gerarHashChaveApi(chaveBruta: string): string {
  return crypto.createHash("sha256").update(chaveBruta.trim(), "utf8").digest("hex");
}
