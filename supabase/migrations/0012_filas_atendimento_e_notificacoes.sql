-- ============================================================================
-- Migração 0012 — Filas de Atendimento (Múltiplos Usuários) e Notificações
-- Banco: Supabase (PostgreSQL)
-- Segurança: RLS por usuário em user_notifications + RBAC atender_whatsapp
-- ============================================================================

-- 1. Filas de Atendimento
CREATE TABLE IF NOT EXISTS public.service_queues (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  color TEXT NOT NULL DEFAULT 'LARANJA'
    CHECK (color IN ('LARANJA', 'AZUL', 'VERDE', 'ROXO', 'VERMELHO')),
  whatsapp_line_key TEXT NOT NULL DEFAULT 'TODAS'
    CHECK (whatsapp_line_key IN ('TODAS', 'BAILEYS_LOCAL', 'META:TESTE_META', 'META:PRODUCAO')),
  distribution_mode TEXT NOT NULL DEFAULT 'TODOS_DA_FILA'
    CHECK (distribution_mode IN ('TODOS_DA_FILA', 'RODIZIO')),
  is_default BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  last_assigned_index INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_service_queues_updated_at ON public.service_queues;
CREATE TRIGGER trg_service_queues_updated_at
  BEFORE UPDATE ON public.service_queues
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_service_queues_line_active
  ON public.service_queues (whatsapp_line_key, is_active, is_default DESC);

ALTER TABLE public.service_queues ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_select_service_queues" ON public.service_queues;
DROP POLICY IF EXISTS "admin_write_service_queues" ON public.service_queues;

CREATE POLICY "admin_select_service_queues" ON public.service_queues
  FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE POLICY "admin_write_service_queues" ON public.service_queues
  FOR ALL TO authenticated
  USING (public.has_admin_permission('atender_whatsapp'))
  WITH CHECK (public.has_admin_permission('atender_whatsapp'));

-- 2. Membros da Fila (permite múltiplos usuários por fila)
CREATE TABLE IF NOT EXISTS public.service_queue_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  queue_id UUID NOT NULL REFERENCES public.service_queues(id) ON DELETE CASCADE,
  admin_user_id UUID NOT NULL REFERENCES public.admin_users(user_id) ON DELETE CASCADE,
  admin_email TEXT NOT NULL,
  admin_name TEXT,
  notify_on_new_order BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (queue_id, admin_user_id)
);

CREATE INDEX IF NOT EXISTS idx_service_queue_members_queue
  ON public.service_queue_members (queue_id);

CREATE INDEX IF NOT EXISTS idx_service_queue_members_user
  ON public.service_queue_members (admin_user_id);

ALTER TABLE public.service_queue_members ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_select_service_queue_members" ON public.service_queue_members;
DROP POLICY IF EXISTS "admin_write_service_queue_members" ON public.service_queue_members;

CREATE POLICY "admin_select_service_queue_members" ON public.service_queue_members
  FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE POLICY "admin_write_service_queue_members" ON public.service_queue_members
  FOR ALL TO authenticated
  USING (public.has_admin_permission('atender_whatsapp'))
  WITH CHECK (public.has_admin_permission('atender_whatsapp'));

-- 3. Notificações em Tempo Real por Usuário Logado
CREATE TABLE IF NOT EXISTS public.user_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_user_id UUID NOT NULL REFERENCES public.admin_users(user_id) ON DELETE CASCADE,
  recipient_email TEXT NOT NULL,
  queue_id UUID REFERENCES public.service_queues(id) ON DELETE SET NULL,
  queue_name TEXT,
  phone TEXT,
  order_id UUID,
  notification_type TEXT NOT NULL DEFAULT 'NOVO_PEDIDO_FILA'
    CHECK (notification_type IN (
      'NOVO_PEDIDO_FILA',
      'NOVA_MENSAGEM_FILA',
      'TRANSBORDO_HUMANO',
      'TESTE_FILA'
    )),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  action_url TEXT NOT NULL DEFAULT '/admin',
  is_read BOOLEAN NOT NULL DEFAULT false,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_user_notifications_recipient_unread
  ON public.user_notifications (recipient_user_id, is_read, created_at DESC);

ALTER TABLE public.user_notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "user_select_own_notifications" ON public.user_notifications;
DROP POLICY IF EXISTS "user_update_own_notifications" ON public.user_notifications;
DROP POLICY IF EXISTS "user_delete_own_notifications" ON public.user_notifications;
DROP POLICY IF EXISTS "admin_insert_notifications" ON public.user_notifications;

CREATE POLICY "user_select_own_notifications" ON public.user_notifications
  FOR SELECT TO authenticated
  USING (recipient_user_id = auth.uid() AND public.is_admin());

CREATE POLICY "user_update_own_notifications" ON public.user_notifications
  FOR UPDATE TO authenticated
  USING (recipient_user_id = auth.uid() AND public.is_admin())
  WITH CHECK (recipient_user_id = auth.uid() AND public.is_admin());

CREATE POLICY "user_delete_own_notifications" ON public.user_notifications
  FOR DELETE TO authenticated
  USING (recipient_user_id = auth.uid() AND public.is_admin());

CREATE POLICY "admin_insert_notifications" ON public.user_notifications
  FOR INSERT TO authenticated
  WITH CHECK (public.has_admin_permission('atender_whatsapp'));

-- 4. Vincula sessões WhatsApp à Fila de Atendimento e ao Atendente Responsável
ALTER TABLE public.whatsapp_sessions
  ADD COLUMN IF NOT EXISTS queue_id UUID REFERENCES public.service_queues(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS assigned_admin_email TEXT;

CREATE INDEX IF NOT EXISTS idx_whatsapp_sessions_queue
  ON public.whatsapp_sessions (queue_id, updated_at DESC);

-- 5. Seed idempotente: cria a fila padrão inicial com os administradores ativos
DO $$
DECLARE
  v_queue_id UUID;
BEGIN
  SELECT id INTO v_queue_id FROM public.service_queues LIMIT 1;

  IF v_queue_id IS NULL THEN
    INSERT INTO public.service_queues (
      name,
      description,
      color,
      whatsapp_line_key,
      distribution_mode,
      is_default,
      is_active
    )
    VALUES (
      'Fila Principal — Pedidos e Balcão',
      'Fila padrão que recebe pedidos de peças e solicitações de atendimento vindas do WhatsApp.',
      'LARANJA',
      'TODAS',
      'TODOS_DA_FILA',
      true,
      true
    )
    RETURNING id INTO v_queue_id;

    INSERT INTO public.service_queue_members (
      queue_id,
      admin_user_id,
      admin_email,
      admin_name,
      notify_on_new_order
    )
    SELECT
      v_queue_id,
      au.user_id,
      au.email,
      COALESCE(au.full_name, split_part(au.email, '@', 1)),
      true
    FROM public.admin_users au
    WHERE COALESCE(au.is_active, true) = true
    ON CONFLICT (queue_id, admin_user_id) DO NOTHING;
  END IF;
END $$;
