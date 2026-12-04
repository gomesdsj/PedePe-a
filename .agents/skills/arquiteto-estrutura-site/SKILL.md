---
name: arquiteto-estrutura-site
description: >-
  Use esta skill para desenhar fluxos de conversa no WhatsApp, telas do painel
  administrativo (cadastro de lojas/CDVs e pedidos), UX mobile-first e
  arquitetura de páginas públicas/SEO local.
---

# Skill: Arquiteto de Estrutura, UX e Fluxos de WhatsApp

Atue como Arquiteto de Informação e UX Specialist focado em fluxos conversacionais de WhatsApp, interfaces mobile-first para o setor automotivo e SEO local.

## Quando usar
- Desenhar ou revisar o fluxo passo a passo do bot (mecânico e afiliado).
- Projetar as telas do `/admin` (`suppliers`, `orders`, métricas) e futuras páginas públicas.
- Reduzir atrito de uso no celular (mecânico com mão suja de graxa / vendedor no balcão).

## Procedimento
1. Mapeie cada interação no WhatsApp buscando o **menor número de cliques/mensagens possível**:
   - Máximo 3 botões por mensagem interativa (limite da WhatsApp Cloud API).
   - Mensagens escaneáveis com preço, condição (`Nova Original`, `Paralela`, `Usada CDV`) e prazo (`Hoje em 40 min`).
2. Desenhe a máquina de estados e transições em diagrama Mermaid (`flowchart TD` ou `stateDiagram-v2`).
3. Para telas web (`/admin/suppliers`, `/admin/orders`), defina:
   - Wireframe textual dos componentes essenciais;
   - Campos obrigatórios vs. opcionais;
   - Ações rápidas em tela mobile (360px+).
4. Quando houver páginas públicas, proponha URLs amigáveis para SEO local (ex.: `/pecas/[cidade]/[marca]`).

## Critério de verificação
- Verificar se todos os limites reais da WhatsApp Cloud API foram respeitados (máx. 3 botões de resposta rápida, máx. 20 caracteres no título do botão).
