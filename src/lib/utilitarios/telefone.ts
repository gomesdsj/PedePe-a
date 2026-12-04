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
  let apenasDigitos = telefoneBruto.replace(/\D/g, "");
  if (!apenasDigitos) return "";

  // Remove zero à esquerda de discagem interurbana (ex.: 048999998888 -> 48999998888)
  if (
    apenasDigitos.startsWith("0") &&
    (apenasDigitos.length === 11 || apenasDigitos.length === 12)
  ) {
    apenasDigitos = apenasDigitos.slice(1);
  }

  // Preserva número de teste norte-americano da Meta (1 + 10 dígitos, ex.: 15550192834)
  if (
    apenasDigitos.length === 11 &&
    apenasDigitos.startsWith("1") &&
    apenasDigitos.slice(1, 4) === "555"
  ) {
    return apenasDigitos;
  }

  if (
    (apenasDigitos.length === 10 || apenasDigitos.length === 11) &&
    /^[1-9]{2}/.test(apenasDigitos)
  ) {
    return `55${apenasDigitos}`;
  }

  return apenasDigitos;
}

/**
 * Gera variantes brasileiras (com e sem 9º dígito após o DDD) para cruzar
 * `wa_id` da Meta (muitas vezes 12 dígitos em SC/RS) com cadastros de 13 dígitos.
 */
export function variantesTelefoneBrasil(telefoneNormalizado: string): string[] {
  const limpo = normalizarTelefoneBrasil(telefoneNormalizado);
  if (!limpo) return [];

  const variantes = new Set<string>([limpo]);

  if (limpo.startsWith("55") && limpo.length === 13 && limpo[4] === "9") {
    // 55 + DD + 9 + 8 dígitos -> variante sem 9º dígito (12 dígitos)
    variantes.add(`${limpo.slice(0, 4)}${limpo.slice(5)}`);
  } else if (limpo.startsWith("55") && limpo.length === 12) {
    // 55 + DD + 8 dígitos -> variante com 9º dígito (13 dígitos)
    variantes.add(`${limpo.slice(0, 4)}9${limpo.slice(4)}`);
  }

  return Array.from(variantes);
}

export function mascararTelefoneParaLog(telefone: string): string {
  const digitos = telefone.replace(/\D/g, "");
  if (digitos.length < 8) {
    return "***";
  }
  return `${digitos.slice(0, 4)}****${digitos.slice(-4)}`;
}
