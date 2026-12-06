import { z } from "zod";
import { normalizarTelefoneBrasil } from "@/lib/utilitarios/telefone";

export type TipoRemetenteHistorico =
  | "USUARIO"
  | "BOT"
  | "ATENDENTE"
  | "SISTEMA";

export type StatusEntregaMensagem =
  | "REGISTRADA"
  | "ENVIADA_META"
  | "ENTREGUE"
  | "FALHA";

export type TipoMidiaMensagem = "TEXTO" | "IMAGEM" | "AUDIO";

export interface MensagemHistoricoConversa {
  id: string;
  tipoRemetente: TipoRemetenteHistorico;
  nomeRemetente: string;
  texto: string;
  horario: string;
  dataIso?: string;
  botoes?: string[];
  statusEntrega?: StatusEntregaMensagem;
  tipoMidia?: TipoMidiaMensagem;
  urlMidia?: string | null;
  mimeMidia?: string | null;
  duracaoSegundos?: number | null;
}

export interface DetalheConversaAtendimento {
  id: string;
  telefone: string;
  telefoneExibicao: string;
  nomeContato: string;
  papel: "OFICINA" | "LOJISTA";
  cidade: string;
  etapaAtual: string;
  botPausado: boolean;
  atendenteResponsavel: string | null;
  numeroProtocolo?: string | null;
  compraIniciadaEm?: string | null;
  ehDemonstracao: boolean;
  ultimaMensagemPreview: string;
  ultimoHorario: string;
  resumoVerificacao: {
    pecaAtual: string;
    condicaoDesejada: string;
    statusCotacao: string;
    totalOfertas: number;
    melhorOfertaResumo: string;
    pagamentoStatus: string;
  };
  historico: MensagemHistoricoConversa[];
}

export const esquemaEnviarMensagemAtendente = z.object({
  telefone: z
    .string()
    .trim()
    .transform(normalizarTelefoneBrasil)
    .refine(
      (valor) => /^[0-9]{10,15}$/.test(valor),
      "Telefone do destinatário inválido."
    ),
  texto: z
    .string()
    .trim()
    .min(1, "Digite uma mensagem antes de enviar.")
    .max(2000, "Mensagem excede o limite de 2.000 caracteres."),
});

export const esquemaAlternarModoAtendimento = z.object({
  telefone: z
    .string()
    .trim()
    .transform(normalizarTelefoneBrasil)
    .refine(
      (valor) => /^[0-9]{10,15}$/.test(valor),
      "Telefone da sessão inválido."
    ),
  assumirHumano: z.boolean(),
});

export function formatarTelefoneLegivel(telefoneE164: string): string {
  const d = telefoneE164.replace(/\D/g, "");
  if (d.length === 13 && d.startsWith("55")) {
    return `+55 (${d.slice(2, 4)}) ${d.slice(4, 9)}-${d.slice(9)}`;
  }
  if (d.length === 12 && d.startsWith("55")) {
    return `+55 (${d.slice(2, 4)}) ${d.slice(4, 8)}-${d.slice(8)}`;
  }
  return telefoneE164;
}
