import dns from "node:dns/promises";
import net from "node:net";

/**
 * Proteção contra SSRF (Server-Side Request Forgery) para endpoints de API
 * cadastrados pelos comerciantes.
 * - Exige HTTPS obrigatório
 * - Bloqueia localhost, domínios internos e faixas de IP privadas/link-local
 */

export function ipEhPrivadoOuReservado(enderecoIp: string): boolean {
  const versao = net.isIP(enderecoIp);
  if (versao === 4) {
    const octetos = enderecoIp.split(".").map(Number);
    if (octetos.length !== 4 || octetos.some((n) => Number.isNaN(n))) {
      return true;
    }
    const [a, b] = octetos;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true; // Cloud metadata / Link-local
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 0 && octetos[2] === 0) return true; // IETF Protocol Assignments
    if (a === 192 && b === 168) return true;
    if (a === 198 && (b === 18 || b === 19)) return true; // Benchmarking
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    if (a >= 224) return true; // Multicast / Reservado
    return false;
  }

  if (versao === 6) {
    const normalizado = enderecoIp.toLowerCase();
    if (
      normalizado === "::1" ||
      normalizado === "::" ||
      normalizado.startsWith("64:ff9b:") ||
      normalizado.startsWith("fc") ||
      normalizado.startsWith("fd") ||
      normalizado.startsWith("fe8") ||
      normalizado.startsWith("fe9") ||
      normalizado.startsWith("fea") ||
      normalizado.startsWith("feb")
    ) {
      return true;
    }
    // IPv4 mapeado em IPv6 (::ffff:127.0.0.1)
    if (normalizado.startsWith("::ffff:")) {
      return ipEhPrivadoOuReservado(normalizado.slice(7));
    }
    return false;
  }

  return true;
}

export function validarSintaxeUrlExternaSegura(urlBruta: string): {
  valida: boolean;
  url?: URL;
  motivo?: string;
} {
  let urlAnalisada: URL;
  try {
    urlAnalisada = new URL(urlBruta.trim());
  } catch {
    return { valida: false, motivo: "URL inválida. Informe uma URL completa." };
  }

  if (urlAnalisada.protocol !== "https:") {
    return {
      valida: false,
      motivo: "Por segurança, somente endpoints HTTPS (https://) são permitidos.",
    };
  }

  if (urlAnalisada.username || urlAnalisada.password) {
    return {
      valida: false,
      motivo: "Credenciais embutidas na URL não são permitidas.",
    };
  }

  // Remove colchetes de literais IPv6 (ex.: https://[::1]/ -> ::1)
  const hostBruto = urlAnalisada.hostname.toLowerCase();
  const host =
    hostBruto.startsWith("[") && hostBruto.endsWith("]")
      ? hostBruto.slice(1, -1)
      : hostBruto;

  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    return {
      valida: false,
      motivo: "Endereços locais ou internos não são permitidos (proteção SSRF).",
    };
  }

  if (net.isIP(host) !== 0 && ipEhPrivadoOuReservado(host)) {
    return {
      valida: false,
      motivo: "IPs privados ou reservados não são permitidos (proteção SSRF).",
    };
  }

  return { valida: true, url: urlAnalisada };
}

/**
 * Validação completa (sintaxe + resolução DNS) antes de realizar fetch no servidor.
 */
export async function validarUrlExternaContraSsrf(urlBruta: string): Promise<{
  valida: boolean;
  url?: URL;
  motivo?: string;
}> {
  const checagemSintaxe = validarSintaxeUrlExternaSegura(urlBruta);
  if (!checagemSintaxe.valida || !checagemSintaxe.url) {
    return checagemSintaxe;
  }

  const hostBruto = checagemSintaxe.url.hostname;
  const host =
    hostBruto.startsWith("[") && hostBruto.endsWith("]")
      ? hostBruto.slice(1, -1)
      : hostBruto;
  if (net.isIP(host) !== 0) {
    return checagemSintaxe;
  }

  try {
    const registros = await dns.lookup(host, { all: true });
    if (registros.length === 0) {
      return { valida: false, motivo: "Não foi possível resolver o domínio da API." };
    }
    for (const registro of registros) {
      if (ipEhPrivadoOuReservado(registro.address)) {
        return {
          valida: false,
          motivo:
            "O domínio resolveu para um endereço de rede privado/interno (bloqueado por SSRF).",
        };
      }
    }
  } catch {
    return {
      valida: false,
      motivo: "Domínio da API inacessível ou inexistente na consulta DNS.",
    };
  }

  return checagemSintaxe;
}
