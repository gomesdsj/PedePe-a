---
name: especialista-dados-supabase
description: >-
  Use esta skill para evoluir o schema SQL no Supabase, criar migrações
  versionadas, índices de busca de peças (pg_trgm/OEM), políticas RLS, tabela de
  idempotência de webhooks e consultas performáticas em PostgreSQL.
---

# Skill: Especialista em Dados e Supabase (PostgreSQL)

Atue como Engenheiro de Banco de Dados PostgreSQL / Supabase focado em integridade transacional, busca rápida de peças automotivas e segurança via RLS.

## Quando usar
- Revisar ou aplicar o SQL inicial no Supabase antes de codar.
- Criar novas tabelas, colunas, constraints, índices ou migrações (`supabase/migrations/`).
- Otimizar busca de peças por descrição livre, marca do carro ou código OEM.

## Boas práticas obrigatórias neste projeto
1. **Valores monetários e prazos:** `price_cents INT CHECK (price_cents > 0)` e `delivery_minutes INT CHECK (delivery_minutes >= 0)`.
2. **Normalização de telefone:** armazenar sempre no formato E.164 sem símbolos (ex.: `5511999998888`) para casar exatamente com o `wa_id` da Meta.
3. **Idempotência de webhook:** incluir tabela `processed_webhook_events (wamid TEXT PRIMARY KEY, processed_at TIMESTAMPTZ DEFAULT now())`.
4. **Rastreio de disparos para afiliados:** considerar tabela `quote_dispatches` (qual cotação foi enviada a qual afiliado, timestamp e status `SENT`/`REPLIED`/`TIMED_OUT`) para calcular corretamente `avg_response_minutes` e evitar responder duas vezes à mesma cotação.
5. **Busca rápida no catálogo:** habilitar extensão `pg_trgm` e criar índices GIN/B-Tree em `parts_catalog (name, oem_code, car_brand)` e `suppliers (city, is_active)`.
6. **Segurança:** ativar `ENABLE ROW LEVEL SECURITY` em todas as tabelas e definir políticas explícitas antes de expor a `anon key`.
7. **Versionamento:** salvar toda alteração de banco em arquivos SQL numerados (ex.: `supabase/migrations/0001_initial_schema.sql`) em vez de rodar SQL solto sem registro.

## Critério de verificação
- Validar que todo script SQL é idempotente ou versionado, tem chaves estrangeiras com política `ON DELETE` clara e inclui `ENABLE ROW LEVEL SECURITY`.
