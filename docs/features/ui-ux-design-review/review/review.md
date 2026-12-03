# Revisão: ui-ux-design-review

## Branch

`fix/ui-ux-design-review`, renomeada a partir de `guilhermebittelbrunn/claude-add-hallmark-skills` com
`git branch -m`. A branch antiga não tinha commit próprio (`HEAD` igual a `origin/main`, `179a2347`) nem remoto
(`git ls-remote --heads origin` vazio, sem upstream). O `main` local está atrasado em relação ao `origin/main`;
a comparação foi feita contra `origin/main`.

O diff mexe em `apps/app`, `apps/web` e vários pacotes, então o nome não leva `project`. O tipo é `fix` porque a
maior parte dos lotes corrige defeito de acessibilidade, estado de erro e desempenho. Regex do padrão de
`.claude/rules/git-commits.md`: `branch OK: fix/ui-ux-design-review`.

## Achados

### 🔴 Bloqueante

- `apps/e2e/tests/crossAppSignOut.spec.ts`: os dois testes dependiam da sessão na home da landing. O primeiro clicava
  no "Sair" do header, removido no lote 17; o segundo esperava que a home da landing, depois do logout no painel,
  mostrasse o aviso de sessão encerrada e levasse ao `sign-in`, o que só acontece com o `AuthProvider` no layout
  raiz. O job `e2e` do CI falharia. Corrigido: o primeiro teste saiu (o comportamento foi retirado por decisão do
  usuário) e o segundo passou a usar a página de entrada da landing, o único segmento que ainda carrega a sessão.
  O spec não foi executado aqui; ver o item 1 de "Verificar no `/test`".

### 🟡 Atenção

- `apps/app/CLAUDE.md:55-56`, `AGENTS.md:110`, `.claude/skills/new-crud/SKILL.md:35`: as três instruções mandavam
  importar `HookForm*` e componentes pelo barrel, que o `noRestrictedImports` novo do `biome.jsonc` reprova em
  `apps/**`. Um CRUD gerado pela skill quebraria o `pnpm check`. Corrigido: as três passam a mandar importar pelo
  arquivo do campo ou do componente e dizem por quê.
- `docs/AUTH-SSO.md:116`: citava o link "Ir para o painel" do header da web em `header/index.tsx:38`, que saiu no
  lote 17. Corrigido: o parágrafo descreve o header sem estado de sessão e o redirecionamento ao painel a partir de
  `sign-in`/`sign-up`.
- `apps/web/app/[locale]/clientLayout.tsx:41-43` e `apps/web/app/[locale]/sign-in/components/sign-in-form-client.tsx:76`:
  quem entra pela landing vai ao painel sempre que existe `NEXT_PUBLIC_APP_URL`, em qualquer `NEXT_PUBLIC_PRODUCT_MODE`.
  A regra do checklist (§3) e a tabela de `docs/AUTH-SSO.md` dizem que no modo `simple` o usuário comum opera na web.
  O link antigo do header respeitava isso com `isSubscriptionMode()`. Na prática o modo `simple` hoje só esconde a
  cobrança (nota medida em `AUTH-SSO.md`) e a landing não tem área logada para onde mandar alguém. O usuário decidiu
  manter (ver "Decisões do usuário").

### 🟢 Sugestão / nit

- `packages/internationalization/translations/components/header/index.ts`: `signOut` e `goToPanel` ficaram sem
  consumidor em código de produção depois que o header perdeu o estado de sessão. O único outro uso era o
  `headerCopy.signOut` do E2E acima. Removidas nos três idiomas por decisão do usuário. Os `goToPanel` que restam no
  repositório são de outra folha (`apps.app.pages.emailVerification`) e continuam em uso.
- `apps/web/proxy.ts:1`: o arquivo do proxy começa com `"use server"`. Já existia antes desta feature e não entra no
  diff; vale um item de backlog para conferir se a diretiva tem efeito ali.
- `sloplint` estático (`--scope app` em 63 arquivos, `page` em 25, `component` em 19): 13, 7 e 3 FAIL. Todos batem
  com o que o handoff dispensou: 26a nos arquivos que só usam primitivos do design system, 34 dispensado pelo C65,
  27 no `animate-in` do menu mobile (`header/index.tsx:264`, linha antiga coberta pelo bloco de movimento reduzido do
  `globals.css`) e 10a da sidebar pela decisão 2 do plano. Nenhum FAIL novo.

### ✅ OK

- Script inline de consentimento (`packages/analytics/consent.ts:107`): só interpola as constantes
  `CONSENT_COOKIE_NAME` e `CONSENT_COOKIE_VERSION`. O valor do cookie é lido no navegador e só comparado com
  literais, então não há caminho para injetar texto no script. A CSP da web já aceitava script inline sem nonce
  (`packages/security/middleware.ts:90-99`); nada muda ali.
- `server-only` no dicionário (`packages/internationalization/server.ts:1`): fecha a exposição das funções como
  Server Actions que o `"use server"` criava. Nenhum arquivo `"use client"` importa `@repo/internationalization/server`
  (busca no repo). `getTranslations` passou a validar o locale.
- `?redirect=` no pós-login da landing: continua passando por `postAuthRedirectTarget`
  (`packages/auth/provider.tsx:255`, `packages/auth/redirect.ts:22`), que só aceita caminho relativo com prefixo de
  idioma. O destino do painel vem de variável de ambiente, não da URL. Sem open redirect.
- Seletor de idioma (`language-switcher.tsx:61`): `router.push` com o caminho atual mais `window.location.search`,
  sempre relativo; o `redirect` carregado volta a passar pelo mesmo saneador no login.
- `mayBeImpersonating()` (`apps/app/lib/server/panelSnapshot.ts:49`) repete a condição de `normalizePanelSnapshot`
  (papel `COMMON` e alvo presentes). Cookie forjado só decide se o prefetch roda como impersonado; a API continua
  aplicando os guards. Nenhuma fronteira nova.
- `CATEGORY:AI` (`apps/web/proxy.ts:98`): escolha de política registrada na decisão 9 do plano e no `docs/SETUP.md`,
  não falha de controle.
- Divisão do `AuthContext`: `useAuth()` mantém a assinatura; `useStableMutation` cobre os campos que mudam o resultado
  da mutation. Prefetch da edição de usuário usa `getServerApiClient` e a mesma `queryKey` do hook
  (`queryKeys.users.detail`).
- Comentários novos no código: nenhum cita artefato do fluxo, lote, critério ou ID (busca no diff).
- `docs/features/ui-ux-design-review/`: sem senha, token, chave ou e-mail fora de `example.com`.
- Skills vendorizadas: hallmark 7,0 MB, impeccable 2,3 MB, ponytail 8 KB, security-audit 296 KB, cada uma com
  `LICENSE`. Nenhum binário (todos os arquivos são texto) e nenhum `bin/`; o `.gitignore` já ignora
  `.claude/skills/impeccable/scripts/bin/`.
- Skills de design por bloco: o handoff lista, nos três blocos, as skills usadas e as puladas com motivo.

### Como a revisão foi feita

Leitura do diff e do raio de impacto, checklist nas seções que o diff toca, `security-audit` em modo de orientação
(sem diretório de saída e sem executar código do alvo), `sloplint` estático e as regras de `web-design-guidelines`,
`vercel-react-best-practices` e `review-animations` aplicadas por leitura aos arquivos com mudança de UI. A
`/code-review` e a `/security-review` não rodaram como skill: com 490 caminhos no working tree, quase todos de skills
vendorizadas, a passada de correção e de segurança foi manual sobre os arquivos de produção. Nenhuma animação nova
entrou no diff, então `animation-performance` e `remove-animations` não tiveram o que avaliar.

## Correções aplicadas

- `AGENTS.md:110`: barrel de `components/ui` fica para os testes do pacote; nos apps, import pelo arquivo.
- `apps/app/CLAUDE.md:55-56`: `HookForm*` e `RadioOption` importados pelo arquivo, com o motivo da regra.
- `.claude/skills/new-crud/SKILL.md:35`: o scaffold importa cada campo pelo arquivo.
- `docs/AUTH-SSO.md:116-118`: troca a citação do link removido pelo comportamento atual do header e do pós-login.
- `packages/internationalization/translations/components/header/index.ts`: saem `signOut` e `goToPanel` nos três
  idiomas.
- `apps/e2e/tests/crossAppSignOut.spec.ts`: sai o teste "signing out on the landing ends the session in the app".
  O helper passa a abrir `/{locale}/sign-in` da landing e espera ir para a home (quem tem sessão é mandado adiante;
  no stack do E2E a web roda sem `NEXT_PUBLIC_APP_URL`). Depois do logout no painel, a mesma página mostra o
  formulário de entrada e fica em `sign-in`. A asserção do aviso de sessão encerrada saiu, porque a home da landing
  não monta mais o provedor.

## Raio de impacto

- `@repo/design-system`: `DesignSystemProvider` mantém props e comportamento para a `apps/app`; a ordem interna mudou
  (o `Toaster` saiu de dentro do `AuthProvider`). Exports novos `providers/base` e `providers/auth`, usados só pela
  `apps/web`. `globals.css` muda o anel de foco de todo `:focus-visible` dos dois apps e adiciona `hit-area`.
- `@repo/auth`: `useAuth()` igual; `useAuthActions()` novo, usado por oito componentes da `apps/app`. O `throw`
  antigo saiu, mas nunca disparava.
- `@repo/analytics`: `ConsentBootstrap` virou `ConsentConfig & { snapshot }`; `resolveConsentBootstrap()` continua
  com o mesmo retorno para a `apps/app`; `snapshot` opcional só a web usa.
- `@repo/internationalization`: `server.ts` deixa de poder ser importado de componente cliente (o build falha se
  alguém tentar). Chaves novas são aditivas.
- `biome.jsonc`: qualquer import dos dois barrels em `apps/**` fora de `__tests__` vira erro de lint.
- `apps/web`: landing estática; quem tem sessão deixa de ver "Painel" e "Sair" e o contato deixa de preencher o
  e-mail, como o usuário aceitou na análise.

## Verificar no `/test`

Começar pelas afirmações que sustentam o lote 17:

0. `pnpm e2e`, em especial `crossAppSignOut.spec.ts` reescrito nesta etapa sem execução: depois de entrar no painel,
   `/pt-br/sign-in` da landing redireciona para `/pt-br`; depois de sair no painel, a mesma página mostra o
   formulário. Se a landing mostrar o aviso de sessão encerrada na página de entrada, vale devolver a asserção.
1. Home, legais, contato e cadastro saem como `●` no `pnpm --filter web build` e o chunk do `firebase/auth` só
   aparece em `sign-in`. Repro: build da web, conferir a tabela de rotas e `grep -l identitytoolkit` nos chunks da
   home.
2. Entrar pela landing com `NEXT_PUBLIC_APP_URL` definido leva ao painel já autenticado (depende do cookie de sessão
   compartilhado entre as origens). Repro: `/pt-br/sign-in` com e-mail e senha e com Google; abrir `/pt-br/sign-in`
   já logado.
3. `?redirect=` sobrevive à troca de idioma em `/pt-br/sign-in?redirect=/pt-br/account` e o login cai no destino.
   Ctrl/⌘+clique abre a aba sem a query (limite aceito no handoff).
4. Consentimento numa página estática: nenhuma requisição ao Google antes de aceitar; recarregar depois de aceitar
   já sai com `analytics_storage: granted` no `consent default`; banner sem piscar para quem decidiu. Repro com
   `NEXT_PUBLIC_GA_MEASUREMENT_ID` de teste e o painel de rede.
5. `not-found.tsx` cliente: `/pt-br/qualquer-coisa`, `/en/...`, `/es/...` com título e texto no idioma da URL.
6. Builds dos dois apps sem `internationalization/server` em `server-reference-manifest.json`.
7. Anel de foco a 70 % e vermelho na variante destrutiva, medido na tela nos dois temas; `hit-area` a 390 px sem
   roubar o toque da linha da tabela.
8. Renovação do token não re-renderiza os oito componentes migrados para `useAuthActions()` (React DevTools
   Profiler); entrar, sair, link por e-mail, convite e segundo fator funcionando.
9. Erro de carga com "Tentar de novo" nas telas do lote 10 com a API bloqueada; `error.tsx` do segmento comum e do
   admin mantém sidebar e navbar.
10. Navbar do admin a 390 px com o `Select` dentro do `Popover` (camadas do Radix aninhadas, mockadas no teste).

O resto da lista "A verificar no `/test`" dos três blocos do handoff continua valendo como está.

## Lacunas de teste

- `hit-area` sem teste versionado: continua aberta.
- `pressable` do `button.tsx` sem guarda: continua aberta (registrada na tabela de divergências).
- `Popover`/`Select` do navbar mobile mockados: continua aberta; vai para o item 10 acima.
- `PreferenceControls` sem teste próprio: continua aberta.
- Regra do Biome contra os barrels sem teste: continua aberta. As instruções corrigidas aqui reduzem a chance de
  alguém gerar código que a viole, mas não testam a regra.
- Curto-circuito do lote 9 só em unidade: continua aberta; medição pelo log da API no `/test`.
- Firebase fora da home sem teste: continua aberta; item 1 acima.
- Fechamento do menu por `focusin` sem Tab real: continua aberta.
- Pós-login para o painel sem teste próprio: continua aberta; item 2 acima. Se a decisão em aberto 1 mudar o
  comportamento por modo de produto, o teste deve cobrir os dois modos.
- Seletor de idioma preservando a query sem teste: continua aberta; item 3 acima.

## Decisões do usuário

Respondidas em 2026-12-03:

1. **Pós-login para o painel em qualquer modo de produto.** Fica como está: quem entra pela landing vai ao painel
   sempre que existe `NEXT_PUBLIC_APP_URL`, também no modo `simple`. Alternativa descartada: redirecionar só com
   `isSubscriptionMode()`, o que deixaria quem entra no modo `simple` na home da landing sem sinal de sessão. O
   tratamento por modo fica para a spec que criar a área logada da web; `docs/AUTH-SSO.md` já descreve o
   comportamento atual.
2. **Chaves `components.header.signOut` e `goToPanel`.** Removidas agora nos três idiomas. A busca mostrou que o
   único uso fora do dicionário era o `headerCopy.signOut` do `crossAppSignOut.spec.ts`, reescrito nesta etapa (ver
   🔴). Os três testes da web citados na primeira versão deste relatório não usavam as chaves: o casamento veio de
   outra busca. Eles rodaram mesmo assim e passaram.

   A remoção das chaves foi para um commit próprio (31), depois do E2E, e não para o commit de i18n do começo da fila:
   o header só deixa de ler `signOut` e `goToPanel` no commit 25 e o E2E no 30, então tirar as chaves antes deixaria
   os commits intermediários sem compilar.

As duas decisões do handoff, resolvidas aqui:

- **i18n antes dos apps.** As chaves novas entram no tipo do dicionário, derivado do objeto pt-br. Com o commit de
  i18n depois, os commits da `apps/app` e da `apps/web` não passam no typecheck sozinhos. Como as chaves são só
  aditivas, antecipar o commit não quebra nada. O plano põe o lote 0 e as chaves logo depois do ferramental e da
  spec, antes dos pacotes de UI.
- **Arquivos da landing com vários lotes.** Agrupados por arquivo, cada um no commit da sua mudança principal. Partir
  `sign-in-form-client.tsx` ou `header/index.tsx` com `git add -p` deixaria commits intermediários que não compilam
  (o header do lote 15 já não lê `useAuth`; o "Criar conta" usa o helper do lote 16). O mesmo critério vale para os
  arquivos da `apps/app` tocados por mais de um lote (por exemplo `UsersListClient.tsx` vai no commit de retry, com o
  `hit-area` e a célula sem nome junto).

## Gates estáticos

| Comando | Resultado |
|---|---|
| `pnpm turbo run typecheck --filter=app --filter=web --filter=@repo/design-system --filter=@repo/auth --filter=@repo/analytics --filter=@repo/internationalization` | 6 de 6, do cache do turbo |
| `pnpm check` | 1381 arquivos, sem erro (rodado de novo depois das correções) |
| `pnpm --filter @repo/internationalization test` | 8 arquivos, 74 testes, paridade dos três idiomas |
| `pnpm turbo run typecheck --filter=web --filter=app --filter=e2e --filter=@repo/internationalization` (depois da remoção das chaves) | 4 de 4, sem cache |
| `npx vitest run` em `apps/web` com `docsUrlEnv`, `headerMenuButton` e `brandSurfaces` | 3 arquivos, 24 testes |

A suíte completa, os builds e o `pnpm e2e` não rodaram aqui; o resto dos números está no handoff.

## Plano de commits

Antes do primeiro, `git diff --cached --stat` tem de sair vazio. Ordem pensada para cada commit compilar: ferramental,
spec, i18n, pacotes, `apps/app`, `apps/web`, `apps/e2e`, a remoção das chaves do header, a regra do Biome (só depois que nenhum app importa os barrels), docs e,
por último, a pasta da feature.

`docs/DESIGN.md` tem três hunks. Os dois primeiros (linhas 5 e 16, seção 1 e introdução) vão no commit 2; o
terceiro (linha 128, "Foco visível sempre" da §4) vai no commit 33. Com `git add -p docs/DESIGN.md`: `y`, `y`, `n`
no commit 2 e `y` no 33.

O commit 32 junta `biome.jsonc` (raiz), `AGENTS.md`, `apps/app/CLAUDE.md` e a skill `new-crud`: são a regra e as
três instruções que precisam mudar com ela, e separá-las deixaria o repositório com instrução contrária ao lint.

1. `chore(claude): vendor hallmark, impeccable, ponytail and security-audit skills`
   - `.claude/skills/hallmark/`
   - `.claude/skills/impeccable/`
   - `.claude/skills/ponytail/`
   - `.claude/skills/security-audit/`
   - `.gitignore`
   - `.claude/settings.json`
2. `docs(claude): assign design and security skills to the pipeline agents`
   - `.claude/agents/analista-qa.md`
   - `.claude/agents/code-reviewer.md`
   - `.claude/agents/desenvolvedor.md`
   - `.claude/agents/planejador-tarefa.md`
   - `.claude/agents/revisor-codigo.md`
   - `.claude/commands/cycle.md`
   - `.claude/commands/deliver.md`
   - `.claude/commands/develop.md`
   - `.claude/commands/kickoff.md`
   - `.claude/commands/review.md`
   - `.claude/commands/test.md`
   - `CLAUDE.md`
   - `docs/AI-WORKFLOW.md`
   - `docs/TASK-PIPELINE.md`
   - `docs/DESIGN.md#hunks1-2`
3. `docs(specs): add the ui-ux-design-review spec`
   - `specs/features/ui-ux-design-review.md`
   - `specs/BACKLOG.md`
4. `fix(internationalization): load the server dictionary as server-only`
   - `packages/internationalization/server.ts`
   - `packages/internationalization/package.json`
   - `packages/internationalization/vitest.config.mts`
   - `packages/internationalization/__tests__/serverOnly.test.ts`
   - `pnpm-lock.yaml`
5. `test(app): resolve server-only to its empty entry in Vitest`
   - `apps/app/vitest.config.mts`
6. `test(web): resolve server-only to its empty entry in Vitest`
   - `apps/web/vitest.config.mts`
7. `feat(internationalization): add copy for panel errors, playground and landing forms`
   - `packages/internationalization/translations/apps/app/pages/admin/users.ts`
   - `packages/internationalization/translations/apps/app/pages/common/globalError.ts`
   - `packages/internationalization/translations/apps/app/pages/common/index.ts`
   - `packages/internationalization/translations/apps/app/pages/common/playground.ts`
   - `packages/internationalization/translations/apps/app/pages/invitation/index.ts`
   - `packages/internationalization/translations/apps/web/pages/error/index.ts`
   - `packages/internationalization/translations/apps/web/pages/signUp/index.ts`
8. `fix(design-system): accessible label, switch, checkbox, sheet, select, table search, sidebar and tabs`
   - `packages/design-system/components/ui/label.tsx`
   - `packages/design-system/components/ui/switch.tsx`
   - `packages/design-system/components/ui/checkbox.tsx`
   - `packages/design-system/components/ui/sheet.tsx`
   - `packages/design-system/components/ui/select/index.tsx`
   - `packages/design-system/components/ui/table.tsx`
   - `packages/design-system/components/ui/input.tsx`
   - `packages/design-system/components/ui/sidebar.tsx`
   - `packages/design-system/components/ui/tabs.tsx`
   - `packages/design-system/components/form/hookform/hookformInputPassword.tsx`
   - `packages/design-system/__tests__/label.test.tsx`
   - `packages/design-system/__tests__/shadcnDivergences.test.ts`
   - `packages/CLAUDE.md`
9. `fix(design-system): name the image error state and fix the theme toggle motion and roles`
   - `packages/design-system/components/ui/responsive-image.tsx`
   - `packages/design-system/components/ui/mode-toggle.tsx`
   - `packages/design-system/__tests__/responsiveImage.test.tsx`
   - `packages/design-system/__tests__/modeToggle.test.tsx`
   - `packages/design-system/__tests__/componentCopy.test.tsx`
10. `fix(design-system): honor reduced motion, raise the focus ring to 3:1 and add a touch hit area`
   - `packages/design-system/styles/globals.css`
   - `packages/design-system/components/ui/button.tsx`
   - `packages/design-system/components/ui/badge.tsx`
   - `packages/design-system/__tests__/themeContrast.test.ts`
   - `packages/design-system/__tests__/reducedMotion.test.ts`
11. `refactor(design-system): mount the provider without the auth session`
   - `packages/design-system/providers/base.tsx`
   - `packages/design-system/providers/auth.tsx`
   - `packages/design-system/index.tsx`
12. `perf(auth): split the auth context into state and actions`
   - `packages/auth/provider.tsx`
13. `feat(analytics): read the consent cookie in the browser for static pages`
   - `packages/analytics/consent.ts`
   - `packages/analytics/server.ts`
   - `packages/analytics/provider.tsx`
   - `packages/analytics/__tests__/consentBootstrapScript.test.ts`
14. `perf(app): import design-system components and form fields by file`
   - `apps/app/app/[locale]/(authenticated)/(admin)/admin/(pages)/audit/(components)/AuditFilters.tsx`
   - `apps/app/app/[locale]/(authenticated)/(admin)/admin/(pages)/audit/(pages)/(home)/AuditListClient.tsx`
   - `apps/app/app/[locale]/(authenticated)/(admin)/admin/(pages)/users/(components)/UserFormFields.tsx`
   - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountActivityPanel.tsx`
   - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountEmailChangeDialog.tsx`
   - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountPreferencesForm.tsx`
   - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountPrivacyPanel.tsx`
   - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountProfileForm.tsx`
   - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountSecondFactorCodeDialog.tsx`
   - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountSecondFactorSetupDialog.tsx`
   - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/entities/(components)/EntityFormFields.tsx`
   - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/organization/(components)/InviteMemberForm.tsx`
   - `apps/app/app/[locale]/(authenticated)/onboarding/(components)/OnboardingPreferencesStep.tsx`
   - `apps/app/app/[locale]/(authenticated)/onboarding/(components)/OnboardingProfileStep.tsx`
   - `apps/app/app/[locale]/(unauthenticated)/forgot-password/components/ForgotPasswordForm.tsx`
   - `apps/app/app/[locale]/(unauthenticated)/reset-password/components/ResetPasswordForm.tsx`
   - `apps/app/app/[locale]/(unauthenticated)/sign-in/components/SignInForm.tsx`
   - `apps/app/app/[locale]/(unauthenticated)/sign-in/email-link/components/EmailLinkRequestForm.tsx`
   - `apps/app/app/[locale]/(unauthenticated)/sign-in/second-factor/components/SecondFactorChallenge.tsx`
   - `apps/app/app/[locale]/(unauthenticated)/sign-up/components/SignUpFormClient.tsx`
   - `apps/app/next.config.ts`
   - `apps/app/__tests__/auditListFiltersSurvive.test.tsx`
   - `apps/app/__tests__/organizationTeamPage.test.tsx`
   - `apps/app/__tests__/organizationTransferKeyboard.test.tsx`
15. `refactor(app): read only auth actions where no session state is needed`
   - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountPasswordSetForm.tsx`
   - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountRecentSignInNotice.tsx`
   - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountSecurityForm.tsx`
   - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountSignInMethodsPanel.tsx`
   - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/useAccountDataRights.tsx`
   - `apps/app/app/[locale]/(unauthenticated)/sign-in/email-link/components/EmailLinkCompletion.tsx`
   - `apps/app/__tests__/accountSecondFactorPanel.test.tsx`
   - `apps/app/__tests__/accountSecurityForm.test.tsx`
   - `apps/app/__tests__/accountSecurityFormRequests.test.tsx`
   - `apps/app/__tests__/accountSignInMethodsPanel.test.tsx`
   - `apps/app/__tests__/accountSignInMethodsSessionsNotRevoked.test.tsx`
   - `apps/app/__tests__/emailLinkCompletion.test.tsx`
   - `apps/app/__tests__/useAccountDataRights.test.tsx`
   - `apps/app/__tests__/authProviderStableValue.test.tsx`
16. `perf(app): prefetch panel pages without waiting for the session`
   - `apps/app/lib/server/panelSnapshot.ts`
   - `apps/app/__tests__/panelSnapshot.test.ts`
17. `fix(app): retry on load errors and catch render errors per panel segment`
   - `apps/app/shared/components/ui/Container.tsx`
   - `apps/app/shared/components/ui/LoadErrorState.tsx`
   - `apps/app/shared/components/ui/PageRenderError.tsx`
   - `apps/app/shared/components/ui/NotFoundPage.tsx`
   - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/error.tsx`
   - `apps/app/app/[locale]/(authenticated)/(admin)/admin/(pages)/error.tsx`
   - `apps/app/app/global-error.tsx`
   - `apps/app/__tests__/containerRetry.test.tsx`
   - `apps/app/__tests__/loadErrorState.test.tsx`
   - `apps/app/__tests__/globalErrorLocale.test.tsx`
   - `apps/app/__tests__/notFoundPageHomeLink.test.tsx`
18. `fix(app): offer retry on panel screens, tables and the invitation`
   - `apps/app/shared/hooks/useMyAccount.ts`
   - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/organization/(hooks)/useOrganization.tsx`
   - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/entities/(hooks)/useFindEntityById.tsx`
   - `apps/app/app/[locale]/(authenticated)/(admin)/admin/(pages)/users/(hooks)/useFindUserById.tsx`
   - `apps/app/app/[locale]/(unauthenticated)/invite/hooks/useInvitation.ts`
   - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/entities/(pages)/(home)/EntitiesListClient.tsx`
   - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/entities/(pages)/edit/[id]/EditEntityClient.tsx`
   - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/organization/OrganizationClient.tsx`
   - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(pages)/(home)/AccountClient.tsx`
   - `apps/app/app/[locale]/(authenticated)/(admin)/admin/(pages)/account/(pages)/(home)/AdminAccountClient.tsx`
   - `apps/app/app/[locale]/(authenticated)/(admin)/admin/(pages)/users/(pages)/(home)/UsersListClient.tsx`
   - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountPurchasesSection.tsx`
   - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountSessionsPanel.tsx`
   - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/organization/(components)/OrganizationInvitationsTable.tsx`
   - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/organization/(components)/OrganizationMembersTable.tsx`
   - `apps/app/app/[locale]/(unauthenticated)/invite/components/InvitationAcceptance.tsx`
   - `apps/app/__tests__/invitationAcceptance.test.tsx`
   - `apps/app/__tests__/entitiesListReadOnly.test.tsx`
   - `apps/app/__tests__/usersListArchiveLabels.test.tsx`
   - `apps/app/__tests__/usersListLastAccess.test.tsx`
   - `apps/app/__tests__/usersListSessionsNotRevoked.test.tsx`
19. `fix(app): language switcher without flags and panel navigation chrome`
   - `apps/app/shared/components/ui/LanguageSwitcher.tsx`
   - `apps/app/shared/components/ui/ScrollToTopButton.tsx`
   - `apps/app/shared/components/ui/PanelNavbarControls.tsx`
   - `apps/app/shared/components/ui/ProfileDropdown.tsx`
   - `apps/app/shared/components/ui/Sidebar.tsx`
   - `apps/app/app/layout.tsx`
   - `apps/app/__tests__/sharedComponentCopy.test.tsx`
   - `apps/app/__tests__/scrollToTopButton.test.tsx`
   - `apps/app/__tests__/panelNavbarControls.test.tsx`
   - `apps/app/__tests__/sidebarCollapsedBranch.test.tsx`
20. `fix(app): preference controls, onboarding focus and account section guard`
   - `apps/app/shared/components/ui/PreferenceControls.tsx`
   - `apps/app/app/[locale]/(unauthenticated)/layout.tsx`
   - `apps/app/app/[locale]/(authenticated)/onboarding/(components)/OnboardingClient.tsx`
   - `apps/app/app/[locale]/(authenticated)/confirm-email/(components)/ConfirmEmailClient.tsx`
   - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountTabs.tsx`
   - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/(components)/CommonHomeClient.tsx`
   - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountRecoveryCodes.tsx`
   - `apps/app/__tests__/authLayoutBrand.test.tsx`
   - `apps/app/__tests__/accountTabs.test.tsx`
   - `apps/app/__tests__/onboardingClient.test.tsx`
   - `apps/app/__tests__/confirmEmailClient.test.tsx`
21. `fix(app): translate the playground`
   - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/playground/page.tsx`
   - `apps/app/__tests__/playgroundCopy.test.ts`
22. `perf(app): prefetch the user edit page on the server`
   - `apps/app/app/[locale]/(authenticated)/(admin)/admin/(pages)/users/(pages)/edit/[id]/page.tsx`
   - `apps/app/app/[locale]/(authenticated)/(admin)/admin/(pages)/users/(pages)/edit/[id]/EditUserClient.tsx`
   - `apps/app/__tests__/editUserPageOwnAccount.test.tsx`
23. `test(app): cover the analytics provider on a static page`
   - `apps/app/__tests__/analyticsConsentStaticPage.test.tsx`
24. `fix(web): autocomplete, divider, terms notice and inline errors on sign-in and sign-up`
   - `apps/web/app/[locale]/sign-in/components/sign-in-form-client.tsx`
   - `apps/web/app/[locale]/sign-up/components/sign-up-form-client.tsx`
   - `apps/web/shared/lib/pricingCta.ts`
   - `apps/web/__tests__/pricingCta.test.ts`
   - `apps/web/__tests__/signInFormRedirect.test.tsx`
25. `fix(web): landing header with visitor links, current page and focus-out close`
   - `apps/web/app/[locale]/components/header/index.tsx`
   - `apps/web/app/[locale]/components/header/language-switcher.tsx`
   - `apps/web/__tests__/headerMobileMenu.test.tsx`
   - `apps/web/__tests__/headerInteractiveNesting.test.tsx`
   - `apps/web/__tests__/docsUrlEnv.test.tsx`
26. `fix(web): inline error and focused success on the contact form`
   - `apps/web/app/[locale]/contact/components/contact-form-client.tsx`
   - `apps/web/__tests__/contactFormSubmission.test.tsx`
   - `apps/web/__tests__/contactFormPrefill.test.tsx`
27. `fix(web): primary pricing CTAs and a global error with a way home`
   - `apps/web/app/[locale]/pricing/components/plan-card.tsx`
   - `apps/web/app/global-error.tsx`
   - `apps/web/__tests__/pricingPage.test.tsx`
   - `apps/web/__tests__/globalErrorLocale.test.tsx`
28. `fix(web): set metadataBase and let AI crawlers through Arcjet`
   - `apps/web/shared/lib/seo.ts`
   - `apps/web/proxy.ts`
   - `apps/web/__tests__/seo.test.ts`
   - `apps/web/__tests__/proxyBotProtection.test.ts`
29. `perf(web): prerender the landing and keep auth in sign-in and sign-up`
   - `apps/web/app/[locale]/layout.tsx`
   - `apps/web/app/[locale]/clientLayout.tsx`
   - `apps/web/app/[locale]/sign-in/layout.tsx`
   - `apps/web/app/[locale]/sign-up/layout.tsx`
   - `apps/web/app/[locale]/components/footer.tsx`
   - `apps/web/app/[locale]/(home)/page.tsx`
   - `apps/web/app/[locale]/(home)/components/cta.tsx`
   - `apps/web/app/[locale]/(home)/components/faq.tsx`
   - `apps/web/app/[locale]/(home)/components/hero.tsx`
   - `apps/web/app/[locale]/(home)/components/inherits.tsx`
   - `apps/web/app/[locale]/(home)/components/product-preview.tsx`
   - `apps/web/app/[locale]/(home)/components/quality.tsx`
   - `apps/web/app/[locale]/(home)/components/steps.tsx`
   - `apps/web/app/[locale]/legal/privacy/page.tsx`
   - `apps/web/app/[locale]/legal/terms/page.tsx`
   - `apps/web/app/[locale]/contact/page.tsx`
   - `apps/web/app/[locale]/sign-up/page.tsx`
   - `apps/web/app/[locale]/not-found.tsx`
   - `apps/web/__tests__/rootLayoutAuthProvider.test.tsx`
   - `apps/web/__tests__/clientLayoutAuthHeader.test.tsx`
   - `apps/web/__tests__/notFoundPage.test.tsx`
   - `apps/web/__tests__/localeSegment.test.ts`
   - `apps/web/__tests__/sitemap.test.ts`
   - `apps/web/__tests__/brandSurfaces.test.tsx`
30. `test(e2e): check the cross-app sign-out through the landing sign-in page`
   - `apps/e2e/tests/crossAppSignOut.spec.ts`
31. `refactor(internationalization): drop the landing header session keys`
   - `packages/internationalization/translations/components/header/index.ts`
32. `chore: forbid design-system barrel imports in apps`
   - `biome.jsonc`
   - `AGENTS.md`
   - `apps/app/CLAUDE.md`
   - `.claude/skills/new-crud/SKILL.md`
33. `docs: document the focus ring, AI crawlers and the landing session`
   - `docs/DESIGN.md#hunk3`
   - `docs/SETUP.md`
   - `docs/AUTH-SSO.md`
34. `docs(features): ui-ux-design-review`
   - `docs/features/ui-ux-design-review/`

O mesmo plano em JSON, para execução: `commits.json` gerado pelo script de conferência (`patch` indica as respostas do `git add -p`).

Commits realizados em 2026-12-03 09:57, na branch `fix/ui-ux-design-review`, depois de o usuário aprovar o plano e pedir a execução direta. Cada commit foi conferido contra a lista do plano com `git show`. O commit 26 aparece como rename (`contactFormPrefill.test.tsx` → `contactFormSubmission.test.tsx`, 83% de semelhança), que é a mesma troca prevista no plano.

1. `244c6f40` chore(claude): vendor hallmark, impeccable, ponytail and security-audit skills
2. `2f64f6a1` docs(claude): assign design and security skills to the pipeline agents
3. `bf8952b1` docs(specs): add the ui-ux-design-review spec
4. `2f5ffadf` fix(internationalization): load the server dictionary as server-only
5. `75b3cc6e` test(app): resolve server-only to its empty entry in Vitest
6. `a69888a0` test(web): resolve server-only to its empty entry in Vitest
7. `aba26fa1` feat(internationalization): add copy for panel errors, playground and landing forms
8. `e9b5e268` fix(design-system): accessible label, switch, checkbox, sheet, select, table search, sidebar and tabs
9. `4f1962c7` fix(design-system): name the image error state and fix the theme toggle motion and roles
10. `7b09b688` fix(design-system): honor reduced motion, raise the focus ring to 3:1 and add a touch hit area
11. `ed8be731` refactor(design-system): mount the provider without the auth session
12. `ccee3529` perf(auth): split the auth context into state and actions
13. `d86966f4` feat(analytics): read the consent cookie in the browser for static pages
14. `be62d5f8` perf(app): import design-system components and form fields by file
15. `4c65cb24` refactor(app): read only auth actions where no session state is needed
16. `2240bf9a` perf(app): prefetch panel pages without waiting for the session
17. `54b3b594` fix(app): retry on load errors and catch render errors per panel segment
18. `a95f4ad9` fix(app): offer retry on panel screens, tables and the invitation
19. `7a4561d3` fix(app): language switcher without flags and panel navigation chrome
20. `6ad76b5d` fix(app): preference controls, onboarding focus and account section guard
21. `8025ce31` fix(app): translate the playground
22. `eef6f042` perf(app): prefetch the user edit page on the server
23. `79797af9` test(app): cover the analytics provider on a static page
24. `daafaf85` fix(web): autocomplete, divider, terms notice and inline errors on sign-in and sign-up
25. `59ddc734` fix(web): landing header with visitor links, current page and focus-out close
26. `37424fcd` fix(web): inline error and focused success on the contact form
27. `64d0d974` fix(web): primary pricing CTAs and a global error with a way home
28. `0b7ea79c` fix(web): set metadataBase and let AI crawlers through Arcjet
29. `0e0f9c3d` perf(web): prerender the landing and keep auth in sign-in and sign-up
30. `0f4eb622` test(e2e): check the cross-app sign-out through the landing sign-in page
31. `ca95e95a` refactor(internationalization): drop the landing header session keys
32. `6031c20a` chore: forbid design-system barrel imports in apps
33. `959622ac` docs: document the focus ring, AI crawlers and the landing session
34. `b96c64c1` docs(features): ui-ux-design-review

Envio ao remoto: com a aprovação do usuário, `git push -u origin fix/ui-ux-design-review`. O registro dos commits e o `review = done` entraram por emenda no commit 34, antes do envio.
