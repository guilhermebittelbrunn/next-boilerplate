# Handoff do `/develop`: ui-ux-design-review

A implementação foi dividida em três blocos. Cada bloco acrescenta a sua seção aqui.

## Bloco 1 (lotes 0–6)

Não há SDK, API, DTO nem código de erro novo neste bloco. Nenhuma chave de i18n nova: o `/i18n-sync` não rodou
porque não houve texto de UI novo.

### Arquivos por lote

| Lote | Itens | Arquivos |
|---|---|---|
| 0 | `"use server"` → `server-only`, locale validado | `packages/internationalization/server.ts`, `packages/internationalization/package.json` (dep `server-only`), `pnpm-lock.yaml` (+3 linhas), `packages/internationalization/vitest.config.mts`, `apps/web/vitest.config.mts`, `apps/app/vitest.config.mts`, `packages/internationalization/__tests__/serverOnly.test.ts` (novo) |
| 1 | C04 a C08 | `packages/design-system/styles/globals.css` (bloco `prefers-reduced-motion`), `packages/design-system/__tests__/reducedMotion.test.ts` (novo) |
| 2 | C16 | `globals.css` (`outline-ring` sólido, regra `:focus-visible:not([aria-invalid="true"])` a 70 %), `docs/DESIGN.md` §4 (só o parágrafo "Foco visível sempre", texto do plano), `__tests__/themeContrast.test.ts` (estende) |
| 3 | C11, C12 | `components/ui/responsive-image.tsx`, `components/ui/mode-toggle.tsx`, `__tests__/responsiveImage.test.tsx` (novo) |
| 4 | C09, C10, C107, C124, guarda de C50 | `components/ui/sidebar.tsx`, `components/ui/tabs.tsx`, `__tests__/shadcnDivergences.test.ts` (novo), `packages/CLAUDE.md` (tabela "Divergências do shadcn") |
| 5 | C22, C37, C49, C50, C51, C52, C53, C54 | `components/ui/table.tsx`, `sheet.tsx`, `switch.tsx`, `checkbox.tsx`, `label.tsx`, `input.tsx`, `select/index.tsx`, `mode-toggle.tsx`, `components/form/hookform/hookformInputPassword.tsx`, `globals.css` (`@utility hit-area`); testes `label.test.tsx` e `modeToggle.test.tsx` (novos), `componentCopy.test.tsx` e `apps/web/__tests__/headerMobileMenu.test.tsx` (papel `menuitemradio`); uso do `hit-area` em `EntitiesListClient.tsx`, `UsersListClient.tsx` e `AccountRecoveryCodes.tsx` (`apps/app`) |
| 6 | C59 | `packages/auth/provider.tsx`, `apps/app/__tests__/authProviderStableValue.test.tsx` (novo), oito chamadores migrados para `useAuthActions()` e os mocks de nove testes (ver "Decisões do usuário (bloco 1)") |

Todos os caminhos de `components/` e `__tests__/` sem prefixo estão em `packages/design-system/`.

### Desvios do plano

1. **Alias de `server-only` também na `apps/app`.** O plano previa o alias só na `apps/web`. Sem ele, oito suítes da
   `apps/app` caíram ao importar páginas que leem `@repo/internationalization/server`. O alias não é a string
   `"server-only/empty.js"`: o `exports` do pacote só publica `"."`, e o Vite recusa o subcaminho. Os três
   `vitest.config.mts` resolvem o pacote com `createRequire` e apontam para o `empty.js` pelo caminho do arquivo.
2. **`pnpm-lock.yaml`.** O `pnpm install --offline` também reescreveu a entrada do `resend` (perdeu o peer
   `@react-email/render`). Essas linhas foram restauradas à mão; o diff final do lock é só a dependência
   `server-only` do pacote de i18n, e `pnpm install --frozen-lockfile --offline` passa.
3. **Tooltip da sidebar (C107).** Tirar `delayDuration={0}` não resolve: o `TooltipProvider` do registro
   (`tooltip.tsx:9`) tem `delayDuration = 0` como padrão e, aninhado, cria contexto próprio, sem herdar o 400/300 do
   provedor raiz. A sidebar passa `delayDuration={400} skipDelayDuration={300}` explicitamente. Tirar o provedor
   aninhado faria a sidebar quebrar fora do `DesignSystemProvider` (o Radix lança sem provedor). A guarda e a tabela
   vigiam esse texto.
4. **Trilho do switch e borda do checkbox (C49) com `/70`, não `/40` e `/60`.** Os valores de partida do plano
   reprovam. Medição feita com a mesma conversão OKLab → sRGB e a composição em sRGB do `themeContrast.test.ts`
   (script de rascunho, depois virou caso de teste):

   | Par contra `--card` | Claro | Escuro |
   |---|---|---|
   | `muted-foreground` a 40 % | 1,81 | 2,21 |
   | `muted-foreground` a 60 % | 2,57 | 3,42 |
   | `muted-foreground` a 70 % | 3,12 | 4,20 |
   | borda a 70 % sobre o preenchimento escuro do checkbox (`input/30` sobre `card`) | | 3,98 |
   | polegar sobre o trilho a 70 % (fora do critério, só registro) | 2,99 | 3,90 |
   | anel `--ring` a 70 % sobre `--card` / `--background` | 3,40 / 3,32 | 4,18 / 4,30 |

   O `dark:data-[state=unchecked]:bg-input/80` do switch saiu, porque sobrescrevia o trilho no escuro. O teste de
   contraste lê o alfa direto do `switch.tsx`, do `checkbox.tsx` e do `globals.css`.
5. **C50, espaçamento do rótulo.** Sem o `mb-1.5` no `Label`, o `Input` com prop `label` (que devolve fragmento, sem
   contêiner) perderia o espaço. Ele passou a usar `<Label className="mb-2">`, igual ao `gap-2` dos outros compostos.
   Nenhum chamador usa `Input` com `label` hoje (busca por `<Input` com `label=` em `apps` e `packages`).
6. **Lote 6.** Superado pela decisão do usuário registrada abaixo: o contexto foi separado em estado e ações.
7. **Teste do lote 6 na `apps/app`, não em `packages/auth/__tests__`.** O `packages/auth` roda em ambiente `node`
   sem `@testing-library/react` nem `jsdom`. Os testes que montam o `AuthProvider` já moram em
   `apps/app/__tests__/authProvider*.test.tsx`, e o novo segue o mesmo molde.
8. **Teste do `mode-toggle` em arquivo próprio.** O C53 trocou os itens para `menuitemradio`; o `componentCopy.test.tsx`
   e o `headerMobileMenu.test.tsx` da `apps/web` foram ajustados ao papel novo, e o `modeToggle.test.tsx` confere
   `aria-checked` com `next-themes` mockado.

### Atalhos deliberados

- `hit-area` usa `inset: calc(var(--spacing) * -1.5)` (6 px para cada lado) só com `pointer: coarse`. Dá 28 × 28
  no checkbox e 44 × 30 no switch. Limite: em linha de tabela que também é clicável, os 6 px extras capturam o toque
  em vez da linha. Atualizar se o `/test` medir conflito com a linha ou se um controle novo precisar de mais área.
- `useStableMutation` depende de quatro campos do resultado da mutation. Limite: se uma versão futura do TanStack
  acrescentar campo que muda sem mexer nesses quatro, o consumidor recebe o objeto antigo. Atualizar ao subir a
  versão maior do `@tanstack/react-query`; o `authProviderStableValue.test.tsx` cobre a passagem de `idle` para
  `pending`.

### Skills de design

| Skill | O que fez neste bloco |
|---|---|
| `ponytail` (full) | Alias por arquivo em vez de módulo stub novo; no lote 6, só os chamadores que leem apenas ações foram migrados |
| `review-animations` (lida via `Read`) | Conferiu `mode-toggle` (só `transform` e `opacity`, 200 ms, `--ease-out`, sem `scale(0)`), sidebar (`--ease-in-out`, `motion-reduce`) e spinner a 3 s. Achado que fica: o padrão 5 da skill pede saída em 0,9 a 0,97 e o plano fixou `scale-75`; mantido pelo plano |
| `animation-performance` | Aplicada por leitura: as propriedades de layout da sidebar seguem dispensadas pela decisão 2; nada novo anima fora de `transform`/`opacity` |
| `web-design-guidelines` | Aplicada por leitura nos arquivos tocados: `aria-label` na busca do `Select`, `role="img"` no erro de imagem, asterisco com `aria-hidden`, `text-base md:text-sm` contra o zoom do iOS |
| `break-ui` | Senha de 40 caracteres levou ao `pr-10`; nome vazio no `alt` não foi tratado (o `alt` é obrigatório no tipo) |
| `emil-design-eng` | Fechar do sheet com `pressable` e anel do contrato; transição duplicada (`transition-opacity` junto com `pressable`) removida |
| `mobile-native` | Busca da tabela a 16 px no celular e `hit-area` só com ponteiro grosso |
| `thinkui-anti-slop` (gate de 6 perguntas) | Pergunta 2 pulada (sem chave do ThinkUI). Pergunta 3 (estados): o erro de imagem ganhou nome. Pergunta 6 vai para o `/test` |
| `hallmark` | Só o `sloplint` estático, sem tela nova (saída abaixo) |
| `anti-ui-slop`, `frontend-design`, `ui-ux-pro-max`, `design-taste-frontend-v1`, `thinkui` | Puladas: não há tela nem componente novo neste bloco |
| `find-animation-opportunities`, `animate`, `choreograph`, `animation-vocabulary`, `remove-animations` | Puladas: nenhuma animação nova; o bloco só desliga ou ajusta movimento existente |
| `ask-sonner`, `pick-ui-library` | Puladas: sem toast novo e sem biblioteca nova (a dependência `server-only` já era usada pelo design system) |

### Saída do `sloplint`

`node .claude/skills/hallmark/scripts/sloplint.mjs <13 arquivos do design system e provider.tsx> --scope component`:
3 FAIL, 2 REFLEX, 1 WARN.

- FAIL 10a em `sidebar.tsx:251, 262, 511`: dispensados pela decisão 2 (seção 3.3 do plano). As linhas mudaram de
  254/265/512 para 251/262/511 porque o arquivo ganhou e perdeu linhas.
- REFLEX 26b em `select/index.tsx:1`: falso positivo da seção 3.3 (o controle vem de primitivos com estados).
- WARN 29 em `sheet.tsx:36`: vidro dispensado (fora do corte).

`... --scope app` nos três arquivos da `apps/app`: 2 FAIL, 2 REFLEX.

- FAIL 19 em `UsersListClient.tsx:104`: o travessão "—" como marcador de célula vazia já existia; não é deste
  lote. Fica para o lote do painel ou para o `/review` decidir.
- FAIL 26a e REFLEX 26b em `AccountRecoveryCodes.tsx`: falso positivo da seção 3.3 (o `Checkbox` e o `Button`
  trazem anel e estados).

### Gates

| Comando | Resultado |
|---|---|
| `pnpm turbo run typecheck --filter=@repo/design-system --filter=@repo/internationalization --filter=@repo/auth --filter=app --filter=web` | 5 de 5 tarefas passaram |
| `pnpm --filter @repo/internationalization test` | 8 arquivos, 74 testes passaram (inclui a paridade dos 3 idiomas) |
| `pnpm --filter @repo/design-system test` | 21 arquivos, 287 testes passaram |
| `pnpm turbo run test --filter=@repo/auth` (junto do turbo acima) | 18 arquivos, 260 testes passaram |
| `pnpm turbo run test --filter=app --filter=web` | `app` 196 arquivos / 1760 testes; `web` 44 arquivos / 409 testes, todos passando |
| `pnpm check` | 1365 arquivos, sem erro |
| Mutação do lote 6 | Com o `provider.tsx` de `HEAD`, os 2 testes de `authProviderStableValue.test.tsx` falham; com a mudança, passam |
| Tailwind compilado (script de rascunho com `@tailwindcss/postcss` sobre o `globals.css`) | `hit-area`, a regra do anel fora de `@layer` (com fallback `var(--ring)` sem `color-mix`), `outline-color: var(--ring)` na base e os três seletores de movimento reduzido saem no CSS final |

Uma rodada do `pnpm --filter web test` falhou com `Timeout starting forks runner` (carga da máquina, sem teste
reprovado); a repetição passou.

### A verificar no `/test`

- Os builds dos dois apps com `server-only` no dicionário: nenhum importador `"use client"` foi encontrado (busca por
  `internationalization/server` em arquivos com `"use client"`), mas o build não rodou aqui. Confirmar que
  `pnpm --filter app build` e `pnpm --filter web build` passam e que nenhum `server-reference-manifest.json` cita
  `packages/internationalization/server.ts`.
- Anel vermelho do botão e do badge destrutivos focados por teclado, a `ring-destructive/70`, nos dois temas
  (números calculados abaixo; falta a medição renderizada).
- Todos os critérios dos lotes 1 a 5 do plano que dependem de render (estilo computado com movimento reduzido,
  contraste medido do anel na tela, alvo de toque a 390 px, zoom do iPhone na busca, senha longa sob o olho).
- Distância entre rótulo e campo no `Input`, no `Textarea` e no `Select` depois de tirar o `mb-1.5`. O `Label` agora
  usa `text-foreground` em vez de cinza: o rótulo fica mais escuro nos dois temas.
- Polegar do switch claro sobre o trilho a 70 %: 2,99:1 no cálculo. Não é critério do plano; registrar a medição.
- Lote 6 no React DevTools Profiler: renovar o token re-renderiza quem lê `user` ou `accessToken` e não
  re-renderiza os oito componentes migrados para `useAuthActions()`. Entrar, sair, link por e-mail, convite e
  segundo fator continuam funcionando nos dois apps.

### Lacunas de teste conhecidas

- Nenhum teste versionado cobre o `hit-area`. A compilação do Tailwind foi conferida uma vez, por script de
  rascunho; a área no navegador fica para o `/test`.
- O `pressable` do `button.tsx` continua sem guarda (a tabela de divergências registra isso).

### Decisões do usuário (bloco 1)

As duas decisões em aberto da primeira versão deste handoff foram respondidas e aplicadas ainda no bloco 1.

**1. `AuthContext` em dois contextos.** `packages/auth/provider.tsx` tem agora `AuthStateContext` (`user`,
`loading`, `accessToken`) e `AuthActionsContext` (`signIn`, `signInWithGoogle`, `signInWithEmailLink`, `signOut`,
`completeSecondFactor`), cada um com valor memoizado. O hook novo `useAuthActions()` lê só as ações. `useAuth()`
continua com a mesma assinatura e junta os dois. O `if (!context) throw` antigo saiu: com o padrão `{}` do
`createContext` ele nunca disparava. As mutations seguem por `useStableMutation`, então o contexto de ações só
muda quando o estado de uma mutation muda (por exemplo `signOut.isPending`), nunca na renovação do token.

Dos 25 chamadores de `useAuth()` fora de testes, oito usam só ações e foram migrados para `useAuthActions()`:

| Arquivo (`apps/app/app/[locale]/`) | Lê |
|---|---|
| `(unauthenticated)/invite/components/InvitationAcceptance.tsx` | `signOut` |
| `(unauthenticated)/sign-in/email-link/components/EmailLinkCompletion.tsx` | `signInWithEmailLink` |
| `(authenticated)/(common)/(pages)/account/(components)/AccountSignInMethodsPanel.tsx` | `signOut` |
| `(authenticated)/(common)/(pages)/account/(components)/AccountSecurityForm.tsx` | `signOut` |
| `(authenticated)/(common)/(pages)/account/(components)/AccountPasswordSetForm.tsx` | `signOut` |
| `(authenticated)/(common)/(pages)/account/(components)/AccountRecentSignInNotice.tsx` | `signOut` |
| `(authenticated)/(common)/(pages)/account/(hooks)/useAccountDataRights.tsx` | `signOut` |
| `(authenticated)/confirm-email/(components)/ConfirmEmailClient.tsx` | `signOut` |

Os outros 17 leem estado (`user`, `loading` ou `accessToken`) e não foram tocados, inclusive os da `apps/web`.
Nove testes mockavam `@repo/auth/provider` só com `default`; o mock passou a exportar a mesma função também como
`useAuthActions`: `accountSecondFactorPanel`, `accountSecurityForm`, `accountSecurityFormRequests`,
`accountSignInMethodsPanel`, `accountSignInMethodsSessionsNotRevoked`, `confirmEmailClient`, `emailLinkCompletion`,
`invitationAcceptance` e `useAccountDataRights`.

Prova: `authProviderStableValue.test.tsx` ganhou o caso "renews the token without re-rendering a component that
only reads the actions". Ele dispara dois eventos de ID token com tokens diferentes, espera o `accessToken` mudar
no consumidor de `useAuth()` e confere que o consumidor de `useAuthActions()` não renderizou de novo. Com
`useAuthActions()` adulterado para também ler o contexto de estado, o caso falha; com o código real, passa.

**2. Anel da variante destrutiva.** A regra global passou a ser
`:focus-visible:not([aria-invalid="true"], [data-variant="destructive"])`. `Button` e `Badge` publicam
`data-variant`, então a variante destrutiva fica com o anel declarado no componente. Os alfas do registro ficavam
abaixo de 3:1 (o botão usava `/30`; o badge, `/20` no claro e `/40` no escuro):

| `--destructive` sobre | Claro /30 | Claro /40 | Claro /60 | Claro /70 | Escuro /30 | Escuro /40 | Escuro /60 | Escuro /70 |
|---|---|---|---|---|---|---|---|---|
| `--card` | 1,69 | 2,06 | 3,08 | 3,78 | 1,62 | 1,99 | 3,00 | 3,65 |
| `--background` | 1,68 | 2,04 | 3,02 | 3,69 | 1,60 | 1,97 | 3,05 | 3,77 |

O alfa ficou em 70 % nos dois (`focus-visible:ring-destructive/70`), porque 60 % fica em 3,00 no escuro, sem folga.
O `dark:focus-visible:ring-destructive/40` do badge saiu. O `themeContrast.test.ts` lê o alfa do `button.tsx` e do
`badge.tsx` e cobra 3:1 contra `--card` e `--background` nos dois temas; a expressão que lê a regra global exige a
exclusão da variante destrutiva. `docs/DESIGN.md` §4 diz que a variante destrutiva e o campo inválido têm anel
próprio, e a tabela de divergências em `packages/CLAUDE.md` ganhou a linha de `button.tsx` e `badge.tsx`.
O anel de campo inválido (`aria-invalid:ring-destructive/20`) não mudou: não fazia parte do pedido.

Gates depois das duas mudanças:

| Comando | Resultado |
|---|---|
| `pnpm turbo run typecheck --filter=@repo/design-system --filter=@repo/auth --filter=app --filter=web` | 4 de 4 |
| `pnpm turbo run test --filter=@repo/design-system --filter=@repo/auth --filter=app --filter=web` | design-system 295, auth 260, app 1761, web 409 testes, todos passando (10 de 10 tarefas, contando dependências) |
| `pnpm check` | saída 0 |
| `sloplint --scope component` em `button.tsx` e `badge.tsx` | 0 FAIL; 1 WARN 48 da sombra com `oklch` literal no `button.tsx`, que já existia (C62, backlog) |
| Tailwind compilado (script de rascunho) | a regra sai como `:focus-visible:not([aria-invalid="true"], [data-variant="destructive"])` |

### Decisões em aberto

Nenhuma neste bloco.

## Bloco 2 (lotes 7–13)

Tudo na `apps/app`, mais a regra no `biome.jsonc`, uma linha em `responsive-image.tsx` do design system, as chaves
novas no `@repo/internationalization` e, por causa da regra do barrel do `hookform`, os imports de três formulários da
`apps/web`. Nenhum DTO, action do SDK, rota da API ou `error.code` mudou.

### Arquivos por lote

Caminhos curtos: `ui/` é `apps/app/shared/components/ui/`, `(common)` é
`apps/app/app/[locale]/(authenticated)/(common)/(pages)/`, `(admin)` é
`apps/app/app/[locale]/(authenticated)/(admin)/admin/(pages)/`, `__tests__/` é `apps/app/__tests__/`.

| Lote | Itens | Arquivos |
|---|---|---|
| 7 | C01, C02, C03, C15 | `ui/LanguageSwitcher.tsx` (ícone `Languages`, nome do idioma com `lang`, sem bandeira), `ui/LoadErrorState.tsx`, `ui/ScrollToTopButton.tsx`, `ui/PanelNavbarControls.tsx` (`aria-label={navbarCopy.actingAsUserLabel}` nos dois `Select` de usuário); testes `sharedComponentCopy.test.tsx`, `loadErrorState.test.tsx`, `scrollToTopButton.test.tsx` (novo), `panelNavbarControls.test.tsx` |
| 8 | C17, C118 | os oito consumidores do barrel de `components/ui` (`PanelNavbarControls`, `EntitiesListClient`, `UsersListClient`, `AuditListClient`, `AccountSessionsPanel`, `AccountActivityPanel`, `OrganizationMembersTable`, `OrganizationInvitationsTable`); os 25 consumidores do barrel `components/form/hookform` (22 na `apps/app`, entre formulários de autenticação, conta, entidade, onboarding, auditoria, usuário e convite, e 3 na `apps/web`: `sign-in-form-client.tsx`, `sign-up-form-client.tsx`, `contact-form-client.tsx`); `biome.jsonc` (`noRestrictedImports` com os dois barrels em `apps/**`, fora de `__tests__`); `apps/app/next.config.ts` (`...config.images`); mocks de oito testes que mockavam o barrel de `components/ui` |
| 9 | C56 | `apps/app/lib/server/panelSnapshot.ts` (`mayBeImpersonating()` e o curto-circuito dentro de `isImpersonating()`), `__tests__/panelSnapshot.test.ts` |
| 10 | C23, C24, C30, C31, C43 | `ui/Container.tsx` (`onRetry`, `retrying`), `ui/PageRenderError.tsx` (novo), `(common)/error.tsx` e `(admin)/error.tsx` (novos), `ui/NotFoundPage.tsx` (`h1`), `apps/app/app/global-error.tsx`; telas com `refetch`: `EntitiesListClient`, `EditEntityClient`, `OrganizationClient`, `AccountClient`, `AdminAccountClient`, `EditUserClient`, `OnboardingClient`, `UsersListClient`; tabelas com `LoadErrorState`: `AccountSessionsPanel`, `OrganizationMembersTable`, `OrganizationInvitationsTable`, `AccountPurchasesSection`; hooks que passaram a expor `isFetching`/`refetch`: `useMyAccount`, `useOrganization`, `useFindEntityById`, `useFindUserById`, `useInvitationPreview`; convite: `InvitationAcceptance.tsx` (ramo de falha de carga, extraído em `InvitationPreviewFailure`); testes `containerRetry.test.tsx` (novo), `invitationAcceptance`, `globalErrorLocale`, `notFoundPageHomeLink` |
| 11 | C21, C25, C26, C27, C28, C29, C32, C33 | `apps/app/app/layout.tsx` (`data-scroll-behavior="smooth"`), `ui/Sidebar.tsx` (ramo recolhido vira `DropdownMenu` lateral), `AccountTabs.tsx` (troca de seção passa pela guarda), `ui/PanelNavbarControls.tsx` (dois layouts por classe, `Popover` no lugar do `DropdownMenu`, nome do impersonado no gatilho compacto), `ui/PreferenceControls.tsx` (novo: idioma e tema), `(unauthenticated)/layout.tsx`, `OnboardingClient.tsx`, `ConfirmEmailClient.tsx`, `ui/ProfileDropdown.tsx` (gatilho com `Button variant="ghost"`), `CommonHomeClient.tsx` (`ImpersonationReadOnlyNotice`); testes `accountTabs`, `onboardingClient`, `authLayoutBrand`, `confirmEmailClient`, `sidebarCollapsedBranch.test.tsx` (novo) |
| 12 | C38 | `(common)/playground/page.tsx`, `packages/internationalization/translations/apps/app/pages/common/playground.ts` (novo) e `common/index.ts`; `__tests__/playgroundCopy.test.ts` (novo) |
| extra | FAIL 19 do `sloplint` | `UsersListClient.tsx`: nome ausente vira célula com texto só para leitor de tela (`adminUsersList.missingName`) no lugar do "—"; chave `apps.app.pages.admin.users.list.missingName` nos três idiomas; `__tests__/usersListLastAccess.test.tsx` ganhou o caso nos três idiomas. `ProfileDropdown.tsx`: o nome ao lado do avatar passou de `inline` para `block` com `min-w-0`, para o `truncate` funcionar |
| 13 | C57, C58 | `(admin)/users/(pages)/edit/[id]/page.tsx` (Server Component com prefetch) e `EditUserClient.tsx` (novo, o antigo `page.tsx`), `packages/design-system/components/ui/responsive-image.tsx` (`sizes={`${width}px`}`), `packages/design-system/__tests__/responsiveImage.test.tsx`; `editUserPageOwnAccount.test.tsx` importa o `EditUserClient` |

Chaves novas de i18n, nos três idiomas: `apps.app.pages.admin.users.messages.listLoadError`,
`apps.app.pages.admin.users.list.missingName`,
`apps.app.pages.invitation.loadErrorTitle` e `loadErrorBody`, `apps.app.pages.common.globalError.description`,
`pageError` e `goHome`, e o módulo inteiro `apps.app.pages.common.playground`. O `/i18n-sync` foi carregado na segunda
rodada: as chaves seguem a mesma estrutura nos três idiomas, a folha nova está ligada no `common/index.ts` e o teste de
paridade passou.

### Desvios do plano

1. **Lote 9 sem tocar nas oito páginas.** O curto-circuito entrou dentro de `isImpersonating()`: sem os dois cookies
   (papel `COMMON` e alvo), a função responde `false` sem chamar `getAppSessionUser()`. As dez páginas que já chamavam
   `isImpersonating()` (as oito do `sweep-perf.md`, o onboarding e a edição de usuário nova) ganham o prefetch em
   paralelo sem mudar de código. Com os cookies, o caminho é o de antes. `mayBeImpersonating()` fica exportada e
   testada.
2. **Lote 13, `unoptimized` da lista de entidades fica.** O motivo está no histórico da feature `file-upload-storage`:
   a foto é URL assinada que expira em 15 minutos, e o campo ainda aceita URL externa arbitrária, que derruba a página
   com `next-image-unconfigured-host` se passar pelo otimizador. Pelo plano, o item volta ao backlog. Só o `sizes`
   mudou. O critério "cada avatar transfere menos de 10 KB" não vale para a lista de entidades enquanto o `unoptimized`
   existir; vale para os avatares que passam pelo otimizador (lista de usuários).
3. **Lote 11, idioma também no onboarding e na confirmação de e-mail com o tema.** As duas telas não tinham
   `ModeToggle`. O `PreferenceControls` põe os dois botões juntos nas três superfícies (layout de autenticação,
   onboarding, confirmação).
4. **Lote 11, sub-rótulo do `Popover` do navbar mobile.** O título acima do segundo `Select` passou de "Selecione o
   usuário" para "Atuando como" (`actingAsUserLabel`), o mesmo nome acessível do controle. O placeholder continua
   "Selecione o usuário".
5. **Lote 10, `error.tsx` com componente compartilhado.** Os dois arquivos são um invólucro de três linhas em volta de
   `ui/PageRenderError.tsx`. O re-export direto reprovou no `noBarrelFile` do Biome. O "Tentar de novo" chama
   `router.refresh()` e depois `reset()` dentro de `startTransition`, porque `reset` sozinho re-renderiza com o payload
   do servidor que lançou.
6. **Lote 10, títulos de página no erro de render.** O `error.tsx` mostra o `Container` com o `LoadErrorState`, sem
   `Header` nem `PageHeader`: quem lançou pode ter sido a própria página, e o breadcrumb depende dela.
7. **Lote 12, dados de exemplo.** E-mails `pessoa-*@example.com` viraram `member-*@example.com` e `ana@example.com`;
   preço, contagem, data e porcentagem saem por `toLocaleString(locale)`. Os títulos que são nome de componente
   (`Button`, `Table`, `Kbd`) ficaram literais.
8. **Lote 8 também na `apps/web`.** A regra contra o barrel do `hookform` vale para `apps/**`, então os três
   formulários da landing que importavam o barrel trocaram o import pelo arquivo do campo. É só a linha de import; o
   resto desses arquivos fica para o bloco 3.
9. **Lote 8, mocks dos testes.** Oito testes mockavam o barrel. Cada um ganhou `vi.mock` por arquivo
   (`.../ui/table`, `.../ui/action-menu`, `.../ui/add-button`, `.../ui/select`) que devolve o mock do barrel, para não
   reescrever as fábricas. A regra do Biome exclui `apps/**/__tests__/**` por isso.
10. **Lote 11, foco no onboarding com `flushSync`.** A primeira versão usava um `useEffect` com `step` na lista de
   dependências e um ref de sinalização; o Biome reprovou a dependência. O `onSuccess` agora chama
   `flushSync(() => setStep(...))` e foca o `h2` em seguida.

### Atalhos deliberados

- `mayBeImpersonating()` só olha os cookies. Limite: se um dia a impersonação puder começar sem o cookie de alvo (por
  exemplo, por cabeçalho), o prefetch roda como o admin e hidrata a lista errada até o cliente refazer. Atualizar junto
  de qualquer mudança no contrato de cookies de `docs/AUTH-PANEL.md`.
- Trocar de seção da conta com edição pendente e escolher "Sair" faz `router.push` para `?tab=...` (o provedor da
  guarda sempre navega). Limite: cria uma entrada no histórico e refaz o RSC da página da conta, em vez do
  `replaceState` da troca limpa. Atualizar se o `/test` achar o voltar do navegador confuso nesse caso.
- O teste do playground é leitura de arquivo: reprova linha com acento de português ou espanhol. Limite: texto em
  inglês fixo no JSX passa. Atualizar se o playground voltar a crescer.

### Primeira carga de JavaScript (lote 8)

Instrumento: `node docs/features/ui-ux-design-review/analyze/firstload.mjs apps/app/.next`. "Antes" é o build de
21:01 de 2026-12-02 que estava em `apps/app/.next` (o da análise, sem os blocos 1 e 2). "Rodada 1" é o build com o
barrel de `components/ui` trocado. "Rodada 2" é o build de 2026-12-03 com o barrel do `hookform` também trocado e a
regra estendida. KB gzip, rootMainFiles inclusos (130 KB nos três).

| Rota | Antes | Rodada 1 | Rodada 2 |
|---|---|---|---|
| `/` (início do painel) | 654 | 428 | 429 |
| `/entities` | 654 | 438 | 438 |
| `/entities/create` | 658 | 481 | 476 |
| `/entities/edit/[id]` | 658 | 482 | 476 |
| `/organization` | 658 | 485 | 443 |
| `/account` | 671 | 500 | 476 |
| `/playground` | 661 | 446 | 446 |
| `/admin` | 652 | 425 | 426 |
| `/admin/users` | 649 | 432 | 433 |
| `/admin/users/create` | 651 | 473 | 435 |
| `/admin/users/edit/[id]` | 651 | 474 | 436 |
| `/admin/audit` | 652 | 478 | 461 |
| `/admin/account` | 667 | 496 | 472 |
| `/sign-in` | 453 | 461 | 411 |
| `/sign-up` | 452 | 461 | 411 |
| `/sign-in/email-link` | 448 | 457 | 404 |
| `/sign-in/second-factor` | 441 | 450 | 401 |
| `/forgot-password` | 443 | 453 | 399 |
| `/reset-password` | 443 | 453 | 402 |
| `/onboarding` | 436 | 455 | 413 |
| `/confirm-email` | 442 | 460 | 414 |
| `/invite` | 354 | 362 | 362 |
| `/verify-email` | 350 | 358 | 358 |

Das 13 telas do painel (comum e admin), 8 ficaram abaixo de 450 KB na rodada 2; eram 5 na rodada 1. As cinco que
passam de 450 usam de fato o que carregam: `/entities/create`, `/entities/edit/[id]` e `/admin/audit` têm campo de
data (chunk de 24 KB com `DayPicker`), e `/account` e `/admin/account` têm o código do segundo fator (chunk de 17 a
18 KB com `input-otp`). Instrumento: busca de `DayPicker`, `input-otp`, `recharts` e `cmdk` nos chunks que o script
lista com a rota como segundo argumento; em `/onboarding` e `/organization` a busca não acha nenhum deles. Todas as
telas de autenticação ficaram abaixo de 450 e abaixo do "antes", mesmo com o `PreferenceControls` do lote 11.

Cadeia que levava o calendário e o OTP a telas que não usam nenhum dos dois, conferida lendo os imports:
`OnboardingProfileStep.tsx` (só usa `HookFormInput`) importava `@repo/design-system/components/form/hookform`, cujo
`index.ts` reexporta `hookformDateInput.tsx`, que importa `ui/date-input.tsx`, que importa `ui/calendar.tsx`, que
importa `react-day-picker`; o mesmo `index.ts` reexporta `hookformInputOtp.tsx`, que importa `input-otp` e
`ui/input-otp.tsx`. Qualquer formulário que importasse um campo pelo barrel levava os dois.

`grep -rln "internationalization/server" apps/app/.next/server --include=server-reference-manifest.json` não
devolveu nada nas duas rodadas (critério do lote 0, só na `apps/app`).

### Skills de design

| Skill | O que fez neste bloco |
|---|---|
| `ponytail` (full) | Curto-circuito dentro de `isImpersonating()` em vez de editar dez páginas; mocks por arquivo delegando ao do barrel; `PreferenceControls` reaproveitado em três telas |
| `vercel-react-best-practices` | Lote 8: `bundle-barrel-imports`; lote 9: `async-cheap-condition-before-await` e `server-parallel-fetching`; lote 13: prefetch no servidor com `HydrationBoundary`, `sizes` do `next/image` |
| `hallmark` | Carregada com escopo de app e `docs/DESIGN.md` travado; sem tema, scaffold, carimbo nem log. Bloco de escolhas abaixo; só o `sloplint` estático |
| `web-design-guidelines` | Regras lidas de `references/command.md` e aplicadas aos arquivos do bloco. Mudou: o `h2` focável do onboarding perdeu o `outline-none` |
| `thinkui-anti-slop` | Gate abaixo; pergunta 2 pulada (sem chave do ThinkUI) |
| `review-animations` (lida via `Read`) | Nenhuma animação nova. O `Popover` do navbar e o menu lateral da sidebar recolhida usam os primitivos com `origin-(--radix-…)` e `ease-out`; o spinner do "Tentar de novo" cai para 3 s e o "Voltar ao topo" salta sem rolagem com movimento reduzido |
| `anti-ui-slop` (playbook `operate`) | Carregada na segunda rodada. Estados de erro com recuperação em todas as telas do lote 10, overlays em portal (sem corte por `overflow`). Achado registrado e não corrigido: o `error.tsx` mostra o erro sem `Header`, então a tela perde o breadcrumb ("onde estou"); ver desvio 6 |
| `emil-design-eng` | Carregada na segunda rodada. Avatar, gatilho compacto do navbar, `PreferenceControls`, "Tentar de novo" e o item "Conta" da sidebar recolhida usam `Button` ou `SidebarMenuButton`, que já trazem `pressable` e o anel; nada a mudar |
| `break-ui` | Carregada na segunda rodada, por leitura de código (sem a alternância de dados de pior caso, que pede o app de pé). Mudou: o nome ao lado do avatar no `ProfileDropdown` era `inline` com `truncate`, o que não corta; virou `block` com `min-w-0`. Resistem: nome sem espaço no gatilho do navbar (`min-w-0` + `truncate` dentro de `max-w-[55vw]`), título do convite (`break-words` do `AuthCard`), mensagem do `LoadErrorState` (`max-w-sm text-pretty`). As iniciais por `slice(0, 2)` do `ProfileDropdown` seguem no backlog (C72) |
| `mobile-native` | Carregada na segunda rodada. Navbar a 390 px: `Popover` a `min(92vw, 24rem)`, gatilho de 36 px, busca do `Select` a 16 px no celular (lote 5), foco do onboarding sem abrir teclado. Fora do escopo e registrado: `-webkit-tap-highlight-color` e `touch-action: manipulation` globais não existem no `globals.css` |
| `animation-performance` | Carregada na segunda rodada. Tudo que anima no bloco é `transform` e `opacity` em CSS (`tw-animate-css` no `Popover` e no `DropdownMenu`, `rotate` no spinner) ou rolagem nativa; nenhum achado. As transições de largura da sidebar continuam dispensadas pela decisão 2 |
| `i18n-sync` | Carregada na segunda rodada para a chave `missingName` e para conferir as chaves do bloco; paridade passou |
| `find-animation-opportunities` | Não carregada: o bloco não pede movimento novo, só estado e navegação |
| `ask-sonner` | Pulada: nenhum toast novo. O convite e as tabelas mostram a falha na tela, não em toast |
| `pick-ui-library` | Pulada: nenhuma dependência nova (`Popover` e `DropdownMenu` já estão no design system) |
| `frontend-design`, `ui-ux-pro-max`, `design-taste-frontend-v1`, `thinkui`, `animate`, `choreograph`, `animation-vocabulary`, `remove-animations` | Puladas: o `error.tsx` reaproveita o `LoadErrorState`, sem direção visual nova, e não há animação nova |

Bloco de escolhas (`hallmark`, escopo de app): forma, o `Container` do painel com o `LoadErrorState` como único
conteúdo; tema, nenhum (contrato travado); assinatura, nenhuma, porque é estado de erro; material, só a mensagem do
dicionário e a ação "Tentar de novo".

Gate de 6 perguntas: (1) específico, sim, cada tela de erro diz o que falhou na própria tela; (2) evidência, pulada,
sem chave do ThinkUI; (3) estados, erro com "Tentar de novo" em todas as telas do lote 10, vazio e carregando já
existiam, pior caso do nome no navbar tratado com `truncate`, nada disso renderizado; (4) conteúdo, sem placeholder
novo, os exemplos do playground saem do dicionário e do `Intl`; (5) hierarquia, no erro o botão "Tentar de novo" é o
único controle; (6) limites, nada foi renderizado neste bloco, ver "A verificar no `/test`".

### Saída do `sloplint`

`node .claude/skills/hallmark/scripts/sloplint.mjs <27 arquivos .tsx do bloco na apps/app> --scope app`: 8 FAIL,
14 REFLEX, 1 WARN.

- FAIL 26a e REFLEX 26b em `CommonHomeClient`, `AccountTabs`, `ConfirmEmailClient`, `InvitationAcceptance`,
  `global-error`, `LanguageSwitcher` e `playground/page.tsx`: falso positivo da seção 3.3 do plano, os controles vêm de
  primitivos com anel e estados.
- FAIL 34 em `global-error.tsx` (`overflow-x: clip`): dispensado pelo C65, que só entra se o `/test` medir estouro.
- FAIL 19 em `UsersListClient.tsx:108` (travessão como célula vazia): corrigido na segunda rodada. O `sloplint` nos
  dois arquivos tocados nela (`UsersListClient.tsx`, `ProfileDropdown.tsx`) dá 1 FAIL 26a e 2 REFLEX 26b, todos no
  `ProfileDropdown`, falso positivo da seção 3.3.
- WARN 29 em `Container.tsx:105` (vidro): dispensado, seção 3.3.

### Gates

| Comando | Resultado |
|---|---|
| `pnpm --filter app typecheck` | passou |
| `pnpm --filter @repo/design-system typecheck` | passou |
| `pnpm --filter app test` (via `npx vitest run` na `apps/app`) | 200 arquivos, 1786 testes passaram (segunda rodada) |
| `npx vitest run` na `apps/web` e `pnpm --filter web typecheck` | 44 arquivos, 409 testes passaram; typecheck passou (imports do `hookform`) |
| `pnpm --filter @repo/design-system test` | 21 arquivos, 296 testes passaram |
| `pnpm --filter @repo/internationalization test` | 8 arquivos, 74 testes passaram (paridade dos 3 idiomas) |
| `pnpm check` | 1375 arquivos, sem erro (segunda rodada) |
| `pnpm --filter app build` | saída 0 nas duas rodadas, nenhuma rota mudou de tipo (todas as do painel continuam `ƒ`) |
| Regra do Biome contra os barrels | arquivos de sonda em `apps/app/shared/` importando `Select` de `components/ui` e `HookFormInput` de `components/form/hookform` reprovaram no `biome lint` com `noRestrictedImports`; sondas apagadas |
| Mutação do lote 9 | sem o curto-circuito em `isImpersonating()`, 3 testes de `panelSnapshot.test.ts` falham; com ele, passam |
| Mutação do lote 11 (foco) | sem o `focus()` do título, o teste do onboarding falha; com ele, passa |

Uma rodada anterior da suíte da `apps/app` estourou o tempo em `entityBirthdateField.test.tsx` (37 s, carga da
máquina); o arquivo passou sozinho e na rodada final.

Nenhum processo ficou de pé: `lsof -ti tcp:3000 tcp:3002` vazio no fim. Não houve smoke com browser.

### A verificar no `/test`

- Seletor de idioma do painel e da autenticação sem bandeira, com o nome lido no idioma certo (`lang`), nos três
  idiomas e nos dois temas.
- Navbar do admin a 390 px: recarregar `/{locale}/admin` não mostra os `Select` de desktop antes do compacto; o
  `Select` dentro do `Popover` abre e escolhe sem fechar o `Popover` antes da hora (camadas do Radix aninhadas, não
  medido); impersonando, o gatilho mostra o nome truncado.
- Leitor de tela anuncia "Atuando como" nos dois `Select` de usuário.
- Sidebar recolhida a 1440 px: "Conta" abre o menu ao lado e o tooltip continua aparecendo no ícone.
- Trocar de seção da conta com o nome editado abre o diálogo; "Cancelar" mantém a edição; "Sair" leva à seção nova
  (e deixa uma entrada no histórico, ver atalhos).
- Troca de rota em `/entities` começa no topo sem rolagem animada (`data-scroll-behavior`).
- Com a API bloqueada: lista e edição de entidades, organização (membros e convites), conta (sessões e compras),
  usuários e edição de usuário do admin, onboarding e conta do admin mostram o erro com "Tentar de novo", e o botão
  recarrega sem recarregar a página.
- Convite com a API fora: título "Não foi possível carregar o convite" e "Tentar de novo"; token inválido continua na
  tela de convite inválido.
- Exceção de render numa tela do painel comum e numa do admin: sidebar e navbar ficam, o erro aparece no conteúdo e
  "Tentar de novo" refaz a página. Não há gatilho de dev para isso: produzir editando código ou registrar como não
  produzido.
- 404 com `h1`; erro global com descrição e "Ir para o início", nos três idiomas e em `min-h-dvh`.
- Foco no título da etapa do onboarding ao avançar, anunciado pelo leitor de tela; o anel aparece no título só com
  navegação por teclado.
- Avatar do navbar: anel de 3 px por Tab e press; o nome ao lado no desktop agora em `font-medium` (estilo do `Button`).
- Aviso de somente leitura no início do painel sob impersonação.
- Playground em `/en/playground` e `/es/playground` sem português, com preço, data e números no formato do locale.
- Edição de usuário do admin: nenhuma requisição de `findById` no navegador ao carregar sem impersonação.
- Usuário sem nome na lista do admin: a célula fica visualmente vazia e o leitor de tela lê "Não informado", "Not
  provided" ou "No informado".
- Formulários de entrada, cadastro e contato da landing continuam funcionando com os imports por arquivo (só o
  import mudou).
- Avatar da lista de usuários pede ao otimizador a largura de 36 px (`sizes="36px"`, `w=` pequeno no `srcset`).
- Log da API com `requestId` em `/{locale}/entities` sem impersonação: a lista começa antes do `/auth/me` terminar.
- AVIF: um avatar otimizado da lista de usuários chega com `content-type: image/avif` num navegador que aceita.

### Lacunas de teste conhecidas

- O `Popover` e o `Select` do navbar mobile são mockados como `div` no teste; a interação real das camadas do Radix só
  no navegador.
- `PreferenceControls` não tem teste próprio; o `authLayoutBrand.test.tsx` só confere que os dois botões existem.
- A regra do Biome contra o barrel não tem teste versionado; foi conferida uma vez com o arquivo de sonda.
- O curto-circuito do lote 9 está coberto em unidade; a sobreposição real com o `/auth/me` só aparece no log.

### Decisões do usuário (bloco 2)

As duas decisões em aberto da primeira versão desta seção foram respondidas em 2026-12-03 e aplicadas ainda no bloco 2.

**1. Barrel do `hookform`, corrigido dentro do lote 8.** A cadeia está em "Primeira carga de JavaScript". Os 25
imports do barrel em `apps/` passaram a apontar para o arquivo do campo, e o `noRestrictedImports` do `biome.jsonc`
ganhou `@repo/design-system/components/form/hookform`. O barrel continua existindo para os testes do design system,
que o importam. Resultado: 8 das 13 telas do painel abaixo de 450 KB (eram 5), e todas as de autenticação entre 399 e
414 KB.

**2. Travessão em `UsersListClient.tsx:108`, corrigido.** Nome ausente vira célula sem texto visível, com
`<span className="sr-only">` lendo a chave nova `apps.app.pages.admin.users.list.missingName`. O teste cobre os três
idiomas e confere que o "—" saiu.

Na mesma rodada, as skills que no primeiro handoff tinham sido aplicadas só por leitura foram carregadas pela Skill
tool e passadas sobre os arquivos do bloco: `anti-ui-slop`, `emil-design-eng`, `break-ui`, `mobile-native`,
`animation-performance` e `i18n-sync`. O que cada uma mudou está na tabela de skills. A lacuna de processo fechou,
exceto `find-animation-opportunities`, que não se aplica a um bloco sem movimento novo.

### Decisões em aberto

Nenhuma.

## Bloco 3 (lotes 14–17)

Tudo na `apps/web`, mais `packages/analytics`, a divisão do provedor em `packages/design-system`, quatro chaves de
i18n, um parágrafo no `docs/SETUP.md` e um teste novo na `apps/app` (é lá que o `AnalyticsProvider` é testado com
jsdom). Nenhum DTO, action do SDK, rota da API ou `error.code` mudou.

### Arquivos por lote

Caminhos curtos: `[locale]/` é `apps/web/app/[locale]/`, `web/__tests__/` é `apps/web/__tests__/`.

| Lote | Itens | Arquivos |
|---|---|---|
| 14 | C13, C14, C20, C101 | `[locale]/sign-in/components/sign-in-form-client.tsx` (`autoComplete="email"` com `spellCheck={false}`, `current-password`, divisor com o markup do `AuthDivider`); `[locale]/sign-up/components/sign-up-form-client.tsx` (`email`, `new-password` nos dois campos de senha, divisor, aviso de termos acima do botão com os títulos das páginas legais como texto dos links) |
| 15 | C18 (parte barata), C117 | `[locale]/components/header/index.tsx` (links de visitante no HTML do servidor, sem depender de `loading`); `[locale]/components/header/language-switcher.tsx` (prop `label="xl"`: código abaixo de 1280 px e nome a partir dali, por classe, no lugar do `useIsLargeDesktop()`); `web/__tests__/headerInteractiveNesting.test.tsx` |
| 16 | C21, C34, C35, C36, C39, C40, C41, C42, C43, C45, C46, C47, C48 | `apps/web/shared/lib/pricingCta.ts` (`resolveSignUpHref`, `resolvePanelHomeHref`); `hero.tsx`, `cta.tsx` e o cabeçalho usam o helper; `language-switcher.tsx` (itens viram `Link` com `role="menuitemradio"`, `aria-checked` e `hrefLang`, a query é lida no clique, o texto visível entra no nome acessível); `header/index.tsx` (`active` do `NavigationMenuLink` publica `aria-current="page"`, menu mobile com `aria-current` e fechando no `focusin` fora dele e fora dos portais do Radix); `sign-in-form-client.tsx`, `sign-up-form-client.tsx` e `contact-form-client.tsx` (erro de envio em `form.setError("root")` com `role="alert"` acima do botão, o toast continua); cadastro com `loading={isSubmitting}`; contato foca o título do sucesso; `apps/web/app/global-error.tsx` (descrição, link para o início, `min-h-dvh`, `Card` sem sobrescrever borda e sombra); `apps/web/shared/lib/seo.ts` (`metadataBase: new URL(getWebBaseUrl())`); `(home)/page.tsx` (logo do JSON-LD em `/-/icon.png`); `apps/web/proxy.ts` (`"CATEGORY:AI"`); `pricing/components/plan-card.tsx` (CTA primário com o nome do plano em `sr-only`); `layout.tsx` (`data-scroll-behavior="smooth"`); `docs/SETUP.md` (seção Arcjet). Testes: `pricingCta`, `seo`, `proxyBotProtection`, `pricingPage`, `globalErrorLocale`, `headerMobileMenu`, `signInFormRedirect` |
| 17, DS | C18 (estrutural) | `packages/design-system/providers/base.tsx` (novo: `DesignSystemBaseProvider` com tema, tooltip e `Toaster`); `packages/design-system/providers/auth.tsx` (novo: `AuthProviderWithAlerts` exportado); `packages/design-system/index.tsx` (o `DesignSystemProvider` compõe os dois, mesma API para a `apps/app`) |
| 17, analytics | C19 (consentimento) | `packages/analytics/consent.ts` (`ConsentConfig` e `buildConsentModeBootstrapScript()`); `server.ts` (`resolveConsentConfig()`, que o `resolveConsentBootstrap()` reaproveita); `provider.tsx` (`snapshot` opcional, cookie lido por `useSyncExternalStore` com `getServerSnapshot` nulo); `packages/analytics/__tests__/consentBootstrapScript.test.ts` (novo); `apps/app/__tests__/analyticsConsentStaticPage.test.tsx` (novo) |
| 17, web | C18, C19 | `[locale]/layout.tsx` (`generateStaticParams`, `lang` dos `params`, `DesignSystemBaseProvider`, `resolveConsentConfig()`, sem `ClientLayout`); `[locale]/clientLayout.tsx` (monta `AuthProviderWithAlerts`, mantém o token no `apiClient` e manda quem entra para o painel quando há `NEXT_PUBLIC_APP_URL`); `[locale]/sign-in/layout.tsx` e `[locale]/sign-up/layout.tsx` (novos); `header/index.tsx` (sem `useAuth`, sem "Painel" e "Sair"); `contact-form-client.tsx` (sem preencher o e-mail da conta); `sign-in-form-client.tsx` (quem já tem sessão vai para o painel); `components/footer.tsx`, `(home)/page.tsx` e os sete componentes de `(home)/components/`, `legal/privacy/page.tsx`, `legal/terms/page.tsx`, `contact/page.tsx`, `sign-up/page.tsx` (todos com `getTranslations(locale)`); `[locale]/not-found.tsx` (componente cliente). Testes: `rootLayoutAuthProvider`, `clientLayoutAuthHeader`, `contactFormSubmission.test.tsx` (novo, substitui `contactFormPrefill.test.tsx`, apagado), `notFoundPage`, `localeSegment`, `sitemap`, `brandSurfaces`, `docsUrlEnv` |
| i18n | 14, 16 | `translations/apps/web/pages/signUp/index.ts` (`termsNotice.before`, `between`, `after`) e `translations/apps/web/pages/error/index.ts` (`description`), nos três idiomas com os textos da tabela do plano |

### Desvios do plano

1. **Provedor dividido em arquivos, não `auth={false}`.** Uma prop não tira o Firebase do bundle: o `index.tsx` continuaria
   importando `@repo/auth/provider`, e o import fica no grafo do cliente com ou sem render. A landing importa
   `@repo/design-system/providers/base` e os segmentos de entrada e cadastro importam `providers/auth`. A `apps/app`
   continua com `DesignSystemProvider` e a mesma assinatura. A ordem dos provedores mudou: o `AuthProvider` ficou dentro
   do `TooltipProvider`, e o `Toaster` ficou fora do `AuthProvider` (o `toast()` do Sonner não depende de contexto).
2. **`not-found.tsx` virou componente cliente.** Com o layout estático, o build continuava marcando todas as rotas
   como `ƒ`. Com `export const dynamic = "error"` provisório em `legal/terms/page.tsx`, o build acusou `headers()`: o
   Next renderiza o `not-found.tsx` do segmento junto de cada página, e ele chamava o `getDictionary()` do servidor.
   Agora lê o idioma pelo `getDictionary()` do cliente, dentro do `LocaleProvider` do layout. O plano previa o
   not-found dinâmico; ele não tem rota própria para ser dinâmica.
3. **Contato e cadastro também saíram estáticos.** As duas páginas passaram a ler o `locale` dos `params` no
   `generateMetadata`, como as legais. O `available` delas é calculado no build a partir das variáveis
   `NEXT_PUBLIC_*`, que já são fixadas no build.
4. **Sem `document.documentElement.dataset.cookieConsent`.** O script inline só empilha o `consent default`. Nada lia o
   atributo: o banner decide pelo `useSyncExternalStore`, que já não renderiza nada antes de ler o cookie.
5. **Pós-login no painel.** O plano citava só o redirecionamento de quem chega logado. Sem o `AuthProvider` fora dos
   dois segmentos, quem entra pela landing cairia na home da landing com "Entrar" no cabeçalho. O `ClientLayout` passa
   `resolveDefaultPostLoginPath` com o início do painel e `postLoginNavigation="full-page"` quando existe
   `NEXT_PUBLIC_APP_URL`. Com `?redirect=` na URL, vale o `redirect`, como antes.
6. **Menu mobile fecha pelo `focusin` do documento.** A primeira versão usava `onBlur` no wrapper e reprovou em
   `noStaticElementInteractions` e `noNoninteractiveElementInteractions` do Biome. O listener entrou no mesmo
   `useEffect` que já trata Esc e toque fora.
7. **Itens do seletor de idioma com `DropdownMenuItem` e `role="menuitemradio"`.** O `DropdownMenuRadioItem` do design
   system envolve os filhos com o indicador e não aceita `asChild` com um `Link` só. A query é lida em
   `window.location.search` no clique: ler com `useSearchParams()` no render tiraria as páginas estáticas do
   prerender. Ctrl/⌘+clique abre a aba nova sem a query.
8. **Links do aviso de termos sublinhados.** O plano mandava seguir a classe dos outros links do formulário
   (`text-primary hover:underline`). No meio de uma frase, link só por cor depende do contraste entre o primário e o
   cinza do texto; ficou `text-primary underline underline-offset-4 hover:decoration-2`.
9. **Duas chaves de i18n a menos que a lista prevista para a web.** O link do erro global reaproveita
   `notFound.goHome`, como o plano dizia. O título dos planos de preço não ganhou chave: o nome do plano vem do
   catálogo.
10. **Teste do `AnalyticsProvider` sem `snapshot` na `apps/app`.** O `packages/analytics` roda em `node`, sem jsdom nem
    `@testing-library/react`, e os outros testes do provedor já moram em `apps/app/__tests__/`.

### Atalhos deliberados

- O script de consentimento reimplementa à mão as regras do `parseConsent`. Limite: mudar o formato do cookie (subir
  a versão `v1`, nova categoria) exige mexer nas duas funções. O `consentBootstrapScript.test.ts` roda o script com os
  mesmos onze valores contra o `parseConsent` e falha se divergirem. Atualizar junto de qualquer mudança no
  `CONSENT_COOKIE_VERSION`.
- O cookie de consentimento é lido uma vez por montagem (`subscribe` sem ouvinte). Limite: uma decisão tomada em outra
  aba só aparece nesta depois de recarregar. Atualizar se o `/test` achar o banner reaparecendo entre abas.
- Ctrl/⌘+clique num idioma abre a aba nova sem `?redirect=` (desvio 7). Atualizar se o `redirect` precisar sobreviver
  também nesse caso.

### Primeira carga de JavaScript e rotas estáticas

Instrumento: `node docs/features/ui-ux-design-review/analyze/firstload.mjs apps/web/.next`, KB gzip com os
`rootMainFiles` (129 KB). "Antes" é o build de 2026-12-02 21:01 que ainda estava em `apps/web/.next` (o da análise);
bate com a tabela do `sweep-perf.md`. "Depois" é o `pnpm --filter web build` de 2026-12-03 com os três blocos.

| Rota | Tipo antes | Tipo depois | Antes | Depois |
|---|---|---|---|---|
| `/[locale]` (home) | ƒ | ● (3 idiomas) | 387 | 336 |
| `/[locale]/legal/privacy` | ƒ | ● | 384 | 333 |
| `/[locale]/legal/terms` | ƒ | ● | 384 | 333 |
| `/[locale]/contact` | ƒ | ● | 443 | 372 |
| `/[locale]/sign-up` | ƒ | ● | 445 | 413 |
| `/[locale]/sign-in` | ƒ | ƒ | 445 | 413 |
| `/[locale]/pricing` | ƒ | ƒ | 384 | 333 |

`pricing` e `sign-in` continuam `ƒ` de propósito (país por IP e cookie do último método). Firebase: nos chunks da
home, `grep identitytoolkit` não acha nada, e a palavra `firebase` só aparece no chunk do dicionário (texto da política
de cookies e dos `apiErrors`). O chunk com o `firebase/auth` (36 KB gzip) só está na lista de `sign-in`. A home caiu
51 KB gzip, mais que esse chunk; o resto da diferença é a parte do `AuthProvider` e do axios que saiu do layout. O
`QueryClient` (33 KB) continua na home porque o `QueryProvider` fica no layout raiz para o contato.

O `metadataBase` do Next parou de avisar no build: o aviso `metadataBase property in metadata export is not set`
aparecia duas vezes no primeiro build deste bloco e não aparece no último.

`pnpm --filter app build`: saída 0; as 29 rotas `ƒ` do painel continuam `ƒ`, e só os dois ícones saem `○`, como
antes. A home do painel e as do admin ficaram com os números da rodada 2 do bloco 2 (por exemplo `/admin` em 426 KB).

Pendência do bloco 1: `grep -rl "internationalization/server" apps/{web,app}/.next/server --include=server-reference-manifest.json`
não devolve nenhum arquivo nos dois builds.

### Skills

| Skill | O que fez neste bloco |
|---|---|
| `ponytail` (full) | Provedor dividido em dois arquivos em vez de prop nova; `ClientLayout` reaproveitado como segmento de auth; helpers de URL ao lado do `resolvePlanCtaHref`; nenhuma dependência nova |
| `vercel-react-best-practices` | Lote 17: `bundle-conditional` (auth só nos segmentos que usam), `rendering-hydration-no-flicker` (script inline para o consentimento), `bundle-defer-third-party` (nenhuma tag antes da decisão). Lote 15: classes no lugar do `useIsLargeDesktop()`, que pintava o rótulo só depois da hidratação |
| `anti-ui-slop` | Playbook `polish`: estados de erro de envio na própria tela, não só no toast; nada renderizado |
| `emil-design-eng` | Os controles novos são `Link` e `DropdownMenuItem` do design system, com o anel global; sem `pressable` novo porque não há botão novo. Nenhuma animação adicionada |
| `break-ui` | Por leitura de código: aviso de termos em espanhol a 390 px quebra em `text-pretty` dentro do cartão; mensagem de erro longa da API quebra no `<p>`; nome de plano longo fica só no `sr-only`. Nada mudou |
| `web-design-guidelines` | Regras de `references/command.md`: `autocomplete` e `spellCheck` (corrigidos), links com Ctrl/⌘+clique no seletor, link do aviso com estado de hover (`hover:decoration-2`, corrigido) |
| `thinkui-anti-slop` | Gate abaixo; pergunta 2 pulada (sem chave do ThinkUI) |
| `hallmark` | Carregada com escopo de página e `docs/DESIGN.md` travado; sem tema, scaffold, carimbo nem log. Só o `sloplint` estático (abaixo) |
| `copywriting` | Aviso de termos revisado nos três idiomas: voz ativa, sem número nem depoimento. Rótulos de CTA ficaram como estão (C97 e C98 estão no backlog) |
| `seo-audit` | `metadataBase` na mesma origem do sitemap, logo do JSON-LD numa rota que existe (`/-/icon.png` aparece como `●` no build), canonical e hreflang sem mudança, páginas estáticas |
| `ai-seo` | `CATEGORY:AI` confirmado em `node_modules/.pnpm/@arcjet+protocol@1.16.0/.../dist/well-known-bots.d.ts`; a mesma lista tem `CATEGORY:AI_AGENT`, que ficou de fora pela decisão 9 |
| `mobile-native` | Menu mobile fecha ao Tab sair dele; links do aviso de termos são inline no texto (exceção do WCAG 2.5.8); nada a mudar no viewport |
| `ask-sonner` | O `Toaster` continua montado uma vez, no `DesignSystemBaseProvider` da raiz; o `useAlert` dos segmentos de auth chega nele |
| `animation-performance` | `git diff` da web, do analytics e do provedor sem nenhuma linha nova com `animate`, `transition`, `duration` ou `ease` |
| `review-animations` (lida via `Read`) | Nada a revisar: nenhuma animação nova. O painel mobile com `animate-in` já existia e cai no bloco de movimento reduzido do `globals.css` |
| `i18n-sync` | Quatro chaves nos três idiomas; paridade passou |
| `frontend-design`, `ui-ux-pro-max`, `design-taste-frontend-v1`, `thinkui` | Puladas: o aviso de termos e o erro inline são uma frase e um parágrafo nos cartões que já existem, sem direção visual nova |
| `find-animation-opportunities`, `animate`, `choreograph`, `animation-vocabulary`, `remove-animations` | Puladas: o bloco não pede movimento |
| `pick-ui-library` | Pulada: nenhuma dependência nova |

Bloco de escolhas (`hallmark`, escopo de página): forma, o cartão de entrada e cadastro que já existe, com o aviso em
12 px acima do botão e o erro em 14 px vermelho logo acima dele; tema, nenhum (contrato travado); assinatura,
nenhuma; material, o texto do dicionário e os títulos das páginas legais.

Gate de 6 perguntas: (1) específico, não: é o core do boilerplate, cada fork troca o texto; (2) evidência, pulada, sem
chave; (3) estados, erro de envio inline nos três formulários e sucesso focado no contato, medidos em teste (o do
contato confere `role="alert"` e o foco), nada renderizado; (4) conteúdo, sem placeholder novo; (5) hierarquia, o
botão de envio continua o único primário do cartão, e nos preços o CTA do plano vence o "Falar com a equipe"; (6)
limites, nada foi renderizado, ver "A verificar no `/test`".

### Saída do `sloplint`

`node .claude/skills/hallmark/scripts/sloplint.mjs <12 arquivos .tsx da web> --scope page`: 7 FAIL, 10 REFLEX, 1 WARN.

- FAIL 26a e REFLEX 26b nos três formulários e no `global-error.tsx`: falso positivo da seção 3.3 do plano; os
  controles vêm do design system, e os links novos recebem o anel global do lote 2.
- FAIL 34 no `global-error.tsx` e no `not-found.tsx`: dispensado pelo C65.
- FAIL 27 em `header/index.tsx:264` (`animate-in` do painel mobile sem `motion-reduce:`): a linha já existia; o bloco
  de movimento reduzido do `globals.css` zera o deslocamento do `animate-in` (seção 0.1 do plano).
- WARN 29 no cabeçalho (vidro): dispensado, seção 3.3.

### Gates

| Comando | Resultado |
|---|---|
| `pnpm --filter web typecheck` (e `pnpm turbo run typecheck` para app, DS, analytics, i18n) | passou |
| `npx vitest run` na `apps/web` | 44 arquivos, 420 testes passaram |
| `NODE_ENV=test npx vitest run` no `packages/analytics` | 4 arquivos, 55 testes passaram |
| `npx vitest run` na `apps/app` | 201 arquivos, 1790 testes passaram |
| `pnpm check` | 1381 arquivos, sem erro |
| `pnpm turbo run lint typecheck test --continue --concurrency=4` | 30 de 30 tarefas (inclui design system, auth e a paridade do i18n). `test:emulator` não rodou: a máquina tem JDK 17, e a task exige JDK 21 |
| Mutação do script de consentimento | sem a checagem de versão, o caso `v2:analytics=granted` falha; com ela, passa |
| Mutação do banner | com `bannerOpen={!snapshot?.decided}`, o teste de HTML estático falha (o banner sai no servidor); com o código real, passa |
| `pnpm --filter web build` e `pnpm --filter app build` | saída 0 nos dois; tabela acima |

Duas rodadas do turbo em concorrência total falharam por carga, sem teste reprovado: `@repo/email#test` e depois
`app#test`. Os dois passaram sozinhos, e a rodada final com `--concurrency=4` passou inteira.

Nenhum processo ficou de pé: `lsof -ti tcp:3000` e `tcp:3001` vazios no fim. Não houve smoke com browser.

### A verificar no `/test`

- Entrada e cadastro nos três idiomas: atributos `autocomplete` e `spellcheck` no DOM, gerenciador de senhas
  oferecendo a credencial, divisor em caixa de frase entre duas linhas, aviso de termos acima do botão com os dois
  links abrindo as páginas legais, Tab passando pelos links antes do botão.
- Entrar com e-mail e senha e com o Google em `/pt-br/sign-in` com `NEXT_PUBLIC_APP_URL` definido leva ao painel; quem
  já tem sessão e abre `/pt-br/sign-in` vai para o painel; o cadastro cria a conta e, com verificação de e-mail, cai
  na tela de código do painel.
- Senha errada, e-mail já usado e falha no contato: a mensagem fica acima do botão depois que o toast fecha.
- Cabeçalho: "Entrar" e "Criar conta" no HTML do servidor a 390 e 1440 px, CLS 0; rótulo do idioma por extenso acima
  de 1280 px já no HTML.
- Seletor de idioma: nome acessível com o texto visível, idioma atual com `aria-checked="true"`, `?redirect=` mantido
  ao trocar em `/pt-br/sign-in?redirect=…`.
- Menu mobile a 390 px: Tab depois do último item fecha o painel; abrir o seletor de idioma ou de tema dentro dele não
  fecha.
- `aria-current="page"` em Preços no menu desktop e no mobile.
- "Criar conta" do hero, do bloco final e do cabeçalho com e sem `NEXT_PUBLIC_APP_URL`.
- Preços a 1440 px: CTAs de plano primários, "Falar com a equipe" em `outline`, nome acessível com o plano. A junção
  "Escolher plano" + espaço + nome do plano no leitor de tela não foi ouvida.
- Erro global da landing com descrição e "Voltar para o início" nos três idiomas; não há gatilho de dev, produzir
  editando código ou registrar como não produzido.
- `curl -I` em `/-/icon.png` com a landing de pé: deve responder 200 sem passar pelo redirecionamento de idioma (o
  `proxy.ts` deixa `/-/icon…` passar; não medido com servidor).
- Consentimento com `NEXT_PUBLIC_GA_MEASUREMENT_ID` de teste: nenhuma requisição ao Google nem ao Vercel Analytics
  antes de aceitar; depois de recusar, nenhuma; recarregar depois de aceitar já sai com `analytics_storage: granted`
  no `consent default`; banner sem piscar para quem já decidiu, nos três idiomas; botão do rodapé abre as
  preferências.
- Rede como visitante em `/pt-br`: sem `POST /api/auth/custom-token` e sem chunk do `firebase/auth`.
- Contato em `/pt-br/contact` com sessão aberta no painel: e-mail vazio, envio funcionando.
- Troca de rota da landing começando no topo sem rolagem animada (`data-scroll-behavior`).
- Página 404 da landing (`/pt-br/qualquer-coisa`) com título e texto no idioma certo, agora vindos do cliente.
- Lighthouse mobile antes e depois em `/pt-br`, `/pt-br/pricing` e `/pt-br/sign-in`.

### Lacunas de teste conhecidas

- Nenhum teste confere que o chunk do Firebase saiu da home; a prova é o `grep` nos chunks do build, registrado acima.
- O fechamento do menu pelo `focusin` é testado disparando o evento, não com Tab real.
- O pós-login para o painel (`resolveDefaultPostLoginPath` e `full-page` no `ClientLayout`) não tem teste próprio; o
  `clientLayoutAuthHeader.test.tsx` mocka o provedor.
- `language-switcher.tsx`: nenhum teste do clique preservando a query.

### Decisões em aberto

1. **Ordem dos commits de i18n.** As chaves novas (`termsNotice`, `error.description`) entram no tipo do dicionário.
   Com o i18n depois da web, como manda a ordem do plano e a regra de commits, os commits da web não passam no
   typecheck sozinhos. Recomendo commitar as chaves de i18n deste bloco antes dos commits da web (o bloco 2 tinha a
   mesma situação com as chaves do painel). Fica para o `/review`.
2. **Arquivos tocados por mais de um lote.** `sign-in-form-client.tsx`, `sign-up-form-client.tsx`,
   `contact-form-client.tsx` e `header/index.tsx` têm mudanças dos lotes 14, 15, 16 e 17 misturadas. Separar por lote
   pede `git add -p`, e algumas mudanças dependem uma da outra (o cabeçalho do lote 15 já não lê `useAuth`, e o "Criar
   conta" usa o helper do lote 16). O plano de commits abaixo agrupa por arquivo quando a separação não compila.

## Resumo para o /review

Plano de commits na ordem do plano (seção 8). Antes do primeiro, `git diff --cached --stat` tem de sair vazio. Os
arquivos de `.claude/`, `CLAUDE.md`, `.gitignore`, `docs/AI-WORKFLOW.md`, `docs/TASK-PIPELINE.md` e `specs/` que
aparecem no `git status` não são desta feature.

1. `fix(internationalization): load the server dictionary as server-only`: lote 0: `packages/internationalization/server.ts`, `package.json`, `vitest.config.mts`, `__tests__/serverOnly.test.ts`, `pnpm-lock.yaml`, mais os aliases em `apps/web/vitest.config.mts` e `apps/app/vitest.config.mts`.
2. `fix(design-system): honor reduced motion in spinners, caret and accordion`: lote 1.
3. `fix(design-system): raise the focus ring to 3:1`: lote 2 com `docs/DESIGN.md` §4 (ou `docs(design)` separado).
4. `fix(design-system): name the image error state and stop the theme toggle from scaling from zero`: lote 3.
5. `fix(design-system): guard sidebar and tabs divergences from the shadcn registry`: lote 4 com `packages/CLAUDE.md`.
6. `fix(design-system): fix label, switch, checkbox, sheet, select and table search details`: lote 5, com a variante destrutiva do anel (`button.tsx`, `badge.tsx`) e o `hit-area`.
7. `perf(auth): split the auth context into state and actions`: lote 6, `packages/auth/provider.tsx`.
8. `chore: forbid design-system barrel imports in apps`: `biome.jsonc`.
9. `refactor(app): read only auth actions where no session state is needed`: os oito chamadores e os nove mocks, mais `authProviderStableValue.test.tsx`.
10. `fix(app): language switcher without flags, error state and scroll motion`: lote 7.
11. `perf(app): import design-system components by file`: lote 8 (`next.config.ts` junto).
12. `perf(app): prefetch panel pages without waiting for the session`: lote 9.
13. `fix(app): retry on load errors and segment error pages`: lote 10.
14. `fix(app): navigation, focus and impersonation details in the panel`: lote 11, com o `hit-area` nas tabelas.
15. `fix(app): translate the playground`: lote 12 (o módulo de i18n do playground pode ir no commit de i18n).
16. `perf(app): prefetch the user edit page and size avatars`: lote 13 e a linha do `responsive-image.tsx` (ou essa linha no commit 6).
17. `feat(internationalization): add copy for panel errors, playground and landing forms`: todas as chaves dos blocos 2 e 3. Recomendo antecipar este commit para antes do 10 (decisão em aberto 1).
18. `fix(web): autocomplete, divider and terms notice on sign-in and sign-up`: lote 14 mais as partes do lote 16 e 17 nos mesmos arquivos (`sign-in-form-client.tsx`, `sign-up-form-client.tsx`), com `apps/web/shared/lib/pricingCta.ts` e `pricingCta.test.ts` no mesmo commit, porque a entrada já usa `resolvePanelHomeHref`; o import do `hookform` por arquivo do bloco 2 também vai aqui e no 20.
19. `fix(web): landing header with visitor links, current page and focus-out close`: lotes 15 e 16 no cabeçalho e no seletor de idioma, com `headerMobileMenu`, `headerInteractiveNesting` e `docsUrlEnv`.
20. `fix(web): inline form errors, pricing CTAs, global error, SEO origin and AI crawlers`: resto do lote 16: `contact-form-client.tsx` sem a parte do prefill se separável, `plan-card.tsx`, `global-error.tsx`, `seo.ts`, `(home)/page.tsx` (logo), `proxy.ts`, `hero.tsx`, `cta.tsx` e testes.
21. `docs(setup): explain the AI crawler category allowed by Arcjet`: `docs/SETUP.md`.
22. `refactor(design-system): mount the provider without the auth session`: `providers/base.tsx`, `providers/auth.tsx`, `index.tsx`.
23. `feat(analytics): read the consent cookie in the browser for static pages`: `consent.ts`, `server.ts`, `provider.tsx`, `consentBootstrapScript.test.ts` e `apps/app/__tests__/analyticsConsentStaticPage.test.tsx`.
24. `perf(web): prerender the landing and keep auth in sign-in and sign-up`: layout, `clientLayout.tsx`, os dois `layout.tsx` novos, `footer.tsx`, páginas da home e legais, `contact/page.tsx`, `sign-up/page.tsx`, `not-found.tsx` e os testes da seção 17.
25. `docs(features): ui-ux-design-review`: a pasta `docs/features/ui-ux-design-review/`, por último, depois de varrer por segredo.
