import { z } from "zod";

export const esquemaAtualizarNomeProprio = z.object({
  nomeCompleto: z
    .string()
    .trim()
    .min(2, "Informe seu nome completo (mín. 2 caracteres).")
    .max(100, "Nome muito longo (máx. 100 caracteres)."),
});

export const esquemaAlterarPropriaSenha = z
  .object({
    novaSenha: z
      .string()
      .min(8, "A nova senha deve ter no mínimo 8 caracteres.")
      .max(72, "A senha deve ter no máximo 72 caracteres.")
      .refine(
        (valor) => /[A-Za-z]/.test(valor) && /[0-9]/.test(valor),
        "A nova senha deve combinar pelo menos uma letra e um número."
      ),
    confirmarSenha: z.string(),
  })
  .superRefine((dados, ctx) => {
    if (dados.novaSenha !== dados.confirmarSenha) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["confirmarSenha"],
        message: "A confirmação não confere com a nova senha.",
      });
    }
  });

export interface ItemDiagnosticoTabela {
  tabela: string;
  modulo: string;
  migracao: string;
  ok: boolean;
  totalRegistros: number;
  rotaRelacionada: string;
}

export interface ItemDiagnosticoAmbiente {
  chave: string;
  descricao: string;
  obrigatoria: boolean;
  configurada: boolean;
  origemDetalhe?: string;
}

export interface ResumoDiagnosticoSistema {
  tabelas: ItemDiagnosticoTabela[];
  variaveis: ItemDiagnosticoAmbiente[];
  urlWebhookProducao: string;
  canalMetaAtivo: boolean;
  iaAtivaBanco: boolean;
  totalFluxosAtivos: number;
  totalFilasAtivas: number;
  totalTabelasOk: number;
}
