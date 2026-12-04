import Link from "next/link";
import {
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

const CIDADES_PILOTO = [
  {
    cidade: "Criciúma",
    estado: "SC",
    regiao: "Sul Catarinense",
    status: "Piloto ativo",
  },
  {
    cidade: "São Leopoldo",
    estado: "RS",
    regiao: "Vale dos Sinos",
    status: "Piloto ativo",
  },
  {
    cidade: "Novo Hamburgo",
    estado: "RS",
    regiao: "Vale dos Sinos",
    status: "Piloto ativo",
  },
] as const;

const PASSOS_FLUXO = [
  {
    numero: "01",
    titulo: "Mande o carro e a peça no WhatsApp",
    descricao:
      "Sem cadastro demorado e sem sair do WhatsApp. Informe o modelo, ano e se aceita peça nova, paralela ou usada de CDV.",
    icone: MessageCircle,
  },
  {
    numero: "02",
    titulo: "Roteamos para as lojas certas da cidade",
    descricao:
      "O PedePeça consulta estoque e dispara automaticamente para as autopeças e desmanches credenciados com maior chance de ter a peça.",
    icone: Zap,
  },
  {
    numero: "03",
    titulo: "Receba o Top 3 e feche em 1 toque",
    descricao:
      "Ranqueamos por menor preço (60%) e entrega mais rápida hoje (40%). Escolha 1, 2 ou 3 e combine Pix, entrega ou faturado direto com a loja.",
    icone: Truck,
  },
] as const;

function montarLinkWhatsapp(numeroCentral: string, mensagemInicial: string): string {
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
    <div className="relative overflow-x-clip">
      {/* Brilho sutil de fundo */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[560px] bg-[radial-gradient(ellipse_at_top,rgba(16,185,129,0.16),transparent_65%)]"
      />

      {/* 1. Navegação Superior */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#090d12]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-emerald-600 text-slate-950 shadow-lg shadow-emerald-500/25">
              <Wrench className="h-5 w-5" strokeWidth={2.5} />
            </span>
            <div className="leading-tight">
              <span className="block text-lg font-extrabold tracking-tight text-white">
                Pede<span className="text-emerald-400">Peça</span>
              </span>
              <span className="block text-[11px] font-medium text-slate-400">
                Central via WhatsApp
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-6 text-sm font-medium text-slate-300 md:flex">
            <a href="#como-funciona" className="transition hover:text-white">
              Como funciona
            </a>
            <a href="#para-lojas" className="transition hover:text-white">
              Para Autopeças e CDVs
            </a>
            <a href="#cidades-piloto" className="transition hover:text-white">
              Cidades-piloto
            </a>
            <a href="#seguranca" className="transition hover:text-white">
              CDV e Privacidade
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href="/admin/entrar"
              className="inline-flex min-h-[38px] items-center rounded-xl border border-white/15 bg-white/[0.03] px-3.5 text-xs font-semibold text-slate-200 transition hover:border-white/30 hover:bg-white/[0.08] hover:text-white"
            >
              Painel Admin
            </Link>
            <a
              href={linkOficina}
              target={whatsappConfigurado ? "_blank" : undefined}
              rel={whatsappConfigurado ? "noopener noreferrer" : undefined}
              className="hidden min-h-[38px] items-center gap-1.5 rounded-xl bg-emerald-500 px-4 text-xs font-extrabold text-slate-950 transition hover:bg-emerald-400 sm:inline-flex"
            >
              <MessageCircle className="h-4 w-4" />
              Cotar Agora
            </a>
          </div>
        </div>
      </header>

      <main>
        {/* 2. Hero — Primeira Dobra Mobile-First */}
        <section className="mx-auto max-w-6xl px-4 pb-14 pt-8 sm:px-6 sm:pt-12 lg:pb-24 lg:pt-16">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <div className="mb-5 inline-flex flex-wrap items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1.5 text-[11px] font-semibold text-emerald-300 sm:text-xs">
                <MapPin className="h-3.5 w-3.5 shrink-0" />
                <span>Piloto: Criciúma (SC) • São Leopoldo e Novo Hamburgo (RS)</span>
              </div>

              <h1 className="text-[28px] font-extrabold leading-[1.15] tracking-tight text-white sm:text-5xl sm:leading-[1.1]">
                Encontre peças novas e usadas (CDV) na sua cidade em{" "}
                <span className="text-emerald-400">1 mensagem no WhatsApp.</span>
              </h1>

              <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-slate-300 sm:mt-5 sm:text-lg">
                Feito para oficinas mecânicas e funilarias pararem de perder tempo
                ligando de loja em loja. Peça no WhatsApp, receba o{" "}
                <strong className="text-white">Top 3 por preço e entrega hoje</strong> e
                feche direto com a loja ou desmanche credenciado.
              </p>

              <div className="mt-7 flex flex-col gap-3 sm:mt-8 sm:flex-row">
                <a
                  href={linkOficina}
                  target={whatsappConfigurado ? "_blank" : undefined}
                  rel={whatsappConfigurado ? "noopener noreferrer" : undefined}
                  className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-xl bg-emerald-500 px-6 py-3.5 text-sm font-extrabold text-slate-950 shadow-xl shadow-emerald-500/20 transition hover:bg-emerald-400 active:scale-[0.98]"
                >
                  <MessageCircle className="h-5 w-5" />
                  Cotar peça no WhatsApp (Grátis)
                </a>

                <a
                  href="#para-lojas"
                  className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-xl border border-amber-400/35 bg-amber-400/10 px-6 py-3.5 text-sm font-bold text-amber-200 transition hover:bg-amber-400/20 active:scale-[0.98]"
                >
                  <Store className="h-5 w-5" />
                  Sou Autopeça ou Desmanche (CDV)
                </a>
              </div>

              {!whatsappConfigurado && (
                <p className="mt-3 text-xs text-slate-400">
                  Número oficial do WhatsApp em ativação para o piloto. Assim que
                  preenchido em <code className="text-slate-200">NEXT_PUBLIC_WHATSAPP_CENTRAL_NUMERO</code>, os botões abrem a conversa automaticamente.
                </p>
              )}

              <div className="mt-8 grid grid-cols-3 gap-2.5 sm:gap-4">
                <div className="rounded-2xl border border-white/10 bg-[#111822]/80 p-3 sm:p-4">
                  <span className="block text-lg font-extrabold text-white sm:text-2xl">
                    100%
                  </span>
                  <span className="mt-0.5 block text-[11px] leading-snug text-slate-400 sm:text-xs">
                    Grátis para oficinas
                  </span>
                </div>
                <div className="rounded-2xl border border-white/10 bg-[#111822]/80 p-3 sm:p-4">
                  <span className="block text-lg font-extrabold text-emerald-400 sm:text-2xl">
                    Top 3
                  </span>
                  <span className="mt-0.5 block text-[11px] leading-snug text-slate-400 sm:text-xs">
                    60% preço + 40% prazo
                  </span>
                </div>
                <div className="rounded-2xl border border-white/10 bg-[#111822]/80 p-3 sm:p-4">
                  <span className="block text-lg font-extrabold text-amber-300 sm:text-2xl">
                    60 dias
                  </span>
                  <span className="mt-0.5 block text-[11px] leading-snug text-slate-400 sm:text-xs">
                    Grátis para lojas/CDVs
                  </span>
                </div>
              </div>
            </div>

            {/* Simulação Visual Autêntica WhatsApp Dark */}
            <div className="lg:col-span-5">
              <div className="mx-auto max-w-md overflow-hidden rounded-3xl border border-white/15 bg-[#111b21] shadow-2xl shadow-black/70 ring-1 ring-white/5">
                <div className="flex items-center justify-between border-b border-white/10 bg-[#202c33] px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#00a884]/20 text-[#00a884]">
                      <Wrench className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-sm font-bold text-white">PedePeça Central</p>
                      <p className="text-[11px] text-emerald-400">
                        online • API Oficial WhatsApp
                      </p>
                    </div>
                  </div>
                  <span className="rounded-md bg-white/10 px-2 py-1 text-[10px] font-semibold text-slate-200">
                    Exemplo real
                  </span>
                </div>

                <div className="fundo-whatsapp-dark space-y-3 p-4 text-xs leading-relaxed">
                  {/* Mensagem da Oficina */}
                  <div className="ml-auto max-w-[85%] rounded-2xl rounded-tr-xs bg-[#005c4b] px-3.5 py-2.5 text-[#e9edef] shadow">
                    <p className="font-medium">
                      Farol direito Onix 2021, pode ser usado CDV ou paralelo
                    </p>
                    <span className="mt-1 flex items-center justify-end gap-1 text-[10px] text-slate-300/80">
                      14:12 <strong className="text-sky-400">✓✓</strong>
                    </span>
                  </div>

                  {/* Resposta Top 3 do Bot */}
                  <div className="max-w-[94%] space-y-1.5">
                    <div className="rounded-2xl rounded-tl-xs bg-[#202c33] px-3.5 py-3 text-[#e9edef] shadow">
                      <p className="font-bold text-white">
                        Encontrei as 3 melhores opções na sua região:
                      </p>
                      <ul className="mt-2 space-y-1.5 text-[11px]">
                        <li className="rounded-lg bg-black/25 p-2">
                          <span className="font-bold text-emerald-300">
                            1️⃣ R$ 320,00
                          </span>{" "}
                          — Usada CDV •{" "}
                          <strong className="text-white">Hoje em 45 min</strong> • ★ 4.9
                        </li>
                        <li className="rounded-lg bg-black/25 p-2">
                          <span className="font-bold text-emerald-300">
                            2️⃣ R$ 410,00
                          </span>{" "}
                          — Paralela Nova •{" "}
                          <strong className="text-white">Hoje em 30 min</strong> • ★ 5.0
                        </li>
                        <li className="rounded-lg bg-black/25 p-2">
                          <span className="font-bold text-amber-300">
                            3️⃣ R$ 489,00
                          </span>{" "}
                          — Nova (Parceiro Online) • 2 dias
                        </li>
                      </ul>
                      <p className="mt-2 text-[11px] text-slate-300">
                        Toque na opção para revelar a loja e fechar direto no WhatsApp:
                      </p>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5">
                      <span className="rounded-xl border border-white/10 bg-[#202c33] py-2 text-center text-[11px] font-bold text-[#00a884] shadow-sm">
                        Escolher 1
                      </span>
                      <span className="rounded-xl border border-white/10 bg-[#202c33] py-2 text-center text-[11px] font-bold text-[#00a884] shadow-sm">
                        Escolher 2
                      </span>
                      <span className="rounded-xl border border-white/10 bg-[#202c33] py-2 text-center text-[11px] font-bold text-[#00a884] shadow-sm">
                        Ver Opção 3
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Como Funciona em 3 Passos */}
        <section
          id="como-funciona"
          className="border-t border-white/10 bg-[#0e141c] py-16 sm:py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <span className="text-xs font-bold uppercase tracking-widest text-emerald-400">
                Sem aplicativo novo
              </span>
              <h2 className="mt-2 text-2xl font-extrabold text-white sm:text-3xl">
                Como o PedePeça funciona no dia a dia da oficina
              </h2>
            </div>

            <div className="mt-10 grid gap-6 md:grid-cols-3">
              {PASSOS_FLUXO.map((passo) => {
                const Icone = passo.icone;
                return (
                  <div
                    key={passo.numero}
                    className="rounded-2xl border border-white/10 bg-[#121923] p-6"
                  >
                    <div className="flex items-center justify-between">
                      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
                        <Icone className="h-5 w-5" />
                      </span>
                      <span className="text-2xl font-black text-white/15">
                        {passo.numero}
                      </span>
                    </div>
                    <h3 className="mt-5 text-lg font-bold text-white">
                      {passo.titulo}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-400">
                      {passo.descricao}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 4. Para Oficinas vs. Para Autopeças e CDVs */}
        <section id="para-lojas" className="py-16 sm:py-20">
          <div className="mx-auto grid max-w-6xl gap-6 px-4 sm:px-6 lg:grid-cols-2">
            {/* Card Oficinas */}
            <div className="rounded-3xl border border-emerald-500/25 bg-gradient-to-b from-emerald-500/10 to-[#111822] p-7 sm:p-8">
              <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-bold text-emerald-300">
                <Wrench className="h-3.5 w-3.5" />
                Para Oficinas e Funilarias
              </div>
              <h3 className="mt-4 text-2xl font-extrabold text-white">
                Cote em várias lojas com 1 mensagem — grátis para sempre
              </h3>
              <ul className="mt-6 space-y-3 text-sm text-slate-200">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  <span>
                    Compare <strong>peça nova original, paralela e usada de CDV</strong>{" "}
                    no mesmo lugar.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  <span>
                    Prioridade para quem entrega <strong>hoje por motoboy</strong> na sua
                    cidade ou região vizinha.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  <span>
                    Pagamento e nota fiscal <strong>diretos com a loja escolhida</strong>{" "}
                    (Pix, na entrega ou faturado).
                  </span>
                </li>
              </ul>

              <a
                href={linkOficina}
                target={whatsappConfigurado ? "_blank" : undefined}
                rel={whatsappConfigurado ? "noopener noreferrer" : undefined}
                className="mt-7 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-3.5 text-sm font-extrabold text-slate-950 transition hover:bg-emerald-400"
              >
                <MessageCircle className="h-4 w-4" />
                Começar a cotar no WhatsApp
              </a>
            </div>

            {/* Card Lojas / CDVs */}
            <div className="rounded-3xl border border-amber-400/30 bg-gradient-to-b from-amber-400/10 to-[#111822] p-7 sm:p-8">
              <div className="inline-flex items-center gap-2 rounded-full bg-amber-400/20 px-3 py-1 text-xs font-bold text-amber-200">
                <Store className="h-3.5 w-3.5" />
                Para Autopeças e Desmanches (CDVs)
              </div>
              <h3 className="mt-4 text-2xl font-extrabold text-white">
                Receba pedidos prontos de oficinas — 60 dias grátis no piloto
              </h3>
              <ul className="mt-6 space-y-3 text-sm text-slate-200">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                  <span>
                    Só chegam cotações filtradas pela sua{" "}
                    <strong>cidade, marca e especialidade</strong> (sem spam).
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                  <span>
                    Responda no balcão em 10 segundos: informe o valor e toque no botão de
                    prazo (<strong>Até 1h</strong>, <strong>Hoje</strong> ou{" "}
                    <strong>Amanhã</strong>).
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                  <span>
                    <strong>Zero comissão por venda:</strong> 60 dias grátis para testar e
                    depois mensalidade fixa acessível.
                  </span>
                </li>
              </ul>

              <a
                href={linkAfiliado}
                target={whatsappConfigurado ? "_blank" : undefined}
                rel={whatsappConfigurado ? "noopener noreferrer" : undefined}
                className="mt-7 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-3.5 text-sm font-extrabold text-slate-950 transition hover:bg-amber-300"
              >
                <Store className="h-4 w-4" />
                Quero cadastrar minha loja / CDV
              </a>
            </div>
          </div>
        </section>

        {/* 5. Cidades-Piloto & Confiança / CDV / LGPD */}
        <section
          id="cidades-piloto"
          className="border-t border-white/10 bg-[#0e141c] py-16 sm:py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <span className="text-xs font-bold uppercase tracking-widest text-emerald-400">
                  Operação Regional
                </span>
                <h2 className="mt-2 text-2xl font-extrabold text-white sm:text-3xl">
                  Cidades-piloto do PedePeça
                </h2>
              </div>
              <p className="max-w-md text-sm text-slate-400">
                Conectamos oficinas com autopeças e desmanches locais — incluindo
                integração regional rápida entre São Leopoldo e Novo Hamburgo.
              </p>
            </div>

            <div className="mt-8 grid gap-4 sm:grid-cols-3">
              {CIDADES_PILOTO.map((item) => (
                <div
                  key={item.cidade}
                  className="rounded-2xl border border-white/10 bg-[#121923] p-5"
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-white">
                      <MapPin className="h-4 w-4 text-emerald-400" />
                      {item.cidade} ({item.estado})
                    </span>
                    <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                      {item.status}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-slate-400">
                    Região: {item.regiao}
                  </p>
                </div>
              ))}
            </div>

            {/* Bloco Segurança, CDV e LGPD */}
            <div
              id="seguranca"
              className="mt-10 grid gap-4 rounded-3xl border border-white/10 bg-[#121923] p-6 sm:grid-cols-3 sm:p-8"
            >
              <div className="flex items-start gap-3">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
                <div>
                  <h3 className="text-sm font-bold text-white">
                    Peças usadas só de CDVs credenciados
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">
                    Exigimos código de credenciamento (Lei do Desmanche — Lei 12.977/2014)
                    no cadastro de qualquer desmanche parceiro.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Clock className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
                <div>
                  <h3 className="text-sm font-bold text-white">
                    Pagamento e NF direto com a loja
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">
                    O PedePeça é a plataforma de cotação e conexão B2B. Você paga
                    diretamente para a autopeça ou CDV escolhido.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Lock className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
                <div>
                  <h3 className="text-sm font-bold text-white">
                    Privacidade e proteção (LGPD)
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">
                    Endereço da oficina e chave Pix da loja só são compartilhados após a
                    confirmação explícita do pedido no WhatsApp.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* 6. Rodapé */}
      <footer className="border-t border-white/10 py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-xs text-slate-400 sm:flex-row sm:px-6">
          <p>
            © {new Date().getFullYear()} <strong className="text-slate-200">PedePeça</strong>{" "}
            — Criciúma (SC), São Leopoldo (RS) e Novo Hamburgo (RS).
          </p>
          <div className="flex items-center gap-5">
            <Link href="/privacidade" className="transition hover:text-white">
              Política de Privacidade (LGPD)
            </Link>
            <Link href="/admin/entrar" className="transition hover:text-white">
              Acesso Administrativo
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
