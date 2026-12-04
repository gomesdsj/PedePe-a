-- ============================================================================
-- Migração 0011 — Múltiplos Fluxos em Cards, Vínculo de Linha WhatsApp e Modo IA
-- Banco: Supabase (PostgreSQL)
-- Segurança: preserva RLS granular RBAC (editar_fluxo_bot) da migração 0009
-- ============================================================================

-- 1. Permite cadastrar vários fluxos independentes (inclusive sem loja prévia)
ALTER TABLE public.supplier_message_flows
  DROP CONSTRAINT IF EXISTS supplier_message_flows_supplier_id_key;

ALTER TABLE public.supplier_message_flows
  ALTER COLUMN supplier_id DROP NOT NULL;

-- 2. Colunas de vínculo de linha WhatsApp e modo de validação com IA
ALTER TABLE public.supplier_message_flows
  ADD COLUMN IF NOT EXISTS whatsapp_line_key TEXT NOT NULL DEFAULT 'TODAS'
    CHECK (whatsapp_line_key IN ('TODAS', 'BAILEYS_LOCAL', 'META:TESTE_META', 'META:PRODUCAO')),
  ADD COLUMN IF NOT EXISTS whatsapp_line_label TEXT NOT NULL DEFAULT 'Todas as linhas conectadas',
  ADD COLUMN IF NOT EXISTS ai_mode TEXT NOT NULL DEFAULT 'FLUXO_COM_IA'
    CHECK (ai_mode IN ('FLUXO_VISUAL', 'FLUXO_COM_IA', 'IA_COMPLETA')),
  ADD COLUMN IF NOT EXISTS ai_instructions TEXT,
  ADD COLUMN IF NOT EXISTS use_built_in_ai_test BOOLEAN NOT NULL DEFAULT true;

-- 3. Índice para localizar rapidamente o fluxo ativo da linha que recebeu a mensagem
CREATE INDEX IF NOT EXISTS idx_supplier_message_flows_line_active
  ON public.supplier_message_flows (whatsapp_line_key, is_active, updated_at DESC);
