-- ============================================================================
-- Migração 0005 — Histórico Completo de Conversas e Controle Bot vs. Atendente
-- Banco: Supabase (PostgreSQL)
-- Segurança: RLS ativo restrito a administradores autenticados
-- ============================================================================

-- 1. Controle de intervenção humana na sessão do WhatsApp
ALTER TABLE public.whatsapp_sessions
  ADD COLUMN IF NOT EXISTS bot_paused BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS assigned_admin_email TEXT,
  ADD COLUMN IF NOT EXISTS last_message_preview TEXT;

-- 2. Histórico cronológico de todas as mensagens (Usuário, Bot, Atendente e Sistema)
CREATE TABLE IF NOT EXISTS public.whatsapp_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phone TEXT NOT NULL CHECK (phone ~ '^[0-9]{10,15}$'),
  sender_type TEXT NOT NULL CHECK (sender_type IN ('USUARIO', 'BOT', 'ATENDENTE', 'SISTEMA')),
  sender_label TEXT NOT NULL,
  body TEXT NOT NULL,
  interactive_buttons JSONB,
  quote_request_id UUID REFERENCES public.quote_requests(id) ON DELETE SET NULL,
  delivery_status TEXT NOT NULL DEFAULT 'REGISTRADA'
    CHECK (delivery_status IN ('REGISTRADA', 'ENVIADA_META', 'ENTREGUE', 'FALHA')),
  wamid TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_whatsapp_messages_phone_created
  ON public.whatsapp_messages (phone, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_whatsapp_messages_quote_request
  ON public.whatsapp_messages (quote_request_id)
  WHERE quote_request_id IS NOT NULL;

ALTER TABLE public.whatsapp_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admin_all_whatsapp_messages" ON public.whatsapp_messages
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Permite ao admin atualizar bot_paused/assigned_admin_email na sessão
CREATE POLICY "admin_update_sessions" ON public.whatsapp_sessions
  FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());
