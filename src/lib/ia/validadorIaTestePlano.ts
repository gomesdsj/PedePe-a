import { deveTransferirParaHumano } from "@/lib/ia/motorChatbotIa";
import {
  formatarCentavosParaReal,
  formatarPrazoEntrega,
} from "@/lib/utilitarios/moeda";

export interface PecaResumoValidacaoIa {
  nome: string;
  condicao: string;
  precoCentavos: number;
  prazoMinutos: number;
  estoqueDisponivel: number;
  nomeLoja: string;
}

export type IntencaoMensagemValidada =
  | "COTACAO_PECA"
  | "SAUDACAO"
  | "CONFIRMACAO_PAGAMENTO"
  | "ENVIO_FOTO"
  | "TRANSFERENCIA_HUMANO"
  | "DUVIDA_GERAL";

export interface DiagnosticoValidacaoIa {
  intencao: IntencaoMensagemValidada;
  pecaDetectada: string | null;
  veiculoDetectado: string | null;
  anoDetectado: string | null;
  ladoDetectado: string | null;
  camposFaltantes: string[];
  pecasEncontradasErp: number;
  statusValidacao:
    | "COMPLETA_COM_ESTOQUE"
    | "COMPLETA_SOB_CONSULTA"
    | "PRECISA_DADOS"
    | "PAGAMENTO_OU_FOTO"
    | "TRANSFERENCIA_HUMANO";
}

export interface ResultadoValidacaoIaTestePlano {
  resposta: string;
  transferirHumano: boolean;
  botoesSugeridos: string[];
  diagnostico: DiagnosticoValidacaoIa;
}

const CATALOGO_PECAS_CONHECIDAS: Array<{
  termo: string;
  rotulo: string;
  exigeLado?: boolean;
}> = [
  { termo: "farol", rotulo: "Farol", exigeLado: true },
  { termo: "lanterna", rotulo: "Lanterna", exigeLado: true },
  { termo: "retrovisor", rotulo: "Retrovisor", exigeLado: true },
  { termo: "para-choque", rotulo: "Para-choque" },
  { termo: "parachoque", rotulo: "Para-choque" },
  { termo: "paralama", rotulo: "Para-lama", exigeLado: true },
  { termo: "para-lama", rotulo: "Para-lama", exigeLado: true },
  { termo: "porta", rotulo: "Porta", exigeLado: true },
  { termo: "capo", rotulo: "Capô" },
  { termo: "pastilha", rotulo: "Pastilha de Freio" },
  { termo: "disco de freio", rotulo: "Disco de Freio" },
  { termo: "amortecedor", rotulo: "Amortecedor" },
  { termo: "radiador", rotulo: "Radiador" },
  { termo: "embreagem", rotulo: "Kit Embreagem" },
  { termo: "alternador", rotulo: "Alternador" },
  { termo: "bateria", rotulo: "Bateria" },
  { termo: "correia", rotulo: "Correia" },
  { termo: "vela", rotulo: "Jogo de Velas" },
  { termo: "bobina", rotulo: "Bobina de Ignição" },
  { termo: "bomba", rotulo: "Bomba (Água/Combustível)" },
  { termo: "filtro", rotulo: "Filtro" },
  { termo: "bandeja", rotulo: "Bandeja de Suspensão", exigeLado: true },
  { termo: "pivo", rotulo: "Pivô de Suspensão" },
  { termo: "rolamento", rotulo: "Rolamento de Roda" },
  { termo: "grade", rotulo: "Grade Frontal" },
  { termo: "vidro", rotulo: "Vidro Automotivo" },
  { termo: "motor", rotulo: "Motor / Componente" },
  { termo: "cambio", rotulo: "Câmbio" },
];

const CATALOGO_VEICULOS_CONHECIDOS: Array<{ termo: string; rotulo: string }> = [
  { termo: "onix", rotulo: "Chevrolet Onix" },
  { termo: "prisma", rotulo: "Chevrolet Prisma" },
  { termo: "tracker", rotulo: "Chevrolet Tracker" },
  { termo: "cruze", rotulo: "Chevrolet Cruze" },
  { termo: "s10", rotulo: "Chevrolet S10" },
  { termo: "celta", rotulo: "Chevrolet Celta" },
  { termo: "corsa", rotulo: "Chevrolet Corsa" },
  { termo: "gol", rotulo: "VW Gol" },
  { termo: "polo", rotulo: "VW Polo" },
  { termo: "virtus", rotulo: "VW Virtus" },
  { termo: "saveiro", rotulo: "VW Saveiro" },
  { termo: "voyage", rotulo: "VW Voyage" },
  { termo: "t-cross", rotulo: "VW T-Cross" },
  { termo: "tcross", rotulo: "VW T-Cross" },
  { termo: "nivus", rotulo: "VW Nivus" },
  { termo: "fox", rotulo: "VW Fox" },
  { termo: "strada", rotulo: "Fiat Strada" },
  { termo: "argo", rotulo: "Fiat Argo" },
  { termo: "mobi", rotulo: "Fiat Mobi" },
  { termo: "cronos", rotulo: "Fiat Cronos" },
  { termo: "toro", rotulo: "Fiat Toro" },
  { termo: "palio", rotulo: "Fiat Palio" },
  { termo: "uno", rotulo: "Fiat Uno" },
  { termo: "hb20", rotulo: "Hyundai HB20" },
  { termo: "creta", rotulo: "Hyundai Creta" },
  { termo: "corolla", rotulo: "Toyota Corolla" },
  { termo: "hilux", rotulo: "Toyota Hilux" },
  { termo: "yaris", rotulo: "Toyota Yaris" },
  { termo: "civic", rotulo: "Honda Civic" },
  { termo: "hr-v", rotulo: "Honda HR-V" },
  { termo: "fit", rotulo: "Honda Fit" },
  { termo: "kwid", rotulo: "Renault Kwid" },
  { termo: "sandero", rotulo: "Renault Sandero" },
  { termo: "logan", rotulo: "Renault Logan" },
  { termo: "duster", rotulo: "Renault Duster" },
  { termo: "ka", rotulo: "Ford Ka" },
  { termo: "fiesta", rotulo: "Ford Fiesta" },
  { termo: "ranger", rotulo: "Ford Ranger" },
  { termo: "ecosport", rotulo: "Ford EcoSport" },
  { termo: "compass", rotulo: "Jeep Compass" },
  { termo: "renegade", rotulo: "Jeep Renegade" },
  { termo: "kicks", rotulo: "Nissan Kicks" },
];

function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/**
 * Validador Inteligente Integrado ao Plano (Modo Teste IA):
 * Permite validar mensagens de autopeças/oficinas imediatamente sem exigir
 * chave paga externa, analisando peça, veículo, ano, lado, estoque ERP real
 * e gatilhos de transferência humana. Quando houver chave Gemini/OpenAI/Anthropic
 * configurada em `/admin/chatbot-ia`, o orquestrador usa o provedor real.
 */
export function executarValidacaoIaTestePlano(parametros: {
  mensagemUsuario: string;
  nomeLoja: string;
  palavrasTransferencia: string[];
  pecasErp: PecaResumoValidacaoIa[];
  instrucoesExtras?: string | null;
}): ResultadoValidacaoIaTestePlano {
  const {
    mensagemUsuario,
    nomeLoja,
    palavrasTransferencia,
    pecasErp,
    instrucoesExtras,
  } = parametros;

  const textoNorm = normalizar(mensagemUsuario);

  // 1. Verifica gatilho humano primeiro
  if (deveTransferirParaHumano(mensagemUsuario, palavrasTransferencia)) {
    return {
      transferirHumano: true,
      resposta: `Entendido! Pausei o atendimento automático na *${nomeLoja}* e já chamei um atendente humano para continuar com você agora mesmo.`,
      botoesSugeridos: [],
      diagnostico: {
        intencao: "TRANSFERENCIA_HUMANO",
        pecaDetectada: null,
        veiculoDetectado: null,
        anoDetectado: null,
        ladoDetectado: null,
        camposFaltantes: [],
        pecasEncontradasErp: pecasErp.length,
        statusValidacao: "TRANSFERENCIA_HUMANO",
      },
    };
  }

  // 2. Comprovante Pix ou foto da peça
  const parecePagamento = /\b(pix|comprovante|paguei|pago|transferi)\b/.test(
    textoNorm
  );
  const pareceFoto =
    /\b(foto|imagem|chassi|etiqueta|anexo)\b/.test(textoNorm) ||
    mensagemUsuario.includes("📷") ||
    mensagemUsuario.includes("📎");

  if (parecePagamento) {
    return {
      transferirHumano: false,
      resposta: `Comprovante/pagamento identificado! ✅ Validando a confirmação na *${nomeLoja}* para liberar o motoboy imediatamente. Se precisar informar o endereço de entrega da oficina, pode mandar aqui.`,
      botoesSugeridos: ["Confirmar entrega", "Falar no balcão"],
      diagnostico: {
        intencao: "CONFIRMACAO_PAGAMENTO",
        pecaDetectada: null,
        veiculoDetectado: null,
        anoDetectado: null,
        ladoDetectado: null,
        camposFaltantes: [],
        pecasEncontradasErp: pecasErp.length,
        statusValidacao: "PAGAMENTO_OU_FOTO",
      },
    };
  }

  if (pareceFoto) {
    return {
      transferirHumano: false,
      resposta: `Recebi a foto/referência! 📷 Nossa validação técnica conferiu o envio na *${nomeLoja}*. Deseja confirmar o pedido com pagamento via Pix ou na entrega?`,
      botoesSugeridos: ["Pix p/ Loja", "Pagar na Entrega", "Falar no balcão"],
      diagnostico: {
        intencao: "ENVIO_FOTO",
        pecaDetectada: null,
        veiculoDetectado: null,
        anoDetectado: null,
        ladoDetectado: null,
        camposFaltantes: [],
        pecasEncontradasErp: pecasErp.length,
        statusValidacao: "PAGAMENTO_OU_FOTO",
      },
    };
  }

  // 3. Extração de entidades automotivas
  const pecaEncontrada = CATALOGO_PECAS_CONHECIDAS.find((item) =>
    textoNorm.includes(item.termo)
  );
  const veiculoEncontrado = CATALOGO_VEICULOS_CONHECIDOS.find((v) => {
    if (v.termo.length <= 2) {
      return new RegExp(`\\b${v.termo}\\b`).test(textoNorm);
    }
    return textoNorm.includes(v.termo);
  });
  const matchAno = textoNorm.match(/\b(19[89]\d|20[0-3]\d)\b/);
  const anoDetectado = matchAno?.[1] ?? null;

  let ladoDetectado: string | null = null;
  if (/\b(esquerd[oa]|motorista|le)\b/.test(textoNorm)) {
    ladoDetectado = "Lado Esquerdo (Motorista)";
  } else if (/\b(direit[oa]|passageiro|ld)\b/.test(textoNorm)) {
    ladoDetectado = "Lado Direito (Passageiro)";
  } else if (/\b(dianteir[oa]|frente)\b/.test(textoNorm)) {
    ladoDetectado = "Dianteiro";
  } else if (/\b(traseir[oa]|tras)\b/.test(textoNorm)) {
    ladoDetectado = "Traseiro";
  }

  const camposFaltantes: string[] = [];
  if (!pecaEncontrada && pecasErp.length === 0) {
    camposFaltantes.push("Nome ou código OEM da peça");
  }
  if (!veiculoEncontrado) camposFaltantes.push("Modelo do veículo");
  if (!anoDetectado) camposFaltantes.push("Ano do veículo");
  if (pecaEncontrada?.exigeLado && !ladoDetectado) {
    camposFaltantes.push("Lado (Esquerdo ou Direito)");
  }

  // 4. Se encontrou peças reais no ERP, já entrega Top 3 validado!
  if (pecasErp.length > 0) {
    const linhasTop = pecasErp.slice(0, 3).map((p, idx) => {
      const cond =
        p.condicao === "NOVA_ORIGINAL"
          ? "Nova Original"
          : p.condicao === "USADA_CDV"
            ? "Usada CDV"
            : "Paralela";
      return `${idx + 1}️⃣ *${p.nome}* (${cond})\n   💰 ${formatarCentavosParaReal(p.precoCentavos)} • 🚚 ${formatarPrazoEntrega(p.prazoMinutos)} • 📦 ${p.estoqueDisponivel} un. (${p.nomeLoja})`;
    });

    const avisoExtra =
      camposFaltantes.length > 0
        ? `\n\n_Dica de validação:_ confirme também *${camposFaltantes.join(" e ")}* para garantir 100% de encaixe.`
        : "";

    return {
      transferirHumano: false,
      resposta: `Encontrei no estoque ERP da *${nomeLoja}*:\n\n${linhasTop.join("\n\n")}${avisoExtra}\n\nQual opção você quer separar agora?`,
      botoesSugeridos: ["Confirmar opção 1", "Conferir c/ foto", "Falar no balcão"],
      diagnostico: {
        intencao: "COTACAO_PECA",
        pecaDetectada: pecaEncontrada?.rotulo ?? pecasErp[0].nome,
        veiculoDetectado: veiculoEncontrado?.rotulo ?? null,
        anoDetectado,
        ladoDetectado,
        camposFaltantes,
        pecasEncontradasErp: pecasErp.length,
        statusValidacao: "COMPLETA_COM_ESTOQUE",
      },
    };
  }

  // 5. Saudação simples sem peça
  const ehSaudacao =
    /^(ola|oi|opa|eai|e ai|bom dia|boa tarde|boa noite|tudo bem|al[oô])\b/.test(
      textoNorm
    ) && !pecaEncontrada;

  if (ehSaudacao) {
    const sufixoInstrucao = instrucoesExtras?.trim()
      ? `\n_${instrucoesExtras.trim().slice(0, 120)}_`
      : "";
    return {
      transferirHumano: false,
      resposta: `Olá! 👋 Bem-vindo ao atendimento inteligente da *${nomeLoja}*.\n\nMe informe qual *peça* você precisa, o *veículo/ano* (ou código OEM) que já valido o estoque e os melhores preços pra você!${sufixoInstrucao}`,
      botoesSugeridos: ["Cotar peça agora", "Enviar foto", "Falar no balcão"],
      diagnostico: {
        intencao: "SAUDACAO",
        pecaDetectada: null,
        veiculoDetectado: null,
        anoDetectado: null,
        ladoDetectado: null,
        camposFaltantes: ["Peça", "Modelo do veículo", "Ano"],
        pecasEncontradasErp: 0,
        statusValidacao: "PRECISA_DADOS",
      },
    };
  }

  // 6. Peça detectada mas faltam detalhes técnicos
  if (pecaEncontrada && camposFaltantes.length > 0) {
    const resumoParcial = [
      pecaEncontrada.rotulo,
      ladoDetectado,
      veiculoEncontrado?.rotulo,
      anoDetectado,
    ]
      .filter(Boolean)
      .join(" • ");

    return {
      transferirHumano: false,
      resposta: `Anotei *${resumoParcial}*! 🔍\n\nPara validar a compatibilidade exata na *${nomeLoja}* sem erro de aplicação, me confirme por favor:\n• ${camposFaltantes.join("\n• ")}`,
      botoesSugeridos: ["Enviar foto/chassi", "Falar no balcão"],
      diagnostico: {
        intencao: "COTACAO_PECA",
        pecaDetectada: pecaEncontrada.rotulo,
        veiculoDetectado: veiculoEncontrado?.rotulo ?? null,
        anoDetectado,
        ladoDetectado,
        camposFaltantes,
        pecasEncontradasErp: 0,
        statusValidacao: "PRECISA_DADOS",
      },
    };
  }

  // 7. Pedido completo validado (peça + carro + ano [+ lado]), mas sem saldo no ERP local ainda
  if (pecaEncontrada) {
    const resumoCompleto = [
      pecaEncontrada.rotulo,
      ladoDetectado,
      veiculoEncontrado?.rotulo,
      anoDetectado,
    ]
      .filter(Boolean)
      .join(" • ");

    return {
      transferirHumano: false,
      resposta: `Pedido validado com sucesso! ✅\n*${resumoCompleto}*\n\nAinda não há saldo direto no ERP para esse item, então vou acionar nossas autopeças e CDVs parceiros da *${nomeLoja}*. Você tem preferência de condição?`,
      botoesSugeridos: ["Nova Original", "Paralela", "Usada CDV"],
      diagnostico: {
        intencao: "COTACAO_PECA",
        pecaDetectada: pecaEncontrada.rotulo,
        veiculoDetectado: veiculoEncontrado?.rotulo ?? null,
        anoDetectado,
        ladoDetectado,
        camposFaltantes: [],
        pecasEncontradasErp: 0,
        statusValidacao: "COMPLETA_SOB_CONSULTA",
      },
    };
  }

  // 8. Dúvida geral fora dos padrões
  return {
    transferirHumano: false,
    resposta: `Recebi sua mensagem na *${nomeLoja}*! Para eu consultar o estoque automaticamente, informe o *nome da peça*, *carro e ano* (ex.: _Farol direito Onix 2021_) ou digite *atendente* para falar com o balcão.`,
    botoesSugeridos: ["Cotar peça", "Falar no balcão"],
    diagnostico: {
      intencao: "DUVIDA_GERAL",
      pecaDetectada: null,
      veiculoDetectado: veiculoEncontrado?.rotulo ?? null,
      anoDetectado,
      ladoDetectado,
      camposFaltantes,
      pecasEncontradasErp: 0,
      statusValidacao: "PRECISA_DADOS",
    },
  };
}
