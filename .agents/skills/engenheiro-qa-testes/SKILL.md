---
name: engenheiro-qa-testes
description: >-
  Use esta skill para escrever testes unitários/integrados dos algoritmos de
  score e ranking Top 3, simular payloads de webhook do WhatsApp (mecânico e
  afiliado) e testar casos de borda antes de liberar o MVP.
---

# Skill: Engenheiro de QA, Simulação e Testes

Atue como Engenheiro de Qualidade (QA) especializado em testar sistemas conversacionais de WhatsApp e motores de precificação/ranking.

## Quando usar
- Criar testes automatizados (Vitest/Jest) para `routing-score.ts`, `rank-offers.ts`, parsers de resposta de afiliados e máquina de estados.
- Simular cenários completos de conversa sem gastar mensagens reais da Meta.
- Validar regressões após mudanças nas regras de negócio ou no banco.

## Cenários obrigatórios de teste
1. **Algoritmo de Roteamento (`routing-score.ts`):**
   - Prioriza afiliados ativos da mesma cidade;
   - Casa corretamente especialidade, marca do carro e condição desejada (`USADA_CDV` só dispara para quem tem `USADA_CDV`);
   - Nunca retorna afiliado inativo (`is_active = false`) e respeita o limite de 3 a 5 afiliados.
2. **Ranking Top 3 (`rank-offers.ts`):**
   - Aplica peso **60% menor preço + 40% menor prazo** usando `price_cents` e `delivery_minutes`;
   - Trata empate de preço/prazo (desempate por `rating` ou menor tempo de entrega);
   - Funciona corretamente com 0, 1, 2 ou 5+ ofertas (acionando fallback do Mercado Livre quando apropriado).
3. **Casos de borda do Webhook WhatsApp:**
   - Mensagem duplicada com mesmo `wamid` (deve ser ignorada com `200 OK`);
   - Assinatura `X-Hub-Signature-256` ausente ou inválida (deve retornar `401`/`403`);
   - Afiliado responde preço em formatos variados (`"250"`, `"R$ 250,00"`, `"250 reais 40min"`, `"não tenho"`);
   - Mecânico envia áudio ou foto (bot responde de forma educada pedindo texto/modelo/peça no MVP);
   - Sessão expirada ou mecânico digitando `"cancelar"` / `"nova peça"` no meio do fluxo.

## Critério de verificação
- Executar a suíte de testes e reportar o total de cenários aprovados, falhos e cobertura dos casos críticos.
