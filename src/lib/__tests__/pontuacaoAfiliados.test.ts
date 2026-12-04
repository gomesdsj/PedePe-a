import { describe, expect, it } from "vitest";
import { selecionarAfiliadosPorPontuacao } from "@/lib/roteamento/pontuacaoAfiliados";
import type { Afiliado } from "@/types/dominio";

const AFILIADOS_BASE: Afiliado[] = [
  {
    id: "af-criciuma-chevrolet",
    nome: "AutoPeças Sul Criciúma",
    telefone: "5548999990001",
    cidade: "Criciúma",
    regiao: null,
    marcasAtendidas: ["Chevrolet", "Fiat"],
    tiposPeca: ["NOVA_ORIGINAL", "PARALELA"],
    especialidades: ["Funilaria", "Farois"],
    codigoCdv: null,
    chavePix: "pix@sul.com.br",
    tempoMedioRespostaMinutos: 8,
    notaAvaliacao: 4.9,
    statusPlano: "TRIAL",
    ativo: true,
  },
  {
    id: "af-criciuma-cdv",
    nome: "CDV Próspera Desmanche",
    telefone: "5548999990002",
    cidade: "Criciúma",
    regiao: null,
    marcasAtendidas: ["TODAS"],
    tiposPeca: ["USADA_CDV"],
    especialidades: ["GERAL"],
    codigoCdv: "CDV-SC-0142",
    chavePix: "pix@cdvprospera.com.br",
    tempoMedioRespostaMinutos: 12,
    notaAvaliacao: 4.8,
    statusPlano: "ACTIVE",
    ativo: true,
  },
  {
    id: "af-criciuma-inativo",
    nome: "Loja Pausada",
    telefone: "5548999990003",
    cidade: "Criciúma",
    regiao: null,
    marcasAtendidas: ["Chevrolet"],
    tiposPeca: ["USADA_CDV", "PARALELA"],
    especialidades: ["Farois"],
    codigoCdv: null,
    chavePix: null,
    tempoMedioRespostaMinutos: 5,
    notaAvaliacao: 5.0,
    statusPlano: "TRIAL",
    ativo: false,
  },
  {
    id: "af-sao-leopoldo",
    nome: "AutoPeças Sinos SL",
    telefone: "5551999990004",
    cidade: "São Leopoldo",
    regiao: null,
    marcasAtendidas: ["Volkswagen", "Chevrolet"],
    tiposPeca: ["NOVA_ORIGINAL", "PARALELA"],
    especialidades: ["GERAL"],
    codigoCdv: null,
    chavePix: null,
    tempoMedioRespostaMinutos: 9,
    notaAvaliacao: 4.7,
    statusPlano: "ACTIVE",
    ativo: true,
  },
  {
    id: "af-novo-hamburgo",
    nome: "CDV Hamburgo Velho",
    telefone: "5551999990005",
    cidade: "Novo Hamburgo",
    regiao: null,
    marcasAtendidas: ["TODAS"],
    tiposPeca: ["USADA_CDV", "PARALELA"],
    especialidades: ["Funilaria"],
    codigoCdv: "CDV-RS-0891",
    chavePix: null,
    tempoMedioRespostaMinutos: 15,
    notaAvaliacao: 4.9,
    statusPlano: "TRIAL",
    ativo: true,
  },
];

describe("selecionarAfiliadosPorPontuacao", () => {
  it("prioriza afiliados ativos da mesma cidade e marca, ignorando inativos", () => {
    const resultado = selecionarAfiliadosPorPontuacao(
      {
        cidadeOficina: "Criciúma",
        descricaoPeca: "Farol direito Onix 2021",
        marcaVeiculo: "Chevrolet",
        especialidade: "Farois",
        condicaoDesejada: "QUALQUER",
      },
      AFILIADOS_BASE
    );

    expect(resultado.map((r) => r.afiliado.id)).toEqual([
      "af-criciuma-chevrolet",
      "af-criciuma-cdv",
    ]);
    expect(resultado[0].pontuacaoAfinidade).toBeGreaterThan(
      resultado[1].pontuacaoAfinidade
    );
  });

  it("filtra estritamente por USADA_CDV quando oficina exige peça usada", () => {
    const resultado = selecionarAfiliadosPorPontuacao(
      {
        cidadeOficina: "Criciúma",
        descricaoPeca: "Porta dianteira esquerda Onix",
        marcaVeiculo: "Chevrolet",
        condicaoDesejada: "USADA_CDV",
      },
      AFILIADOS_BASE
    );

    expect(resultado).toHaveLength(1);
    expect(resultado[0].afiliado.id).toBe("af-criciuma-cdv");
  });

  it("aproveita vínculo regional do Vale dos Sinos entre São Leopoldo e Novo Hamburgo", () => {
    const resultado = selecionarAfiliadosPorPontuacao(
      {
        cidadeOficina: "São Leopoldo",
        descricaoPeca: "Para-choque dianteiro Gol 2019",
        marcaVeiculo: "Volkswagen",
        condicaoDesejada: "QUALQUER",
      },
      AFILIADOS_BASE
    );

    expect(resultado.map((r) => r.afiliado.id)).toEqual([
      "af-sao-leopoldo",
      "af-novo-hamburgo",
    ]);
    // Não deve incluir lojas de Criciúma (outra região)
    expect(resultado.some((r) => r.afiliado.cidade === "Criciúma")).toBe(false);
  });

  it("respeita o limite máximo de 5 afiliados mesmo se houver mais candidatos", () => {
    const muitosAfiliados: Afiliado[] = Array.from({ length: 10 }, (_, idx) => ({
      ...AFILIADOS_BASE[0],
      id: `af-${idx + 1}`,
      telefone: `55489999000${idx}`,
      tempoMedioRespostaMinutos: 5 + idx,
    }));

    const resultado = selecionarAfiliadosPorPontuacao(
      {
        cidadeOficina: "Criciúma",
        descricaoPeca: "Pastilha de freio",
        condicaoDesejada: "QUALQUER",
      },
      muitosAfiliados,
      8 // mesmo pedindo 8, o teto seguro é 5
    );

    expect(resultado).toHaveLength(5);
  });
});
