-- ============================================================================
-- Migração 0008 — Usuários e Permissões (RBAC), Mensagens Rápidas e Chatbot IA
-- Banco: Supabase (PostgreSQL)
-- Segurança: RLS ativo em TODAS as tabelas + API Key da IA em AES-256-GCM
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Evolução de public.admin_users (Perfis, Status Ativo e Permissões Extras)
-- ----------------------------------------------------------------------------
ALTER TABLE public.admin_users
  ADD COLUMN IF NOT EXISTS full_name TEXT,
  ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'SUPER_ADMIN'
    CHECK (role IN ('SUPER_ADMIN', 'GERENTE', 'ATENDENTE', 'ESTOQUE')),
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS custom_permissions JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

DROP TRIGGER IF EXISTS trg_admin_users_updated_at ON public.admin_users;
CREATE TRIGGER trg_admin_users_updated_at
  BEFORE UPDATE ON public.admin_users
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Atualiza is_admin() para exigir usuário ativo na tabela admin_users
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
      AND COALESCE(is_active, true) = true
  );
$$;

-- Permite que administradores ativos gerenciem registros de equipe
DROP POLICY IF EXISTS "admin_manage_admin_users" ON public.admin_users;
CREATE POLICY "admin_manage_admin_users" ON public.admin_users
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- 2. Matriz de Permissões por Perfil (RBAC)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_role_permissions (
  role TEXT PRIMARY KEY
    CHECK (role IN ('SUPER_ADMIN', 'GERENTE', 'ATENDENTE', 'ESTOQUE')),
  label TEXT NOT NULL,
  description TEXT NOT NULL,
  permissions JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_admin_role_permissions_updated_at ON public.admin_role_permissions;
CREATE TRIGGER trg_admin_role_permissions_updated_at
  BEFORE UPDATE ON public.admin_role_permissions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.admin_role_permissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_all_role_permissions" ON public.admin_role_permissions;
CREATE POLICY "admin_all_role_permissions" ON public.admin_role_permissions
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

INSERT INTO public.admin_role_permissions (role, label, description, permissions)
VALUES
  (
    'SUPER_ADMIN',
    'Administrador Geral',
    'Acesso irrestrito a WhatsApp, IA, fluxos, lojas, estoque e gestão da equipe.',
    '{
      "atender_whatsapp": true,
      "gerenciar_mensagens_rapidas": true,
      "visualizar_pedidos": true,
      "configurar_api_whatsapp": true,
      "editar_fluxo_bot": true,
      "configurar_chatbot_ia": true,
      "gerenciar_lojas_estoque": true,
      "gerenciar_usuarios_permissoes": true
    }'::jsonb
  ),
  (
    'GERENTE',
    'Gerente Operacional',
    'Gerencia atendimento, mensagens rápidas, fluxos, IA, lojas e estoque.',
    '{
      "atender_whatsapp": true,
      "gerenciar_mensagens_rapidas": true,
      "visualizar_pedidos": true,
      "configurar_api_whatsapp": true,
      "editar_fluxo_bot": true,
      "configurar_chatbot_ia": true,
      "gerenciar_lojas_estoque": true,
      "gerenciar_usuarios_permissoes": false
    }'::jsonb
  ),
  (
    'ATENDENTE',
    'Atendente WhatsApp',
    'Opera a Central WhatsApp, usa e cria mensagens rápidas e acompanha pedidos.',
    '{
      "atender_whatsapp": true,
      "gerenciar_mensagens_rapidas": true,
      "visualizar_pedidos": true,
      "configurar_api_whatsapp": false,
      "editar_fluxo_bot": false,
      "configurar_chatbot_ia": false,
      "gerenciar_lojas_estoque": false,
      "gerenciar_usuarios_permissoes": false
    }'::jsonb
  ),
  (
    'ESTOQUE',
    'Operador de Lojas e Estoque',
    'Cadastra autopeças/CDVs, importa planilhas CSV, fotos e integrações ERP.',
    '{
      "atender_whatsapp": false,
      "gerenciar_mensagens_rapidas": false,
      "visualizar_pedidos": true,
      "configurar_api_whatsapp": false,
      "editar_fluxo_bot": false,
      "configurar_chatbot_ia": false,
      "gerenciar_lojas_estoque": true,
      "gerenciar_usuarios_permissoes": false
    }'::jsonb
  )
ON CONFLICT (role) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 3. Mensagens Rápidas de Atendimento (Atalhos /comando na Central WhatsApp)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.quick_replies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shortcut TEXT UNIQUE NOT NULL CHECK (shortcut ~ '^[a-z0-9_-]{2,32}$'),
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'ATENDIMENTO'
    CHECK (category IN ('SAUDACAO', 'COTACAO', 'COBRANCA_PIX', 'ENTREGA', 'ATENDIMENTO')),
  body TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  usage_count INT NOT NULL DEFAULT 0 CHECK (usage_count >= 0),
  created_by_email TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_quick_replies_active_category
  ON public.quick_replies (is_active, category, title);

DROP TRIGGER IF EXISTS trg_quick_replies_updated_at ON public.quick_replies;
CREATE TRIGGER trg_quick_replies_updated_at
  BEFORE UPDATE ON public.quick_replies
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.quick_replies ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_all_quick_replies" ON public.quick_replies;
CREATE POLICY "admin_all_quick_replies" ON public.quick_replies
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

INSERT INTO public.quick_replies (shortcut, title, category, body, is_active)
VALUES
  (
    'boasvindas',
    'Assumir atendimento humano',
    'SAUDACAO',
    'Olá! Aqui é da equipe PedePeça, assumi seu atendimento agora para agilizar sua peça.',
    true
  ),
  (
    'foto',
    'Pedir foto da peça ou chassi',
    'COTACAO',
    'Pode nos enviar uma foto da peça antiga ou o número do chassi/placa? Assim confirmamos a aplicação exata sem risco de erro.',
    true
  ),
  (
    'pix',
    'Confirmar comprovante Pix',
    'COBRANCA_PIX',
    'Comprovante Pix recebido e conferido! Já avisamos a autopeça parceira para separar o pedido e chamar o motoboy.',
    true
  ),
  (
    'motoboy',
    'Motoboy a caminho',
    'ENTREGA',
    'Sua peça já saiu com o motoboy! Assim que chegar na oficina, confira a peça na entrega. Qualquer dúvida estamos por aqui.',
    true
  ),
  (
    'orcamento',
    'Cotação em andamento nas lojas',
    'COTACAO',
    'Já disparamos sua solicitação para as autopeças e CDVs credenciados da região. Em poucos minutos te envio as 3 melhores opções!',
    true
  )
ON CONFLICT (shortcut) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 4. Configurações do Chatbot com IA (Chave criptografada AES-256-GCM)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.ai_chatbot_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scope TEXT UNIQUE NOT NULL DEFAULT 'GLOBAL',
  is_enabled BOOLEAN NOT NULL DEFAULT false,
  operation_mode TEXT NOT NULL DEFAULT 'APENAS_SUGESTAO'
    CHECK (operation_mode IN ('DESLIGADO', 'APENAS_SUGESTAO', 'AUTO_BOT_ATIVO', 'FALLBACK_FORA_FLUXO')),
  provider TEXT NOT NULL DEFAULT 'GEMINI'
    CHECK (provider IN ('GEMINI', 'OPENAI', 'ANTHROPIC', 'OPENAI_COMPATIVEL')),
  model_name TEXT NOT NULL DEFAULT 'gemini-2.5-flash',
  base_url TEXT,
  encrypted_api_key TEXT,
  system_prompt TEXT NOT NULL DEFAULT 'Você é o assistente técnico de balcão do PedePeça (Central Automotiva via WhatsApp em Criciúma/SC, São Leopoldo/RS e Novo Hamburgo/RS). Responda em português do Brasil de forma objetiva, educada e prática para mecânicos e oficinas. Sempre confirme modelo do veículo, ano, lado (esquerdo/direito) ou código OEM antes de fechar a peça. Nunca invente preços ou estoque sem confirmação.',
  temperature NUMERIC(3,2) NOT NULL DEFAULT 0.30 CHECK (temperature >= 0 AND temperature <= 1.5),
  max_tokens INT NOT NULL DEFAULT 320 CHECK (max_tokens >= 60 AND max_tokens <= 2048),
  handoff_keywords TEXT[] NOT NULL DEFAULT ARRAY['atendente', 'humano', 'falar com pessoa', 'reclamacao', 'cancelar'],
  fallback_message TEXT NOT NULL DEFAULT 'Recebi sua mensagem! Um atendente da equipe PedePeça vai continuar seu atendimento agora mesmo.',
  business_hours_only BOOLEAN NOT NULL DEFAULT false,
  business_hours_start TEXT NOT NULL DEFAULT '08:00',
  business_hours_end TEXT NOT NULL DEFAULT '18:00',
  use_catalog_context BOOLEAN NOT NULL DEFAULT true,
  last_test_at TIMESTAMPTZ,
  last_test_status TEXT NOT NULL DEFAULT 'NAO_TESTADO'
    CHECK (last_test_status IN ('NAO_TESTADO', 'OK', 'ERRO')),
  last_test_message TEXT,
  updated_by_email TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_ai_chatbot_settings_updated_at ON public.ai_chatbot_settings;
CREATE TRIGGER trg_ai_chatbot_settings_updated_at
  BEFORE UPDATE ON public.ai_chatbot_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.ai_chatbot_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_all_ai_chatbot_settings" ON public.ai_chatbot_settings;
CREATE POLICY "admin_all_ai_chatbot_settings" ON public.ai_chatbot_settings
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

INSERT INTO public.ai_chatbot_settings (scope)
VALUES ('GLOBAL')
ON CONFLICT (scope) DO NOTHING;
