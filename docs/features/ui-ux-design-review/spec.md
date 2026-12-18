---
id: ui-ux-design-review
title: Revisão de UI/UX e performance do front-end do core
status: done
value: alto
effort: G
audience: produto
area: [apps/app, apps/web, packages/design-system, packages/internationalization]
mode: ambos
depends_on: []
contends_on: [packages/design-system/styles/globals.css, apps/app/app/styles.css, "apps/web/app/[locale]/styles.css"]
feature: ui-ux-design-review
updated: 2026-12-03
---

# Revisão de UI/UX e performance do front-end do core

> **Resumo**
> - **O quê:** passar o front-end inteiro (painel comum e admin, autenticação, landing e `@repo/design-system`) por
>   todas as skills de design, de movimento, de planejamento visual e de performance do repositório
>   (`vercel-react-best-practices`), registrar os achados por severidade e corrigir os que entrarem no corte.
> - **Por quê:** todo fork nasce com estas telas. Um defeito de acessibilidade ou um tique visual no design system
>   se repete em cada produto, e ninguém olhou o conjunto desde que o contrato de `docs/DESIGN.md` foi escrito.
> - **Status:** `done` em 2026-12-03 · valor alto · esforço G · produto
> - **Próximo passo:** nenhum nesta spec; entrou em `main` pela PR #90 (`5413b27`). Os achados baixos estão nas tarefas diretas do
>   `specs/BACKLOG.md`, e o dicionário por idioma no cliente espera uma spec própria. O plano (128 achados, corte B
>   em 18 lotes) está em [`analyze/plan.md`](analyze/plan.md).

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

- [x] Levantamento das superfícies (painel comum, admin, autenticação, landing, design system) com `hallmark audit`,
      `impeccable audit` e `critique`, `web-design-guidelines` e o gate da seção 5 do contrato. Cada achado sai com
      `arquivo:linha`, severidade e a regra violada, no plano da feature.
- [x] Correção dos achados graves (acessibilidade, movimento sem `prefers-reduced-motion`, transição de layout,
      ícone sem rótulo, foco) no design system e nos componentes compartilhados de `apps/app/shared/components/ui/`.
- [x] Seletor de idioma sem bandeira, nos três idiomas.
- [x] Passada do `/test` com `agent-browser` e `impeccable audit` nas telas tocadas: claro, escuro, 390 px e 1440 px,
      nos três idiomas, com a nota de cada dimensão antes e depois.
- [x] Pente fino de performance do front-end com `vercel-react-best-practices`: fronteira entre Server e Client
      Components, cascata de requisições, `next/image` e `next/font`, import dinâmico, re-render e configuração do
      React Query. Cada achado com `arquivo:linha` e o efeito esperado (bytes a menos, requisição a menos, render a
      menos).
- [x] Segunda passada de UI/UX com as skills que faltaram na primeira: direção visual (`frontend-design`,
      `ui-ux-pro-max`, `design-taste-frontend-v1`), movimento (`find-animation-opportunities`, `review-animations`,
      `animation-performance`), toque (`mobile-native`), feedback (`ask-sonner`) e pior caso (`break-ui`).
- [x] Corte decidido em 2026-12-02, com os 128 achados consolidados (19 graves, 40 médios, 69 baixos): entram os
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

## Conferência da entrega

Conferida em 2026-12-03 no working tree da branch `fix/ui-ux-design-review` (45 commits sobre `main`), pelo código. O
`test/report.md` serviu de pista para saber onde olhar, não de prova.

| Item do corte | Evidência |
|---|---|
| Levantamento com `arquivo:linha`, severidade e regra | `analyze/plan.md` §3 (tabela de 128 achados: 19 graves, 40 médios, 69 baixos) e os relatórios `analyze/sweep-*.md` das quatro frentes |
| Graves de acessibilidade, movimento e foco no design system e na `apps/app` | `packages/design-system/styles/globals.css:277` (anel a 70 % em `:focus-visible`) e `:294` (bloco de `prefers-reduced-motion`); `motion-reduce` em `sidebar.tsx:254`, `:265`, `:443`, `:512`, `responsive-image.tsx:45` e `apps/app/shared/components/ui/LoadErrorState.tsx:46`; guarda em `packages/design-system/__tests__/shadcnDivergences.test.ts`, com a tabela em `packages/CLAUDE.md` (seção "Divergências do shadcn") |
| Seletor de idioma sem bandeira | `apps/app/shared/components/ui/LanguageSwitcher.tsx:18-20` (nome do idioma, sem emoji) |
| Pente fino de performance | barrels do design system e do `hookform` proibidos em `biome.jsonc:64-74`; contexto de auth separado em estado e ações em `packages/auth/provider.tsx:650` (`useAuthActions`); AVIF em `packages/next-config/index.ts:8`; limites de erro com shell em `apps/app/app/[locale]/(authenticated)/(common)/(pages)/error.tsx` e no equivalente do admin |
| Segunda passada de UI/UX com as skills que faltaram | `analyze/plan.md` §0.2 e os lotes 5, 10, 11, 13 e 16 aplicados (por exemplo, atraso do tooltip em `sidebar.tsx:155` e foco no título do sucesso do contato em `apps/web/app/[locale]/contact/components/contact-form-client.tsx:64-69`) |
| `"use server"` fora do dicionário do servidor | `packages/internationalization/server.ts:1` (`import "server-only"`) |
| Landing estática e sem Firebase Auth em toda visita | `apps/web/app/[locale]/layout.tsx:25` (`generateStaticParams` dos três idiomas); `AuthProviderWithAlerts` só em `clientLayout.tsx`, usado apenas por `sign-in/layout.tsx` e `sign-up/layout.tsx` |
| Médios da landing | aviso de termos em `apps/web/app/[locale]/sign-up/components/sign-up-form-client.tsx:188-202`; robôs de IA liberados em `apps/web/proxy.ts:98`, documentado em `docs/SETUP.md:142` |
| Correções da segunda rodada | login da landing termina no painel pela origem dele (`apps/web/app/[locale]/clientLayout.tsx:35-43` e `sign-in-form-client.tsx:70-85`); o sheet mobile da sidebar mantém o "Fechar" do `Sheet` com espaço reservado no cabeçalho (`sidebar.tsx:215`); `--input` em `globals.css:34` (claro) e `:90` (escuro) |
| Passada do `/test` | `test/report.md`, partes 1 a 3 |

**Placar do `/test`.** 17 critérios passaram na parte 1. Dos 48 que dependiam de render, 41 passaram no navegador (o
do sheet falhou na parte 2 e passou na parte 3) e 7 ficaram sem verificação (`🔒`). Os 4 critérios da segunda rodada
passaram. Suítes verdes, E2E 44 de 44. Primeira carga da home da landing de 387 para 336 KB gzip; Lighthouse mobile da
home de 78 para 84.

**Os 7 critérios `🔒` não deixam o corte incompleto.** Em todos o código está no lugar; o que faltou foi o gatilho
para observar no navegador: o atraso do primeiro tooltip mediu 418 ms contra 400 ms configurados, perto demais para
cravar; a renovação de token só acontece de hora em hora; o retry respondeu rápido demais para capturar o ícone; o
emulador não tem avatar que passe pelo otimizador de imagem (AVIF e miniatura); não há como forçar erro de render
sem editar código; e o sucesso do contato exige a Resend (`RESEND_TOKEN`), já listada no `docs/PRE-PRODUCTION.md`.

**Deriva.** Uma, da spec, não da implementação: o Resumo da primeira versão citava a transição de `width`, `left` e
`padding` da sidebar como violação a corrigir. A decisão 2 do plano manteve a animação de recolher, desligada só com
`motion-reduce`, e dispensou a regra 10a da `hallmark` nessas classes. O `sloplint` ainda aponta os três FAIL
dispensados. Outra mudança de rumo, já decidida pelo usuário depois do `/test`: o `--input` foi escurecido até 3:1
nesta feature, em vez de virar tarefa (decisão 7 do plano).

**Pendências de infra.** Nenhuma nova. O sucesso do contato depende da Resend, que já está no
`docs/PRE-PRODUCTION.md`.

**Fica para depois.** Os baixos (T8 a T19 do plano, §7.1), a figura do hero (§7.2) e as sugestões P2/P3 do `/test`
entraram como tarefas diretas no `specs/BACKLOG.md`. O dicionário por idioma no cliente (§7.3) entrou como spec a
escrever.

Branch: `fix/ui-ux-design-review`. PR: #90, mergeada em 2026-12-04 como `5413b27`, CI verde nos seis jobs no SHA de
merge (`gh run 47345906818`).
