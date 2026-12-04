"use client";

import { useActionState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  KeyRound,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  UserX,
  XCircle,
} from "lucide-react";
import {
  atualizarUsuarioEquipeAdmin,
  criarUsuarioEquipeAdmin,
  removerUsuarioEquipeAdmin,
} from "@/lib/usuarios/acoesUsuariosPermissoes";
import {
  obterRotuloPerfil,
  ORDEM_PERFIS_ADMIN,
  PERFIS_PADRAO,
  type PerfilUsuarioAdmin,
} from "@/lib/usuarios/permissoes";

export interface UsuarioEquipeView {
  userId: string;
  email: string;
  nome: string;
  perfil: PerfilUsuarioAdmin;
  ativo: boolean;
  criadoEm: string;
}

interface PropriedadesPainelUsuarios {
  usuarios: UsuarioEquipeView[];
  usuarioLogadoId: string;
  migracaoPendente: boolean;
}

export function PainelUsuariosEquipe({
  usuarios,
  usuarioLogadoId,
  migracaoPendente,
}: PropriedadesPainelUsuarios) {
  const [estadoCriar, acaoCriar, criando] = useActionState(
    criarUsuarioEquipeAdmin,
    null
  );

  const totalSuperAdminsAtivos = usuarios.filter(
    (u) => u.perfil === "SUPER_ADMIN" && u.ativo
  ).length;

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-[#0f294a] dark:text-white sm:text-2xl">
            Equipe e Usuários do Painel
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Crie logins individuais para atendentes, estoquistas e gerentes com
            controle real no Supabase Auth e Row Level Security (RLS).
          </p>
        </div>

        <Link
          href="/admin/usuarios/permissoes"
          className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-xl border border-orange-200 bg-orange-50 px-4 py-2 text-xs font-extrabold text-orange-800 transition hover:bg-orange-100 dark:border-orange-500/35 dark:bg-orange-500/15 dark:text-orange-200 dark:hover:bg-orange-500/25"
        >
          <KeyRound className="h-4 w-4 text-orange-600 dark:text-orange-400" />
          Configurar Perfis e Permissões
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Coluna Esquerda: Cadastrar Novo Usuário */}
        <section className="superficie-card rounded-2xl p-5 lg:col-span-5">
          <div className="flex items-center gap-2 border-b border-slate-200 pb-3 dark:border-[#243955]">
            <UserPlus className="h-5 w-5 text-orange-600 dark:text-orange-400" />
            <h2 className="text-base font-extrabold text-[#0f294a] dark:text-white">
              Cadastrar Novo Usuário
            </h2>
          </div>

          <form action={acaoCriar} className="mt-4 space-y-4">
            <div>
              <label
                htmlFor="nomeCompleto"
                className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                Nome completo *
              </label>
              <input
                id="nomeCompleto"
                name="nomeCompleto"
                type="text"
                required
                placeholder="Ex.: Lucas Balcão"
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="email"
                className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                E-mail de acesso *
              </label>
              <input
                id="email"
                name="email"
                type="email"
                required
                placeholder="atendente@pedepeca.com.br"
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="senhaInicial"
                className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                Senha inicial (mín. 8 caracteres) *
              </label>
              <input
                id="senhaInicial"
                name="senhaInicial"
                type="password"
                minLength={8}
                required
                placeholder="Crie uma senha forte (mín. 8 caracteres)"
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="perfil"
                className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                Perfil de permissão *
              </label>
              <select
                id="perfil"
                name="perfil"
                defaultValue="ATENDENTE"
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
              >
                {ORDEM_PERFIS_ADMIN.map((p) => (
                  <option key={p} value={p}>
                    {PERFIS_PADRAO[p].rotulo} — {PERFIS_PADRAO[p].descricao}
                  </option>
                ))}
              </select>
            </div>

            {estadoCriar && (
              <div
                className={`flex items-start gap-2 rounded-xl border p-3 text-xs font-semibold ${
                  estadoCriar.sucesso
                    ? "border-green-200 bg-green-50 text-green-800 dark:border-green-500/35 dark:bg-green-500/15 dark:text-green-200"
                    : "border-red-200 bg-red-50 text-red-800 dark:border-red-500/35 dark:bg-red-500/15 dark:text-red-200"
                }`}
              >
                {estadoCriar.sucesso ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                ) : (
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
                )}
                <span>{estadoCriar.mensagem}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={criando || migracaoPendente}
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-orange-600 px-4 text-sm font-extrabold text-white shadow-sm transition hover:bg-orange-700 disabled:opacity-50"
            >
              <UserPlus className="h-4 w-4" />
              {criando ? "Criando acesso no Supabase..." : "Criar Usuário Agora"}
            </button>
          </form>
        </section>

        {/* Coluna Direita: Lista de Usuários */}
        <section className="space-y-4 lg:col-span-7">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5 text-[#0f294a] dark:text-blue-300" />
              <h2 className="text-base font-extrabold text-[#0f294a] dark:text-white">
                Membros com Acesso ({usuarios.length})
              </h2>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-600 dark:border-[#243955] dark:bg-[#122136] dark:text-slate-300">
              <ShieldCheck className="h-3.5 w-3.5 text-green-600 dark:text-green-400" />
              Proteção contra auto-bloqueio ativa
            </span>
          </div>

          <div className="space-y-3">
            {usuarios.map((u) => {
              const ehProprioUsuario = u.userId === usuarioLogadoId;
              const ehUnicoSuperAdmin =
                u.perfil === "SUPER_ADMIN" &&
                u.ativo &&
                totalSuperAdminsAtivos <= 1;

              return (
                <article
                  key={u.userId}
                  className={`superficie-card rounded-2xl p-4 ${
                    u.ativo ? "" : "opacity-70"
                  }`}
                >
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="truncate text-sm font-extrabold text-[#0f294a] dark:text-white">
                          {u.nome}
                        </h3>
                        {ehProprioUsuario && (
                          <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-extrabold text-[#0f294a] dark:bg-blue-500/20 dark:text-blue-200">
                            Você
                          </span>
                        )}
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                            u.ativo
                              ? "bg-green-100 text-green-800 dark:bg-green-500/20 dark:text-green-300"
                              : "bg-red-100 text-red-800 dark:bg-red-500/20 dark:text-red-300"
                          }`}
                        >
                          {u.ativo ? "Ativo" : "Desativado"}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                        {u.email} • Perfil atual:{" "}
                        <strong className="text-slate-700 dark:text-slate-200">
                          {obterRotuloPerfil(u.perfil)}
                        </strong>
                      </p>
                    </div>

                    {!migracaoPendente && (
                      <div className="flex flex-wrap items-center gap-2">
                        <form
                          action={atualizarUsuarioEquipeAdmin}
                          className="flex items-center gap-1.5"
                        >
                          <input type="hidden" name="userId" value={u.userId} />
                          <input
                            type="hidden"
                            name="ativo"
                            value={String(u.ativo)}
                          />
                          <select
                            name="perfil"
                            defaultValue={u.perfil}
                            disabled={ehUnicoSuperAdmin}
                            aria-label={`Perfil de ${u.nome}`}
                            className="min-h-[38px] rounded-xl border border-slate-300 bg-white px-2.5 text-xs font-bold text-slate-800 disabled:opacity-60 dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white"
                          >
                            {ORDEM_PERFIS_ADMIN.map((p) => (
                              <option key={p} value={p}>
                                {PERFIS_PADRAO[p].rotulo}
                              </option>
                            ))}
                          </select>
                          {!ehUnicoSuperAdmin && (
                            <button
                              type="submit"
                              className="min-h-[38px] rounded-xl bg-[#0f294a] px-3 text-xs font-bold text-white transition hover:bg-[#173b69] dark:bg-blue-600 dark:hover:bg-blue-500"
                            >
                              Salvar
                            </button>
                          )}
                        </form>

                        {!ehProprioUsuario && !ehUnicoSuperAdmin && (
                          <>
                            <form action={atualizarUsuarioEquipeAdmin}>
                              <input
                                type="hidden"
                                name="userId"
                                value={u.userId}
                              />
                              <input
                                type="hidden"
                                name="perfil"
                                value={u.perfil}
                              />
                              <input
                                type="hidden"
                                name="ativo"
                                value={String(!u.ativo)}
                              />
                              <button
                                type="submit"
                                title={
                                  u.ativo
                                    ? "Desativar acesso"
                                    : "Reativar acesso"
                                }
                                className={`inline-flex min-h-[38px] items-center gap-1 rounded-xl border px-2.5 text-xs font-bold transition ${
                                  u.ativo
                                    ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-200"
                                    : "border-green-200 bg-green-50 text-green-800 hover:bg-green-100 dark:border-green-500/35 dark:bg-green-500/15 dark:text-green-200"
                                }`}
                              >
                                {u.ativo ? (
                                  <>
                                    <UserX className="h-3.5 w-3.5" />
                                    Pausar
                                  </>
                                ) : (
                                  <>
                                    <UserCheck className="h-3.5 w-3.5" />
                                    Ativar
                                  </>
                                )}
                              </button>
                            </form>

                            <form action={removerUsuarioEquipeAdmin}>
                              <input
                                type="hidden"
                                name="userId"
                                value={u.userId}
                              />
                              <button
                                type="submit"
                                title="Revogar acesso do painel"
                                className="inline-flex h-[38px] w-[38px] items-center justify-center rounded-xl border border-red-200 bg-red-50 text-red-600 transition hover:bg-red-100 dark:border-red-500/35 dark:bg-red-500/15 dark:text-red-300"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </form>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
