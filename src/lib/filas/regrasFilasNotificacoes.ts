import { z } from "zod";
import type { ChaveLinhaWhatsapp } from "@/lib/fluxos/tiposVinculoFluxo";

export type CorFilaAtendimento =
  | "LARANJA"
  | "AZUL"
  | "VERDE"
  | "ROXO"
  | "VERMELHO";

export type ModoDistribuicaoFila = "TODOS_DA_FILA" | "RODIZIO";

export type TipoNotificacaoFila =
  | "NOVO_PEDIDO_FILA"
  | "NOVA_MENSAGEM_FILA"
  | "TRANSBORDO_HUMANO"
  | "TESTE_FILA";

export interface MembroFilaItem {
  adminUserId: string;
  email: string;
  nome: string;
  notificarNovoPedido: boolean;
}

export interface FilaAtendimentoItem {
  id: string;
  nome: string;
  descricao: string;
  cor: CorFilaAtendimento;
  chaveLinhaWhatsapp: ChaveLinhaWhatsapp;
  modoDistribuicao: ModoDistribuicaoFila;
  padrao: boolean;
  ativa: boolean;
  membros: MembroFilaItem[];
  conversasNaFila: number;
}

export interface NotificacaoUsuarioItem {
  id: string;
  filaId: string | null;
  nomeFila: string | null;
  telefone: string | null;
  tipo: TipoNotificacaoFila;
  titulo: string;
  mensagem: string;
  urlAcao: string;
  lida: boolean;
  criadaEm: string;
}

export const CORES_FILA_ATENDIMENTO: Array<{
  valor: CorFilaAtendimento;
  rotulo: string;
  badge: string;
  ponto: string;
}> = [
  {
    valor: "LARANJA",
    rotulo: "Laranja (Balcão)",
    badge:
      "border-orange-200 bg-orange-50 text-orange-900 dark:border-orange-500/35 dark:bg-orange-500/15 dark:text-orange-200",
    ponto: "bg-orange-500",
  },
  {
    valor: "AZUL",
    rotulo: "Azul (Oficinas)",
    badge:
      "border-blue-200 bg-blue-50 text-blue-900 dark:border-blue-500/35 dark:bg-blue-500/15 dark:text-blue-200",
    ponto: "bg-blue-500",
  },
  {
    valor: "VERDE",
    rotulo: "Verde (WhatsApp)",
    badge:
      "border-green-200 bg-green-50 text-green-900 dark:border-green-500/35 dark:bg-green-500/15 dark:text-green-200",
    ponto: "bg-green-500",
  },
  {
    valor: "ROXO",
    rotulo: "Roxo (IA / Especial)",
    badge:
      "border-purple-200 bg-purple-50 text-purple-900 dark:border-purple-500/35 dark:bg-purple-500/15 dark:text-purple-200",
    ponto: "bg-purple-500",
  },
  {
    valor: "VERMELHO",
    rotulo: "Vermelho (Urgente)",
    badge:
      "border-red-200 bg-red-50 text-red-900 dark:border-red-500/35 dark:bg-red-500/15 dark:text-red-200",
    ponto: "bg-red-500",
  },
];

export const MODOS_DISTRIBUICAO_FILA: Array<{
  valor: ModoDistribuicaoFila;
  rotulo: string;
  descricao: string;
}> = [
  {
    valor: "TODOS_DA_FILA",
    rotulo: "Notificar todos os usuários da fila",
    descricao:
      "Assim que o pedido chega, todos os atendentes vinculados recebem o alerta simultaneamente.",
  },
  {
    valor: "RODIZIO",
    rotulo: "Rodízio (1 atendente por vez)",
    descricao:
      "Alterna o recebimento entre os usuários da fila em ordem para dividir a demanda.",
  },
];

export const esquemaSalvarFilaAtendimento = z.object({
  id: z.string().uuid().optional(),
  nome: z
    .string()
    .trim()
    .min(2, "Informe o nome da fila (mín. 2 caracteres).")
    .max(80, "Nome da fila muito longo."),
  descricao: z.string().trim().max(240).optional().default(""),
  cor: z
    .enum(["LARANJA", "AZUL", "VERDE", "ROXO", "VERMELHO"])
    .default("LARANJA"),
  chaveLinhaWhatsapp: z
    .enum(["TODAS", "BAILEYS_LOCAL", "META:TESTE_META", "META:PRODUCAO"])
    .default("TODAS"),
  modoDistribuicao: z
    .enum(["TODOS_DA_FILA", "RODIZIO"])
    .default("TODOS_DA_FILA"),
  padrao: z.boolean().default(false),
  ativa: z.boolean().default(true),
  membrosIds: z
    .array(z.string().uuid())
    .min(1, "Selecione pelo menos 1 usuário para receber notificações desta fila."),
});

/**
 * Seleciona qual fila ativa deve receber um novo pedido/mensagem da linha WhatsApp.
 * Prioridade:
 *  1) Fila ativa vinculada à linha exata (`BAILEYS_LOCAL`, `META:TESTE_META`, `META:PRODUCAO`);
 *  2) Fila ativa marcada como Padrão (`padrao = true`);
 *  3) Fila ativa com `chaveLinhaWhatsapp = 'TODAS'`;
 *  4) Primeira fila ativa disponível.
 */
export function selecionarFilaParaLinha<
  T extends {
    ativa: boolean;
    padrao: boolean;
    chaveLinhaWhatsapp: ChaveLinhaWhatsapp;
  },
>(filas: T[], chaveLinhaRecebida: Exclude<ChaveLinhaWhatsapp, "TODAS">): T | null {
  const ativas = filas.filter((f) => f.ativa);
  if (ativas.length === 0) return null;

  const exata = ativas.find((f) => f.chaveLinhaWhatsapp === chaveLinhaRecebida);
  if (exata) return exata;

  const padrao = ativas.find((f) => f.padrao);
  if (padrao) return padrao;

  const todas = ativas.find((f) => f.chaveLinhaWhatsapp === "TODAS");
  if (todas) return todas;

  return ativas[0] ?? null;
}

/**
 * Resolve quais usuários da fila serão notificados e qual o próximo índice de rodízio.
 */
export function definirDestinatariosNotificacaoFila<
  T extends {
    adminUserId: string;
    email: string;
    notificarNovoPedido?: boolean;
  },
>(parametros: {
  membros: T[];
  modoDistribuicao: ModoDistribuicaoFila;
  ultimoIndiceRodizio: number;
}): {
  destinatarios: T[];
  proximoIndiceRodizio: number;
  atendenteSugerido: T | null;
} {
  const elegiveis = parametros.membros.filter(
    (m) => m.notificarNovoPedido !== false
  );

  if (elegiveis.length === 0) {
    return {
      destinatarios: [],
      proximoIndiceRodizio: 0,
      atendenteSugerido: null,
    };
  }

  if (parametros.modoDistribuicao === "RODIZIO") {
    const idxSeguro =
      ((Math.max(0, Math.floor(parametros.ultimoIndiceRodizio)) %
        elegiveis.length) +
        elegiveis.length) %
      elegiveis.length;
    const escolhido = elegiveis[idxSeguro];
    return {
      destinatarios: [escolhido],
      proximoIndiceRodizio: (idxSeguro + 1) % elegiveis.length,
      atendenteSugerido: escolhido,
    };
  }

  return {
    destinatarios: elegiveis,
    proximoIndiceRodizio: parametros.ultimoIndiceRodizio,
    atendenteSugerido: null,
  };
}
