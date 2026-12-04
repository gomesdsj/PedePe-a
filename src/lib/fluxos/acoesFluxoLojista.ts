"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { criarClienteSupabaseServidor } from "@/lib/supabase/clienteServidor";
import { verificarPermissaoAdminServidor } from "@/lib/autenticacao/verificarAdministrador";
import {
  esquemaDefinicaoFluxoBot,
  type DefinicaoFluxoBot,
} from "@/lib/fluxos/motorFluxoBot";
import {
  rotuloPadraoLinhaWhatsapp,
  type ChaveLinhaWhatsapp,
  type ModoIaFluxo,
} from "@/lib/fluxos/tiposVinculoFluxo";
import {
  simularRespostaFluxoComIa,
  type ResultadoSimulacaoFluxoComIa,
} from "@/lib/whatsapp/orquestradorRespostaAutomatica";

export interface ResultadoSalvarFluxo {
  sucesso: boolean;
  mensagem: string;
  fluxoSalvoId?: string;
}

const esquemaSalvarFluxoBot = z.object({
  fluxoId: z.string().uuid().optional(),
  afiliadoId: z.string().uuid().nullable().optional(),
  nomeFluxo: z
    .string()
    .trim()
    .min(2, "Informe um nome para o fluxo do bot.")
    .max(80, "Nome do fluxo muito longo."),
  chaveLinhaWhatsapp: z
    .enum(["TODAS", "BAILEYS_LOCAL", "META:TESTE_META", "META:PRODUCAO"])
    .default("TODAS"),
  rotuloLinhaWhatsapp: z.string().trim().max(100).optional().default(""),
  modoIa: z
    .enum(["FLUXO_VISUAL", "FLUXO_COM_IA", "IA_COMPLETA"])
    .default("FLUXO_COM_IA"),
  instrucoesIa: z.string().trim().max(2000).optional().default(""),
  usarTesteIaIntegrado: z.boolean().default(true),
  consultarCatalogoAutomatico: z.boolean().default(true),
  ativo: z.boolean().default(true),
  definicaoFluxo: esquemaDefinicaoFluxoBot,
});

function extrairResumoCompatibilidade(definicao: DefinicaoFluxoBot) {
  const etapaVerif =
    definicao.etapas.find((e) => e.tipo === "SAUDACAO_PECA") ??
    definicao.etapas[0];
  const etapaConf =
    definicao.etapas.find((e) => e.tipo === "CONFIRMACAO_OFERTA") ?? etapaVerif;
  const etapaPag =
    definicao.etapas.find((e) => e.tipo === "ESCOLHA_PAGAMENTO") ?? etapaConf;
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
  const permissao = await verificarPermissaoAdminServidor("editar_fluxo_bot");
  if (!permissao.permitido) {
    return { sucesso: false, mensagem: permissao.mensagem };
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

  const fluxoIdBruto = String(dadosFormulario.get("fluxoId") ?? "").trim();
  const afiliadoBruto = String(dadosFormulario.get("afiliadoId") ?? "").trim();

  const validacao = esquemaSalvarFluxoBot.safeParse({
    fluxoId: fluxoIdBruto || undefined,
    afiliadoId: afiliadoBruto || null,
    nomeFluxo: String(dadosFormulario.get("nomeFluxo") ?? ""),
    chaveLinhaWhatsapp: String(
      dadosFormulario.get("chaveLinhaWhatsapp") ?? "TODAS"
    ),
    rotuloLinhaWhatsapp: String(
      dadosFormulario.get("rotuloLinhaWhatsapp") ?? ""
    ),
    modoIa: String(dadosFormulario.get("modoIa") ?? "FLUXO_COM_IA"),
    instrucoesIa: String(dadosFormulario.get("instrucoesIa") ?? ""),
    usarTesteIaIntegrado:
      dadosFormulario.get("usarTesteIaIntegrado") === "on",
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
        "Verifique o nome, a linha vinculada e as etapas do fluxo.",
    };
  }

  const dados = validacao.data;
  const resumo = extrairResumoCompatibilidade(dados.definicaoFluxo);
  const clienteSupabase = await criarClienteSupabaseServidor();

  const payload = {
    supplier_id: dados.afiliadoId ?? null,
    flow_name: dados.nomeFluxo,
    whatsapp_line_key: dados.chaveLinhaWhatsapp,
    whatsapp_line_label:
      dados.rotuloLinhaWhatsapp ||
      rotuloPadraoLinhaWhatsapp(dados.chaveLinhaWhatsapp),
    ai_mode: dados.modoIa,
    ai_instructions: dados.instrucoesIa || null,
    use_built_in_ai_test: dados.usarTesteIaIntegrado,
    auto_check_catalog: dados.consultarCatalogoAutomatico,
    is_active: dados.ativo,
    flow_steps: dados.definicaoFluxo,
    ...resumo,
  };

  let fluxoSalvoId = dados.fluxoId;

  if (dados.fluxoId) {
    const { error } = await clienteSupabase
      .from("supplier_message_flows")
      .update(payload)
      .eq("id", dados.fluxoId);

    if (error) {
      return {
        sucesso: false,
        mensagem:
          error.message?.includes("whatsapp_line_key") ||
          error.message?.includes("ai_mode") ||
          error.code === "23502" ||
          error.code === "23505"
            ? "Rode a migração 0011_fluxos_multiplos_vinculo_linha_e_ia.sql no SQL Editor do Supabase para salvar múltiplos fluxos e vínculo de linha/IA."
            : "Não foi possível atualizar o fluxo no banco.",
      };
    }
  } else {
    const { data: inserido, error } = await clienteSupabase
      .from("supplier_message_flows")
      .insert(payload)
      .select("id")
      .single();

    if (error || !inserido) {
      return {
        sucesso: false,
        mensagem:
          error?.message?.includes("whatsapp_line_key") ||
          error?.message?.includes("ai_mode") ||
          error?.code === "23502" ||
          error?.code === "23505"
            ? "Rode a migração 0011_fluxos_multiplos_vinculo_linha_e_ia.sql no SQL Editor do Supabase para criar múltiplos fluxos e vincular linhas sem exigir loja."
            : "Não foi possível criar o fluxo. Confirme se as migrações 0003, 0004 e 0011 foram rodadas no Supabase.",
      };
    }
    fluxoSalvoId = inserido.id;
  }

  revalidatePath("/admin/fluxos");
  revalidatePath("/admin/chatbot-ia");
  revalidatePath("/admin");

  return {
    sucesso: true,
    fluxoSalvoId,
    mensagem: `Fluxo "${dados.nomeFluxo}" salvo e minimizado nos seus cards! Pronto na linha: ${payload.whatsapp_line_label}.`,
  };
}

export async function alternarStatusFluxoAdmin(
  dadosFormulario: FormData
): Promise<void> {
  const permissao = await verificarPermissaoAdminServidor("editar_fluxo_bot");
  if (!permissao.permitido) return;

  const fluxoId = String(dadosFormulario.get("fluxoId") ?? "").trim();
  const proximoAtivo =
    String(dadosFormulario.get("proximoAtivo") ?? "") === "true";

  if (!z.string().uuid().safeParse(fluxoId).success) return;

  const supabase = await criarClienteSupabaseServidor();
  await supabase
    .from("supplier_message_flows")
    .update({ is_active: proximoAtivo })
    .eq("id", fluxoId);

  revalidatePath("/admin/fluxos");
  revalidatePath("/admin/chatbot-ia");
  revalidatePath("/admin");
}

export async function vincularLinhaFluxoRapidoAdmin(
  dadosFormulario: FormData
): Promise<void> {
  const permissao = await verificarPermissaoAdminServidor("editar_fluxo_bot");
  if (!permissao.permitido) return;

  const fluxoId = String(dadosFormulario.get("fluxoId") ?? "").trim();
  const chaveBruta = String(
    dadosFormulario.get("chaveLinhaWhatsapp") ?? "TODAS"
  ).trim();
  const rotuloCustom = String(
    dadosFormulario.get("rotuloLinhaWhatsapp") ?? ""
  ).trim();

  const validaId = z.string().uuid().safeParse(fluxoId);
  const validaChave = z
    .enum(["TODAS", "BAILEYS_LOCAL", "META:TESTE_META", "META:PRODUCAO"])
    .safeParse(chaveBruta);

  if (!validaId.success || !validaChave.success) return;

  const supabase = await criarClienteSupabaseServidor();
  await supabase
    .from("supplier_message_flows")
    .update({
      whatsapp_line_key: validaChave.data,
      whatsapp_line_label:
        rotuloCustom || rotuloPadraoLinhaWhatsapp(validaChave.data),
    })
    .eq("id", validaId.data);

  revalidatePath("/admin/fluxos");
  revalidatePath("/admin/chatbot-ia");
  revalidatePath("/admin");
}

export async function excluirFluxoBotAdmin(
  dadosFormulario: FormData
): Promise<void> {
  const permissao = await verificarPermissaoAdminServidor("editar_fluxo_bot");
  if (!permissao.permitido) return;

  const fluxoId = String(dadosFormulario.get("fluxoId") ?? "").trim();
  if (!z.string().uuid().safeParse(fluxoId).success) return;

  const supabase = await criarClienteSupabaseServidor();
  await supabase.from("supplier_message_flows").delete().eq("id", fluxoId);

  revalidatePath("/admin/fluxos");
  revalidatePath("/admin/chatbot-ia");
  revalidatePath("/admin");
}

const esquemaSimulacaoIa = z.object({
  mensagemUsuario: z.string().trim().min(1).max(1000),
  definicaoFluxo: esquemaDefinicaoFluxoBot,
  etapaAtualId: z.string().nullable(),
  modoIa: z.enum(["FLUXO_VISUAL", "FLUXO_COM_IA", "IA_COMPLETA"]),
  instrucoesIa: z.string().max(2000).optional().default(""),
  usarTesteIaIntegrado: z.boolean().default(true),
  consultarCatalogo: z.boolean().default(true),
  nomeLoja: z.string().max(100).optional().default("PedePeça Central"),
  chavePixLoja: z.string().max(120).optional().default("Consulte no balcão"),
});

export async function simularMensagemFluxoComIaAdmin(entrada: {
  mensagemUsuario: string;
  definicaoFluxo: DefinicaoFluxoBot;
  etapaAtualId: string | null;
  modoIa: ModoIaFluxo;
  instrucoesIa?: string;
  usarTesteIaIntegrado: boolean;
  consultarCatalogo: boolean;
  nomeLoja?: string;
  chavePixLoja?: string;
}): Promise<
  | { sucesso: true; resultado: ResultadoSimulacaoFluxoComIa }
  | { sucesso: false; erro: string }
> {
  const permissao = await verificarPermissaoAdminServidor("editar_fluxo_bot");
  if (!permissao.permitido) {
    return { sucesso: false, erro: permissao.mensagem };
  }

  const validacao = esquemaSimulacaoIa.safeParse(entrada);
  if (!validacao.success) {
    return {
      sucesso: false,
      erro:
        validacao.error.issues[0]?.message ??
        "Mensagem ou estrutura de fluxo inválida para teste.",
    };
  }

  const dados = validacao.data;
  const resultado = await simularRespostaFluxoComIa({
    mensagemUsuario: dados.mensagemUsuario,
    definicaoFluxo: dados.definicaoFluxo,
    etapaAtualId: dados.etapaAtualId,
    modoIa: dados.modoIa,
    instrucoesIa: dados.instrucoesIa,
    usarTesteIaIntegrado: dados.usarTesteIaIntegrado,
    consultarCatalogo: dados.consultarCatalogo,
    nomeLoja: dados.nomeLoja,
    chavePixLoja: dados.chavePixLoja,
  });

  return { sucesso: true, resultado };
}
