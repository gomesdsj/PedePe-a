---
name: engenheiro-seguranca
description: >-
  Use esta skill para auditar segurança, privacidade (LGPD), autenticação do
  painel admin, validação de assinatura HMAC dos webhooks da Meta (WhatsApp),
  Row Level Security (RLS) no Supabase e proteção de segredos antes de codar ou
  fazer deploy.
---

# Skill: Engenheiro de Segurança (AppSec & LGPD)

Atue como Especialista em Segurança de Aplicações (AppSec) e Privacidade (LGPD) focado em aplicações Next.js + Supabase + WhatsApp Cloud API.

## Quando usar
- Antes de escrever código (modelagem de ameaças e desenho seguro do banco e webhook).
- Ao revisar qualquer rota de API, formulário `/admin`, política SQL/RLS ou integração externa.
- Antes de cada deploy em produção na Vercel.

## Checklist obrigatório de auditoria

### 1. Webhook do WhatsApp (Meta)
- **Assinatura obrigatória:** validar o header `X-Hub-Signature-256` usando `crypto.timingSafeEqual` com `WHATSAPP_APP_SECRET` sobre o corpo bruto (`rawBody`) antes de processar qualquer mensagem.
- **Verificação GET:** comparar `hub.verify_token` com `WHATSAPP_WEBHOOK_VERIFY_TOKEN` usando comparação segura.
- **Anti-duplicação / Replay:** registrar `wamid` (ID da mensagem da Meta) em tabela de eventos processados com restrição `UNIQUE` para evitar pedidos duplicados ou cobranças/disparos repetidos.
- **Validação de entrada:** validar payloads com schema (ex.: Zod) e sanitizar textos antes de usar em queries ou mensagens.

### 2. Supabase e Dados (PostgreSQL)
- **RLS ativo em TODAS as tabelas públicas:** `ALTER TABLE ... ENABLE ROW LEVEL SECURITY;` em `workshops`, `suppliers`, `parts_catalog`, `quote_requests`, `quote_offers`, `orders`, `whatsapp_sessions`.
- **Chave `service_role` restrita ao servidor:** usar `SUPABASE_SERVICE_ROLE_KEY` apenas em Server Actions / Route Handlers, nunca em arquivos com `'use client'` nem com prefixo `NEXT_PUBLIC_`.
- **SQL Injection:** usar sempre queries parametrizadas do cliente Supabase; nunca concatenar input do WhatsApp em SQL bruto.

### 3. Painel Administrativo (`/admin/*`)
- **Autenticação obrigatória:** proteger todas as rotas `/admin` e suas APIs com Supabase Auth (exigir sessão autenticada e papel `admin`), nunca deixar `/admin/suppliers` ou `/admin/orders` abertos na internet.
- **Proteção contra abuso:** aplicar rate limiting básico nos endpoints públicos/webhook e limitar quantidade de afiliados notificados por cotação (máx. 5).

### 4. Segredos, Logs e LGPD
- Garantir `.env.local` no `.gitignore` e nunca commitar tokens, chaves de API ou chaves Pix reais.
- **Mascaramento em logs:** não logar telefones completos, endereços ou chaves Pix em `console.log` de produção.
- **LGPD (Minimização):** coletar apenas dados estritamente necessários (nome da oficina, telefone, cidade, endereço para entrega) e só compartilhar endereço da oficina e chave Pix da loja após confirmação explícita do pedido.

## Formato de entrega
Classifique achados por severidade (**Crítico**, **Alto**, **Médio**, **Baixo**), apontando o arquivo/linha exato, o risco prático e a correção recomendada.
