import Link from "next/link";
import { ArrowLeft, FileText, ShieldCheck } from "lucide-react";
import { BotaoAlternarTema } from "@/components/BotaoAlternarTema";

export const metadata = {
  title: "Termos de Uso — PedePeça",
  description:
    "Regras de utilização da plataforma B2B PedePeça para oficinas mecânicas, funilarias, autopeças e desmanches credenciados (CDVs).",
};

export default function PaginaTermosUso() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-xs font-bold text-orange-700 hover:text-orange-800 dark:text-orange-400 dark:hover:text-orange-300"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar para o PedePeça
        </Link>
        <BotaoAlternarTema />
      </div>

      <div className="mt-6 flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-orange-600 ring-1 ring-orange-200 dark:bg-orange-500/15 dark:text-orange-300 dark:ring-orange-500/30">
          <FileText className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-2xl font-extrabold text-[#0f294a] dark:text-white">
            Termos de Uso da Plataforma
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            PedePeça — Central B2B de Busca e Cotação de Peças Automotivas via WhatsApp
          </p>
        </div>
      </div>

      <div className="superficie-card mt-8 space-y-6 rounded-2xl p-6 text-sm leading-relaxed text-slate-700 dark:text-slate-300 sm:p-8">
        <section>
          <h2 className="text-base font-extrabold text-[#0f294a] dark:text-white">
            1. Objeto e Natureza da Intermediação
          </h2>
          <p className="mt-2">
            O <strong className="text-[#0f294a] dark:text-white">PedePeça</strong> atua
            exclusivamente como plataforma tecnológica B2B de cotação, roteamento e
            comparação de ofertas automotivas via WhatsApp, conectando oficinas
            mecânicas/funilarias a lojas de autopeças e Centros de Desmanche de Veículos
            (CDVs) credenciados. O PedePeça não mantém estoque próprio de peças e não é o
            vendedor final das mercadorias anunciadas.
          </p>
        </section>

        <section>
          <h2 className="text-base font-extrabold text-[#0f294a] dark:text-white">
            2. Peças Usadas e Conformidade Legal (Lei 12.977/2014)
          </h2>
          <p className="mt-2">
            A oferta de peças usadas na plataforma é estritamente restrita a desmanches
            legalmente credenciados junto ao Detran (CDVs), nos termos da Lei Federal nº
            12.977/2014. O fornecedor é integralmente responsável pela procedência lícita,
            rastreabilidade, etiqueta de identificação e veracidade do código CDV
            informado no cadastro.
          </p>
        </section>

        <section>
          <h2 className="text-base font-extrabold text-[#0f294a] dark:text-white">
            3. Pagamento, Entrega, Nota Fiscal e Garantia
          </h2>
          <p className="mt-2">
            O PedePeça não intermedia nem retém valores de compra de peças. O pagamento
            (Pix direto para a loja, na entrega por motoboy ou faturado), a emissão de
            Nota Fiscal, a entrega física e a garantia legal/contratual da peça são de
            responsabilidade direta entre a oficina compradora e o fornecedor escolhido no
            momento da confirmação do pedido.
          </p>
        </section>

        <section>
          <h2 className="text-base font-extrabold text-[#0f294a] dark:text-white">
            4. Conduta no WhatsApp e Proteção Anti-Bypass
          </h2>
          <p className="mt-2">
            Durante a fase de cotação Top 3, os dados comerciais das lojas são exibidos de
            forma anônima até a confirmação explícita pela oficina. É proibido utilizar a
            plataforma para disparo de spam, cotações fictícias, desvio intencional de
            fluxo ou violação das políticas comerciais da Meta WhatsApp Business Platform.
          </p>
        </section>

        <section>
          <h2 className="text-base font-extrabold text-[#0f294a] dark:text-white">
            5. Planos de Assinatura para Lojas e Gratuidade para Oficinas
          </h2>
          <p className="mt-2">
            O uso do PedePeça para cotar peças é gratuito para oficinas mecânicas e
            funilarias. Para autopeças e CDVs, a plataforma oferece período piloto
            gratuito (conforme condição comercial vigente) seguido de mensalidade fixa,
            sem cobrança de comissão sobre vendas fechadas. Planos podem ser pausados ou
            cancelados mediante aviso prévio à administração.
          </p>
        </section>

        <section>
          <h2 className="text-base font-extrabold text-[#0f294a] dark:text-white">
            6. Privacidade e Proteção de Dados (LGPD)
          </h2>
          <p className="mt-2">
            O tratamento de dados pessoais e comerciais segue integralmente a Lei Geral de
            Proteção de Dados (Lei nº 13.709/2018), detalhada em nossa{" "}
            <Link
              href="/privacidade"
              className="inline-flex items-center gap-1 font-bold text-orange-600 underline hover:text-orange-700 dark:text-orange-400"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Política de Privacidade (LGPD)
            </Link>
            .
          </p>
        </section>
      </div>
    </main>
  );
}
