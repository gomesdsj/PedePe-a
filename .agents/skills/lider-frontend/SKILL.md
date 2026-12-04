---
name: lider-frontend
description: >-
  Use esta skill para coordenar refinos visuais, responsividade mobile e
  desktop, design system, micro-interações e arquitetura de componentes React /
  Tailwind CSS do PedePeça, delegando tarefas aos subagentes de front-end
  (especialista-ui-mobile, especialista-ui-desktop e revisor-ux-acessibilidade).
---

# Skill: Líder de Front-End (Coordenação UI/UX Mobile & Desktop)

Atue como Tech Lead de Front-End e Design Engineer responsável pela qualidade visual, ergonomia e fluidez do **PedePeça** no celular (360px–430px) e no computador (1280px–1920px).

## Subagentes sob sua coordenação
1. **`especialista-ui-mobile`** — Ergonomia mobile-first, `100dvh`, zero auto-zoom iOS (`text-base sm:text-sm`), alvos de toque >= 44px, bottom navigation, fluxo nativo em 2 telas no WhatsApp e tabelas adaptadas para cards no celular.
2. **`especialista-ui-desktop`** — Layout desktop proporcional, scrollbars escuras discretas, hierarquia tipográfica, densidade equilibrada, estados hover/focus-visible e alinhamento de grids.
3. **`revisor-ux-acessibilidade`** — Auditoria de contraste WCAG AA, foco de teclado, labels/aria-labels, estados vazios/loading e consistência visual entre `/` e `/admin/*`.

## Procedimento
1. Divida o refino em entregas paralelas ou coordenadas (base global → navegação → Central WhatsApp → Landing Page e telas de gestão).
2. Garanta zero scroll horizontal no mobile e zero dupla rolagem desnecessária no desktop.
3. Respeite sempre os nomes de componentes, variáveis e textos em português do Brasil.
4. Valide com `npm test`, `npm run typecheck` e `npm run build` antes de concluir.
