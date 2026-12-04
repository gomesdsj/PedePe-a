import type {
  CondicaoDesejada,
  OfertaCandidata,
  OfertaFallbackMercadoLivre,
  OpcaoRankingTop3,
} from "@/types/dominio";

const PESO_PRECO = 0.6;
const PESO_PRAZO = 0.4;
const LIMITE_ENTREGA_MESMO_DIA_MINUTOS = 240;

function normalizarMenorMelhor(
  valor: number,
  minimo: number,
  maximo: number
): number {
  if (maximo === minimo) {
    return 1;
  }
  return (maximo - valor) / (maximo - minimo);
}

/**
 * Ranqueia as melhores opções (Top 3) combinando:
 *  - 60% Menor Preço (em centavos)
 *  - 40% Menor Prazo de Entrega (em minutos)
 *
 * Regras estratégicas aplicadas:
 *  - D2 (Anti-Bypass): gera rotuloAnonimoLoja para exibir no WhatsApp antes da confirmação.
 *  - D6 (Fallback Mercado Livre): entra apenas se houver menos de 3 ofertas locais e o pedido
 *    aceitar peça nova (nunca canibaliza 3 lojas locais pagantes).
 */
export function ranquearTop3Ofertas(
  ofertasLocais: OfertaCandidata[],
  condicaoDesejada: CondicaoDesejada = "QUALQUER",
  fallbackMercadoLivre?: OfertaFallbackMercadoLivre | null
): OpcaoRankingTop3[] {
  const ofertasValidas = ofertasLocais.filter(
    (oferta) => oferta.precoCentavos > 0 && oferta.prazoEntregaMinutos >= 0
  );

  let ranqueadasLocais: Array<{
    oferta: OfertaCandidata;
    pontuacaoRanking: number;
  }> = [];

  if (ofertasValidas.length > 0) {
    const menorPreco = Math.min(...ofertasValidas.map((o) => o.precoCentavos));
    const maiorPreco = Math.max(...ofertasValidas.map((o) => o.precoCentavos));
    const menorPrazo = Math.min(
      ...ofertasValidas.map((o) => o.prazoEntregaMinutos)
    );
    const maiorPrazo = Math.max(
      ...ofertasValidas.map((o) => o.prazoEntregaMinutos)
    );

    ranqueadasLocais = ofertasValidas.map((oferta) => {
      const notaPreco = normalizarMenorMelhor(
        oferta.precoCentavos,
        menorPreco,
        maiorPreco
      );
      const notaPrazo = normalizarMenorMelhor(
        oferta.prazoEntregaMinutos,
        menorPrazo,
        maiorPrazo
      );

      const pontuacaoRanking = Number(
        ((notaPreco * PESO_PRECO + notaPrazo * PESO_PRAZO) * 100).toFixed(2)
      );

      return { oferta, pontuacaoRanking };
    });

    ranqueadasLocais.sort((a, b) => {
      if (b.pontuacaoRanking !== a.pontuacaoRanking) {
        return b.pontuacaoRanking - a.pontuacaoRanking;
      }

      // Desempate 1: quem entrega hoje (até 4h)
      const aHoje =
        a.oferta.prazoEntregaMinutos <= LIMITE_ENTREGA_MESMO_DIA_MINUTOS ? 1 : 0;
      const bHoje =
        b.oferta.prazoEntregaMinutos <= LIMITE_ENTREGA_MESMO_DIA_MINUTOS ? 1 : 0;
      if (bHoje !== aHoje) {
        return bHoje - aHoje;
      }

      // Desempate 2: melhor avaliação do afiliado
      if (b.oferta.notaAfiliado !== a.oferta.notaAfiliado) {
        return b.oferta.notaAfiliado - a.oferta.notaAfiliado;
      }

      // Desempate 3: menor preço em centavos
      return a.oferta.precoCentavos - b.oferta.precoCentavos;
    });
  }

  const resultadoFinal: OpcaoRankingTop3[] = ranqueadasLocais
    .slice(0, 3)
    .map((item, indice) => {
      const posicao = (indice + 1) as 1 | 2 | 3;
      const rotuloAnonimoLoja = item.oferta.ehDesmancheCdv
        ? "Desmanche CDV Credenciado"
        : "Autopeça Local Parceira";

      return {
        posicaoRanking: posicao,
        origem: "AFILIADO_LOCAL",
        ofertaId: item.oferta.id,
        afiliadoId: item.oferta.afiliadoId,
        rotuloAnonimoLoja,
        nomeRealLoja: item.oferta.nomeAfiliado,
        condicao: item.oferta.condicao,
        precoCentavos: item.oferta.precoCentavos,
        prazoEntregaMinutos: item.oferta.prazoEntregaMinutos,
        notaAfiliado: item.oferta.notaAfiliado,
        pontuacaoRanking: item.pontuacaoRanking,
      };
    });

  // Fallback Mercado Livre somente se houver menos de 3 ofertas locais e aceitar peça nova
  const aceitaPecaNova = condicaoDesejada !== "USADA_CDV";
  if (
    resultadoFinal.length < 3 &&
    aceitaPecaNova &&
    fallbackMercadoLivre &&
    fallbackMercadoLivre.precoCentavos > 0
  ) {
    const proximaPosicao = (resultadoFinal.length + 1) as 1 | 2 | 3;
    resultadoFinal.push({
      posicaoRanking: proximaPosicao,
      origem: "MERCADO_LIVRE_FALLBACK",
      rotuloAnonimoLoja: "Mercado Livre (Parceiro Online)",
      condicao: "PARALELA",
      precoCentavos: fallbackMercadoLivre.precoCentavos,
      prazoEntregaMinutos: fallbackMercadoLivre.prazoEntregaMinutos,
      pontuacaoRanking: 0,
      urlExterna: fallbackMercadoLivre.urlAfiliado,
    });
  }

  return resultadoFinal;
}
