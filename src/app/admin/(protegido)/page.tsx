import { criarClienteSupabaseServidor } from "@/lib/supabase/clienteServidor";
import { verificarAdministradorServidor } from "@/lib/autenticacao/verificarAdministrador";
import { CentralWhatsappPainel } from "@/app/admin/(protegido)/CentralWhatsappPainel";
import {
  formatarTelefoneLegivel,
  type DetalheConversaAtendimento,
  type MensagemHistoricoConversa,
  type StatusEntregaMensagem,
  type TipoRemetenteHistorico,
} from "@/lib/whatsapp/tiposAtendimento";

export const metadata = {
  title: "Central WhatsApp — PedePeça Admin",
};

const CONVERSAS_DEMONSTRACAO: DetalheConversaAtendimento[] = [
  {
    id: "demo-oficina-criciuma",
    telefone: "5548999112233",
    telefoneExibicao: "+55 (48) 99911-2233",
    nomeContato: "Oficina Mecânica Silva",
    papel: "OFICINA",
    cidade: "Criciúma/SC",
    etapaAtual: "SELECTING_OFFER",
    botPausado: false,
    atendenteResponsavel: null,
    ehDemonstracao: true,
    ultimaMensagemPreview: "Encontrei o Top 3 em Criciúma/SC (60% preço + 40% prazo)",
    ultimoHorario: "14:14",
    resumoVerificacao: {
      pecaAtual: "Farol direito Onix 2021",
      condicaoDesejada: "Usada CDV ou Paralela",
      statusCotacao: "Top 3 enviado",
      totalOfertas: 3,
      melhorOfertaResumo: "R$ 320,00 (Usada CDV • Hoje em 45 min)",
      pagamentoStatus: "Aguardando escolha da oficina",
    },
    historico: [
      {
        id: "d1-1",
        tipoRemetente: "USUARIO",
        nomeRemetente: "Oficina Mecânica Silva",
        texto: "Boa tarde! Preciso de um farol direito Onix 2021, pode ser usado CDV ou paralelo.",
        horario: "14:10",
      },
      {
        id: "d1-2",
        tipoRemetente: "BOT",
        nomeRemetente: "Bot PedePeça",
        texto: "Show! Já disparei para as lojas e CDVs credenciados de Criciúma/SC. Em instantes envio o Top 3.",
        horario: "14:10",
      },
      {
        id: "d1-3",
        tipoRemetente: "BOT",
        nomeRemetente: "Bot PedePeça",
        texto:
          "Encontrei o *Top 3* em Criciúma/SC:\n\n1️⃣ *R$ 320,00* — Usada CDV • Hoje em 45 min • ★ 4.9\n2️⃣ *R$ 410,00* — Paralela Nova • Hoje em 30 min • ★ 5.0\n3️⃣ *R$ 489,00* — Nova (Parceiro Online) • 2 dias",
        horario: "14:14",
        botoes: ["Escolher 1", "Escolher 2", "Ver Opção 3"],
      },
    ],
  },
  {
    id: "demo-funilaria-sl",
    telefone: "5551998445566",
    telefoneExibicao: "+55 (51) 99844-5566",
    nomeContato: "Funilaria Vale dos Sinos",
    papel: "OFICINA",
    cidade: "São Leopoldo/RS",
    etapaAtual: "AGUARDANDO_COMPROVANTE_PIX",
    botPausado: true,
    atendenteResponsavel: "admin@pedepeca.com.br",
    ehDemonstracao: true,
    ultimaMensagemPreview: "Acabei de mandar o Pix de R$ 580,00, consegue confirmar?",
    ultimoHorario: "13:52",
    resumoVerificacao: {
      pecaAtual: "Para-choque dianteiro HB20 2020",
      condicaoDesejada: "Usada CDV",
      statusCotacao: "Pedido #1041 aguardando validação",
      totalOfertas: 2,
      melhorOfertaResumo: "R$ 580,00 (CDV Novo Hamburgo • Hoje em 1h)",
      pagamentoStatus: "Comprovante Pix em conferência humana",
    },
    historico: [
      {
        id: "d2-1",
        tipoRemetente: "USUARIO",
        nomeRemetente: "Funilaria Vale dos Sinos",
        texto: "Para-choque dianteiro HB20 2020 original usado de CDV.",
        horario: "13:40",
      },
      {
        id: "d2-2",
        tipoRemetente: "BOT",
        nomeRemetente: "Bot PedePeça",
        texto:
          "Pedido *#1041* confirmado com CDV parceiro de Novo Hamburgo/RS (*R$ 580,00*). Envie o comprovante Pix para liberar o motoboy.",
        horario: "13:48",
      },
      {
        id: "d2-3",
        tipoRemetente: "USUARIO",
        nomeRemetente: "Funilaria Vale dos Sinos",
        texto: "Acabei de mandar o Pix de R$ 580,00, consegue confirmar se caiu certinho?",
        horario: "13:52",
      },
      {
        id: "d2-4",
        tipoRemetente: "SISTEMA",
        nomeRemetente: "Sistema PedePeça",
        texto: "Atendente assumiu a conversa — Bot pausado para conferência do Pix.",
        horario: "13:53",
      },
    ],
  },
  {
    id: "demo-cdv-nh",
    telefone: "5551997228899",
    telefoneExibicao: "+55 (51) 99722-8899",
    nomeContato: "CDV Hamburgo Velho (Lojista)",
    papel: "LOJISTA",
    cidade: "Novo Hamburgo/RS",
    etapaAtual: "PEDIDO_DESPACHADO",
    botPausado: false,
    atendenteResponsavel: null,
    ehDemonstracao: true,
    ultimaMensagemPreview: "Peça embalada com etiqueta Detran, motoboy saiu!",
    ultimoHorario: "11:25",
    resumoVerificacao: {
      pecaAtual: "Retrovisor esquerdo Gol G7 2019",
      condicaoDesejada: "Usada CDV",
      statusCotacao: "Pedido #1039 concluído",
      totalOfertas: 1,
      melhorOfertaResumo: "R$ 190,00 • Entrega Hoje 40 min",
      pagamentoStatus: "Pago na entrega (Motoboy)",
    },
    historico: [
      {
        id: "d3-1",
        tipoRemetente: "BOT",
        nomeRemetente: "Bot PedePeça",
        texto: "Nova Cotação #1039 (São Leopoldo/RS): *Retrovisor esquerdo Gol G7 2019* (Usada CDV). Você tem hoje?",
        horario: "10:55",
        botoes: ["Tenho a peça", "Não tenho"],
      },
      {
        id: "d3-2",
        tipoRemetente: "USUARIO",
        nomeRemetente: "CDV Hamburgo Velho",
        texto: "190 — Hoje em 40 min",
        horario: "10:58",
      },
      {
        id: "d3-3",
        tipoRemetente: "BOT",
        nomeRemetente: "Bot PedePeça",
        texto: "✅ Pedido *#1039* fechado! Oficina escolheu *Pagar na Entrega*.",
        horario: "11:10",
      },
      {
        id: "d3-4",
        tipoRemetente: "USUARIO",
        nomeRemetente: "CDV Hamburgo Velho",
        texto: "Peça embalada com etiqueta Detran, motoboy saiu!",
        horario: "11:25",
      },
    ],
  },
];

function formatarHoraIsoBr(iso: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  }).format(new Date(iso));
}

export default async function PaginaPrincipalWhatsappAdmin() {
  const [verificacao, clienteSupabase] = await Promise.all([
    verificarAdministradorServidor(),
    criarClienteSupabaseServidor(),
  ]);

  const emailAdmin = verificacao.autorizado
    ? verificacao.email
    : "admin@pedepeca.com.br";

  const [
    { count: totalAfiliadosAtivos },
    { count: totalPecasCatalogo },
    { data: sessoesBanco, error: erroSessoesColunas },
    { data: mensagensBanco, error: erroMensagens },
    { data: oficinasBanco },
    { data: afiliadosBanco },
  ] = await Promise.all([
    clienteSupabase
      .from("suppliers")
      .select("id", { count: "exact", head: true })
      .eq("is_active", true),
    clienteSupabase
      .from("parts_catalog")
      .select("id", { count: "exact", head: true })
      .eq("in_stock", true),
    clienteSupabase
      .from("whatsapp_sessions")
      .select(
        "phone, role, current_step, updated_at, bot_paused, assigned_admin_email, last_message_preview"
      )
      .order("updated_at", { ascending: false })
      .limit(30),
    clienteSupabase
      .from("whatsapp_messages")
      .select(
        "id, phone, sender_type, sender_label, body, interactive_buttons, delivery_status, created_at"
      )
      .order("created_at", { ascending: true })
      .limit(300),
    clienteSupabase.from("workshops").select("phone, name, city"),
    clienteSupabase.from("suppliers").select("phone, name, city"),
  ]);

  const migracao0005Pendente = Boolean(erroMensagens || erroSessoesColunas);

  const mapaOficinas = new Map(
    (oficinasBanco ?? []).map((w) => [w.phone, { nome: w.name, cidade: w.city }])
  );
  const mapaAfiliados = new Map(
    (afiliadosBanco ?? []).map((s) => [s.phone, { nome: s.name, cidade: s.city }])
  );

  const mensagensPorTelefone = new Map<string, MensagemHistoricoConversa[]>();
  for (const m of mensagensBanco ?? []) {
    const lista = mensagensPorTelefone.get(m.phone) ?? [];
    lista.push({
      id: m.id,
      tipoRemetente: m.sender_type as TipoRemetenteHistorico,
      nomeRemetente: m.sender_label,
      texto: m.body,
      horario: formatarHoraIsoBr(m.created_at),
      dataIso: m.created_at,
      botoes: Array.isArray(m.interactive_buttons)
        ? (m.interactive_buttons as string[])
        : undefined,
      statusEntrega: m.delivery_status as StatusEntregaMensagem,
    });
    mensagensPorTelefone.set(m.phone, lista);
  }

  const conversasReais: DetalheConversaAtendimento[] = (sessoesBanco ?? []).map(
    (s) => {
      const infoContato =
        s.role === "WORKSHOP"
          ? mapaOficinas.get(s.phone)
          : mapaAfiliados.get(s.phone);
      const historico = mensagensPorTelefone.get(s.phone) ?? [
        {
          id: `sessao-${s.phone}`,
          tipoRemetente: "SISTEMA",
          nomeRemetente: "Sistema PedePeça",
          texto: `Sessão registrada na etapa ${s.current_step}.`,
          horario: formatarHoraIsoBr(s.updated_at),
        },
      ];
      const ultima = historico[historico.length - 1];

      return {
        id: `real-${s.phone}`,
        telefone: s.phone,
        telefoneExibicao: formatarTelefoneLegivel(s.phone),
        nomeContato:
          infoContato?.nome ??
          (s.role === "WORKSHOP" ? "Oficina WhatsApp" : "Lojista WhatsApp"),
        papel: s.role === "WORKSHOP" ? "OFICINA" : "LOJISTA",
        cidade: infoContato?.cidade ?? "Cidade não informada",
        etapaAtual: s.current_step,
        botPausado: Boolean(s.bot_paused),
        atendenteResponsavel: s.assigned_admin_email ?? null,
        ehDemonstracao: false,
        ultimaMensagemPreview:
          s.last_message_preview ?? ultima?.texto ?? `Etapa: ${s.current_step}`,
        ultimoHorario: ultima?.horario ?? formatarHoraIsoBr(s.updated_at),
        resumoVerificacao: {
          pecaAtual: "Verificar no histórico da conversa",
          condicaoDesejada: "Conforme sessão ativa",
          statusCotacao: s.current_step,
          totalOfertas: 0,
          melhorOfertaResumo: "Acompanhe em Pedidos e Cotações",
          pagamentoStatus: s.bot_paused
            ? "Em acompanhamento humano"
            : "Fluxo automático do Bot",
        },
        historico,
      };
    }
  );

  const conversasIniciais =
    conversasReais.length > 0
      ? [...conversasReais, ...CONVERSAS_DEMONSTRACAO]
      : CONVERSAS_DEMONSTRACAO;

  const whatsappMetaConectado = Boolean(
    process.env.WHATSAPP_ID_NUMERO_TELEFONE &&
      process.env.WHATSAPP_TOKEN_ACESSO
  );

  return (
    <CentralWhatsappPainel
      emailAdmin={emailAdmin}
      whatsappMetaConectado={whatsappMetaConectado}
      migracao0005Pendente={migracao0005Pendente}
      totalAfiliadosAtivos={totalAfiliadosAtivos ?? 0}
      totalPecasCatalogo={totalPecasCatalogo ?? 0}
      conversasIniciais={conversasIniciais}
    />
  );
}
