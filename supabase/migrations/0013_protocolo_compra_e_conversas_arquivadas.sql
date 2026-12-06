-- ============================================================================
-- Migração 0013 — Encerramento de Atendimentos, Arquivo e Protocolo de Compra
-- Banco: Supabase (PostgreSQL)
-- Segurança: RLS granular RBAC (atender_whatsapp) + histórico imutável
-- ============================================================================

-- 1. Arquivo definitivo de conversas encerradas e protocolos
CREATE TABLE IF NOT EXISTS public.archived_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phone TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  customer_role TEXT NOT NULL DEFAULT 'OFICINA'
    CHECK (customer_role IN ('OFICINA', 'LOJISTA')),
  customer_city TEXT,
  protocol_number TEXT UNIQUE,
  queue_id UUID REFERENCES public.service_queues(id) ON DELETE SET NULL,
  queue_name TEXT,
  closed_by_email TEXT NOT NULL,
  closure_reason TEXT NOT NULL DEFAULT 'COMPRA_CONCLUIDA'
    CHECK (closure_reason IN (
      'COMPRA_CONCLUIDA',
      'COTACAO_ENVIADA',
      'SEM_ESTOQUE',
      'DUVIDA_RESOLVIDA',
      'DESISTENCIA'
    )),
  closure_notes TEXT,
  purchase_started_at TIMESTAMPTZ,
  started_at TIMESTAMPTZ,
  closed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  total_messages INT NOT NULL DEFAULT 0 CHECK (total_messages >= 0),
  last_message_preview TEXT,
  messages_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_archived_conversations_closed_at
  ON public.archived_conversations (closed_at DESC);

CREATE INDEX IF NOT EXISTS idx_archived_conversations_phone
  ON public.archived_conversations (phone, closed_at DESC);

CREATE INDEX IF NOT EXISTS idx_archived_conversations_protocol
  ON public.archived_conversations (protocol_number)
  WHERE protocol_number IS NOT NULL;

ALTER TABLE public.archived_conversations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_select_archived_conversations" ON public.archived_conversations;
DROP POLICY IF EXISTS "admin_write_archived_conversations" ON public.archived_conversations;

CREATE POLICY "admin_select_archived_conversations" ON public.archived_conversations
  FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE POLICY "admin_write_archived_conversations" ON public.archived_conversations
  FOR ALL TO authenticated
  USING (public.has_admin_permission('atender_whatsapp'))
  WITH CHECK (public.has_admin_permission('atender_whatsapp'));

-- 2. Evolução de public.whatsapp_sessions (status ABERTA/ENCERRADA + protocolo da compra)
ALTER TABLE public.whatsapp_sessions
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'ABERTA'
    CHECK (status IN ('ABERTA', 'ENCERRADA')),
  ADD COLUMN IF NOT EXISTS protocol_number TEXT,
  ADD COLUMN IF NOT EXISTS purchase_started_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_whatsapp_sessions_status
  ON public.whatsapp_sessions (status, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_whatsapp_sessions_protocol
  ON public.whatsapp_sessions (protocol_number)
  WHERE protocol_number IS NOT NULL;

-- 3. Vincula mensagens encerradas ao registro de arquivo (separa ciclos de conversa do mesmo telefone)
ALTER TABLE public.whatsapp_messages
  ADD COLUMN IF NOT EXISTS archive_id UUID REFERENCES public.archived_conversations(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_whatsapp_messages_phone_active
  ON public.whatsapp_messages (phone, created_at DESC)
  WHERE archive_id IS NULL;
