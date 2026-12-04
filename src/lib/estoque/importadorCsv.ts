import type { CondicaoPeca } from "@/types/dominio";
import { extrairPrecoCentavosDeTexto } from "@/lib/utilitarios/moeda";
import { normalizarTextoComparacao } from "@/lib/utilitarios/telefone";
import { validarUrlHttpsPublicaSintaxe } from "@/lib/seguranca/urlPublicaSintaxe";

export interface ItemPecaImportada {
  skuExterno: string | null;
  nome: string;
  codigoOem: string | null;
  marcaCarro: string | null;
  condicao: CondicaoPeca;
  precoCentavos: number;
  prazoEntregaMinutos: number;
  emEstoque: boolean;
  fotoUrl: string | null;
}

export interface ErroLinhaCsv {
  linha: number;
  motivo: string;
}

export interface ResultadoAnaliseCsv {
  itensValidos: ItemPecaImportada[];
  errosLinha: ErroLinhaCsv[];
}

export const MODELO_CSV_ESTOQUE = [
  "sku_externo;nome;codigo_oem;marca_carro;condicao;preco;prazo_minutos;em_estoque;foto_url",
  "SKU-001;Farol Direito Onix 2021;52165214;Chevrolet;PARALELA;410,00;45;sim;",
  "SKU-002;Pastilha Freio Dianteira Gol G6;5U0698151;Volkswagen;NOVA_ORIGINAL;165,90;30;sim;",
  "SKU-003;Para-choque Dianteiro HB20 2020;86511R1000;Hyundai;USADA_CDV;320,00;60;sim;",
].join("\n");

function normalizarCondicaoPeca(valorBruto: string): CondicaoPeca | null {
  const texto = normalizarTextoComparacao(valorBruto).replace(/[\s-]+/g, "_");
  if (!texto) return null;

  if (
    texto === "nova_original" ||
    texto === "original" ||
    texto === "nova" ||
    texto === "genuina"
  ) {
    return "NOVA_ORIGINAL";
  }
  if (
    texto === "paralela" ||
    texto === "reposicao" ||
    texto === "nova_paralela" ||
    texto === "similar"
  ) {
    return "PARALELA";
  }
  if (
    texto === "usada_cdv" ||
    texto === "usada" ||
    texto === "cdv" ||
    texto === "seminova" ||
    texto === "desmanche"
  ) {
    return "USADA_CDV";
  }
  return null;
}

function interpretarBooleanoEstoque(valorBruto: string): boolean {
  const texto = normalizarTextoComparacao(valorBruto);
  if (!texto) return true;
  if (["nao", "false", "0", "indisponivel", "sem", "n"].includes(texto)) {
    return false;
  }
  return true;
}

function dividirLinhaCsv(linha: string, separador: string): string[] {
  const colunas: string[] = [];
  let atual = "";
  let dentroAspas = false;

  for (let i = 0; i < linha.length; i++) {
    const caractere = linha[i];
    if (caractere === '"') {
      if (dentroAspas && linha[i + 1] === '"') {
        atual += '"';
        i++;
      } else {
        dentroAspas = !dentroAspas;
      }
    } else if (caractere === separador && !dentroAspas) {
      colunas.push(atual.trim());
      atual = "";
    } else {
      atual += caractere;
    }
  }

  colunas.push(atual.trim());
  return colunas;
}

/**
 * Faz leitura tolerante de arquivos CSV exportados do Excel brasileiro (;) ou padrão (,).
 * Converte preços em centavos inteiros e valida cada linha individualmente.
 */
export function analisarCsvEstoque(
  conteudoBruto: string,
  limiteLinhas = 1000
): ResultadoAnaliseCsv {
  const limpo = conteudoBruto.replace(/^\uFEFF/, "").trim();
  if (!limpo) {
    return {
      itensValidos: [],
      errosLinha: [{ linha: 1, motivo: "O arquivo CSV está vazio." }],
    };
  }

  const linhas = limpo
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (linhas.length < 2) {
    return {
      itensValidos: [],
      errosLinha: [
        {
          linha: 1,
          motivo:
            "O CSV precisa ter cabeçalho na linha 1 e pelo menos 1 peça na linha 2.",
        },
      ],
    };
  }

  const cabecalhoBruto = linhas[0];
  const separador =
    (cabecalhoBruto.match(/;/g)?.length ?? 0) >=
    (cabecalhoBruto.match(/,/g)?.length ?? 0)
      ? ";"
      : ",";

  const colunasCabecalho = dividirLinhaCsv(cabecalhoBruto, separador).map((c) =>
    normalizarTextoComparacao(c).replace(/[\s-]+/g, "_")
  );

  const encontrarIndice = (sinonimos: string[]): number =>
    colunasCabecalho.findIndex((col) => sinonimos.includes(col));

  const idxSku = encontrarIndice(["sku_externo", "sku", "codigo", "codigo_interno"]);
  const idxNome = encontrarIndice(["nome", "peca", "descricao", "produto", "titulo"]);
  const idxOem = encontrarIndice(["codigo_oem", "oem", "oem_code", "part_number"]);
  const idxMarca = encontrarIndice(["marca_carro", "marca", "montadora", "car_brand"]);
  const idxCondicao = encontrarIndice(["condicao", "tipo", "estado", "condition"]);
  const idxPreco = encontrarIndice(["preco", "valor", "preco_reais", "price"]);
  const idxPrazo = encontrarIndice([
    "prazo_minutos",
    "prazo",
    "entrega_minutos",
    "delivery_minutes",
  ]);
  const idxEstoque = encontrarIndice(["em_estoque", "estoque", "disponivel", "in_stock"]);
  const idxFoto = encontrarIndice(["foto_url", "foto", "imagem", "image_url", "url_foto"]);

  if (idxNome === -1 || idxPreco === -1) {
    return {
      itensValidos: [],
      errosLinha: [
        {
          linha: 1,
          motivo:
            "Cabeçalho inválido: as colunas 'nome' e 'preco' são obrigatórias. Baixe o modelo CSV pronto.",
        },
      ],
    };
  }

  const itensValidos: ItemPecaImportada[] = [];
  const errosLinha: ErroLinhaCsv[] = [];
  const totalAnalisar = Math.min(linhas.length - 1, limiteLinhas);

  if (linhas.length - 1 > limiteLinhas) {
    errosLinha.push({
      linha: limiteLinhas + 2,
      motivo: `Limite de ${limiteLinhas} peças por importação excedido. Divida o arquivo em lotes menores.`,
    });
  }

  for (let i = 1; i <= totalAnalisar; i++) {
    const numeroLinha = i + 1;
    const celulas = dividirLinhaCsv(linhas[i], separador);

    const nome = (celulas[idxNome] ?? "").trim();
    if (nome.length < 2) {
      errosLinha.push({
        linha: numeroLinha,
        motivo: "Nome da peça ausente ou curto demais.",
      });
      continue;
    }

    const precoBruto = celulas[idxPreco] ?? "";
    const precoCentavos = extrairPrecoCentavosDeTexto(precoBruto);
    if (!precoCentavos || precoCentavos > 100_000_000) {
      errosLinha.push({
        linha: numeroLinha,
        motivo: `Preço inválido ou acima do limite ("${precoBruto}"). Use ex.: 320,50.`,
      });
      continue;
    }

    const condicaoBruta = idxCondicao >= 0 ? (celulas[idxCondicao] ?? "") : "PARALELA";
    const condicao = normalizarCondicaoPeca(condicaoBruta || "PARALELA");
    if (!condicao) {
      errosLinha.push({
        linha: numeroLinha,
        motivo: `Condição inválida ("${condicaoBruta}"). Use NOVA_ORIGINAL, PARALELA ou USADA_CDV.`,
      });
      continue;
    }

    const prazoBruto = idxPrazo >= 0 ? (celulas[idxPrazo] ?? "") : "60";
    const prazoNumero = Number(prazoBruto.replace(/\D/g, "") || "60");
    const prazoEntregaMinutos =
      Number.isFinite(prazoNumero) && prazoNumero >= 0
        ? Math.min(prazoNumero, 43_200)
        : 60;

    const skuExterno =
      idxSku >= 0 && (celulas[idxSku] ?? "").trim().length > 0
        ? celulas[idxSku].trim()
        : null;
    const codigoOem =
      idxOem >= 0 && (celulas[idxOem] ?? "").trim().length > 0
        ? celulas[idxOem].trim()
        : null;
    const marcaCarro =
      idxMarca >= 0 && (celulas[idxMarca] ?? "").trim().length > 0
        ? celulas[idxMarca].trim()
        : null;
    const emEstoque =
      idxEstoque >= 0
        ? interpretarBooleanoEstoque(celulas[idxEstoque] ?? "sim")
        : true;
    const fotoBruta = idxFoto >= 0 ? (celulas[idxFoto] ?? "").trim() : "";
    const fotoUrl =
      fotoBruta.length > 0 &&
      fotoBruta.length <= 500 &&
      validarUrlHttpsPublicaSintaxe(fotoBruta).valida
        ? fotoBruta
        : null;

    itensValidos.push({
      skuExterno,
      nome,
      codigoOem,
      marcaCarro,
      condicao,
      precoCentavos,
      prazoEntregaMinutos,
      emEstoque,
      fotoUrl,
    });
  }

  return { itensValidos, errosLinha };
}
