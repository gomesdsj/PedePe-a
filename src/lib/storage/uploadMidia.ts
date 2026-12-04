import crypto from "node:crypto";
import { criarClienteSupabaseServidor } from "@/lib/supabase/clienteServidor";

export const TIPOS_IMAGEM_PERMITIDOS = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export const TIPOS_AUDIO_PERMITIDOS = new Set([
  "audio/webm",
  "audio/ogg",
  "audio/mpeg",
  "audio/mp4",
  "audio/wav",
  "audio/x-m4a",
]);

export const LIMITE_IMAGEM_BYTES = 5 * 1024 * 1024; // 5 MB
export const LIMITE_AUDIO_BYTES = 10 * 1024 * 1024; // 10 MB

export function validarArquivoMidia(
  arquivo: File,
  categoria: "IMAGEM" | "AUDIO"
): { valido: boolean; extensao?: string; mimeNormalizado?: string; erro?: string } {
  const mimeBase = (arquivo.type || "").split(";")[0].trim().toLowerCase();

  if (categoria === "IMAGEM") {
    if (!TIPOS_IMAGEM_PERMITIDOS.has(mimeBase)) {
      return {
        valido: false,
        erro: "Formato de imagem não suportado. Use JPG, PNG ou WEBP.",
      };
    }
    if (arquivo.size <= 0 || arquivo.size > LIMITE_IMAGEM_BYTES) {
      return {
        valido: false,
        erro: "A imagem deve ter no máximo 5 MB.",
      };
    }
    const extensao =
      mimeBase === "image/png"
        ? "png"
        : mimeBase === "image/webp"
          ? "webp"
          : "jpg";
    return { valido: true, extensao, mimeNormalizado: mimeBase };
  }

  if (!TIPOS_AUDIO_PERMITIDOS.has(mimeBase)) {
    return {
      valido: false,
      erro: "Formato de áudio não suportado. Use OGG, WEBM, MP3, M4A ou WAV.",
    };
  }
  if (arquivo.size <= 0 || arquivo.size > LIMITE_AUDIO_BYTES) {
    return {
      valido: false,
      erro: "O áudio deve ter no máximo 10 MB.",
    };
  }

  const mapaExtAudio: Record<string, string> = {
    "audio/webm": "webm",
    "audio/ogg": "ogg",
    "audio/mpeg": "mp3",
    "audio/mp4": "m4a",
    "audio/x-m4a": "m4a",
    "audio/wav": "wav",
  };

  return {
    valido: true,
    extensao: mapaExtAudio[mimeBase] ?? "webm",
    mimeNormalizado: mimeBase === "audio/x-m4a" ? "audio/mp4" : mimeBase,
  };
}

/**
 * Faz upload seguro de imagem ou áudio no Supabase Storage usando nome UUID
 * (previne path traversal e sobrescrita acidental).
 */
export async function enviarArquivoParaStorageAdmin(
  arquivo: File,
  bucket: "fotos-pecas" | "midias-whatsapp",
  pasta: string,
  categoria: "IMAGEM" | "AUDIO"
): Promise<{
  sucesso: boolean;
  urlPublica?: string;
  mimeType?: string;
  erro?: string;
}> {
  const checagem = validarArquivoMidia(arquivo, categoria);
  if (!checagem.valido || !checagem.extensao || !checagem.mimeNormalizado) {
    return { sucesso: false, erro: checagem.erro ?? "Arquivo inválido." };
  }

  const pastaSegura = pasta.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64) || "geral";
  const caminhoArquivo = `${pastaSegura}/${crypto.randomUUID()}.${checagem.extensao}`;

  const buffer = Buffer.from(await arquivo.arrayBuffer());
  const clienteSupabase = await criarClienteSupabaseServidor();

  const { error } = await clienteSupabase.storage
    .from(bucket)
    .upload(caminhoArquivo, buffer, {
      contentType: checagem.mimeNormalizado,
      upsert: false,
    });

  if (error) {
    return {
      sucesso: false,
      erro: `Erro ao enviar mídia para o Storage (${bucket}). Confirme se a migração 0006_midia_chat_e_foto_estoque.sql já foi rodada no Supabase.`,
    };
  }

  const { data: urlData } = clienteSupabase.storage
    .from(bucket)
    .getPublicUrl(caminhoArquivo);

  return {
    sucesso: true,
    urlPublica: urlData.publicUrl,
    mimeType: checagem.mimeNormalizado,
  };
}
