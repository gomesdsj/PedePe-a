import { describe, expect, it } from "vitest";
import {
  DEFINICAO_FLUXO_BOT_PADRAO,
  MODELOS_FLUXO_BOT,
  avancarEtapaFluxoBot,
  esquemaDefinicaoFluxoBot,
  obterMensagemInicialFluxoBot,
} from "@/lib/fluxos/motorFluxoBot";

describe("motorFluxoBot", () => {
  it("valida todos os 3 modelos prontos contra o schema oficial (limites Meta)", () => {
    for (const modelo of MODELOS_FLUXO_BOT) {
      const resultado = esquemaDefinicaoFluxoBot.safeParse(modelo.definicao);
      expect(resultado.success).toBe(true);
    }
  });

  it("executa o fluxo completo Peça -> Pagamento -> Pix -> Comprovante -> Motoboy", () => {
    const inicio = obterMensagemInicialFluxoBot(DEFINICAO_FLUXO_BOT_PADRAO, {
      loja: "AutoPeças Criciúma",
    });
    expect(inicio.etapa.id).toBe("etapa-verificacao");
    expect(inicio.texto).toContain("AutoPeças Criciúma");
    expect(inicio.botoes).toContain("Confirmar peça");

    // Passo 1: Clica em Confirmar peça -> vai para Pagamento
    const passoPag = avancarEtapaFluxoBot(
      DEFINICAO_FLUXO_BOT_PADRAO,
      inicio.etapa.id,
      "Confirmar peça",
      { loja: "AutoPeças Criciúma" }
    );
    expect(passoPag.proximaEtapa?.id).toBe("etapa-pagamento");
    expect(passoPag.botoesProximos).toContain("Pix p/ Loja");

    // Passo 2: Clica em Pix p/ Loja -> vai para Instrução Pix
    const passoPix = avancarEtapaFluxoBot(
      DEFINICAO_FLUXO_BOT_PADRAO,
      passoPag.proximaEtapa!.id,
      "Pix p/ Loja",
      { loja: "AutoPeças Criciúma", chave_pix: "pix@loja.com" }
    );
    expect(passoPix.proximaEtapa?.id).toBe("etapa-pix");
    expect(passoPix.mensagemBotRenderizada).toContain("pix@loja.com");

    // Passo 3: Envia texto livre simulando comprovante Pix -> avança automaticamente para Despacho
    const passoDespacho = avancarEtapaFluxoBot(
      DEFINICAO_FLUXO_BOT_PADRAO,
      passoPix.proximaEtapa!.id,
      "Comprovante Pix pago",
      { loja: "AutoPeças Criciúma" }
    );
    expect(passoDespacho.proximaEtapa?.id).toBe("etapa-despacho");
    expect(passoDespacho.fluxoEncerrado).toBe(true);
  });

  it("rejeita botão com mais de 20 caracteres ou destino inexistente", () => {
    const invalidoDestino = esquemaDefinicaoFluxoBot.safeParse({
      ...DEFINICAO_FLUXO_BOT_PADRAO,
      etapas: [
        {
          ...DEFINICAO_FLUXO_BOT_PADRAO.etapas[0],
          botoes: [
            {
              id: "b-errado",
              rotulo: "Confirmar",
              proximaEtapaId: "etapa-que-nao-existe",
            },
          ],
        },
      ],
    });
    expect(invalidoDestino.success).toBe(false);

    const invalidoTamanho = esquemaDefinicaoFluxoBot.safeParse({
      ...DEFINICAO_FLUXO_BOT_PADRAO,
      etapas: [
        {
          ...DEFINICAO_FLUXO_BOT_PADRAO.etapas[0],
          botoes: [
            {
              id: "b-grande",
              rotulo: "Texto de botão maior que 20 chars",
              proximaEtapaId: null,
            },
          ],
        },
      ],
    });
    expect(invalidoTamanho.success).toBe(false);
  });
});
