"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Copy,
  Database,
  ExternalLink,
  KeyRound,
  Lock,
  Server,
  ShieldCheck,
  UserCheck,
  X,
} from "lucide-react";
import {
  alterarPropriaSenhaAdmin,
  atualizarNomeProprioAdmin,
} from "@/lib/configuracoes/acoesMinhaConta";
import type { ResumoDiagnosticoSistema } from "@/lib/configuracoes/regrasConfiguracoes";
import {
  CATALOGO_PERMISSOES,
  obterRotuloPerfil,
  type MapaPermissoesAdmin,
  type PerfilUsuarioAdmin,
} from "@/lib/usuarios/permissoes";

interface PropriedadesPainelConfiguracoes {
  usuario: {
    email: string;
    nome: string;
    perfil: PerfilUsuarioAdmin;
    permissoes: MapaPermissoesAdmin;
  };
  diagnostico: ResumoDiagnosticoSistema | null;
}

export function PainelConfiguracoesCentral({
  usuario,
  diagnostico,
}: PropriedadesPainelConfiguracoes) {
  const router = useRouter();
  const [pendente, iniciarTransicao] = useTransition();

  const [nomeCompleto, setNomeCompleto] = useState(usuario.nome);
  const [novaSenha, setNovaSenha] = useState("");
  const [confirmarSenha, setConfirmarSenha] = useState("");
  const [copiouWebhook, setCopiouWebhook] = useState(false);

  const [feedback, setFeedback] = useState<{
    tipo: "sucesso" | "erro";
    texto: string;
  } | null>(null);

  function handleSalvarNome(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    iniciarTransicao(async () => {
      const res = await atualizarNomeProprioAdmin(nomeCompleto);
      setFeedback({ tipo: res.sucesso ? "sucesso" : "erro", texto: res.mensagem });
      if (res.sucesso) router.refresh();
    });
  }

  function handleAlterarSenha(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    iniciarTransicao(async () => {
      const res = await alterarPropriaSenhaAdmin({ novaSenha, confirmarSenha });
      setFeedback({ tipo: res.sucesso ? "sucesso" : "erro", texto: res.mensagem });
      if (res.sucesso) {
        setNovaSenha("");
        setConfirmarSenha("");
      }
    });
  }

  async function copiarUrlWebhook() {
    if (!diagnostico) return;
    try {
      await navigator.clipboard.writeText(diagnostico.urlWebhookProducao);
      setCopiouWebhook(true);
      setTimeout(() => setCopiouWebhook(false), 2500);
    } catch {
      // Ignora em navegadores sem clipboard HTTPS
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Cabeçalho */}
      <div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-[#0f294a] dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-200">
          <ShieldCheck className="h-3.5 w-3.5" />
          Conta, Segurança e Saúde Operacional
        </span>
        <h1 className="mt-1.5 text-xl font-extrabold tracking-tight text-[#0f294a] dark:text-white sm:text-2xl">
          Configurações da Central e Minha Conta
        </h1>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 sm:text-sm">
          Atualize seu nome de exibição, troque sua senha de acesso e valide o status ao
          vivo de todas as tabelas, variáveis e integrações do PedePeça.
        </p>
      </div>

      {/* Feedback */}
      {feedback && (
        <div
          role="status"
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-semibold ${
            feedback.tipo === "sucesso"
              ? "border-green-200 bg-green-50 text-green-900 dark:border-green-500/35 dark:bg-green-500/15 dark:text-green-200"
              : "border-red-200 bg-red-50 text-red-900 dark:border-red-500/35 dark:bg-red-500/15 dark:text-red-200"
          }`}
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {feedback.texto}
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Fechar aviso"
            className="rounded-lg p-1 opacity-75 hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Bloco 1: Minha Conta & Alterar Senha */}
      <section className="grid gap-5 lg:grid-cols-2">
        {/* Perfil */}
        <div className="superficie-card space-y-4 rounded-2xl p-5 sm:p-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-[#0f294a] dark:bg-blue-500/15 dark:text-blue-300">
              <UserCheck className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-sm font-extrabold text-[#0f294a] dark:text-white">
                Meu Perfil de Acesso
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {usuario.email} • {obterRotuloPerfil(usuario.perfil)}
              </p>
            </div>
          </div>

          <form onSubmit={handleSalvarNome} className="space-y-3">
            <div>
              <label
                htmlFor="perfil-nome"
                className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                Nome de Exibição (usado nas mensagens humanas e auditoria)
              </label>
              <input
                id="perfil-nome"
                type="text"
                required
                value={nomeCompleto}
                onChange={(e) => setNomeCompleto(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={pendente}
              className="min-h-[42px] rounded-xl bg-[#0f294a] px-4 text-xs font-extrabold text-white transition hover:bg-[#173a66] disabled:opacity-50 dark:bg-orange-600 dark:hover:bg-orange-500"
            >
              {pendente ? "Salvando..." : "Salvar Meu Nome"}
            </button>
          </form>

          <div className="border-t border-slate-100 pt-3 dark:border-[#243955]">
            <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Permissões liberadas no seu perfil
            </p>
            <div className="flex flex-wrap gap-1.5">
              {CATALOGO_PERMISSOES.map((p) => {
                const liberada = usuario.permissoes[p.chave];
                return (
                  <span
                    key={p.chave}
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      liberada
                        ? "bg-green-100 text-green-800 dark:bg-green-500/20 dark:text-green-300"
                        : "bg-slate-100 text-slate-500 line-through dark:bg-slate-800 dark:text-slate-500"
                    }`}
                  >
                    {p.rotulo}
                  </span>
                );
              })}
            </div>
          </div>
        </div>

        {/* Alterar Senha */}
        <div className="superficie-card space-y-4 rounded-2xl p-5 sm:p-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-50 text-orange-600 dark:bg-orange-500/15 dark:text-orange-300">
              <KeyRound className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-sm font-extrabold text-[#0f294a] dark:text-white">
                Alterar Minha Senha
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Recomendado trocar a senha inicial antes de liberar o painel para a
                equipe em produção.
              </p>
            </div>
          </div>

          <form onSubmit={handleAlterarSenha} className="space-y-3">
            <div>
              <label
                htmlFor="conta-nova-senha"
                className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                Nova Senha (mín. 8 caracteres, letras + números)
              </label>
              <input
                id="conta-nova-senha"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={novaSenha}
                onChange={(e) => setNovaSenha(e.target.value)}
                placeholder="Digite uma senha forte"
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="conta-confirmar-senha"
                className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                Confirmar Nova Senha
              </label>
              <input
                id="conta-confirmar-senha"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmarSenha}
                onChange={(e) => setConfirmarSenha(e.target.value)}
                placeholder="Repita a nova senha"
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={pendente}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-orange-600 px-4 text-xs font-extrabold text-white transition hover:bg-orange-700 disabled:opacity-50"
            >
              <Lock className="h-3.5 w-3.5" />
              {pendente ? "Atualizando..." : "Atualizar Senha Agora"}
            </button>
          </form>
        </div>
      </section>

      {/* Bloco 2: Diagnóstico Técnico Completo (Somente perfis de gestão/configuração) */}
      {diagnostico && (
        <>
          <section className="superficie-card space-y-4 rounded-2xl p-5 sm:p-6">
            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
              <div className="flex items-center gap-2">
                <Activity className="h-5 w-5 text-green-600 dark:text-green-400" />
                <div>
                  <h2 className="text-sm font-extrabold text-[#0f294a] dark:text-white">
                    Diagnóstico ao Vivo do Ambiente e Integrações
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Apenas status booleano (nenhum segredo ou token é exibido na tela).
                  </p>
                </div>
              </div>

              <span className="numero-tabular rounded-full border border-green-200 bg-green-50 px-3 py-1 text-xs font-extrabold text-green-800 dark:border-green-500/35 dark:bg-green-500/15 dark:text-green-300">
                {diagnostico.totalTabelasOk}/{diagnostico.tabelas.length} tabelas ativas
              </span>
            </div>

            {/* Cards rápidos de Operação */}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Link
                href="/admin/canais"
                className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 transition hover:border-orange-400 dark:border-[#243955] dark:bg-[#0e1b2d]"
              >
                <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  Canal Meta Cloud API
                </p>
                <p
                  className={`mt-1 text-xs font-extrabold ${
                    diagnostico.canalMetaAtivo
                      ? "text-green-700 dark:text-green-400"
                      : "text-amber-700 dark:text-amber-300"
                  }`}
                >
                  {diagnostico.canalMetaAtivo
                    ? "Ativo (Oficial Meta)"
                    : "Pendente (usando Baileys/Teste)"}
                </p>
              </Link>

              <Link
                href="/admin/fluxos"
                className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 transition hover:border-orange-400 dark:border-[#243955] dark:bg-[#0e1b2d]"
              >
                <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  Fluxos Ativos do Bot
                </p>
                <p className="numero-tabular mt-1 text-xs font-extrabold text-[#0f294a] dark:text-white">
                  {diagnostico.totalFluxosAtivos} fluxo(s) ativo(s)
                </p>
              </Link>

              <Link
                href="/admin/chatbot-ia"
                className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 transition hover:border-orange-400 dark:border-[#243955] dark:bg-[#0e1b2d]"
              >
                <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  Chatbot com IA
                </p>
                <p
                  className={`mt-1 text-xs font-extrabold ${
                    diagnostico.iaAtivaBanco
                      ? "text-green-700 dark:text-green-400"
                      : "text-slate-600 dark:text-slate-300"
                  }`}
                >
                  {diagnostico.iaAtivaBanco
                    ? "IA Ativa no Banco"
                    : "Modo Validação Interna / Inativa"}
                </p>
              </Link>

              <Link
                href="/admin/filas"
                className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 transition hover:border-orange-400 dark:border-[#243955] dark:bg-[#0e1b2d]"
              >
                <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  Filas de Atendimento
                </p>
                <p className="numero-tabular mt-1 text-xs font-extrabold text-[#0f294a] dark:text-white">
                  {diagnostico.totalFilasAtivas} fila(s) ativa(s)
                </p>
              </Link>
            </div>

            {/* URL do Webhook Meta */}
            <div className="flex flex-col justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-[#243955] dark:bg-[#0e1b2d] sm:flex-row sm:items-center">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Endpoint Oficial do Webhook Meta (WhatsApp Cloud API)
                </p>
                <p className="truncate font-mono text-xs font-bold text-[#0f294a] dark:text-blue-200">
                  {diagnostico.urlWebhookProducao}
                </p>
              </div>
              <button
                type="button"
                onClick={copiarUrlWebhook}
                className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-800 transition hover:bg-slate-100 dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-slate-100"
              >
                <Copy className="h-3.5 w-3.5" />
                {copiouWebhook ? "Copiado!" : "Copiar URL"}
              </button>
            </div>

            {/* Variáveis de Ambiente */}
            <div className="space-y-2">
              <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <Server className="h-3.5 w-3.5" />
                Variáveis de Ambiente no Servidor
              </h3>
              <div className="grid gap-2 sm:grid-cols-2">
                {diagnostico.variaveis.map((v) => (
                  <div
                    key={v.chave}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs dark:border-[#243955]"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-mono text-[11px] font-bold text-[#0f294a] dark:text-white">
                        {v.chave}
                      </p>
                      <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {v.descricao}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                        v.configurada
                          ? "bg-green-100 text-green-800 dark:bg-green-500/20 dark:text-green-300"
                          : v.obrigatoria
                            ? "bg-red-100 text-red-800 dark:bg-red-500/20 dark:text-red-300"
                            : "bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200"
                      }`}
                    >
                      {v.configurada
                        ? v.origemDetalhe ?? "Configurada"
                        : v.obrigatoria
                          ? "Ausente"
                          : "Opcional"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Bloco 3: Saúde de Todas as Tabelas Supabase (0001 - 0013) */}
          <section className="superficie-card space-y-4 rounded-2xl p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <Database className="h-5 w-5 text-orange-500" />
              <div>
                <h2 className="text-sm font-extrabold text-[#0f294a] dark:text-white">
                  Saúde do Banco de Dados Supabase (Migrações 0001 a 0013)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Verifique rapidamente se alguma tabela está pendente ou vazia antes de
                  iniciar seus testes.
                </p>
              </div>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {diagnostico.tabelas.map((t) => (
                <Link
                  key={t.tabela}
                  href={t.rotaRelacionada}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-xs transition hover:border-orange-400 dark:border-[#243955] dark:hover:border-orange-500/50"
                >
                  <div className="min-w-0">
                    <p className="truncate font-extrabold text-[#0f294a] dark:text-white">
                      {t.modulo}
                    </p>
                    <p className="truncate font-mono text-[10px] text-slate-500 dark:text-slate-400">
                      {t.tabela} ({t.migracao})
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    {t.ok ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2 py-0.5 text-[10px] font-extrabold text-green-800 dark:bg-green-500/20 dark:text-green-300">
                        <CheckCircle2 className="h-3 w-3" />
                        {t.totalRegistros} reg.
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-extrabold text-red-800 dark:bg-red-500/20 dark:text-red-300">
                        <AlertTriangle className="h-3 w-3" />
                        Pendente
                      </span>
                    )}
                  </div>
                </Link>
              ))}
            </div>

            {/* Links Públicos de Compliance */}
            <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-4 text-xs dark:border-[#243955]">
              <span className="font-bold text-slate-500 dark:text-slate-400">
                Páginas Públicas & Compliance Meta:
              </span>
              <Link
                href="/"
                className="inline-flex items-center gap-1 font-bold text-orange-600 hover:underline dark:text-orange-400"
              >
                Página Inicial <ExternalLink className="h-3 w-3" />
              </Link>
              <Link
                href="/privacidade"
                className="inline-flex items-center gap-1 font-bold text-orange-600 hover:underline dark:text-orange-400"
              >
                Privacidade (LGPD) <ExternalLink className="h-3 w-3" />
              </Link>
              <Link
                href="/termos"
                className="inline-flex items-center gap-1 font-bold text-orange-600 hover:underline dark:text-orange-400"
              >
                Termos de Uso <ExternalLink className="h-3 w-3" />
              </Link>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
