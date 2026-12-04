# Arquitetura do ERP de Peças Automotivas — PedePeça

> Documento mantido pelo agente especialista [especialista-erp-pecas](.agents/skills/especialista-erp-pecas/SKILL.md).
> Define o modelo ideal de gestão de peças, estoque, custos, margens, movimentações e integração em tempo real com o atendimento automático via WhatsApp.

---

## 1. Visão do ERP Automotivo no PedePeça

Oficinas mecânicas e funilarias compram com urgência: carro parado no elevador exige **confirmação imediata de aplicação, preço, condição e disponibilidade real**. O ERP de Peças do PedePeça resolve os 4 pilares do balcão automotivo:

1. **Ficha Técnica Automotiva Completa (`parts_catalog`)**
   - Identificação: `name`, `external_sku` (SKU interno/ERP), `oem_code` (código original de fábrica), `barcode_ean` (código de barras) e `ncm_code` (classificação fiscal).
   - Aplicação Veicular: `car_brand` (montadora), `vehicle_model` (modelo, ex.: Onix, Gol G7), `vehicle_year_from` e `vehicle_year_to` (faixa de anos compatíveis).
   - Classificação e Compliance: `category` (`MOTOR`, `FREIO`, `SUSPENSAO`, `LATARIA`, `ILUMINACAO`, `ELETRICA`, `TRANSMISSAO`, `ARREFECIMENTO`, `ACABAMENTO`, `GERAL`) e `condition` (`NOVA_ORIGINAL`, `PARALELA`, `USADA_CDV` exigindo `cdv_code` do Detran).
   - Logística de Balcão: `location_bin` (prateleira/corredor, ex.: `B-04`), `unit` (`UN`, `PAR`, `KIT`, `JG`, `LT`), `delivery_minutes`, `image_url` (foto da peça) e `notes` (observações/etiqueta Detran).
   - Financeiro em Centavos: `cost_cents` (custo unitário), `price_cents` (preço de venda) e margem bruta calculada em tempo real:
     $$\text{Margem (\%)} = \frac{\text{Preço} - \text{Custo}}{\text{Preço}} \times 100$$

2. **Controle de Saldos Reais (Físico vs. Reservado vs. Mínimo)**
   - `stock_quantity`: quantidade física na prateleira.
   - `reserved_quantity`: quantidade travada em cotações/pedidos aguardando pagamento ou motoboy.
   - `disponível para venda = max(0, stock_quantity - reserved_quantity)`.
   - `min_stock_quantity`: gatilho automático de alerta de reposição (**Estoque Baixo** / **Zerado**).
   - `in_stock`: sincronizado automaticamente (`true` quando `disponível > 0`, `false` quando zera).

3. **Livro-Razão Imutável de Movimentações (`stock_movements`)**
   - Toda alteração de saldo gera registro auditável:
     - `ENTRADA_COMPRA`: reposição de fornecedor / NF de entrada (soma em `stock_quantity`).
     - `SAIDA_VENDA`: venda no balcão ou pedido fechado via WhatsApp (subtrai de `stock_quantity`).
     - `RESERVA_PEDIDO`: trava unidade para pedido em andamento (soma em `reserved_quantity`, sem remover do físico).
     - `LIBERACAO_RESERVA`: libera unidade se o cliente desistir ou cancelar (subtrai de `reserved_quantity`).
     - `AJUSTE_POSITIVO` / `AJUSTE_NEGATIVO`: acerto de inventário/balanço.
     - `DEVOLUCAO`: retorno de peça garantida/trocada (soma em `stock_quantity`).
   - Armazena `previous_quantity`, `new_quantity`, `unit_cost_cents`, `unit_price_cents`, `reference_code` (NF/Pedido), `reason` e `created_by_email`.

4. **Integração Bidirecional com WhatsApp (Resposta Automática + ERPs Externos)**
   - **WhatsApp Automático (`orquestradorRespostaAutomatica.ts`):** quando um cliente envia qualquer mensagem ao WhatsApp vinculado (Meta Oficial ou Baileys Local), o orquestrador consulta `parts_catalog` (`in_stock = true`) por termo/OEM/modelo e entrega ao **Fluxo Visual Desenhado** ou ao **Chatbot com IA** as peças reais disponíveis com preço, condição e prazo!
   - **ERPs Externos (`/admin/integracoes` + `/admin/estoque`):** lojistas que já possuem Bling, Tiny, Omie ou CSV continuam sincronizando via API Push/Pull ou planilha diretamente em `parts_catalog`, convivendo com o ERP interno (`/admin/erp-pecas`).

---

## 2. Fluxo Operacional ERP × WhatsApp

```mermaid
flowchart LR
  Cliente["Oficina envia msg no WhatsApp"] --> Webhook["Webhook Meta / Baileys"]
  Webhook --> Orq["Orquestrador de Resposta Automática"]
  Orq --> ConsultaERP["Busca Peças Disponíveis (parts_catalog)"]
  Orq --> Decisao{"Fluxo / IA Ativo?"}
  Decisao -- "Bot pausado (Humano)" --> Fim["Sem auto-resposta"]
  Decisao -- "IA AUTO_BOT_ATIVO" --> IA["Chatbot IA + Contexto ERP"]
  Decisao -- "Fluxo Visual Ativo" --> Fluxo["Motor de Fluxo Desenhado + Dados ERP"]
  Fluxo -- "Fora do fluxo + IA Fallback" --> IA
  IA --> Envio["Responde no WhatsApp + Salva Histórico"]
  Fluxo --> Envio
```

---

## 3. Segurança e Compliance
- **RLS Granular (Migrações `0009` e `0010`):** escrita em `parts_catalog` e `stock_movements` restrita a `has_admin_permission('gerenciar_lojas_estoque')`; leitura liberada para operação autenticada (`is_admin()`).
- **Server Actions protegidas:** todas as operações em `src/lib/erp/acoesErpPecas.ts` exigem `verificarPermissaoAdminServidor("gerenciar_lojas_estoque")`.
- **Integridade financeira:** nenhum preço ou custo negativo; saldo nunca fica abaixo de zero; peças `USADA_CDV` bloqueadas para lojas sem `cdv_code`.
