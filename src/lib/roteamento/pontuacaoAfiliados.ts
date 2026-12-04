import {
  type Afiliado,
  type AfiliadoPontuado,
  type CondicaoDesejada,
  type CondicaoPeca,
  type CriterioBuscaCotacao,
  REGIOES_CIDADES_PILOTO,
} from "@/types/dominio";
import { normalizarTextoComparacao } from "@/lib/utilitarios/telefone";

function inferirRegiao(cidade: string, regiaoInformada?: string | null): string {
  if (regiaoInformada && regiaoInformada.trim().length > 0) {
    return normalizarTextoComparacao(regiaoInformada);
  }
  const cidadeNormalizada = normalizarTextoComparacao(cidade);
  return REGIOES_CIDADES_PILOTO[cidadeNormalizada] ?? "";
}

function afiliadoAtendeCondicao(
  tiposPecaAfiliado: CondicaoPeca[],
  condicaoDesejada: CondicaoDesejada
): boolean {
  if (condicaoDesejada === "QUALQUER") {
    return tiposPecaAfiliado.length > 0;
  }

  if (condicaoDesejada === "NOVA_OU_PARALELA") {
    return (
      tiposPecaAfiliado.includes("NOVA_ORIGINAL") ||
      tiposPecaAfiliado.includes("PARALELA")
    );
  }

  return tiposPecaAfiliado.includes(condicaoDesejada);
}

/**
 * Seleciona de 3 a 5 afiliados ativos mais prováveis para responder a uma cotação.
 * Pontuação máxima: 100 pontos.
 *  - Localização: mesma cidade (+35) ou mesma região piloto (+20, ex.: São Leopoldo <-> Novo Hamburgo)
 *  - Condição da peça compatível: +25
 *  - Marca do veículo: específica (+20) ou TODAS (+10)
 *  - Especialidade: específica (+10) ou GERAL (+5)
 *  - Agilidade de resposta + Nota: até +10
 */
export function selecionarAfiliadosPorPontuacao(
  criterio: CriterioBuscaCotacao,
  afiliadosDisponiveis: Afiliado[],
  limiteMaximo = 5
): AfiliadoPontuado[] {
  const limiteSeguro = Math.max(1, Math.min(limiteMaximo, 5));
  const cidadeAlvo = normalizarTextoComparacao(criterio.cidadeOficina);
  const regiaoAlvo = inferirRegiao(
    criterio.cidadeOficina,
    criterio.regiaoOficina
  );
  const marcaAlvo = criterio.marcaVeiculo
    ? normalizarTextoComparacao(criterio.marcaVeiculo)
    : "";
  const especialidadeAlvo = criterio.especialidade
    ? normalizarTextoComparacao(criterio.especialidade)
    : "";

  const candidatosPontuados: AfiliadoPontuado[] = [];

  for (const afiliado of afiliadosDisponiveis) {
    // 1. Filtros eliminatórios obrigatórios
    if (!afiliado.ativo) continue;
    if (afiliado.statusPlano === "CANCELED" || afiliado.statusPlano === "PAUSED") {
      continue;
    }
    if (!afiliadoAtendeCondicao(afiliado.tiposPeca, criterio.condicaoDesejada)) {
      continue;
    }

    let pontuacao = 0;
    const motivos: string[] = [];

    // 2. Localização (máx. 35 pts)
    const cidadeAfiliado = normalizarTextoComparacao(afiliado.cidade);
    const regiaoAfiliado = inferirRegiao(afiliado.cidade, afiliado.regiao);

    if (cidadeAfiliado === cidadeAlvo) {
      pontuacao += 35;
      motivos.push("Mesma cidade (+35)");
    } else if (regiaoAlvo && regiaoAfiliado === regiaoAlvo) {
      pontuacao += 20;
      motivos.push("Mesma região piloto (+20)");
    } else {
      // Sem match nem de cidade nem de região: fora do raio local do MVP
      continue;
    }

    // 3. Tipo/Condição da peça (25 pts)
    pontuacao += 25;
    motivos.push("Condição compatível (+25)");

    // 4. Marca do veículo (máx. 20 pts)
    const marcasNormalizadas = afiliado.marcasAtendidas.map(
      normalizarTextoComparacao
    );
    if (marcaAlvo && marcasNormalizadas.includes(marcaAlvo)) {
      pontuacao += 20;
      motivos.push("Especialista na marca (+20)");
    } else if (marcasNormalizadas.includes("todas")) {
      pontuacao += 10;
      motivos.push("Atende todas as marcas (+10)");
    } else if (!marcaAlvo) {
      pontuacao += 10;
      motivos.push("Marca não especificada (+10)");
    }

    // 5. Especialidade (máx. 10 pts)
    const especialidadesNormalizadas = afiliado.especialidades.map(
      normalizarTextoComparacao
    );
    if (
      especialidadeAlvo &&
      especialidadesNormalizadas.includes(especialidadeAlvo)
    ) {
      pontuacao += 10;
      motivos.push("Mesma especialidade (+10)");
    } else if (especialidadesNormalizadas.includes("geral")) {
      pontuacao += 5;
      motivos.push("Especialidade geral (+5)");
    }

    // 6. Agilidade + Avaliação (máx. 10 pts)
    const pontosAgilidade =
      afiliado.tempoMedioRespostaMinutos <= 10
        ? 5
        : afiliado.tempoMedioRespostaMinutos <= 20
          ? 3
          : 1;
    const pontosNota = Math.round(
      Math.max(0, Math.min(5, afiliado.notaAvaliacao))
    );
    const totalDesempenho = pontosAgilidade + pontosNota;
    pontuacao += totalDesempenho;
    motivos.push(`Agilidade e avaliação (+${totalDesempenho})`);

    candidatosPontuados.push({
      afiliado,
      pontuacaoAfinidade: Math.min(100, pontuacao),
      motivosPontuacao: motivos,
    });
  }

  candidatosPontuados.sort((a, b) => {
    if (b.pontuacaoAfinidade !== a.pontuacaoAfinidade) {
      return b.pontuacaoAfinidade - a.pontuacaoAfinidade;
    }
    if (
      a.afiliado.tempoMedioRespostaMinutos !==
      b.afiliado.tempoMedioRespostaMinutos
    ) {
      return (
        a.afiliado.tempoMedioRespostaMinutos -
        b.afiliado.tempoMedioRespostaMinutos
      );
    }
    return b.afiliado.notaAvaliacao - a.afiliado.notaAvaliacao;
  });

  return candidatosPontuados.slice(0, limiteSeguro);
}
