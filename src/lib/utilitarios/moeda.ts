/**
 * Utilitários financeiros (sempre em centavos) e de prazo de entrega (em minutos).
 */

export function formatarCentavosParaReal(precoCentavos: number): string {
  const valorReais = precoCentavos / 100;
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(valorReais);
}

export function formatarPrazoEntrega(prazoEntregaMinutos: number): string {
  if (prazoEntregaMinutos <= 0) {
    return "Retirada imediata";
  }

  if (prazoEntregaMinutos < 60) {
    return `Hoje em ${prazoEntregaMinutos} min`;
  }

  if (prazoEntregaMinutos <= 480) {
    const horas = Math.floor(prazoEntregaMinutos / 60);
    const minutosRestantes = prazoEntregaMinutos % 60;
    if (minutosRestantes === 0) {
      return `Hoje em ${horas}h`;
    }
    return `Hoje em ${horas}h${String(minutosRestantes).padStart(2, "0")}`;
  }

  const dias = Math.ceil(prazoEntregaMinutos / 1440);
  return dias === 1 ? "Em 1 dia útil" : `Em ${dias} dias úteis`;
}

/**
 * Interpreta valores digitados no balcão (ex.: "320", "R$ 320,50", "1.250,00", "320 reais")
 * e converte com segurança para inteiro em centavos.
 */
export function extrairPrecoCentavosDeTexto(textoBruto: string): number | null {
  const correspondencia = textoBruto.match(
    /(?:r\$\s*)?(\d{1,3}(?:\.\d{3})+|\d+)(?:[.,](\d{1,2}))?/i
  );

  if (!correspondencia) {
    return null;
  }

  const parteInteira = correspondencia[1].replace(/\./g, "");
  const parteDecimalBruta = correspondencia[2] ?? "00";
  const parteDecimal =
    parteDecimalBruta.length === 1
      ? `${parteDecimalBruta}0`
      : parteDecimalBruta;

  const totalCentavos = Number(parteInteira) * 100 + Number(parteDecimal);

  if (!Number.isFinite(totalCentavos) || totalCentavos <= 0) {
    return null;
  }

  return totalCentavos;
}
