-- ============================================================================
-- Migração 0002 — Importação de Estoque (SKU Externo) e Integrações de API
-- Banco: Supabase (PostgreSQL)
-- Segurança: RLS ativo + credenciais criptografadas (AES-256-GCM) + hash SHA-256
-- ============================================================================

-- 1. Adiciona sku_externo em parts_catalog para permitir upsert sem duplicar peças
ALTER TABLE public.parts_catalog
  ADD COLUMN IF NOT EXISTS external_sku TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS uq_parts_catalog_supplier_external_sku
  ON public.parts_catalog (supplier_id, external_sku)
  WHERE external_sku IS NOT NULL;

-- 2. Tabela de configurações de API de estoque por loja/CDV afiliado
CREATE TABLE IF NOT EXISTS public.supplier_api_integrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  supplier_id UUID UNIQUE NOT NULL REFERENCES public.suppliers(id) ON DELETE CASCADE,
  provider TEXT NOT NULL DEFAULT 'API_PROPRIA_JSON'
    CHECK (provider IN ('API_PROPRIA_JSON', 'BLING', 'TINY', 'OMIE', 'FEED_CSV_URL', 'WEBHOOK_ENTRADA')),
  sync_mode TEXT NOT NULL DEFAULT 'PUSH_PEDEPECA'
    CHECK (sync_mode IN ('PUSH_PEDEPECA', 'PULL_EXTERNO', 'HIBRIDO')),
  endpoint_url TEXT,
  auth_type TEXT NOT NULL DEFAULT 'BEARER'
    CHECK (auth_type IN ('NONE', 'BEARER', 'API_KEY_HEADER', 'BASIC')),
  auth_header_name TEXT NOT NULL DEFAULT 'Authorization',
  -- Segredo da API externa criptografado em repouso (AES-256-GCM) pelo servidor
  encrypted_secret TEXT,
  -- Chave gerada pelo PedePeça para o ERP empurrar estoque (salva apenas em SHA-256)
  inbound_key_hash TEXT UNIQUE,
  inbound_key_prefix TEXT,
  sync_interval_minutes INT NOT NULL DEFAULT 60 CHECK (sync_interval_minutes >= 15),
  last_sync_at TIMESTAMPTZ,
  last_sync_status TEXT NOT NULL DEFAULT 'NUNCA_TESTADO'
    CHECK (last_sync_status IN ('NUNCA_TESTADO', 'SUCESSO', 'ERRO')),
  last_sync_message TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_supplier_api_integrations_updated_at ON public.supplier_api_integrations;
CREATE TRIGGER trg_supplier_api_integrations_updated_at
  BEFORE UPDATE ON public.supplier_api_integrations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_supplier_api_integrations_active
  ON public.supplier_api_integrations (is_active, sync_mode);

-- 3. Row Level Security (RLS) restrito a administradores autenticados
ALTER TABLE public.supplier_api_integrations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admin_all_supplier_api_integrations" ON public.supplier_api_integrations
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());
