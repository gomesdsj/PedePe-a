-- ============================================================================
-- Migração 0001 — Schema Inicial Blindado (Central de Autopeças via WhatsApp)
-- Banco: Supabase (PostgreSQL)
-- Segurança: RLS ativo em TODAS as tabelas + Idempotência de Webhook + Admin Allowlist
-- ============================================================================

-- Extensões necessárias
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- ----------------------------------------------------------------------------
-- Função utilitária para atualizar updated_at automaticamente
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 0. Administradores autorizados do painel /admin (ligados ao Supabase Auth)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_users (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Função auxiliar segura para políticas RLS do painel /admin
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_users
    WHERE user_id = auth.uid()
  );
$$;

-- ----------------------------------------------------------------------------
-- 1. Oficinas / Mecânicos
-- Telefones sempre normalizados em E.164 sem máscara (ex.: 5511999998888)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.workshops (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  phone TEXT UNIQUE NOT NULL CHECK (phone ~ '^[0-9]{10,15}$'),
  city TEXT NOT NULL,
  region TEXT,
  address TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 2. Afiliados (Autopeças e Desmanches Credenciados / CDVs)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.suppliers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  phone TEXT UNIQUE NOT NULL CHECK (phone ~ '^[0-9]{10,15}$'),
  city TEXT NOT NULL,
  region TEXT,
  brands TEXT[] NOT NULL DEFAULT ARRAY['TODAS'],
  part_types TEXT[] NOT NULL DEFAULT ARRAY['NOVA_ORIGINAL', 'PARALELA'],
  specialties TEXT[] NOT NULL DEFAULT ARRAY['GERAL'],
  cdv_code TEXT,
  pix_key TEXT,
  avg_response_minutes INT NOT NULL DEFAULT 10 CHECK (avg_response_minutes >= 0),
  rating NUMERIC(2,1) NOT NULL DEFAULT 5.0 CHECK (rating >= 0 AND rating <= 5.0),
  plan_status TEXT NOT NULL DEFAULT 'TRIAL'
    CHECK (plan_status IN ('TRIAL', 'ACTIVE', 'PAUSED', 'CANCELED')),
  trial_ends_at TIMESTAMPTZ DEFAULT (now() + INTERVAL '60 days'),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 3. Catálogo de Peças (Estoque Cadastrado / Cache Rápido)
-- Dinheiro sempre em centavos (price_cents) e prazo em minutos (delivery_minutes)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.parts_catalog (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  supplier_id UUID NOT NULL REFERENCES public.suppliers(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  oem_code TEXT,
  car_brand TEXT,
  condition TEXT NOT NULL CHECK (condition IN ('NOVA_ORIGINAL', 'PARALELA', 'USADA_CDV')),
  price_cents INT NOT NULL CHECK (price_cents > 0),
  delivery_minutes INT NOT NULL CHECK (delivery_minutes >= 0),
  in_stock BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 4. Pedidos de Cotação
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.quote_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workshop_id UUID NOT NULL REFERENCES public.workshops(id) ON DELETE RESTRICT,
  part_description TEXT NOT NULL,
  car_brand TEXT,
  desired_condition TEXT NOT NULL DEFAULT 'QUALQUER'
    CHECK (desired_condition IN ('QUALQUER', 'NOVA_OU_PARALELA', 'NOVA_ORIGINAL', 'PARALELA', 'USADA_CDV')),
  status TEXT NOT NULL DEFAULT 'WAITING_OFFERS'
    CHECK (status IN ('WAITING_OFFERS', 'SENT_TOP3', 'CLOSED', 'EXPIRED', 'CANCELED')),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + INTERVAL '15 minutes'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 5. Disparos de Cotação para Afiliados (Rastreio de Score, SLA e Resposta)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.quote_dispatches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_request_id UUID NOT NULL REFERENCES public.quote_requests(id) ON DELETE CASCADE,
  supplier_id UUID NOT NULL REFERENCES public.suppliers(id) ON DELETE CASCADE,
  match_score INT NOT NULL DEFAULT 0 CHECK (match_score >= 0 AND match_score <= 100),
  status TEXT NOT NULL DEFAULT 'SENT'
    CHECK (status IN ('SENT', 'REPLIED', 'DECLINED', 'TIMED_OUT')),
  sent_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  replied_at TIMESTAMPTZ,
  UNIQUE (quote_request_id, supplier_id)
);

-- ----------------------------------------------------------------------------
-- 6. Ofertas Recebidas dos Afiliados
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.quote_offers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_request_id UUID NOT NULL REFERENCES public.quote_requests(id) ON DELETE CASCADE,
  supplier_id UUID NOT NULL REFERENCES public.suppliers(id) ON DELETE RESTRICT,
  condition TEXT NOT NULL CHECK (condition IN ('NOVA_ORIGINAL', 'PARALELA', 'USADA_CDV')),
  price_cents INT NOT NULL CHECK (price_cents > 0),
  delivery_minutes INT NOT NULL CHECK (delivery_minutes >= 0),
  rank_position INT CHECK (rank_position IS NULL OR rank_position > 0),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (quote_request_id, supplier_id, condition)
);

-- ----------------------------------------------------------------------------
-- 7. Pedidos Confirmados
-- price_cents congelado no pedido para preservar histórico financeiro
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.orders (
  id SERIAL PRIMARY KEY,
  quote_request_id UUID NOT NULL REFERENCES public.quote_requests(id) ON DELETE RESTRICT,
  quote_offer_id UUID NOT NULL REFERENCES public.quote_offers(id) ON DELETE RESTRICT,
  workshop_id UUID NOT NULL REFERENCES public.workshops(id) ON DELETE RESTRICT,
  supplier_id UUID NOT NULL REFERENCES public.suppliers(id) ON DELETE RESTRICT,
  price_cents INT NOT NULL CHECK (price_cents > 0),
  payment_method TEXT NOT NULL CHECK (payment_method IN ('PIX_LOJA', 'NA_ENTREGA', 'FATURADO')),
  status TEXT NOT NULL DEFAULT 'CONFIRMED'
    CHECK (status IN ('CONFIRMED', 'DISPATCHED', 'DELIVERED', 'CANCELED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 8. Sessões do WhatsApp (Máquina de Estados)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.whatsapp_sessions (
  phone TEXT PRIMARY KEY CHECK (phone ~ '^[0-9]{10,15}$'),
  role TEXT NOT NULL CHECK (role IN ('WORKSHOP', 'SUPPLIER')),
  current_step TEXT NOT NULL DEFAULT 'IDLE',
  context JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 9. Idempotência de Webhooks da Meta (Evita processar o mesmo wamid 2x)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.processed_webhook_events (
  wamid TEXT PRIMARY KEY,
  source TEXT NOT NULL DEFAULT 'meta_whatsapp',
  processed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- Triggers de updated_at
-- ============================================================================
DROP TRIGGER IF EXISTS trg_workshops_updated_at ON public.workshops;
CREATE TRIGGER trg_workshops_updated_at
  BEFORE UPDATE ON public.workshops
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_suppliers_updated_at ON public.suppliers;
CREATE TRIGGER trg_suppliers_updated_at
  BEFORE UPDATE ON public.suppliers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_parts_catalog_updated_at ON public.parts_catalog;
CREATE TRIGGER trg_parts_catalog_updated_at
  BEFORE UPDATE ON public.parts_catalog
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_quote_requests_updated_at ON public.quote_requests;
CREATE TRIGGER trg_quote_requests_updated_at
  BEFORE UPDATE ON public.quote_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_orders_updated_at ON public.orders;
CREATE TRIGGER trg_orders_updated_at
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_whatsapp_sessions_updated_at ON public.whatsapp_sessions;
CREATE TRIGGER trg_whatsapp_sessions_updated_at
  BEFORE UPDATE ON public.whatsapp_sessions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- Índices de Performance (Busca de Peças, Roteamento e Timeout)
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_suppliers_city_active
  ON public.suppliers (lower(city), is_active);

CREATE INDEX IF NOT EXISTS idx_suppliers_brands_gin
  ON public.suppliers USING GIN (brands);

CREATE INDEX IF NOT EXISTS idx_suppliers_part_types_gin
  ON public.suppliers USING GIN (part_types);

CREATE INDEX IF NOT EXISTS idx_suppliers_specialties_gin
  ON public.suppliers USING GIN (specialties);

CREATE INDEX IF NOT EXISTS idx_parts_catalog_name_trgm
  ON public.parts_catalog USING GIN (name gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_parts_catalog_oem_code
  ON public.parts_catalog (lower(oem_code))
  WHERE oem_code IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_parts_catalog_in_stock
  ON public.parts_catalog (supplier_id, in_stock)
  WHERE in_stock = true;

CREATE INDEX IF NOT EXISTS idx_quote_requests_status_expires
  ON public.quote_requests (status, expires_at);

CREATE INDEX IF NOT EXISTS idx_quote_dispatches_supplier_status
  ON public.quote_dispatches (supplier_id, status, sent_at DESC);

CREATE INDEX IF NOT EXISTS idx_quote_offers_request
  ON public.quote_offers (quote_request_id);

CREATE INDEX IF NOT EXISTS idx_orders_created_at
  ON public.orders (created_at DESC);

-- ============================================================================
-- Segurança: Row Level Security (RLS) em TODAS as Tabelas
-- Regra:
--   - Acesso anônimo (anon) totalmente bloqueado por padrão.
--   - Backend Next.js (Webhook/Cron) usa SUPABASE_SERVICE_ROLE_KEY no servidor.
--   - Painel /admin usa Supabase Auth e só libera se o usuário estiver em admin_users.
-- ============================================================================
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workshops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.parts_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quote_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quote_dispatches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quote_offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.processed_webhook_events ENABLE ROW LEVEL SECURITY;

-- Políticas de leitura/escrita restritas a administradores autenticados
CREATE POLICY "admin_read_self" ON public.admin_users
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "admin_all_workshops" ON public.workshops
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "admin_all_suppliers" ON public.suppliers
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "admin_all_parts_catalog" ON public.parts_catalog
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "admin_all_quote_requests" ON public.quote_requests
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "admin_all_quote_dispatches" ON public.quote_dispatches
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "admin_all_quote_offers" ON public.quote_offers
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "admin_all_orders" ON public.orders
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "admin_read_sessions" ON public.whatsapp_sessions
  FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE POLICY "admin_read_webhook_events" ON public.processed_webhook_events
  FOR SELECT TO authenticated
  USING (public.is_admin());
