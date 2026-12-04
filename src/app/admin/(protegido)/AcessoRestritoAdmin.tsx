import Link from "next/link";
import { ShieldAlert } from "lucide-react";

interface PropriedadesAcessoRestrito {
  titulo: string;
  descricao: string;
  rotaRetorno?: string;
  rotuloRetorno?: string;
}

export function AcessoRestritoAdmin({
  titulo,
  descricao,
  rotaRetorno = "/admin",
  rotuloRetorno = "Ir para página inicial do painel",
}: PropriedadesAcessoRestrito) {
  return (
    <div className="mx-auto max-w-2xl rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-950 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-100">
      <div className="flex items-center gap-2.5 font-extrabold">
        <ShieldAlert className="h-5 w-5 shrink-0 text-amber-700 dark:text-amber-300" />
        <span>{titulo}</span>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-amber-900 dark:text-amber-200">
        {descricao}
      </p>
      <div className="mt-4">
        <Link
          href={rotaRetorno}
          className="inline-flex min-h-[40px] items-center rounded-xl bg-[#0f294a] px-4 text-xs font-extrabold text-white transition hover:bg-[#173b69] dark:bg-orange-600 dark:hover:bg-orange-500"
        >
          {rotuloRetorno}
        </Link>
      </div>
    </div>
  );
}
