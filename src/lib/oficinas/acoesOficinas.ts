"use server";

import { revalidatePath } from "next/cache";
import { criarClienteSupabaseServidor } from "@/lib/supabase/clienteServidor";
import { verificarPermissaoAdminServidor } from "@/lib/autenticacao/verificarAdministrador";
import { inferirNomeRegiaoPorCidade } from "@/lib/admin/validacoesAdmin";
import {
  esquemaAlternarStatusOficina,
  esquemaExcluirOficina,
  esquemaSalvarOficina,
} from "@/lib/oficinas/regrasOficinas";

export interface ResultadoAcaoOficina {
  sucesso: boolean;
  mensagem: string;
  oficinaId?: string;
}

function revalidarRotasOficinas() {
  revalidatePath("/admin");
  revalidatePath("/admin/oficinas");
  revalidatePath("/admin/pedidos");
  revalidatePath("/admin/visao-geral");
  revalidatePath("/admin/financeiro");
}

export async function salvarOficinaAdmin(
  dadosEntrada: {
    id?: string;
    nome: string;
    telefone: string;
    cidade: string;
    regiao?: string;
    endereco?: string;
  }
): Promise<ResultadoAcaoOficina> {
  const permissao = await verificarPermissaoAdminServidor("visualizar_pedidos");
  if (!permissao.permitido) {
    return { sucesso: false, mensagem: permissao.mensagem };
  }

  const validacao = esquemaSalvarOficina.safeParse({
    id: dadosEntrada.id && dadosEntrada.id.trim().length > 0 ? dadosEntrada.id : undefined,
    nome: dadosEntrada.nome,
    telefone: dadosEntrada.telefone,
    cidade: dadosEntrada.cidade,
    regiao: dadosEntrada.regiao ?? "",
    endereco: dadosEntrada.endereco ?? "",
  });

  if (!validacao.success) {
    return {
      sucesso: false,
      mensagem:
        validacao.error.issues[0]?.message ?? "Dados inválidos no cadastro da oficina.",
    };
  }

  const dados = validacao.data;
  const regiaoResolvida = inferirNomeRegiaoPorCidade(dados.cidade, dados.regiao);
  const clienteSupabase = await criarClienteSupabaseServidor();

  const payload = {
    name: dados.nome,
    phone: dados.telefone,
    city: dados.cidade,
    region: regiaoResolvida,
    address: dados.endereco.length > 0 ? dados.endereco : null,
  };

  if (dados.id) {
    const { error } = await clienteSupabase
      .from("workshops")
      .update(payload)
      .eq("id", dados.id);

    if (error) {
      if (error.code === "23505") {
        return {
          sucesso: false,
          mensagem: "Já existe outra oficina cadastrada com este número de WhatsApp.",
        };
      }
      return {
        sucesso: false,
        mensagem: "Não foi possível atualizar a oficina no Supabase.",
      };
    }

    revalidarRotasOficinas();
    return {
      sucesso: true,
      mensagem: `Oficina "${dados.nome}" atualizada com sucesso!`,
      oficinaId: dados.id,
    };
  }

  const { data: criada, error } = await clienteSupabase
    .from("workshops")
    .insert({ ...payload, is_active: true })
    .select("id")
    .single();

  if (error) {
    if (error.code === "23505") {
      return {
        sucesso: false,
        mensagem: "Já existe uma oficina cadastrada com este número de WhatsApp.",
      };
    }
    return {
      sucesso: false,
      mensagem: "Não foi possível cadastrar a oficina no Supabase.",
    };
  }

  revalidarRotasOficinas();
  return {
    sucesso: true,
    mensagem: `Oficina "${dados.nome}" cadastrada e pronta para cotar!`,
    oficinaId: criada?.id,
  };
}

export async function alternarStatusOficinaAdmin(parametros: {
  oficinaId: string;
  ativo: boolean;
}): Promise<ResultadoAcaoOficina> {
  const permissao = await verificarPermissaoAdminServidor("visualizar_pedidos");
  if (!permissao.permitido) {
    return { sucesso: false, mensagem: permissao.mensagem };
  }

  const validacao = esquemaAlternarStatusOficina.safeParse(parametros);
  if (!validacao.success) {
    return { sucesso: false, mensagem: "Parâmetros inválidos para alterar status." };
  }

  const clienteSupabase = await criarClienteSupabaseServidor();
  const { error } = await clienteSupabase
    .from("workshops")
    .update({ is_active: validacao.data.ativo })
    .eq("id", validacao.data.oficinaId);

  if (error) {
    return {
      sucesso: false,
      mensagem: "Não foi possível alterar o status da oficina.",
    };
  }

  revalidarRotasOficinas();
  return {
    sucesso: true,
    mensagem: validacao.data.ativo
      ? "Oficina reativada com sucesso."
      : "Oficina pausada com sucesso.",
  };
}

export async function excluirOficinaAdmin(
  oficinaId: string
): Promise<ResultadoAcaoOficina> {
  const permissao = await verificarPermissaoAdminServidor("visualizar_pedidos");
  if (!permissao.permitido) {
    return { sucesso: false, mensagem: permissao.mensagem };
  }

  const validacao = esquemaExcluirOficina.safeParse({ oficinaId });
  if (!validacao.success) {
    return { sucesso: false, mensagem: "ID de oficina inválido." };
  }

  const clienteSupabase = await criarClienteSupabaseServidor();
  const { error } = await clienteSupabase
    .from("workshops")
    .delete()
    .eq("id", validacao.data.oficinaId);

  if (error) {
    if (error.code === "23503") {
      return {
        sucesso: false,
        mensagem:
          "Esta oficina possui cotações ou pedidos vinculados. Pause o cadastro em vez de excluir para preservar o histórico.",
      };
    }
    return {
      sucesso: false,
      mensagem: "Não foi possível excluir a oficina.",
    };
  }

  revalidarRotasOficinas();
  return {
    sucesso: true,
    mensagem: "Cadastro da oficina excluído com sucesso.",
  };
}
