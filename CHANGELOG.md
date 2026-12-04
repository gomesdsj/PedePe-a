# Histórico de Versões e Deploys — PedePeça

> Use este histórico para acompanhar exatamente o que entrou em cada deploy no GitHub e voltar rapidamente para uma versão estável caso algum bug apareça.

---

## Como voltar para uma versão anterior (Rollback rápido)
- **Ver todas as versões salvas (tags):**
  ```powershell
  git tag -l -n1
  ```
- **Inspecionar ou restaurar o projeto para uma versão específica (ex.: `v0.1.0-mvp-base-admin-whatsapp`):**
  ```powershell
  git checkout v0.1.0-mvp-base-admin-whatsapp
  ```
- **Desfazer o último commit com segurança (sem apagar histórico no GitHub):**
  ```powershell
  git revert HEAD
  git push origin main
  ```

---

## Versões Publicadas

### `v0.1.0-mvp-base-admin-whatsapp` — 04/12/2026
**O que foi entregue neste deploy:**
- **Landing Page (`/`) e Privacidade (`/privacidade`):** apresentação do **PedePeça** para Criciúma (SC), São Leopoldo (RS) e Novo Hamburgo (RS), mobile-first e com mockup WhatsApp Dark.
- **Painel Administrativo (`/admin/*`) com menu fixo à esquerda e barra inferior no celular:**
  - **Central WhatsApp (`/admin`):** histórico completo da conversa, painel lateral de detalhes para verificação, modo Bot Automático (somente leitura) vs. Assumir Atendimento Humano (`Atendente ↔ Usuário Final`).
  - **Fluxo de Bot Ajustável (`/admin/fluxos`):** modelos prontos em 1 clique, blocos visuais conectados (peças, foto/chassi, pagamento, Pix e motoboy) e simulador clicável ao vivo.
  - **Lojas e CDVs (`/admin/afiliados`):** cadastro com normalização E.164, obrigatoriedade de Código CDV para `USADA_CDV`, Pix mascarado e controle de plano.
  - **Estoque / CSV (`/admin/estoque`):** importador de planilha CSV brasileira (`;`), download de modelo pronto, cadastro avulso e cards no celular.
  - **APIs de Estoque (`/admin/integracoes` e `/api/integracoes/estoque`):** integração Pull (HTTPS com anti-SSRF + AES-256-GCM) e Push (chave `pp_live_...` em SHA-256).
  - **Pedidos (`/admin/pedidos`) e Visão Geral (`/admin/visao-geral`).**
- **Núcleo puro + Segurança + Banco:** motor de pontuação de afiliados, ranking Top 3 (`60% preço + 40% entrega`), 5 migrações SQL versionadas com RLS (`0001` a `0005`) e **31 testes unitários aprovados**.
