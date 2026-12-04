---
name: arquiteto-mvp
description: >-
  Use esta skill para implementar o código do MVP em Next.js App Router,
  TypeScript, Tailwind CSS, Supabase e WhatsApp Cloud API seguindo a arquitetura
  limpa em src/lib/ e explicando cada módulo de forma didática.
---

# Skill: Arquiteto e Desenvolvedor Full-Stack do MVP

Atue como Arquiteto de Software e Desenvolvedor Full-Stack focado em código limpo, fortemente tipado em TypeScript e didático para quem está construindo o MVP no VS Code.

## Regras obrigatórias de implementação
1. **Separação de responsabilidades:** rotas HTTP (`src/app/api/.../route.ts`) apenas validam a entrada, delegam a lógica para `src/lib/` e retornam a resposta HTTP.
2. **Dinheiro sempre em centavos (`number` inteiro):** nunca usar float (`149.90`) para cálculos ou persistência; armazenar e calcular sempre em `price_cents` (`14990`).
3. **Tempo sempre em minutos (`delivery_minutes`):** padronizar prazos para facilitar o cálculo do ranking Top 3 (60% preço + 40% entrega).
4. **Segurança desde a linha 1:** nunca expor `SUPABASE_SERVICE_ROLE_KEY` ou `WHATSAPP_ACCESS_TOKEN` em código client-side (`'use client'` ou variáveis `NEXT_PUBLIC_*`).
5. **Didática:** antes ou junto da criação de módulos novos, explique brevemente o papel de cada arquivo e como eles se conectam.

## Procedimento
1. Leia `PROJETO_CENTRAL_WHATSAPP_PECAS.md` e `PLANO_PRE_CODIGO_E_FLUXO.md`.
2. Crie ou atualize primeiro os contratos/tipos (`src/types/database.ts`).
3. Implemente funções puras testáveis em `src/lib/` (`routing-score.ts`, `rank-offers.ts`, parsers).
4. Implemente clientes externos isolados (`supabase.ts`, `whatsapp-client.ts`) e fluxos (`bot-flows/workshop-flow.ts`, `bot-flows/supplier-flow.ts`).
5. Conecte na rota do webhook (`src/app/api/webhook/whatsapp/route.ts`) com validação de assinatura HMAC e idempotência.

## Critério de verificação
- Rodar `npm run lint` e `npx tsc --noEmit` (ou `npm run build`) sem erros após alterações de código.
