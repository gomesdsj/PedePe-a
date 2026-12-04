import { describe, expect, it } from "vitest";
import {
  MODELO_CSV_ESTOQUE,
  analisarCsvEstoque,
} from "@/lib/estoque/importadorCsv";
import {
  criptografarSegredoApi,
  descriptografarSegredoApi,
  gerarChaveEntradaEstoque,
  gerarHashChaveApi,
} from "@/lib/seguranca/criptografiaSegredos";
import {
  ipEhPrivadoOuReservado,
  validarSintaxeUrlExternaSegura,
} from "@/lib/seguranca/protecaoSsrf";

describe("importadorCsv", () => {
  it("importa corretamente o modelo CSV oficial brasileiro separado por ponto e vírgula", () => {
    const resultado = analisarCsvEstoque(MODELO_CSV_ESTOQUE);
    expect(resultado.errosLinha).toHaveLength(0);
    expect(resultado.itensValidos).toHaveLength(3);
    expect(resultado.itensValidos[0]).toMatchObject({
      skuExterno: "SKU-001",
      nome: "Farol Direito Onix 2021",
      codigoOem: "52165214",
      marcaCarro: "Chevrolet",
      condicao: "PARALELA",
      precoCentavos: 41000,
      prazoEntregaMinutos: 45,
      emEstoque: true,
    });
    expect(resultado.itensValidos[1].precoCentavos).toBe(16590);
    expect(resultado.itensValidos[2].condicao).toBe("USADA_CDV");
  });

  it("aceita CSV com vírgula, sinônimos amigáveis e reporta erro apenas nas linhas inválidas", () => {
    const csv = [
      "\uFEFFpeca,valor,tipo,estoque",
      "Amortecedor Dianteiro Corsa,R$ 245,50,original,sim".replace(
        "R$ 245,50",
        '"R$ 245,50"'
      ),
      "Porta Traseira Gol,invalido,cdv,sim",
      "Retrovisor Uno,120,usada,nao",
    ].join("\n");

    const resultado = analisarCsvEstoque(csv);
    expect(resultado.itensValidos).toHaveLength(2);
    expect(resultado.itensValidos[0].precoCentavos).toBe(24550);
    expect(resultado.itensValidos[0].condicao).toBe("NOVA_ORIGINAL");
    expect(resultado.itensValidos[1].condicao).toBe("USADA_CDV");
    expect(resultado.itensValidos[1].emEstoque).toBe(false);
    expect(resultado.errosLinha).toHaveLength(1);
    expect(resultado.errosLinha[0].linha).toBe(3);
  });
});

describe("criptografiaSegredos (AES-256-GCM e Chave Push)", () => {
  const chaveTeste = "chave-secreta-teste-pedepeca-32-bytes-ok";

  it("criptografa e descriptografa credenciais com IV único por chamada", () => {
    const segredoOriginal = "tok_live_erp_bling_987654321";
    const cifra1 = criptografarSegredoApi(segredoOriginal, chaveTeste);
    const cifra2 = criptografarSegredoApi(segredoOriginal, chaveTeste);

    expect(cifra1).not.toBe(cifra2);
    expect(cifra1.startsWith("v1:")).toBe(true);
    expect(descriptografarSegredoApi(cifra1, chaveTeste)).toBe(segredoOriginal);
    expect(descriptografarSegredoApi(cifra2, chaveTeste)).toBe(segredoOriginal);
  });

  it("rejeita cifra adulterada (integridade GCM)", () => {
    const cifra = criptografarSegredoApi("segredo-real", chaveTeste);
    const adulterada = `${cifra.slice(0, -2)}AA`;
    expect(() => descriptografarSegredoApi(adulterada, chaveTeste)).toThrow();
  });

  it("gera chave Push com prefixo pp_live_ e hash SHA-256 consistente", () => {
    const gerada = gerarChaveEntradaEstoque();
    expect(gerada.chaveCompletaExibirUmaVez.startsWith("pp_live_")).toBe(true);
    expect(gerada.hashSha256).toBe(
      gerarHashChaveApi(gerada.chaveCompletaExibirUmaVez)
    );
    expect(gerada.prefixoExibicao.startsWith("pp_live_")).toBe(true);
  });
});

describe("protecaoSsrf", () => {
  it("bloqueia HTTP puro, localhost, metadata AWS/GCP e IPs privados", () => {
    expect(
      validarSintaxeUrlExternaSegura("http://api.loja.com.br/estoque").valida
    ).toBe(false);
    expect(
      validarSintaxeUrlExternaSegura("https://localhost:3000/api").valida
    ).toBe(false);
    expect(
      validarSintaxeUrlExternaSegura("https://127.0.0.1/estoque").valida
    ).toBe(false);
    expect(
      validarSintaxeUrlExternaSegura("https://169.254.169.254/latest/meta-data")
        .valida
    ).toBe(false);
    expect(
      validarSintaxeUrlExternaSegura("https://192.168.1.50/estoque").valida
    ).toBe(false);
    expect(ipEhPrivadoOuReservado("10.0.0.1")).toBe(true);
    expect(ipEhPrivadoOuReservado("::1")).toBe(true);
    expect(ipEhPrivadoOuReservado("8.8.8.8")).toBe(false);
  });

  it("permite endpoints HTTPS externos válidos", () => {
    const checagem = validarSintaxeUrlExternaSegura(
      "https://api.autopecassul.com.br/v1/estoque"
    );
    expect(checagem.valida).toBe(true);
  });
});
