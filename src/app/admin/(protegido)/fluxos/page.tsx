import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { criarClienteSupabaseServidor } from "@/lib/supabase/clienteServidor";
import {
  ConstrutorFluxoLojista,
  type AfiliadoComFluxoBot,
} from "@/app/admin/(protegido)/fluxos/ConstrutorFluxoLojista";
import {
  esquemaDefinicaoFluxoBot,
  type DefinicaoFluxoBot,
} from "@/lib/fluxos/motorFluxoBot";

export const metadata = {
  title: "Fluxo de Bot do Lojista — PedePeça Admin",
};

export default async function PaginaFluxosLojistaAdmin() {
  const clienteSupabase = await criarClienteSupabaseServidor();

  const [{ data: afiliadosBanco }, { data: fluxosBanco, error: erroTabela }] =
    await Promise.all([
      clienteSupabase
        .from("suppliers")
        .select("id, name, city, pix_key")
        .order("name", { ascending: true }),
      clienteSupabase
        .from("supplier_message_flows")
        .select(
          "supplier_id, flow_name, auto_check_catalog, is_active, flow_steps"
        ),
    ]);

  const mapaFluxos = new Map<
    string,
    {
      nomeFluxo: string;
      consultarCatalogoAutomatico: boolean;
      ativo: boolean;
      definicaoFluxo: DefinicaoFluxoBot | null;
    }
  >();

  for (const registro of fluxosBanco ?? []) {
    const parsePassos = esquemaDefinicaoFluxoBot.safeParse(registro.flow_steps);
    mapaFluxos.set(registro.supplier_id, {
      nomeFluxo: registro.flow_name,
      consultarCatalogoAutomatico: registro.auto_check_catalog,
      ativo: registro.is_active,
      definicaoFluxo: parsePassos.success ? parsePassos.data : null,
    });
  }

  const afiliados: AfiliadoComFluxoBot[] = (afiliadosBanco ?? []).map((a) => {
    const salvo = mapaFluxos.get(a.id);
    return {
      id: a.id,
      nome: a.name,
      cidade: a.city,
      chavePix: a.pix_key,
      nomeFluxo: salvo?.nomeFluxo ?? "Autopeça Rápida",
      consultarCatalogoAutomatico: salvo?.consultarCatalogoAutomatico ?? true,
      ativo: salvo?.ativo ?? true,
      definicaoFluxo: salvo?.definicaoFluxo ?? null,
    };
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-extrabold text-white sm:text-2xl">
            Fluxo de Bot Ajustável do Lojista
          </h1>
          <p className="mt-1 text-xs text-slate-400 sm:text-sm">
            Escolha um modelo pronto em 1 clique, ajuste etapas, botões e
            destinos para <strong className="text-slate-200">verificar peças</strong> e{" "}
            <strong className="text-slate-200">validar pagamentos</strong>, e teste ao
            vivo no WhatsApp ao lado.
          </p>
        </div>

        <Link
          href="/admin"
          className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/20"
        >
          <MessageCircle className="h-4 w-4" />
          Abrir Central WhatsApp
        </Link>
      </div>

      {erroTabela && (
        <div className="rounded-2xl border border-amber-400/35 bg-amber-400/10 p-4 text-xs leading-relaxed text-amber-200">
          <strong>Para salvar no banco:</strong> rode as migrações{" "}
          <code>0003_fluxos_internos_lojista.sql</code> e{" "}
          <code>0004_etapas_fluxo_bot.sql</code> no <strong>SQL Editor</strong>{" "}
          do Supabase. Você já pode montar e testar o bot ao vivo aqui mesmo!
        </div>
      )}

      {afiliados.length === 0 && (
        <div className="rounded-2xl border border-white/10 bg-[#121923] p-4 text-xs text-slate-300">
          Cadastre pelo menos uma loja em{" "}
          <Link
            href="/admin/afiliados"
            className="font-bold text-emerald-400 underline"
          >
            Lojas e CDVs
          </Link>{" "}
          para salvar no Supabase — o construtor visual e o teste ao vivo já
          estão liberados abaixo!
        </div>
      )}

      <ConstrutorFluxoLojista afiliados={afiliados} />
    </div>
  );
}
