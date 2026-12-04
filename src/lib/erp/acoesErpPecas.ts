"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { criarClienteSupabaseServidor } from "@/lib/supabase/clienteServidor";
import { verificarPermissaoAdminServidor } from "@/lib/autenticacao/verificarAdministrador";
import { extrairPrecoCentavosDeTexto } from "@/lib/utilitarios/moeda";
import { enviarArquivoParaStorageAdmin } from "@/lib/storage/uploadMidia";
import {
  aplicarMovimentacaoSaldo,
  calcularSaldoDisponivelPeca,
  esquemaRegistrarMovimentacaoEstoque,
  esquemaSalvarPecaErp,
} from "@/lib/erp/regrasErpPecas";

export interface ResultadoAcaoErp {
  sucesso: boolean;
  mensagem: string;
}

export async function salvarPecaErpAdmin(
  _estadoAnterior: ResultadoAcaoErp | null,
  dadosFormulario: FormData
): Promise<ResultadoAcaoErp> {
  const permissao = await verificarPermissaoAdminServidor(
    "gerenciar_lojas_estoque"
  );
  if (!permissao.permitido) {
    return { sucesso: false, mensagem: permissao.mensagem };
  }

  const idBruto = String(dadosFormulario.get("id") ?? "").trim();
  const validacao = esquemaSalvarPecaErp.safeParse({
    id: idBruto || undefined,
    afiliadoId: String(dadosFormulario.get("afiliadoId") ?? ""),
    skuExterno: String(dadosFormulario.get("skuExterno") ?? ""),
    nome: String(dadosFormulario.get("nome") ?? ""),
    codigoOem: String(dadosFormulario.get("codigoOem") ?? ""),
    codigoEan: String(dadosFormulario.get("codigoEan") ?? ""),
    codigoNcm: String(dadosFormulario.get("codigoNcm") ?? ""),
    categoria: String(dadosFormulario.get("categoria") ?? "GERAL"),
    marcaCarro: String(dadosFormulario.get("marcaCarro") ?? ""),
    modeloVeiculo: String(dadosFormulario.get("modeloVeiculo") ?? ""),
    anoInicio: String(dadosFormulario.get("anoInicio") ?? "").trim(),
    anoFim: String(dadosFormulario.get("anoFim") ?? "").trim(),
    localizacaoPrateleira: String(
      dadosFormulario.get("localizacaoPrateleira") ?? ""
    ),
    condicao: String(dadosFormulario.get("condicao") ?? "PARALELA"),
    custoTexto: String(dadosFormulario.get("custoTexto") ?? "0"),
    precoVendaTexto: String(dadosFormulario.get("precoVendaTexto") ?? ""),
    saldoFisico: dadosFormulario.get("saldoFisico") ?? 1,
    estoqueMinimo: dadosFormulario.get("estoqueMinimo") ?? 2,
    unidade: String(dadosFormulario.get("unidade") ?? "UN"),
    prazoEntregaMinutos: dadosFormulario.get("prazoEntregaMinutos") ?? 60,
    fotoUrl: String(dadosFormulario.get("fotoUrl") ?? ""),
    observacoes: String(dadosFormulario.get("observacoes") ?? ""),
  });

  if (!validacao.success) {
    return {
      sucesso: false,
      mensagem:
        validacao.error.issues[0]?.message ?? "Dados da peça ERP inválidos.",
    };
  }

  const dados = validacao.data;
  const precoVendaCentavos = extrairPrecoCentavosDeTexto(dados.precoVendaTexto);
  if (!precoVendaCentavos || precoVendaCentavos > 100_000_000) {
    return {
      sucesso: false,
      mensagem: "Preço de venda inválido. Use o formato ex.: 320,00.",
    };
  }

  const custoBruto = dados.custoTexto.replace(/\s+/g, "");
  const custoCentavos =
    custoBruto === "" || custoBruto === "0" || custoBruto === "0,00"
      ? 0
      : (extrairPrecoCentavosDeTexto(custoBruto) ?? 0);

  const supabase = await criarClienteSupabaseServidor();

  // Compliance CDV (Lei 12.977/2014)
  if (dados.condicao === "USADA_CDV") {
    const { data: loja } = await supabase
      .from("suppliers")
      .select("cdv_code")
      .eq("id", dados.afiliadoId)
      .maybeSingle();

    if (!loja?.cdv_code) {
      return {
        sucesso: false,
        mensagem:
          "Peças USADA_CDV exigem Código CDV (Detran) cadastrado na loja selecionada.",
      };
    }
  }

  let urlFotoFinal: string | null = dados.fotoUrl || null;
  const arquivoFoto = dadosFormulario.get("fotoArquivo");
  if (arquivoFoto instanceof File && arquivoFoto.size > 0) {
    const upload = await enviarArquivoParaStorageAdmin(
      arquivoFoto,
      "fotos-pecas",
      dados.afiliadoId,
      "IMAGEM"
    );
    if (!upload.sucesso || !upload.urlPublica) {
      return {
        sucesso: false,
        mensagem: upload.erro ?? "Falha ao enviar foto da peça ao Storage.",
      };
    }
    urlFotoFinal = upload.urlPublica;
  }

  const payloadBanco = {
    supplier_id: dados.afiliadoId,
    external_sku: dados.skuExterno || null,
    name: dados.nome,
    oem_code: dados.codigoOem || null,
    barcode_ean: dados.codigoEan || null,
    ncm_code: dados.codigoNcm || null,
    category: dados.categoria,
    car_brand: dados.marcaCarro || null,
    vehicle_model: dados.modeloVeiculo || null,
    vehicle_year_from: dados.anoInicio,
    vehicle_year_to: dados.anoFim,
    location_bin: dados.localizacaoPrateleira || null,
    condition: dados.condicao,
    cost_cents: custoCentavos,
    price_cents: precoVendaCentavos,
    stock_quantity: dados.saldoFisico,
    min_stock_quantity: dados.estoqueMinimo,
    unit: dados.unidade,
    delivery_minutes: dados.prazoEntregaMinutos,
    in_stock: dados.saldoFisico > 0,
    notes: dados.observacoes || null,
    ...(urlFotoFinal ? { image_url: urlFotoFinal } : {}),
  };

  if (dados.id) {
    const { data: atual } = await supabase
      .from("parts_catalog")
      .select("stock_quantity, reserved_quantity")
      .eq("id", dados.id)
      .maybeSingle();

    const reservadoAtual = Number(atual?.reserved_quantity ?? 0);
    const saldoAnterior = Number(atual?.stock_quantity ?? 0);

    const { error } = await supabase
      .from("parts_catalog")
      .update({
        ...payloadBanco,
        in_stock:
          calcularSaldoDisponivelPeca(dados.saldoFisico, reservadoAtual) > 0,
      })
      .eq("id", dados.id);

    if (error) {
      return {
        sucesso: false,
        mensagem:
          error.code === "23505"
            ? "Já existe outra peça desta loja com o mesmo SKU externo."
            : "Erro ao atualizar peça. Confirme se a migração 0010_erp_pecas_estoque_movimentacoes.sql foi rodada no Supabase.",
      };
    }

    if (saldoAnterior !== dados.saldoFisico) {
      const diferenca = Math.abs(dados.saldoFisico - saldoAnterior);
      await supabase.from("stock_movements").insert({
        part_id: dados.id,
        supplier_id: dados.afiliadoId,
        movement_type:
          dados.saldoFisico > saldoAnterior
            ? "AJUSTE_POSITIVO"
            : "AJUSTE_NEGATIVO",
        quantity: diferenca,
        previous_quantity: saldoAnterior,
        new_quantity: dados.saldoFisico,
        unit_cost_cents: custoCentavos,
        unit_price_cents: precoVendaCentavos,
        reason: "Ajuste direto na ficha técnica do ERP",
        created_by_email: permissao.email,
      });
    }

    revalidatePath("/admin/erp-pecas");
    revalidatePath("/admin/estoque");
    revalidatePath("/admin");

    return {
      sucesso: true,
      mensagem: `Peça "${dados.nome}" atualizada no ERP com sucesso!`,
    };
  }

  const { data: inserida, error } = await supabase
    .from("parts_catalog")
    .insert(payloadBanco)
    .select("id")
    .single();

  if (error || !inserida) {
    return {
      sucesso: false,
      mensagem:
        error?.code === "23505"
          ? "Já existe uma peça desta loja com esse SKU externo."
          : "Não foi possível salvar no ERP. Confirme se a migração 0010_erp_pecas_estoque_movimentacoes.sql foi aplicada no Supabase.",
    };
  }

  if (dados.saldoFisico > 0) {
    await supabase.from("stock_movements").insert({
      part_id: inserida.id,
      supplier_id: dados.afiliadoId,
      movement_type: "ENTRADA_COMPRA",
      quantity: dados.saldoFisico,
      previous_quantity: 0,
      new_quantity: dados.saldoFisico,
      unit_cost_cents: custoCentavos,
      unit_price_cents: precoVendaCentavos,
      reason: "Saldo inicial cadastrado no ERP de Peças",
      created_by_email: permissao.email,
    });
  }

  revalidatePath("/admin/erp-pecas");
  revalidatePath("/admin/estoque");
  revalidatePath("/admin");

  return {
    sucesso: true,
    mensagem: `Peça "${dados.nome}" cadastrada no ERP com ${dados.saldoFisico} ${dados.unidade}!`,
  };
}

export async function registrarMovimentacaoEstoqueAdmin(
  _estadoAnterior: ResultadoAcaoErp | null,
  dadosFormulario: FormData
): Promise<ResultadoAcaoErp> {
  const permissao = await verificarPermissaoAdminServidor(
    "gerenciar_lojas_estoque"
  );
  if (!permissao.permitido) {
    return { sucesso: false, mensagem: permissao.mensagem };
  }

  const validacao = esquemaRegistrarMovimentacaoEstoque.safeParse({
    pecaId: String(dadosFormulario.get("pecaId") ?? ""),
    tipo: String(dadosFormulario.get("tipo") ?? "ENTRADA_COMPRA"),
    quantidade: dadosFormulario.get("quantidade") ?? 1,
    codigoReferencia: String(dadosFormulario.get("codigoReferencia") ?? ""),
    motivo: String(dadosFormulario.get("motivo") ?? ""),
  });

  if (!validacao.success) {
    return {
      sucesso: false,
      mensagem:
        validacao.error.issues[0]?.message ?? "Dados da movimentação inválidos.",
    };
  }

  const dados = validacao.data;
  const supabase = await criarClienteSupabaseServidor();

  const { data: peca, error: erroBusca } = await supabase
    .from("parts_catalog")
    .select(
      "id, supplier_id, name, cost_cents, price_cents, stock_quantity, reserved_quantity"
    )
    .eq("id", dados.pecaId)
    .maybeSingle();

  if (erroBusca || !peca) {
    return {
      sucesso: false,
      mensagem:
        "Peça não encontrada ou colunas da migração 0010 ainda não aplicadas.",
    };
  }

  const saldoAtual = Number(peca.stock_quantity ?? 0);
  const reservadoAtual = Number(peca.reserved_quantity ?? 0);

  const calculo = aplicarMovimentacaoSaldo({
    saldoAtual,
    reservadoAtual,
    tipo: dados.tipo,
    quantidade: dados.quantidade,
  });

  if (!calculo.valido) {
    return {
      sucesso: false,
      mensagem: calculo.erro ?? "Movimentação não permitida para o saldo atual.",
    };
  }

  const { error: erroUpdate } = await supabase
    .from("parts_catalog")
    .update({
      stock_quantity: calculo.novoSaldo,
      reserved_quantity: calculo.novoReservado,
      in_stock: calculo.emEstoque,
    })
    .eq("id", peca.id);

  if (erroUpdate) {
    return {
      sucesso: false,
      mensagem: "Erro ao atualizar saldo da peça no banco.",
    };
  }

  const { error: erroMov } = await supabase.from("stock_movements").insert({
    part_id: peca.id,
    supplier_id: peca.supplier_id,
    movement_type: dados.tipo,
    quantity: dados.quantidade,
    previous_quantity: saldoAtual,
    new_quantity: calculo.novoSaldo,
    unit_cost_cents: Number(peca.cost_cents ?? 0),
    unit_price_cents: Number(peca.price_cents ?? 0),
    reference_code: dados.codigoReferencia || null,
    reason: dados.motivo,
    created_by_email: permissao.email,
  });

  if (erroMov) {
    return {
      sucesso: false,
      mensagem:
        "Saldo atualizado, mas a tabela stock_movements não foi encontrada (rode a migração 0010).",
    };
  }

  revalidatePath("/admin/erp-pecas");
  revalidatePath("/admin/estoque");
  revalidatePath("/admin");

  return {
    sucesso: true,
    mensagem: `Movimentação registrada em "${peca.name}": saldo físico ${calculo.novoSaldo} (reservado: ${calculo.novoReservado}).`,
  };
}

export async function excluirPecaErpAdmin(
  dadosFormulario: FormData
): Promise<void> {
  const permissao = await verificarPermissaoAdminServidor(
    "gerenciar_lojas_estoque"
  );
  if (!permissao.permitido) return;

  const pecaId = String(dadosFormulario.get("pecaId") ?? "").trim();
  if (!z.string().uuid().safeParse(pecaId).success) return;

  const supabase = await criarClienteSupabaseServidor();
  await supabase.from("parts_catalog").delete().eq("id", pecaId);

  revalidatePath("/admin/erp-pecas");
  revalidatePath("/admin/estoque");
  revalidatePath("/admin");
}
