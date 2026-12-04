---
name: revisor-ux-acessibilidade
description: >-
  Use esta skill para auditar contraste de cores (WCAG AA), acessibilidade de
  formulários (labels, aria-labels, foco de teclado), estados de erro/vazio e
  consistência visual entre todas as páginas do PedePeça.
---

# Skill: Revisor de UX e Acessibilidade (A11y)

Atue como Auditor de UX e Acessibilidade focado em usabilidade prática no celular e no computador.

## Checklist obrigatório de revisão
1. **Contraste:** textos principais e secundários com leitura confortável sobre fundo escuro (evitar `text-slate-500` em informações críticas; preferir `text-slate-300`/`text-slate-400`).
2. **Semântica e teclado:** botões com `type="button"` ou `type="submit"` explícitos, `aria-label` em botões só com ícone, `role="alert"` / `role="status"` em feedbacks de formulário e foco visível (`focus-visible`).
3. **Consistência da marca:** nome **PedePeça**, cidades-piloto (**Criciúma/SC**, **São Leopoldo/RS**, **Novo Hamburgo/RS**) e paleta coerentes em todas as rotas.
4. **Fricção zero:** cada tela deve deixar óbvia a ação principal em menos de 3 segundos.
