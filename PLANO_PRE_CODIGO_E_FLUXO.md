# Plano Pré-Código e Fluxo Principal — Central de Autopeças via WhatsApp

> Leia e valide este roteiro **antes de escrever a primeira linha de código**. Ele evita retrabalho no banco de dados, bloqueios na API da Meta, falhas de segurança e perda de tempo com funcionalidades fora do MVP.

---

## 1. Como Vamos Fazer ANTES de Programar (5 Etapas)

### Etapa 0 — Decisões de Produto e Validação Rápida (Dia 0)
Antes de abrir o editor de código, feche estas 4 definições simples:
1. **Cidade-piloto:** qual cidade/região vai rodar o teste inicial de 15 dias?
2. **Número exclusivo de WhatsApp:** tenha um chip/número dedicado (que **não** esteja em uso no WhatsApp pessoal ou WhatsApp Business app, pois a Cloud API exige número livre).
3. **Janela de espera de cotações (SLA do MVP):** ex.: assim que chegarem **3 ofertas** (ou após **15 minutos** do disparo, o que vier primeiro), enviamos o Top 3 ao mecânico.
4. **Lista inicial de teste:** separe 2 telefones de teste (um simulando **Oficina** e outro simulando **Autopeça/CDV**) para validar o fluxo ponta a ponta antes de convidar clientes reais.

### Etapa 1 — Contas e Infraestrutura Gratuita (Custo R\$ 0)
Crie/configure as 4 contas base:
1. **GitHub:** crie um repositório privado (ex.: `autopecas-whatsapp-mvp`) com `.gitignore` protegendo `.env.local`.
2. **Supabase:** crie o projeto na região mais próxima (`South America (São Paulo)`).
3. **Vercel:** conecte ao GitHub para deploys automáticos com HTTPS (a Meta exige HTTPS válido para o Webhook).
4. **Meta for Developers (WhatsApp Cloud API):**
   - Crie o App tipo **Empresa** e adicione o produto **WhatsApp**;
   - Pegue `Phone Number ID`, `Access Token` e o **`App Secret`** (essencial para validar a assinatura `X-Hub-Signature-256` por segurança);
   - Cadastre pelo menos **1 Template de Utilidade** (ex.: `nova_cotacao_peca`) para disparar cotações aos afiliados fora da janela de 24h.

### Etapa 2 — Conectar os MCPs (Aceleradores do Desenvolvimento)
Antes de criar tabelas manualmente no navegador, conecte os MCPs oficiais (detalhes completos em `GUIA_MCP.md`):
- **Supabase MCP** → permite criar/inspecionar tabelas, rodar migrações versionadas, conferir RLS e consultar dados de teste direto daqui.
- **Vercel MCP** → permite acompanhar deploys, variáveis de ambiente e logs do webhook em tempo real.

### Etapa 3 — Fechar o Banco de Dados Seguro (Evolução do SQL Base)
Além das 7 tabelas já definidas em `PROJETO_CENTRAL_WHATSAPP_PECAS.md`, adicionaremos **3 proteções essenciais** antes de subir o schema no Supabase:
1. **Tabela `processed_webhook_events` (`wamid`):** evita processar a mesma mensagem duas vezes caso a Meta reenvie o webhook.
2. **Tabela `quote_dispatches`:** registra exatamente para quais 3–5 afiliados cada cotação foi disparada, permitindo medir tempo médio de resposta (`avg_response_minutes`), evitar resposta duplicada e saber quando todos responderam.
3. **Row Level Security (`ENABLE ROW LEVEL SECURITY`) + Índices:** ativa RLS em todas as tabelas e cria índices em `suppliers(city, is_active)` e `parts_catalog` (`pg_trgm`) para busca rápida de peças.

### Etapa 4 — Validar o Fluxo Principal (Abaixo) e Só Então Codar por Blocos
Quando formos programar, seguiremos uma ordem segura e testável (sem pular etapas):
1. **Bloco A (Núcleo Puro + Testes):** criar Next.js + `src/types/database.ts` + `routing-score.ts` + `rank-offers.ts` + testes automatizados com o `engenheiro-qa-testes`.
2. **Bloco B (Banco + Segurança):** subir migração SQL com RLS via `especialista-dados-supabase` e auditar com `engenheiro-seguranca`.
3. **Bloco C (Webhook + Bot):** implementar `whatsapp-client.ts`, validação HMAC `X-Hub-Signature-256`, `workshop-flow.ts` e `supplier-flow.ts`.
4. **Bloco D (Painel Admin Protegido):** telas `/admin/suppliers` e `/admin/orders` com login via Supabase Auth.
5. **Bloco E (Simulação Fim a Fim + Deploy):** testar conversa completa (Oficina ↔ Bot ↔ Afiliado ↔ Pedido Confirmado) e subir na Vercel.

---

## 2. Desenho Completo do Fluxo Principal (WhatsApp)

### Visão Geral de Ponta a Ponta

```mermaid
flowchart TD
    A["Mecânico envia mensagem no WhatsApp"] --> B{"Webhook POST /api/webhook/whatsapp"}
    B -->|"1. Valida X-Hub-Signature-256"| C{"wamid já processado?"}
    C -->|"Sim"| Z["Ignora e retorna 200 OK"]
    C -->|"Não"| D{"Quem é o número?"}

    D -->|"Afiliado cadastrado (suppliers)"| SUP["Fluxo do Afiliado (supplier-flow)"]
    D -->|"Oficina (workshops) ou Novo"| WK["Fluxo da Oficina (workshop-flow)"]

    WK --> E["Coleta: Veículo + Peça + Condição"]
    E --> F{"Existe no parts_catalog?"}
    F -->|"Sim (3+ opções)"| RANK["Ranking Top 3 (60% Preço + 40% Entrega)"]
    F -->|"Não / Poucas opções"| SCORE["Algoritmo de Score (3 a 5 afiliados)"]
    SCORE --> DISPATCH["Dispara Cotação no WhatsApp dos Afiliados"]
    DISPATCH --> SUP
    SUP -->|"Afiliado responde Preço + Prazo"| OFFER["Salva em quote_offers"]
    OFFER --> CHECK{"3 ofertas ou SLA atingido?"}
    CHECK -->|"Sim"| RANK
    CHECK -->|"Não"| WAIT["Aguarda demais afiliados"]

    RANK --> ML{"Menos de 3 ofertas locais?"}
    ML -->|"Sim"| ADDML["Completa Opção 3 com Mercado Livre (Afiliado)"]
    ML -->|"Não"| SEND3["Envia Top 3 com botões (1, 2, 3)"]
    ADDML --> SEND3

    SEND3 --> PICK["Mecânico clica em Escolher 1, 2 ou 3"]
    PICK --> PAY["Mecânico escolhe pagamento: Pix Loja / Na Entrega / Faturado"]
    PAY --> ORDER["Cria Pedido em orders (CONFIRMED)"]
    ORDER --> NOTIFY["Envia Pedido Confirmado + Endereço para a Loja e Resumo + Pix para a Oficina"]
```

---

### 2.1 Máquina de Estados — Fluxo da Oficina (`WORKSHOP`)

```mermaid
stateDiagram-v2
    [*] --> ONBOARDING_NAME : Número novo
    ONBOARDING_NAME --> ONBOARDING_CITY : Informou nome da oficina
    ONBOARDING_CITY --> ONBOARDING_ADDRESS : Informou cidade
    ONBOARDING_ADDRESS --> IDLE : Informou endereço

    [*] --> IDLE : Oficina já cadastrada
    IDLE --> ASK_CONDITION : Envia pedido (ex: Farol direito Onix 2021)
    ASK_CONDITION --> WAITING_OFFERS : Escolhe botão (Nova / Usada CDV / Qualquer)
    WAITING_OFFERS --> SELECTING_OFFER : Bot envia Top 3 (botões 1, 2, 3)
    SELECTING_OFFER --> SELECTING_PAYMENT : Clica em 1, 2 ou 3
    SELECTING_PAYMENT --> IDLE : Escolhe pagamento e confirma pedido

    ASK_CONDITION --> IDLE : Digita "cancelar"
    WAITING_OFFERS --> IDLE : Digita "cancelar" ou expira
    SELECTING_OFFER --> IDLE : Digita "cancelar"
    SELECTING_PAYMENT --> IDLE : Digita "cancelar"
```

#### Exemplos de Mensagens (Mobile-First, Máx. 3 Botões)

1. **Oficina pede a peça:**
   > *"Farol direito Onix 2021"*
2. **Bot pergunta a condição (3 botões — limite da Meta):**
   > *"Beleza! Para **Farol direito Onix 2021**, qual tipo de peça você prefere?"*
   > Botões: `[Nova / Paralela]` | `[Usada (CDV)]` | `[Qualquer uma]`
3. **Bot confirma busca:**
   > *"Show! Já consultei as lojas e desmanches da sua cidade. Assim que chegarem as melhores opções, te mando o Top 3 aqui."*
4. **Bot envia o Top 3 (com botões clicáveis):**
   > *"Encontrei as 3 melhores opções para **Farol direito Onix 2021**:*
   >
   > *1️⃣ **R\$ 320,00** — Usada CDV • Entrega **Hoje em 45 min** (Desmanche Central)*
   > *2️⃣ **R\$ 410,00** — Paralela Nova • Entrega **Hoje em 30 min** (AutoPeças Brasil)*
   > *3️⃣ **R\$ 489,00** — Nova (Mercado Livre) • Entrega **2 dias** *(link externo)*
   >
   > *Qual opção deseja fechar?"*
   > Botões: `[Escolher 1]` | `[Escolher 2]` | `[Ver Opção 3]`
5. **Bot pergunta a forma de pagamento (se escolher loja local 1 ou 2):**
   > *"Ótima escolha! Como prefere pagar direto para a loja?"*
   > Botões: `[Pix p/ Loja]` | `[Pagar na Entrega]` | `[Faturado]`
6. **Pedido Confirmado (Oficina + Afiliado):**
   - **Para a Oficina:** número do pedido (`#1042`), resumo da peça, valor, prazo estimado e chave Pix da loja (se escolheu Pix).
   - **Para a Loja Afiliada:** número do pedido (`#1042`), peça, valor combinado, forma de pagamento, nome/telefone da oficina e endereço completo para envio via motoboy.

---

### 2.2 Máquina de Estados — Fluxo do Afiliado (`SUPPLIER`)

Para que o dono da autopeça ou desmanche responda em **10 segundos no balcão**, o fluxo precisa ser super direto:

1. **Bot dispara cotação (Template de Utilidade se fora da janela de 24h):**
   > *"🔧 **Nova Cotação #482** (Sua Cidade)*
   > *Peça: **Farol direito Onix 2021***
   > *Preferência: Qualquer (Nova ou Usada CDV)*
   > *Você tem essa peça hoje?"*
   > Botões: `[Tenho a peça]` | `[Não tenho]`
2. **Se clicar em `[Não tenho]`:**
   - Marca `quote_dispatches.status = 'DECLINED'` e agradece em 1 linha.
3. **Se clicar em `[Tenho a peça]`:**
   - Bot pede condição (ou usa a padrão da loja) + preço e prazo numa única mensagem simples:
   > *"Ótimo! Responda com **preço e tempo de entrega em minutos** (ex.: `320 45min` ou `320 hoje 1h`)."*
4. **Parser tolerante (`supplier-flow.ts`):**
   - Aceita formatos reais de balcão: `"320"`, `"R$ 320,00 40 min"`, `"320 reais 1h"`, `"320,50 amanhã"`.
   - Converte para `price_cents` (`32000`) e `delivery_minutes` (`40`).
   - Se não entender o texto, pede confirmação com exemplo claro — nunca trava a sessão.

---

### 2.3 Regras dos 2 Algoritmos Centrais (`src/lib/`)

#### A) Algoritmo de Roteamento (`src/lib/routing-score.ts`)
Seleciona de **3 a 5 afiliados ativos** com maior afinidade (pontuação de 0 a 100):
- **Mesma cidade:** filtro prioritário (+35 pts; mesma região: +15 pts).
- **Tipo de peça compatível (`part_types`):** +25 pts (elimina quem não vende `USADA_CDV` quando a oficina pediu só usada).
- **Marca do carro (`brands`):** +20 pts para marca específica (+10 pts se `TODAS`).
- **Especialidade (`specialties`):** +10 pts (ex.: funilaria/faróis, motor, suspensão).
- **Agilidade + Avaliação (`avg_response_minutes`, `rating`):** até +10 pts (recompensa lojas que respondem rápido).

#### B) Algoritmo de Ranking Top 3 (`src/lib/rank-offers.ts`)
Ranqueia as ofertas recebidas normalizando preço e prazo entre 0 e 1:
- **60% Menor Preço** (`price_cents`)
- **40% Menor Prazo de Entrega** (`delivery_minutes`)
- **Bônus de desempate:** entrega no mesmo dia (`delivery_minutes <= 240`) e maior `rating` do fornecedor.
- **Fallback Mercado Livre:** entra como **Opção 3** somente quando há menos de 3 ofertas locais válidas (ou 0 ofertas após o timeout), evitando canibalizar as lojas pagantes.

---

### 2.4 Casos de Borda Que Já Vamos Prever no MVP
- **Mensagem duplicada da Meta:** bloqueada via `processed_webhook_events(wamid)`.
- **Áudio, imagem ou figurinha:** no MVP, o bot responde educadamente pedindo para digitar o modelo/ano e a peça em texto.
- **Nenhuma loja respondeu no prazo:** bot avisa a oficina, oferece link de fallback do Mercado Livre (se peça nova) ou opção de reenviar para lojas da região.
- **Oficina muda de ideia no meio:** palavras-chave globais (`cancelar`, `menu`, `nova peça`) resetam `whatsapp_sessions.current_step = 'IDLE'`.
- **Conflito de número (alguém é oficina e loja ao mesmo tempo):** no MVP, cada telefone tem 1 `role` fixo (`WORKSHOP` ou `SUPPLIER`), com `suppliers` checado primeiro.

---

## 3. Checklist Rápido "Pronto Para Programar"

Marque estes itens antes de rodarmos `create-next-app`:
- [ ] Cidade-piloto e 2 números de teste definidos.
- [ ] Projeto criado no **Supabase** (São Paulo).
- [ ] App criado no **Meta for Developers** (WhatsApp Cloud API + `App Secret` + `Phone Number ID`).
- [ ] Plugins MCP (**Supabase** e **Vercel**) conectados no Antigravity (veja `GUIA_MCP.md`).
- [ ] Fluxo Principal acima revisado e aprovado por você.
