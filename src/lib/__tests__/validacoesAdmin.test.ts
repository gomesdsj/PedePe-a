import { describe, expect, it } from "vitest";
import {
  dividirListaTexto,
  esquemaNovoAfiliado,
  inferirNomeRegiaoPorCidade,
  mascararChavePix,
} from "@/lib/admin/validacoesAdmin";

describe("validacoesAdmin", () => {
  it("normaliza telefone com DDD e aceita autopeça válida sem código CDV", () => {
    const resultado = esquemaNovoAfiliado.safeParse({
      nome: "AutoPeças Sul Criciúma",
      telefone: "(48) 99988-7766",
      cidade: "Criciúma",
      tiposPeca: ["NOVA_ORIGINAL", "PARALELA"],
      marcasTexto: "Chevrolet, Fiat",
      especialidadesTexto: "Funilaria, Faróis",
      statusPlano: "TRIAL",
    });

    expect(resultado.success).toBe(true);
    if (resultado.success) {
      expect(resultado.data.telefone).toBe("5548999887766");
    }
  });

  it("exige código CDV quando a loja informa venda de peças USADA_CDV", () => {
    const resultadoSemCdv = esquemaNovoAfiliado.safeParse({
      nome: "Desmanche Teste",
      telefone: "(51) 99911-2233",
      cidade: "Novo Hamburgo",
      tiposPeca: ["USADA_CDV"],
      codigoCdv: "",
      statusPlano: "TRIAL",
    });

    expect(resultadoSemCdv.success).toBe(false);

    const resultadoComCdv = esquemaNovoAfiliado.safeParse({
      nome: "Desmanche Teste",
      telefone: "(51) 99911-2233",
      cidade: "Novo Hamburgo",
      tiposPeca: ["USADA_CDV"],
      codigoCdv: "CDV-RS-0891",
      statusPlano: "TRIAL",
    });

    expect(resultadoComCdv.success).toBe(true);
  });

  it("infere corretamente as regiões das 3 cidades-piloto", () => {
    expect(inferirNomeRegiaoPorCidade("Criciúma")).toBe("Sul Catarinense");
    expect(inferirNomeRegiaoPorCidade("São Leopoldo")).toBe("Vale dos Sinos");
    expect(inferirNomeRegiaoPorCidade("Novo Hamburgo")).toBe("Vale dos Sinos");
  });

  it("divide listas de marcas/especialidades e mascara chave Pix (LGPD)", () => {
    expect(dividirListaTexto("Chevrolet, Fiat, Chevrolet", ["TODAS"])).toEqual([
      "Chevrolet",
      "Fiat",
    ]);
    expect(dividirListaTexto("   ", ["TODAS"])).toEqual(["TODAS"]);
    expect(mascararChavePix("financeiro@loja.com.br")).toBe("fin***.br");
    expect(mascararChavePix(null)).toBe("Não informada");
  });
});
