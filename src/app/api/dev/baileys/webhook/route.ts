import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import {
  baileysTesteLocalPermitido,
  processarMensagemRecebidaBaileysLocal,
  validarSegredoBaileysLocal,
} from "@/lib/whatsapp/baileysTesteLocal";

/**
 * POST /api/dev/baileys/webhook
 * Recebe mensagens da ponte local do Baileys (somente 127.0.0.1 + segredo local)
 * e grava na Central WhatsApp (/admin) para os testes do desenvolvedor.
 */
export async function POST(requisicao: Request) {
  if (!baileysTesteLocalPermitido()) {
    return NextResponse.json(
      { erro: "Laboratório local desabilitado neste ambiente." },
      { status: 404 }
    );
  }

  const segredoHeader = requisicao.headers.get("x-baileys-teste-segredo");
  if (!validarSegredoBaileysLocal(segredoHeader)) {
    return NextResponse.json(
      { erro: "Segredo local inválido." },
      { status: 401 }
    );
  }

  let corpo: unknown;
  try {
    corpo = await requisicao.json();
  } catch {
    return NextResponse.json({ erro: "JSON inválido." }, { status: 400 });
  }

  const resultado = await processarMensagemRecebidaBaileysLocal(corpo);
  if (resultado.processada) {
    revalidatePath("/admin");
  }
  return NextResponse.json(resultado, { status: resultado.statusHttp });
}
