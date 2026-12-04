import { z } from "zod";

export const LIMITE_BOTOES_META = 3;
export const LIMITE_CARACTERES_BOTAO_META = 20;

export interface FluxoInternoLojista {
  afiliadoId: string;
  nomeFluxo: string;
  consultarCatalogoAutomatico: boolean;
  exigirFotoOuChassi: boolean;
  mensagemVerificacaoPeca: string;
  mensagemPecaConfirmada: string;
  aceitarPix: boolean;
  aceitarNaEntrega: boolean;
  aceitarFaturado: boolean;
  exigirComprovantePix: boolean;
  mensagemSolicitacaoPagamento: string;
  mensagemInstrucoesPix: string;
  mensagemDespachoConfirmado: string;
  botoesRapidos: string[];
  ativo: boolean;
}

export const FLUXO_PADRAO_LOJISTA: Omit<FluxoInternoLojista, "afiliadoId"> = {
  nomeFluxo: "Fluxo Padrão de Balcão",
  consultarCatalogoAutomatico: true,
  exigirFotoOuChassi: false,
  mensagemVerificacaoPeca:
    "Olá! Recebemos sua consulta de {{peca}} ({{veiculo}}). Estamos conferindo no estoque agora.",
  mensagemPecaConfirmada:
    "Peça confirmada! {{peca}} ({{condicao}}) por {{preco}} • Entrega: {{prazo}}. Garantia de balcão inclusa.",
  aceitarPix: true,
  aceitarNaEntrega: true,
  aceitarFaturado: false,
  exigirComprovantePix: true,
  mensagemSolicitacaoPagamento:
    "Para liberar o pedido #{{pedido_id}}, escolha como prefere pagar direto para {{loja}}:",
  mensagemInstrucoesPix:
    "Chave Pix de {{loja}}: {{chave_pix}}. Valor: {{preco}}. Assim que pagar, envie o comprovante aqui para validarmos e liberar o motoboy!",
  mensagemDespachoConfirmado:
    "Pagamento validado! Pedido #{{pedido_id}} liberado para entrega em {{endereco_oficina}}.",
  botoesRapidos: ["Confirmar peça", "Pedir foto", "Falar c/ balcão"],
  ativo: true,
};

export const esquemaFluxoInternoLojista = z
  .object({
    afiliadoId: z.string().uuid("Selecione uma loja ou CDV."),
    nomeFluxo: z
      .string()
      .trim()
      .min(2, "Informe um nome para o fluxo.")
      .max(80, "Nome do fluxo muito longo."),
    consultarCatalogoAutomatico: z.boolean(),
    exigirFotoOuChassi: z.boolean(),
    mensagemVerificacaoPeca: z
      .string()
      .trim()
      .min(10, "A mensagem de verificação de peça precisa ter ao menos 10 caracteres.")
      .max(800),
    mensagemPecaConfirmada: z
      .string()
      .trim()
      .min(10, "A mensagem de peça confirmada precisa ter ao menos 10 caracteres.")
      .max(800),
    aceitarPix: z.boolean(),
    aceitarNaEntrega: z.boolean(),
    aceitarFaturado: z.boolean(),
    exigirComprovantePix: z.boolean(),
    mensagemSolicitacaoPagamento: z
      .string()
      .trim()
      .min(10, "A mensagem de pagamento precisa ter ao menos 10 caracteres.")
      .max(800),
    mensagemInstrucoesPix: z
      .string()
      .trim()
      .min(10, "As instruções de Pix precisam ter ao menos 10 caracteres.")
      .max(800),
    mensagemDespachoConfirmado: z
      .string()
      .trim()
      .min(10, "A mensagem de despacho precisa ter ao menos 10 caracteres.")
      .max(800),
    botoesRapidos: z
      .array(
        z
          .string()
          .trim()
          .min(1, "Botão não pode ficar vazio.")
          .max(
            LIMITE_CARACTERES_BOTAO_META,
            `Cada botão do WhatsApp (Meta) pode ter no máximo ${LIMITE_CARACTERES_BOTAO_META} caracteres.`
          )
      )
      .min(1, "Cadastre pelo menos 1 botão de resposta rápida.")
      .max(
        LIMITE_BOTOES_META,
        `A WhatsApp Cloud API permite no máximo ${LIMITE_BOTOES_META} botões por mensagem.`
      ),
    ativo: z.boolean(),
  })
  .superRefine((dados, contexto) => {
    if (!dados.aceitarPix && !dados.aceitarNaEntrega && !dados.aceitarFaturado) {
      contexto.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["aceitarPix"],
        message: "Ative pelo menos uma forma de pagamento (Pix, Na Entrega ou Faturado).",
      });
    }
  });

/**
 * Substitui variáveis de exemplo ({{peca}}, {{preco}}, etc.) para pré-visualização instantânea.
 */
export function renderizarPreviaMensagemFluxo(
  modelo: string,
  variaveis?: Partial<Record<string, string>>
): string {
  const mapa: Record<string, string> = {
    peca: variaveis?.peca ?? "Farol Direito Onix 2021",
    veiculo: variaveis?.veiculo ?? "Chevrolet Onix 2021",
    condicao: variaveis?.condicao ?? "Usada CDV",
    preco: variaveis?.preco ?? "R$ 320,00",
    prazo: variaveis?.prazo ?? "Hoje em 45 min",
    pedido_id: variaveis?.pedido_id ?? "1042",
    loja: variaveis?.loja ?? "AutoPeças Sul Criciúma",
    chave_pix: variaveis?.chave_pix ?? "financeiro@autopecassul.com.br",
    endereco_oficina:
      variaveis?.endereco_oficina ?? "Rua Henrique Lage, 420 — Criciúma/SC",
  };

  return modelo.replace(/\{\{(\w+)\}\}/g, (match, chave: string) => {
    return mapa[chave] ?? match;
  });
}
