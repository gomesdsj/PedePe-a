import { z } from "zod";
import { normalizarTelefoneBrasil } from "@/lib/utilitarios/telefone";

export interface OficinaCadastradaItem {
  id: string;
  nome: string;
  telefone: string;
  telefoneExibicao: string;
  cidade: string;
  regiao: string | null;
  endereco: string | null;
  ativo: boolean;
  criadoEm: string;
  atualizadoEm: string;
  totalCotacoes: number;
  totalPedidos: number;
  valorTotalPedidosCentavos: number;
}

export const CIDADES_SUGERIDAS_OFICINAS = [
  "Criciúma",
  "São Leopoldo",
  "Novo Hamburgo",
  "Içara",
  "Araranguá",
  "Campo Bom",
  "Sapucaia do Sul",
  "Canoas",
  "Porto Alegre",
] as const;

export const esquemaSalvarOficina = z.object({
  id: z.string().uuid("ID da oficina inválido.").optional(),
  nome: z
    .string()
    .trim()
    .min(2, "Informe o nome da oficina ou funilaria (mín. 2 caracteres).")
    .max(120, "Nome da oficina muito longo (máx. 120 caracteres)."),
  telefone: z
    .string()
    .trim()
    .transform(normalizarTelefoneBrasil)
    .refine(
      (valor) => /^[0-9]{10,15}$/.test(valor),
      "Informe um WhatsApp válido com DDD (ex.: 48 99999-8888)."
    ),
  cidade: z
    .string()
    .trim()
    .min(2, "Informe a cidade da oficina.")
    .max(80, "Nome da cidade muito longo."),
  regiao: z.string().trim().max(80).optional().default(""),
  endereco: z
    .string()
    .trim()
    .max(240, "Endereço muito longo (máx. 240 caracteres).")
    .optional()
    .default(""),
});

export const esquemaAlternarStatusOficina = z.object({
  oficinaId: z.string().uuid("ID da oficina inválido."),
  ativo: z.boolean(),
});

export const esquemaExcluirOficina = z.object({
  oficinaId: z.string().uuid("ID da oficina inválido."),
});

export interface ResumoOficinas {
  totalOficinas: number;
  ativas: number;
  inativas: number;
  totalCidades: number;
  comPedidos: number;
  volumeTotalPedidosCentavos: number;
}

export function calcularResumoOficinas(
  oficinas: Array<{
    ativo: boolean;
    cidade: string;
    totalPedidos: number;
    valorTotalPedidosCentavos: number;
  }>
): ResumoOficinas {
  const cidades = new Set<string>();
  let ativas = 0;
  let comPedidos = 0;
  let volumeTotalPedidosCentavos = 0;

  for (const item of oficinas) {
    if (item.ativo) ativas += 1;
    if (item.cidade.trim()) {
      cidades.add(item.cidade.trim().toLowerCase());
    }
    if (item.totalPedidos > 0) {
      comPedidos += 1;
    }
    volumeTotalPedidosCentavos += Math.max(0, item.valorTotalPedidosCentavos);
  }

  return {
    totalOficinas: oficinas.length,
    ativas,
    inativas: oficinas.length - ativas,
    totalCidades: cidades.size,
    comPedidos,
    volumeTotalPedidosCentavos,
  };
}
