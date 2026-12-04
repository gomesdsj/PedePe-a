/**
 * Validação sintática pura de URL HTTPS pública (100% compatível com navegador e servidor,
 * sem depender de `node:net` ou `node:dns`).
 */

function ipv4PrivadoOuReservado(host: string): boolean {
  if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) return false;
  const octetos = host.split(".").map(Number);
  if (octetos.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return true;
  const [a, b, c] = octetos;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 0 && c === 0) return true;
  if (a === 192 && b === 168) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a >= 224) return true;
  return false;
}

function ipv6PrivadoOuReservado(host: string): boolean {
  if (!host.includes(":")) return false;
  const norm = host.toLowerCase();
  if (
    norm === "::1" ||
    norm === "::" ||
    norm.startsWith("64:ff9b:") ||
    norm.startsWith("fc") ||
    norm.startsWith("fd") ||
    norm.startsWith("fe8") ||
    norm.startsWith("fe9") ||
    norm.startsWith("fea") ||
    norm.startsWith("feb")
  ) {
    return true;
  }
  if (norm.startsWith("::ffff:")) {
    return ipv4PrivadoOuReservado(norm.slice(7));
  }
  return false;
}

export function validarUrlHttpsPublicaSintaxe(urlBruta: string): {
  valida: boolean;
  motivo?: string;
} {
  let urlAnalisada: URL;
  try {
    urlAnalisada = new URL(urlBruta.trim());
  } catch {
    return { valida: false, motivo: "URL inválida." };
  }

  if (urlAnalisada.protocol !== "https:") {
    return { valida: false, motivo: "Somente URLs HTTPS são permitidas." };
  }

  if (urlAnalisada.username || urlAnalisada.password) {
    return { valida: false, motivo: "Credenciais na URL não são permitidas." };
  }

  const hostBruto = urlAnalisada.hostname.toLowerCase();
  const host =
    hostBruto.startsWith("[") && hostBruto.endsWith("]")
      ? hostBruto.slice(1, -1)
      : hostBruto;

  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    ipv4PrivadoOuReservado(host) ||
    ipv6PrivadoOuReservado(host)
  ) {
    return { valida: false, motivo: "Endereço local ou privado bloqueado." };
  }

  return { valida: true };
}
