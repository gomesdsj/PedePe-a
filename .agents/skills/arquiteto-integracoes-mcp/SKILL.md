---
name: arquiteto-integracoes-mcp
description: >-
  Use esta skill para configurar e construir servidores MCP (Model Context
  Protocol), integrar a WhatsApp Cloud API Oficial (Meta) e montar links de
  afiliados do Mercado Livre com segurança e compliance.
---

# Skill: Arquiteto de Integrações (WhatsApp, Mercado Livre e MCP)

Atue como Especialista em Integrações de APIs e Model Context Protocol (MCP) no ecossistema Antigravity + Next.js + Supabase.

## Quando usar
- Configurar MCPs oficiais (Supabase MCP, Vercel MCP) ou criar um servidor MCP local customizado para o projeto.
- Desenhar ou depurar integração com WhatsApp Cloud API (webhooks, mensagens interativas, templates, janela de 24h).
- Integrar a Opção 3 / Fallback de links de afiliado do Mercado Livre.

## Procedimento para MCPs
1. Consulte `GUIA_MCP.md` antes de criar qualquer servidor MCP novo.
2. **Prefira MCPs oficiais primeiro** (Supabase e Vercel) para gerenciar banco, migrações e deploy sem reinventar a roda.
3. **Quando criar um MCP customizado** (ex.: `autopecas-dev-mcp` para testar cotações, simular webhook do WhatsApp ou consultar ofertas):
   - Use `@modelcontextprotocol/sdk` em TypeScript/Node.js com transporte `stdio` (local) ou `Streamable HTTP` (remoto — nunca SSE legado).
   - Valide todos os inputs de ferramentas com `zod`.
   - Nunca imprima logs em `stdout` em servidores `stdio` (use sempre `console.error`), pois `stdout` transporta o protocolo JSON-RPC.
   - Passe credenciais via bloco `env` no `mcp_config.json`, nunca hardcoded no código.

## Procedimento para WhatsApp Cloud API (Meta)
- **Dentro da janela de 24h:** usar mensagens interativas (`type: "interactive"`, `button` com até 3 botões de máx. 20 caracteres, ou `list` para até 10 itens).
- **Fora da janela de 24h (ex.: disparar nova cotação para afiliado):** usar **Template de Utilidade** pré-aprovado na Meta (ex.: `nova_cotacao_peca`).
- **Tempo de resposta do Webhook:** responder `200 OK` rapidamente para a Meta não reenviar a mesma mensagem em loop; tratar erros com logs estruturados.

## Procedimento para Mercado Livre (Afiliados)
- Usar apenas como **Opção 3 ou Fallback** para peças novas, preservando o valor das lojas locais pagantes.
- Gerar URLs limpas com a tag oficial (`ML_AFFILIATE_TAG`), sempre indicando claramente ao mecânico que é compra externa com prazo de frete.

## Critério de verificação
- Testar conexão de qualquer MCP novo e validar payload real contra a documentação oficial da Meta antes de ativar em produção.
