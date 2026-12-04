# Equipe de Agentes e Skills do Projeto — Central de Autopeças via WhatsApp

> Todos os **10 agentes especializados** abaixo já possuem sua respectiva **Skill** instalada em `.agents/skills/<nome>/SKILL.md` e regras globais ativas em `AGENTS.md`. Assim, o Antigravity descobre e ativa automaticamente cada especialidade neste workspace.

---

## Mapa Completo dos 10 Agentes (Originais + Novos Essenciais)

| Agente / Skill | Origem | Quando acionar | Permissões |
| :--- | :--- | :--- | :--- |
| **`pesquisador-mercado`** | Original | Pesquisar concorrentes, taxas, reclamações e tendências do setor automotivo | Somente leitura / Pesquisa |
| **`analista-viabilidade`** | Original | Testar ideias com visão crítica ("advogado do diabo"), custos e ROI | Somente leitura |
| **`estrategista-produto`** | Original | Precificação, scripts comerciais para oficinas/CDVs e cortes de escopo | Somente leitura |
| **`arquiteto-estrutura-site`** | Original | Desenhar telas `/admin`, fluxos de WhatsApp mobile-first e SEO local | Somente leitura |
| **`consultor-stack-linguagens`** | Original | Comparar bibliotecas, APIs (Meta/ML) e custos de hospedagem | Somente leitura |
| **`arquiteto-mvp`** | Original | Escrever o código real no VS Code (Next.js, TypeScript, Supabase, Webhook) | Leitura + Escrita + Terminal + MCP |
| **`engenheiro-seguranca`** | **Novo (Segurança)** | Auditar assinatura HMAC da Meta, RLS no Supabase, auth `/admin`, OWASP e LGPD | Somente leitura (Auditoria) |
| **`especialista-dados-supabase`** | **Novo (Dados/SQL)** | Migrações SQL versionadas, índices `pg_trgm`/OEM, políticas RLS e integridade | Leitura + Escrita + MCP |
| **`arquiteto-integracoes-mcp`** | **Novo (MCP/APIs)** | Configurar MCPs oficiais, criar MCP customizado, WhatsApp Cloud API e ML Afiliados | Leitura + Escrita + MCP |
| **`engenheiro-qa-testes`** | **Novo (QA/Testes)** | Testes de `routing-score` e `rank-offers`, simulação de webhooks e casos de borda | Leitura + Escrita + Terminal |
| **`lider-frontend`** | **Novo (Líder Front-End)** | Coordena UI/UX Mobile e Desktop e delega aos 3 subagentes de front-end | Leitura + Escrita + Subagentes |
| **`especialista-ui-mobile`** | **Subagente Front-End** | Refino celular (`360px–430px`, `100dvh`, zero auto-zoom iOS, bottom bar, WhatsApp 2 telas) | Leitura + Escrita |
| **`especialista-ui-desktop`** | **Subagente Front-End** | Refino desktop (scrollbars discretas, proporção espacial, design system e micro-interações) | Leitura + Escrita |
| **`revisor-ux-acessibilidade`** | **Subagente Front-End** | Auditoria de contraste WCAG AA, foco de teclado, labels e consistência visual | Somente leitura (Auditoria) |

---

## Por Que Adicionamos os 4 Novos Agentes?

1. **`engenheiro-seguranca` (AppSec & LGPD):** Um bot de WhatsApp que lida com pedidos comerciais, chaves Pix, telefones e endereços de oficinas precisa nascer seguro — validando `X-Hub-Signature-256` da Meta, ativando RLS no Supabase, protegendo o `/admin` e evitando vazamento de dados pessoais.
2. **`especialista-dados-supabase` (Dados & PostgreSQL):** Garante que o banco cresça com migrações versionadas, busca rápida de peças/códigos OEM (`pg_trgm`), idempotência de webhooks (`processed_webhook_events`) e rastreio real de disparos (`quote_dispatches`).
3. **`arquiteto-integracoes-mcp` (Integrações & MCP):** Cuida especificamente dos contratos da WhatsApp Cloud API (janela de 24h, templates de utilidade, botões), links de afiliados do Mercado Livre e configuração/desenvolvimento de servidores MCP.
4. **`engenheiro-qa-testes` (QA & Simulação):** Permite testar todo o fluxo do bot (incluindo respostas bagunçadas de lojas no WhatsApp, mensagens duplicadas e empates no ranking) **antes** de colocar oficinas reais para testar.

---

## Como Acionar Cada Agente/Skill no Dia a Dia

Basta mencionar o objetivo ou o nome do agente no chat, por exemplo:
- *"Peça ao `engenheiro-seguranca` para revisar meu SQL e o webhook antes do deploy."*
- *"Use o `especialista-dados-supabase` para gerar a migração inicial com RLS e índices."*
- *"Com o `arquiteto-integracoes-mcp`, vamos configurar o MCP do Supabase e o simulador de webhook."*
- *"Peça ao `engenheiro-qa-testes` para criar os testes de `routing-score.ts` e `rank-offers.ts`."*
- *"Use o `arquiteto-mvp` para implementar a Etapa 1 do MVP."*

---

## Localização das Skills Criadas

```text
.agents/
└── skills/
    ├── pesquisador-mercado/SKILL.md
    ├── analista-viabilidade/SKILL.md
    ├── estrategista-produto/SKILL.md
    ├── arquiteto-estrutura-site/SKILL.md
    ├── consultor-stack-linguagens/SKILL.md
    ├── arquiteto-mvp/SKILL.md
    ├── engenheiro-seguranca/SKILL.md
    ├── especialista-dados-supabase/SKILL.md
    ├── especialista-erp-pecas/SKILL.md
    ├── arquiteto-integracoes-mcp/SKILL.md
    └── engenheiro-qa-testes/SKILL.md
```
