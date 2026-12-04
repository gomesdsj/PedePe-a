"use client";

import { useActionState, useMemo, useState } from "react";
import Link from "next/link";
import {
  Check,
  CheckCircle2,
  Copy,
  Edit3,
  MessageCircle,
  MessageSquarePlus,
  PauseCircle,
  PlayCircle,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import {
  alternarStatusMensagemRapidaAdmin,
  excluirMensagemRapidaAdmin,
  salvarMensagemRapidaAdmin,
} from "@/lib/atendimento/acoesMensagensRapidas";
import {
  aplicarVariaveisMensagemRapida,
  CATEGORIAS_MENSAGEM_RAPIDA,
  type CategoriaMensagemRapida,
  type MensagemRapidaItem,
} from "@/lib/atendimento/mensagensRapidas";

interface PropriedadesPainelMensagensRapidas {
  mensagens: MensagemRapidaItem[];
  migracaoPendente: boolean;
}

export function PainelMensagensRapidas({
  mensagens,
  migracaoPendente,
}: PropriedadesPainelMensagensRapidas) {
  const [estadoSalvar, acaoSalvar, salvando] = useActionState(
    salvarMensagemRapidaAdmin,
    null
  );

  const [filtroBusca, setFiltroBusca] = useState("");
  const [filtroCategoria, setFiltroCategoria] = useState<
    "TODAS" | CategoriaMensagemRapida
  >("TODAS");
  const [editando, setEditando] = useState<MensagemRapidaItem | null>(null);
  const [atalhoForm, setAtalhoForm] = useState("");
  const [tituloForm, setTituloForm] = useState("");
  const [categoriaForm, setCategoriaForm] =
    useState<CategoriaMensagemRapida>("ATENDIMENTO");
  const [corpoForm, setCorpoForm] = useState("");
  const [copiadoId, setCopiadoId] = useState<string | null>(null);

  function iniciarEdicao(item: MensagemRapidaItem) {
    setEditando(item);
    setAtalhoForm(item.atalho);
    setTituloForm(item.titulo);
    setCategoriaForm(item.categoria);
    setCorpoForm(item.corpo);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function limparFormulario() {
    setEditando(null);
    setAtalhoForm("");
    setTituloForm("");
    setCategoriaForm("ATENDIMENTO");
    setCorpoForm("");
  }

  function inserirVariavel(variavel: string) {
    setCorpoForm((atual) =>
      atual.endsWith(" ") || !atual ? `${atual}${variavel}` : `${atual} ${variavel}`
    );
  }

  async function copiarTexto(id: string, texto: string) {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiadoId(id);
      setTimeout(() => setCopiadoId(null), 2000);
    } catch {
      // ignora erro de clipboard
    }
  }

  const mensagensFiltradas = useMemo(() => {
    const termo = filtroBusca.trim().toLowerCase();
    return mensagens.filter((m) => {
      if (filtroCategoria !== "TODAS" && m.categoria !== filtroCategoria) {
        return false;
      }
      if (!termo) return true;
      return (
        m.atalho.toLowerCase().includes(termo) ||
        m.titulo.toLowerCase().includes(termo) ||
        m.corpo.toLowerCase().includes(termo)
      );
    });
  }, [mensagens, filtroBusca, filtroCategoria]);

  const previaMensagem = aplicarVariaveisMensagemRapida(
    corpoForm || "Digite o texto ao lado para visualizar a prévia no WhatsApp...",
    { nomeContato: "Carlos (Auto Mecânica)", pecaAtual: "Farol Onix 2021" }
  );

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-[#0f294a] dark:text-white sm:text-2xl">
            Mensagens Rápidas de Atendimento
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Crie respostas prontas com atalhos (<code>/pix</code>,{" "}
            <code>/foto</code>, <code>/motoboy</code>). Todas as mensagens
            ativas aparecem automaticamente na barra de atendimento da{" "}
            <strong>Central WhatsApp</strong>.
          </p>
        </div>

        <Link
          href="/admin"
          className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-[#0f294a] transition hover:bg-slate-50 dark:border-[#2a4365] dark:bg-[#122136] dark:text-slate-100 dark:hover:bg-[#192d48]"
        >
          <MessageCircle className="h-4 w-4 text-green-600 dark:text-green-400" />
          Usar na Central WhatsApp
        </Link>
      </div>

      {/* Grid: Formulário de Criação/Edição + Lista */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Coluna Esquerda: Criar / Editar */}
        <section className="superficie-card rounded-2xl p-5 lg:col-span-5">
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-[#243955]">
            <div className="flex items-center gap-2">
              <MessageSquarePlus className="h-5 w-5 text-orange-600 dark:text-orange-400" />
              <h2 className="text-base font-extrabold text-[#0f294a] dark:text-white">
                {editando
                  ? `Editando /${editando.atalho}`
                  : "Nova Mensagem Rápida"}
              </h2>
            </div>

            {editando && (
              <button
                type="button"
                onClick={limparFormulario}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-100 dark:border-[#243955] dark:text-slate-300 dark:hover:bg-white/10"
              >
                <X className="h-3.5 w-3.5" />
                Cancelar
              </button>
            )}
          </div>

          <form action={acaoSalvar} className="mt-4 space-y-4">
            {editando && !editando.ehPadraoLocal && (
              <input type="hidden" name="id" value={editando.id} />
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="atalho"
                  className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
                >
                  Atalho (/comando) *
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 font-mono text-sm font-extrabold text-orange-600 dark:text-orange-400">
                    /
                  </span>
                  <input
                    id="atalho"
                    name="atalho"
                    type="text"
                    required
                    value={atalhoForm}
                    onChange={(e) => setAtalhoForm(e.target.value)}
                    placeholder="pix"
                    className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white py-2 pr-3 pl-7 font-mono text-base text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="categoria"
                  className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
                >
                  Categoria *
                </label>
                <select
                  id="categoria"
                  name="categoria"
                  value={categoriaForm}
                  onChange={(e) =>
                    setCategoriaForm(e.target.value as CategoriaMensagemRapida)
                  }
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
                >
                  {CATEGORIAS_MENSAGEM_RAPIDA.map((cat) => (
                    <option key={cat.valor} value={cat.valor}>
                      {cat.rotulo}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="titulo"
                className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                Título (como aparece no botão do atendente) *
              </label>
              <input
                id="titulo"
                name="titulo"
                type="text"
                required
                value={tituloForm}
                onChange={(e) => setTituloForm(e.target.value)}
                placeholder="Ex.: Confirmar comprovante Pix"
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
              />
            </div>

            <div>
              <div className="mb-1 flex flex-wrap items-center justify-between gap-1">
                <label
                  htmlFor="corpo"
                  className="text-xs font-bold text-slate-700 dark:text-slate-200"
                >
                  Texto da mensagem *
                </label>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => inserirVariavel("{nome}")}
                    className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[10px] font-bold text-[#0f294a] hover:border-orange-400 dark:border-[#243955] dark:bg-[#0b1626] dark:text-orange-300"
                  >
                    + {"{nome}"}
                  </button>
                  <button
                    type="button"
                    onClick={() => inserirVariavel("{peca}")}
                    className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[10px] font-bold text-[#0f294a] hover:border-orange-400 dark:border-[#243955] dark:bg-[#0b1626] dark:text-orange-300"
                  >
                    + {"{peca}"}
                  </button>
                </div>
              </div>
              <textarea
                id="corpo"
                name="corpo"
                rows={4}
                required
                value={corpoForm}
                onChange={(e) => setCorpoForm(e.target.value)}
                placeholder="Escreva a mensagem pronta para enviar ao mecânico ou lojista..."
                className="w-full rounded-xl border border-slate-300 bg-white p-3 text-base text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
              />
            </div>

            {/* Prévia estilo WhatsApp */}
            <div className="fundo-whatsapp-claro rounded-xl border border-slate-200 p-3 dark:border-[#243955]">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Prévia no WhatsApp
              </p>
              <div className="mt-1.5 ml-auto max-w-[92%] rounded-xl rounded-tr-sm bg-[#d9fdd3] px-3 py-2 text-xs leading-relaxed text-slate-900 shadow-xs dark:bg-[#005c4b] dark:text-slate-100">
                {previaMensagem}
              </div>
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

            <button
              type="submit"
              disabled={salvando || migracaoPendente}
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-orange-600 px-4 text-sm font-extrabold text-white shadow-sm transition hover:bg-orange-700 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              {salvando
                ? "Salvando..."
                : editando
                  ? "Salvar Alterações"
                  : "Criar Mensagem Rápida"}
            </button>
          </form>
        </section>

        {/* Coluna Direita: Biblioteca de Mensagens Rápidas */}
        <section className="space-y-4 lg:col-span-7">
          <div className="superficie-card rounded-2xl p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={filtroBusca}
                  onChange={(e) => setFiltroBusca(e.target.value)}
                  placeholder="Buscar por /atalho, título ou texto..."
                  className="min-h-[42px] w-full rounded-xl border border-slate-300 bg-white py-2 pr-3 pl-9 text-base text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#2a4365] dark:bg-[#0b1626] dark:text-white sm:text-sm"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setFiltroCategoria("TODAS")}
                  className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition ${
                    filtroCategoria === "TODAS"
                      ? "bg-[#0f294a] text-white dark:bg-orange-600"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-[#0b1626] dark:text-slate-300"
                  }`}
                >
                  Todas ({mensagens.length})
                </button>
                {CATEGORIAS_MENSAGEM_RAPIDA.map((cat) => (
                  <button
                    key={cat.valor}
                    type="button"
                    onClick={() => setFiltroCategoria(cat.valor)}
                    className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition ${
                      filtroCategoria === cat.valor
                        ? "bg-[#0f294a] text-white dark:bg-orange-600"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-[#0b1626] dark:text-slate-300"
                    }`}
                  >
                    {cat.rotulo}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-3">
            {mensagensFiltradas.length === 0 ? (
              <div className="superficie-card rounded-2xl p-8 text-center">
                <Sparkles className="mx-auto h-8 w-8 text-slate-400" />
                <p className="mt-2 text-sm font-bold text-[#0f294a] dark:text-white">
                  Nenhuma mensagem rápida encontrada
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Ajuste o filtro ou cadastre um novo atalho no formulário ao
                  lado.
                </p>
              </div>
            ) : (
              mensagensFiltradas.map((item) => {
                const catInfo = CATEGORIAS_MENSAGEM_RAPIDA.find(
                  (c) => c.valor === item.categoria
                );

                return (
                  <article
                    key={item.id}
                    className={`superficie-card rounded-2xl p-4 transition ${
                      item.ativa ? "" : "opacity-65"
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-lg bg-[#0f294a] px-2.5 py-1 font-mono text-xs font-extrabold text-orange-300 dark:bg-orange-500/20 dark:text-orange-300">
                          /{item.atalho}
                        </span>
                        <h3 className="text-sm font-extrabold text-[#0f294a] dark:text-white">
                          {item.titulo}
                        </h3>
                        {catInfo && (
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${catInfo.corBadge}`}
                          >
                            {catInfo.rotulo}
                          </span>
                        )}
                        {!item.ativa && (
                          <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                            Pausada
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => copiarTexto(item.id, item.corpo)}
                          title="Copiar texto"
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-bold text-slate-600 hover:bg-slate-50 dark:border-[#243955] dark:bg-[#0b1626] dark:text-slate-300"
                        >
                          {copiadoId === item.id ? (
                            <Check className="h-3.5 w-3.5 text-green-600" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>

                        {!item.ehPadraoLocal && (
                          <>
                            <button
                              type="button"
                              onClick={() => iniciarEdicao(item)}
                              title="Editar"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:border-orange-400 hover:text-orange-600 dark:border-[#243955] dark:bg-[#0b1626] dark:text-slate-300"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>

                            <form action={alternarStatusMensagemRapidaAdmin}>
                              <input type="hidden" name="id" value={item.id} />
                              <input
                                type="hidden"
                                name="proximoAtivo"
                                value={String(!item.ativa)}
                              />
                              <button
                                type="submit"
                                title={item.ativa ? "Pausar" : "Ativar"}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:border-blue-400 hover:text-blue-600 dark:border-[#243955] dark:bg-[#0b1626] dark:text-slate-300"
                              >
                                {item.ativa ? (
                                  <PauseCircle className="h-3.5 w-3.5" />
                                ) : (
                                  <PlayCircle className="h-3.5 w-3.5 text-green-600" />
                                )}
                              </button>
                            </form>

                            <form action={excluirMensagemRapidaAdmin}>
                              <input type="hidden" name="id" value={item.id} />
                              <button
                                type="submit"
                                title="Excluir"
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 bg-red-50 text-red-600 hover:bg-red-100 dark:border-red-500/35 dark:bg-red-500/15 dark:text-red-300"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </form>
                          </>
                        )}
                      </div>
                    </div>

                    <p className="mt-2.5 whitespace-pre-wrap rounded-xl border border-slate-200/80 bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-700 dark:border-[#243955] dark:bg-[#0b1626] dark:text-slate-200">
                      {item.corpo}
                    </p>
                  </article>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
