---
id: single-layout-top-navigation
title: Área logada com cabeçalho de site no modo single
status: done
value: médio
effort: M
audience: produto
area: [apps/app, packages/internationalization]
mode: ambos
depends_on: [app-layout-single-domain]
contends_on: ["apps/app/app/[locale]/(authenticated)/(common)/layout.tsx", apps/app/shared/components/ui/Navbar.tsx]
feature: single-layout-top-navigation
updated: 2026-12-17
---

# Área logada com cabeçalho de site no modo single

> **Resumo**
> - **O quê:** no modo `single`, a área logada do usuário comum troca a barra lateral por um cabeçalho no estilo da
>   landing, com Início, os CRUDs e Configurações. O admin continua com o menu lateral no `/admin` e ganha no cabeçalho
>   os mesmos seletores de Ambiente e "Atuando como" que já usa no painel.
> - **Por quê:** num produto pequeno, a área logada precisa parecer continuação do site, não um painel administrativo
>   separado. Os itens de navegação e os seletores já existem; falta outra forma de apresentá-los.
> - **Status:** `done` · valor médio · esforço M · produto (fechada na branch em 2026-12-17, PR pendente de merge)
> - **Próximo passo:** nenhum nesta spec. O que foi entregue está na seção "Conferência da entrega", no fim do arquivo;
>   o plano está em [`analyze/plan.md`](analyze/plan.md).

## Problema

Com um domínio só, quem sai da landing e entra na área logada cai num painel com barra lateral, ícones e cara de
back-office, para usar duas telas. A troca visual é maior do que o produto pede. O usuário comum precisa ver os
cadastros dele e, principalmente, as configurações da conta, com a mesma moldura do site.

## O que já existe no repo

- `apps/app/app/[locale]/(authenticated)/(common)/layout.tsx:72-78`: o layout comum monta `SidebarProvider`,
  `SidebarCommon` e `Navbar`.
- `apps/app/app/[locale]/(authenticated)/(common)/routes.tsx`: `useCommonNavRoutes()` já lista Entidades,
  Playground, Organização (atrás de `isOrganizationMembersEnabled()`) e Configurações, com as abas de conta e a de assinatura atrás
  de `isSubscriptionMode()`. O cabeçalho usa a mesma lista.
- `apps/app/shared/components/ui/Navbar.tsx:28` e `PanelNavbarControls.tsx:42-62`: os seletores de Ambiente
  (Administração / Painel do usuário) e "Atuando como" da impersonação.
- `apps/app/shared/components/ui/ProfileDropdown.tsx`, `NotificationsBell`, `LanguageSwitcher.tsx`: peças do topo que
  o cabeçalho reaproveita.
- `docs/AUTH-PANEL.md` §5: regras da impersonação (alvo obrigatório, somente leitura, voltar ao admin limpa o alvo).
  Nada muda nelas.
- `apps/app/shared/lib/localePath.ts:22-24`: `commonHomePath` resolve o "Início" de cada modo (`/{locale}` no `split`,
  `/{locale}/dashboard` no `single`), e `(common)/(pages)/dashboard/page.tsx:14-22` serve a home comum nesse caminho.
- `packages/next-config/app-layout.ts:42-57`: `APP_ZONE_LOCALE_SEGMENTS`, os segmentos que a landing repassa ao app no
  `single`. Um item novo do cabeçalho que aponte para um segmento fora da lista responde o 404 da landing;
  `apps/app/__tests__/appZoneContract.test.ts` falha até o segmento entrar.
- **Lacuna:** não há variante de layout sem barra lateral para a área comum.

## Evidência de mercado

- Aposta de produto, sem pesquisa de prevalência. O formato foi validado pelo usuário num protótipo em 2026-12-17,
  com o pedido explícito de que a troca de pessoa no suporte siga o seletor de contexto que já existe no painel.

## Proposta — corte de MVP

- [x] Em `single`, a área comum mostra um cabeçalho com logo, Início, os itens de `useCommonNavRoutes()` e
      Configurações, além de notificações, idioma e o menu do avatar. Não há barra lateral.
- [x] As abas de Configurações (perfil, segurança, preferências, privacidade e, com cobrança ligada, assinatura)
      continuam as mesmas telas de hoje.
- [x] Organização aparece no cabeçalho só quando o recurso está ligado, como acontece na barra lateral hoje.
- [x] Em `single`, o admin vê no cabeçalho da área do usuário o seletor de Ambiente (Administração / Área do usuário)
      e, ao entrar na área do usuário, o "Atuando como" para trocar de pessoa. O comportamento é o de
      `PanelNavbarControls` hoje, inclusive o somente leitura e o aviso nas telas com ação.
- [x] O `/admin` mantém o menu lateral nos dois modos.
- [x] Em `split`, nada muda.
- [x] A navegação do cabeçalho funciona no celular (menu recolhido), em tema claro e escuro e nos três idiomas.

### Fora do corte

- Trocar a barra lateral também em `split`. Se um fork quiser, vira outra flag.
- O link "Voltar ao site": é [`landing-session-awareness`](../../../specs/features/landing-session-awareness.md).

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | nenhum |
| `apps/api` | nenhum |
| `apps/app` | variante de layout da área comum em `single`, reaproveitando rotas, menu do avatar e seletores |
| `apps/web` | nenhum |
| `packages/*` | `@repo/internationalization` só se surgir rótulo novo (por exemplo "Área do usuário" no seletor) |
| Infra/env | nenhuma |

## Riscos e trade-offs

- Um fork com muitos CRUDs estoura o cabeçalho. O menu precisa recolher itens excedentes, ou o fork deve preferir
  `split`. A spec do kickoff
  ([`kickoff-app-layout-decision`](../../../specs/features/kickoff-app-layout-decision.md)) recomenda o modo a
  partir do número de telas.
- Duas formas de layout para a mesma área dobram o que o QA percorre em toda tela nova da área comum.

## Sinais de pronto

- Em `single`, o usuário comum navega entre Início, Entidades e Configurações pelo cabeçalho, sem barra lateral, no
  desktop e no celular.
- Em `single`, o admin troca o Ambiente para Área do usuário, escolhe outra pessoa em "Atuando como", vê os dados dela
  em somente leitura e volta para Administração pelo mesmo seletor.
- Em `split`, as telas do painel continuam iguais.

## Perguntas em aberto

- O rótulo do seletor em `single` é "Área do usuário" ou mantém "Painel do usuário"? — **recomendação:** "Área do
  usuário", porque em `single` não existe painel visível para o usuário comum.

## Conferência da entrega

Conferido em 2026-12-17 pelo `/spec --close`, no working tree da branch `feat/app-layout-single-domain`, a mesma de
`app-layout-single-domain`. Os commits esperam a aprovação do usuário. PR: pendente de merge.

### Corte de MVP, item a item

| # | Item do corte | Evidência no código |
|---|---------------|---------------------|
| 1 | Em `single`, cabeçalho com logo, Início, os itens de `useCommonNavRoutes()`, Configurações, notificações, idioma e avatar, sem barra lateral | o layout comum desvia para `TopNavigationCommon` dentro de `if (isSingleLayout())`, sem `SidebarProvider` (`apps/app/app/[locale]/(authenticated)/(common)/layout.tsx:74-88`); `topNavigation.tsx:18-32` monta o Início a partir de `COMMON_ROUTES` e passa `useCommonNavRoutes()`; marca e `<nav>` em `apps/app/shared/components/ui/TopNavbar.tsx:191-272`; sino, idioma, avatar e menu recolhido em `:274-281`; da quinta folha em diante, o item "Mais" (`apps/app/shared/lib/topNavItems.ts:4-31`, `TopNavbar.tsx:246-258`) |
| 2 | Abas de Configurações iguais às de hoje | o grupo vem de `routes.tsx:50-80` (perfil, segurança, preferências, privacidade e assinatura atrás de `isSubscriptionMode()` em `:67`); vira menu na barra (`TopNavbar.tsx:259-270`) e seção com título no menu recolhido (`:316-348`); as telas de conta não mudaram; grupo ativo em `/account` sem `?tab` por `topNavItems.ts:37-47` |
| 3 | Organização só com o recurso ligado | a lista é a mesma da barra lateral, com o item atrás de `isOrganizationMembersEnabled()` (`routes.tsx:39`); `__tests__/topNavigationCommon.test.tsx` cobre a flag ligada e desligada |
| 4 | Admin vê Ambiente e "Atuando como" no cabeçalho, com somente leitura e aviso | `PanelNavbarControls compact` no cabeçalho (`TopNavbar.tsx:275`); a variante `compact` mantém só o popover (`PanelNavbarControls.tsx:29-33`, `:204-219`, `:278`); a barra cheia do admin espera `xl` por causa do seletor (`TopNavbar.tsx:51-54`, `:169-172`); rótulo "Área do usuário" no `single` por `apps/app/shared/lib/commonAreaLabel.ts:8-11`, usado em `PanelNavbarControls.tsx:66` e no título da aba (`(common)/layout.tsx:36-38`); somente leitura e aviso seguem o código de antes, sem mudança |
| 5 | `/admin` com menu lateral nos dois modos | `apps/app/app/[locale]/(authenticated)/(admin)/admin/layout.tsx:52-59` continua com `SidebarProvider`, sem desvio por modo; `__tests__/commonLayoutByAppLayout.test.tsx` fixa os dois modos |
| 6 | `split` sem mudança | ramo de fora do `if` igual ao anterior (`(common)/layout.tsx:90-100`); no `split` o rótulo segue "Painel do usuário" (`commonAreaLabel.ts:10-11`) |
| 7 | Celular, tema claro e escuro, três idiomas | menu recolhido em `Sheet` pela direita (`TopNavbar.tsx:281-358`), com o idioma dentro do painel abaixo de `sm` (`:350-356`); cinco chaves novas em `packages/internationalization/translations/apps/app/shared/topNavigation.ts:1-20` e `environmentCommonSingle` em `.../pages/navbar/index.ts:6`, `:14` e `:22`; tema e larguras medidos no `/test` (critérios 7, 16 e 18) |

Corte completo. Nenhuma mudança em SDK, API, variável de ambiente, regra ou índice. Nada entra no
`docs/PRE-PRODUCTION.md`.

### Resultado do `/test`

17 critérios aprovados, 0 reprovados e 1 parcial: a tela do `split` foi conferida no navegador, mas o `pnpm e2e` não
rodou porque a porta 8080 estava com o emulador de outra sessão. Pelo mesmo motivo o `test:emulator` ficou de fora; o
diff não toca regra do Firestore nem repositório. `pnpm turbo run test` verde em 14 tarefas (`app` 1964 testes,
`@repo/internationalization` 74 com a paridade). Não houve teste novo no `/test`; os do `/develop` cobrem o limite do
"Mais", o rótulo por modo, o ramo do layout e o seletor compacto. Os 12 itens que o `/review` deixou para medir foram
confirmados, incluindo a ausência de rolagem horizontal de 390 a 1440 px nos três idiomas, com nome de 60 caracteres
no seletor do admin. Detalhe em [`test/report.md`](test/report.md).

### Divergência da spec

Nenhuma. A pergunta em aberto foi resolvida pela recomendação: o seletor diz "Área do usuário" no `single` e "Painel
do usuário" no `split`. O "Mais" a partir da quinta folha e a barra cheia do admin só a partir de `xl` são a forma que o
plano deu ao risco "um fork com muitos CRUDs estoura o cabeçalho", já previsto na spec.

### Fora do corte e pendências sem bloqueio

- O fluxo E2E (Playwright) do modo `single` continua fora do corte. A tarefa 21 do `specs/BACKLOG.md` já o registra;
  a suíte de hoje roda só no `split`.
- Sugestão P2 do QA: ao abrir o menu recolhido em 390 px, o foco inicial cai no seletor de idioma, o 9º de 10
  elementos focáveis do painel, e quem usa teclado precisa de Shift+Tab para voltar à lista. Uma saída é
  `onOpenAutoFocus` focar o primeiro link do `<nav>`.
- Sugestões P3 do QA: o botão de idioma dentro do menu tem 32 px de altura, contra 44 px dos links; a marca tem 28×28
  px, acima do mínimo de 24 px da WCAG 2.5.8, mas é o menor alvo do cabeçalho.
- Decisão em aberto do `/review`: no `single`, o cabeçalho não tem `ModeToggle`, então o admin que personifica troca o
  tema no `/admin`. O QA mediu que o tema escolhido lá vale na área do usuário. A recomendação é manter assim; se
  incomodar, devolver o `ModeToggle` é uma linha no `TopNavbar` ([`review/review.md`](review/review.md)).
- Nit do `/review` que continua aberto: o gatilho compacto anuncia só o nome da pessoa, sem dizer que é o seletor de
  ambiente, como o popover do `split` abaixo de 768 px.

Branch: `feat/app-layout-single-domain`. PR: pendente de merge.
