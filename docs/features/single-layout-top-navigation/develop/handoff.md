# Handoff do /develop: área logada com cabeçalho de site no modo single

Rodada autônoma do `/cycle`, na branch `feat/app-layout-single-domain`. Nada foi commitado. Os diffs de `specs/` que
já estavam no working tree (auditoria) não foram tocados.

## Blueprint → arquivos

| Item do plano | Arquivos |
|---------------|----------|
| 10.3 helpers de itens | `apps/app/shared/lib/topNavItems.ts` (novo): `TOP_NAV_INLINE_LEAF_LIMIT`, `splitTopNavItems`, `isTopNavBranchActive`, tipos `TopNavLeaf`/`TopNavBranch` via `Extract<NavItem, …>` |
| 5.5 rótulo por modo | `apps/app/shared/lib/commonAreaLabel.ts` (novo) |
| 10.4 cabeçalho genérico | `apps/app/shared/components/ui/TopNavbar.tsx` (novo, `"use client"`); exporta também `TOP_NAV_FULL_BAR_FROM` |
| 10.5 itens da área comum | `apps/app/app/[locale]/(authenticated)/(common)/topNavigation.tsx` (novo) |
| 5.1 layout por modo | `apps/app/app/[locale]/(authenticated)/(common)/layout.tsx`: ramo `single` antes do retorno atual; `generateMetadata` usa `commonAreaLabel` |
| 5.5 seletor compacto | `apps/app/shared/components/ui/PanelNavbarControls.tsx`: prop `compact`, opção comum via `commonAreaLabel` |
| 5.10 i18n | `packages/internationalization/translations/apps/app/pages/navbar/index.ts` (`environmentCommonSingle`), `.../shared/topNavigation.ts` (novo), `.../shared/index.ts` (registro) |
| Docs | `docs/AUTH-SSO.md` (linha nova na tabela do arranjo), `docs/AUTH-PANEL.md` §9 (`compact`), `docs/FORKING.md` ("Um domínio só"), `apps/app/CLAUDE.md` (o `TopNavbar` publica `data-panel-navbar`) |
| Testes T1 a T7 | `topNavItems.test.ts`, `commonAreaLabel.test.ts`, `commonLayoutByAppLayout.test.tsx`, `topNavbar.test.tsx`, `topNavigationCommon.test.tsx` (novos); `panelNavbarControls.test.tsx` e `focusNotObscuredScrollPadding.test.tsx` (estendidos); `panelLayoutEmailGate.test.ts` e `panelLayoutTitle.test.ts` (só o mock de `./topNavigation`) |

Ficaram sem mudança, como o plano manda: `Sidebar.tsx`, `Navbar.tsx`, `ProfileDropdown.tsx`, `LanguageSwitcher.tsx`,
`NotificationsBell.tsx`, `(common)/routes.tsx`, `(common)/sidebar.tsx`, `(common)/paths.ts`, todo `(admin)/admin/*`,
`AuthRequestPanelContext.tsx`, `panelState.ts`, `app-layout.ts`.

## Contrato

Sem SDK, API ou Firestore. Contratos internos novos no `apps/app`:

- `PanelNavbarControls({ compact?: boolean })`. Sem a prop, a marcação é a de antes; os 11 casos antigos do teste
  passam sem mudança. Consumidores: `Navbar` (sem `compact`) e `TopNavbar` (com `compact`).
- `TopNavbar({ homeItem, routes, notifications })`. Único consumidor: `TopNavigationCommon`.
- `commonAreaLabel(navbarCopy)`. Consumidores: `PanelNavbarControls` e o `generateMetadata` do layout comum.

## Códigos de erro novos

Nenhum.

## Desvios do plano

Nenhuma decisão do plano estava errada. Três ajustes de execução, todos menores:

1. `<nav>` próprio em vez do `NavigationMenu` do design system. O plano já admitia isso como saída do risco "aria-label
   não chega ao `<nav>`". Motivo: o Radix `NavigationMenu` traz navegação por setas e gestão de foco própria, que
   disputariam com os `DropdownMenu` de Configurações e "Mais", e o cabeçalho não usa conteúdo suspenso do
   `NavigationMenu`. As folhas usam `buttonVariants({ variant: "ghost", size: "sm" })` direto no `Link`, porque o
   `Button` do repo não aceita `asChild` (o typecheck recusou).
2. `aria-label` da marca é `"{marca}, {Início}"`, com vírgula em vez do ponto médio. Leitor de tela pode anunciar o
   "·" como "ponto médio", e o piso do hallmark proíbe texto unido por ponto médio. Nenhuma string nova.
3. No `Sheet`, o `LanguageSwitcher` recebe `className: "[&_[lang]]:inline"` no gatilho. O componente esconde o nome do
   idioma abaixo de `md` (`hidden md:inline`), e o plano proíbe mexer nele; a variante reexibe o nome dentro do menu.
   O grupo Configurações no `Sheet` usa `<h3>` com `id` e `<ul aria-labelledby>`, porque o `SheetTitle` já é `h2`.

Também acrescentei `translate="no"` no nome da marca (achado da `web-design-guidelines`).

## Atalhos deliberados

- Limite fixo de quatro folhas na barra (`TOP_NAV_INLINE_LEAF_LIMIT`) e breakpoints `lg`/`xl` fixos, sem medir a
  largura. Limite: com rótulos traduzidos muito longos ou um quinto item de grupo, a conta de largura do plano
  (cerca de 920 px para o comum, 1180 px para o admin) pode estourar. Quando atualizar: se o `/test` medir
  `scrollWidth > clientWidth` em 1024 ou 1280 px, subir o breakpoint ou baixar o limite.
- `TOP_NAV_FULL_BAR_FROM` é exportado só para o teste ler o mapa. Se outro consumidor aparecer, o mapa vira prop.

## Hallmark (escopo de componente, `docs/DESIGN.md` como sistema travado)

Picks:

- Sistema: `docs/DESIGN.md`, sem sorteio de tema, sem scaffold, sem `tokens.css`, sem carimbo, sem log. Sem arquivo de
  preview de oito estados, pelo mesmo motivo (o estilo é Tailwind com os tokens do design system).
- Componente: barra fixa de 56 px, `bg-background/90` com desfoque, `border-b border-border`, a mesma receita do
  `Navbar`. Itens só texto; ativo em `bg-accent` + `font-medium` + `text-foreground`, inativo em
  `text-muted-foreground` + `font-normal`. Sem `--primary` na navegação; o acento fica com a ação de cada tela.
- Estados: hover (`hover:bg-accent`), foco (`focus-visible:ring-[3px]` do botão e dos links do `Sheet`), press
  (`pressable` em todo clicável), ativo (`data-active` + `aria-current`). Desabilitado, carregando, erro e sucesso não
  se aplicam a link de navegação; o seletor do admin herda os estados que já tinha.
- Movimento: nenhum novo. `DropdownMenu` e `Sheet` usam as entradas do design system.

`sloplint` (`node .claude/skills/hallmark/scripts/sloplint.mjs <TopNavbar.tsx> <topNavigation.tsx>
<PanelNavbarControls.tsx> --scope component`): `0 FAIL, 2 REFLEX, 1 WARN`.

- REFLEX 26b "no :active styling": dispensado. O `:active` vem da utility `pressable` em `globals.css`
  (`scale(0.97)`), que o lint estático não enxerga.
- REFLEX 26b "no :disabled styling": dispensado. Link de navegação não tem estado desabilitado.
- WARN 29 "glass": dispensado. É a receita da barra fixa do `Navbar`, já usada no `split`, e o contrato a mantém.

## Skills de design

| Skill | Rodou? | O que mudou |
|-------|--------|-------------|
| `ponytail` | sim | reaproveitei `NavItem`, `isNavUrlActive`, `useGuardedLinkNavigate`, `Sheet`, `DropdownMenu`, `PanelNavbarControls`; nenhuma dependência nova |
| `hallmark` | sim | Picks e lint acima |
| `i18n-sync` | sim | 5 chaves nos 3 idiomas |
| `web-design-guidelines` | sim, nos dois `.tsx` de UI tocados | `translate="no"` na marca. Link de pular para o conteúdo segue fora (pergunta 8 do plano) |
| `anti-ui-slop`, `emil-design-eng`, `break-ui`, `thinkui-anti-slop`, `mobile-native` | não carregadas nesta rodada | apliquei as regras já condensadas no `DESIGN.md` §4 e §5 (press, foco, `truncate`/`min-w-0`, alvo de toque). O pior caso (nome de 60 caracteres, rótulos longos em es) e o toque ficam para o `/test` medir |
| `frontend-design`, `ui-ux-pro-max`, `design-taste-frontend-v1` | não | a direção foi fechada no `/analyze` (seção 5.9 do plano) e no protótipo validado pelo usuário |
| `find-animation-opportunities`, `animate`, `choreograph`, `review-animations`, `animation-performance` | não | não há animação nova no diff |
| `ask-sonner` | não | o cabeçalho não dispara toast |
| `pick-ui-library` | não | nenhuma lib nova |
| `thinkui` | não | sem chave do MCP |

Gate de 6 perguntas (`DESIGN.md` §5), com o instrumento de cada resposta:

1. Específico: é a navegação deste painel (itens de `useCommonNavRoutes()`, seletor de suporte do admin). Instrumento:
   `topNavigationCommon.test.tsx`.
2. Evidência: sem ThinkUI; a forma veio do protótipo do usuário e do cabeçalho da `apps/web` (lido no `/analyze`).
3. Estados: excesso de itens coberto por `topNavbar.test.tsx` ("Mais"); vazio e carregando não existem no cabeçalho.
   Nome longo e largura real: a verificar no `/test`.
4. Conteúdo: nenhum nome de exemplo no markup; os testes usam rótulos do dicionário.
5. Hierarquia: o `PageHeader` de cada tela vence; o cabeçalho recua em `muted-foreground`. A verificar no `/test`.
6. Limites: nada foi renderizado em navegador nesta etapa (sem smoke). Ver a lista abaixo.

## Decisões em aberto

Nenhuma nova. As 10 do plano seguem com a opção adotada.

## Validação

| Comando | Resultado |
|---------|-----------|
| `pnpm --filter app typecheck` | passou, sem erros |
| `pnpm --filter app test` | 216 arquivos, 1964 testes passaram |
| `pnpm --filter @repo/internationalization test` | 8 arquivos, 74 testes passaram (paridade incluída) |
| `pnpm check` | `Checked 1493 files`, sem erros |
| `sloplint --scope component` | `0 FAIL, 2 REFLEX, 1 WARN` (dispensas acima) |

O que prova que o `split` não mudou: T3 (`commonLayoutByAppLayout.test.tsx`, ramo `split` e variável vazia com
`SidebarCommon` + `Navbar`, sem `TopNavigationCommon`, e o `/admin` com `SidebarAdmin` + `Navbar` em `split` e
`single`), T6 (os 11 casos antigos sem `compact`, mais "keeps the split trigger width" e o rótulo "Painel do usuário"
com `split` e vazio), T2 e os testes de barra lateral, título e folga de rolagem que passaram sem mudança de asserção.

Smoke local: não fiz. Não precisei me desbloquear, e subir a área comum exige sessão e emulador. Nenhum servidor foi
iniciado.

## A verificar no `/test`

Subir o `apps/app` com `NEXT_PUBLIC_APP_LAYOUT=single` (via `.env.local` temporário ou variável no comando) e entrar
como usuário comum e como admin personificando.

- Largura: `document.documentElement.scrollWidth <= clientWidth` em 390, 1024, 1280 e 1440 px, nos 3 idiomas, como
  comum e como admin personificando. Em 1024 (comum) e 1280 (admin) a barra cheia acaba de aparecer, então são os
  pontos de maior risco.
- Barra cheia × menu: abaixo de 1024 px (comum) e de 1280 px (admin) o `<nav>` some e aparece o botão "Abrir menu".
- `Sheet`: abre pela direita com Início, folhas com ícone, Configurações com as abas e, abaixo de 640 px, o idioma com
  o nome visível (confere a variante `[&_[lang]]:inline`). Escape devolve o foco ao botão. Links com 44 px de altura
  (`min-h-11`), medidos por `getBoundingClientRect`.
- Seletor do admin compacto: gatilho único com o nome da pessoa, popover com "Ambiente" e "Atuando como", opção "Área
  do usuário" / "User area" / "Área de usuario". Nome de 60 caracteres truncado sem empurrar sino nem avatar, em 390 e
  1280 px.
- Suporte ponta a ponta: `/admin` (barra lateral) → "Área do usuário" → `/{locale}/dashboard` com o cabeçalho; troca de
  pessoa; volta a "Administração".
- Impersonação somente leitura: aviso e ações desabilitadas em Entidades, Conta e Início; o menu do avatar mostra a
  pessoa personificada.
- Dark e light: contraste do texto inativo (`muted-foreground` sobre `background/90` com desfoque) e do anel de foco.
- Título da aba: "Área do usuário | Marca" na home do `single`; "Painel do usuário | Marca" no `split`.
- Troca de idioma em `/pt-br/dashboard` leva a `/en/dashboard`.
- `split` intacto: barra lateral, seletores lado a lado a partir de 768 px.
- Alvo de toque dos botões de ícone (36 px, igual ao `Navbar`): conferir com `mobile-native` se passa no celular.

## Lacunas de teste conhecidas

- Breakpoints só são conferidos pela classe no DOM (T4); a largura real depende de renderizar.
- O `LanguageSwitcher` e o `ProfileDropdown` estão mockados no `topNavbar.test.tsx`; a troca de idioma dentro do
  `Sheet` não tem teste de componente.
- Nenhum E2E roda no `single`; `panelSwitch.spec.ts` continua no `split`.
- "Voltar ao site" fica para `landing-session-awareness`: o lugar previsto é o fim do cluster da direita, antes do
  avatar, como `<a>` (atravessa zonas). Não deixei prop vazia esperando o item.
