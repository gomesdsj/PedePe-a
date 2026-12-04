/**
 * Tipos de domínio do PedePeça em português do Brasil.
 * Valores monetários sempre em centavos (inteiro) e prazos em minutos.
 */

export type CondicaoPeca = "NOVA_ORIGINAL" | "PARALELA" | "USADA_CDV";

export type CondicaoDesejada =
  | "QUALQUER"
  | "NOVA_OU_PARALELA"
  | CondicaoPeca;

export type FormaPagamento = "PIX_LOJA" | "NA_ENTREGA" | "FATURADO";

export type StatusCotacao =
  | "WAITING_OFFERS"
  | "SENT_TOP3"
  | "CLOSED"
  | "EXPIRED"
  | "CANCELED";

export type StatusDisparo = "SENT" | "REPLIED" | "DECLINED" | "TIMED_OUT";

export type StatusPedido =
  | "CONFIRMED"
  | "DISPATCHED"
  | "DELIVERED"
  | "CANCELED";

export type PapelWhatsapp = "WORKSHOP" | "SUPPLIER";

export type StatusPlanoAfiliado = "TRIAL" | "ACTIVE" | "PAUSED" | "CANCELED";

export interface Oficina {
  id: string;
  nome: string;
  telefone: string;
  cidade: string;
  regiao?: string | null;
  endereco?: string | null;
  ativo: boolean;
}

export interface Afiliado {
  id: string;
  nome: string;
  telefone: string;
  cidade: string;
  regiao?: string | null;
  marcasAtendidas: string[];
  tiposPeca: CondicaoPeca[];
  especialidades: string[];
  codigoCdv?: string | null;
  chavePix?: string | null;
  tempoMedioRespostaMinutos: number;
  notaAvaliacao: number;
  statusPlano: StatusPlanoAfiliado;
  ativo: boolean;
}

export interface CriterioBuscaCotacao {
  cidadeOficina: string;
  regiaoOficina?: string | null;
  descricaoPeca: string;
  marcaVeiculo?: string | null;
  especialidade?: string | null;
  condicaoDesejada: CondicaoDesejada;
}

export interface AfiliadoPontuado {
  afiliado: Afiliado;
  pontuacaoAfinidade: number;
  motivosPontuacao: string[];
}

export interface OfertaCandidata {
  id: string;
  afiliadoId: string;
  nomeAfiliado: string;
  ehDesmancheCdv: boolean;
  condicao: CondicaoPeca;
  precoCentavos: number;
  prazoEntregaMinutos: number;
  notaAfiliado: number;
  observacoes?: string | null;
}

export interface OfertaFallbackMercadoLivre {
  titulo: string;
  precoCentavos: number;
  prazoEntregaMinutos: number;
  urlAfiliado: string;
}

export interface OpcaoRankingTop3 {
  posicaoRanking: 1 | 2 | 3;
  origem: "AFILIADO_LOCAL" | "MERCADO_LIVRE_FALLBACK";
  ofertaId?: string;
  afiliadoId?: string;
  /** Exibido no Top 3 antes da confirmação (proteção contra bypass — D2). */
  rotuloAnonimoLoja: string;
  /** Revelado somente após o mecânico clicar em Escolher 1/2/3. */
  nomeRealLoja?: string;
  condicao: CondicaoPeca;
  precoCentavos: number;
  prazoEntregaMinutos: number;
  notaAfiliado?: number;
  pontuacaoRanking: number;
  urlExterna?: string;
}

export const REGIOES_CIDADES_PILOTO: Record<string, string> = {
  criciuma: "sul_catarinense",
  "sao leopoldo": "vale_dos_sinos",
  "novo hamburgo": "vale_dos_sinos",
};
