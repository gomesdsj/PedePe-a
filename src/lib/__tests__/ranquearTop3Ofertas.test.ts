import { describe, expect, it } from "vitest";
import { ranquearTop3Ofertas } from "@/lib/ranking/ranquearTop3Ofertas";
import {
  extrairPrecoCentavosDeTexto,
  formatarCentavosParaReal,
  formatarPrazoEntrega,
} from "@/lib/utilitarios/moeda";
import {
  mascararTelefoneParaLog,
  normalizarTelefoneBrasil,
} from "@/lib/utilitarios/telefone";
import type { OfertaCandidata } from "@/types/dominio";

const OFERTAS_EXEMPLO: OfertaCandidata[] = [
  {
    id: "of-1",
    afiliadoId: "af-1",
    nomeAfiliado: "CDV Central Criciúma",
    ehDesmancheCdv: true,
    condicao: "USADA_CDV",
    precoCentavos: 32000, // R$ 320,00
    prazoEntregaMinutos: 45,
    notaAfiliado: 4.9,
  },
  {
    id: "of-2",
    afiliadoId: "af-2",
    nomeAfiliado: "AutoPeças Rápida",
    ehDesmancheCdv: false,
    condicao: "PARALELA",
    precoCentavos: 41000, // R$ 410,00
    prazoEntregaMinutos: 30,
    notaAfiliado: 5.0,
  },
  {
    id: "of-3",
    afiliadoId: "af-3",
    nomeAfiliado: "Concessionária Sul",
    ehDesmancheCdv: false,
    condicao: "NOVA_ORIGINAL",
    precoCentavos: 78000, // R$ 780,00
    prazoEntregaMinutos: 1440,
    notaAfiliado: 4.8,
  },
];

describe("ranquearTop3Ofertas", () => {
  it("aplica peso 60% menor preço + 40% menor prazo e oculta nome real no rótulo anônimo (D2)", () => {
    const top3 = ranquearTop3Ofertas(OFERTAS_EXEMPLO, "QUALQUER", {
      titulo: "Farol Onix Novo",
      precoCentavos: 45000,
      prazoEntregaMinutos: 2880,
      urlAfiliado: "https://mercadolivre.com/sec/exemplo",
    });

    expect(top3).toHaveLength(3);
    expect(top3[0].ofertaId).toBe("of-1"); // melhor equilíbrio preço + entrega hoje
    expect(top3[1].ofertaId).toBe("of-2");
    expect(top3[2].ofertaId).toBe("of-3");

    // Proteção D2: rótulo anônimo não vaza o nome da loja
    expect(top3[0].rotuloAnonimoLoja).toBe("Desmanche CDV Credenciado");
    expect(top3[0].nomeRealLoja).toBe("CDV Central Criciúma");

    // Não deve canibalizar quando já existem 3 ofertas locais
    expect(top3.some((o) => o.origem === "MERCADO_LIVRE_FALLBACK")).toBe(false);
  });

  it("completa com Fallback Mercado Livre quando há menos de 3 ofertas locais e aceita peça nova", () => {
    const top3 = ranquearTop3Ofertas(OFERTAS_EXEMPLO.slice(0, 2), "QUALQUER", {
      titulo: "Farol Onix Novo",
      precoCentavos: 48900,
      prazoEntregaMinutos: 2880,
      urlAfiliado: "https://mercadolivre.com/sec/exemplo",
    });

    expect(top3).toHaveLength(3);
    expect(top3[2].origem).toBe("MERCADO_LIVRE_FALLBACK");
    expect(top3[2].posicaoRanking).toBe(3);
    expect(top3[2].urlExterna).toBe("https://mercadolivre.com/sec/exemplo");
  });

  it("NÃO adiciona Fallback Mercado Livre quando a oficina pediu apenas USADA_CDV", () => {
    const top3 = ranquearTop3Ofertas([OFERTAS_EXEMPLO[0]], "USADA_CDV", {
      titulo: "Farol Onix Novo",
      precoCentavos: 48900,
      prazoEntregaMinutos: 2880,
      urlAfiliado: "https://mercadolivre.com/sec/exemplo",
    });

    expect(top3).toHaveLength(1);
    expect(top3[0].origem).toBe("AFILIADO_LOCAL");
  });
});

describe("utilitários de moeda, prazo e telefone", () => {
  it("converte textos reais de balcão para centavos inteiros", () => {
    expect(extrairPrecoCentavosDeTexto("320")).toBe(32000);
    expect(extrairPrecoCentavosDeTexto("R$ 320,50 40min")).toBe(32050);
    expect(extrairPrecoCentavosDeTexto("1.250,00 hoje")).toBe(125000);
    expect(extrairPrecoCentavosDeTexto("não tenho")).toBeNull();
  });

  it("formata moeda e prazo em pt-BR", () => {
    expect(formatarCentavosParaReal(32050)).toContain("320,50");
    expect(formatarPrazoEntrega(45)).toBe("Hoje em 45 min");
    expect(formatarPrazoEntrega(90)).toBe("Hoje em 1h30");
    expect(formatarPrazoEntrega(1440)).toBe("Em 1 dia útil");
  });

  it("normaliza e mascara telefones conforme E.164 e LGPD", () => {
    expect(normalizarTelefoneBrasil("(48) 99988-7766")).toBe("5548999887766");
    expect(mascararTelefoneParaLog("5548999887766")).toBe("5548****7766");
  });
});
