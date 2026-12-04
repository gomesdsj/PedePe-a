-- ============================================================================
-- Migração 0010 — ERP Completo de Peças Automotivas e Movimentações de Estoque
-- Banco: Supabase (PostgreSQL)
-- Segurança: RLS Granular RBAC (gerenciar_lojas_estoque) + Dinheiro em centavos
-- ============================================================================

-- 1. Evolução de public.parts_catalog com ficha técnica completa de ERP automotivo
ALTER TABLE public.parts_catalog
  ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'GERAL'
    CHECK (category IN (
      'MOTOR', 'FREIO', 'SUSPENSAO', 'LATARIA', 'ILUMINACAO',
      'ELETRICA', 'TRANSMISSAO', 'ARREFECIMENTO', 'ACABAMENTO', 'GERAL'
    )),
  ADD COLUMN IF NOT EXISTS vehicle_model TEXT,
  ADD COLUMN IF NOT EXISTS vehicle_year_from INT
    CHECK (vehicle_year_from IS NULL OR (vehicle_year_from >= 1950 AND vehicle_year_from <= 2035)),
  ADD COLUMN IF NOT EXISTS vehicle_year_to INT
    CHECK (vehicle_year_to IS NULL OR (vehicle_year_to >= 1950 AND vehicle_year_to <= 2035)),
  ADD COLUMN IF NOT EXISTS barcode_ean TEXT,
  ADD COLUMN IF NOT EXISTS ncm_code TEXT,
  ADD COLUMN IF NOT EXISTS location_bin TEXT,
  ADD COLUMN IF NOT EXISTS cost_cents INT NOT NULL DEFAULT 0 CHECK (cost_cents >= 0),
  ADD COLUMN IF NOT EXISTS stock_quantity INT NOT NULL DEFAULT 1 CHECK (stock_quantity >= 0),
  ADD COLUMN IF NOT EXISTS reserved_quantity INT NOT NULL DEFAULT 0 CHECK (reserved_quantity >= 0),
  ADD COLUMN IF NOT EXISTS min_stock_quantity INT NOT NULL DEFAULT 2 CHECK (min_stock_quantity >= 0),
  ADD COLUMN IF NOT EXISTS unit TEXT NOT NULL DEFAULT 'UN'
    CHECK (unit IN ('UN', 'PAR', 'KIT', 'JG', 'LT')),
  ADD COLUMN IF NOT EXISTS notes TEXT;

-- Índices para busca rápida do ERP e do motor de resposta automática do WhatsApp
CREATE INDEX IF NOT EXISTS idx_parts_catalog_category_stock
  ON public.parts_catalog (category, in_stock, stock_quantity);

CREATE INDEX IF NOT EXISTS idx_parts_catalog_vehicle_model_trgm
  ON public.parts_catalog USING gin (vehicle_model gin_trgm_ops)
  WHERE vehicle_model IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_parts_catalog_low_stock
  ON public.parts_catalog (supplier_id, stock_quantity, min_stock_quantity);

-- 2. Livro-Razão imutável de Movimentações de Estoque
CREATE TABLE IF NOT EXISTS public.stock_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  part_id UUID NOT NULL REFERENCES public.parts_catalog(id) ON DELETE CASCADE,
  supplier_id UUID NOT NULL REFERENCES public.suppliers(id) ON DELETE CASCADE,
  movement_type TEXT NOT NULL CHECK (movement_type IN (
    'ENTRADA_COMPRA',
    'SAIDA_VENDA',
    'RESERVA_PEDIDO',
    'LIBERACAO_RESERVA',
    'AJUSTE_POSITIVO',
    'AJUSTE_NEGATIVO',
    'DEVOLUCAO'
  )),
  quantity INT NOT NULL CHECK (quantity > 0),
  previous_quantity INT NOT NULL CHECK (previous_quantity >= 0),
  new_quantity INT NOT NULL CHECK (new_quantity >= 0),
  unit_cost_cents INT CHECK (unit_cost_cents IS NULL OR unit_cost_cents >= 0),
  unit_price_cents INT CHECK (unit_price_cents IS NULL OR unit_price_cents >= 0),
  reference_code TEXT,
  reason TEXT NOT NULL,
  created_by_email TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_stock_movements_part_created
  ON public.stock_movements (part_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_stock_movements_supplier_created
  ON public.stock_movements (supplier_id, created_at DESC);

ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_select_stock_movements" ON public.stock_movements;
DROP POLICY IF EXISTS "admin_write_stock_movements" ON public.stock_movements;

CREATE POLICY "admin_select_stock_movements" ON public.stock_movements
  FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE POLICY "admin_write_stock_movements" ON public.stock_movements
  FOR ALL TO authenticated
  USING (public.has_admin_permission('gerenciar_lojas_estoque'))
  WITH CHECK (public.has_admin_permission('gerenciar_lojas_estoque'));
