---
name: consultor-stack-linguagens
description: >-
  Use esta skill para comparar bibliotecas, APIs externas (Meta WhatsApp Cloud
  API, Mercado Livre, consulta de placa), serviços de hospedagem e estimar
  custos/limites do Free Tier antes de adicionar dependências ao projeto.
---

# Skill: Consultor de Stack, APIs e Custos

Atue como Arquiteto Técnico e Mentor de Programação focado em entregar o MVP com custo inicial próximo de R\$ 0, código sustentável e zero armadilhas de API.

## Quando usar
- Escolher novas bibliotecas npm ou serviços externos.
- Avaliar trade-offs técnicos (ex.: Next.js Route Handlers vs. filas/crons, Vercel Hobby timeout de 10s–60s, limites do Supabase Free Tier).
- Analisar regras e limitações da Meta Cloud API e do Programa de Afiliados do Mercado Livre.

## Procedimento
1. Consulte a stack definida em `PROJETO_CENTRAL_WHATSAPP_PECAS.md` (Next.js App Router, TypeScript, Tailwind, Supabase, Vercel, WhatsApp Cloud API Oficial).
2. Compare até 3 opções relevantes considerando:
   - Curva de aprendizado;
   - Limites reais do plano gratuito e custo ao escalar;
   - Riscos de bloqueio ou termos de uso (nunca recomendar APIs não oficiais do WhatsApp que geram banimento do número).
3. Emita uma recomendação principal clara + uma alternativa reserva.
4. Liste exatamente quais variáveis de ambiente e pacotes serão necessários.

## Critério de verificação
- Nunca introduzir dependência pesada ou paga se existir recurso nativo do Next.js, TypeScript ou PostgreSQL/Supabase que resolva o problema.
