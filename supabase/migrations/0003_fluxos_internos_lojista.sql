-- ============================================================================
-- Migração 0003 — Mini Fluxo Interno do Lojista (Verificação de Peças e Pagamento)
-- Banco: Supabase (PostgreSQL)
-- Segurança: RLS ativo restrito a administradores autenticados
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.supplier_message_flows (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  supplier_id UUID UNIQUE NOT NULL REFERENCES public.suppliers(id) ON DELETE CASCADE,
  flow_name TEXT NOT NULL DEFAULT 'Fluxo Padrão de Balcão',
  -- Regras de Verificação de Peças
  auto_check_catalog BOOLEAN NOT NULL DEFAULT true,
  require_photo_or_chassis BOOLEAN NOT NULL DEFAULT false,
  msg_part_verification TEXT NOT NULL DEFAULT 'Olá! Recebemos sua consulta de {{peca}} ({{veiculo}}). Estamos conferindo a disponibilidade no nosso estoque agora.',
  msg_part_confirmed TEXT NOT NULL DEFAULT 'Peça confirmada! {{peca}} ({{condicao}}) por {{preco}} • Entrega: {{prazo}}. Garantia de balcão inclusa.',
  -- Regras de Validação de Pagamento
  allow_pix BOOLEAN NOT NULL DEFAULT true,
  allow_on_delivery BOOLEAN NOT NULL DEFAULT true,
  allow_invoiced BOOLEAN NOT NULL DEFAULT false,
  require_pix_receipt BOOLEAN NOT NULL DEFAULT true,
  msg_payment_request TEXT NOT NULL DEFAULT 'Para liberar o pedido #{{pedido_id}}, escolha como prefere pagar direto para {{loja}}:',
  msg_pix_instructions TEXT NOT NULL DEFAULT 'Chave Pix de {{loja}}: {{chave_pix}}. Valor: {{preco}}. Assim que efetuar o Pix, envie o comprovante aqui para validarmos e liberar o motoboy!',
  msg_dispatch_confirmed TEXT NOT NULL DEFAULT 'Pagamento validado! Pedido #{{pedido_id}} liberado para entrega em {{endereco_oficina}}.',
  -- Botões rápidos (limite oficial da Meta: até 3 botões com máx. 20 caracteres cada)
  quick_buttons JSONB NOT NULL DEFAULT '["Confirmar peça","Pedir foto","Falar c/ balcão"]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_supplier_message_flows_updated_at ON public.supplier_message_flows;
CREATE TRIGGER trg_supplier_message_flows_updated_at
  BEFORE UPDATE ON public.supplier_message_flows
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.supplier_message_flows ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admin_all_supplier_message_flows" ON public.supplier_message_flows
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());
