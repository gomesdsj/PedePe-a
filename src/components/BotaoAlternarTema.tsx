"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

type TemaPedePeca = "claro" | "escuro";

const CHAVE_TEMA_STORAGE = "pedepeca_tema";
const EVENTO_TROCA_TEMA = "pedepeca:tema-alterado";

interface PropriedadesBotaoTema {
  variante?: "padrao" | "sidebar" | "compacto";
}

function lerTemaAtualNoDom(): TemaPedePeca {
  if (typeof document === "undefined") return "claro";
  return document.documentElement.classList.contains("dark")
    ? "escuro"
    : "claro";
}

export function BotaoAlternarTema({
  variante = "padrao",
}: PropriedadesBotaoTema) {
  const [tema, setTema] = useState<TemaPedePeca>("claro");
  const [montado, setMontado] = useState(false);

  useEffect(() => {
    setTema(lerTemaAtualNoDom());
    setMontado(true);

    function sincronizarTema() {
      setTema(lerTemaAtualNoDom());
    }

    window.addEventListener(EVENTO_TROCA_TEMA, sincronizarTema);
    window.addEventListener("storage", sincronizarTema);
    return () => {
      window.removeEventListener(EVENTO_TROCA_TEMA, sincronizarTema);
      window.removeEventListener("storage", sincronizarTema);
    };
  }, []);

  function alternarTema() {
    const proximo: TemaPedePeca = tema === "escuro" ? "claro" : "escuro";
    document.documentElement.classList.toggle("dark", proximo === "escuro");
    try {
      localStorage.setItem(CHAVE_TEMA_STORAGE, proximo);
    } catch {
      // Ignora bloqueio de storage privado
    }
    setTema(proximo);
    window.dispatchEvent(new Event(EVENTO_TROCA_TEMA));
  }

  const ehEscuro = montado && tema === "escuro";
  const rotuloAcao = ehEscuro ? "Ativar modo claro" : "Ativar modo escuro";

  if (variante === "sidebar") {
    return (
      <button
        type="button"
        onClick={alternarTema}
        aria-label={rotuloAcao}
        title={rotuloAcao}
        className="flex min-h-[40px] w-full items-center justify-between rounded-xl border border-white/15 bg-white/10 px-3 text-xs font-bold text-white transition hover:bg-white/20"
      >
        <span className="inline-flex items-center gap-2">
          {ehEscuro ? (
            <Sun className="h-4 w-4 text-orange-300" />
          ) : (
            <Moon className="h-4 w-4 text-blue-200" />
          )}
          <span>{ehEscuro ? "Modo Claro" : "Modo Escuro"}</span>
        </span>
        <span className="rounded-md bg-black/25 px-1.5 py-0.5 text-[10px] font-semibold text-blue-100">
          {ehEscuro ? "Escuro" : "Claro"}
        </span>
      </button>
    );
  }

  if (variante === "compacto") {
    return (
      <button
        type="button"
        onClick={alternarTema}
        aria-label={rotuloAcao}
        title={rotuloAcao}
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white transition hover:bg-white/20 active:scale-95"
      >
        {ehEscuro ? (
          <Sun className="h-4 w-4 text-orange-300" />
        ) : (
          <Moon className="h-4 w-4 text-blue-100" />
        )}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={alternarTema}
      aria-label={rotuloAcao}
      title={rotuloAcao}
      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-[#0f294a] transition hover:border-slate-400 hover:bg-slate-50 active:scale-95 dark:border-[#2a4365] dark:bg-[#122136] dark:text-slate-100 dark:hover:border-orange-400/50 dark:hover:bg-[#192d48]"
    >
      {ehEscuro ? (
        <>
          <Sun className="h-4 w-4 text-orange-400" />
          <span className="hidden sm:inline">Claro</span>
        </>
      ) : (
        <>
          <Moon className="h-4 w-4 text-[#0f294a]" />
          <span className="hidden sm:inline">Escuro</span>
        </>
      )}
    </button>
  );
}
