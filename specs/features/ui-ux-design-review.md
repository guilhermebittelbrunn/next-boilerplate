---
id: ui-ux-design-review
title: Revisão de UI/UX e performance do front-end do core
status: in-progress
value: alto
effort: G
audience: produto
area: [apps/app, apps/web, packages/design-system, packages/internationalization]
mode: ambos
depends_on: []
contends_on: [packages/design-system/styles/globals.css, apps/app/app/styles.css, "apps/web/app/[locale]/styles.css"]
feature: ui-ux-design-review
updated: 2026-12-02
---

# Revisão de UI/UX e performance do front-end do core

> **Resumo**
> - **O quê:** passar o front-end inteiro (painel comum e admin, autenticação, landing e `@repo/design-system`) por
>   todas as skills de design, de movimento, de planejamento visual e de performance do repositório
>   (`vercel-react-best-practices`), registrar os achados por severidade e corrigir os que entrarem no corte.
> - **Por quê:** todo fork nasce com estas telas. Um defeito de acessibilidade ou um tique visual no design system
>   se repete em cada produto, e ninguém olhou o conjunto desde que o contrato de `docs/DESIGN.md` foi escrito.
> - **Status:** `in-progress` · valor alto · esforço G · produto
> - **Próximo passo:** `/develop`. O plano consolidado (128 achados, corte B em 18 lotes, com a landing estática e a
>   correção de segurança do i18n) está em
>   [`docs/features/ui-ux-design-review/analyze/plan.md`](../../docs/features/ui-ux-design-review/analyze/plan.md).

## Ampliação de escopo (2026-12-02)

A primeira passada do `/analyze` usou só parte das skills: as de movimento, as de direção visual
(`frontend-design`, `ui-ux-pro-max`, `design-taste-frontend-v1`) e a de performance React/Next não estavam atribuídas a
nenhum agent. Depois de atribuídas, o escopo cresceu para um pente fino do front-end inteiro em UI/UX e performance:
renderização no servidor e no cliente, cascata de requisições, tamanho do bundle, imagens, fontes e re-render. Os cinco
lotes já planejados continuam valendo e passam a ser o primeiro bloco do corte.

## Problema

O contrato de interface (`docs/DESIGN.md`) foi escrito depois de boa parte das telas existir. As features entregues
desde então passaram pelo gate de 6 perguntas uma tela por vez, mas o conjunto nunca foi auditado: o painel comum, o
admin, as telas de login e cadastro, a landing e os primitivos do design system. O que escapou fica no core e é
herdado por todo fork, que costuma trocar a marca (seção 6 do contrato) sem rever o resto.

## O que já existe no repo

- `docs/DESIGN.md`: o contrato (um acento só, tokens, `pressable`, nada de `transition-all`, estados vazio,
  carregando e erro, gate da seção 5) e, na seção 1, o mapa de skills por etapa, que agora inclui `hallmark` e
  `impeccable`.
- Linha de base do `sloplint` da `hallmark` em 2026-12-02, só leitura estática, sem renderizar:
  - `apps/app` (187 arquivos): 7 FAIL, 2 REFLEX, 7 WARN;
  - `apps/web` (36 arquivos): 7 FAIL, 2 REFLEX, 1 WARN;
  - `packages/design-system/components` (76 arquivos): 9 FAIL, 2 REFLEX, 5 WARN.
- Achados da linha de base que já parecem reais:
  - `apps/app/shared/components/ui/LanguageSwitcher.tsx:18-20`: bandeira em emoji para idioma (bandeira representa
    país, e "Español" não é a Espanha);
  - `packages/design-system/components/ui/sidebar.tsx:251,262,511`: transição de `width`, `left` e `padding`,
    proibida pelo contrato e pelo piso da `hallmark`;
  - `apps/app/shared/components/ui/LoadErrorState.tsx:42` e
    `packages/design-system/components/ui/select/components/select.tsx:61`: animação sem `motion-reduce`;
  - `packages/design-system/components/ui/responsive-image.tsx:50`: `<svg>` sem `aria-hidden` nem rótulo;
  - `apps/web/app/[locale]/sign-in/components/sign-in-form-client.tsx:140` e o equivalente do cadastro: divisor
    "ou" em caixa alta a 12 px.
- Parte dos FAIL não se aplica aqui: o carimbo de CSS (regra 20) está dispensado pela seção 1 do contrato, e o
  espaçamento de letras do atalho de teclado nos menus do shadcn (regra 67) é uma convenção de `kbd`, a decidir no
  `/analyze`.

## Evidência de mercado

- WCAG 2.2, nível AA: o repositório já cobra o tamanho mínimo de alvo de toque (critério 2.5.8,
  `docs/delivery/03-product-quality.md:49`). Esta passada usa os critérios vizinhos do mesmo nível, contraste mínimo
  (1.4.3) e foco visível (2.4.7). Fonte: <https://www.w3.org/TR/WCAG22/>
- As skills usadas no levantamento trazem as próprias listas de anti-padrões, com procedência em
  `docs/AI-WORKFLOW.md`: `hallmark` (Nutlope/hallmark), `impeccable` (pbakaus/impeccable), `web-design-guidelines`
  (vercel-labs/agent-skills) e `anti-ui-slop` (uizze/uizze).
- Não há prevalência a medir: é uma passada de qualidade sobre telas que já existem, não uma funcionalidade nova.

## Proposta — corte de MVP

- [ ] Levantamento das superfícies (painel comum, admin, autenticação, landing, design system) com `hallmark audit`,
      `impeccable audit` e `critique`, `web-design-guidelines` e o gate da seção 5 do contrato. Cada achado sai com
      `arquivo:linha`, severidade e a regra violada, no plano da feature.
- [ ] Correção dos achados graves (acessibilidade, movimento sem `prefers-reduced-motion`, transição de layout,
      ícone sem rótulo, foco) no design system e nos componentes compartilhados de `apps/app/shared/components/ui/`.
- [ ] Seletor de idioma sem bandeira, nos três idiomas.
- [ ] Passada do `/test` com `agent-browser` e `impeccable audit` nas telas tocadas: claro, escuro, 390 px e 1440 px,
      nos três idiomas, com a nota de cada dimensão antes e depois.
- [ ] Pente fino de performance do front-end com `vercel-react-best-practices`: fronteira entre Server e Client
      Components, cascata de requisições, `next/image` e `next/font`, import dinâmico, re-render e configuração do
      React Query. Cada achado com `arquivo:linha` e o efeito esperado (bytes a menos, requisição a menos, render a
      menos).
- [ ] Segunda passada de UI/UX com as skills que faltaram na primeira: direção visual (`frontend-design`,
      `ui-ux-pro-max`, `design-taste-frontend-v1`), movimento (`find-animation-opportunities`, `review-animations`,
      `animation-performance`), toque (`mobile-native`), feedback (`ask-sonner`) e pior caso (`break-ui`).
- [ ] Corte decidido em 2026-12-02, com os 128 achados consolidados (19 graves, 40 médios, 69 baixos): entram os
      graves e os médios (opção B), a landing estática sem o Firebase Auth em toda visita, e a remoção do
      `"use server"` de `packages/internationalization/server.ts`. Os baixos viram tarefas diretas no `BACKLOG.md`, e
      o dicionário inteiro no cliente vira spec própria.

### Fora do corte

- Trocar marca, paleta ou fonte do boilerplate.
- Redesenhar a landing ou criar tela nova.
- Mandar ao cliente só o dicionário do app e do idioma em uso: mexe em mais de 130 chamadores e vira spec própria.
- Animação nova sem achado que a justifique. A passada remove ou corrige movimento; animação nova só entra se
  `find-animation-opportunities` apontar falta de feedback numa ação.
- Mudar a estrutura de navegação do painel.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | N/A |
| `apps/api` | N/A |
| `apps/app` | componentes compartilhados de UI, seletor de idioma, telas com achado grave |
| `apps/web` | formulários de entrada e cadastro, cabeçalho, CSS global, imagens, fontes e bundle da landing |
| `packages/*` | primitivos e `globals.css` do `@repo/design-system`; `server.ts` do i18n; chaves do aviso de termos no cadastro |
| Infra/env | regra do Arcjet da landing (libera robôs de IA), documentada no `docs/SETUP.md` |

## Riscos e trade-offs

- `pnpm bump-ui` roda `shadcn add --all --overwrite` em `packages/design-system`. Correção feita dentro de
  `components/ui/` some na próxima sincronização. O `/analyze` precisa decidir, por arquivo, entre corrigir no
  primitivo e registrar a divergência, ou corrigir por cima, no componente que o usa.
- Achado de lint estático não é defeito confirmado. Contraste, alvo de toque e overflow só se provam na tela
  renderizada, no `/test`.
- O escopo cresce fácil: cada skill acha coisa. O corte fica nos graves; o resto vira fila.

## Sinais de pronto

- O `sloplint` não aponta FAIL nos arquivos tocados, fora os dispensados com motivo no plano.
- A nota do `impeccable audit` em acessibilidade não cai em nenhuma tela tocada, e sobe onde houve correção.
- O seletor de idioma mostra o nome do idioma, sem bandeira, nos três idiomas.
- O `report.md` do `/test` traz o valor medido de cada achado grave corrigido.

## Perguntas em aberto

Nenhuma. A divergência com o shadcn foi decidida no `/analyze` (2026-12-02): correção no primitivo, vigiada por um
teste de guarda e listada em `packages/CLAUDE.md`. As outras decisões estão no plano.
