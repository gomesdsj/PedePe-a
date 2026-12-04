-- ============================================================================
-- Migração 0004 — Etapas Visuais Ajustáveis do Bot do Lojista (JSONB)
-- Banco: Supabase (PostgreSQL)
-- Compatível com a migração 0003 (apenas adiciona a coluna flow_steps)
-- ============================================================================

ALTER TABLE public.supplier_message_flows
  ADD COLUMN IF NOT EXISTS flow_steps JSONB;
