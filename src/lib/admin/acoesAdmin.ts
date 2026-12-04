"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { criarClienteSupabaseServidor } from "@/lib/supabase/clienteServidor";
import { verificarPermissaoAdminServidor } from "@/lib/autenticacao/verificarAdministrador";
import {
  dividirListaTexto,
  esquemaAlterarPlanoAfiliado,
  esquemaAlterarStatusAfiliado,
  esquemaAtualizarStatusPedido,
  esquemaNovoAfiliado,
  inferirNomeRegiaoPorCidade,
} from "@/lib/admin/validacoesAdmin";

export interface ResultadoAcaoAdmin {
  sucesso: boolean;
  mensagem: string;
}

export async function encerrarSessaoAdmin(): Promise<void> {
  const clienteSupabase = await criarClienteSupabaseServidor();
  await clienteSupabase.auth.signOut();
  redirect("/admin/entrar");
}

export async function cadastrarAfiliadoAdmin(
  _estadoAnterior: ResultadoAcaoAdmin | null,
  dadosFormulario: FormData
): Promise<ResultadoAcaoAdmin> {
  const permissao = await verificarPermissaoAdminServidor(
    "gerenciar_lojas_estoque"
  );
  if (!permissao.permitido) {
    return {
      sucesso: false,
      mensagem: permissao.mensagem,
    };
  }

  const tiposSelecionados = dadosFormulario
    .getAll("tiposPeca")
    .map((item) => String(item));

  const validacao = esquemaNovoAfiliado.safeParse({
    nome: String(dadosFormulario.get("nome") ?? ""),
    telefone: String(dadosFormulario.get("telefone") ?? ""),
    cidade: String(dadosFormulario.get("cidade") ?? ""),
    regiao: String(dadosFormulario.get("regiao") ?? ""),
    tiposPeca: tiposSelecionados,
    codigoCdv: String(dadosFormulario.get("codigoCdv") ?? ""),
    marcasTexto: String(dadosFormulario.get("marcasTexto") ?? "TODAS"),
    especialidadesTexto: String(
      dadosFormulario.get("especialidadesTexto") ?? "GERAL"
    ),
    chavePix: String(dadosFormulario.get("chavePix") ?? ""),
    statusPlano: String(dadosFormulario.get("statusPlano") ?? "TRIAL"),
  });

  if (!validacao.success) {
    const primeiroErro =
      validacao.error.issues[0]?.message ?? "Dados inválidos no formulário.";
    return { sucesso: false, mensagem: primeiroErro };
  }

  const dados = validacao.data;
  const regiaoResolvida = inferirNomeRegiaoPorCidade(
    dados.cidade,
    dados.regiao
  );

  const clienteSupabase = await criarClienteSupabaseServidor();
  const { error: erroInsercao } = await clienteSupabase
    .from("suppliers")
    .insert({
      name: dados.nome,
      phone: dados.telefone,
      city: dados.cidade,
      region: regiaoResolvida,
      part_types: dados.tiposPeca,
      cdv_code: dados.codigoCdv.length > 0 ? dados.codigoCdv : null,
      brands: dividirListaTexto(dados.marcasTexto, ["TODAS"]),
      specialties: dividirListaTexto(dados.especialidadesTexto, ["GERAL"]),
      pix_key: dados.chavePix.length > 0 ? dados.chavePix : null,
      plan_status: dados.statusPlano,
      is_active: true,
    });

  if (erroInsercao) {
    if (erroInsercao.code === "23505") {
      return {
        sucesso: false,
        mensagem:
          "Já existe uma loja ou desmanche cadastrado com este número de WhatsApp.",
      };
    }
    return {
      sucesso: false,
      mensagem: "Não foi possível salvar o afiliado no Supabase. Verifique sua permissão RLS.",
    };
  }

  revalidatePath("/admin");
  revalidatePath("/admin/afiliados");

  return {
    sucesso: true,
    mensagem: `Afiliado "${dados.nome}" cadastrado com sucesso!`,
  };
}

export async function alternarStatusAtivoAfiliado(
  dadosFormulario: FormData
): Promise<void> {
  const permissao = await verificarPermissaoAdminServidor(
    "gerenciar_lojas_estoque"
  );
  if (!permissao.permitido) {
    return;
  }

  const validacao = esquemaAlterarStatusAfiliado.safeParse({
    afiliadoId: String(dadosFormulario.get("afiliadoId") ?? ""),
    ativo: String(dadosFormulario.get("proximoAtivo")) === "true",
  });

  if (!validacao.success) {
    return;
  }

  const clienteSupabase = await criarClienteSupabaseServidor();
  await clienteSupabase
    .from("suppliers")
    .update({ is_active: validacao.data.ativo })
    .eq("id", validacao.data.afiliadoId);

  revalidatePath("/admin");
  revalidatePath("/admin/afiliados");
}

export async function atualizarPlanoAfiliado(
  dadosFormulario: FormData
): Promise<void> {
  const permissao = await verificarPermissaoAdminServidor(
    "gerenciar_lojas_estoque"
  );
  if (!permissao.permitido) {
    return;
  }

  const validacao = esquemaAlterarPlanoAfiliado.safeParse({
    afiliadoId: String(dadosFormulario.get("afiliadoId") ?? ""),
    statusPlano: String(dadosFormulario.get("statusPlano") ?? ""),
  });

  if (!validacao.success) {
    return;
  }

  const clienteSupabase = await criarClienteSupabaseServidor();
  await clienteSupabase
    .from("suppliers")
    .update({ plan_status: validacao.data.statusPlano })
    .eq("id", validacao.data.afiliadoId);

  revalidatePath("/admin");
  revalidatePath("/admin/afiliados");
}

export async function atualizarStatusPedidoAdmin(
  dadosFormulario: FormData
): Promise<void> {
  const permissao = await verificarPermissaoAdminServidor("visualizar_pedidos");
  if (!permissao.permitido) {
    return;
  }

  const validacao = esquemaAtualizarStatusPedido.safeParse({
    pedidoId: dadosFormulario.get("pedidoId"),
    status: String(dadosFormulario.get("status") ?? ""),
  });

  if (!validacao.success) {
    return;
  }

  const clienteSupabase = await criarClienteSupabaseServidor();
  await clienteSupabase
    .from("orders")
    .update({ status: validacao.data.status })
    .eq("id", validacao.data.pedidoId);

  revalidatePath("/admin");
  revalidatePath("/admin/pedidos");
}
