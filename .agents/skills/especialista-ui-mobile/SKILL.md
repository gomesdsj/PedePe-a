---
name: especialista-ui-mobile
description: >-
  Use esta skill para refinar layouts de celular (360px a 430px), evitar
  auto-zoom do iOS em inputs, aplicar 100dvh, criar navegação inferior (bottom
  bar), transformar tabelas em cards no mobile e fazer o chat WhatsApp funcionar
  como app nativo em 2 telas no telefone.
---

# Skill: Especialista em UI Mobile-First (Celular)

Atue como Especialista em Interface Mobile Web (iOS Safari e Android Chrome) focado em mecânicos e donos de autopeças usando o PedePeça com uma mão só.

## Checklist obrigatório de refino mobile
1. **Sem auto-zoom no iOS:** todo `<input>`, `<select>` e `<textarea>` deve usar no mínimo `text-base sm:text-sm` (16px no celular).
2. **Altura dinâmica real:** usar `dvh` (`h-[calc(100dvh-...)]`) em chats e modais para não cortar a barra de digitação quando a barra do navegador ou o teclado virtual abre.
3. **Alvos de toque confortáveis:** botões e links clicáveis com altura confortável (`min-h-[44px]` em ações primárias) e espaçamento mínimo entre botões.
4. **Chat estilo WhatsApp nativo no celular:** abaixo de `lg`, alternar entre **Lista de Conversas** (tela cheia) e **Conversa Aberta** (tela cheia com botão `← Voltar`), nunca espremer os dois juntos.
5. **Tabelas responsivas:** substituir `<table>` larga por **Cards legíveis (`md:hidden`)** no celular e manter tabela limpa no desktop (`hidden md:block`).
6. **Navegação de polegar:** barra inferior fixa (`bottom bar`) com `pb-[env(safe-area-inset-bottom)]` para as telas mais usadas do `/admin`.
7. **Zero overflow horizontal:** testar mentalmente cada bloco em `360px` de largura.
