import { NextResponse } from "next/server";
import { z } from "zod";
import { criarClienteSupabaseAdministrador } from "@/lib/supabase/clienteAdministrador";
import { gerarHashChaveApi } from "@/lib/seguranca/criptografiaSegredos";
import { validarSintaxeUrlExternaSegura } from "@/lib/seguranca/protecaoSsrf";

const esquemaItemEstoquePush = z.object({
  skuExterno: z.string().trim().min(1, "skuExterno é obrigatório").max(80),
  nome: z.string().trim().min(2).max(180),
  codigoOem: z.string().trim().max(80).optional().nullable(),
  marcaCarro: z.string().trim().max(60).optional().nullable(),
  condicao: z.enum(["NOVA_ORIGINAL", "PARALELA", "USADA_CDV"]),
  precoCentavos: z.number().int().positive("precoCentavos deve ser inteiro > 0"),
  prazoEntregaMinutos: z.number().int().min(0).max(43200).default(60),
  emEstoque: z.boolean().default(true),
  fotoUrl: z
    .string()
    .trim()
    .max(500)
    .refine(
      (valor) => validarSintaxeUrlExternaSegura(valor).valida,
      "fotoUrl deve ser uma URL HTTPS externa válida."
    )
    .optional()
    .nullable(),
});

const esquemaLotePush = z.object({
  pecas: z
    .array(esquemaItemEstoquePush)
    .min(1, "Envie ao menos 1 peça.")
    .max(500, "Máximo de 500 peças por requisição."),
});

async function autenticarAfiliadoPorBearer(requisicao: Request) {
  const cabecalhoAuth = requisicao.headers.get("authorization") ?? "";
  if (!cabecalhoAuth.startsWith("Bearer ")) {
    return null;
  }

  const chaveBruta = cabecalhoAuth.slice(7).trim();
  if (!chaveBruta.startsWith("pp_live_") || chaveBruta.length < 24) {
    return null;
  }

  const hashInformado = gerarHashChaveApi(chaveBruta);
  const clienteAdmin = criarClienteSupabaseAdministrador();

  const { data: integracao } = await clienteAdmin
    .from("supplier_api_integrations")
    .select(
      "id, supplier_id, is_active, suppliers ( id, name, city, cdv_code, is_active )"
    )
    .eq("inbound_key_hash", hashInformado)
    .eq("is_active", true)
    .maybeSingle();

  if (!integracao) {
    return null;
  }

  const lojaRelacionada = Array.isArray(integracao.suppliers)
    ? integracao.suppliers[0]
    : integracao.suppliers;

  if (!lojaRelacionada || !lojaRelacionada.is_active) {
    return null;
  }

  return {
    integracaoId: integracao.id,
    afiliadoId: integracao.supplier_id,
    nomeLoja: lojaRelacionada.name as string,
    cidade: lojaRelacionada.city as string,
    codigoCdv: (lojaRelacionada.cdv_code as string | null) ?? null,
  };
}

/**
 * GET /api/integracoes/estoque
 * Valida se a chave de API do comerciante está ativa e autenticada.
 */
export async function GET(requisicao: Request) {
  const afiliado = await autenticarAfiliadoPorBearer(requisicao);
  if (!afiliado) {
    return NextResponse.json(
      { erro: "Chave de API ausente, inválida ou desativada." },
      { status: 401 }
    );
  }

  return NextResponse.json({
    status: "conectado",
    loja: afiliado.nomeLoja,
    cidade: afiliado.cidade,
    possuiCredenciamentoCdv: Boolean(afiliado.codigoCdv),
  });
}

/**
 * POST /api/integracoes/estoque
 * Endpoint oficial para ERPs e sistemas de autopeças/CDVs sincronizarem
 * seu estoque em lote diretamente no catálogo do PedePeça (upsert por skuExterno).
 */
export async function POST(requisicao: Request) {
  const afiliado = await autenticarAfiliadoPorBearer(requisicao);
  if (!afiliado) {
    return NextResponse.json(
      { erro: "Chave de API ausente, inválida ou desativada." },
      { status: 401 }
    );
  }

  const corpoTexto = await requisicao.text();
  if (Buffer.byteLength(corpoTexto, "utf8") > 2 * 1024 * 1024) {
    return NextResponse.json(
      { erro: "Payload excede o limite máximo de 2 MB." },
      { status: 413 }
    );
  }

  let corpoJson: unknown;
  try {
    corpoJson = JSON.parse(corpoTexto);
  } catch {
    return NextResponse.json(
      { erro: "Corpo JSON inválido." },
      { status: 400 }
    );
  }

  const validacao = esquemaLotePush.safeParse(corpoJson);
  if (!validacao.success) {
    return NextResponse.json(
      {
        erro: "Payload inválido.",
        detalhes: validacao.error.issues.slice(0, 5).map((i) => ({
          campo: i.path.join("."),
          mensagem: i.message,
        })),
      },
      { status: 400 }
    );
  }

  const { pecas } = validacao.data;

  // Compliance CDV (Lei 12.977/2014)
  if (pecas.some((p) => p.condicao === "USADA_CDV") && !afiliado.codigoCdv) {
    return NextResponse.json(
      {
        erro: "Loja sem código CDV credenciado não pode enviar peças com condição USADA_CDV.",
      },
      { status: 422 }
    );
  }

  const clienteAdmin = criarClienteSupabaseAdministrador();
  // Deduplica SKUs repetidos no mesmo lote Push para evitar erro PostgreSQL 21000
  const mapaUnicoSku = new Map<string, (typeof pecas)[number]>();
  for (const peca of pecas) {
    mapaUnicoSku.set(peca.skuExterno, peca);
  }

  const registros = Array.from(mapaUnicoSku.values()).map((peca) => ({
    supplier_id: afiliado.afiliadoId,
    external_sku: peca.skuExterno,
    name: peca.nome,
    oem_code: peca.codigoOem ?? null,
    car_brand: peca.marcaCarro ?? null,
    condition: peca.condicao,
    price_cents: peca.precoCentavos,
    delivery_minutes: peca.prazoEntregaMinutos,
    in_stock: peca.emEstoque,
    ...(peca.fotoUrl ? { image_url: peca.fotoUrl } : {}),
  }));

  const { error } = await clienteAdmin
    .from("parts_catalog")
    .upsert(registros, { onConflict: "supplier_id,external_sku" });

  if (error) {
    await clienteAdmin
      .from("supplier_api_integrations")
      .update({
        last_sync_at: new Date().toISOString(),
        last_sync_status: "ERRO",
        last_sync_message: "Erro ao gravar lote enviado via API Push.",
      })
      .eq("id", afiliado.integracaoId);

    return NextResponse.json(
      { erro: "Erro interno ao atualizar catálogo de peças." },
      { status: 500 }
    );
  }

  await clienteAdmin
    .from("supplier_api_integrations")
    .update({
      last_sync_at: new Date().toISOString(),
      last_sync_status: "SUCESSO",
      last_sync_message: `${registros.length} peça(s) sincronizada(s) via API Push.`,
    })
    .eq("id", afiliado.integracaoId);

  return NextResponse.json({
    sucesso: true,
    loja: afiliado.nomeLoja,
    totalSincronizadas: registros.length,
  });
}
