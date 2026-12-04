import { describe, expect, it } from "vitest";
import {
  FLUXO_PADRAO_LOJISTA,
  esquemaFluxoInternoLojista,
  renderizarPreviaMensagemFluxo,
} from "@/lib/fluxos/validacoesFluxoLojista";

const UUID_LOJA_TESTE = "11111111-1111-4111-8111-111111111111";

describe("validacoesFluxoLojista", () => {
  it("aceita o fluxo padrão do lojista dentro dos limites da Meta Cloud API", () => {
    const resultado = esquemaFluxoInternoLojista.safeParse({
      afiliadoId: UUID_LOJA_TESTE,
      ...FLUXO_PADRAO_LOJISTA,
    });

    expect(resultado.success).toBe(true);
  });

  it("rejeita botão com mais de 20 caracteres ou mais de 3 botões (regra Meta)", () => {
    const botaoGrande = esquemaFluxoInternoLojista.safeParse({
      afiliadoId: UUID_LOJA_TESTE,
      ...FLUXO_PADRAO_LOJISTA,
      botoesRapidos: ["Este texto ultrapassa vinte caracteres"],
    });
    expect(botaoGrande.success).toBe(false);

    const quatroBotoes = esquemaFluxoInternoLojista.safeParse({
      afiliadoId: UUID_LOJA_TESTE,
      ...FLUXO_PADRAO_LOJISTA,
      botoesRapidos: ["Btn 1", "Btn 2", "Btn 3", "Btn 4"],
    });
    expect(quatroBotoes.success).toBe(false);
  });

  it("exige pelo menos uma forma de pagamento ativa", () => {
    const semPagamento = esquemaFluxoInternoLojista.safeParse({
      afiliadoId: UUID_LOJA_TESTE,
      ...FLUXO_PADRAO_LOJISTA,
      aceitarPix: false,
      aceitarNaEntrega: false,
      aceitarFaturado: false,
    });
    expect(semPagamento.success).toBe(false);
  });

  it("substitui variáveis de prévia corretamente", () => {
    const previa = renderizarPreviaMensagemFluxo(
      "Pedido #{{pedido_id}} de {{peca}} na {{loja}} por {{preco}}",
      { loja: "CDV Próspera", preco: "R$ 290,00" }
    );
    expect(previa).toBe(
      "Pedido #1042 de Farol Direito Onix 2021 na CDV Próspera por R$ 290,00"
    );
  });
});
