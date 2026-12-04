"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { criarClienteSupabaseServidor } from "@/lib/supabase/clienteServidor";
import { verificarAdministradorServidor } from "@/lib/autenticacao/verificarAdministrador";
import {
  esquemaDefinicaoFluxoBot,
  type DefinicaoFluxoBot,
} from "@/lib/fluxos/motorFluxoBot";

export interface ResultadoSalvarFluxo {
  sucesso: boolean;
  mensagem: string;
}

const esquemaSalvarFluxoBot = z.object({
  afiliadoId: z.string().uuid("Selecione uma loja ou CDV."),
  nomeFluxo: z
    .string()
    .trim()
    .min(2, "Informe um nome para o fluxo do bot.")
    .max(80, "Nome do fluxo muito longo."),
  consultarCatalogoAutomatico: z.boolean(),
  ativo: z.boolean(),
  definicaoFluxo: esquemaDefinicaoFluxoBot,
});

function extrairResumoCompatibilidade(definicao: DefinicaoFluxoBot) {
  const etapaVerif =
    definicao.etapas.find((e) => e.tipo === "SAUDACAO_PECA") ??
    definicao.etapas[0];
  const etapaConf =
    definicao.etapas.find((e) => e.tipo === "CONFIRMACAO_OFERTA") ??
    etapaVerif;
  const etapaPag =
    definicao.etapas.find((e) => e.tipo === "ESCOLHA_PAGAMENTO") ??
    etapaConf;
  const etapaPix =
    definicao.etapas.find((e) => e.tipo === "INSTRUCAO_PIX") ?? etapaPag;
  const etapaDesp =
    definicao.etapas.find((e) => e.tipo === "LIBERACAO_DESPACHO") ??
    definicao.etapas[definicao.etapas.length - 1];

  const exigirFoto = definicao.etapas.some(
    (e) => e.tipo === "CONFERENCIA_FOTO"
  );
  const temPix = definicao.etapas.some((e) => e.tipo === "INSTRUCAO_PIX");
  const botoesIniciais =
    etapaConf?.botoes.map((b) => b.rotulo).slice(0, 3) ?? ["Confirmar peça"];

  return {
    require_photo_or_chassis: exigirFoto,
    msg_part_verification: etapaVerif?.mensagem ?? "Verificando peça...",
    msg_part_confirmed: etapaConf?.mensagem ?? "Peça confirmada!",
    allow_pix: temPix,
    allow_on_delivery: true,
    allow_invoiced: false,
    require_pix_receipt: Boolean(etapaPix?.aguardarEntradaLivre),
    msg_payment_request: etapaPag?.mensagem ?? "Escolha a forma de pagamento:",
    msg_pix_instructions: etapaPix?.mensagem ?? "Envie o comprovante Pix.",
    msg_dispatch_confirmed: etapaDesp?.mensagem ?? "Pedido liberado!",
    quick_buttons:
      botoesIniciais.length > 0 ? botoesIniciais : ["Confirmar peça"],
  };
}

export async function salvarFluxoInternoLojistaAdmin(
  _estadoAnterior: ResultadoSalvarFluxo | null,
  dadosFormulario: FormData
): Promise<ResultadoSalvarFluxo> {
  const verificacao = await verificarAdministradorServidor();
  if (!verificacao.autorizado) {
    return { sucesso: false, mensagem: "Acesso negado." };
  }

  let definicaoBruta: unknown;
  try {
    definicaoBruta = JSON.parse(
      String(dadosFormulario.get("definicaoFluxoJson") ?? "")
    );
  } catch {
    return {
      sucesso: false,
      mensagem: "Estrutura do fluxo inválida. Tente novamente.",
    };
  }

  const validacao = esquemaSalvarFluxoBot.safeParse({
    afiliadoId: String(dadosFormulario.get("afiliadoId") ?? ""),
    nomeFluxo: String(dadosFormulario.get("nomeFluxo") ?? ""),
    consultarCatalogoAutomatico:
      dadosFormulario.get("consultarCatalogoAutomatico") === "on",
    ativo: dadosFormulario.get("ativo") === "on",
    definicaoFluxo: definicaoBruta,
  });

  if (!validacao.success) {
    return {
      sucesso: false,
      mensagem:
        validacao.error.issues[0]?.message ??
        "Verifique as etapas e botões do fluxo do bot.",
    };
  }

  const dados = validacao.data;
  const resumo = extrairResumoCompatibilidade(dados.definicaoFluxo);
  const clienteSupabase = await criarClienteSupabaseServidor();

  const { error } = await clienteSupabase
    .from("supplier_message_flows")
    .upsert(
      {
        supplier_id: dados.afiliadoId,
        flow_name: dados.nomeFluxo,
        auto_check_catalog: dados.consultarCatalogoAutomatico,
        is_active: dados.ativo,
        flow_steps: dados.definicaoFluxo,
        ...resumo,
      },
      { onConflict: "supplier_id" }
    );

  if (error) {
    if (error.message?.includes("flow_steps")) {
      return {
        sucesso: false,
        mensagem:
          "Rode a migração 0004_etapas_fluxo_bot.sql no SQL Editor do Supabase para salvar as etapas visuais do bot.",
      };
    }
    return {
      sucesso: false,
      mensagem:
        "Não foi possível salvar. Confirme se as migrações 0003 e 0004 foram rodadas no Supabase.",
    };
  }

  revalidatePath("/admin/fluxos");
  revalidatePath("/admin");

  return {
    sucesso: true,
    mensagem: `Fluxo "${dados.nomeFluxo}" (${dados.definicaoFluxo.etapas.length} etapas) salvo e pronto no WhatsApp!`,
  };
}
