/**
 * Utilitários de normalização e privacidade (LGPD) para telefones no padrão E.164.
 */

export function normalizarTextoComparacao(valor: string): string {
  return valor
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

export function normalizarTelefoneBrasil(telefoneBruto: string): string {
  const apenasDigitos = telefoneBruto.replace(/\D/g, "");

  if (apenasDigitos.length === 10 || apenasDigitos.length === 11) {
    return `55${apenasDigitos}`;
  }

  return apenasDigitos;
}

export function mascararTelefoneParaLog(telefone: string): string {
  const digitos = telefone.replace(/\D/g, "");
  if (digitos.length < 8) {
    return "***";
  }
  return `${digitos.slice(0, 4)}****${digitos.slice(-4)}`;
}
