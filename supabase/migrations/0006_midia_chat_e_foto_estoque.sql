-- ============================================================================
-- Migração 0006 — Foto da Peça no Estoque + Áudio e Fotos no Chat WhatsApp
-- Banco & Storage: Supabase (PostgreSQL + Storage com RLS)
-- ============================================================================

-- 1. Foto da peça no catálogo de estoque
ALTER TABLE public.parts_catalog
  ADD COLUMN IF NOT EXISTS image_url TEXT;

-- 2. Suporte a mídia (IMAGEM e AUDIO) no histórico do WhatsApp
ALTER TABLE public.whatsapp_messages
  ADD COLUMN IF NOT EXISTS media_type TEXT NOT NULL DEFAULT 'TEXTO'
    CHECK (media_type IN ('TEXTO', 'IMAGEM', 'AUDIO')),
  ADD COLUMN IF NOT EXISTS media_url TEXT,
  ADD COLUMN IF NOT EXISTS media_mime_type TEXT,
  ADD COLUMN IF NOT EXISTS media_duration_seconds INT
    CHECK (media_duration_seconds IS NULL OR media_duration_seconds >= 0);

-- 3. Buckets no Supabase Storage para fotos de peças e mídias do chat
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  (
    'fotos-pecas',
    'fotos-pecas',
    true,
    5242880,
    ARRAY['image/jpeg', 'image/png', 'image/webp']
  ),
  (
    'midias-whatsapp',
    'midias-whatsapp',
    true,
    10485760,
    ARRAY[
      'image/jpeg',
      'image/png',
      'image/webp',
      'audio/webm',
      'audio/ogg',
      'audio/mpeg',
      'audio/mp4',
      'audio/wav'
    ]
  )
ON CONFLICT (id) DO NOTHING;

-- Políticas RLS de Storage: leitura pública das mídias; escrita/exclusão somente para administradores
DROP POLICY IF EXISTS "leitura_publica_fotos_pecas" ON storage.objects;
CREATE POLICY "leitura_publica_fotos_pecas" ON storage.objects
  FOR SELECT TO public
  USING (bucket_id IN ('fotos-pecas', 'midias-whatsapp'));

DROP POLICY IF EXISTS "admin_upload_midias_pedepeca" ON storage.objects;
CREATE POLICY "admin_upload_midias_pedepeca" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id IN ('fotos-pecas', 'midias-whatsapp')
    AND public.is_admin()
  );

DROP POLICY IF EXISTS "admin_update_midias_pedepeca" ON storage.objects;
CREATE POLICY "admin_update_midias_pedepeca" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id IN ('fotos-pecas', 'midias-whatsapp')
    AND public.is_admin()
  );

DROP POLICY IF EXISTS "admin_delete_midias_pedepeca" ON storage.objects;
CREATE POLICY "admin_delete_midias_pedepeca" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id IN ('fotos-pecas', 'midias-whatsapp')
    AND public.is_admin()
  );
