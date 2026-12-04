import { describe, expect, it } from "vitest";
import {
  esquemaAlternarModoAtendimento,
  esquemaEnviarMensagemAtendente,
  formatarTelefoneLegivel,
} from "@/lib/whatsapp/tiposAtendimento";

describe("tiposAtendimento", () => {
  it("normaliza telefone e valida mensagem de atendente humano", () => {
    const ok = esquemaEnviarMensagemAtendente.safeParse({
      telefone: "(48) 99911-2233",
      texto: "Comprovante Pix confirmado! Motoboy saindo agora.",
    });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.telefone).toBe("5548999112233");
    }

    const vazia = esquemaEnviarMensagemAtendente.safeParse({
      telefone: "5548999112233",
      texto: "   ",
    });
    expect(vazia.success).toBe(false);
  });

  it("valida alternância entre Bot Automático e Atendimento Humano", () => {
    const assumir = esquemaAlternarModoAtendimento.safeParse({
      telefone: "5551998445566",
      assumirHumano: true,
    });
    expect(assumir.success).toBe(true);

    const telefoneInvalido = esquemaAlternarModoAtendimento.safeParse({
      telefone: "123",
      assumirHumano: false,
    });
    expect(telefoneInvalido.success).toBe(false);
  });

  it("formata telefones E.164 brasileiros para leitura fácil no painel", () => {
    expect(formatarTelefoneLegivel("5548999112233")).toBe(
      "+55 (48) 99911-2233"
    );
    expect(formatarTelefoneLegivel("555133224455")).toBe(
      "+55 (51) 3322-4455"
    );
  });
});
