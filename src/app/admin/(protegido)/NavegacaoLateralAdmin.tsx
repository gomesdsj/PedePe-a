"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Archive,
  Bell,
  BellRing,
  Bot,
  Boxes,
  Building2,
  ChevronDown,
  ClipboardList,
  ExternalLink,
  GitBranch,
  Headset,
  Inbox,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageCircle,
  MessageSquarePlus,
  Package,
  Plug,
  Radio,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Store,
  Users,
  Wallet,
  Wrench,
  X,
} from "lucide-react";
import { encerrarSessaoAdmin } from "@/lib/admin/acoesAdmin";
import { BotaoAlternarTema } from "@/components/BotaoAlternarTema";
import {
  PainelEToastNotificacoesFila,
  useNotificacoesFila,
} from "@/app/admin/(protegido)/NotificacoesFilaAdmin";
import {
  obterRotuloPerfil,
  type ChavePermissaoAdmin,
  type MapaPermissoesAdmin,
  type PerfilUsuarioAdmin,
} from "@/lib/usuarios/permissoes";

interface SubitemMenu {
  href: string;
  rotulo: string;
  rotuloCurto: string;
  subtitulo: string;
  icone: React.ComponentType<{ className?: string }>;
  corIcone: string;
  permissao: ChavePermissaoAdmin;
  sempreVisivel?: boolean;
  correspondenciaExata?: boolean;
}

interface GrupoMenuLateral {
  id: string;
  titulo: string;
  subtitulo: string;
  icone: React.ComponentType<{ className?: string }>;
  corIcone: string;
  subitens: SubitemMenu[];
}

const GRUPOS_MENU_LATERAL: GrupoMenuLateral[] = [
  {
    id: "atendimento",
    titulo: "Atendimento",
    subtitulo: "Chat e mensagens rápidas",
    icone: Headset,
    corIcone: "text-green-400",
    subitens: [
      {
        href: "/admin",
        rotulo: "Central WhatsApp",
        rotuloCurto: "WhatsApp",
        subtitulo: "Conversas e histórico",
        icone: MessageCircle,
        corIcone: "text-green-400",
        permissao: "atender_whatsapp",
        correspondenciaExata: true,
      },
      {
        href: "/admin/filas",
        rotulo: "Filas de Atendimento",
        rotuloCurto: "Filas",
        subtitulo: "Equipes e notificações",
        icone: Inbox,
        corIcone: "text-orange-400",
        permissao: "atender_whatsapp",
      },
      {
        href: "/admin/arquivados",
        rotulo: "Conversas Arquivadas",
        rotuloCurto: "Arquivo",
        subtitulo: "Histórico e protocolos",
        icone: Archive,
        corIcone: "text-amber-300",
        permissao: "atender_whatsapp",
      },
      {
        href: "/admin/mensagens-rapidas",
        rotulo: "Mensagens Rápidas",
        rotuloCurto: "Rápidas",
        subtitulo: "Criar atalhos /comando",
        icone: MessageSquarePlus,
        corIcone: "text-emerald-300",
        permissao: "gerenciar_mensagens_rapidas",
      },
      {
        href: "/admin/oficinas",
        rotulo: "Oficinas (Clientes)",
        rotuloCurto: "Oficinas",
        subtitulo: "CRM de oficinas B2B",
        icone: Building2,
        corIcone: "text-emerald-400",
        permissao: "visualizar_pedidos",
      },
      {
        href: "/admin/pedidos",
        rotulo: "Pedidos e Cotações",
        rotuloCurto: "Pedidos",
        subtitulo: "Top 3 e fechamentos",
        icone: ClipboardList,
        corIcone: "text-sky-300",
        permissao: "visualizar_pedidos",
      },
    ],
  },
  {
    id: "config_whatsapp_ia",
    titulo: "WhatsApp, Bot e IA",
    subtitulo: "API, fluxo e chatbot IA",
    icone: SlidersHorizontal,
    corIcone: "text-orange-400",
    subitens: [
      {
        href: "/admin/canais",
        rotulo: "API WhatsApp e Canais",
        rotuloCurto: "API Whats",
        subtitulo: "Meta Oficial, Webhook e QR",
        icone: Radio,
        corIcone: "text-green-300",
        permissao: "configurar_api_whatsapp",
      },
      {
        href: "/admin/fluxos",
        rotulo: "Fluxo do Chatbot",
        rotuloCurto: "Fluxos",
        subtitulo: "Editor visual de etapas",
        icone: GitBranch,
        corIcone: "text-orange-400",
        permissao: "editar_fluxo_bot",
      },
      {
        href: "/admin/chatbot-ia",
        rotulo: "Chatbot com IA",
        rotuloCurto: "Bot IA",
        subtitulo: "Provedor, chave e prompt",
        icone: Sparkles,
        corIcone: "text-amber-300",
        permissao: "configurar_chatbot_ia",
      },
    ],
  },
  {
    id: "usuarios_permissoes",
    titulo: "Usuários e Permissões",
    subtitulo: "Equipe e controle de acesso",
    icone: ShieldCheck,
    corIcone: "text-sky-300",
    subitens: [
      {
        href: "/admin/usuarios",
        rotulo: "Equipe e Usuários",
        rotuloCurto: "Usuários",
        subtitulo: "Contas e status ativo",
        icone: Users,
        corIcone: "text-sky-300",
        permissao: "gerenciar_usuarios_permissoes",
        correspondenciaExata: true,
      },
      {
        href: "/admin/usuarios/permissoes",
        rotulo: "Perfis e Permissões",
        rotuloCurto: "Permissões",
        subtitulo: "Matriz RBAC por cargo",
        icone: KeyRound,
        corIcone: "text-orange-300",
        permissao: "gerenciar_usuarios_permissoes",
      },
      {
        href: "/admin/configuracoes",
        rotulo: "Configurações e Conta",
        rotuloCurto: "Conta",
        subtitulo: "Senha e diagnóstico",
        icone: Settings,
        corIcone: "text-blue-300",
        permissao: "visualizar_pedidos",
        sempreVisivel: true,
      },
    ],
  },
  {
    id: "lojas_estoque",
    titulo: "Lojas e Estoque",
    subtitulo: "Parceiros, fotos e ERP",
    icone: Store,
    corIcone: "text-amber-300",
    subitens: [
      {
        href: "/admin/erp-pecas",
        rotulo: "ERP de Peças",
        rotuloCurto: "ERP",
        subtitulo: "Saldos, custos e giro",
        icone: Boxes,
        corIcone: "text-orange-400",
        permissao: "gerenciar_lojas_estoque",
      },
      {
        href: "/admin/afiliados",
        rotulo: "Lojas e CDVs",
        rotuloCurto: "Lojas",
        subtitulo: "Cadastro de parceiros",
        icone: Store,
        corIcone: "text-amber-300",
        permissao: "gerenciar_lojas_estoque",
      },
      {
        href: "/admin/estoque",
        rotulo: "Estoque / CSV",
        rotuloCurto: "Estoque",
        subtitulo: "Peças com foto e CSV",
        icone: Package,
        corIcone: "text-blue-300",
        permissao: "gerenciar_lojas_estoque",
      },
      {
        href: "/admin/integracoes",
        rotulo: "APIs de Estoque",
        rotuloCurto: "APIs ERP",
        subtitulo: "ERP Pull e Push",
        icone: Plug,
        corIcone: "text-sky-300",
        permissao: "gerenciar_lojas_estoque",
      },
      {
        href: "/admin/financeiro",
        rotulo: "Financeiro e Planos",
        rotuloCurto: "Financeiro",
        subtitulo: "GMV, MRR e CSV",
        icone: Wallet,
        corIcone: "text-green-400",
        permissao: "visualizar_pedidos",
      },
      {
        href: "/admin/visao-geral",
        rotulo: "Visão Geral",
        rotuloCurto: "Metas",
        subtitulo: "Cidades-piloto",
        icone: LayoutDashboard,
        corIcone: "text-orange-300",
        permissao: "visualizar_pedidos",
      },
    ],
  },
];

interface PropriedadesNavegacaoLateral {
  emailAdmin: string;
  nomeAdmin: string;
  perfilAdmin: PerfilUsuarioAdmin;
  permissoes: MapaPermissoesAdmin;
}

export function NavegacaoLateralAdmin({
  emailAdmin,
  nomeAdmin,
  perfilAdmin,
  permissoes,
}: PropriedadesNavegacaoLateral) {
  const caminhoAtual = usePathname();
  const [menuMobileAberto, setMenuMobileAberto] = useState(false);
  const [notificacoesAbertas, setNotificacoesAbertas] = useState(false);
  const notif = useNotificacoesFila();

  const estaAtivo = (item: SubitemMenu) => {
    if (item.correspondenciaExata) {
      return caminhoAtual === item.href;
    }
    return caminhoAtual === item.href || caminhoAtual.startsWith(`${item.href}/`);
  };

  const gruposPermitidos = useMemo(() => {
    return GRUPOS_MENU_LATERAL.map((grupo) => ({
      ...grupo,
      subitens: grupo.subitens.filter(
        (sub) => sub.sempreVisivel || permissoes[sub.permissao]
      ),
    })).filter((grupo) => grupo.subitens.length > 0);
  }, [permissoes]);

  const idGrupoAtivo = useMemo(() => {
    for (const grupo of gruposPermitidos) {
      if (grupo.subitens.some((sub) => estaAtivo(sub))) {
        return grupo.id;
      }
    }
    return "atendimento";
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [caminhoAtual, gruposPermitidos]);

  const [gruposAbertos, setGruposAbertos] = useState<Record<string, boolean>>({
    atendimento: true,
    config_whatsapp_ia: true,
    usuarios_permissoes: false,
    lojas_estoque: false,
  });

  // Garante que o grupo da página atual abra automaticamente ao navegar
  useEffect(() => {
    setGruposAbertos((anterior) => ({
      ...anterior,
      [idGrupoAtivo]: true,
    }));
  }, [idGrupoAtivo]);

  const alternarGrupo = (idGrupo: string) => {
    setGruposAbertos((anterior) => ({
      ...anterior,
      [idGrupo]: !anterior[idGrupo],
    }));
  };

  const todosSubitens = useMemo(
    () => gruposPermitidos.flatMap((g) => g.subitens),
    [gruposPermitidos]
  );

  const tituloPaginaMobile =
    todosSubitens.find((item) => estaAtivo(item))?.rotulo ?? "PedePeça Admin";

  const atalhosMobile = useMemo(() => {
    const prioridades = [
      "/admin",
      "/admin/mensagens-rapidas",
      "/admin/canais",
      "/admin/chatbot-ia",
      "/admin/usuarios",
      "/admin/estoque",
    ];
    const selecionados: SubitemMenu[] = [];
    for (const rota of prioridades) {
      const encontrado = todosSubitens.find((s) => s.href === rota);
      if (encontrado && selecionados.length < 4) {
        selecionados.push(encontrado);
      }
    }
    return selecionados;
  }, [todosSubitens]);

  const conteudoSidebar = (
    <div className="flex h-full flex-col justify-between bg-[#0f294a] p-4 text-white">
      <div className="space-y-5">
        <div className="flex items-center justify-between px-1">
          <Link
            href="/admin"
            onClick={() => setMenuMobileAberto(false)}
            className="flex items-center gap-2.5"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-600 text-white shadow-md shadow-orange-950/40">
              <Wrench className="h-5 w-5" strokeWidth={2.5} />
            </span>
            <div className="leading-tight">
              <span className="block text-base font-extrabold tracking-tight text-white">
                Pede<span className="text-orange-400">Peça</span>
              </span>
              <span className="block text-[10px] font-semibold text-blue-200/75">
                Central Automotiva
              </span>
            </div>
          </Link>

          <button
            type="button"
            onClick={() => setMenuMobileAberto(false)}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-blue-200 hover:bg-white/10 hover:text-white lg:hidden"
            aria-label="Fechar menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Botão de Notificações da Fila ao Vivo (Sidebar Desktop/Mobile) */}
        <button
          type="button"
          onClick={() => {
            setMenuMobileAberto(false);
            setNotificacoesAbertas(true);
            void notif.recarregar();
          }}
          className={`flex min-h-[42px] w-full items-center justify-between gap-2 rounded-2xl border px-3 py-2 text-left transition ${
            notif.naoLidas > 0
              ? "border-orange-400/60 bg-orange-500/20 text-white hover:bg-orange-500/30"
              : "border-white/15 bg-white/[0.06] text-blue-100 hover:bg-white/10"
          }`}
        >
          <span className="flex items-center gap-2 text-xs font-extrabold">
            {notif.naoLidas > 0 ? (
              <BellRing className="h-4 w-4 animate-pulse text-orange-300" />
            ) : (
              <Bell className="h-4 w-4 text-blue-200" />
            )}
            Notificações da Fila
          </span>
          <span
            className={`numero-tabular rounded-full px-2 py-0.5 text-[11px] font-extrabold ${
              notif.naoLidas > 0
                ? "bg-orange-500 text-white"
                : "bg-white/15 text-blue-100"
            }`}
          >
            {notif.naoLidas}
          </span>
        </button>

        {/* Menus Principais com Submenus Expansíveis */}
        <nav aria-label="Menu principal do painel" className="space-y-2">
          {gruposPermitidos.map((grupo) => {
            const IconeGrupo = grupo.icone;
            const aberto = Boolean(gruposAbertos[grupo.id]);
            const grupoContemAtivo = grupo.subitens.some((sub) =>
              estaAtivo(sub)
            );

            return (
              <div
                key={grupo.id}
                className={`rounded-2xl transition ${
                  grupoContemAtivo ? "bg-white/[0.06]" : "bg-transparent"
                }`}
              >
                <button
                  type="button"
                  onClick={() => alternarGrupo(grupo.id)}
                  aria-expanded={aberto}
                  className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-2xl px-3 py-2 text-left transition ${
                    grupoContemAtivo
                      ? "text-white"
                      : "text-blue-100/85 hover:bg-white/[0.07] hover:text-white"
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <IconeGrupo
                      className={`h-[18px] w-[18px] shrink-0 ${grupo.corIcone}`}
                    />
                    <span className="min-w-0 leading-tight">
                      <span className="block truncate text-[13px] font-extrabold">
                        {grupo.titulo}
                      </span>
                      <span className="block truncate text-[10px] text-blue-200/65">
                        {grupo.subtitulo}
                      </span>
                    </span>
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-blue-200/70 transition-transform duration-200 ${
                      aberto ? "rotate-180 text-orange-400" : ""
                    }`}
                  />
                </button>

                {aberto && (
                  <div className="ml-5 space-y-1 border-l border-white/15 pb-2 pl-2.5 pt-1">
                    {grupo.subitens.map((item) => {
                      const Icone = item.icone;
                      const ativo = estaAtivo(item);

                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          prefetch={true}
                          onClick={() => setMenuMobileAberto(false)}
                          className={`group relative flex min-h-[40px] items-center gap-2.5 rounded-xl px-2.5 py-1.5 transition duration-150 ${
                            ativo
                              ? "bg-white/15 text-white ring-1 ring-white/20 shadow-sm"
                              : "text-blue-100/80 hover:bg-white/[0.08] hover:text-white"
                          }`}
                        >
                          {ativo && (
                            <span
                              aria-hidden="true"
                              className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full bg-orange-500"
                            />
                          )}
                          <Icone
                            className={`h-4 w-4 shrink-0 transition ${
                              ativo
                                ? "text-orange-400"
                                : `${item.corIcone} opacity-90 group-hover:opacity-100`
                            }`}
                          />
                          <div className="min-w-0 leading-tight">
                            <span className="block truncate text-[12px] font-bold">
                              {item.rotulo}
                            </span>
                            <span className="block truncate text-[10px] text-blue-200/70">
                              {item.subtitulo}
                            </span>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>
      </div>

      <div className="mt-5 space-y-2.5 border-t border-white/15 pt-4">
        <BotaoAlternarTema variante="sidebar" />

        <Link
          href="/admin/configuracoes"
          onClick={() => setMenuMobileAberto(false)}
          className="block rounded-xl border border-white/10 bg-[#0b1f38] px-3 py-2.5 transition hover:border-orange-400/50 hover:bg-[#102948]"
        >
          <div className="flex items-center justify-between gap-1">
            <p className="truncate text-[10px] font-bold uppercase tracking-wider text-orange-300">
              {obterRotuloPerfil(perfilAdmin)}
            </p>
            <Bot className="h-3.5 w-3.5 shrink-0 text-blue-300/70" />
          </div>
          <p className="mt-0.5 truncate text-xs font-bold text-white">
            {nomeAdmin}
          </p>
          <p className="truncate text-[11px] text-blue-200/70">{emailAdmin}</p>
        </Link>

        <div className="grid grid-cols-2 gap-2">
          <Link
            href="/"
            className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-2.5 text-xs font-semibold text-white transition hover:bg-white/20"
          >
            Site
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>

          <form action={encerrarSessaoAdmin}>
            <button
              type="submit"
              className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-red-400/35 bg-red-500/20 px-2.5 text-xs font-semibold text-red-100 transition hover:bg-red-500/30"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sair
            </button>
          </form>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Cabeçalho Mobile Compacto em Azul Automotivo */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-blue-950/30 bg-[#0f294a] px-3.5 text-white shadow-sm lg:hidden">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMenuMobileAberto(true)}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white active:scale-95"
            aria-label="Abrir menu completo"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="min-w-0 leading-tight">
            <p className="truncate text-sm font-extrabold text-white">
              {tituloPaginaMobile}
            </p>
            <p className="truncate text-[10px] font-semibold text-orange-300">
              PedePeça • SC / RS
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setNotificacoesAbertas(true);
              void notif.recarregar();
            }}
            aria-label={`Notificações da fila (${notif.naoLidas} não lidas)`}
            className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white"
          >
            {notif.naoLidas > 0 ? (
              <BellRing className="h-4 w-4 text-orange-300" />
            ) : (
              <Bell className="h-4 w-4" />
            )}
            {notif.naoLidas > 0 && (
              <span className="numero-tabular absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-orange-500 px-1 text-[10px] font-extrabold text-white">
                {notif.naoLidas > 9 ? "9+" : notif.naoLidas}
              </span>
            )}
          </button>
          <BotaoAlternarTema variante="compacto" />
          <Link
            href="/"
            className="inline-flex h-9 items-center gap-1 rounded-xl border border-white/15 bg-white/10 px-2.5 text-[11px] font-semibold text-white"
          >
            Site
            <ExternalLink className="h-3 w-3" />
          </Link>
        </div>
      </header>

      {/* Gaveta Lateral Mobile */}
      {menuMobileAberto && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="h-full w-76 max-w-[86vw] overflow-y-auto shadow-2xl">
            {conteudoSidebar}
          </div>
          <button
            type="button"
            aria-label="Fechar menu"
            onClick={() => setMenuMobileAberto(false)}
            className="flex-1 bg-slate-950/60 backdrop-blur-xs"
          />
        </div>
      )}

      {/* Sidebar Fixa Desktop */}
      <aside className="hidden w-[264px] shrink-0 shadow-lg shadow-slate-900/10 lg:sticky lg:top-0 lg:block lg:h-dvh lg:overflow-y-auto">
        {conteudoSidebar}
      </aside>

      {/* Barra Inferior de Polegar (Claro limpo / Escuro Aço-Marinho) */}
      <nav
        aria-label="Atalhos rápidos mobile"
        className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-2 pt-1.5 shadow-[0_-4px_16px_rgba(15,23,42,0.06)] backdrop-blur-md dark:border-[#243955] dark:bg-[#0f2138]/95 lg:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-5 gap-1">
          {atalhosMobile.map((item) => {
            const Icone = item.icone;
            const ativo = estaAtivo(item);
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={true}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-[10px] font-bold transition ${
                  ativo
                    ? "bg-orange-50 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300"
                    : "text-slate-500 active:bg-slate-100 dark:text-slate-400 dark:active:bg-white/10"
                }`}
              >
                <Icone
                  className={`h-5 w-5 ${ativo ? "text-orange-600 dark:text-orange-400" : ""}`}
                />
                <span className="truncate">{item.rotuloCurto}</span>
              </Link>
            );
          })}

          <button
            type="button"
            onClick={() => setMenuMobileAberto(true)}
            className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-[10px] font-bold text-slate-500 transition active:bg-slate-100 dark:text-slate-400 dark:active:bg-white/10"
          >
            <Menu className="h-5 w-5" />
            <span>Menu</span>
          </button>
        </div>
      </nav>

      {/* Gaveta de Notificações + Toast Flutuante Ao Vivo */}
      <PainelEToastNotificacoesFila
        aberto={notificacoesAbertas}
        onFechar={() => setNotificacoesAbertas(false)}
        notificacoes={notif.notificacoes}
        naoLidas={notif.naoLidas}
        migracaoPendente={notif.migracaoPendente}
        toastAtual={notif.toastAtual}
        fecharToast={notif.fecharToast}
        somAtivo={notif.somAtivo}
        alternarSom={notif.alternarSom}
        marcarComoLida={notif.marcarComoLida}
        marcarTodasComoLidas={notif.marcarTodasComoLidas}
      />
    </>
  );
}
