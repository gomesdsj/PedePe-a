import { z } from "zod";
import {
  LIMITE_BOTOES_META,
  LIMITE_CARACTERES_BOTAO_META,
  renderizarPreviaMensagemFluxo,
} from "@/lib/fluxos/validacoesFluxoLojista";

export type TipoEtapaBot =
  | "SAUDACAO_PECA"
  | "CONFERENCIA_FOTO"
  | "CONFIRMACAO_OFERTA"
  | "ESCOLHA_PAGAMENTO"
  | "INSTRUCAO_PIX"
  | "LIBERACAO_DESPACHO"
  | "ATENDENTE_HUMANO";

export interface OpcaoBotaoEtapa {
  id: string;
  rotulo: string;
  proximaEtapaId: string | null;
}

export interface EtapaFluxoBot {
  id: string;
  titulo: string;
  tipo: TipoEtapaBot;
  mensagem: string;
  aguardarEntradaLivre: boolean;
  dicaEntradaLivre?: string;
  proximaEtapaAutomaticaId: string | null;
  botoes: OpcaoBotaoEtapa[];
}

export interface DefinicaoFluxoBot {
  versao: 1;
  etapaInicialId: string;
  etapas: EtapaFluxoBot[];
}

export interface ModeloProntoFluxoBot {
  id: string;
  nome: string;
  descricaoCurta: string;
  publico: string;
  definicao: DefinicaoFluxoBot;
}

export const METADADOS_TIPO_ETAPA: Record<
  TipoEtapaBot,
  { rotulo: string; corBadge: string; descricao: string }
> = {
  SAUDACAO_PECA: {
    rotulo: "Verificar Peça",
    corBadge: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    descricao: "Recebe o pedido e checa disponibilidade",
  },
  CONFERENCIA_FOTO: {
    rotulo: "Foto / Chassi",
    corBadge: "bg-sky-500/15 text-sky-300 border-sky-500/30",
    descricao: "Pede foto da peça antiga ou número do chassi",
  },
  CONFIRMACAO_OFERTA: {
    rotulo: "Confirmar Oferta",
    corBadge: "bg-teal-500/15 text-teal-200 border-teal-500/30",
    descricao: "Mostra preço, condição, garantia e prazo",
  },
  ESCOLHA_PAGAMENTO: {
    rotulo: "Pagamento",
    corBadge: "bg-amber-400/15 text-amber-200 border-amber-400/30",
    descricao: "Cliente escolhe Pix, Na Entrega ou Faturado",
  },
  INSTRUCAO_PIX: {
    rotulo: "Pix + Comprovante",
    corBadge: "bg-violet-500/15 text-violet-200 border-violet-500/30",
    descricao: "Envia chave Pix e aguarda comprovante",
  },
  LIBERACAO_DESPACHO: {
    rotulo: "Liberar Motoboy",
    corBadge: "bg-emerald-500/20 text-emerald-200 border-emerald-400/40",
    descricao: "Confirma pedido e avisa saída para entrega",
  },
  ATENDENTE_HUMANO: {
    rotulo: "Falar no Balcão",
    corBadge: "bg-slate-500/20 text-slate-200 border-slate-400/30",
    descricao: "Transfere a conversa para um vendedor humano",
  },
};

export const VARIAVEIS_DISPONIVEIS_BOT = [
  { rotulo: "+ Peça", token: "{{peca}}" },
  { rotulo: "+ Veículo", token: "{{veiculo}}" },
  { rotulo: "+ Condição", token: "{{condicao}}" },
  { rotulo: "+ Preço", token: "{{preco}}" },
  { rotulo: "+ Prazo", token: "{{prazo}}" },
  { rotulo: "+ Pedido", token: "{{pedido_id}}" },
  { rotulo: "+ Loja", token: "{{loja}}" },
  { rotulo: "+ Chave Pix", token: "{{chave_pix}}" },
  { rotulo: "+ Endereço", token: "{{endereco_oficina}}" },
] as const;

export const MODELOS_FLUXO_BOT: ModeloProntoFluxoBot[] = [
  {
    id: "autopeca-rapida",
    nome: "Autopeça Rápida",
    descricaoCurta: "Confere peça → Escolhe pagamento → Pix/Entrega → Motoboy.",
    publico: "Ideal para autopeças de peças novas e paralelas",
    definicao: {
      versao: 1,
      etapaInicialId: "etapa-verificacao",
      etapas: [
        {
          id: "etapa-verificacao",
          titulo: "Verificação da Peça",
          tipo: "CONFIRMACAO_OFERTA",
          mensagem:
            "Olá! Aqui é da *{{loja}}*. Conferimos no estoque: temos *{{peca}}* ({{condicao}}) por *{{preco}}* • Entrega: *{{prazo}}*. Deseja confirmar esta peça?",
          aguardarEntradaLivre: false,
          proximaEtapaAutomaticaId: null,
          botoes: [
            {
              id: "b-conf-1",
              rotulo: "Confirmar peça",
              proximaEtapaId: "etapa-pagamento",
            },
            {
              id: "b-conf-2",
              rotulo: "Conferir c/ foto",
              proximaEtapaId: "etapa-foto",
            },
            {
              id: "b-conf-3",
              rotulo: "Falar no balcão",
              proximaEtapaId: "etapa-balcao",
            },
          ],
        },
        {
          id: "etapa-foto",
          titulo: "Conferência por Foto ou Chassi",
          tipo: "CONFERENCIA_FOTO",
          mensagem:
            "Sem problema! Envie aqui a *foto da peça antiga* ou o *número do chassi* para garantirmos 100% de compatibilidade antes de fechar.",
          aguardarEntradaLivre: true,
          dicaEntradaLivre: "Ex.: Foto enviada ou Chassi 9BG...",
          proximaEtapaAutomaticaId: "etapa-pagamento",
          botoes: [
            {
              id: "b-foto-1",
              rotulo: "Já conferi, seguir",
              proximaEtapaId: "etapa-pagamento",
            },
          ],
        },
        {
          id: "etapa-pagamento",
          titulo: "Escolha do Pagamento",
          tipo: "ESCOLHA_PAGAMENTO",
          mensagem:
            "Perfeito! Para liberar o pedido *#{{pedido_id}}* ({{preco}}), como prefere pagar direto para a *{{loja}}*?",
          aguardarEntradaLivre: false,
          proximaEtapaAutomaticaId: null,
          botoes: [
            {
              id: "b-pag-1",
              rotulo: "Pix p/ Loja",
              proximaEtapaId: "etapa-pix",
            },
            {
              id: "b-pag-2",
              rotulo: "Pagar na Entrega",
              proximaEtapaId: "etapa-despacho",
            },
            {
              id: "b-pag-3",
              rotulo: "Faturado",
              proximaEtapaId: "etapa-despacho",
            },
          ],
        },
        {
          id: "etapa-pix",
          titulo: "Validação de Pix e Comprovante",
          tipo: "INSTRUCAO_PIX",
          mensagem:
            "Chave Pix da *{{loja}}*: `{{chave_pix}}`\nValor: *{{preco}}*\n\nAssim que pagar, envie o *comprovante aqui* para validarmos e chamar o motoboy!",
          aguardarEntradaLivre: true,
          dicaEntradaLivre: "Envie 'Comprovante Pix pago' para testar",
          proximaEtapaAutomaticaId: "etapa-despacho",
          botoes: [
            {
              id: "b-pix-1",
              rotulo: "Enviei comprovante",
              proximaEtapaId: "etapa-despacho",
            },
            {
              id: "b-pix-2",
              rotulo: "Trocar pagamento",
              proximaEtapaId: "etapa-pagamento",
            },
          ],
        },
        {
          id: "etapa-despacho",
          titulo: "Pagamento Validado & Motoboy",
          tipo: "LIBERACAO_DESPACHO",
          mensagem:
            "✅ Pedido *#{{pedido_id}}* validado na *{{loja}}*!\nPeça: {{peca}}\nDestino: {{endereco_oficina}}\nPrevisão: *{{prazo}}*. Obrigado por comprar pelo PedePeça!",
          aguardarEntradaLivre: false,
          proximaEtapaAutomaticaId: null,
          botoes: [],
        },
        {
          id: "etapa-balcao",
          titulo: "Transferir para Balcão",
          tipo: "ATENDENTE_HUMANO",
          mensagem:
            "Certo! Já chamamos um vendedor do balcão da *{{loja}}* para tirar sua dúvida técnica sobre {{peca}}. Aguarde um instante.",
          aguardarEntradaLivre: false,
          proximaEtapaAutomaticaId: null,
          botoes: [
            {
              id: "b-bal-1",
              rotulo: "Voltar p/ pagamento",
              proximaEtapaId: "etapa-pagamento",
            },
          ],
        },
      ],
    },
  },
  {
    id: "desmanche-cdv",
    nome: "Desmanche CDV (Peça Usada)",
    descricaoCurta: "Valida foto/lado da peça primeiro → Garantia CDV → Pix → Envio.",
    publico: "Ideal para CDVs credenciados (evita devolução por lado/modelo errado)",
    definicao: {
      versao: 1,
      etapaInicialId: "cdv-conferencia",
      etapas: [
        {
          id: "cdv-conferencia",
          titulo: "Conferência Obrigatória de Peça Usada",
          tipo: "CONFERENCIA_FOTO",
          mensagem:
            "Olá! Aqui é do *{{loja}}* (CDV Credenciado). Temos *{{peca}}* original usada por *{{preco}}* ({{prazo}}). Antes de separar no pátio, confirme se o encaixe/lado está correto ou mande uma foto da peça antiga:",
          aguardarEntradaLivre: true,
          dicaEntradaLivre: "Digite ou simule envio da foto da peça",
          proximaEtapaAutomaticaId: "cdv-pagamento",
          botoes: [
            {
              id: "b-cdv-1",
              rotulo: "Peça conferida",
              proximaEtapaId: "cdv-pagamento",
            },
            {
              id: "b-cdv-2",
              rotulo: "Falar com pátio",
              proximaEtapaId: "cdv-balcao",
            },
          ],
        },
        {
          id: "cdv-pagamento",
          titulo: "Validação de Pagamento CDV",
          tipo: "ESCOLHA_PAGAMENTO",
          mensagem:
            "Peça separada com etiqueta de rastreabilidade Detran! Como prefere pagar o pedido *#{{pedido_id}}* ({{preco}})?",
          aguardarEntradaLivre: false,
          proximaEtapaAutomaticaId: null,
          botoes: [
            {
              id: "b-cdv-p1",
              rotulo: "Pix p/ CDV",
              proximaEtapaId: "cdv-pix",
            },
            {
              id: "b-cdv-p2",
              rotulo: "Pagar na Entrega",
              proximaEtapaId: "cdv-envio",
            },
          ],
        },
        {
          id: "cdv-pix",
          titulo: "Pix + Comprovante CDV",
          tipo: "INSTRUCAO_PIX",
          mensagem:
            "Chave Pix *{{loja}}*: `{{chave_pix}}` ({{preco}}). Envie o comprovante aqui para emitirmos a NF e liberar o motoboy.",
          aguardarEntradaLivre: true,
          dicaEntradaLivre: "Digite 'Comprovante enviado'",
          proximaEtapaAutomaticaId: "cdv-envio",
          botoes: [
            {
              id: "b-cdv-px1",
              rotulo: "Enviei comprovante",
              proximaEtapaId: "cdv-envio",
            },
          ],
        },
        {
          id: "cdv-envio",
          titulo: "NF Emitida & Saiu p/ Entrega",
          tipo: "LIBERACAO_DESPACHO",
          mensagem:
            "✅ Tudo certo! Pedido *#{{pedido_id}}* liberado com NF e procedência CDV para *{{endereco_oficina}}* ({{prazo}}).",
          aguardarEntradaLivre: false,
          proximaEtapaAutomaticaId: null,
          botoes: [],
        },
        {
          id: "cdv-balcao",
          titulo: "Atendimento de Pátio",
          tipo: "ATENDENTE_HUMANO",
          mensagem:
            "Um especialista do pátio do *{{loja}}* vai enviar fotos reais da peça {{peca}} para você agora mesmo.",
          aguardarEntradaLivre: false,
          proximaEtapaAutomaticaId: null,
          botoes: [
            {
              id: "b-cdv-b1",
              rotulo: "Aprovar e pagar",
              proximaEtapaId: "cdv-pagamento",
            },
          ],
        },
      ],
    },
  },
  {
    id: "balcao-expresso",
    nome: "Balcão Expresso (2 Passos)",
    descricaoCurta: "Ultra enxuto: confirma peça e já libera motoboy com pagamento na entrega.",
    publico: "Ideal para oficinas recorrentes da mesma cidade",
    definicao: {
      versao: 1,
      etapaInicialId: "exp-inicio",
      etapas: [
        {
          id: "exp-inicio",
          titulo: "Confirmação Direta",
          tipo: "SAUDACAO_PECA",
          mensagem:
            "Oi! *{{loja}}* confirmou *{{peca}}* ({{condicao}}) por *{{preco}}* com entrega *{{prazo}}*. Posso mandar o motoboy agora?",
          aguardarEntradaLivre: false,
          proximaEtapaAutomaticaId: null,
          botoes: [
            {
              id: "b-exp-1",
              rotulo: "Mandar (Na Entrega)",
              proximaEtapaId: "exp-fim",
            },
            {
              id: "b-exp-2",
              rotulo: "Quero pagar Pix",
              proximaEtapaId: "exp-pix",
            },
          ],
        },
        {
          id: "exp-pix",
          titulo: "Pix Rápido",
          tipo: "INSTRUCAO_PIX",
          mensagem:
            "Pix *{{loja}}*: `{{chave_pix}}` ({{preco}}). Mande o comprovante aqui e o motoboy já sai!",
          aguardarEntradaLivre: true,
          dicaEntradaLivre: "Digite 'Pago'",
          proximaEtapaAutomaticaId: "exp-fim",
          botoes: [
            {
              id: "b-exp-p1",
              rotulo: "Já paguei o Pix",
              proximaEtapaId: "exp-fim",
            },
          ],
        },
        {
          id: "exp-fim",
          titulo: "Motoboy a Caminho",
          tipo: "LIBERACAO_DESPACHO",
          mensagem:
            "🏍️ Pedido *#{{pedido_id}}* saindo da *{{loja}}* para *{{endereco_oficina}}* ({{prazo}})!",
          aguardarEntradaLivre: false,
          proximaEtapaAutomaticaId: null,
          botoes: [],
        },
      ],
    },
  },
];

export const DEFINICAO_FLUXO_BOT_PADRAO: DefinicaoFluxoBot =
  MODELOS_FLUXO_BOT[0].definicao;

const esquemaBotaoEtapa = z.object({
  id: z.string().min(1),
  rotulo: z
    .string()
    .trim()
    .min(1, "Todo botão precisa ter um texto.")
    .max(
      LIMITE_CARACTERES_BOTAO_META,
      `Botões do WhatsApp (Meta) aceitam no máximo ${LIMITE_CARACTERES_BOTAO_META} caracteres.`
    ),
  proximaEtapaId: z.string().nullable(),
});

const esquemaEtapaBot = z.object({
  id: z.string().min(1),
  titulo: z.string().trim().min(2, "Cada etapa precisa de um título.").max(80),
  tipo: z.enum([
    "SAUDACAO_PECA",
    "CONFERENCIA_FOTO",
    "CONFIRMACAO_OFERTA",
    "ESCOLHA_PAGAMENTO",
    "INSTRUCAO_PIX",
    "LIBERACAO_DESPACHO",
    "ATENDENTE_HUMANO",
  ]),
  mensagem: z
    .string()
    .trim()
    .min(5, "A mensagem da etapa precisa ter ao menos 5 caracteres.")
    .max(900, "Mensagem da etapa longa demais (máx. 900 caracteres)."),
  aguardarEntradaLivre: z.boolean(),
  dicaEntradaLivre: z.string().max(120).optional(),
  proximaEtapaAutomaticaId: z.string().nullable(),
  botoes: z
    .array(esquemaBotaoEtapa)
    .max(
      LIMITE_BOTOES_META,
      `Cada etapa do WhatsApp pode ter no máximo ${LIMITE_BOTOES_META} botões.`
    ),
});

export const esquemaDefinicaoFluxoBot = z
  .object({
    versao: z.literal(1),
    etapaInicialId: z.string().min(1),
    etapas: z
      .array(esquemaEtapaBot)
      .min(1, "O fluxo precisa ter pelo menos 1 etapa.")
      .max(12, "O mini fluxo pode ter no máximo 12 etapas para continuar simples."),
  })
  .superRefine((dados, contexto) => {
    const idsExistentes = new Set(dados.etapas.map((e) => e.id));
    if (!idsExistentes.has(dados.etapaInicialId)) {
      contexto.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["etapaInicialId"],
        message: "A etapa inicial precisa existir na lista de etapas.",
      });
    }
    for (const etapa of dados.etapas) {
      if (
        etapa.proximaEtapaAutomaticaId &&
        !idsExistentes.has(etapa.proximaEtapaAutomaticaId)
      ) {
        contexto.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["etapas"],
          message: `A etapa "${etapa.titulo}" aponta para um destino inexistente.`,
        });
      }
      for (const botao of etapa.botoes) {
        if (botao.proximaEtapaId && !idsExistentes.has(botao.proximaEtapaId)) {
          contexto.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["etapas"],
            message: `O botão "${botao.rotulo}" aponta para uma etapa que não existe.`,
          });
        }
      }
    }
  });

export interface ResultadoPassoBot {
  proximaEtapa: EtapaFluxoBot | null;
  mensagemBotRenderizada: string;
  botoesProximos: string[];
  fluxoEncerrado: boolean;
}

/**
 * Executa 1 transição real na máquina de estados configurada pelo lojista.
 * Funciona tanto no Simulador Ao Vivo quanto no futuro Webhook da Meta.
 */
export function avancarEtapaFluxoBot(
  definicao: DefinicaoFluxoBot,
  etapaAtualId: string,
  entradaUsuario: string,
  variaveis?: Partial<Record<string, string>>
): ResultadoPassoBot {
  const mapa = new Map(definicao.etapas.map((e) => [e.id, e]));
  const etapaAtual = mapa.get(etapaAtualId);

  if (!etapaAtual) {
    return {
      proximaEtapa: null,
      mensagemBotRenderizada:
        "Fluxo reiniciado. Clique em Reiniciar para testar novamente.",
      botoesProximos: [],
      fluxoEncerrado: true,
    };
  }

  const textoNormalizado = entradaUsuario.trim().toLowerCase();

  // 1. Verifica se clicou/digitou exatamente um dos botões da etapa atual
  const botaoEncontrado = etapaAtual.botoes.find(
    (b) => b.rotulo.trim().toLowerCase() === textoNormalizado
  );

  let proximoId: string | null = null;

  if (botaoEncontrado) {
    proximoId = botaoEncontrado.proximaEtapaId;
  } else if (
    etapaAtual.aguardarEntradaLivre &&
    etapaAtual.proximaEtapaAutomaticaId
  ) {
    // 2. Se a etapa espera texto/foto/comprovante, avança automaticamente para o destino
    proximoId = etapaAtual.proximaEtapaAutomaticaId;
  } else if (etapaAtual.botoes.length > 0) {
    // 3. Não entendeu: repete os botões da etapa atual educadamente
    return {
      proximaEtapa: etapaAtual,
      mensagemBotRenderizada:
        "Não entendi essa opção. Escolha um dos botões abaixo para continuar:",
      botoesProximos: etapaAtual.botoes.map((b) => b.rotulo),
      fluxoEncerrado: false,
    };
  }

  if (!proximoId) {
    return {
      proximaEtapa: null,
      mensagemBotRenderizada:
        "Atendimento concluído neste mini fluxo! Você pode reiniciar para testar outro caminho.",
      botoesProximos: [],
      fluxoEncerrado: true,
    };
  }

  const proximaEtapa = mapa.get(proximoId) ?? null;
  if (!proximaEtapa) {
    return {
      proximaEtapa: null,
      mensagemBotRenderizada: "Etapa de destino não encontrada.",
      botoesProximos: [],
      fluxoEncerrado: true,
    };
  }

  return {
    proximaEtapa,
    mensagemBotRenderizada: renderizarPreviaMensagemFluxo(
      proximaEtapa.mensagem,
      variaveis
    ),
    botoesProximos: proximaEtapa.botoes.map((b) => b.rotulo),
    fluxoEncerrado:
      proximaEtapa.botoes.length === 0 && !proximaEtapa.aguardarEntradaLivre,
  };
}

export function obterMensagemInicialFluxoBot(
  definicao: DefinicaoFluxoBot,
  variaveis?: Partial<Record<string, string>>
): { etapa: EtapaFluxoBot; texto: string; botoes: string[] } {
  const etapaInicial =
    definicao.etapas.find((e) => e.id === definicao.etapaInicialId) ??
    definicao.etapas[0];

  return {
    etapa: etapaInicial,
    texto: renderizarPreviaMensagemFluxo(etapaInicial.mensagem, variaveis),
    botoes: etapaInicial.botoes.map((b) => b.rotulo),
  };
}
