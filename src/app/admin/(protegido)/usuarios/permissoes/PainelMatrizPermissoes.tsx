"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  KeyRound,
  Lock,
  Save,
  ShieldCheck,
  Users,
  XCircle,
} from "lucide-react";
import { salvarPermissoesPerfilAdmin } from "@/lib/usuarios/acoesUsuariosPermissoes";
import {
  CATALOGO_PERMISSOES,
  type DefinicaoPerfilAdmin,
  type PerfilUsuarioAdmin,
} from "@/lib/usuarios/permissoes";

interface PropriedadesMatrizPermissoes {
  perfis: DefinicaoPerfilAdmin[];
  migracaoPendente: boolean;
}

const GRUPOS_PERMISSAO = ["Atendimento", "WhatsApp e IA", "Gestão"] as const;

export function PainelMatrizPermissoes({
  perfis,
  migracaoPendente,
}: PropriedadesMatrizPermissoes) {
  const [perfilSelecionado, setPerfilSelecionado] =
    useState<PerfilUsuarioAdmin>("ATENDENTE");

  const [estadoSalvar, acaoSalvar, salvando] = useActionState(
    salvarPermissoesPerfilAdmin,
    null
  );

  const perfilAtual =
    perfis.find((p) => p.perfil === perfilSelecionado) ?? perfis[0];
  const ehSuperAdmin = perfilAtual.perfil === "SUPER_ADMIN";

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-[#0f294a] dark:text-white sm:text-2xl">
            Perfis e Permissões (RBAC)
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Defina exatamente quais módulos e ações cada cargo pode acessar no
            painel e no back-end (WhatsApp, Mensagens Rápidas, Fluxo, IA,
            Estoque e Equipe).
          </p>
        </div>

        <Link
          href="/admin/usuarios"
          className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-[#0f294a] transition hover:bg-slate-50 dark:border-[#2a4365] dark:bg-[#122136] dark:text-slate-100 dark:hover:bg-[#192d48]"
        >
          <Users className="h-4 w-4 text-orange-600 dark:text-orange-400" />
          Voltar para Equipe e Usuários
        </Link>
      </div>

      {/* Seletor de Perfis */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {perfis.map((p) => {
          const ativo = p.perfil === perfilSelecionado;
          const totalLiberadas = Object.values(p.permissoes).filter(Boolean).length;

          return (
            <button
              key={p.perfil}
              type="button"
              onClick={() => setPerfilSelecionado(p.perfil)}
              className={`rounded-2xl border p-4 text-left transition ${
                ativo
                  ? "border-orange-500 bg-orange-50/70 ring-2 ring-orange-500/20 dark:border-orange-400 dark:bg-orange-500/15"
                  : "border-slate-200 bg-white hover:border-slate-300 dark:border-[#243955] dark:bg-[#122136] dark:hover:border-[#345075]"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-extrabold text-[#0f294a] dark:text-white">
                  {p.rotulo}
                </span>
                {p.perfil === "SUPER_ADMIN" ? (
                  <Lock className="h-4 w-4 text-orange-600 dark:text-orange-400" />
                ) : (
                  <KeyRound className="h-4 w-4 text-slate-400" />
                )}
              </div>
              <p className="mt-1 line-clamp-2 text-[11px] text-slate-600 dark:text-slate-300">
                {p.descricao}
              </p>
              <p className="mt-2.5 text-[11px] font-extrabold text-orange-700 dark:text-orange-300">
                {totalLiberadas} de {CATALOGO_PERMISSOES.length} permissões
              </p>
            </button>
          );
        })}
      </div>

      {/* Formulário da Matriz do Perfil Selecionado */}
      <section className="superficie-card rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-[#243955]">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[#0f294a] dark:text-orange-400" />
            <div>
              <h2 className="text-base font-extrabold text-[#0f294a] dark:text-white">
                Permissões do perfil: {perfilAtual.rotulo}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {ehSuperAdmin
                  ? "Perfil protegido: mantém todas as permissões ativas para evitar bloqueio da administração."
                  : "Marque ou desmarque as permissões abaixo e salve para aplicar imediatamente."}
              </p>
            </div>
          </div>
        </div>

        <form
          key={perfilAtual.perfil}
          action={acaoSalvar}
          className="mt-5 space-y-6"
        >
          <input type="hidden" name="perfil" value={perfilAtual.perfil} />
          <input type="hidden" name="rotulo" value={perfilAtual.rotulo} />
          <input type="hidden" name="descricao" value={perfilAtual.descricao} />

          <div className="grid gap-5 lg:grid-cols-3">
            {GRUPOS_PERMISSAO.map((grupo) => {
              const itensGrupo = CATALOGO_PERMISSOES.filter(
                (item) => item.grupo === grupo
              );
              return (
                <div
                  key={grupo}
                  className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-[#243955] dark:bg-[#0b1626]"
                >
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#0f294a] dark:text-orange-300">
                    {grupo}
                  </h3>
                  <div className="mt-3 space-y-3">
                    {itensGrupo.map((perm) => (
                      <label
                        key={perm.chave}
                        className={`flex items-start gap-2.5 rounded-xl border border-slate-200/80 bg-white p-3 dark:border-[#243955] dark:bg-[#122136] ${
                          ehSuperAdmin ? "cursor-not-allowed opacity-80" : "cursor-pointer"
                        }`}
                      >
                        <input
                          type="checkbox"
                          name={`perm_${perm.chave}`}
                          defaultChecked={perfilAtual.permissoes[perm.chave]}
                          disabled={ehSuperAdmin}
                          className="mt-0.5 h-4 w-4 rounded border-slate-300 text-orange-600 focus:ring-orange-500"
                        />
                        <span className="leading-snug">
                          <span className="block text-xs font-extrabold text-[#0f294a] dark:text-white">
                            {perm.rotulo}
                          </span>
                          <span className="mt-0.5 block text-[11px] text-slate-500 dark:text-slate-400">
                            {perm.descricao}
                          </span>
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {estadoSalvar && (
            <div
              className={`flex items-start gap-2 rounded-xl border p-3 text-xs font-semibold ${
                estadoSalvar.sucesso
                  ? "border-green-200 bg-green-50 text-green-800 dark:border-green-500/35 dark:bg-green-500/15 dark:text-green-200"
                  : "border-red-200 bg-red-50 text-red-800 dark:border-red-500/35 dark:bg-red-500/15 dark:text-red-200"
              }`}
            >
              {estadoSalvar.sucesso ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              ) : (
                <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
              )}
              <span>{estadoSalvar.mensagem}</span>
            </div>
          )}

          {!ehSuperAdmin && (
            <button
              type="submit"
              disabled={salvando || migracaoPendente}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-orange-600 px-6 text-sm font-extrabold text-white shadow-sm transition hover:bg-orange-700 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {salvando
                ? "Salvando permissões..."
                : `Salvar Permissões de ${perfilAtual.rotulo}`}
            </button>
          )}
        </form>
      </section>
    </div>
  );
}
