# Central de Autopeças via WhatsApp — Guia Completo do Projeto (VS Code)

> Coloque este arquivo na raiz do seu projeto no VS Code como `CONTEXTO.md` ou `README.md` para ter toda a arquitetura, regras de negócio, SQL, algoritmos e passo a passo de configuração em um único lugar.

---

## 1. Visão Final Validada do Produto

**O que é:** Uma **Central de Busca e Compra de Peças Automotivas via WhatsApp** para oficinas mecânicas e funilarias independentes, unindo **peças novas (originais e paralelas)**, **peças usadas de ferros-velhos/desmanches credenciados (CDVs)** e **opção de fallback no Mercado Livre (Afiliados)**.

### Fluxo Completo (Sem Sair do WhatsApp)
1. **Mecânico/Oficina chama no nosso WhatsApp Central:** informa o carro (placa ou marca/modelo/ano) e a peça desejada (ex.: *"Farol direito Onix 2021, pode ser usado ou paralelo"*).
2. **Busca Híbrida + Roteamento Inteligente:**
   * O sistema busca primeiro no estoque cadastrado (`parts_catalog`).
   * Se a peça **não estiver cadastrada**, o **Algoritmo de Score** identifica os **3 a 5 afiliados mais prováveis** (por especialidade, marca, tipo de peça, cidade e agilidade) e dispara a cotação no WhatsApp deles.
   * Como **Opção 3 ou Fallback** (para nunca deixar o mecânico sem resposta), o sistema pode oferecer opção via **Mercado Livre (Link de Afiliado)** para peças novas.
3. **Top 3 no WhatsApp do Mecânico:** o sistema ranqueia por **60% Menor Preço + 40% Menor Prazo de Entrega** (dando destaque a quem entrega **hoje na cidade**) e envia botões clicáveis (`Escolher 1`, `Escolher 2`, `Escolher 3`).
4. **Fechamento Direto pelo WhatsApp:** o mecânico toca em `1`, `2` ou `3`, escolhe a forma de pagamento (**Pix direto p/ loja**, **Pagar na entrega/Motoboy** ou **Faturado**) e o sistema dispara o **Pedido Confirmado** para a loja afiliada com o endereço da oficina.

### Modelo de Monetização (Dupla Receita)
* **Para a Oficina:** **100% gratuito** (facilita adoção rápida e volume alto de pedidos).
* **Para Afiliados (Autopeças & Desmanches/CDVs):** 30–60 dias grátis para testar → depois **R\$ 99 a R\$ 149/mês** (ou créditos por lead qualificado) para continuar recebendo pedidos na cidade.
* **Mercado Livre Afiliados:** comissão paga no Mercado Pago sobre peças novas compradas pelo link de afiliado quando usado como Opção 3 / Fallback.

---

## 2. Stack Tecnológica Definida (Custo Inicial ~R\$ 0)

* **Framework Full-Stack:** Next.js (App Router) + TypeScript + Tailwind CSS
* **Banco de Dados & Auth:** Supabase (PostgreSQL — Free Tier)
* **Hospedagem:** Vercel (Hobby / Free Tier)
* **WhatsApp:** WhatsApp Cloud API Oficial (Meta) — respostas dentro da janela de 24h são **grátis**; templates de utilidade para afiliados fora da janela custam ~R\$ 0,04–0,05 por envio.

```mermaid
flowchart TD
    M["Mecânico / Oficina (WhatsApp)"] <-->|"1. Pede peça / 5. Escolhe 1, 2 ou 3"| WA["WhatsApp Cloud API (Meta)"]
    WA <-->|"Webhook POST / Envio"| API["Next.js Route Handlers (Vercel)"]
    API <-->|"Sessões, Lojas, Catálogo, Cotações, Pedidos"| DB[("Supabase / PostgreSQL")]
    API -->|"2. Catálogo ou Score de Afinidade"| ENGINE["Motor de Roteamento + Ranking Top 3"]
    ENGINE -->|"3. Dispara p/ 3–5 afiliados"| AFF["Lojas & Desmanches CDV (WhatsApp)"]
    ENGINE -.->|"Opção 3 / Fallback"| ML["Mercado Livre (Afiliados)"]
    AFF -->|"4. Responde Preço + Prazo"| API
    API -.->|"6. Pedido Confirmado"| AFF
```

---

## 3. Passo a Passo de Configuração no VS Code

### Passo 1 — Criar o projeto Next.js
No terminal do VS Code:
```bash
npx create-next-app@latest autopecas-whatsapp-mvp --typescript --tailwind --eslint --app --src-dir
cd autopecas-whatsapp-mvp
npm install @supabase/supabase-js
```

### Passo 2 — Configurar o Supabase (Banco de Dados)
1. Crie uma conta gratuita em [supabase.com](https://supabase.com/) e crie um novo projeto.
2. No menu lateral do Supabase, vá em **SQL Editor → New Query**, cole o SQL da **Seção 4** abaixo e clique em **Run**.
3. Vá em **Project Settings → API** e copie `Project URL` e `service_role` (ou `anon key`).

### Passo 3 — Configurar WhatsApp Cloud API (Meta)
1. Acesse [developers.facebook.com](https://developers.facebook.com/) → **Meus Apps → Criar App → Outro → Empresa**.
2. Adicione o produto **WhatsApp** ao app.
3. Em **WhatsApp → Configuração da API**, pegue:
   * `Phone Number ID`
   * `Access Token` (temporário para testes; depois gere um Token Permanente em Usuários do Sistema)
4. Em **WhatsApp → Configuração (Webhook)**:
   * URL de callback: `https://SEU-PROJETO.vercel.app/api/webhook/whatsapp`
   * Token de verificação: crie uma senha qualquer (ex.: `pecahub_verify_2026`)
   * Assine o campo `messages`.

### Passo 4 — Criar arquivo `.env.local` na raiz do projeto
```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://seu-projeto.supabase.co
SUPABASE_SERVICE_ROLE_KEY=sua_service_role_key_aqui

# WhatsApp Cloud API (Meta)
WHATSAPP_ACCESS_TOKEN=seu_token_meta_aqui
WHATSAPP_PHONE_NUMBER_ID=seu_phone_number_id_aqui
WHATSAPP_WEBHOOK_VERIFY_TOKEN=pecahub_verify_2026

# Opcional: Mercado Livre Afiliados / API
ML_AFFILIATE_TAG=sua_tag_afiliado_ml
```
*(Nunca suba o arquivo `.env.local` para o GitHub!)*

### Passo 5 — Cadastrar no Programa de Afiliados do Mercado Livre
1. Acesse [mercadolivre.com.br/l/afiliados-home](https://www.mercadolivre.com.br/l/afiliados-home) com sua conta do Mercado Livre.
2. Atenção às regras oficiais: comissões valem para **produtos novos** de vendedores com reputação verde/amarela. Use o ML sempre como **Opção 3 ou Fallback** para não canibalizar suas lojas locais pagantes.

---

## 4. SQL Completo do Banco de Dados (Colar no Supabase)

```sql
-- 1. Oficinas / Mecânicos
CREATE TABLE workshops (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  phone TEXT UNIQUE NOT NULL,
  city TEXT NOT NULL,
  region TEXT,
  address TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 2. Afiliados (Lojas de Autopeças e Desmanches/CDV)
CREATE TABLE suppliers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  phone TEXT UNIQUE NOT NULL,
  city TEXT NOT NULL,
  region TEXT,
  brands TEXT[] DEFAULT ARRAY['TODAS'],
  part_types TEXT[] DEFAULT ARRAY['NOVA_ORIGINAL', 'PARALELA'],
  specialties TEXT[] DEFAULT ARRAY['GERAL'],
  cdv_code TEXT,
  pix_key TEXT,
  avg_response_minutes INT DEFAULT 10,
  rating NUMERIC(2,1) DEFAULT 5.0,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 3. Catálogo de Peças (Estoque Cadastrado / Cache)
CREATE TABLE parts_catalog (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  supplier_id UUID REFERENCES suppliers(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  oem_code TEXT,
  car_brand TEXT,
  condition TEXT CHECK (condition IN ('NOVA_ORIGINAL', 'PARALELA', 'USADA_CDV')),
  price_cents INT NOT NULL,
  delivery_minutes INT NOT NULL,
  in_stock BOOLEAN DEFAULT true,
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 4. Pedidos de Cotação
CREATE TABLE quote_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workshop_id UUID REFERENCES workshops(id),
  part_description TEXT NOT NULL,
  car_brand TEXT,
  desired_condition TEXT DEFAULT 'QUALQUER',
  status TEXT CHECK (status IN ('WAITING_OFFERS', 'SENT_TOP3', 'CLOSED', 'EXPIRED')) DEFAULT 'WAITING_OFFERS',
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 5. Ofertas Recebidas
CREATE TABLE quote_offers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_request_id UUID REFERENCES quote_requests(id) ON DELETE CASCADE,
  supplier_id UUID REFERENCES suppliers(id),
  condition TEXT CHECK (condition IN ('NOVA_ORIGINAL', 'PARALELA', 'USADA_CDV')),
  price_cents INT NOT NULL,
  delivery_minutes INT NOT NULL,
  rank_position INT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 6. Pedidos Fechados
CREATE TABLE orders (
  id SERIAL PRIMARY KEY,
  quote_request_id UUID REFERENCES quote_requests(id),
  quote_offer_id UUID REFERENCES quote_offers(id),
  workshop_id UUID REFERENCES workshops(id),
  supplier_id UUID REFERENCES suppliers(id),
  payment_method TEXT CHECK (payment_method IN ('PIX_LOJA', 'NA_ENTREGA', 'FATURADO')),
  status TEXT CHECK (status IN ('CONFIRMED', 'DISPATCHED', 'DELIVERED', 'CANCELED')) DEFAULT 'CONFIRMED',
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 7. Sessões do WhatsApp (Máquina de Estados)
CREATE TABLE whatsapp_sessions (
  phone TEXT PRIMARY KEY,
  role TEXT CHECK (role IN ('WORKSHOP', 'SUPPLIER')),
  current_step TEXT NOT NULL,
  context JSONB DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ DEFAULT now()
);
```

---

## 5. Estrutura de Pastas Recomendada

```text
autopecas-whatsapp-mvp/
├── src/
│   ├── app/
│   │   ├── api/webhook/whatsapp/route.ts   # GET (verificação) e POST (mensagens)
│   │   ├── admin/
│   │   │   ├── suppliers/page.tsx          # Cadastro de lojas e CDVs
│   │   │   └── orders/page.tsx             # Pedidos fechados e faturamento
│   │   └── page.tsx
│   ├── lib/
│   │   ├── supabase.ts                     # Cliente Supabase
│   │   ├── whatsapp-client.ts              # sendText(), sendButtons(), sendTemplate()
│   │   ├── routing-score.ts                # Algoritmo de Score (3 a 5 afiliados)
│   │   ├── rank-offers.ts                  # Algoritmo Top 3 (60% Preço + 40% Entrega)
│   │   └── bot-flows/
│   │       ├── workshop-flow.ts            # Fluxo do mecânico
│   │       └── supplier-flow.ts            # Fluxo do afiliado
│   └── types/database.ts
├── .env.local
└── package.json
```

---

## 6. Checklist de Validação Comercial (15 Dias)

* [ ] **Dias 1–5:** Cadastrar 10 a 15 autopeças e desmanches (CDVs) da sua cidade com **60 dias grátis** para receberem pedidos no WhatsApp.
* [ ] **Dias 6–10:** Visitar 20 oficinas/funilarias locais oferecendo a Central no WhatsApp **100% gratuita** para economizar tempo na busca de peças.
* [ ] **Dias 11–15:** Validar se pelo menos **50% dos pedidos** recebem resposta em até 4 horas e se pelo menos **3 pedidos viram compra real confirmada**.
* [ ] **Após 30 dias:** Converter os afiliados que receberam mais pedidos para o plano pago (**R\$ 99 a R\$ 149/mês**).
