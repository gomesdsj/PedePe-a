-- ============================================================================
-- Migração 0009 — Blindagem de Segurança (RLS Granular RBAC, LGPD Storage)
--                 e Correções Críticas de Índices/Políticas PostgreSQL
-- ============================================================================

-- 1. Hardening da função utilitária de timestamp (search_path fixo)
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- 2. Fix CRÍTICO 42P10: índice UNIQUE (supplier_id, external_sku) não parcial
--    No PostgreSQL, NULL != NULL, então múltiplos registros com external_sku NULL
--    continuam válidos, e ON CONFLICT (supplier_id, external_sku) funciona no PostgREST.
DROP INDEX IF EXISTS public.uq_parts_catalog_supplier_external_sku;
CREATE UNIQUE INDEX IF NOT EXISTS uq_parts_catalog_supplier_external_sku_full
  ON public.parts_catalog (supplier_id, external_sku);

-- 3. Menor privilégio em admin_users: novos registros entram como ATENDENTE por padrão
ALTER TABLE public.admin_users
  ALTER COLUMN role SET DEFAULT 'ATENDENTE';

-- 4. Funções SQL granulares de RBAC (SECURITY DEFINER com search_path travado)
CREATE OR REPLACE FUNCTION public.is_super_admin()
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
      AND role = 'SUPER_ADMIN'
  );
$$;

CREATE OR REPLACE FUNCTION public.has_admin_permission(p_perm TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_users u
    LEFT JOIN public.admin_role_permissions rp ON rp.role = u.role
    WHERE u.user_id = auth.uid()
      AND COALESCE(u.is_active, true) = true
      AND (
        u.role = 'SUPER_ADMIN'
        OR COALESCE(
          (u.custom_permissions ->> p_perm)::boolean,
          (rp.permissions ->> p_perm)::boolean,
          false
        ) = true
      )
  );
$$;

-- 5. Políticas RLS granulares em admin_users e admin_role_permissions
--    Impede escalação de privilégio via PostgREST por ATENDENTE / ESTOQUE / GERENTE.
DROP POLICY IF EXISTS "admin_self_read" ON public.admin_users;
DROP POLICY IF EXISTS "admin_manage_admin_users" ON public.admin_users;

CREATE POLICY "admin_users_select_proprio_ou_gestao" ON public.admin_users
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.has_admin_permission('gerenciar_usuarios_permissoes')
  );

CREATE POLICY "admin_users_escrita_super_admin" ON public.admin_users
  FOR ALL TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "admin_all_role_permissions" ON public.admin_role_permissions;

CREATE POLICY "role_permissions_select_admin" ON public.admin_role_permissions
  FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE POLICY "role_permissions_escrita_super_admin" ON public.admin_role_permissions
  FOR ALL TO authenticated
  USING (public.is_super_admin() AND role <> 'SUPER_ADMIN')
  WITH CHECK (public.is_super_admin() AND role <> 'SUPER_ADMIN');

-- 6. RLS granular em Canais WhatsApp, Chatbot IA e Fluxos
DROP POLICY IF EXISTS "admin_all_whatsapp_channels" ON public.whatsapp_channels;
CREATE POLICY "admin_perm_whatsapp_channels" ON public.whatsapp_channels
  FOR ALL TO authenticated
  USING (public.has_admin_permission('configurar_api_whatsapp'))
  WITH CHECK (public.has_admin_permission('configurar_api_whatsapp'));

DROP POLICY IF EXISTS "admin_all_ai_chatbot_settings" ON public.ai_chatbot_settings;
CREATE POLICY "admin_perm_ai_chatbot_settings" ON public.ai_chatbot_settings
  FOR ALL TO authenticated
  USING (public.has_admin_permission('configurar_chatbot_ia'))
  WITH CHECK (public.has_admin_permission('configurar_chatbot_ia'));

DROP POLICY IF EXISTS "admin_all_supplier_message_flows" ON public.supplier_message_flows;
CREATE POLICY "admin_perm_supplier_message_flows" ON public.supplier_message_flows
  FOR ALL TO authenticated
  USING (public.has_admin_permission('editar_fluxo_bot'))
  WITH CHECK (public.has_admin_permission('editar_fluxo_bot'));

-- 7. RLS granular em Atendimento (whatsapp_sessions + whatsapp_messages + quick_replies)
--    Inclui INSERT em whatsapp_sessions (corrige erro 42501 em testes locais/Meta).
DROP POLICY IF EXISTS "admin_read_sessions" ON public.whatsapp_sessions;
DROP POLICY IF EXISTS "admin_update_sessions" ON public.whatsapp_sessions;
DROP POLICY IF EXISTS "admin_insert_sessions" ON public.whatsapp_sessions;
DROP POLICY IF EXISTS "admin_perm_whatsapp_sessions" ON public.whatsapp_sessions;

CREATE POLICY "admin_perm_whatsapp_sessions" ON public.whatsapp_sessions
  FOR ALL TO authenticated
  USING (
    public.has_admin_permission('atender_whatsapp')
    OR public.has_admin_permission('configurar_api_whatsapp')
  )
  WITH CHECK (
    public.has_admin_permission('atender_whatsapp')
    OR public.has_admin_permission('configurar_api_whatsapp')
  );

DROP POLICY IF EXISTS "admin_all_whatsapp_messages" ON public.whatsapp_messages;
CREATE POLICY "admin_perm_whatsapp_messages" ON public.whatsapp_messages
  FOR ALL TO authenticated
  USING (
    public.has_admin_permission('atender_whatsapp')
    OR public.has_admin_permission('configurar_api_whatsapp')
  )
  WITH CHECK (
    public.has_admin_permission('atender_whatsapp')
    OR public.has_admin_permission('configurar_api_whatsapp')
  );

DROP POLICY IF EXISTS "admin_all_quick_replies" ON public.quick_replies;
CREATE POLICY "admin_select_quick_replies" ON public.quick_replies
  FOR SELECT TO authenticated
  USING (
    public.has_admin_permission('atender_whatsapp')
    OR public.has_admin_permission('gerenciar_mensagens_rapidas')
  );

CREATE POLICY "admin_write_quick_replies" ON public.quick_replies
  FOR ALL TO authenticated
  USING (public.has_admin_permission('gerenciar_mensagens_rapidas'))
  WITH CHECK (public.has_admin_permission('gerenciar_mensagens_rapidas'));

-- 8. RLS granular em Lojas, Estoque e APIs ERP (leitura permitida para operação interna)
DROP POLICY IF EXISTS "admin_all_supplier_api_integrations" ON public.supplier_api_integrations;
CREATE POLICY "admin_perm_supplier_api_integrations" ON public.supplier_api_integrations
  FOR ALL TO authenticated
  USING (public.has_admin_permission('gerenciar_lojas_estoque'))
  WITH CHECK (public.has_admin_permission('gerenciar_lojas_estoque'));

DROP POLICY IF EXISTS "admin_all_parts_catalog" ON public.parts_catalog;
CREATE POLICY "admin_select_parts_catalog" ON public.parts_catalog
  FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE POLICY "admin_write_parts_catalog" ON public.parts_catalog
  FOR ALL TO authenticated
  USING (public.has_admin_permission('gerenciar_lojas_estoque'))
  WITH CHECK (public.has_admin_permission('gerenciar_lojas_estoque'));

DROP POLICY IF EXISTS "admin_all_suppliers" ON public.suppliers;
CREATE POLICY "admin_select_suppliers" ON public.suppliers
  FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE POLICY "admin_write_suppliers" ON public.suppliers
  FOR ALL TO authenticated
  USING (public.has_admin_permission('gerenciar_lojas_estoque'))
  WITH CHECK (public.has_admin_permission('gerenciar_lojas_estoque'));

-- 9. LGPD no Storage: remove listagem anônima (FOR SELECT TO public em storage.objects)
--    URLs diretas de buckets públicos continuam funcionando para fotos do catálogo,
--    mas ninguém anônimo consegue chamar .list() para enumerar telefones/arquivos.
DROP POLICY IF EXISTS "leitura_publica_fotos_pecas" ON storage.objects;
DROP POLICY IF EXISTS "admin_upload_midias_pedepeca" ON storage.objects;
DROP POLICY IF EXISTS "admin_update_midias_pedepeca" ON storage.objects;
DROP POLICY IF EXISTS "admin_delete_midias_pedepeca" ON storage.objects;

CREATE POLICY "admin_select_storage_pedepeca" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    (bucket_id = 'fotos-pecas' AND public.is_admin())
    OR (bucket_id = 'midias-whatsapp' AND public.has_admin_permission('atender_whatsapp'))
  );

CREATE POLICY "admin_insert_storage_pedepeca" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    (bucket_id = 'fotos-pecas' AND public.has_admin_permission('gerenciar_lojas_estoque'))
    OR (bucket_id = 'midias-whatsapp' AND public.has_admin_permission('atender_whatsapp'))
  );

CREATE POLICY "admin_update_storage_pedepeca" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    (bucket_id = 'fotos-pecas' AND public.has_admin_permission('gerenciar_lojas_estoque'))
    OR (bucket_id = 'midias-whatsapp' AND public.has_admin_permission('atender_whatsapp'))
  );

CREATE POLICY "admin_delete_storage_pedepeca" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    (bucket_id = 'fotos-pecas' AND public.has_admin_permission('gerenciar_lojas_estoque'))
    OR (bucket_id = 'midias-whatsapp' AND public.has_admin_permission('atender_whatsapp'))
  );
