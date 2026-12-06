import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Lock,
  MapPin,
  MessageCircle,
  ShieldCheck,
  Store,
  Truck,
  Wrench,
  Zap,
} from "lucide-react";
import { obterNumeroWhatsappCentral } from "@/lib/configuracao/ambiente";
import { BotaoAlternarTema } from "@/components/BotaoAlternarTema";

const CIDADES_PILOTO = [
  {
    cidade: "Criciúma",
    estado: "SC",
    regiao: "Sul Catarinense",
    destaque: "Autopeças novas, paralelas e CDVs da região",
  },
  {
    cidade: "São Leopoldo",
    estado: "RS",
    regiao: "Vale dos Sinos",
    destaque: "Integrada em tempo real com Novo Hamburgo",
  },
  {
    cidade: "Novo Hamburgo",
    estado: "RS",
    regiao: "Vale dos Sinos",
    destaque: "Integrada em tempo real com São Leopoldo",
  },
] as const;

const PASSOS_FLUXO = [
  {
    numero: "01",
    titulo: "Mande o carro e a peça no WhatsApp",
    descricao:
      "Sem aplicativo novo nem formulários longos. Informe o modelo, ano e se aceita peça nova, paralela ou usada de CDV.",
    icone: MessageCircle,
    corIcone:
      "bg-green-50 text-green-700 border-green-200 dark:bg-green-500/15 dark:text-green-300 dark:border-green-500/30",
  },
  {
    numero: "02",
    titulo: "Busca rápida nas lojas da sua região",
    descricao:
      "Consultamos o estoque cadastrado (CSV/API) e acionamos automaticamente as autopeças e desmanches credenciados certos.",
    icone: Zap,
    corIcone:
      "bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-500/15 dark:text-orange-300 dark:border-orange-500/30",
  },
  {
    numero: "03",
    titulo: "Receba o Top 3 e feche em 1 toque",
    descricao:
      "Ranqueamos por 60% menor preço + 40% entrega mais rápida hoje. Escolha 1, 2 ou 3 e acerte Pix, entrega ou faturado direto com a loja.",
    icone: Truck,
    corIcone:
      "bg-blue-50 text-blue-800 border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/30",
  },
] as const;

function montarLinkWhatsapp(
  numeroCentral: string,
  mensagemInicial: string
): string {
  if (!numeroCentral) {
    return "#cidades-piloto";
  }
  return `https://wa.me/${numeroCentral}?text=${encodeURIComponent(mensagemInicial)}`;
}

export default function PaginaInicialPedePeca() {
  const numeroWhatsappCentral = obterNumeroWhatsappCentral();
  const whatsappConfigurado = numeroWhatsappCentral.length >= 10;

  const linkOficina = montarLinkWhatsapp(
    numeroWhatsappCentral,
    "Olá PedePeça! Sou de uma oficina e quero cotar uma peça."
  );

  const linkAfiliado = montarLinkWhatsapp(
    numeroWhatsappCentral,
    "Olá PedePeça! Tenho uma autopeça/CDV e quero participar dos 60 dias grátis no piloto."
  );

  return (
    <div className="min-h-dvh overflow-x-clip bg-[#f3f5f8] text-slate-900 transition-colors duration-150 dark:bg-[#0b1626] dark:text-slate-100">
      {/* 1. Navegação Superior (Branca no Claro / Azul-Marinho no Escuro) */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 shadow-xs backdrop-blur-md dark:border-[#243955] dark:bg-[#0f2036]/95">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-600 text-white shadow-sm shadow-orange-600/30">
              <Wrench className="h-5 w-5" strokeWidth={2.5} />
            </span>
            <div className="leading-tight">
              <span className="block text-[18px] font-extrabold tracking-tight text-[#0f294a] dark:text-white">
                Pede<span className="text-orange-600 dark:text-orange-400">Peça</span>
              </span>
              <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Central Automotiva via WhatsApp
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-7 text-[13px] font-semibold text-slate-600 dark:text-slate-300 md:flex">
            <a
              href="#como-funciona"
              className="transition hover:text-[#0f294a] dark:hover:text-white"
            >
              Como funciona
            </a>
            <a
              href="#para-lojas"
              className="transition hover:text-[#0f294a] dark:hover:text-white"
            >
              Para Lojas e CDVs
            </a>
            <a
              href="#cidades-piloto"
              className="transition hover:text-[#0f294a] dark:hover:text-white"
            >
              Cidades-piloto
            </a>
            <a
              href="#seguranca"
              className="transition hover:text-[#0f294a] dark:hover:text-white"
            >
              CDV e LGPD
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <BotaoAlternarTema />
            <Link
              href="/admin/entrar"
              className="inline-flex min-h-[38px] items-center rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-bold text-[#0f294a] transition hover:border-slate-400 hover:bg-slate-50 dark:border-[#2a4365] dark:bg-[#122136] dark:text-slate-100 dark:hover:bg-[#192d48]"
            >
              Painel Admin
            </Link>
            <a
              href={linkOficina}
              target={whatsappConfigurado ? "_blank" : undefined}
              rel={whatsappConfigurado ? "noopener noreferrer" : undefined}
              className="hidden min-h-[38px] items-center gap-1.5 rounded-xl bg-[#16a34a] px-4 text-xs font-extrabold text-white shadow-sm shadow-green-600/20 transition hover:bg-[#15803d] sm:inline-flex"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              Cotar Agora
            </a>
          </div>
        </div>
      </header>

      <main>
        {/* 2. Hero Adaptável (Claro de Balcão / Escuro Aço-Marinho) */}
        <section className="border-b border-slate-200 bg-gradient-to-b from-white via-[#fafbfd] to-[#f3f5f8] dark:border-[#243955] dark:from-[#0f2138] dark:via-[#0d1c30] dark:to-[#0b1626]">
          <div className="mx-auto max-w-6xl px-4 pb-16 pt-10 sm:px-6 sm:pt-14 lg:pb-24 lg:pt-18">
            <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
              <div className="lg:col-span-7">
                <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-orange-200 bg-orange-50 px-3.5 py-1.5 text-[11px] font-bold text-orange-800 dark:border-orange-500/35 dark:bg-orange-500/15 dark:text-orange-200 sm:text-xs">
                  <span className="h-2 w-2 rounded-full bg-orange-600 dark:bg-orange-400" />
                  <span>
                    Piloto ativo: Criciúma (SC) • São Leopoldo e Novo Hamburgo (RS)
                  </span>
                </div>

                <h1 className="text-[30px] font-extrabold leading-[1.12] tracking-[-0.03em] text-[#0f294a] dark:text-white sm:text-5xl lg:text-[50px]">
                  Encontre peças novas e usadas (CDV) em{" "}
                  <span className="text-orange-600 dark:text-orange-400">
                    1 mensagem no WhatsApp.
                  </span>
                </h1>

                <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-slate-600 dark:text-slate-300 sm:text-[17px]">
                  Feito para oficinas mecânicas e funilarias pararem de perder
                  tempo ligando de loja em loja. Peça no WhatsApp, receba o{" "}
                  <strong className="font-bold text-[#0f294a] dark:text-white">
                    Top 3 por menor preço e entrega hoje
                  </strong>{" "}
                  e feche direto com a autopeça ou desmanche credenciado.
                </p>

                <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                  <a
                    href={linkOficina}
                    target={whatsappConfigurado ? "_blank" : undefined}
                    rel={whatsappConfigurado ? "noopener noreferrer" : undefined}
                    className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-xl bg-[#16a34a] px-6 text-sm font-extrabold text-white shadow-md shadow-green-700/20 transition hover:bg-[#15803d] active:scale-[0.98]"
                  >
                    <MessageCircle className="h-4 w-4" />
                    Cotar peça no WhatsApp (Grátis)
                    <ArrowRight className="h-4 w-4" />
                  </a>

                  <a
                    href="#para-lojas"
                    className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-xl border border-orange-300 bg-orange-50 px-6 text-sm font-extrabold text-orange-800 transition hover:bg-orange-100 active:scale-[0.98] dark:border-orange-500/40 dark:bg-orange-500/15 dark:text-orange-200 dark:hover:bg-orange-500/25"
                  >
                    <Store className="h-4 w-4 text-orange-600 dark:text-orange-400" />
                    Sou Autopeça ou CDV
                  </a>
                </div>

                {/* 3 Indicadores Comerciais Proporcionais */}
                <div className="mt-9 grid grid-cols-3 gap-2.5 sm:gap-3.5">
                  <div className="superficie-card rounded-2xl border-t-2 border-t-[#0f294a] p-3.5 dark:border-t-blue-400 sm:p-4">
                    <span className="numero-tabular block text-lg font-extrabold tracking-tight text-[#0f294a] dark:text-white sm:text-2xl">
                      100%
                    </span>
                    <span className="mt-0.5 block text-[11px] font-medium leading-snug text-slate-600 dark:text-slate-300 sm:text-xs">
                      Grátis para oficinas
                    </span>
                  </div>
                  <div className="superficie-card rounded-2xl border-t-2 border-t-[#16a34a] p-3.5 dark:border-t-green-400 sm:p-4">
                    <span className="numero-tabular block text-lg font-extrabold tracking-tight text-[#15803d] dark:text-green-400 sm:text-2xl">
                      Top 3
                    </span>
                    <span className="mt-0.5 block text-[11px] font-medium leading-snug text-slate-600 dark:text-slate-300 sm:text-xs">
                      60% preço + 40% prazo
                    </span>
                  </div>
                  <div className="superficie-card rounded-2xl border-t-2 border-t-orange-600 p-3.5 dark:border-t-orange-400 sm:p-4">
                    <span className="numero-tabular block text-lg font-extrabold tracking-tight text-orange-600 dark:text-orange-400 sm:text-2xl">
                      60 dias
                    </span>
                    <span className="mt-0.5 block text-[11px] font-medium leading-snug text-slate-600 dark:text-slate-300 sm:text-xs">
                      Grátis no piloto CDV
                    </span>
                  </div>
                </div>
              </div>

              {/* Mockup WhatsApp Autêntico (Claro no modo Claro / Escuro real no modo Escuro) */}
              <div className="lg:col-span-5">
                <div className="mx-auto max-w-md rounded-3xl border border-slate-300 bg-[#0f294a] p-2.5 shadow-2xl shadow-slate-900/15 dark:border-[#2a4365] dark:bg-[#192d48] dark:shadow-black/60">
                  <div className="overflow-hidden rounded-[20px] bg-white dark:bg-[#111b21]">
                    <div className="flex items-center justify-between bg-[#075e54] px-4 py-3 text-white dark:bg-[#202c33]">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-orange-500 text-white shadow-xs">
                          <Wrench className="h-4 w-4" />
                        </span>
                        <div>
                          <p className="text-sm font-bold leading-tight text-white">
                            PedePeça Central
                          </p>
                          <p className="text-[11px] text-emerald-100 dark:text-emerald-300">
                            online • API Oficial WhatsApp
                          </p>
                        </div>
                      </div>
                      <span className="rounded-md bg-white/15 px-2 py-0.5 text-[10px] font-bold text-white">
                        Ao vivo
                      </span>
                    </div>

                    <div className="fundo-whatsapp-claro space-y-3 p-4 text-xs leading-relaxed">
                      <div className="ml-auto max-w-[86%] rounded-2xl rounded-tr-xs bg-[#d9fdd3] px-3.5 py-2.5 text-[#111b21] shadow-xs dark:bg-[#005c4b] dark:text-[#e9edef]">
                        <p className="font-medium">
                          Farol direito Onix 2021, pode ser usado CDV ou paralelo
                        </p>
                        <span className="mt-1 flex items-center justify-end gap-1 text-[10px] text-slate-500 dark:text-slate-300/80">
                          14:12{" "}
                          <strong className="text-sky-600 dark:text-sky-400">
                            ✓✓
                          </strong>
                        </span>
                      </div>

                      <div className="max-w-[95%] space-y-1.5">
                        <div className="rounded-2xl rounded-tl-xs border border-slate-200/80 bg-white px-3.5 py-3 text-slate-800 shadow-xs dark:border-white/10 dark:bg-[#202c33] dark:text-[#e9edef]">
                          <p className="font-extrabold text-[#0f294a] dark:text-white">
                            Top 3 na sua região agora:
                          </p>
                          <ul className="mt-2 space-y-1.5 text-[11px]">
                            <li className="rounded-lg border border-green-100 bg-green-50/70 p-2 dark:border-white/10 dark:bg-black/25">
                              <span className="numero-tabular font-extrabold text-green-800 dark:text-green-300">
                                1️⃣ R$ 320,00
                              </span>{" "}
                              — Usada CDV •{" "}
                              <strong className="text-slate-900 dark:text-white">
                                Hoje 45 min
                              </strong>{" "}
                              • ★ 4.9
                            </li>
                            <li className="rounded-lg border border-blue-100 bg-blue-50/70 p-2 dark:border-white/10 dark:bg-black/25">
                              <span className="numero-tabular font-extrabold text-blue-800 dark:text-sky-300">
                                2️⃣ R$ 410,00
                              </span>{" "}
                              — Paralela Nova •{" "}
                              <strong className="text-slate-900 dark:text-white">
                                Hoje 30 min
                              </strong>{" "}
                              • ★ 5.0
                            </li>
                            <li className="rounded-lg border border-orange-100 bg-orange-50/70 p-2 dark:border-white/10 dark:bg-black/25">
                              <span className="numero-tabular font-extrabold text-orange-800 dark:text-orange-300">
                                3️⃣ R$ 489,00
                              </span>{" "}
                              — Nova (Online) • 2 dias
                            </li>
                          </ul>
                        </div>

                        <div className="grid grid-cols-3 gap-1.5">
                          <span className="rounded-xl border border-slate-200 bg-white py-2 text-center text-[11px] font-bold text-[#008069] shadow-xs dark:border-white/10 dark:bg-[#202c33] dark:text-[#25d366]">
                            Escolher 1
                          </span>
                          <span className="rounded-xl border border-slate-200 bg-white py-2 text-center text-[11px] font-bold text-[#008069] shadow-xs dark:border-white/10 dark:bg-[#202c33] dark:text-[#25d366]">
                            Escolher 2
                          </span>
                          <span className="rounded-xl border border-slate-200 bg-white py-2 text-center text-[11px] font-bold text-[#008069] shadow-xs dark:border-white/10 dark:bg-[#202c33] dark:text-[#25d366]">
                            Ver Opção 3
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Como Funciona — 3 Cards Alinhados */}
        <section
          id="como-funciona"
          className="bg-[#f3f5f8] py-16 dark:bg-[#0b1626] sm:py-24"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <span className="text-xs font-extrabold uppercase tracking-[0.16em] text-orange-600 dark:text-orange-400">
                Simples no balcão
              </span>
              <h2 className="mt-2 text-2xl font-extrabold tracking-[-0.02em] text-[#0f294a] dark:text-white sm:text-3xl">
                Da mensagem no WhatsApp até o motoboy na porta da oficina
              </h2>
            </div>

            <div className="mt-10 grid gap-4 md:grid-cols-3 md:gap-5">
              {PASSOS_FLUXO.map((passo) => {
                const Icone = passo.icone;
                return (
                  <article
                    key={passo.numero}
                    className="superficie-card group flex h-full flex-col justify-between rounded-2xl p-6 transition hover:-translate-y-0.5 hover:border-orange-300 dark:hover:border-orange-500/45"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span
                          className={`flex h-11 w-11 items-center justify-center rounded-xl border ${passo.corIcone}`}
                        >
                          <Icone className="h-5 w-5" />
                        </span>
                        <span className="numero-tabular text-2xl font-black text-slate-200 transition group-hover:text-orange-200 dark:text-white/10 dark:group-hover:text-orange-400/30">
                          {passo.numero}
                        </span>
                      </div>
                      <h3 className="mt-5 text-[17px] font-extrabold tracking-tight text-[#0f294a] dark:text-white">
                        {passo.titulo}
                      </h3>
                      <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                        {passo.descricao}
                      </p>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* 4. Para Oficinas vs. Para Autopeças/CDVs */}
        <section
          id="para-lojas"
          className="border-t border-slate-200 bg-white py-16 dark:border-[#243955] dark:bg-[#0e1c30] sm:py-24"
        >
          <div className="mx-auto grid max-w-6xl gap-6 px-4 sm:px-6 lg:grid-cols-2">
            {/* Card Oficinas */}
            <article className="superficie-card relative flex h-full flex-col justify-between overflow-hidden rounded-2xl p-6 sm:p-8">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-1.5 bg-[#16a34a]"
              />
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-green-200 bg-green-50 px-3 py-1 text-xs font-bold text-green-800 dark:border-green-500/30 dark:bg-green-500/15 dark:text-green-300">
                  <Wrench className="h-3.5 w-3.5" />
                  Para Oficinas e Funilarias
                </span>
                <h3 className="mt-4 text-2xl font-extrabold tracking-tight text-[#0f294a] dark:text-white">
                  Cote em várias lojas com 1 mensagem — grátis para sempre
                </h3>
                <ul className="mt-6 space-y-3.5 text-sm text-slate-700 dark:text-slate-300">
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#16a34a] dark:text-green-400" />
                    <span>
                      Compare{" "}
                      <strong className="text-[#0f294a] dark:text-white">
                        peça nova original, paralela e usada CDV
                      </strong>{" "}
                      lado a lado.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#16a34a] dark:text-green-400" />
                    <span>
                      Prioridade para quem entrega{" "}
                      <strong className="text-[#0f294a] dark:text-white">
                        hoje por motoboy
                      </strong>{" "}
                      na sua cidade ou região vizinha.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#16a34a] dark:text-green-400" />
                    <span>
                      Pagamento e nota fiscal{" "}
                      <strong className="text-[#0f294a] dark:text-white">
                        diretos com a loja escolhida
                      </strong>{" "}
                      (Pix, na entrega ou faturado).
                    </span>
                  </li>
                </ul>
              </div>

              <div className="mt-8 pt-2">
                <a
                  href={linkOficina}
                  target={whatsappConfigurado ? "_blank" : undefined}
                  rel={whatsappConfigurado ? "noopener noreferrer" : undefined}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#16a34a] px-5 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#15803d]"
                >
                  <MessageCircle className="h-4 w-4" />
                  Começar a cotar no WhatsApp
                </a>
              </div>
            </article>

            {/* Card Lojas / CDVs */}
            <article className="superficie-card relative flex h-full flex-col justify-between overflow-hidden rounded-2xl p-6 sm:p-8">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-1.5 bg-orange-600"
              />
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-orange-200 bg-orange-50 px-3 py-1 text-xs font-bold text-orange-800 dark:border-orange-500/30 dark:bg-orange-500/15 dark:text-orange-200">
                  <Store className="h-3.5 w-3.5" />
                  Para Autopeças e Desmanches (CDVs)
                </span>
                <h3 className="mt-4 text-2xl font-extrabold tracking-tight text-[#0f294a] dark:text-white">
                  Receba pedidos prontos — 60 dias grátis no piloto
                </h3>
                <ul className="mt-6 space-y-3.5 text-sm text-slate-700 dark:text-slate-300">
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-orange-600 dark:text-orange-400" />
                    <span>
                      Cotações filtradas pela sua{" "}
                      <strong className="text-[#0f294a] dark:text-white">
                        cidade, marca e especialidade
                      </strong>{" "}
                      (zero spam no WhatsApp).
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-orange-600 dark:text-orange-400" />
                    <span>
                      Importe seu estoque por{" "}
                      <strong className="text-[#0f294a] dark:text-white">
                        planilha CSV ou integre via API
                      </strong>{" "}
                      e desenhe seu fluxo de atendimento.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-orange-600 dark:text-orange-400" />
                    <span>
                      <strong className="text-[#0f294a] dark:text-white">
                        Zero comissão por venda:
                      </strong>{" "}
                      teste 60 dias grátis e pague apenas mensalidade fixa
                      acessível depois.
                    </span>
                  </li>
                </ul>
              </div>

              <div className="mt-8 pt-2">
                <a
                  href={linkAfiliado}
                  target={whatsappConfigurado ? "_blank" : undefined}
                  rel={whatsappConfigurado ? "noopener noreferrer" : undefined}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-orange-600 px-5 text-sm font-extrabold text-white shadow-sm transition hover:bg-orange-700"
                >
                  <Store className="h-4 w-4" />
                  Cadastrar minha loja / CDV
                </a>
              </div>
            </article>
          </div>
        </section>

        {/* 5. Cidades-Piloto & Autoridade em Azul Automotivo Profundo */}
        <section
          id="cidades-piloto"
          className="border-t border-blue-950/30 bg-[#0f294a] py-16 text-white dark:border-[#243955] dark:bg-[#081220] sm:py-24"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <span className="text-xs font-extrabold uppercase tracking-[0.16em] text-orange-400">
                  Operação Regional
                </span>
                <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                  Cidades-piloto do PedePeça
                </h2>
              </div>
              <p className="max-w-md text-sm text-blue-100/80">
                Conectando oficinas locais a autopeças e desmanches credenciados
                com entrega rápida na cidade e entre cidades vizinhas.
              </p>
            </div>

            <div className="mt-8 grid gap-4 md:grid-cols-3">
              {CIDADES_PILOTO.map((item) => (
                <div
                  key={item.cidade}
                  className="flex h-full flex-col justify-between rounded-2xl border border-white/15 bg-white/[0.07] p-5 backdrop-blur-xs"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-white">
                        <MapPin className="h-4 w-4 text-orange-400" />
                        {item.cidade} ({item.estado})
                      </span>
                      <span className="rounded-full bg-orange-500/20 px-2.5 py-0.5 text-[10px] font-bold text-orange-200">
                        Piloto ativo
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs font-medium text-blue-100/75">
                      Região: {item.regiao}
                    </p>
                  </div>
                  <p className="mt-4 border-t border-white/10 pt-3 text-xs text-blue-100/85">
                    {item.destaque}
                  </p>
                </div>
              ))}
            </div>

            <div
              id="seguranca"
              className="mt-6 grid gap-6 rounded-2xl bg-white p-6 text-slate-800 shadow-xl dark:border dark:border-[#243955] dark:bg-[#122136] dark:text-slate-200 md:grid-cols-3 md:p-7"
            >
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-600 dark:bg-orange-500/15 dark:text-orange-300">
                  <ShieldCheck className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-sm font-extrabold text-[#0f294a] dark:text-white">
                    Peças usadas só de CDVs credenciados
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    Exigimos código de credenciamento Detran (Lei 12.977/2014)
                    no cadastro de qualquer desmanche parceiro.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300">
                  <Clock className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-sm font-extrabold text-[#0f294a] dark:text-white">
                    Pagamento e NF direto com a loja
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    O PedePeça é a plataforma de cotação B2B. O pagamento e a
                    emissão de nota acontecem direto entre oficina e loja.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-green-50 text-green-700 dark:bg-green-500/15 dark:text-green-300">
                  <Lock className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-sm font-extrabold text-[#0f294a] dark:text-white">
                    Privacidade e proteção (LGPD)
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    Endereço da oficina e chave Pix da loja só são revelados
                    após a confirmação explícita do pedido no WhatsApp.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* 6. Rodapé Adaptável */}
      <footer className="border-t border-slate-200 bg-white py-8 dark:border-[#243955] dark:bg-[#0b1626]">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-xs text-slate-600 dark:text-slate-400 sm:flex-row sm:px-6">
          <p>
            © {new Date().getFullYear()}{" "}
            <strong className="text-[#0f294a] dark:text-white">PedePeça</strong>{" "}
            — Criciúma (SC), São Leopoldo (RS) e Novo Hamburgo (RS).
          </p>
          <div className="flex flex-wrap items-center justify-center gap-5 font-semibold">
            <Link
              href="/privacidade"
              className="transition hover:text-[#0f294a] dark:hover:text-white"
            >
              Política de Privacidade (LGPD)
            </Link>
            <Link
              href="/termos"
              className="transition hover:text-[#0f294a] dark:hover:text-white"
            >
              Termos de Uso
            </Link>
            <Link
              href="/admin/entrar"
              className="transition hover:text-orange-600 dark:hover:text-orange-400"
            >
              Acesso Administrativo
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
