# Guia Prático de MCPs — Central de Autopeças via WhatsApp

> Este guia explica **quais MCPs realmente fazem diferença** neste projeto, como conectá-los com segurança no Antigravity e quando vale (ou não vale) criar um servidor MCP próprio.

---

## 1. O Que é MCP e Para Que Vai Nos Ajudar Aqui?

O **MCP (Model Context Protocol)** conecta os agentes do Antigravity diretamente às suas ferramentas reais (como Supabase e Vercel) sem você precisar ficar copiando e colando SQL ou logs manualmente o tempo todo.

Neste projeto, a estratégia recomendada é **2 MCPs oficiais agora + 1 MCP customizado opcional depois**:

| MCP | Prioridade | Para que serve no nosso projeto | Quando ativar |
| :--- | :--- | :--- | :--- |
| **Supabase MCP** (Oficial) | **Alta (Essencial)** | Criar tabelas, aplicar migrações SQL, validar RLS, inspecionar sessões/ofertas e gerar tipos TypeScript direto do banco | **Antes de programar** |
| **Vercel MCP** (Oficial) | **Alta (Recomendado)** | Ver deploys, inspecionar logs do webhook do WhatsApp em tempo real e depurar erros de produção | **Antes do 1º deploy** |
| **`autopecas-dev-mcp`** (Customizado) | **Opcional (Fase 2)** | Simular webhooks da Meta assinados com HMAC, testar `routing-score` e `rank-offers` com dados fictícios direto do chat | **Depois do Bloco A/C do código** |

> **Regra de ouro do MVP:** não perca tempo construindo um servidor MCP customizado antes de ter o banco no Supabase e o fluxo principal funcionando. Comece com os MCPs oficiais (Supabase e Vercel).

---

## 2. Como Ativar os MCPs Oficiais (Caminho Mais Rápido)

No Antigravity, **Supabase** e **Vercel** já possuem plugins oficiais no Marketplace com MCP integrado:
1. Adicione o plugin **Supabase** (`antigravity-plugins-partners/plugin/supabase`) pelo card no chat ou no Gerenciador de Plugins.
2. Adicione o plugin **Vercel** (`antigravity-plugins-partners/plugin/vercel-plugin`).
3. Conecte sua conta (OAuth) no Gerenciador de Plugins.
4. Confira as ferramentas disponíveis em **Opções Adicionais (...) → MCP Servers**.

Com eles ativos, nossos agentes `especialista-dados-supabase`, `arquiteto-integracoes-mcp` e `arquiteto-mvp` conseguem:
- Aplicar o SQL completo + RLS + índices direto no seu projeto Supabase;
- Gerar automaticamente `src/types/database.ts` alinhado ao banco real;
- Ler os logs do webhook `/api/webhook/whatsapp` na Vercel assim que a Meta enviar uma mensagem de teste.

---

## 3. Como Configurar MCP Manualmente (`mcp_config.json`)

Se você precisar configurar um servidor MCP manualmente no Antigravity:
- **Local do arquivo global:** `~/.gemini/config/mcp_config.json` (no Windows: `C:\Users\Alexandre Junior\.gemini\config\mcp_config.json`).
- **Transportes suportados:**
  - **Stdio (local):** executa um comando local (`node`, `npx`, etc.).
  - **Streamable HTTP (remoto):** conecta via `url` em endpoint `/mcp` (o protocolo SSE legado não é suportado).

### Exemplo de estrutura (`mcp_config.json`)
```json
{
  "mcpServers": {
    "autopecas-dev-mcp": {
      "command": "node",
      "args": ["C:/Users/Alexandre Junior/OneDrive/Área de Trabalho/projetopeças/mcp-server/dist/index.js"],
      "env": {
        "LOCAL_WEBHOOK_URL": "http://localhost:3000/api/webhook/whatsapp",
        "WHATSAPP_APP_SECRET": "coloque_apenas_segredo_de_dev_aqui"
      }
    }
  }
}
```

---

## 4. Se Quisermos Criar Nosso Próprio MCP (`autopecas-dev-mcp`)

Quando o código do webhook estiver rodando localmente, podemos criar um pequeno servidor MCP em Node.js + TypeScript (`@modelcontextprotocol/sdk` + `zod`) com 3 ferramentas úteis para desenvolvimento e QA:

1. **`simular_mensagem_oficina`** — monta um payload real da Meta Cloud API, calcula a assinatura `X-Hub-Signature-256` correta e envia um `POST` para `http://localhost:3000/api/webhook/whatsapp`.
2. **`simular_resposta_afiliado`** — simula 3 lojas respondendo preço e prazo diferentes para uma cotação ativa e valida o disparo do Top 3.
3. **`inspecionar_sessao_whatsapp`** — consulta rapidamente o estado atual de um telefone em `whatsapp_sessions` e as últimas ofertas em `quote_offers`.

### Boas Práticas Obrigatórias ao Criar um MCP Local (Stdio)
- **Nunca use `console.log()`** no código do MCP `stdio` — `stdout` é exclusivo para mensagens JSON-RPC do protocolo. Use sempre `console.error()` para logs de depuração.
- **Valide todas as entradas com `zod`** (evita payloads malformados).
- **Segurança:** nunca salve `SUPABASE_SERVICE_ROLE_KEY`, tokens da Meta ou `WHATSAPP_APP_SECRET` de produção dentro do repositório Git. Use variáveis de ambiente locais (`env` no `mcp_config.json` global, fora do Git).
- **Apenas ambiente de desenvolvimento:** o simulador MCP deve apontar somente para `localhost` ou banco de homologação, nunca para o banco/WhatsApp de produção.

---

## 5. Próximo Passo Prático para Você

1. Instale/conecte o plugin **Supabase** (e **Vercel**, se já tiver conta) no Antigravity.
2. Crie o projeto no Supabase (região São Paulo).
3. Me avise quando estiver conectado — vamos usar o `especialista-dados-supabase` + `engenheiro-seguranca` para revisar e aplicar o schema SQL seguro (com RLS, `processed_webhook_events` e `quote_dispatches`) antes de iniciarmos o código Next.js!
