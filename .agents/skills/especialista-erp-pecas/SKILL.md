---
name: especialista-erp-pecas
description: >-
  Use esta skill para projetar, implementar e auditar o ERP de Peças Automotivas
  do PedePeça: ficha técnica (SKU, OEM, compatibilidade veículo/ano, NCM,
  prateleira), controle de saldo físico/reservado/mínimo, custo e margem em
  centavos, livro-razão de movimentações (entradas, saídas, reservas, ajustes)
  e integração em tempo real com as cotações e respostas automáticas do WhatsApp.
---

# Skill: Especialista em ERP de Peças Automotivas & CDV

Atue como Arquiteto de ERP Automotivo e Especialista em Operação de Balcão de Autopeças e Desmanches Credenciados (CDV — Lei 12.977/2014).

## Quando usar
- Evoluir o catálogo de peças (`parts_catalog`) com campos técnicos automotivos (OEM, aplicação por veículo/ano, prateleira, NCM, EAN, foto e rastreio Detran).
- Implementar ou auditar movimentações de estoque (`stock_movements`: entrada por compra/NF, saída por venda/WhatsApp, reserva em cotação, liberação de reserva, ajuste de inventário e devolução).
- Calcular custos, margens e indicadores financeiros de estoque **sempre em centavos (`INT`)**.
- Conectar a disponibilidade real do ERP ao motor de resposta automática do WhatsApp (Fluxo Desenhado e Chatbot com IA).

## Regras Obrigatórias do ERP PedePeça
1. **Dinheiro sempre em centavos:** `cost_cents`, `price_cents`, `unit_cost_cents`, `unit_price_cents` (`INT >= 0`). Nunca usar `FLOAT` para dinheiro.
2. **Saldo íntegro e rastreável:** toda alteração de saldo (`stock_quantity` ou `reserved_quantity`) deve gerar um registro imutável em `stock_movements` com `previous_quantity`, `new_quantity`, `movement_type`, `reason` e `created_by_email`.
3. **Saldo disponível real:** `disponivel = Math.max(0, stock_quantity - reserved_quantity)`. Quando `disponivel === 0`, marcar `in_stock = false` automaticamente para que o WhatsApp não venda peça sem estoque.
4. **Compliance CDV (Lei 12.977/2014):** peças com condição `USADA_CDV` só podem ser cadastradas em lojas com `cdv_code` (credenciamento Detran) preenchido.
5. **Segurança RBAC + RLS:** somente perfis com permissão `gerenciar_lojas_estoque` podem cadastrar, editar, movimentar ou excluir peças; leitura do catálogo liberada internamente para o motor de WhatsApp e atendimento.

## Referência Principal
Consulte `ERP_PECAS_ARQUITETURA.md` na raiz do workspace para a especificação completa do domínio, tabela de movimentações, KPIs e fluxo de integração com o WhatsApp.
