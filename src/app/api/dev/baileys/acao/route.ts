import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { verificarAdministradorServidor } from "@/lib/autenticacao/verificarAdministrador";
import { criarClienteSupabaseServidor } from "@/lib/supabase/clienteServidor";
import { normalizarTelefoneBrasil } from "@/lib/utilitarios/telefone";
import {
  baileysTesteLocalPermitido,
  desconectarBaileysLocal,
  enviarMensagemViaBaileysLocal,
  iniciarConexaoBaileysLocal,
} from "@/lib/whatsapp/baileysTesteLocal";

/**
 * POST /api/dev/baileys/acao
 * Ações administrativas do laboratório local Baileys: conectar (gerar QR),
 * desconectar (limpar sessão) ou disparar mensagem de teste real.
 * Exige permissão RBAC `configurar_api_whatsapp`.
 */
export async function POST(requisicao: Request) {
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
      { erro: "Seu perfil não tem permissão para operar canais WhatsApp." },
      { status: 403 }
    );
  }

  let corpo: {
    acao?: string;
    telefoneDestino?: string;
    texto?: string;
  };
  try {
    corpo = (await requisicao.json()) as typeof corpo;
  } catch {
    return NextResponse.json({ erro: "JSON inválido." }, { status: 400 });
  }

  if (corpo.acao === "conectar") {
    const resultado = await iniciarConexaoBaileysLocal();
    return NextResponse.json(resultado, {
      status: resultado.sucesso ? 200 : 503,
    });
  }

  if (corpo.acao === "desconectar") {
    const resultado = await desconectarBaileysLocal();
    revalidatePath("/admin");
    return NextResponse.json(resultado, {
      status: resultado.sucesso ? 200 : 503,
    });
  }

  if (corpo.acao === "enviar_teste") {
    const telefone = normalizarTelefoneBrasil(corpo.telefoneDestino ?? "");
    const texto = (corpo.texto ?? "").trim();

    if (!/^[0-9]{10,15}$/.test(telefone)) {
      return NextResponse.json(
        {
          sucesso: false,
          mensagem: "Informe um WhatsApp válido com DDD (ex.: 48999998888).",
        },
        { status: 400 }
      );
    }

    if (!texto || texto.length > 2000) {
      return NextResponse.json(
        {
          sucesso: false,
          mensagem: "Digite uma mensagem de teste entre 1 e 2000 caracteres.",
        },
        { status: 400 }
      );
    }

    const envio = await enviarMensagemViaBaileysLocal({
      telefone,
      tipo: "TEXTO",
      texto,
    });

    if (envio.sucesso) {
      try {
        const supabase = await criarClienteSupabaseServidor();
        const { data: sessaoAtual } = await supabase
          .from("whatsapp_sessions")
          .select("phone")
          .eq("phone", telefone)
          .maybeSingle();

        if (sessaoAtual) {
          await supabase
            .from("whatsapp_sessions")
            .update({
              bot_paused: true,
              assigned_admin_email: verificacao.email,
              last_message_preview: texto.slice(0, 120),
            })
            .eq("phone", telefone);
        } else {
          await supabase.from("whatsapp_sessions").insert({
            phone: telefone,
            role: "WORKSHOP",
            current_step: "TESTE_BAILEYS_LOCAL",
            bot_paused: true,
            assigned_admin_email: verificacao.email,
            last_message_preview: texto.slice(0, 120),
          });
        }

        await supabase.from("whatsapp_messages").insert({
          phone: telefone,
          sender_type: "ATENDENTE",
          sender_label: "Atendente (Baileys Teste Local)",
          body: texto,
          delivery_status: "ENTREGUE",
          wamid: envio.wamid ?? null,
        });
        revalidatePath("/admin");
      } catch {
        // não bloqueia o retorno caso migrações 0005/0009 ainda estejam pendentes
      }
    }

    return NextResponse.json(envio, { status: envio.sucesso ? 200 : 400 });
  }

  return NextResponse.json(
    { erro: "Ação inválida. Use conectar, desconectar ou enviar_teste." },
    { status: 400 }
  );
}
