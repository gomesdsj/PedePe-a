export type PerfilUsuarioAdmin =
  | "SUPER_ADMIN"
  | "GERENTE"
  | "ATENDENTE"
  | "ESTOQUE";

export type ChavePermissaoAdmin =
  | "atender_whatsapp"
  | "gerenciar_mensagens_rapidas"
  | "visualizar_pedidos"
  | "configurar_api_whatsapp"
  | "editar_fluxo_bot"
  | "configurar_chatbot_ia"
  | "gerenciar_lojas_estoque"
  | "gerenciar_usuarios_permissoes";

export type MapaPermissoesAdmin = Record<ChavePermissaoAdmin, boolean>;

export interface DefinicaoPermissao {
  chave: ChavePermissaoAdmin;
  rotulo: string;
  descricao: string;
  grupo: "Atendimento" | "WhatsApp e IA" | "Gestão";
}

export interface DefinicaoPerfilAdmin {
  perfil: PerfilUsuarioAdmin;
  rotulo: string;
  descricao: string;
  permissoes: MapaPermissoesAdmin;
}

export const CATALOGO_PERMISSOES: DefinicaoPermissao[] = [
  {
    chave: "atender_whatsapp",
    rotulo: "Atender na Central WhatsApp",
    descricao: "Ver conversas, assumir atendimento humano e enviar mensagens, fotos e áudios.",
    grupo: "Atendimento",
  },
  {
    chave: "gerenciar_mensagens_rapidas",
    rotulo: "Criar e editar Mensagens Rápidas",
    descricao: "Cadastrar atalhos /comando e textos prontos usados pelos atendentes.",
    grupo: "Atendimento",
  },
  {
    chave: "visualizar_pedidos",
    rotulo: "Visualizar Pedidos e Cotações",
    descricao: "Acompanhar cotações em aberto, ofertas recebidas e fechamentos.",
    grupo: "Atendimento",
  },
  {
    chave: "configurar_api_whatsapp",
    rotulo: "Configurar API WhatsApp e Canais",
    descricao: "Gerenciar tokens da Meta Cloud API, Webhook e laboratório local Baileys.",
    grupo: "WhatsApp e IA",
  },
  {
    chave: "editar_fluxo_bot",
    rotulo: "Editar Fluxo do Chatbot",
    descricao: "Desenhar e salvar etapas, botões e rotas do fluxo automático.",
    grupo: "WhatsApp e IA",
  },
  {
    chave: "configurar_chatbot_ia",
    rotulo: "Configurar Chatbot com IA",
    descricao: "Definir provedor de IA, chave de API criptografada, prompt e gatilhos.",
    grupo: "WhatsApp e IA",
  },
  {
    chave: "gerenciar_lojas_estoque",
    rotulo: "Gerenciar Lojas, Estoque e APIs ERP",
    descricao: "Cadastrar autopeças/CDVs, importar CSV, fotos de peças e integrações ERP.",
    grupo: "Gestão",
  },
  {
    chave: "gerenciar_usuarios_permissoes",
    rotulo: "Gerenciar Usuários e Permissões",
    descricao: "Criar contas da equipe, ativar/desativar acessos e editar matriz de permissões.",
    grupo: "Gestão",
  },
];

export const PERMISSOES_TOTAIS_SUPER_ADMIN: MapaPermissoesAdmin = {
  atender_whatsapp: true,
  gerenciar_mensagens_rapidas: true,
  visualizar_pedidos: true,
  configurar_api_whatsapp: true,
  editar_fluxo_bot: true,
  configurar_chatbot_ia: true,
  gerenciar_lojas_estoque: true,
  gerenciar_usuarios_permissoes: true,
};

export const PERFIS_PADRAO: Record<PerfilUsuarioAdmin, DefinicaoPerfilAdmin> = {
  SUPER_ADMIN: {
    perfil: "SUPER_ADMIN",
    rotulo: "Administrador Geral",
    descricao:
      "Acesso irrestrito a WhatsApp, IA, fluxos, lojas, estoque e gestão da equipe.",
    permissoes: { ...PERMISSOES_TOTAIS_SUPER_ADMIN },
  },
  GERENTE: {
    perfil: "GERENTE",
    rotulo: "Gerente Operacional",
    descricao:
      "Gerencia atendimento, mensagens rápidas, fluxos, IA, lojas e estoque.",
    permissoes: {
      atender_whatsapp: true,
      gerenciar_mensagens_rapidas: true,
      visualizar_pedidos: true,
      configurar_api_whatsapp: true,
      editar_fluxo_bot: true,
      configurar_chatbot_ia: true,
      gerenciar_lojas_estoque: true,
      gerenciar_usuarios_permissoes: false,
    },
  },
  ATENDENTE: {
    perfil: "ATENDENTE",
    rotulo: "Atendente WhatsApp",
    descricao:
      "Opera a Central WhatsApp, usa/cria mensagens rápidas e acompanha pedidos.",
    permissoes: {
      atender_whatsapp: true,
      gerenciar_mensagens_rapidas: true,
      visualizar_pedidos: true,
      configurar_api_whatsapp: false,
      editar_fluxo_bot: false,
      configurar_chatbot_ia: false,
      gerenciar_lojas_estoque: false,
      gerenciar_usuarios_permissoes: false,
    },
  },
  ESTOQUE: {
    perfil: "ESTOQUE",
    rotulo: "Operador de Lojas e Estoque",
    descricao:
      "Cadastra autopeças/CDVs, importa planilhas CSV, fotos e integrações ERP.",
    permissoes: {
      atender_whatsapp: false,
      gerenciar_mensagens_rapidas: false,
      visualizar_pedidos: true,
      configurar_api_whatsapp: false,
      editar_fluxo_bot: false,
      configurar_chatbot_ia: false,
      gerenciar_lojas_estoque: true,
      gerenciar_usuarios_permissoes: false,
    },
  },
};

export const ORDEM_PERFIS_ADMIN: PerfilUsuarioAdmin[] = [
  "SUPER_ADMIN",
  "GERENTE",
  "ATENDENTE",
  "ESTOQUE",
];

export function normalizarPerfilAdmin(valor?: string | null): PerfilUsuarioAdmin {
  if (
    valor === "SUPER_ADMIN" ||
    valor === "GERENTE" ||
    valor === "ATENDENTE" ||
    valor === "ESTOQUE"
  ) {
    return valor;
  }
  // Princípio do menor privilégio: nunca cair em SUPER_ADMIN em caso de valor inválido
  return "ATENDENTE";
}

/**
 * Mescla as permissões base do perfil (vindas do banco ou do padrão) com eventuais
 * ajustes individuais do usuário. `SUPER_ADMIN` sempre preserva acesso total para
 * evitar bloqueio acidental da administração.
 */
export function resolverPermissoesUsuario(parametros: {
  perfil: PerfilUsuarioAdmin;
  permissoesPerfilBanco?: Partial<Record<string, unknown>> | null;
  permissoesIndividuais?: Partial<Record<string, unknown>> | null;
}): MapaPermissoesAdmin {
  if (parametros.perfil === "SUPER_ADMIN") {
    return { ...PERMISSOES_TOTAIS_SUPER_ADMIN };
  }

  const base = { ...PERFIS_PADRAO[parametros.perfil].permissoes };

  for (const item of CATALOGO_PERMISSOES) {
    const valorPerfil = parametros.permissoesPerfilBanco?.[item.chave];
    if (typeof valorPerfil === "boolean") {
      base[item.chave] = valorPerfil;
    }

    const valorIndividual = parametros.permissoesIndividuais?.[item.chave];
    if (typeof valorIndividual === "boolean") {
      base[item.chave] = valorIndividual;
    }
  }

  return base;
}

export function obterRotuloPerfil(perfil: PerfilUsuarioAdmin): string {
  return PERFIS_PADRAO[perfil]?.rotulo ?? "Administrador";
}
