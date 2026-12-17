# Revisão: área logada com cabeçalho de site no modo single

Rodada autônoma do `/cycle`, sem o usuário acompanhando. O diff revisado é o working tree contra `3262c2b6`. Nada foi
commitado nem enviado ao remoto nesta etapa.

## Branch

- Nome: `feat/app-layout-single-domain`, reutilizada. O usuário pediu que esta feature fosse implementada na mesma
  branch de `app-layout-single-domain`, que já está no remoto (`origin/feat/app-layout-single-domain`, 18 commits
  sobre `main`). Não foi criada branch nova.
- Validação do nome: o regex de `.claude/rules/git-commits.md` respondeu `branch OK: feat/app-layout-single-domain`.
  Sem `project` porque a branch atravessa vários apps (`web`, `app`, `api`, pacotes).
- Índice vazio no início da revisão (`git diff --cached --stat` sem saída).

## Revisão — feature `single-layout-top-navigation` (apps/app, packages/internationalization, docs)

### 🔴 Bloqueante

Nenhum.

### 🟡 Atenção

Nenhum.

### 🟢 Sugestão / nit

- `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountPreferencesForm.tsx:96` e `:164`:
  sem o `ModeToggle` no cabeçalho (pergunta 3 do plano), o tema na área comum só muda salvando Preferências, e o
  `Footer` fica desabilitado com `isImpersonating`. O admin que personifica alguém no `single` não troca o tema dentro
  da área do usuário. Ele troca no `/admin`, que mantém o `Navbar` com o `ModeToggle`, e o `next-themes` guarda a
  escolha no navegador. A premissa do plano ("o tema continua em Configurações > Preferências") vale para o usuário
  comum e não vale para o admin personificando. Sem correção; registrado em "Decisões em aberto".
- `apps/app/shared/components/ui/PanelNavbarControls.tsx:211-235`: no modo `compact`, o gatilho do seletor tem como
  nome acessível só o texto visível (o nome da pessoa ou "Administração"), sem dizer que é o seletor de ambiente. A
  marcação é a mesma do popover que o `split` já usa abaixo de `md`, então não é regressão desta feature. Fora do
  escopo.
- `apps/app/shared/providers/UnsavedChangesProvider.tsx:76`: o último recurso para devolver o foco depois do diálogo
  de alterações não salvas é o `SIDEBAR_TRIGGER_SELECTOR`, que não existe no `single`. Os dois caminhos anteriores
  (o próprio link de origem e o gatilho do menu ou do `Sheet` achado por `aria-controls`) cobrem o cabeçalho na
  leitura do código. Fica como item do `/test`, não como correção.

### ✅ OK

- Ordem dos redirecionamentos preservada: o ramo `single` (`(common)/layout.tsx:74`) vem depois do admin sem
  personificação → `/admin` (`:58`), da verificação de e-mail (`:66`) e do onboarding (`:71`). O `single` não pula
  nenhuma das três checagens.
- Segurança (skill `security-audit` em modo de orientação, focada no diff): nenhuma rota, guard, regra do Firestore,
  variável de ambiente ou contrato do SDK mudou. O somente leitura da impersonação continua na API
  (`apps/api/(shared)/lib/impersonation-read-only.ts`, consumido pelos dois guards) e o aviso continua nas telas
  (`ImpersonationReadOnlyNotice`), independente do layout. Os `href` do cabeçalho saem de `COMMON_ROUTES` com o
  locale do segmento `[locale]`; o logo da marca passa por `toHttpsUrl` em `packages/next-config/brand.ts`, e o nome
  é renderizado como texto. Nenhum achado com principal, recurso e efeito concretos.
- Nenhum consumidor de `useSidebar` sobra dentro da área comum sem `SidebarProvider`: os únicos são `Sidebar.tsx` e o
  `SidebarTrigger` do `Navbar`, que não renderizam no ramo `single`.
- Um `<main>` só no `single` (`layout.tsx:81`), com o `<header>` fora dele. No `split`, o `<main>` continua vindo do
  `SidebarInset`.
- i18n: nenhuma string literal em JSX; 5 chaves nos 3 idiomas (`environmentCommonSingle` e o bloco
  `shared.topNavigation`). O `aria-label` da marca junta marca e "Início" com vírgula, sem copy nova.
- `docs/DESIGN.md`: todo clicável novo tem `pressable` (direto ou via `buttonVariants`), foco por
  `focus-visible:ring-[3px]` com a cor do `--ring` vinda do `globals.css`, nenhum `transition-all`, nenhum acento
  `--primary` na navegação, `truncate`/`min-w-0` no nome da marca e nos links do `Sheet`. O `SheetContent` já traz
  `overscroll-contain` no design system.
- `web-design-guidelines` em `TopNavbar.tsx` e `PanelNavbarControls.tsx`: botão de ícone com `aria-label`, ícones
  decorativos com `aria-hidden`, imagem decorativa com `alt=""`, navegação por `Link`, `translate="no"` no nome da
  marca, alvo de 44 px nos links do `Sheet`. Link de pular para o conteúdo segue fora, como decidido na pergunta 8 do
  plano.
- `sloplint --scope component` (estático, sem `--render`): `0 FAIL, 2 REFLEX, 1 WARN`, o mesmo número do handoff,
  com as mesmas dispensas.
- Comentários: os três JSDoc novos explicam o porquê (breakpoint maior para o admin, grupo ativo em `/account` sem
  `tab`, `compact`). Nenhuma referência ao fluxo de agents no código ou nos testes.
- Testes: arquivos em `apps/app/__tests__/`, imports explícitos de `vitest`, sem `toBeInTheDocument` e sem
  `afterEach(cleanup)` nos arquivos novos.
- Corte de MVP da spec atendido item a item pela leitura: cabeçalho com logo, Início, itens de `useCommonNavRoutes()`
  e Configurações; Equipe só com a flag; seletor do admin com o comportamento de `PanelNavbarControls`; `/admin` e
  `split` sem mudança. A parte de celular, tema e idiomas depende de renderizar e está na lista abaixo.
- O handoff responde o gate de 6 perguntas e lista as skills de design que rodaram e as que ficaram de fora, com
  motivo.

### 👁 Verificar no `/test`

Subir o `apps/app` com `NEXT_PUBLIC_APP_LAYOUT=single`, entrando como usuário comum e como admin personificando.

1. Largura sem rolagem horizontal (afirmação de maior risco, porque sustenta o limite fixo de quatro folhas e os
   breakpoints `lg`/`xl`) — repro: `document.documentElement.scrollWidth <= clientWidth` em 390, 1024, 1280 e
   1440 px, nos 3 idiomas, como comum e como admin personificando com um nome de 60 caracteres. Em 1024 (comum) e
   1280 (admin) a barra cheia acabou de aparecer.
2. Troca entre barra cheia e menu — repro: abaixo de 1024 px (comum) e 1280 px (admin) o `<nav>` some e aparece
   "Abrir menu"; acima, o inverso.
3. `Sheet` — repro: abre pela direita com Início, folhas com ícone e as abas de Configurações; abaixo de 640 px o
   idioma aparece com o nome visível (variante `[&_[lang]]:inline`); Escape devolve o foco ao botão; links com
   44 px de altura por `getBoundingClientRect`.
4. Foco depois do diálogo de alterações não salvas — repro: com um formulário alterado, clicar num subitem de
   Configurações na barra e depois num link do `Sheet`, escolher "continuar editando" e conferir que o foco volta ao
   gatilho de Configurações ou ao link de origem, e não ao `<body>`.
5. Seletor compacto do admin — repro: gatilho único com o nome da pessoa; o popover mostra "Ambiente" e "Atuando
   como"; a opção comum diz "Área do usuário" / "User area" / "Área de usuario"; nome longo truncado sem empurrar o
   sino nem o avatar em 390 e 1280 px.
6. Suporte de ponta a ponta — repro: `/admin` → "Área do usuário" → `/{locale}/dashboard` com o cabeçalho; trocar
   de pessoa; voltar a "Administração".
7. Somente leitura — repro: aviso e ações desabilitadas em Entidades, Conta e Início com o admin personificando; o
   menu do avatar mostra a pessoa personificada.
8. Tema claro e escuro — repro: contraste do texto inativo (`muted-foreground` sobre `background/90` com desfoque) e
   do anel de foco. Para o admin personificando, trocar o tema no `/admin` antes de entrar na área do usuário (ver o
   primeiro item de 🟢).
9. Título da aba — repro: "Área do usuário | Marca" na home do `single`; "Painel do usuário | Marca" no `split`.
10. Idioma — repro: trocar o idioma em `/pt-br/dashboard` leva a `/en/dashboard`.
11. `split` intacto — repro: barra lateral e os dois seletores lado a lado a partir de 768 px.
12. Alvo de toque dos botões de ícone (36 px, igual ao `Navbar`) num celular, com `mobile-native`.

## Correções aplicadas

Nenhuma no código da feature. A leitura não achou problema que pedisse edição sem mudar uma decisão do plano.

Fora do código, a pedido do orquestrador:

- `docs/features/app-layout-single-domain/STATE.md`: `branch: -` → `feat/app-layout-single-domain`, linha `review`
  de `in-progress` para `done` (os commits dessa feature já estão no remoto, aprovados pelo usuário). Era o achado 🟢
  da auditoria desta rodada.

## Raio de impacto

| Símbolo | Mudança | Consumidores |
|---------|---------|--------------|
| `PanelNavbarControls` | prop opcional `compact` | `Navbar` (sem a prop, marcação de antes, coberta pelos 11 casos antigos) e `TopNavbar` (com a prop) |
| `commonAreaLabel` (novo) | rótulo da área comum por modo | `PanelNavbarControls` e `generateMetadata` de `(common)/layout.tsx`; no `single` o `/admin` também mostra "Área do usuário" no seletor |
| `TopNavbar` (novo) | cabeçalho genérico | só `TopNavigationCommon` |
| `topNavItems` (novo) | divisão de folhas e grupo ativo | só `TopNavbar` |
| `navbar.environmentCommonSingle`, `shared.topNavigation.*` | chaves novas | só os componentes acima; nenhuma chave renomeada ou removida |

Nenhuma mudança em `packages/sdk`, `packages/design-system`, `apps/api` ou `apps/web`.

## Lacunas de teste

| Lacuna (do handoff) | Veredito |
|---------------------|----------|
| Breakpoints conferidos só pela classe no DOM (T4) | aberta; o `/test` mede a largura real (item 1 e 2) |
| `LanguageSwitcher` e `ProfileDropdown` mockados em `topNavbar.test.tsx`; troca de idioma dentro do `Sheet` sem teste de componente | aberta; cobrir no `/test` pelo browser (itens 3 e 10), sem teste unitário novo, porque o componente do idioma não mudou |
| Nenhum E2E roda no `single`; `panelSwitch.spec.ts` segue no `split` | aberta e fora do escopo desta feature; o E2E do `single` pede as duas zonas em build e vale uma tarefa própria |
| "Voltar ao site" | fora de escopo: é a spec `landing-session-awareness` |

Lacuna nova: nenhuma.

## Decisões em aberto

1. Tema do admin personificando no `single`. Recomendação: manter como está (sem `ModeToggle` no cabeçalho). O admin
   troca o tema no `/admin`, a escolha fica no navegador, e o cabeçalho fica com um ícone a menos, que era o motivo da
   pergunta 3 do plano. Se o `/test` ou o usuário acharem ruim, voltar o `ModeToggle` é uma linha no `TopNavbar`.

## Gates estáticos

| Comando | Resultado |
|---------|-----------|
| `pnpm check` | `Checked 1493 files in 964ms. No fixes applied.` |
| `pnpm --filter app typecheck` | passou, sem erros |
| `pnpm --filter @repo/internationalization test` | 8 arquivos, 74 testes passaram (paridade incluída) |
| `sloplint --scope component` | `0 FAIL, 2 REFLEX, 1 WARN` |

A suíte do `apps/app` não foi rodada aqui. O número do handoff é 216 arquivos e 1964 testes, e nenhum arquivo de
código mudou nesta etapa.

## Auditoria do backlog no mesmo working tree

`specs/BACKLOG.md`, `specs/reference/AUDIT.md` e sete arquivos em `specs/features/` (incluindo o frontmatter e o
resumo de `single-layout-top-navigation.md`, editados pelo `/analyze`) são da auditoria desta rodada. Não foram
revisados contra o checklist de código. A varredura por segredo não achou senha, token, chave nem e-mail de pessoa
real; as ocorrências de "senha" no `AUDIT.md` falam da política de senha. Entram em commit próprio.

A pasta `docs/features/single-layout-top-navigation/` também foi varrida (`STATE.md`, `analyze/plan.md`,
`develop/handoff.md`, este arquivo): nenhum segredo, nenhum e-mail.

## Plano de commits

A regra de ordem coloca `packages/internationalization` depois dos apps. Aqui o i18n vai primeiro: o código do
`apps/app` lê `environmentCommonSingle` e `shared.topNavigation`, e com o i18n por último os commits do app quebrariam
o typecheck isoladamente. Com o i18n antes, cada commit passa sozinho.

1. `feat(internationalization): add the top navigation and user area labels`
   - `packages/internationalization/translations/apps/app/pages/navbar/index.ts`
   - `packages/internationalization/translations/apps/app/shared/topNavigation.ts`
   - `packages/internationalization/translations/apps/app/shared/index.ts`
2. `feat(app): add a compact panel switcher and name the user area by layout`
   - `apps/app/shared/lib/commonAreaLabel.ts`
   - `apps/app/__tests__/commonAreaLabel.test.ts`
   - `apps/app/shared/components/ui/PanelNavbarControls.tsx`
   - `apps/app/__tests__/panelNavbarControls.test.tsx`
3. `feat(app): add the top navigation bar`
   - `apps/app/shared/lib/topNavItems.ts`
   - `apps/app/__tests__/topNavItems.test.ts`
   - `apps/app/shared/components/ui/TopNavbar.tsx`
   - `apps/app/__tests__/topNavbar.test.tsx`
   - `apps/app/__tests__/focusNotObscuredScrollPadding.test.tsx`
4. `feat(app): use the top navigation in the common area of the single layout`
   - `apps/app/app/[locale]/(authenticated)/(common)/topNavigation.tsx`
   - `apps/app/__tests__/topNavigationCommon.test.tsx`
   - `apps/app/app/[locale]/(authenticated)/(common)/layout.tsx`
   - `apps/app/__tests__/commonLayoutByAppLayout.test.tsx`
   - `apps/app/__tests__/panelLayoutEmailGate.test.ts`
   - `apps/app/__tests__/panelLayoutTitle.test.ts`
5. `docs(app): list the top navbar among the fixed bars`
   - `apps/app/CLAUDE.md`
6. `docs: describe the top navigation of the single layout`
   - `docs/AUTH-PANEL.md`
   - `docs/AUTH-SSO.md`
   - `docs/FORKING.md`
7. `docs(specs): audit the backlog on the single layout branch`
   - `specs/BACKLOG.md`
   - `specs/reference/AUDIT.md`
   - `specs/features/admin-plan-prices.md`
   - `specs/features/admin-user-view-shortcut.md`
   - `specs/features/client-error-reporting.md`
   - `specs/features/kickoff-app-layout-decision.md`
   - `specs/features/kickoff-market-fields.md`
   - `specs/features/landing-session-awareness.md`
   - `specs/features/single-layout-top-navigation.md`
8. `docs(features): mark app-layout-single-domain as reviewed`
   - `docs/features/app-layout-single-domain/STATE.md`
9. `docs(specs): close single-layout-top-navigation` (gerado depois, pelo `/spec --close` do Passo 5.1)
10. `docs(features): single-layout-top-navigation`
    - `docs/features/single-layout-top-navigation/` inteira (`STATE.md`, `analyze/plan.md`, `develop/handoff.md`,
      `review/review.md` e o que o `/test` acrescentar)

O commit 8 fica separado do 10 porque cada `docs(features)` deve tratar de um slug só.

Título de PR sugerido (a branch não tem PR aberta e leva as duas features):
`feat: add the single domain app layout and its top navigation`.

Depois do último commit aprovado, o `/review` pergunta se deve rodar `git push origin feat/app-layout-single-domain`.

### Commits realizados

(preenchido pelo orquestrador)
