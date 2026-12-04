import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";

export const metadata = {
  title: "Política de Privacidade (LGPD) — PedePeça",
  description:
    "Como o PedePeça coleta, protege e utiliza dados de oficinas, autopeças e desmanches credenciados (CDVs).",
};

export default function PaginaPrivacidade() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <Link
        href="/"
        className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-400 hover:text-emerald-300"
      >
        <ArrowLeft className="h-4 w-4" />
        Voltar para o PedePeça
      </Link>

      <div className="mt-6 flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
          <ShieldCheck className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-2xl font-extrabold text-white">
            Política de Privacidade (LGPD)
          </h1>
          <p className="text-xs text-slate-400">
            PedePeça — Central de Autopeças via WhatsApp
          </p>
        </div>
      </div>

      <div className="mt-8 space-y-6 rounded-2xl border border-white/10 bg-[#121923] p-6 text-sm leading-relaxed text-slate-300 sm:p-8">
        <section>
          <h2 className="text-base font-bold text-white">1. Dados coletados</h2>
          <p className="mt-2">
            Coletamos apenas os dados estritamente necessários para intermediar cotações
            e pedidos entre oficinas e fornecedores: nome comercial da oficina ou
            loja/CDV, número de WhatsApp, cidade/região, endereço para entrega (oficinas),
            especialidades automotivas, código CDV (quando aplicável) e chave Pix
            comercial (fornecedores).
          </p>
        </section>

        <section>
          <h2 className="text-base font-bold text-white">
            2. Compartilhamento mínimo e controlado
          </h2>
          <p className="mt-2">
            Durante a cotação, os fornecedores recebem apenas a descrição da peça e a
            cidade. O endereço completo da oficina e os dados de contato/Pix da loja
            escolhida são compartilhados exclusivamente após a confirmação explícita do
            pedido pelo solicitante no WhatsApp.
          </p>
        </section>

        <section>
          <h2 className="text-base font-bold text-white">
            3. Segurança e armazenamento
          </h2>
          <p className="mt-2">
            Todas as integrações utilizam a WhatsApp Cloud API Oficial da Meta com
            validação criptográfica de assinatura e banco de dados PostgreSQL protegido
            por Row Level Security (RLS). O PedePeça não recebe nem processa pagamentos de
            peças; pagamento e emissão de nota fiscal ocorrem diretamente entre oficina e
            fornecedor.
          </p>
        </section>

        <section>
          <h2 className="text-base font-bold text-white">
            4. Direitos do titular (LGPD)
          </h2>
          <p className="mt-2">
            Você pode solicitar a consulta, correção ou exclusão dos seus dados cadastrais
            a qualquer momento enviando a palavra <strong>&quot;excluir meus dados&quot;</strong> no
            WhatsApp oficial da central ou entrando em contato com a administração do
            PedePeça.
          </p>
        </section>
      </div>
    </main>
  );
}
