import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import {
  processarPayloadWebhookMeta,
  verificarDesafioWebhookMeta,
} from "@/lib/whatsapp/processadorWebhookMeta";

/**
 * GET /api/webhook/whatsapp
 * Verificação oficial do Callback URL no painel Meta for Developers.
 */
export async function GET(requisicao: Request) {
  const { searchParams } = new URL(requisicao.url);
  const modo = searchParams.get("hub.mode");
  const tokenRecebido = searchParams.get("hub.verify_token");
  const desafio = searchParams.get("hub.challenge");

  const resultado = await verificarDesafioWebhookMeta({
    modo,
    tokenRecebido,
    desafio,
  });

  if (!resultado.autorizado) {
    return NextResponse.json(
      { erro: "Token de verificação do webhook inválido." },
      { status: 403 }
    );
  }

  return new NextResponse(resultado.desafio, {
    status: 200,
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}

/**
 * POST /api/webhook/whatsapp
 * Recebimento oficial de mensagens (texto, botões interativos, fotos e áudios)
 * com validação HMAC-SHA256 (`X-Hub-Signature-256`), idempotência por `wamid`
 * e disparo de resposta automática (Fluxo Visual ou Chatbot com IA).
 */
export async function POST(requisicao: Request) {
  const corpoBruto = await requisicao.text();
  if (Buffer.byteLength(corpoBruto, "utf8") > 1024 * 1024) {
    return NextResponse.json(
      { erro: "Payload do webhook excede o limite de 1 MB." },
      { status: 413 }
    );
  }
  const cabecalhoAssinatura = requisicao.headers.get("x-hub-signature-256");

  const resultado = await processarPayloadWebhookMeta({
    corpoBruto,
    cabecalhoAssinatura,
  });

  if (resultado.statusHttp !== 200) {
    return NextResponse.json(
      { erro: resultado.erro ?? "Requisição rejeitada." },
      { status: resultado.statusHttp }
    );
  }

  if (resultado.mensagensProcessadas > 0) {
    revalidatePath("/admin");
  }

  return NextResponse.json(
    {
      recebido: true,
      mensagensProcessadas: resultado.mensagensProcessadas,
      mensagensDuplicadas: resultado.mensagensDuplicadas,
    },
    { status: 200 }
  );
}
