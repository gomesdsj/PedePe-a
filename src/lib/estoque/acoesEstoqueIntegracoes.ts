"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { criarClienteSupabaseServidor } from "@/lib/supabase/clienteServidor";
import { verificarPermissaoAdminServidor } from "@/lib/autenticacao/verificarAdministrador";
import { analisarCsvEstoque } from "@/lib/estoque/importadorCsv";
import { extrairPrecoCentavosDeTexto } from "@/lib/utilitarios/moeda";
import {
  criptografarSegredoApi,
  descriptografarSegredoApi,
  gerarChaveEntradaEstoque,
} from "@/lib/seguranca/criptografiaSegredos";
import {
  validarSintaxeUrlExternaSegura,
  validarUrlExternaContraSsrf,
} from "@/lib/seguranca/protecaoSsrf";
import { enviarArquivoParaStorageAdmin } from "@/lib/storage/uploadMidia";

export interface ResultadoImportacaoCsv {
  sucesso: boolean;
  mensagem: string;
  totalImportadas?: number;
  erros?: Array<{ linha: number; motivo: string }>;
}

export interface ResultadoIntegracaoAdmin {
  sucesso: boolean;
  mensagem: string;
  chaveGeradaUmaVez?: string;
}

const PROVEDORES_VALIDOS = [
  "API_PROPRIA_JSON",
  "BLING",
  "TINY",
  "OMIE",
  "FEED_CSV_URL",
  "WEBHOOK_ENTRADA",
] as const;

const MODOS_SINCRONIZACAO_VALIDOS = [
  "PUSH_PEDEPECA",
  "PULL_EXTERNO",
  "HIBRIDO",
] as const;

const TIPOS_AUTH_VALIDOS = [
  "NONE",
  "BEARER",
  "API_KEY_HEADER",
  "BASIC",
] as const;

const esquemaPecaAvulsa = z.object({
  afiliadoId: z.string().uuid("Selecione uma loja ou CDV válido."),
  skuExterno: z.string().trim().max(80).optional().default(""),
  nome: z.string().trim().min(2, "Informe o nome da peça.").max(180),
  codigoOem: z.string().trim().max(80).optional().default(""),
  marcaCarro: z.string().trim().max(60).optional().default(""),
  condicao: z.enum(["NOVA_ORIGINAL", "PARALELA", "USADA_CDV"]),
  precoTexto: z.string().trim().min(1, "Informe o preço da peça."),
  prazoEntregaMinutos: z.coerce.number().int().min(0).max(43200),
  fotoUrl: z.string().trim().max(500).optional().default(""),
});

const esquemaConfigIntegracao = z.object({
  afiliadoId: z.string().uuid("Selecione um afiliado válido."),
  provedor: z.enum(PROVEDORES_VALIDOS),
  modoSincronizacao: z.enum(MODOS_SINCRONIZACAO_VALIDOS),
  endpointUrl: z.string().trim().max(500).optional().default(""),
  tipoAutenticacao: z.enum(TIPOS_AUTH_VALIDOS),
  nomeCabecalhoAuth: z
    .string()
    .trim()
    .min(1)
    .max(80)
    .optional()
    .default("Authorization"),
  segredoApi: z.string().trim().max(500).optional().default(""),
  intervaloMinutos: z.coerce.number().int().min(15).max(1440).default(60),
});

export async function importarCsvEstoqueAdmin(
  _estadoAnterior: ResultadoImportacaoCsv | null,
  dadosFormulario: FormData
): Promise<ResultadoImportacaoCsv> {
  const permissao = await verificarPermissaoAdminServidor(
    "gerenciar_lojas_estoque"
  );
  if (!permissao.permitido) {
    return { sucesso: false, mensagem: permissao.mensagem };
  }

  const afiliadoId = String(dadosFormulario.get("afiliadoId") ?? "");
  if (!z.string().uuid().safeParse(afiliadoId).success) {
    return { sucesso: false, mensagem: "Selecione a loja ou CDV de destino." };
  }

  const arquivo = dadosFormulario.get("arquivoCsv");
  const textoColado = String(dadosFormulario.get("csvColado") ?? "").trim();

  let conteudoCsv = textoColado;
  if (arquivo instanceof File && arquivo.size > 0) {
    if (arquivo.size > 2 * 1024 * 1024) {
      return {
        sucesso: false,
        mensagem: "Arquivo muito grande (limite de 2 MB por importação).",
      };
    }
    conteudoCsv = await arquivo.text();
  }

  if (!conteudoCsv) {
    return {
      sucesso: false,
      mensagem: "Envie um arquivo .csv ou cole as linhas do estoque.",
    };
  }

  const { itensValidos, errosLinha } = analisarCsvEstoque(conteudoCsv);
  if (itensValidos.length === 0) {
    return {
      sucesso: false,
      mensagem: "Nenhuma linha válida encontrada no CSV.",
      erros: errosLinha.slice(0, 10),
    };
  }

  const clienteSupabase = await criarClienteSupabaseServidor();

  // Compliance CDV (Lei 12.977/2014): bloqueia peças USADA_CDV em loja sem cdv_code
  const possuiPecaUsada = itensValidos.some((i) => i.condicao === "USADA_CDV");
  if (possuiPecaUsada) {
    const { data: loja } = await clienteSupabase
      .from("suppliers")
      .select("cdv_code")
      .eq("id", afiliadoId)
      .maybeSingle();

    if (!loja?.cdv_code) {
      return {
        sucesso: false,
        mensagem:
          "Este CSV contém peças USADA_CDV, mas a loja selecionada não possui Código CDV (Detran) cadastrado.",
        erros: errosLinha.slice(0, 10),
      };
    }
  }

  const comSku = itensValidos.filter((i) => i.skuExterno !== null);
  const semSku = itensValidos.filter((i) => i.skuExterno === null);

  if (comSku.length > 0) {
    // Deduplica SKUs repetidos no mesmo CSV (mantendo a última ocorrência) para evitar erro 21000 no ON CONFLICT
    const mapaPorSku = new Map<string, (typeof comSku)[number]>();
    for (const item of comSku) {
      if (item.skuExterno) {
        mapaPorSku.set(item.skuExterno, item);
      }
    }

    const registrosUpsert = Array.from(mapaPorSku.values()).map((item) => ({
      supplier_id: afiliadoId,
      external_sku: item.skuExterno,
      name: item.nome,
      oem_code: item.codigoOem,
      car_brand: item.marcaCarro,
      condition: item.condicao,
      price_cents: item.precoCentavos,
      delivery_minutes: item.prazoEntregaMinutos,
      in_stock: item.emEstoque,
      ...(item.fotoUrl ? { image_url: item.fotoUrl } : {}),
    }));

    const { error: erroUpsert } = await clienteSupabase
      .from("parts_catalog")
      .upsert(registrosUpsert, {
        onConflict: "supplier_id,external_sku",
      });

    if (erroUpsert) {
      return {
        sucesso: false,
        mensagem:
          "Erro ao importar itens com SKU. Confirme se as migrações 0002 e 0009 foram rodadas no Supabase.",
      };
    }
  }

  if (semSku.length > 0) {
    const registrosInsert = semSku.map((item) => ({
      supplier_id: afiliadoId,
      external_sku: null,
      name: item.nome,
      oem_code: item.codigoOem,
      car_brand: item.marcaCarro,
      condition: item.condicao,
      price_cents: item.precoCentavos,
      delivery_minutes: item.prazoEntregaMinutos,
      in_stock: item.emEstoque,
      ...(item.fotoUrl ? { image_url: item.fotoUrl } : {}),
    }));

    const { error: erroInsert } = await clienteSupabase
      .from("parts_catalog")
      .insert(registrosInsert);

    if (erroInsert) {
      return {
        sucesso: false,
        mensagem: "Erro ao inserir itens sem SKU no catálogo.",
      };
    }
  }

  revalidatePath("/admin/estoque");
  revalidatePath("/admin");

  return {
    sucesso: true,
    totalImportadas: itensValidos.length,
    erros: errosLinha.slice(0, 10),
    mensagem:
      errosLinha.length > 0
        ? `${itensValidos.length} peça(s) importada(s) com ${errosLinha.length} aviso(s) de linha ignorada.`
        : `${itensValidos.length} peça(s) importada(s)/atualizada(s) com sucesso!`,
  };
}

export async function cadastrarPecaAvulsaAdmin(
  _estadoAnterior: ResultadoIntegracaoAdmin | null,
  dadosFormulario: FormData
): Promise<ResultadoIntegracaoAdmin> {
  const permissao = await verificarPermissaoAdminServidor(
    "gerenciar_lojas_estoque"
  );
  if (!permissao.permitido) {
    return { sucesso: false, mensagem: permissao.mensagem };
  }

  const validacao = esquemaPecaAvulsa.safeParse({
    afiliadoId: String(dadosFormulario.get("afiliadoId") ?? ""),
    skuExterno: String(dadosFormulario.get("skuExterno") ?? ""),
    nome: String(dadosFormulario.get("nome") ?? ""),
    codigoOem: String(dadosFormulario.get("codigoOem") ?? ""),
    marcaCarro: String(dadosFormulario.get("marcaCarro") ?? ""),
    condicao: String(dadosFormulario.get("condicao") ?? "PARALELA"),
    precoTexto: String(dadosFormulario.get("precoTexto") ?? ""),
    prazoEntregaMinutos: dadosFormulario.get("prazoEntregaMinutos") ?? 60,
    fotoUrl: String(dadosFormulario.get("fotoUrl") ?? ""),
  });

  if (!validacao.success) {
    return {
      sucesso: false,
      mensagem: validacao.error.issues[0]?.message ?? "Dados da peça inválidos.",
    };
  }

  const dados = validacao.data;
  const precoCentavos = extrairPrecoCentavosDeTexto(dados.precoTexto);
  if (!precoCentavos) {
    return {
      sucesso: false,
      mensagem: "Preço inválido. Informe por exemplo: 320,00.",
    };
  }

  const clienteSupabase = await criarClienteSupabaseServidor();

  if (dados.condicao === "USADA_CDV") {
    const { data: loja } = await clienteSupabase
      .from("suppliers")
      .select("cdv_code")
      .eq("id", dados.afiliadoId)
      .maybeSingle();

    if (!loja?.cdv_code) {
      return {
        sucesso: false,
        mensagem:
          "Peças USADA_CDV exigem que a loja possua Código CDV (Detran) cadastrado.",
      };
    }
  }

  // Trata upload de foto da peça (Storage fotos-pecas) ou URL HTTPS informada
  let urlFotoFinal: string | null = null;
  const arquivoFoto = dadosFormulario.get("fotoArquivo");
  if (arquivoFoto instanceof File && arquivoFoto.size > 0) {
    const upload = await enviarArquivoParaStorageAdmin(
      arquivoFoto,
      "fotos-pecas",
      dados.afiliadoId,
      "IMAGEM"
    );
    if (!upload.sucesso || !upload.urlPublica) {
      return {
        sucesso: false,
        mensagem:
          upload.erro ?? "Não foi possível salvar a foto da peça no Storage.",
      };
    }
    urlFotoFinal = upload.urlPublica;
  } else if (dados.fotoUrl.length > 0) {
    const checagemFoto = validarSintaxeUrlExternaSegura(dados.fotoUrl);
    if (!checagemFoto.valida) {
      return {
        sucesso: false,
        mensagem:
          checagemFoto.motivo ??
          "URL da foto inválida (somente links https:// são permitidos).",
      };
    }
    urlFotoFinal = dados.fotoUrl;
  }

  const payload = {
    supplier_id: dados.afiliadoId,
    external_sku: dados.skuExterno.length > 0 ? dados.skuExterno : null,
    name: dados.nome,
    oem_code: dados.codigoOem.length > 0 ? dados.codigoOem : null,
    car_brand: dados.marcaCarro.length > 0 ? dados.marcaCarro : null,
    condition: dados.condicao,
    price_cents: precoCentavos,
    delivery_minutes: dados.prazoEntregaMinutos,
    in_stock: true,
    ...(urlFotoFinal ? { image_url: urlFotoFinal } : {}),
  };

  const operacao = payload.external_sku
    ? clienteSupabase
        .from("parts_catalog")
        .upsert(payload, { onConflict: "supplier_id,external_sku" })
    : clienteSupabase.from("parts_catalog").insert(payload);

  const { error } = await operacao;
  if (error) {
    return {
      sucesso: false,
      mensagem: "Erro ao salvar peça no catálogo. Verifique se a migração 0002 foi aplicada.",
    };
  }

  revalidatePath("/admin/estoque");
  return { sucesso: true, mensagem: `Peça "${dados.nome}" salva no estoque!` };
}

export async function alternarDisponibilidadePecaAdmin(
  dadosFormulario: FormData
): Promise<void> {
  const permissao = await verificarPermissaoAdminServidor(
    "gerenciar_lojas_estoque"
  );
  if (!permissao.permitido) return;

  const pecaId = String(dadosFormulario.get("pecaId") ?? "");
  const proximoEmEstoque = String(dadosFormulario.get("proximoEmEstoque")) === "true";
  if (!z.string().uuid().safeParse(pecaId).success) return;

  const clienteSupabase = await criarClienteSupabaseServidor();
  await clienteSupabase
    .from("parts_catalog")
    .update({ in_stock: proximoEmEstoque })
    .eq("id", pecaId);

  revalidatePath("/admin/estoque");
}

export async function salvarIntegracaoApiAdmin(
  _estadoAnterior: ResultadoIntegracaoAdmin | null,
  dadosFormulario: FormData
): Promise<ResultadoIntegracaoAdmin> {
  const permissao = await verificarPermissaoAdminServidor(
    "gerenciar_lojas_estoque"
  );
  if (!permissao.permitido) {
    return { sucesso: false, mensagem: permissao.mensagem };
  }

  const validacao = esquemaConfigIntegracao.safeParse({
    afiliadoId: String(dadosFormulario.get("afiliadoId") ?? ""),
    provedor: String(dadosFormulario.get("provedor") ?? "API_PROPRIA_JSON"),
    modoSincronizacao: String(
      dadosFormulario.get("modoSincronizacao") ?? "PUSH_PEDEPECA"
    ),
    endpointUrl: String(dadosFormulario.get("endpointUrl") ?? ""),
    tipoAutenticacao: String(dadosFormulario.get("tipoAutenticacao") ?? "BEARER"),
    nomeCabecalhoAuth: String(
      dadosFormulario.get("nomeCabecalhoAuth") ?? "Authorization"
    ),
    segredoApi: String(dadosFormulario.get("segredoApi") ?? ""),
    intervaloMinutos: dadosFormulario.get("intervaloMinutos") ?? 60,
  });

  if (!validacao.success) {
    return {
      sucesso: false,
      mensagem:
        validacao.error.issues[0]?.message ?? "Configuração de API inválida.",
    };
  }

  const dados = validacao.data;

  // Se modo envolve Pull externo, URL HTTPS segura é obrigatória
  if (
    (dados.modoSincronizacao === "PULL_EXTERNO" ||
      dados.modoSincronizacao === "HIBRIDO") &&
    dados.endpointUrl.length === 0
  ) {
    return {
      sucesso: false,
      mensagem:
        "Informe a URL HTTPS da API externa para sincronização Pull/Híbrida.",
    };
  }

  if (dados.endpointUrl.length > 0) {
    const checagemUrl = validarSintaxeUrlExternaSegura(dados.endpointUrl);
    if (!checagemUrl.valida) {
      return {
        sucesso: false,
        mensagem: checagemUrl.motivo ?? "URL da API rejeitada por segurança.",
      };
    }
  }

  const clienteSupabase = await criarClienteSupabaseServidor();

  // Mantém segredo criptografado anterior se o admin deixou o campo em branco na edição
  let segredoCriptografado: string | undefined;
  if (dados.segredoApi.length > 0) {
    try {
      segredoCriptografado = criptografarSegredoApi(dados.segredoApi);
    } catch (erro) {
      return {
        sucesso: false,
        mensagem:
          erro instanceof Error
            ? erro.message
            : "Falha ao criptografar credencial da API.",
      };
    }
  }

  const dadosBanco: Record<string, unknown> = {
    supplier_id: dados.afiliadoId,
    provider: dados.provedor,
    sync_mode: dados.modoSincronizacao,
    endpoint_url: dados.endpointUrl.length > 0 ? dados.endpointUrl : null,
    auth_type: dados.tipoAutenticacao,
    auth_header_name: dados.nomeCabecalhoAuth || "Authorization",
    sync_interval_minutes: dados.intervaloMinutos,
    is_active: true,
  };

  if (dados.tipoAutenticacao === "NONE") {
    dadosBanco.encrypted_secret = null;
  } else if (segredoCriptografado !== undefined) {
    dadosBanco.encrypted_secret = segredoCriptografado;
  }

  const { error } = await clienteSupabase
    .from("supplier_api_integrations")
    .upsert(dadosBanco, { onConflict: "supplier_id" });

  if (error) {
    return {
      sucesso: false,
      mensagem:
        "Não foi possível salvar a integração. Confirme se a migração 0002_estoque_e_integracoes_api.sql foi executada no Supabase.",
    };
  }

  revalidatePath("/admin/integracoes");
  return {
    sucesso: true,
    mensagem:
      "Configuração de API salva com segurança (credencial protegida com AES-256-GCM).",
  };
}

export async function gerarChavePushAfiliadoAdmin(
  _estadoAnterior: ResultadoIntegracaoAdmin | null,
  dadosFormulario: FormData
): Promise<ResultadoIntegracaoAdmin> {
  const permissao = await verificarPermissaoAdminServidor(
    "gerenciar_lojas_estoque"
  );
  if (!permissao.permitido) {
    return { sucesso: false, mensagem: permissao.mensagem };
  }

  const afiliadoId = String(dadosFormulario.get("afiliadoId") ?? "");
  if (!z.string().uuid().safeParse(afiliadoId).success) {
    return { sucesso: false, mensagem: "Afiliado inválido." };
  }

  const { chaveCompletaExibirUmaVez, hashSha256, prefixoExibicao } =
    gerarChaveEntradaEstoque();

  const clienteSupabase = await criarClienteSupabaseServidor();
  const { error } = await clienteSupabase
    .from("supplier_api_integrations")
    .upsert(
      {
        supplier_id: afiliadoId,
        inbound_key_hash: hashSha256,
        inbound_key_prefix: prefixoExibicao,
        is_active: true,
      },
      { onConflict: "supplier_id" }
    );

  if (error) {
    return {
      sucesso: false,
      mensagem:
        "Erro ao gerar chave de API. Confirme se a migração 0002 foi aplicada no Supabase.",
    };
  }

  revalidatePath("/admin/integracoes");
  return {
    sucesso: true,
    chaveGeradaUmaVez: chaveCompletaExibirUmaVez,
    mensagem:
      "Chave de API gerada! Copie e entregue ao comerciante agora — por segurança ela não será exibida novamente.",
  };
}

export async function testarConexaoApiExternaAdmin(
  dadosFormulario: FormData
): Promise<void> {
  const permissao = await verificarPermissaoAdminServidor(
    "gerenciar_lojas_estoque"
  );
  if (!permissao.permitido) return;

  const integracaoId = String(dadosFormulario.get("integracaoId") ?? "");
  if (!z.string().uuid().safeParse(integracaoId).success) return;

  const clienteSupabase = await criarClienteSupabaseServidor();
  const { data: integracao } = await clienteSupabase
    .from("supplier_api_integrations")
    .select("id, endpoint_url, auth_type, auth_header_name, encrypted_secret")
    .eq("id", integracaoId)
    .maybeSingle();

  if (!integracao) return;

  const registrarResultado = async (status: "SUCESSO" | "ERRO", mensagem: string) => {
    await clienteSupabase
      .from("supplier_api_integrations")
      .update({
        last_sync_at: new Date().toISOString(),
        last_sync_status: status,
        last_sync_message: mensagem.slice(0, 240),
      })
      .eq("id", integracao.id);
    revalidatePath("/admin/integracoes");
  };

  if (!integracao.endpoint_url) {
    await registrarResultado("ERRO", "Nenhuma URL externa cadastrada para testar.");
    return;
  }

  const checagemSsrf = await validarUrlExternaContraSsrf(integracao.endpoint_url);
  if (!checagemSsrf.valida || !checagemSsrf.url) {
    await registrarResultado(
      "ERRO",
      checagemSsrf.motivo ?? "Endpoint bloqueado pela proteção SSRF."
    );
    return;
  }

  const cabecalhos: Record<string, string> = {
    Accept: "application/json, text/csv;q=0.9, */*;q=0.5",
    "User-Agent": "PedePeca-Integrador/1.0",
  };

  if (integracao.auth_type !== "NONE" && integracao.encrypted_secret) {
    try {
      const segredoPlano = descriptografarSegredoApi(integracao.encrypted_secret);
      const nomeHeader = integracao.auth_header_name || "Authorization";
      if (integracao.auth_type === "BEARER") {
        cabecalhos[nomeHeader] = `Bearer ${segredoPlano}`;
      } else if (integracao.auth_type === "BASIC") {
        cabecalhos[nomeHeader] = `Basic ${Buffer.from(segredoPlano).toString("base64")}`;
      } else {
        cabecalhos[nomeHeader] = segredoPlano;
      }
    } catch {
      await registrarResultado(
        "ERRO",
        "Falha ao descriptografar credencial salva. Reinforme o token da API."
      );
      return;
    }
  }

  const controlador = new AbortController();
  const temporizador = setTimeout(() => controlador.abort(), 8000);
  try {
    const resposta = await fetch(checagemSsrf.url.toString(), {
      method: "GET",
      headers: cabecalhos,
      redirect: "error",
      signal: controlador.signal,
    });

    const tipoConteudo = resposta.headers.get("content-type") ?? "desconhecido";
    if (resposta.ok) {
      await registrarResultado(
        "SUCESSO",
        `HTTP ${resposta.status} OK (${tipoConteudo.split(";")[0]})`
      );
    } else {
      await registrarResultado(
        "ERRO",
        `Endpoint respondeu HTTP ${resposta.status} (${tipoConteudo.split(";")[0]})`
      );
    }
  } catch {
    await registrarResultado(
      "ERRO",
      "Falha de conexão, timeout (8s) ou redirecionamento bloqueado."
    );
  } finally {
    clearTimeout(temporizador);
  }
}
