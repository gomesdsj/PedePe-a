-- ============================================================================
-- Migração 0007 — Canais Oficiais WhatsApp Cloud API (Produção + Teste Meta)
-- Banco: Supabase (PostgreSQL)
-- Segurança: RLS ativo restrito a administradores + segredos AES-256-GCM
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.whatsapp_channels (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  environment TEXT NOT NULL UNIQUE CHECK (environment IN ('PRODUCAO', 'TESTE_META')),
  display_name TEXT NOT NULL,
  phone_display TEXT,
  phone_number_id TEXT NOT NULL,
  waba_id TEXT,
  graph_api_version TEXT NOT NULL DEFAULT 'v22.0',
  encrypted_access_token TEXT,
  encrypted_app_secret TEXT,
  webhook_verify_token TEXT NOT NULL,
  test_recipient_phones TEXT[] NOT NULL DEFAULT '{}',
  is_active BOOLEAN NOT NULL DEFAULT false,
  last_check_at TIMESTAMPTZ,
  last_check_status TEXT NOT NULL DEFAULT 'NAO_TESTADO'
    CHECK (last_check_status IN ('NAO_TESTADO', 'CONECTADO', 'ERRO')),
  last_check_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Índice para localizar rapidamente canal por phone_number_id no webhook da Meta
CREATE INDEX IF NOT EXISTS idx_whatsapp_channels_phone_number_id
  ON public.whatsapp_channels (phone_number_id);

-- Trigger de updated_at (reutiliza public.set_updated_at da migração 0001)
DROP TRIGGER IF EXISTS trg_whatsapp_channels_updated_at ON public.whatsapp_channels;
CREATE TRIGGER trg_whatsapp_channels_updated_at
  BEFORE UPDATE ON public.whatsapp_channels
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Segurança: Row Level Security (RLS) restrito exclusivamente a administradores autenticados
ALTER TABLE public.whatsapp_channels ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_all_whatsapp_channels" ON public.whatsapp_channels;
CREATE POLICY "admin_all_whatsapp_channels" ON public.whatsapp_channels
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());
