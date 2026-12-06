# Histórico de Versões e Deploys (Rollback Rápido) — PedePeça

> Use este arquivo para identificar exatamente o que entrou em cada entrega no GitHub e voltar rapidamente para uma versão anterior em caso de bug (`git checkout <tag>` ou `git revert <hash>`).

---

## `v0.3.0-oficinas-pedidos-financeiro-configuracoes-termos` *(Deploy em produção)*
- **CRM de Oficinas Mecânicas e Funilarias (`/admin/oficinas`):**
  - Cadastro, edição, busca, filtros por cidade/status, pausa/reativação e exclusão segura de oficinas compradoras (`public.workshops`), com KPIs de volume comprado e botão **Abrir no WhatsApp** (`/admin?conversa=<telefone>`).
- **Mesa Completa de Cotações, Ranking Top 3 e Fechamento de Pedidos (`/admin/pedidos`):**
  - Abertura manual de cotações (`quote_requests`) com execução automática do algoritmo de pontuação local (`quote_dispatches`).
  - Registro de ofertas de lojas/CDVs (`quote_offers`) com preenchimento em 1 clique pelo Estoque ERP e recálculo automático do **Ranking Top 3** (60% preço + 40% prazo).
  - Fechamento de pedido (`orders`) congelando valor em centavos, carimbando protocolo `PP-AAAAMMDD-NNNN` na sessão WhatsApp ativa e realizando baixa opcional de estoque (`SAIDA_VENDA`) no livro-razão `stock_movements`.
- **Financeiro, Planos das Lojas e Exportação CSV (`/admin/financeiro`):**
  - Painel de GMV transacionado, ticket médio, breakdown por forma de pagamento (`Pix p/ Loja`, `Na Entrega`, `Faturado`), ranking de lojas, simulador de MRR por mensalidade fixa, gestão rápida de planos (`TRIAL`/`ACTIVE`/`PAUSED`), patrimônio/margem do ERP e exportação CSV UTF-8 protegida contra CSV Formula Injection.
- **Configurações da Central, Minha Conta e Diagnóstico (`/admin/configuracoes`):**
  - Edição de nome de exibição, alteração de senha diretamente no Supabase Auth (`updateUser`) e diagnóstico ao vivo de todas as 15 tabelas (`0001`–`0013`), variáveis booleanas (sem expor segredos) e URL copiável do Webhook Meta.
- **Compliance Público (`/termos`):**
  - Nova página pública **Termos de Uso** cobrindo intermediação B2B, Lei do Desmanche CDV (`12.977/2014`), responsabilidade direta de pagamento/NF/garantia e LGPD, vinculada nos rodapés de `/` e `/privacidade`.

## `v0.2.2-encerrar-somente-atendente-humano` (`b041fb9`)
- **Central WhatsApp (`/admin`) e Back-end (`acoesAtendimento.ts`):** o botão **Encerrar** (topo da conversa e painel de Detalhes) e a ação `encerrarEArquivarConversaAdmin` passam a ficar visíveis e permitidos **exclusivamente depois que o atendente clicar em Assumir** (`bot_paused = true`).

## `v0.2.1-encerramento-arquivo-protocolo-compra` (`e9ff8dd`)
- **Protocolo da Conversa a partir do Momento da Compra (`PP-AAAAMMDD-NNNN`):**
  - Emissão automática pelo motor do WhatsApp (`orquestradorRespostaAutomatica.ts`) assim que o cliente confirma a peça, entra em escolha de pagamento/Pix/despacho ou envia comprovante, além de botão manual **Gerar e Enviar Protocolo** na Central WhatsApp (`/admin`) e variável `{{protocolo}}` no editor de fluxos.
- **Botão Encerrar + Arquivo Permanente de Conversas (`/admin/arquivados`):**
  - Botão **Encerrar** na Central WhatsApp (`/admin`) com modal de motivo (`Compra concluída`, `Cotação enviada`, `Peça indisponível`, `Dúvida resolvida`, `Cancelado`), observação interna e envio opcional da mensagem de despedida com protocolo ao cliente.
  - Nova tela **Conversas Arquivadas (`/admin/arquivados`)** com KPIs, busca por número do protocolo (`PP-...`), cliente, telefone ou conteúdo, visualização completa das mensagens/fotos/áudios preservados e botão **Reabrir na Central**.
  - Reabertura automática de sessão nos webhooks (Meta Oficial e Baileys Local) caso o cliente mande uma nova mensagem após o encerramento, mantendo o ciclo anterior arquivado separadamente.
- **Ponte Baileys Local (`ferramentas/ponte-baileys-teste/servidor.mjs`):** uso prioritário de `fetchLatestWaWebVersion` eliminando erro `405` na reconexão automática.
- **Migração SQL:** `0013_protocolo_compra_e_conversas_arquivadas.sql` (`archived_conversations`, `protocol_number`, `status` em `whatsapp_sessions` e `archive_id` em `whatsapp_messages`, com RLS granular).

## `v0.2.0-whatsapp-ia-erp-fluxos-filas` (`66b2e8f`)
- **Sidebar com Submenus Expansíveis + Back-end Completo de Configurações:**
  - **Atendimento:** `Central WhatsApp` (`/admin`), nova tela **Mensagens Rápidas** (`/admin/mensagens-rapidas` com atalhos `/comando`, variáveis `{nome}`/`{peca}`, filtros e integração ao vivo no chat ao digitar `/`) e `Pedidos`.
  - **WhatsApp, Bot e IA:** `API WhatsApp e Canais` (`/admin/canais`), `Fluxo do Chatbot` (`/admin/fluxos`) e nova tela **Chatbot com IA** (`/admin/chatbot-ia` com Google Gemini, OpenAI, Anthropic ou API compatível com proteção anti-SSRF, API Key criptografada em AES-256-GCM, prompt do balcão, horário comercial, gatilhos de transbordo para humano e simulador real).
  - **Usuários e Permissões (RBAC):** novas telas **Equipe e Usuários** (`/admin/usuarios` criando contas reais no Supabase Auth + proteção contra auto-bloqueio do último `SUPER_ADMIN`) e **Perfis e Permissões** (`/admin/usuarios/permissoes` com matriz RBAC validada no back-end e RLS).
- **Conectar WhatsApp — API Oficial da Meta + Teste Gratuito + Laboratório Local Baileys (`/admin/canais` e `/api/webhook/whatsapp`):** tela dedicada com abas **Número de Teste Gratuito (Meta Sandbox — até 5 celulares reais)**, **Produção Oficial** e (exclusivamente em ambiente local) **Celular Teste QR (Baileys)** via ponte isolada (`ferramentas/ponte-baileys-teste`, bloqueada automaticamente na Vercel/produção), credenciais Meta criptografadas em AES-256-GCM no banco, verificação GET de webhook, validação obrigatória HMAC-SHA256 (`X-Hub-Signature-256` com `crypto.timingSafeEqual`), idempotência por `wamid`, download automático de fotos/áudios para o Supabase Storage, teste de conexão na Graph API e disparador de mensagem real.
- **Nova Identidade Visual Automotiva (Modo Claro + Modo Escuro alternáveis):** botão `Claro / Escuro` persistido em `localStorage` sem piscar ao recarregar em todas as telas (`/` topo, `/privacidade`, `/admin/entrar`, sidebar desktop e topo mobile). Modo Claro de balcão (`#F3F5F8` / `#FFFFFF` + Azul-Marinho `#0F294A` + Laranja `#EA580C` + WhatsApp Claro `#EFEAE2`/`#D9FDD3`) e Modo Escuro automotivo aço-marinho (`#0B1626` / `#122136` + Laranja `#F97316` + WhatsApp Escuro `#0B141A`/`#005C4B`), zero cara de agente de IA.
- **Fluxo de Bot Visual Desenhado (`/admin/fluxos`):** quadro pontilhado interativo com blocos arrastáveis (mouse/toque), curvas SVG Bézier com setas, conexão clicando nas bolinhas `●`, auto-organização, zoom, gaveta de edição e teste ao vivo iluminando o bloco ativo.
- **Áudio e Fotos no Chat WhatsApp (`/admin`):** envio e visualização de fotos com lightbox em tela cheia, gravador de voz real pelo microfone (`MediaRecorder`) + anexo de arquivo de áudio + player estilo WhatsApp.
- **Foto da Peça no Estoque (`/admin/estoque`, CSV e API Push):** upload com câmera/galeria e prévia instantânea, miniaturas no celular e desktop, coluna `foto_url` no CSV e `fotoUrl` em `POST /api/integracoes/estoque`.
- **Auditoria de Segurança (AppSec / LGPD / RBAC / RLS) e Assistente Sequencial em `/admin/canais`:**
  - **Assistente de Login WhatsApp em 4 Abas Clicáveis em Sequência (`/admin/canais`):** passo a passo guiado para **Meta Oficial (Teste Gratuito e Produção)** (`1. Conta e Canal` → `2. Credenciais` → `3. Webhook` → `4. Testar e Enviar`) e **Baileys Local QR Code** (`1. Ponte Local` → `2. Ler QR Code` → `3. Sessão Ativa` → `4. Enviar Teste`) com preservação de estado entre etapas, avanço automático no pareamento QR e contraste WCAG AA (Claro/Escuro).
  - **Blindagem RBAC e AppSec:** proteção granular `verificarPermissaoAdminServidor` nas 12 páginas `/admin/*`, 18 Server Actions e `/api/dev/baileys/*`; `normalizarPerfilAdmin` com menor privilégio (`ATENDENTE`); proteção SSRF IPv6 `[::1]` + `redirect: "error"` + timeout em todas as chamadas externas; Gemini via header `x-goog-api-key`; mascaramento de `pix_key` em `/admin/fluxos`; security headers em `next.config.ts`; correção da query de histórico da Central WhatsApp (500 msgs recentes + `nomePerfilWhatsapp`); e hardening da ponte local Baileys.
  - **Migração SQL `0009_blindagem_seguranca_rbac_e_indices.sql`:** funções SQL `is_super_admin()` e `has_admin_permission()`, RLS granular por permissão, remoção de listagem pública em `storage.objects` (LGPD), correção do índice `UNIQUE (supplier_id, external_sku)` (fim do erro `42P10`) e política `INSERT` em `whatsapp_sessions` (fim do erro `42501`).
- **Motor de Resposta Automática no WhatsApp (Fluxo Visual + Chatbot IA + Estoque ERP em Tempo Real):**
  - Novo orquestrador `src/lib/whatsapp/orquestradorRespostaAutomatica.ts` conectado diretamente ao webhook oficial da Meta (`/api/webhook/whatsapp`) e à ponte de testes locais Baileys (`/api/dev/baileys/webhook`).
  - Sempre que qualquer mensagem chega ao WhatsApp vinculado (e o atendimento não está pausado por humano), responde automaticamente se houver **Fluxo Visual ativo** (`/admin/fluxos`, agora aceitando respostas por número `1`, `2`, `3` e comandos `menu`/`início`) e/ou **Chatbot IA ativo** (`/admin/chatbot-ia` nos modos `AUTO_BOT_ATIVO` ou `FALLBACK_FORA_FLUXO`), consultando em tempo real as peças em estoque no ERP e pausando automaticamente em caso de pedido de atendente humano.
- **ERP Completo de Peças Automotivas (`/admin/erp-pecas`), Novo Agente e Arquitetura Dedicada:**
  - Novo agente especialista `.agents/skills/especialista-erp-pecas/SKILL.md` + documento técnico `ERP_PECAS_ARQUITETURA.md` (registrados em `AGENTS.md` e `AGENTES_PROJETO.md`).
  - Nova tela `/admin/erp-pecas` com 6 KPIs financeiros/estoque, inventário buscável (SKU, OEM, EAN, NCM, aplicação veicular marca/modelo/ano e endereço de prateleira), ficha técnica completa com cálculo de margem em tempo real + compliance CDV e livro-razão de movimentações (`ENTRADA_COMPRA`, `SAIDA_VENDA`, `RESERVA_PEDIDO`, `LIBERACAO_RESERVA`, ajustes e devoluções) com simulação de saldo antes de gravar.
  - Migração SQL `0010_erp_pecas_estoque_movimentacoes.sql` com novas colunas técnicas em `parts_catalog`, tabela imutável `stock_movements` e RLS granular (`gerenciar_lojas_estoque`).
- **Central WhatsApp em Tela Cheia (`/admin`):** removida trava de largura máxima (`max-w-[1560px]`), colunas proporcionais priorizando a conversa no centro (`minmax(0,1fr)`), botão **Expandir chat / Detalhes** e altura ajustada em `100dvh`.
- **Múltiplos Fluxos em Cards Minimizados, Vínculo por Linha WhatsApp e Validador IA Integrado (`/admin/fluxos`):**
  - Grade de **cards minimizados** permitindo criar, duplicar, ativar/pausar, excluir e gerenciar vários fluxos independentes (sem exigir loja pré-cadastrada); ao salvar no editor visual, o fluxo minimiza automaticamente para seu card.
  - Seletor de **Linha WhatsApp Vinculada** (`Baileys Teste Local`, `Meta Teste`, `Meta Produção` ou `Todas as linhas`) no editor e direto em cada card, roteando mensagens reais no webhook para o fluxo exato daquela linha.
  - **Validador de Mensagens com IA Integrado ao Plano (`validadorIaTestePlano.ts`):** testa e valida mensagens (peça, veículo, ano, lado, estoque ERP, comprovante Pix e transbordo humano) tanto na gaveta **Testar c/ IA** quanto no WhatsApp real, usando automaticamente a chave Gemini/OpenAI/Anthropic quando configurada ou o motor integrado de teste sem chave paga.
  - Migração SQL `0011_fluxos_multiplos_vinculo_linha_e_ia.sql` removendo unicidade/obrigatoriedade de `supplier_id` e adicionando `whatsapp_line_key`, `whatsapp_line_label`, `ai_mode`, `ai_instructions` e `use_built_in_ai_test`.
- **Filas de Atendimento com Múltiplos Usuários e Notificações em Tempo Real (`/admin/filas` e `/api/admin/notificacoes`):**
  - Nova tela `/admin/filas` permitindo criar várias filas, vincular **múltiplos usuários da equipe** (`service_queue_members`), escolher linha WhatsApp e modo de distribuição (`Notificar todos os usuários da fila` ou `Rodízio`) e disparar notificação de teste em 1 clique.
  - Sino **Notificações da Fila** com contador pulsante no menu lateral/mobile, toast flutuante com som suave ao chegar novo pedido/mensagem (Meta Oficial ou Baileys Local) e clique direto abrindo a conversa exata em `/admin?conversa=<telefone>`.
  - Migração SQL `0012_filas_atendimento_e_notificacoes.sql` (`service_queues`, `service_queue_members`, `user_notifications` com RLS restrito a `recipient_user_id = auth.uid()` e seed automático da fila padrão com os administradores ativos).
- **Migrações SQL:** `0006`, `0007`, `0008`, `0009`, `0010`, `0011` e `0012` prontas em `supabase/migrations/`.

## `v0.1.0-mvp-base-admin-whatsapp` (`c2b4a2c`)
- Primeira Página **PedePeça** (`/`) e Política de Privacidade (`/privacidade`) para Criciúma (SC), São Leopoldo (RS) e Novo Hamburgo (RS).
- Painel Administrativo (`/admin`) protegido por Middleware + Supabase Auth + RLS (`admin_users`) com sidebar esquerda desktop e bottom bar mobile.
- Central WhatsApp (`/admin`) com Modo Verificação (Bot) vs. Assumir Atendimento (Humano), Painel de Detalhes e Histórico (`0005`).
- Gestão de Lojas/CDVs (`/admin/afiliados`), Estoque CSV (`/admin/estoque`), APIs de Estoque Pull/Push com AES-256-GCM + Anti-SSRF (`/admin/integracoes` e `/api/integracoes/estoque`) e Pedidos (`/admin/pedidos`).
- Motores puros testados: Score de Afiliados (`pontuacaoAfiliados`), Ranking Top 3 (`ranquearTop3Ofertas`) e Motor de Bot (`motorFluxoBot`).
- Migrações SQL `0001` a `0005` e 14 Skills/Agentes especializados em `.agents/skills/`.
