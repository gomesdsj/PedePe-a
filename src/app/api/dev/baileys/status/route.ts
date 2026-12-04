import { NextResponse } from "next/server";
import { verificarAdministradorServidor } from "@/lib/autenticacao/verificarAdministrador";
import {
  baileysTesteLocalPermitido,
  consultarStatusBaileysLocal,
} from "@/lib/whatsapp/baileysTesteLocal";

/**
 * GET /api/dev/baileys/status
 * Consulta ao vivo o QR Code e status da ponte Baileys local (bloqueada em produção).
 * Exige permissão RBAC `configurar_api_whatsapp`.
 */
export async function GET() {
  if (!baileysTesteLocalPermitido()) {
    return NextResponse.json(
      { erro: "Laboratório local desabilitado neste ambiente." },
      { status: 404 }
    );
  }

  const verificacao = await verificarAdministradorServidor();
  if (!verificacao.autorizado) {
    return NextResponse.json({ erro: "Acesso negado." }, { status: 401 });
  }
  if (!verificacao.permissoes.configurar_api_whatsapp) {
    return NextResponse.json(
      { erro: "Seu perfil não tem permissão para configurar canais WhatsApp." },
      { status: 403 }
    );
  }

  const status = await consultarStatusBaileysLocal();
  return NextResponse.json(status, {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });
}
