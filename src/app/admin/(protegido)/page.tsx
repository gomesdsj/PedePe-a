import { criarClienteSupabaseServidor } from "@/lib/supabase/clienteServidor";
import { verificarAdministradorServidor } from "@/lib/autenticacao/verificarAdministrador";
import { AcessoRestritoAdmin } from "@/app/admin/(protegido)/AcessoRestritoAdmin";
import { CentralWhatsappPainel } from "@/app/admin/(protegido)/CentralWhatsappPainel";
import { obterCredenciaisCanalMetaAtivo } from "@/lib/whatsapp/metaCloudApi";
import {
  baileysTesteLocalPermitido,
  consultarStatusBaileysLocal,
} from "@/lib/whatsapp/baileysTesteLocal";
import {
  MENSAGENS_RAPIDAS_PADRAO,
  type CategoriaMensagemRapida,
  type MensagemRapidaItem,
} from "@/lib/atendimento/mensagensRapidas";
import {
  formatarTelefoneLegivel,
  type DetalheConversaAtendimento,
  type MensagemHistoricoConversa,
  type StatusEntregaMensagem,
  type TipoMidiaMensagem,
  type TipoRemetenteHistorico,
} from "@/lib/whatsapp/tiposAtendimento";

export const metadata = {
  title: "Central WhatsApp — PedePeça Admin",
};

const FOTO_DEMO_FAROL_SVG =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="420" viewBox="0 0 640 420">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#13202e"/>
          <stop offset="100%" stop-color="#0b131c"/>
        </linearGradient>
      </defs>
      <rect width="640" height="420" fill="url(#bg)"/>
      <rect x="44" y="44" width="552" height="332" rx="26" fill="#182736" stroke="#10b981" stroke-opacity="0.45" stroke-width="2"/>
      <ellipse cx="265" cy="200" rx="145" ry="72" fill="#0f172a" stroke="#38bdf8" stroke-width="4"/>
      <circle cx="215" cy="198" r="36" fill="#e2e8f0" fill-opacity="0.9"/>
      <circle cx="305" cy="202" r="24" fill="#fbbf24" fill-opacity="0.9"/>
      <text x="435" y="170" fill="#10b981" font-family="sans-serif" font-size="16" font-weight="bold">PEÇA CONFERIDA</text>
      <text x="435" y="202" fill="#f8fafc" font-family="sans-serif" font-size="22" font-weight="bold">Farol Direito</text>
      <text x="435" y="230" fill="#cbd5e1" font-family="sans-serif" font-size="17">Onix 2021 (CDV)</text>
      <text x="435" y="264" fill="#94a3b8" font-family="sans-serif" font-size="13">Foto ilustrativa do chat</text>
    </svg>`
  );

const FOTO_DEMO_PIX_SVG =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="360" viewBox="0 0 520 360">
      <rect width="520" height="360" fill="#0f172a"/>
      <rect x="36" y="28" width="448" height="304" rx="22" fill="#1e293b" stroke="#10b981" stroke-width="2"/>
      <text x="64" y="78" fill="#10b981" font-family="sans-serif" font-size="18" font-weight="bold">COMPROVANTE PIX • VALIDAR</text>
      <text x="64" y="132" fill="#ffffff" font-family="sans-serif" font-size="34" font-weight="bold">R$ 580,00</text>
      <text x="64" y="176" fill="#cbd5e1" font-family="sans-serif" font-size="15">Pagador: Funilaria Vale dos Sinos</text>
      <text x="64" y="206" fill="#cbd5e1" font-family="sans-serif" font-size="15">Destino: CDV Hamburgo Velho (RS)</text>
      <text x="64" y="246" fill="#94a3b8" font-family="monospace" font-size="13">Pedido #1041 • Para-choque HB20 2020</text>
      <rect x="64" y="274" width="180" height="32" rx="8" fill="#10b981" fill-opacity="0.2"/>
      <text x="82" y="295" fill="#34d399" font-family="sans-serif" font-size="13" font-weight="bold">Recebido via WhatsApp</text>
    </svg>`
  );

// Pequeno clipe WAV válido (tom suave de 0.6s) para o player de demonstração funcionar de verdade
function gerarWavDemoBase64(): string {
  const sampleRate = 8000;
  const numSamples = 4800;
  const buf = Buffer.alloc(44 + numSamples);
  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + numSamples, 4);
  buf.write("WAVEfmt ", 8);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate, 28);
  buf.writeUInt16LE(1, 32);
  buf.writeUInt16LE(8, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(numSamples, 40);
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const amp = Math.sin(2 * Math.PI * 440 * t) * Math.exp(-t * 4);
    buf[44 + i] = Math.round(128 + amp * 42);
  }
  return `data:audio/wav;base64,${buf.toString("base64")}`;
}

const AUDIO_DEMO_WAV = gerarWavDemoBase64();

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
    ultimaMensagemPreview: "📷 Foto enviada da peça antiga + Top 3 enviado",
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
        tipoMidia: "TEXTO",
      },
      {
        id: "d1-foto",
        tipoRemetente: "USUARIO",
        nomeRemetente: "Oficina Mecânica Silva",
        texto: "Segue a foto do farol quebrado para conferir o encaixe.",
        horario: "14:11",
        tipoMidia: "IMAGEM",
        urlMidia: FOTO_DEMO_FAROL_SVG,
      },
      {
        id: "d1-audio",
        tipoRemetente: "USUARIO",
        nomeRemetente: "Oficina Mecânica Silva",
        texto: "Áudio da oficina (explicando urgência para hoje)",
        horario: "14:11",
        tipoMidia: "AUDIO",
        urlMidia: AUDIO_DEMO_WAV,
        duracaoSegundos: 6,
      },
      {
        id: "d1-3",
        tipoRemetente: "BOT",
        nomeRemetente: "Bot PedePeça",
        texto:
          "Encontrei o *Top 3* em Criciúma/SC:\n\n1️⃣ *R$ 320,00* — Usada CDV • Hoje em 45 min • ★ 4.9\n2️⃣ *R$ 410,00* — Paralela Nova • Hoje em 30 min • ★ 5.0\n3️⃣ *R$ 489,00* — Nova (Parceiro Online) • 2 dias",
        horario: "14:14",
        botoes: ["Escolher 1", "Escolher 2", "Ver Opção 3"],
        tipoMidia: "TEXTO",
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
    ultimaMensagemPreview: "📷 Comprovante Pix R$ 580,00 enviado",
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
        tipoMidia: "TEXTO",
      },
      {
        id: "d2-2",
        tipoRemetente: "BOT",
        nomeRemetente: "Bot PedePeça",
        texto:
          "Pedido *#1041* confirmado com CDV parceiro de Novo Hamburgo/RS (*R$ 580,00*). Envie o comprovante Pix para liberar o motoboy.",
        horario: "13:48",
        tipoMidia: "TEXTO",
      },
      {
        id: "d2-3",
        tipoRemetente: "USUARIO",
        nomeRemetente: "Funilaria Vale dos Sinos",
        texto: "Acabei de mandar o Pix de R$ 580,00, consegue confirmar?",
        horario: "13:52",
        tipoMidia: "IMAGEM",
        urlMidia: FOTO_DEMO_PIX_SVG,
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

export default async function PaginaPrincipalWhatsappAdmin({
  searchParams,
}: {
  searchParams?: Promise<{ conversa?: string }>;
}) {
  const parametrosUrl = searchParams ? await searchParams : {};
  const telefoneSolicitado = parametrosUrl.conversa?.trim() || undefined;
  const [verificacao, clienteSupabase] = await Promise.all([
    verificarAdministradorServidor(),
    criarClienteSupabaseServidor(),
  ]);

  if (!verificacao.autorizado || !verificacao.permissoes.atender_whatsapp) {
    const rotaAlternativa =
      verificacao.autorizado && verificacao.permissoes.gerenciar_lojas_estoque
        ? "/admin/estoque"
        : "/admin/pedidos";
    return (
      <AcessoRestritoAdmin
        titulo="Central WhatsApp restrita pelo seu perfil"
        descricao="Seu perfil atual não possui permissão para visualizar ou responder conversas de WhatsApp. Use o menu lateral para acessar seus módulos liberados."
        rotaRetorno={rotaAlternativa}
        rotuloRetorno="Ir para módulo liberado"
      />
    );
  }

  const emailAdmin = verificacao.email;

  const [
    { count: totalAfiliadosAtivos },
    { count: totalPecasCatalogo },
    sessoesResultado0013,
    { data: oficinasBanco },
    { data: afiliadosBanco },
    { data: mensagensRapidasBanco, error: erroMensagensRapidas },
    { count: totalArquivadasBanco },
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
        "phone, role, current_step, context, updated_at, bot_paused, assigned_admin_email, last_message_preview, status, protocol_number, purchase_started_at"
      )
      .neq("status", "ENCERRADA")
      .order("updated_at", { ascending: false })
      .limit(30),
    clienteSupabase.from("workshops").select("phone, name, city"),
    clienteSupabase.from("suppliers").select("phone, name, city"),
    clienteSupabase
      .from("quick_replies")
      .select(
        "id, shortcut, title, category, body, is_active, usage_count, created_by_email"
      )
      .eq("is_active", true)
      .order("title", { ascending: true })
      .limit(40),
    clienteSupabase
      .from("archived_conversations")
      .select("id", { count: "exact", head: true }),
  ]);

  // Fallback seguro caso a migração 0013 ainda não tenha sido aplicada no Supabase
  let sessoesBanco: Array<{
    phone: string;
    role: string;
    current_step: string;
    context: unknown;
    updated_at: string;
    bot_paused: boolean;
    assigned_admin_email: string | null;
    last_message_preview: string | null;
    protocol_number?: string | null;
    purchase_started_at?: string | null;
  }> = [];
  let erroSessoesColunas = false;

  if (sessoesResultado0013.error) {
    const legadoSessoes = await clienteSupabase
      .from("whatsapp_sessions")
      .select(
        "phone, role, current_step, context, updated_at, bot_paused, assigned_admin_email, last_message_preview"
      )
      .order("updated_at", { ascending: false })
      .limit(30);
    sessoesBanco = legadoSessoes.data ?? [];
    erroSessoesColunas = Boolean(legadoSessoes.error);
  } else {
    sessoesBanco = sessoesResultado0013.data ?? [];
  }

  const telefonesSessoes = sessoesBanco.map((s) => s.phone);
  let mensagensRecentesBanco: Array<{
    id: string;
    phone: string;
    sender_type: string;
    sender_label: string;
    body: string;
    interactive_buttons: unknown;
    delivery_status: string;
    media_type: string | null;
    media_url: string | null;
    media_mime_type: string | null;
    media_duration_seconds: number | null;
    created_at: string;
  }> = [];
  let erroMensagens = false;

  if (telefonesSessoes.length > 0) {
    const resMsgsAtivas = await clienteSupabase
      .from("whatsapp_messages")
      .select(
        "id, phone, sender_type, sender_label, body, interactive_buttons, delivery_status, media_type, media_url, media_mime_type, media_duration_seconds, created_at"
      )
      .in("phone", telefonesSessoes)
      .is("archive_id", null)
      .order("created_at", { ascending: false })
      .limit(500);

    if (resMsgsAtivas.error) {
      const resMsgsLegado = await clienteSupabase
        .from("whatsapp_messages")
        .select(
          "id, phone, sender_type, sender_label, body, interactive_buttons, delivery_status, media_type, media_url, media_mime_type, media_duration_seconds, created_at"
        )
        .in("phone", telefonesSessoes)
        .order("created_at", { ascending: false })
        .limit(500);
      mensagensRecentesBanco = resMsgsLegado.data ?? [];
      erroMensagens = Boolean(resMsgsLegado.error);
    } else {
      mensagensRecentesBanco = resMsgsAtivas.data ?? [];
    }
  }

  // Reverte para ordem cronológica crescente por conversa sem nunca perder mensagens recentes
  const mensagensBanco = [...(mensagensRecentesBanco ?? [])].reverse();

  const mensagensRapidas: MensagemRapidaItem[] =
    erroMensagensRapidas || !mensagensRapidasBanco || mensagensRapidasBanco.length === 0
      ? MENSAGENS_RAPIDAS_PADRAO
      : mensagensRapidasBanco.map((item) => ({
          id: item.id,
          atalho: item.shortcut,
          titulo: item.title,
          categoria: item.category as CategoriaMensagemRapida,
          corpo: item.body,
          ativa: Boolean(item.is_active),
          totalUsos: Number(item.usage_count ?? 0),
          criadoPorEmail: item.created_by_email ?? null,
        }));

  const migracaoPendente = Boolean(erroMensagens || erroSessoesColunas);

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
      tipoMidia: (m.media_type as TipoMidiaMensagem) ?? "TEXTO",
      urlMidia: m.media_url ?? null,
      mimeMidia: m.media_mime_type ?? null,
      duracaoSegundos: m.media_duration_seconds ?? null,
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
      const contextoSessao =
        s.context && typeof s.context === "object"
          ? (s.context as { nomePerfilWhatsapp?: string })
          : null;
      const nomePerfilSalvo = contextoSessao?.nomePerfilWhatsapp?.trim();

      return {
        id: `real-${s.phone}`,
        telefone: s.phone,
        telefoneExibicao: formatarTelefoneLegivel(s.phone),
        nomeContato:
          infoContato?.nome ??
          nomePerfilSalvo ??
          (s.role === "WORKSHOP" ? "Oficina WhatsApp" : "Lojista WhatsApp"),
        papel: s.role === "WORKSHOP" ? "OFICINA" : "LOJISTA",
        cidade: infoContato?.cidade ?? "Cidade não informada",
        etapaAtual: s.current_step,
        botPausado: Boolean(s.bot_paused),
        atendenteResponsavel: s.assigned_admin_email ?? null,
        numeroProtocolo: s.protocol_number ?? null,
        compraIniciadaEm: s.purchase_started_at ?? null,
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

  const canalMetaAtivo = await obterCredenciaisCanalMetaAtivo();
  const statusBaileysLocal =
    !canalMetaAtivo && baileysTesteLocalPermitido()
      ? await consultarStatusBaileysLocal()
      : null;

  const baileysConectado = statusBaileysLocal?.status === "CONECTADO";
  const whatsappMetaConectado = Boolean(canalMetaAtivo) || baileysConectado;
  const rotuloCanalWhatsapp = canalMetaAtivo
    ? canalMetaAtivo.origem === "AMBIENTE"
      ? "Meta Cloud API (.env)"
      : canalMetaAtivo.ambiente === "TESTE_META"
        ? "Meta Teste Gratuito Online"
        : "Meta Produção Online"
    : baileysConectado
      ? `Baileys Teste Local Online${statusBaileysLocal?.numeroConectado ? ` (+${statusBaileysLocal.numeroConectado})` : ""}`
      : undefined;

  return (
    <CentralWhatsappPainel
      emailAdmin={emailAdmin}
      whatsappMetaConectado={whatsappMetaConectado}
      rotuloCanalWhatsapp={rotuloCanalWhatsapp}
      migracao0005Pendente={migracaoPendente}
      totalAfiliadosAtivos={totalAfiliadosAtivos ?? 0}
      totalPecasCatalogo={totalPecasCatalogo ?? 0}
      conversasIniciais={conversasIniciais}
      mensagensRapidas={mensagensRapidas}
      telefoneInicialSolicitado={telefoneSolicitado}
      totalArquivadas={totalArquivadasBanco ?? 0}
    />
  );
}
