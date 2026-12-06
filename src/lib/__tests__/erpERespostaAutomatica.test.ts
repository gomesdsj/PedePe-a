import { describe, expect, it } from "vitest";
import {
  aplicarMovimentacaoSaldo,
  calcularMargemLucroPercentual,
  calcularResumoFinanceiroEstoque,
  calcularSaldoDisponivelPeca,
  esquemaSalvarPecaErp,
} from "@/lib/erp/regrasErpPecas";
import {
  avancarEtapaFluxoBot,
  DEFINICAO_FLUXO_BOT_PADRAO,
} from "@/lib/fluxos/motorFluxoBot";
import {
  ehComandoReiniciarFluxo,
  formatarMensagemComOpcoesNumeradas,
  montarContextoPecasErpParaPrompt,
} from "@/lib/whatsapp/orquestradorRespostaAutomatica";
import { selecionarFluxoParaLinhaWhatsapp } from "@/lib/fluxos/tiposVinculoFluxo";
import { executarValidacaoIaTestePlano } from "@/lib/ia/validadorIaTestePlano";
import {
  definirDestinatariosNotificacaoFila,
  esquemaSalvarFilaAtendimento,
  selecionarFilaParaLinha,
} from "@/lib/filas/regrasFilasNotificacoes";
import {
  esquemaEncerrarConversa,
  etapaOuMensagemIniciaCompra,
  gerarNumeroProtocoloCompra,
  montarMensagemEncerramentoWhatsapp,
} from "@/lib/whatsapp/protocoloEArquivo";

describe("ERP de Peças Automotivas — Regras Puras e Movimentações", () => {
  it("calcula saldo disponível respeitando reservas e nunca ficando negativo", () => {
    expect(calcularSaldoDisponivelPeca(10, 3)).toBe(7);
    expect(calcularSaldoDisponivelPeca(2, 5)).toBe(0);
    expect(calcularSaldoDisponivelPeca(0, 0)).toBe(0);
  });

  it("calcula margem bruta percentual com precisão de 1 casa decimal", () => {
    expect(calcularMargemLucroPercentual(20000, 40000)).toBe(50);
    expect(calcularMargemLucroPercentual(18500, 32000)).toBe(42.2);
    expect(calcularMargemLucroPercentual(0, 25000)).toBe(100);
    expect(calcularMargemLucroPercentual(10000, 0)).toBe(0);
  });

  it("gera resumo financeiro e alertas de reposição/zerados corretamente", () => {
    const resumo = calcularResumoFinanceiroEstoque([
      {
        custoCentavos: 10000,
        precoVendaCentavos: 20000,
        saldoFisico: 5,
        saldoReservado: 1,
        estoqueMinimo: 2,
      },
      {
        custoCentavos: 5000,
        precoVendaCentavos: 10000,
        saldoFisico: 2,
        saldoReservado: 0,
        estoqueMinimo: 2,
      },
      {
        custoCentavos: 8000,
        precoVendaCentavos: 16000,
        saldoFisico: 1,
        saldoReservado: 1,
        estoqueMinimo: 1,
      },
    ]);

    expect(resumo.totalSkus).toBe(3);
    expect(resumo.totalUnidadesFisicas).toBe(8);
    expect(resumo.totalUnidadesReservadas).toBe(2);
    expect(resumo.totalUnidadesDisponiveis).toBe(6);
    expect(resumo.pecasEstoqueBaixo).toBe(1);
    expect(resumo.pecasZeradas).toBe(1);
    expect(resumo.valorTotalCustoCentavos).toBe(68000);
    expect(resumo.valorTotalVendaCentavos).toBe(136000);
    expect(resumo.lucroPotencialCentavos).toBe(68000);
    expect(resumo.margemMediaPercentual).toBe(50);
  });

  it("aplica entrada, saída, reserva, liberação e bloqueia saldo negativo", () => {
    const entrada = aplicarMovimentacaoSaldo({
      saldoAtual: 3,
      reservadoAtual: 1,
      tipo: "ENTRADA_COMPRA",
      quantidade: 5,
    });
    expect(entrada).toEqual({
      valido: true,
      novoSaldo: 8,
      novoReservado: 1,
      emEstoque: true,
    });

    const saidaInvalida = aplicarMovimentacaoSaldo({
      saldoAtual: 2,
      reservadoAtual: 0,
      tipo: "SAIDA_VENDA",
      quantidade: 4,
    });
    expect(saidaInvalida.valido).toBe(false);
    expect(saidaInvalida.erro).toContain("Saldo insuficiente");

    const reservaValida = aplicarMovimentacaoSaldo({
      saldoAtual: 4,
      reservadoAtual: 1,
      tipo: "RESERVA_PEDIDO",
      quantidade: 3,
    });
    expect(reservaValida.valido).toBe(true);
    expect(reservaValida.novoReservado).toBe(4);
    expect(reservaValida.emEstoque).toBe(false);

    const reservaInvalida = aplicarMovimentacaoSaldo({
      saldoAtual: 4,
      reservadoAtual: 3,
      tipo: "RESERVA_PEDIDO",
      quantidade: 2,
    });
    expect(reservaInvalida.valido).toBe(false);

    const liberacao = aplicarMovimentacaoSaldo({
      saldoAtual: 4,
      reservadoAtual: 4,
      tipo: "LIBERACAO_RESERVA",
      quantidade: 2,
    });
    expect(liberacao.valido).toBe(true);
    expect(liberacao.novoReservado).toBe(2);
    expect(liberacao.emEstoque).toBe(true);
  });

  it("valida ficha técnica ERP impedindo ano final menor que inicial e SSRF em fotoUrl", () => {
    const valida = esquemaSalvarPecaErp.safeParse({
      afiliadoId: "11111111-1111-4111-8111-111111111111",
      nome: "Farol Direito Onix 2021",
      categoria: "ILUMINACAO",
      condicao: "PARALELA",
      anoInicio: 2020,
      anoFim: 2024,
      precoVendaTexto: "320,00",
      custoTexto: "185,00",
      saldoFisico: 5,
      estoqueMinimo: 2,
      unidade: "UN",
      prazoEntregaMinutos: 45,
      fotoUrl: "https://cdn.exemplo.com/farol.jpg",
    });
    expect(valida.success).toBe(true);

    const anoInvertido = esquemaSalvarPecaErp.safeParse({
      afiliadoId: "11111111-1111-4111-8111-111111111111",
      nome: "Farol Direito Onix 2021",
      categoria: "ILUMINACAO",
      condicao: "PARALELA",
      anoInicio: 2024,
      anoFim: 2020,
      precoVendaTexto: "320,00",
    });
    expect(anoInvertido.success).toBe(false);

    const fotoLocal = esquemaSalvarPecaErp.safeParse({
      afiliadoId: "11111111-1111-4111-8111-111111111111",
      nome: "Farol Direito Onix 2021",
      categoria: "ILUMINACAO",
      condicao: "PARALELA",
      anoInicio: null,
      anoFim: null,
      precoVendaTexto: "320,00",
      fotoUrl: "https://localhost:3000/interno.png",
    });
    expect(fotoLocal.success).toBe(false);
  });
});

describe("Orquestrador de Resposta Automática WhatsApp e Fluxo Numérico", () => {
  it("aceita respostas numéricas ('1', 'opção 2') no fluxo desenhado do bot", () => {
    const passo1 = avancarEtapaFluxoBot(
      DEFINICAO_FLUXO_BOT_PADRAO,
      "etapa-verificacao",
      "1"
    );
    expect(passo1.proximaEtapa?.id).toBe("etapa-pagamento");

    const passo2 = avancarEtapaFluxoBot(
      DEFINICAO_FLUXO_BOT_PADRAO,
      "etapa-verificacao",
      "opção 2"
    );
    expect(passo2.proximaEtapa?.id).toBe("etapa-foto");

    const passoTextoSemAcento = avancarEtapaFluxoBot(
      DEFINICAO_FLUXO_BOT_PADRAO,
      "etapa-verificacao",
      "falar no balcao"
    );
    expect(passoTextoSemAcento.proximaEtapa?.id).toBe("etapa-balcao");
  });

  it("formata opções numeradas para canais de texto simples (ex.: Baileys local)", () => {
    const texto = formatarMensagemComOpcoesNumeradas("Como prefere pagar?", [
      "Pix p/ Loja",
      "Pagar na Entrega",
    ]);
    expect(texto).toContain("1️⃣ Pix p/ Loja");
    expect(texto).toContain("2️⃣ Pagar na Entrega");
    expect(formatarMensagemComOpcoesNumeradas("Mensagem final", [])).toBe(
      "Mensagem final"
    );
  });

  it("detecta comandos de reinício de fluxo com ou sem acento", () => {
    expect(ehComandoReiniciarFluxo("menu")).toBe(true);
    expect(ehComandoReiniciarFluxo("Início")).toBe(true);
    expect(ehComandoReiniciarFluxo("0")).toBe(true);
    expect(ehComandoReiniciarFluxo("Quero farol do Onix")).toBe(false);
  });

  it("monta resumo de estoque ERP para injetar no prompt do Chatbot IA", () => {
    const vazio = montarContextoPecasErpParaPrompt([]);
    expect(vazio).toContain("Nenhuma peça correspondente");

    const contexto = montarContextoPecasErpParaPrompt([
      {
        nome: "Farol Direito Onix 2021",
        condicao: "USADA_CDV",
        precoCentavos: 32000,
        prazoMinutos: 45,
        estoqueDisponivel: 3,
        nomeLoja: "CDV Sul Peças",
      },
    ]);
    expect(contexto).toContain("Farol Direito Onix 2021");
    expect(contexto).toContain("Usada CDV");
    expect(contexto).toContain("320,00");
    expect(contexto).toContain("Saldo: 3 un.");
    expect(contexto).toContain("CDV Sul Peças");
  });

  it("roteia corretamente múltiplos fluxos por linha WhatsApp com fallback para TODAS", () => {
    const fluxos = [
      { id: "f-pausado", ativo: false, chaveLinhaWhatsapp: "BAILEYS_LOCAL" as const },
      { id: "f-baileys", ativo: true, chaveLinhaWhatsapp: "BAILEYS_LOCAL" as const },
      { id: "f-todas", ativo: true, chaveLinhaWhatsapp: "TODAS" as const },
      { id: "f-prod", ativo: true, chaveLinhaWhatsapp: "META:PRODUCAO" as const },
    ];

    expect(
      selecionarFluxoParaLinhaWhatsapp(fluxos, "BAILEYS_LOCAL")?.id
    ).toBe("f-baileys");
    expect(
      selecionarFluxoParaLinhaWhatsapp(fluxos, "META:PRODUCAO")?.id
    ).toBe("f-prod");
    expect(
      selecionarFluxoParaLinhaWhatsapp(fluxos, "META:TESTE_META")?.id
    ).toBe("f-todas");
    expect(
      selecionarFluxoParaLinhaWhatsapp(
        [{ id: "p", ativo: false, chaveLinhaWhatsapp: "TODAS" }],
        "BAILEYS_LOCAL"
      )
    ).toBeNull();
  });

  it("valida mensagens no Validador IA Integrado ao Plano (peça, faltantes, ERP e humano)", () => {
    // 1. Peça incompleta (farol sem lado e sem ano)
    const incompleto = executarValidacaoIaTestePlano({
      mensagemUsuario: "Preciso de um farol para Onix",
      nomeLoja: "PedePeça Central",
      palavrasTransferencia: ["atendente", "humano"],
      pecasErp: [],
    });
    expect(incompleto.transferirHumano).toBe(false);
    expect(incompleto.diagnostico.pecaDetectada).toBe("Farol");
    expect(incompleto.diagnostico.veiculoDetectado).toBe("Chevrolet Onix");
    expect(incompleto.diagnostico.camposFaltantes).toContain("Ano do veículo");
    expect(incompleto.diagnostico.camposFaltantes).toContain(
      "Lado (Esquerdo ou Direito)"
    );

    // 2. Peça encontrada no estoque real do ERP
    const comErp = executarValidacaoIaTestePlano({
      mensagemUsuario: "Tem farol direito Onix 2021?",
      nomeLoja: "PedePeça Central",
      palavrasTransferencia: ["atendente"],
      pecasErp: [
        {
          nome: "Farol Direito Onix 2021",
          condicao: "USADA_CDV",
          precoCentavos: 32000,
          prazoMinutos: 45,
          estoqueDisponivel: 3,
          nomeLoja: "CDV Sul",
        },
      ],
    });
    expect(comErp.diagnostico.statusValidacao).toBe("COMPLETA_COM_ESTOQUE");
    expect(comErp.resposta).toContain("320,00");
    expect(comErp.resposta).toContain("CDV Sul");

    // 3. Gatilho de atendente humano
    const humano = executarValidacaoIaTestePlano({
      mensagemUsuario: "Quero falar com um atendente agora",
      nomeLoja: "PedePeça Central",
      palavrasTransferencia: ["atendente", "humano"],
      pecasErp: [],
    });
    expect(humano.transferirHumano).toBe(true);
    expect(humano.diagnostico.statusValidacao).toBe("TRANSFERENCIA_HUMANO");
  });
});

describe("Filas de Atendimento com Múltiplos Usuários e Notificações", () => {
  it("seleciona a fila correta por linha WhatsApp com fallback para fila padrão", () => {
    const filas = [
      { id: "f-padrao", ativa: true, padrao: true, chaveLinhaWhatsapp: "TODAS" as const },
      { id: "f-baileys", ativa: true, padrao: false, chaveLinhaWhatsapp: "BAILEYS_LOCAL" as const },
      { id: "f-inativa", ativa: false, padrao: false, chaveLinhaWhatsapp: "META:PRODUCAO" as const },
    ];

    expect(selecionarFilaParaLinha(filas, "BAILEYS_LOCAL")?.id).toBe("f-baileys");
    expect(selecionarFilaParaLinha(filas, "META:PRODUCAO")?.id).toBe("f-padrao");
    expect(selecionarFilaParaLinha(filas, "META:TESTE_META")?.id).toBe("f-padrao");
  });

  it("notifica todos os usuários vinculados na fila (TODOS_DA_FILA) ou alterna em RODIZIO", () => {
    const membros = [
      { adminUserId: "u1", email: "admin@pedepeca.com.br", notificarNovoPedido: true },
      { adminUserId: "u2", email: "balcao@pedepeca.com.br", notificarNovoPedido: true },
      { adminUserId: "u3", email: "silenciado@pedepeca.com.br", notificarNovoPedido: false },
    ];

    const todos = definirDestinatariosNotificacaoFila({
      membros,
      modoDistribuicao: "TODOS_DA_FILA",
      ultimoIndiceRodizio: 0,
    });
    expect(todos.destinatarios).toHaveLength(2);
    expect(todos.destinatarios.map((d) => d.adminUserId)).toEqual(["u1", "u2"]);

    const rodizio1 = definirDestinatariosNotificacaoFila({
      membros,
      modoDistribuicao: "RODIZIO",
      ultimoIndiceRodizio: 0,
    });
    expect(rodizio1.destinatarios.map((d) => d.adminUserId)).toEqual(["u1"]);
    expect(rodizio1.proximoIndiceRodizio).toBe(1);

    const rodizio2 = definirDestinatariosNotificacaoFila({
      membros,
      modoDistribuicao: "RODIZIO",
      ultimoIndiceRodizio: 1,
    });
    expect(rodizio2.destinatarios.map((d) => d.adminUserId)).toEqual(["u2"]);
    expect(rodizio2.proximoIndiceRodizio).toBe(0);
  });

  it("valida cadastro de fila exigindo ao menos 1 usuário e aceitando múltiplos", () => {
    const semUsuarios = esquemaSalvarFilaAtendimento.safeParse({
      nome: "Fila Balcão",
      membrosIds: [],
    });
    expect(semUsuarios.success).toBe(false);

    const multiplos = esquemaSalvarFilaAtendimento.safeParse({
      nome: "Fila Balcão",
      cor: "LARANJA",
      chaveLinhaWhatsapp: "BAILEYS_LOCAL",
      modoDistribuicao: "TODOS_DA_FILA",
      padrao: true,
      ativa: true,
      membrosIds: [
        "11111111-1111-4111-8111-111111111111",
        "22222222-2222-4222-8222-222222222222",
      ],
    });
    expect(multiplos.success).toBe(true);
  });
});

describe("Protocolo de Compra, Encerramento e Arquivo de Conversas", () => {
  it("gera número de protocolo no padrão PP-AAAAMMDD-NNNN", () => {
    const proto = gerarNumeroProtocoloCompra(new Date("2026-12-05T15:00:00Z"));
    expect(proto).toMatch(/^PP-20261205-\d{4}$/);
  });

  it("detecta corretamente o momento de início da compra para emitir protocolo", () => {
    expect(etapaOuMensagemIniciaCompra({ tipoEtapa: "ESCOLHA_PAGAMENTO" })).toBe(true);
    expect(etapaOuMensagemIniciaCompra({ tipoEtapa: "INSTRUCAO_PIX" })).toBe(true);
    expect(etapaOuMensagemIniciaCompra({ tipoEtapa: "LIBERACAO_DESPACHO" })).toBe(true);
    expect(etapaOuMensagemIniciaCompra({ intencaoIa: "CONFIRMACAO_PAGAMENTO" })).toBe(true);
    expect(etapaOuMensagemIniciaCompra({ textoUsuario: "Confirmar peça agora" })).toBe(true);
    expect(etapaOuMensagemIniciaCompra({ textoUsuario: "Quero pagar via Pix p/ Loja" })).toBe(true);

    expect(etapaOuMensagemIniciaCompra({ tipoEtapa: "SAUDACAO_PECA", textoUsuario: "Olá, bom dia!" })).toBe(false);
    expect(etapaOuMensagemIniciaCompra({ textoUsuario: "Tem farol do Onix?" })).toBe(false);
  });

  it("monta mensagem de encerramento com protocolo quando emitido e valida payload", () => {
    const comProto = montarMensagemEncerramentoWhatsapp({
      protocolo: "PP-20261205-4821",
      motivo: "COMPRA_CONCLUIDA",
    });
    expect(comProto).toContain("PP-20261205-4821");
    expect(comProto).toContain("finalizados");

    const semProto = montarMensagemEncerramentoWhatsapp({
      protocolo: null,
      motivo: "DUVIDA_RESOLVIDA",
    });
    expect(semProto).not.toContain("Protocolo");

    const valido = esquemaEncerrarConversa.safeParse({
      telefone: "(51) 99266-5199",
      motivo: "COMPRA_CONCLUIDA",
      observacoes: "Motoboy despachado",
      enviarMensagemCliente: true,
    });
    expect(valido.success).toBe(true);
    if (valido.success) {
      expect(valido.data.telefone).toBe("5551992665199");
    }
  });
});
