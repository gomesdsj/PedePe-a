import { describe, expect, it } from "vitest";
import {
  calcularResumoOficinas,
  esquemaSalvarOficina,
} from "@/lib/oficinas/regrasOficinas";
import {
  calcularResumoPedidosECotacoes,
  esquemaCriarCotacaoAdmin,
  esquemaRegistrarOfertaCotacao,
} from "@/lib/pedidos/regrasPedidosCotacoes";
import {
  calcularMetricasFinanceirasCentral,
  escaparCelulaCsvSeguro,
  gerarCsvRelatorioPedidos,
} from "@/lib/financeiro/metricasFinanceiras";
import {
  esquemaAlterarPropriaSenha,
  esquemaAtualizarNomeProprio,
} from "@/lib/configuracoes/regrasConfiguracoes";

describe("CRM de Oficinas (regrasOficinas)", () => {
  it("normaliza telefone brasileiro para E.164 ao validar cadastro de oficina", () => {
    const res = esquemaSalvarOficina.safeParse({
      nome: "Auto Mecânica Sul",
      telefone: "(48) 99911-2233",
      cidade: "Criciúma",
      endereco: "Av. Centenário, 1000",
    });

    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.telefone).toBe("5548999112233");
    }
  });

  it("rejeita telefone inválido e calcula resumo de oficinas corretamente", () => {
    const invalido = esquemaSalvarOficina.safeParse({
      nome: "Oficina Curta",
      telefone: "123",
      cidade: "Criciúma",
    });
    expect(invalido.success).toBe(false);

    const resumo = calcularResumoOficinas([
      {
        ativo: true,
        cidade: "Criciúma",
        totalPedidos: 3,
        valorTotalPedidosCentavos: 95000,
      },
      {
        ativo: false,
        cidade: "São Leopoldo",
        totalPedidos: 0,
        valorTotalPedidosCentavos: 0,
      },
      {
        ativo: true,
        cidade: "criciúma",
        totalPedidos: 1,
        valorTotalPedidosCentavos: 32000,
      },
    ]);

    expect(resumo.totalOficinas).toBe(3);
    expect(resumo.ativas).toBe(2);
    expect(resumo.inativas).toBe(1);
    expect(resumo.totalCidades).toBe(2);
    expect(resumo.comPedidos).toBe(2);
    expect(resumo.volumeTotalPedidosCentavos).toBe(127000);
  });
});

describe("Cotações, Top 3 e Pedidos (regrasPedidosCotacoes)", () => {
  it("valida criação de cotação e oferta com preço em reais convertido com segurança", () => {
    const cotacao = esquemaCriarCotacaoAdmin.safeParse({
      oficinaId: "550e8400-e29b-41d4-a716-446655440000",
      descricaoPeca: "Farol direito Onix 2021",
      marcaVeiculo: "Chevrolet",
      condicaoDesejada: "QUALQUER",
      prazoExpiracaoMinutos: 60,
    });
    expect(cotacao.success).toBe(true);

    const ofertaOk = esquemaRegistrarOfertaCotacao.safeParse({
      cotacaoId: "550e8400-e29b-41d4-a716-446655440000",
      afiliadoId: "550e8400-e29b-41d4-a716-446655440001",
      condicao: "USADA_CDV",
      precoTexto: "R$ 320,50",
      prazoEntregaMinutos: 45,
    });
    expect(ofertaOk.success).toBe(true);

    const ofertaSemPreco = esquemaRegistrarOfertaCotacao.safeParse({
      cotacaoId: "550e8400-e29b-41d4-a716-446655440000",
      afiliadoId: "550e8400-e29b-41d4-a716-446655440001",
      condicao: "PARALELA",
      precoTexto: "0,00",
      prazoEntregaMinutos: 30,
    });
    expect(ofertaSemPreco.success).toBe(false);
  });

  it("calcula GMV e taxa de conversão ignorando pedidos cancelados", () => {
    const resumo = calcularResumoPedidosECotacoes({
      cotacoes: [
        { status: "WAITING_OFFERS" },
        { status: "SENT_TOP3" },
        { status: "CLOSED" },
        { status: "CLOSED" },
      ],
      pedidos: [
        { status: "CONFIRMED", precoCentavos: 32000 },
        { status: "DELIVERED", precoCentavos: 48000 },
        { status: "CANCELED", precoCentavos: 99000 },
      ],
    });

    expect(resumo.cotacoesAbertas).toBe(2);
    expect(resumo.cotacoesFechadas).toBe(2);
    expect(resumo.pedidosAtivos).toBe(1);
    expect(resumo.pedidosEntregues).toBe(1);
    expect(resumo.gmvConfirmadoCentavos).toBe(80000);
    expect(resumo.taxaConversaoPercentual).toBe(50);
  });
});

describe("Financeiro, MRR e Exportação CSV (metricasFinanceiras)", () => {
  it("calcula GMV, ticket médio, meios de pagamento, ranking de lojas e MRR em centavos", () => {
    const metricas = calcularMetricasFinanceirasCentral({
      pedidos: [
        {
          id: 1,
          descricaoPeca: "Farol Onix",
          nomeOficina: "Oficina A",
          cidadeOficina: "Criciúma",
          afiliadoId: "loja-1",
          nomeLoja: "Auto Peças Sul",
          cidadeLoja: "Criciúma",
          precoCentavos: 30000,
          metodoPagamento: "PIX_LOJA",
          status: "DELIVERED",
          criadoEm: "2026-12-05T10:00:00.000Z",
        },
        {
          id: 2,
          descricaoPeca: "Para-choque HB20",
          nomeOficina: "Oficina B",
          cidadeOficina: "São Leopoldo",
          afiliadoId: "loja-2",
          nomeLoja: "CDV Sinos",
          cidadeLoja: "Novo Hamburgo",
          precoCentavos: 50000,
          metodoPagamento: "NA_ENTREGA",
          status: "CONFIRMED",
          criadoEm: "2026-12-05T12:00:00.000Z",
        },
        {
          id: 3,
          descricaoPeca: "Cancelado",
          nomeOficina: "Oficina C",
          cidadeOficina: "Criciúma",
          afiliadoId: "loja-1",
          nomeLoja: "Auto Peças Sul",
          cidadeLoja: "Criciúma",
          precoCentavos: 100000,
          metodoPagamento: "FATURADO",
          status: "CANCELED",
          criadoEm: "2026-12-05T13:00:00.000Z",
        },
      ],
      afiliados: [
        {
          id: "loja-1",
          nome: "Auto Peças Sul",
          cidade: "Criciúma",
          statusPlano: "ACTIVE",
          fimTrialEm: null,
          ativo: true,
          ehCdv: false,
        },
        {
          id: "loja-2",
          nome: "CDV Sinos",
          cidade: "Novo Hamburgo",
          statusPlano: "TRIAL",
          fimTrialEm: null,
          ativo: true,
          ehCdv: true,
        },
      ],
      pecasErp: [
        {
          custoCentavos: 20000,
          precoVendaCentavos: 32000,
          saldoFisico: 5,
          saldoReservado: 1,
          estoqueMinimo: 2,
        },
      ],
      valorMensalidadeCentavos: 19900,
    });

    expect(metricas.gmvTotalConfirmadoCentavos).toBe(80000);
    expect(metricas.gmvEntregueCentavos).toBe(30000);
    expect(metricas.gmvEmAndamentoCentavos).toBe(50000);
    expect(metricas.gmvCanceladoCentavos).toBe(100000);
    expect(metricas.ticketMedioCentavos).toBe(40000);
    expect(metricas.rankingLojas[0]?.afiliadoId).toBe("loja-2");
    expect(metricas.resumoPlanos.mrrAtivoCentavos).toBe(19900);
    expect(metricas.resumoPlanos.mrrPotencialTrialCentavos).toBe(19900);
    expect(metricas.resumoPatrimonioErp.valorTotalVendaCentavos).toBe(160000);
  });

  it("protege exportação CSV contra CSV Formula Injection e inclui BOM UTF-8", () => {
    expect(escaparCelulaCsvSeguro("=SUM(A1:A5)")).toBe(`"'=SUM(A1:A5)"`);
    expect(escaparCelulaCsvSeguro("+1234")).toBe(`"'+1234"`);

    const csv = gerarCsvRelatorioPedidos([
      {
        id: 10,
        descricaoPeca: '=HYPERLINK("http://evil")',
        nomeOficina: "Oficina Silva",
        cidadeOficina: "Criciúma",
        afiliadoId: "loja-1",
        nomeLoja: "Autopeças Sul",
        cidadeLoja: "Criciúma",
        precoCentavos: 45000,
        metodoPagamento: "PIX_LOJA",
        status: "CONFIRMED",
        criadoEm: "2026-12-05T10:00:00.000Z",
      },
    ]);

    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain(`"'=HYPERLINK(""http://evil"")"`);
    expect(csv).toContain(`"450,00"`);
  });
});

describe("Configurações e Minha Conta (regrasConfiguracoes)", () => {
  it("exige senha forte com mínimo 8 caracteres, letra, número e confirmação igual", () => {
    expect(
      esquemaAlterarPropriaSenha.safeParse({
        novaSenha: "123",
        confirmarSenha: "123",
      }).success
    ).toBe(false);

    expect(
      esquemaAlterarPropriaSenha.safeParse({
        novaSenha: "apenasletras",
        confirmarSenha: "apenasletras",
      }).success
    ).toBe(false);

    expect(
      esquemaAlterarPropriaSenha.safeParse({
        novaSenha: "PedePeca2026!",
        confirmarSenha: "OutraSenha2026!",
      }).success
    ).toBe(false);

    expect(
      esquemaAlterarPropriaSenha.safeParse({
        novaSenha: "PedePeca2026!",
        confirmarSenha: "PedePeca2026!",
      }).success
    ).toBe(true);

    expect(
      esquemaAtualizarNomeProprio.safeParse({ nomeCompleto: "Alexandre Junior" })
        .success
    ).toBe(true);
  });
});
