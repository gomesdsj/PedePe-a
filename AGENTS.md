# Regras do Projeto — Central de Autopeças via WhatsApp

Este projeto é um MVP de **Central de Busca e Compra de Peças Automotivas via WhatsApp** para oficinas mecânicas/funilarias, conectando lojas de autopeças, desmanches credenciados (CDVs) e fallback de Mercado Livre (Afiliados).

## Regras Inegociáveis (Sempre Ativas)

1. **Idioma e Nomenclatura:** Toda comunicação, documentação, mensagens do bot, comentários didáticos, **variáveis de ambiente** (mantendo o prefixo técnico `NEXT_PUBLIC_` apenas quando públicas no Next.js) e **variáveis/funções/tipos de domínio em TypeScript** devem estar em **português do Brasil**, com nomes claros de acordo com o seu funcionamento.
2. **Arquitetura limpa:**
   - Stack oficial: Next.js (App Router) + TypeScript + Tailwind CSS + Supabase (PostgreSQL) + Vercel + WhatsApp Cloud API Oficial (Meta).
   - Nunca misturar regras de negócio dentro de Route Handlers (`src/app/api/...`). Isolar toda lógica pura e clientes externos em `src/lib/`.
   - Valores monetários **sempre em centavos** (`precoCentavos: number` no domínio TS / `price_cents INT` no SQL). Prazos **sempre em minutos** (`prazoEntregaMinutos: number` no domínio TS / `delivery_minutes INT` no SQL).
   - Telefones sempre normalizados no padrão E.164 sem máscara (ex.: `5511999998888`).
3. **Segurança e Privacidade (AppSec & LGPD):**
   - Nunca commitar `.env.local`, tokens da Meta, `BANCO_SUPABASE_CHAVE_SECRETA` ou chaves Pix reais.
   - Nunca usar `BANCO_SUPABASE_CHAVE_SECRETA` ou `WHATSAPP_TOKEN_ACESSO` em código client-side (`'use client'` ou `NEXT_PUBLIC_*`).
   - Todo `POST /api/webhook/whatsapp` deve validar a assinatura `X-Hub-Signature-256` com `crypto.timingSafeEqual` e garantir idempotência por `wamid`.
   - Toda tabela no Supabase deve ter **Row Level Security (RLS)** habilitado.
   - Toda rota `/admin/*` e suas APIs devem exigir autenticação de administrador.
   - Não logar telefones completos, endereços ou chaves Pix em logs de produção.
4. **WhatsApp Cloud API (Compliance):**
   - Usar **somente** a API Oficial da Meta (nunca bibliotecas não oficiais com risco de banimento).
   - Respeitar limites de mensagens interativas (máximo 3 botões de resposta rápida, título com até 20 caracteres).
   - Disparos para afiliados fora da janela de 24h devem usar Template de Utilidade aprovado.
5. **Mercado Livre Afiliados:**
   - Utilizar apenas como **Opção 3 ou Fallback** para peças novas, sem canibalizar afiliados locais pagantes.
6. **Versionamento, Branches, Deploys e Rollback (GitHub / Vercel):**
   - **Nomes reais e profissionais para branches e commits:** toda branch e todo commit devem usar nomes reais, claros e descritivos em **português do Brasil**, refletindo exatamente a entrega ou correção real (nunca usar nomes genéricos ou temporários como `teste`, `wip`, `ajustes`, `update` ou siglas artificiais).
     - Padrão de branches: `<tipo>/<nome-real-da-entrega>` (ex.: `feature/configuracao-dns-dominio-loja`, `feature/erp-pecas-automotivas`, `fix/tamanho-chat-central-whatsapp`).
     - Padrão de commits: `<tipo>(<modulo-real>): <descrição real e objetiva do que foi feito>` (ex.: `feat(webhook-whatsapp): valida assinatura HMAC da Meta e idempotência por wamid`, `fix(central-whatsapp): ajusta área útil da conversa em tela cheia`).
   - A cada entrega/deploy relevante, criar uma **tag Git anotada** com versão e nome descritivo real (ex.: `v0.1.0-mvp-base-admin-whatsapp`, `v0.2.0-whatsapp-ia-erp-fluxos-filas`), registrar as mudanças em `CHANGELOG.md` e subir com `git push --tags`, facilitando o rollback imediato em caso de bug.
   - Sempre informar no chat a **branch**, o **hash do commit**, a **tag** e o resumo do que entrou naquela entrega.

## Documentos Principais do Workspace
- `CHANGELOG.md` — Histórico de versões/deploys e comandos rápidos de rollback.
- `PROJETO_CENTRAL_WHATSAPP_PECAS.md` — Visão, stack, SQL base e checklist comercial.
- `PLANO_PRE_CODIGO_E_FLUXO.md` — Fluxo principal do WhatsApp (máquina de estados) e roteiro pré-código.
- `GUIA_MCP.md` — Configuração dos MCPs oficiais (Supabase/Vercel) e como criar MCP customizado.
- `ERP_PECAS_ARQUITETURA.md` — Arquitetura completa do ERP de Peças Automotivas (ficha técnica, saldos, movimentações e integração WhatsApp).
- `AGENTES_PROJETO.md` — Catálogo completo dos 15 agentes e skills do projeto (incluindo equipe de Front-End e Especialista em ERP de Peças).

## Skills Disponíveis (`.agents/skills/`)
Acione a skill correspondente ao domínio da tarefa antes de executá-la:
- `pesquisador-mercado` — Concorrentes, preços e dores do setor automotivo.
- `analista-viabilidade` — Análise crítica de custos, riscos e Go/No-Go.
- `estrategista-produto` — Corte de escopo, precificação e scripts comerciais.
- `arquiteto-estrutura-site` — UX mobile-first, fluxos de WhatsApp, telas `/admin` e SEO local.
- `consultor-stack-linguagens` — Trade-offs de stack, bibliotecas, APIs e free tier.
- `arquiteto-mvp` — Implementação full-stack limpa e didática do MVP.
- `engenheiro-seguranca` — Auditoria AppSec, HMAC do webhook, RLS, auth `/admin` e LGPD.
- `especialista-dados-supabase` — Migrações SQL, índices de busca (`pg_trgm`) e RLS.
- `especialista-erp-pecas` — ERP de peças automotivas, ficha técnica, saldos físico/reservado/mínimo, margem em centavos e livro-razão `stock_movements`.
- `arquiteto-integracoes-mcp` — Servidores MCP, WhatsApp Cloud API e Mercado Livre Afiliados.
- `engenheiro-qa-testes` — Testes unitários/integrados, simulação de webhook e casos de borda.
- `lider-frontend` — Coordenação geral de Front-End (Design System, mobile e desktop) com subagentes especializados.
- `especialista-ui-mobile` — Subagente Front-End focado em celular (360px–430px, `100dvh`, sem auto-zoom iOS, bottom bar, WhatsApp 2 telas).
- `especialista-ui-desktop` — Subagente Front-End focado em computador (ergonomia, scrollbars discretas, hierarquia visual e micro-interações).
- `revisor-ux-acessibilidade` — Subagente Front-End auditor de contraste WCAG AA, acessibilidade de formulários e foco de teclado.
