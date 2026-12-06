"use server";

import { revalidatePath } from "next/cache";
import { criarClienteSupabaseServidor } from "@/lib/supabase/clienteServidor";
import {
  verificarAdministradorServidor,
  verificarPermissaoAdminServidor,
} from "@/lib/autenticacao/verificarAdministrador";
import { selecionarAfiliadosPorPontuacao } from "@/lib/roteamento/pontuacaoAfiliados";
import { ranquearTop3Ofertas } from "@/lib/ranking/ranquearTop3Ofertas";
import { extrairPrecoCentavosDeTexto } from "@/lib/utilitarios/moeda";
import { aplicarMovimentacaoSaldo } from "@/lib/erp/regrasErpPecas";
import { gerarNumeroProtocoloCompra } from "@/lib/whatsapp/protocoloEArquivo";
import { esquemaAtualizarStatusPedido } from "@/lib/admin/validacoesAdmin";
import {
  esquemaAtualizarStatusCotacao,
  esquemaCriarCotacaoAdmin,
  esquemaFecharPedidoDeOferta,
  esquemaRegistrarOfertaCotacao,
} from "@/lib/pedidos/regrasPedidosCotacoes";
import type {
  Afiliado,
  CondicaoDesejada,
  CondicaoPeca,
  FormaPagamento,
  OfertaCandidata,
  StatusCotacao,
  StatusPedido,
} from "@/types/dominio";

export interface ResultadoAcaoPedidos {
  sucesso: boolean;
  mensagem: string;
  idCriado?: string | number;
  protocoloGerado?: string | null;
}

function revalidarRotasPedidos() {
  revalidatePath("/admin");
  revalidatePath("/admin/pedidos");
  revalidatePath("/admin/oficinas");
  revalidatePath("/admin/financeiro");
  revalidatePath("/admin/visao-geral");
  revalidatePath("/admin/erp-pecas");
}

export async function criarCotacaoAdmin(dadosEntrada: {
  oficinaId: string;
  descricaoPeca: string;
  marcaVeiculo?: string;
  condicaoDesejada: CondicaoDesejada;
  prazoExpiracaoMinutos?: number;
}): Promise<ResultadoAcaoPedidos> {
  const permissao = await verificarPermissaoAdminServidor("visualizar_pedidos");
  if (!permissao.permitido) {
    return { sucesso: false, mensagem: permissao.mensagem };
  }

  const validacao = esquemaCriarCotacaoAdmin.safeParse(dadosEntrada);
  if (!validacao.success) {
    return {
      sucesso: false,
      mensagem:
        validacao.error.issues[0]?.message ?? "Dados inválidos para criar cotação.",
    };
  }

  const dados = validacao.data;
  const clienteSupabase = await criarClienteSupabaseServidor();

  const [{ data: oficina }, { data: afiliadosBanco }] = await Promise.all([
    clienteSupabase
      .from("workshops")
      .select("id, name, city, region")
      .eq("id", dados.oficinaId)
      .maybeSingle(),
    clienteSupabase
      .from("suppliers")
      .select(
        "id, name, phone, city, region, brands, part_types, specialties, cdv_code, pix_key, avg_response_minutes, rating, plan_status, is_active"
      )
      .eq("is_active", true),
  ]);

  if (!oficina) {
    return {
      sucesso: false,
      mensagem: "Oficina selecionada não encontrada.",
    };
  }

  const expiraEm = new Date(
    Date.now() + dados.prazoExpiracaoMinutos * 60_000
  ).toISOString();

  const { data: cotacaoCriada, error: erroCotacao } = await clienteSupabase
    .from("quote_requests")
    .insert({
      workshop_id: oficina.id,
      part_description: dados.descricaoPeca,
      car_brand: dados.marcaVeiculo.length > 0 ? dados.marcaVeiculo : null,
      desired_condition: dados.condicaoDesejada,
      status: "WAITING_OFFERS",
      expires_at: expiraEm,
    })
    .select("id")
    .single();

  if (erroCotacao || !cotacaoCriada) {
    return {
      sucesso: false,
      mensagem: "Não foi possível abrir a cotação no Supabase.",
    };
  }

  // Calcula roteamento inteligente (Top 5 lojas locais) e registra em quote_dispatches
  const afiliadosDominio: Afiliado[] = (afiliadosBanco ?? []).map((s) => ({
    id: s.id,
    nome: s.name,
    telefone: s.phone,
    cidade: s.city,
    regiao: s.region ?? null,
    marcasAtendidas: Array.isArray(s.brands) ? s.brands : ["TODAS"],
    tiposPeca: (Array.isArray(s.part_types)
      ? s.part_types
      : ["NOVA_ORIGINAL", "PARALELA"]) as CondicaoPeca[],
    especialidades: Array.isArray(s.specialties) ? s.specialties : ["GERAL"],
    codigoCdv: s.cdv_code ?? null,
    chavePix: s.pix_key ?? null,
    tempoMedioRespostaMinutos: Number(s.avg_response_minutes ?? 10),
    notaAvaliacao: Number(s.rating ?? 5),
    statusPlano: s.plan_status as Afiliado["statusPlano"],
    ativo: Boolean(s.is_active),
  }));

  const selecionados = selecionarAfiliadosPorPontuacao(
    {
      cidadeOficina: oficina.city,
      regiaoOficina: oficina.region,
      descricaoPeca: dados.descricaoPeca,
      marcaVeiculo: dados.marcaVeiculo || null,
      condicaoDesejada: dados.condicaoDesejada,
    },
    afiliadosDominio,
    5
  );

  if (selecionados.length > 0) {
    await clienteSupabase.from("quote_dispatches").insert(
      selecionados.map((item) => ({
        quote_request_id: cotacaoCriada.id,
        supplier_id: item.afiliado.id,
        match_score: item.pontuacaoAfinidade,
        status: "SENT",
      }))
    );
  }

  revalidarRotasPedidos();
  return {
    sucesso: true,
    idCriado: cotacaoCriada.id,
    mensagem:
      selecionados.length > 0
        ? `Cotação aberta! ${selecionados.length} loja(s) local(is) ranqueada(s) pelo algoritmo de afinidade.`
        : "Cotação aberta! Nenhuma loja local ativa na mesma cidade/região ainda — você pode registrar ofertas manualmente abaixo.",
  };
}

export async function registrarOfertaCotacaoAdmin(dadosEntrada: {
  cotacaoId: string;
  afiliadoId: string;
  condicao: CondicaoPeca;
  precoTexto: string;
  prazoEntregaMinutos: number;
  observacoes?: string;
}): Promise<ResultadoAcaoPedidos> {
  const permissao = await verificarPermissaoAdminServidor("visualizar_pedidos");
  if (!permissao.permitido) {
    return { sucesso: false, mensagem: permissao.mensagem };
  }

  const validacao = esquemaRegistrarOfertaCotacao.safeParse(dadosEntrada);
  if (!validacao.success) {
    return {
      sucesso: false,
      mensagem:
        validacao.error.issues[0]?.message ?? "Dados inválidos para registrar oferta.",
    };
  }

  const dados = validacao.data;
  const precoCentavos = extrairPrecoCentavosDeTexto(dados.precoTexto);
  if (!precoCentavos || precoCentavos <= 0) {
    return {
      sucesso: false,
      mensagem: "Informe um preço válido maior que zero.",
    };
  }

  const clienteSupabase = await criarClienteSupabaseServidor();

  const { data: cotacao } = await clienteSupabase
    .from("quote_requests")
    .select("id, desired_condition, status")
    .eq("id", dados.cotacaoId)
    .maybeSingle();

  if (!cotacao) {
    return { sucesso: false, mensagem: "Cotação não encontrada." };
  }
  if (cotacao.status === "CLOSED" || cotacao.status === "CANCELED") {
    return {
      sucesso: false,
      mensagem: "Esta cotação já está fechada ou cancelada.",
    };
  }

  const { data: ofertaSalva, error: erroOferta } = await clienteSupabase
    .from("quote_offers")
    .upsert(
      {
        quote_request_id: dados.cotacaoId,
        supplier_id: dados.afiliadoId,
        condition: dados.condicao,
        price_cents: precoCentavos,
        delivery_minutes: dados.prazoEntregaMinutos,
        notes: dados.observacoes.length > 0 ? dados.observacoes : null,
      },
      { onConflict: "quote_request_id,supplier_id,condition" }
    )
    .select("id")
    .single();

  if (erroOferta || !ofertaSalva) {
    return {
      sucesso: false,
      mensagem: "Não foi possível salvar a oferta no Supabase.",
    };
  }

  // Atualiza disparo correspondente para REPLIED se existir
  await clienteSupabase
    .from("quote_dispatches")
    .update({ status: "REPLIED", replied_at: new Date().toISOString() })
    .eq("quote_request_id", dados.cotacaoId)
    .eq("supplier_id", dados.afiliadoId);

  // Recalcula o ranking Top 3 oficial (60% preço + 40% prazo)
  const { data: todasOfertas } = await clienteSupabase
    .from("quote_offers")
    .select(
      "id, supplier_id, condition, price_cents, delivery_minutes, suppliers ( name, rating, cdv_code )"
    )
    .eq("quote_request_id", dados.cotacaoId);

  const candidatas: OfertaCandidata[] = (todasOfertas ?? []).map((o) => {
    const sup = Array.isArray(o.suppliers) ? o.suppliers[0] : o.suppliers;
    return {
      id: o.id,
      afiliadoId: o.supplier_id,
      nomeAfiliado: sup?.name ?? "Loja Parceira",
      ehDesmancheCdv: Boolean(sup?.cdv_code),
      condicao: o.condition as CondicaoPeca,
      precoCentavos: Number(o.price_cents),
      prazoEntregaMinutos: Number(o.delivery_minutes),
      notaAfiliado: Number(sup?.rating ?? 5),
    };
  });

  const top3 = ranquearTop3Ofertas(
    candidatas,
    (cotacao.desired_condition as CondicaoDesejada) ?? "QUALQUER"
  );
  const mapaPosicoes = new Map<string, number>();
  for (const item of top3) {
    if (item.ofertaId) {
      mapaPosicoes.set(item.ofertaId, item.posicaoRanking);
    }
  }

  // Persiste rank_position em todas as ofertas da cotação
  await Promise.all(
    candidatas.map((c) =>
      clienteSupabase
        .from("quote_offers")
        .update({ rank_position: mapaPosicoes.get(c.id) ?? null })
        .eq("id", c.id)
    )
  );

  if (cotacao.status === "WAITING_OFFERS") {
    await clienteSupabase
      .from("quote_requests")
      .update({ status: "SENT_TOP3" })
      .eq("id", dados.cotacaoId);
  }

  revalidarRotasPedidos();
  return {
    sucesso: true,
    idCriado: ofertaSalva.id,
    mensagem: `Oferta registrada e ranking Top 3 recalculado (${candidatas.length} oferta(s) na cotação).`,
  };
}

export async function fecharPedidoDeOfertaAdmin(dadosEntrada: {
  cotacaoId: string;
  ofertaId: string;
  metodoPagamento: FormaPagamento;
  pecaErpId?: string;
}): Promise<ResultadoAcaoPedidos> {
  const verificacao = await verificarAdministradorServidor();
  if (!verificacao.autorizado || !verificacao.permissoes.visualizar_pedidos) {
    return {
      sucesso: false,
      mensagem: "Seu perfil não tem permissão para fechar pedidos.",
    };
  }

  const validacao = esquemaFecharPedidoDeOferta.safeParse(dadosEntrada);
  if (!validacao.success) {
    return {
      sucesso: false,
      mensagem:
        validacao.error.issues[0]?.message ?? "Dados inválidos para fechar o pedido.",
    };
  }

  const dados = validacao.data;
  const clienteSupabase = await criarClienteSupabaseServidor();

  const [{ data: cotacao }, { data: oferta }] = await Promise.all([
    clienteSupabase
      .from("quote_requests")
      .select("id, workshop_id, status, part_description, workshops ( phone )")
      .eq("id", dados.cotacaoId)
      .maybeSingle(),
    clienteSupabase
      .from("quote_offers")
      .select("id, quote_request_id, supplier_id, price_cents")
      .eq("id", dados.ofertaId)
      .maybeSingle(),
  ]);

  if (!cotacao || !oferta || oferta.quote_request_id !== cotacao.id) {
    return {
      sucesso: false,
      mensagem: "Cotação ou oferta selecionada não encontrada.",
    };
  }

  if (cotacao.status === "CLOSED") {
    return {
      sucesso: false,
      mensagem: "Esta cotação já possui um pedido fechado.",
    };
  }

  // Congela price_cents no pedido para preservar histórico financeiro
  const { data: pedidoCriado, error: erroPedido } = await clienteSupabase
    .from("orders")
    .insert({
      quote_request_id: cotacao.id,
      quote_offer_id: oferta.id,
      workshop_id: cotacao.workshop_id,
      supplier_id: oferta.supplier_id,
      price_cents: oferta.price_cents,
      payment_method: dados.metodoPagamento,
      status: "CONFIRMED",
    })
    .select("id")
    .single();

  if (erroPedido || !pedidoCriado) {
    return {
      sucesso: false,
      mensagem: "Não foi possível gravar o pedido confirmado no Supabase.",
    };
  }

  await clienteSupabase
    .from("quote_requests")
    .update({ status: "CLOSED" })
    .eq("id", cotacao.id);

  // Carimba protocolo da compra na sessão WhatsApp ativa da oficina (se existir e ainda não tiver)
  let protocoloGerado: string | null = null;
  const workshopRel = Array.isArray(cotacao.workshops)
    ? cotacao.workshops[0]
    : cotacao.workshops;
  const telefoneOficina = workshopRel?.phone;

  if (telefoneOficina && verificacao.permissoes.atender_whatsapp) {
    const { data: sessaoAtiva } = await clienteSupabase
      .from("whatsapp_sessions")
      .select("phone, protocol_number")
      .eq("phone", telefoneOficina)
      .neq("status", "ENCERRADA")
      .maybeSingle();

    if (sessaoAtiva) {
      if (sessaoAtiva.protocol_number) {
        protocoloGerado = sessaoAtiva.protocol_number;
      } else {
        const novoProtocolo = gerarNumeroProtocoloCompra();
        const { error: erroProto } = await clienteSupabase
          .from("whatsapp_sessions")
          .update({
            protocol_number: novoProtocolo,
            purchase_started_at: new Date().toISOString(),
          })
          .eq("phone", telefoneOficina);
        if (!erroProto) {
          protocoloGerado = novoProtocolo;
        }
      }
    }
  }

  // Baixa opcional no ERP de peças (somente se informada e usuário tiver permissão de estoque)
  let avisoEstoque = "";
  if (dados.pecaErpId && verificacao.permissoes.gerenciar_lojas_estoque) {
    const { data: peca } = await clienteSupabase
      .from("parts_catalog")
      .select("id, supplier_id, name, stock_quantity, reserved_quantity, cost_cents, price_cents")
      .eq("id", dados.pecaErpId)
      .maybeSingle();

    if (peca) {
      const calculo = aplicarMovimentacaoSaldo({
        saldoAtual: Number(peca.stock_quantity ?? 0),
        reservadoAtual: Number(peca.reserved_quantity ?? 0),
        tipo: "SAIDA_VENDA",
        quantidade: 1,
      });

      if (calculo.valido) {
        const { error: erroAtualizaPeca } = await clienteSupabase
          .from("parts_catalog")
          .update({
            stock_quantity: calculo.novoSaldo,
            reserved_quantity: calculo.novoReservado,
            in_stock: calculo.emEstoque,
          })
          .eq("id", peca.id);

        if (!erroAtualizaPeca) {
          await clienteSupabase.from("stock_movements").insert({
            part_id: peca.id,
            supplier_id: peca.supplier_id,
            movement_type: "SAIDA_VENDA",
            quantity: 1,
            previous_quantity: Number(peca.stock_quantity ?? 0),
            new_quantity: calculo.novoSaldo,
            unit_cost_cents: Number(peca.cost_cents ?? 0),
            unit_price_cents: Number(oferta.price_cents),
            reference_code: `PED-${pedidoCriado.id}`,
            reason: `Baixa automática pelo Pedido #${pedidoCriado.id} (${cotacao.part_description})`,
            created_by_email: verificacao.email,
          });
          avisoEstoque = ` Estoque ERP baixado (${calculo.novoSaldo} restante).`;
        }
      } else {
        avisoEstoque = ` Aviso ERP: ${calculo.erro}`;
      }
    }
  }

  revalidarRotasPedidos();
  return {
    sucesso: true,
    idCriado: pedidoCriado.id,
    protocoloGerado,
    mensagem: `Pedido #${pedidoCriado.id} confirmado com sucesso!${protocoloGerado ? ` Protocolo: ${protocoloGerado}.` : ""}${avisoEstoque}`,
  };
}

export async function atualizarStatusCotacaoAdmin(parametros: {
  cotacaoId: string;
  status: StatusCotacao;
}): Promise<ResultadoAcaoPedidos> {
  const permissao = await verificarPermissaoAdminServidor("visualizar_pedidos");
  if (!permissao.permitido) {
    return { sucesso: false, mensagem: permissao.mensagem };
  }

  const validacao = esquemaAtualizarStatusCotacao.safeParse(parametros);
  if (!validacao.success) {
    return { sucesso: false, mensagem: "Status de cotação inválido." };
  }

  const clienteSupabase = await criarClienteSupabaseServidor();
  const { error } = await clienteSupabase
    .from("quote_requests")
    .update({ status: validacao.data.status })
    .eq("id", validacao.data.cotacaoId);

  if (error) {
    return { sucesso: false, mensagem: "Não foi possível atualizar a cotação." };
  }

  revalidarRotasPedidos();
  return { sucesso: true, mensagem: "Status da cotação atualizado." };
}

export async function atualizarStatusPedidoRapidoAdmin(parametros: {
  pedidoId: number;
  status: StatusPedido;
}): Promise<ResultadoAcaoPedidos> {
  const permissao = await verificarPermissaoAdminServidor("visualizar_pedidos");
  if (!permissao.permitido) {
    return { sucesso: false, mensagem: permissao.mensagem };
  }

  const validacao = esquemaAtualizarStatusPedido.safeParse(parametros);
  if (!validacao.success) {
    return { sucesso: false, mensagem: "Parâmetros de pedido inválidos." };
  }

  const clienteSupabase = await criarClienteSupabaseServidor();
  const { error } = await clienteSupabase
    .from("orders")
    .update({ status: validacao.data.status })
    .eq("id", validacao.data.pedidoId);

  if (error) {
    return { sucesso: false, mensagem: "Não foi possível atualizar o status do pedido." };
  }

  revalidarRotasPedidos();
  return {
    sucesso: true,
    mensagem: `Pedido #${validacao.data.pedidoId} atualizado com sucesso.`,
  };
}
