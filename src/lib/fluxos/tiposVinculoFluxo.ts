import type { DefinicaoFluxoBot } from "@/lib/fluxos/motorFluxoBot";

export type ChaveLinhaWhatsapp =
  | "TODAS"
  | "BAILEYS_LOCAL"
  | "META:TESTE_META"
  | "META:PRODUCAO";

export type ModoIaFluxo = "FLUXO_VISUAL" | "FLUXO_COM_IA" | "IA_COMPLETA";

export interface OpcaoLinhaWhatsapp {
  chave: ChaveLinhaWhatsapp;
  rotulo: string;
  detalhe: string;
  conectada: boolean;
  tipo: "TODAS" | "BAILEYS" | "META";
}

export interface FluxoCardItem {
  id: string;
  nomeFluxo: string;
  afiliadoId: string | null;
  nomeLoja: string | null;
  cidadeLoja: string | null;
  chavePixLoja: string | null;
  chaveLinhaWhatsapp: ChaveLinhaWhatsapp;
  rotuloLinhaWhatsapp: string;
  modoIa: ModoIaFluxo;
  instrucoesIa: string;
  usarTesteIaIntegrado: boolean;
  consultarCatalogoAutomatico: boolean;
  ativo: boolean;
  definicaoFluxo: DefinicaoFluxoBot;
  atualizadoEm: string;
}

export const METADADOS_MODO_IA_FLUXO: Record<
  ModoIaFluxo,
  {
    rotulo: string;
    rotuloCurto: string;
    descricao: string;
    corBadge: string;
  }
> = {
  FLUXO_COM_IA: {
    rotulo: "Fluxo Visual + Validação IA",
    rotuloCurto: "Fluxo + IA",
    descricao:
      "Segue os blocos desenhados e aciona a IA para validar mensagens livres, peças e dúvidas fora dos botões.",
    corBadge:
      "border-orange-200 bg-orange-50 text-orange-900 dark:border-orange-500/35 dark:bg-orange-500/15 dark:text-orange-200",
  },
  IA_COMPLETA: {
    rotulo: "Atendimento 100% com IA",
    rotuloCurto: "IA Completa",
    descricao:
      "A IA conduz toda a conversa usando as instruções deste card e o estoque em tempo real do ERP.",
    corBadge:
      "border-purple-200 bg-purple-50 text-purple-900 dark:border-purple-500/35 dark:bg-purple-500/15 dark:text-purple-200",
  },
  FLUXO_VISUAL: {
    rotulo: "Somente Fluxo Visual",
    rotuloCurto: "Fluxo Visual",
    descricao:
      "Responde estritamente pelos blocos, botões e opções numeradas desenhadas no quadro.",
    corBadge:
      "border-blue-200 bg-blue-50 text-blue-900 dark:border-blue-500/35 dark:bg-blue-500/15 dark:text-blue-200",
  },
};

export function rotuloPadraoLinhaWhatsapp(chave: ChaveLinhaWhatsapp): string {
  switch (chave) {
    case "BAILEYS_LOCAL":
      return "Baileys Teste Local (QR Code)";
    case "META:TESTE_META":
      return "Meta Oficial — Teste Gratuito";
    case "META:PRODUCAO":
      return "Meta Oficial — Produção";
    default:
      return "Todas as linhas conectadas";
  }
}

/**
 * Seleciona qual fluxo ativo deve atender uma mensagem chegada em determinada linha.
 * Prioridade:
 *  1) Fluxo ativo vinculado EXATAMENTE àquela linha (`BAILEYS_LOCAL`, `META:TESTE_META`, `META:PRODUCAO`);
 *  2) Fluxo ativo configurado para `TODAS` as linhas.
 */
export function selecionarFluxoParaLinhaWhatsapp<
  T extends {
    ativo: boolean;
    chaveLinhaWhatsapp: ChaveLinhaWhatsapp;
  },
>(fluxos: T[], chaveLinhaRecebida: Exclude<ChaveLinhaWhatsapp, "TODAS">): T | null {
  const ativos = fluxos.filter((f) => f.ativo);
  const exato = ativos.find((f) => f.chaveLinhaWhatsapp === chaveLinhaRecebida);
  if (exato) return exato;
  return ativos.find((f) => f.chaveLinhaWhatsapp === "TODAS") ?? null;
}
