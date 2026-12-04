"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ClipboardList,
  ExternalLink,
  GitBranch,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageCircle,
  Package,
  Plug,
  Store,
  Wrench,
  X,
} from "lucide-react";
import { encerrarSessaoAdmin } from "@/lib/admin/acoesAdmin";

interface ItemMenu {
  href: string;
  rotulo: string;
  rotuloCurto: string;
  subtitulo: string;
  icone: React.ComponentType<{ className?: string }>;
  corIcone: string;
}

const ITENS_OPERACAO: ItemMenu[] = [
  {
    href: "/admin",
    rotulo: "Central WhatsApp",
    rotuloCurto: "WhatsApp",
    subtitulo: "Atendimento e simulador",
    icone: MessageCircle,
    corIcone: "text-emerald-400",
  },
  {
    href: "/admin/fluxos",
    rotulo: "Fluxo do Lojista",
    rotuloCurto: "Fluxos",
    subtitulo: "Peças e pagamento",
    icone: GitBranch,
    corIcone: "text-amber-300",
  },
  {
    href: "/admin/pedidos",
    rotulo: "Pedidos e Cotações",
    rotuloCurto: "Pedidos",
    subtitulo: "Fechamentos ativos",
    icone: ClipboardList,
    corIcone: "text-sky-400",
  },
];

const ITENS_GESTAO: ItemMenu[] = [
  {
    href: "/admin/afiliados",
    rotulo: "Lojas e CDVs",
    rotuloCurto: "Lojas",
    subtitulo: "Cadastro de afiliados",
    icone: Store,
    corIcone: "text-amber-300",
  },
  {
    href: "/admin/estoque",
    rotulo: "Estoque / CSV",
    rotuloCurto: "Estoque",
    subtitulo: "Importar planilhas",
    icone: Package,
    corIcone: "text-violet-300",
  },
  {
    href: "/admin/integracoes",
    rotulo: "APIs de Estoque",
    rotuloCurto: "APIs",
    subtitulo: "ERP Pull e Push",
    icone: Plug,
    corIcone: "text-cyan-300",
  },
  {
    href: "/admin/visao-geral",
    rotulo: "Visão Geral",
    rotuloCurto: "Metas",
    subtitulo: "Cidades-piloto",
    icone: LayoutDashboard,
    corIcone: "text-emerald-400",
  },
];

const ATALHOS_BARRA_MOBILE: ItemMenu[] = [
  ITENS_OPERACAO[0], // WhatsApp
  ITENS_OPERACAO[1], // Fluxos
  ITENS_GESTAO[0], // Lojas
  ITENS_GESTAO[1], // Estoque
];

export function NavegacaoLateralAdmin({ emailAdmin }: { emailAdmin: string }) {
  const caminhoAtual = usePathname();
  const [menuMobileAberto, setMenuMobileAberto] = useState(false);

  const estaAtivo = (href: string) => {
    if (href === "/admin") {
      return caminhoAtual === "/admin";
    }
    return caminhoAtual === href || caminhoAtual.startsWith(`${href}/`);
  };

  const tituloPaginaMobile =
    [...ITENS_OPERACAO, ...ITENS_GESTAO].find((item) => estaAtivo(item.href))
      ?.rotulo ?? "PedePeça Admin";

  const renderizarGrupo = (titulo: string, itens: ItemMenu[]) => (
    <div>
      <p className="px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
        {titulo}
      </p>
      <div className="mt-2 space-y-1">
        {itens.map((item) => {
          const Icone = item.icone;
          const ativo = estaAtivo(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch={true}
              onClick={() => setMenuMobileAberto(false)}
              className={`group relative flex min-h-[44px] items-center gap-3 rounded-xl px-3 py-2 transition duration-150 ${
                ativo
                  ? "bg-emerald-500/15 text-white ring-1 ring-emerald-500/35 shadow-sm shadow-emerald-950/40"
                  : "text-slate-300 hover:bg-white/[0.05] hover:text-white"
              }`}
            >
              {ativo && (
                <span
                  aria-hidden="true"
                  className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-emerald-400"
                />
              )}
              <Icone
                className={`h-[18px] w-[18px] shrink-0 transition ${
                  ativo
                    ? "text-emerald-300"
                    : `${item.corIcone} opacity-85 group-hover:opacity-100`
                }`}
              />
              <div className="min-w-0 leading-tight">
                <span className="block truncate text-[13px] font-bold">
                  {item.rotulo}
                </span>
                <span className="block truncate text-[11px] text-slate-400">
                  {item.subtitulo}
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );

  const conteudoSidebar = (
    <div className="flex h-full flex-col justify-between bg-[#0d131b] p-4">
      <div className="space-y-6">
        <div className="flex items-center justify-between px-1">
          <Link
            href="/admin"
            onClick={() => setMenuMobileAberto(false)}
            className="flex items-center gap-2.5"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-emerald-600 text-slate-950 shadow-lg shadow-emerald-500/20">
              <Wrench className="h-5 w-5" strokeWidth={2.5} />
            </span>
            <div className="leading-tight">
              <span className="block text-base font-extrabold tracking-tight text-white">
                Pede<span className="text-emerald-400">Peça</span>
              </span>
              <span className="block text-[10px] font-semibold text-slate-400">
                Central Operacional
              </span>
            </div>
          </Link>

          <button
            type="button"
            onClick={() => setMenuMobileAberto(false)}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-white/5 hover:text-white lg:hidden"
            aria-label="Fechar menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav aria-label="Menu principal do painel" className="space-y-6">
          {renderizarGrupo("Operação WhatsApp", ITENS_OPERACAO)}
          {renderizarGrupo("Gestão e Estoque", ITENS_GESTAO)}
        </nav>
      </div>

      <div className="mt-6 space-y-2.5 border-t border-white/10 pt-4">
        <div className="rounded-xl border border-white/10 bg-[#090d12] px-3 py-2.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Conta ativa
          </p>
          <p className="mt-0.5 truncate text-xs font-semibold text-slate-200">
            {emailAdmin}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Link
            href="/"
            className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-2.5 text-xs font-semibold text-slate-300 transition hover:border-white/25 hover:text-white"
          >
            Site
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>

          <form action={encerrarSessaoAdmin}>
            <button
              type="submit"
              className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-2.5 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/20"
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
      {/* Cabeçalho Mobile Compacto */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-white/10 bg-[#0d131b]/95 px-3.5 backdrop-blur-md lg:hidden">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMenuMobileAberto(true)}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-200 active:scale-95"
            aria-label="Abrir menu completo"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="min-w-0 leading-tight">
            <p className="truncate text-sm font-extrabold text-white">
              {tituloPaginaMobile}
            </p>
            <p className="truncate text-[10px] font-medium text-emerald-400">
              PedePeça • Piloto SC/RS
            </p>
          </div>
        </div>

        <Link
          href="/"
          className="inline-flex h-9 items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 text-[11px] font-semibold text-slate-300"
        >
          Site
          <ExternalLink className="h-3 w-3" />
        </Link>
      </header>

      {/* Gaveta Lateral Mobile */}
      {menuMobileAberto && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="h-full w-72 max-w-[84vw] overflow-y-auto border-r border-white/10 shadow-2xl">
            {conteudoSidebar}
          </div>
          <button
            type="button"
            aria-label="Fechar menu"
            onClick={() => setMenuMobileAberto(false)}
            className="flex-1 bg-black/65 backdrop-blur-xs"
          />
        </div>
      )}

      {/* Sidebar Fixa Desktop */}
      <aside className="hidden w-[256px] shrink-0 border-r border-white/10 lg:sticky lg:top-0 lg:block lg:h-dvh lg:overflow-y-auto">
        {conteudoSidebar}
      </aside>

      {/* Barra Inferior de Polegar (Bottom Tab Bar no Celular) */}
      <nav
        aria-label="Atalhos rápidos mobile"
        className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-[#0d131b]/95 px-2 pt-1.5 backdrop-blur-md lg:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-5 gap-1">
          {ATALHOS_BARRA_MOBILE.map((item) => {
            const Icone = item.icone;
            const ativo = estaAtivo(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={true}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-[10px] font-bold transition ${
                  ativo
                    ? "bg-emerald-500/15 text-emerald-300"
                    : "text-slate-400 active:bg-white/5"
                }`}
              >
                <Icone
                  className={`h-5 w-5 ${ativo ? "text-emerald-400" : ""}`}
                />
                <span className="truncate">{item.rotuloCurto}</span>
              </Link>
            );
          })}

          <button
            type="button"
            onClick={() => setMenuMobileAberto(true)}
            className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-[10px] font-bold text-slate-400 transition active:bg-white/5"
          >
            <Menu className="h-5 w-5" />
            <span>Mais</span>
          </button>
        </div>
      </nav>
    </>
  );
}
