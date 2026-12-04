import { z } from "zod";
import { normalizarTelefoneBrasil } from "@/lib/utilitarios/telefone";
import { REGIOES_CIDADES_PILOTO } from "@/types/dominio";
import { normalizarTextoComparacao } from "@/lib/utilitarios/telefone";

const CONDICOES_VALIDAS = [
  "NOVA_ORIGINAL",
  "PARALELA",
  "USADA_CDV",
] as const;

const PLANOS_VALIDOS = ["TRIAL", "ACTIVE", "PAUSED", "CANCELED"] as const;

const STATUS_PEDIDO_VALIDOS = [
  "CONFIRMED",
  "DISPATCHED",
  "DELIVERED",
  "CANCELED",
] as const;

const NOMES_REGIOES_EXIBICAO: Record<string, string> = {
  sul_catarinense: "Sul Catarinense",
  vale_dos_sinos: "Vale dos Sinos",
};

export function dividirListaTexto(textoBruto: string, padrao: string[]): string[] {
  const itens = textoBruto
    .split(/[,;\n]/)
    .map((item) => item.trim())
    .filter((item) => item.length > 0);

  if (itens.length === 0) {
    return padrao;
  }

  return Array.from(new Set(itens));
}

export function inferirNomeRegiaoPorCidade(
  cidade: string,
  regiaoInformada?: string
): string | null {
  if (regiaoInformada && regiaoInformada.trim().length > 0) {
    return regiaoInformada.trim();
  }
  const chaveRegiao =
    REGIOES_CIDADES_PILOTO[normalizarTextoComparacao(cidade)];
  if (!chaveRegiao) {
    return null;
  }
  return NOMES_REGIOES_EXIBICAO[chaveRegiao] ?? chaveRegiao;
}

export function mascararChavePix(chavePix?: string | null): string {
  if (!chavePix || chavePix.trim().length === 0) {
    return "Não informada";
  }
  const limpa = chavePix.trim();
  if (limpa.length <= 6) {
    return "***";
  }
  return `${limpa.slice(0, 3)}***${limpa.slice(-3)}`;
}

export const esquemaNovoAfiliado = z
  .object({
    nome: z
      .string()
      .trim()
      .min(2, "Informe o nome da loja ou desmanche (mín. 2 caracteres).")
      .max(120, "Nome muito longo."),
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
      .min(2, "Informe a cidade da loja ou desmanche.")
      .max(80, "Nome da cidade muito longo."),
    regiao: z.string().trim().max(80).optional().default(""),
    tiposPeca: z
      .array(z.enum(CONDICOES_VALIDAS))
      .min(1, "Selecione pelo menos um tipo de peça atendido."),
    codigoCdv: z.string().trim().max(60).optional().default(""),
    marcasTexto: z.string().trim().max(300).optional().default("TODAS"),
    especialidadesTexto: z.string().trim().max(300).optional().default("GERAL"),
    chavePix: z.string().trim().max(140).optional().default(""),
    statusPlano: z.enum(PLANOS_VALIDOS).default("TRIAL"),
  })
  .superRefine((dados, contexto) => {
    if (
      dados.tiposPeca.includes("USADA_CDV") &&
      dados.codigoCdv.trim().length === 0
    ) {
      contexto.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["codigoCdv"],
        message:
          "Para peças usadas (CDV), informe o código de credenciamento Detran (Lei 12.977/2014).",
      });
    }
  });

export const esquemaAlterarStatusAfiliado = z.object({
  afiliadoId: z.string().uuid("ID de afiliado inválido."),
  ativo: z.boolean(),
});

export const esquemaAlterarPlanoAfiliado = z.object({
  afiliadoId: z.string().uuid("ID de afiliado inválido."),
  statusPlano: z.enum(PLANOS_VALIDOS),
});

export const esquemaAtualizarStatusPedido = z.object({
  pedidoId: z.coerce.number().int().positive("ID de pedido inválido."),
  status: z.enum(STATUS_PEDIDO_VALIDOS),
});
