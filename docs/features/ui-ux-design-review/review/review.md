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

## Segunda rodada (defeitos do `/test`)

Data: 2026-12-03. Branch `fix/ui-ux-design-review`, reutilizada. O regex de nome passou na primeira rodada e o nome
não mudou; a branch está em dia com o remoto e os 34 commits acima não foram reescritos. Esta rodada corrige os três
itens que o usuário decidiu depois do `/test` e revisa o que o `/test` deixou no working tree.

### O que o `/test` deixou no working tree

| Arquivo | Veredito |
|---|---|
| `packages/design-system/__tests__/hitArea.test.ts` (novo) | ✅ Compila o `@utility hit-area` em memória e confere o `::after` só sob `pointer: coarse`. Sem comentário, constantes nomeadas, barato. |
| `packages/design-system/__tests__/shadcnDivergences.test.ts` (+2 casos do `button.tsx`) | ✅ Guarda de `pressable` na classe base do `cva` e de `data-variant={variant}`. |
| `apps/web/__tests__/clientLayoutPostLogin.test.tsx` (novo) | ✅ Mantido; ganhou a asserção do `postLoginOrigin` nesta rodada. |
| `apps/web/__tests__/languageSwitcherQuery.test.tsx` (novo) | ✅ O único comentário é um `biome-ignore` com motivo, igual ao do `globalErrorLocale.test.tsx`. |
| `apps/web/__tests__/signInFormRedirect.test.tsx` (+1 caso) | ✅ `vi.unstubAllGlobals()` no `afterEach` desfaz o `location` trocado. |
| `packages/CLAUDE.md` (linha do `button.tsx`) | ✅ Bate com as guardas novas. |
| `docs/features/ui-ux-design-review/test/` | ✅ Varrido: só e-mails `@example.com` do emulador e o ID fictício `G-TEST000000`; nenhuma senha, token ou e-mail real. Os prints de `test/e2e/` estão no `.gitignore` (`git status --ignored` mostra `!! test/e2e/`) e não entram no commit. |

### Achados

| Severidade | Onde | Problema | Ação |
|---|---|---|---|
| 🟡 | `packages/auth/provider.tsx:521-527` | No modo `full-page`, um `redirect` relativo saneado era carregado na origem atual. Na landing isso dá a 404 da própria landing (P2 do `/test`). | Corrigido: prop `postLoginOrigin` e helper `onPostLoginOrigin`. |
| 🟡 | `packages/design-system/components/ui/sidebar.tsx:215` | `[&>button]:hidden` escondia o fechar do sheet mobile, e o Tab não chegava nele (P3, critério ❌). | Corrigido: classe removida, divergência registrada e guardada. |
| 🟡 | `packages/design-system/styles/globals.css:34,90` | `--input` a 1,44:1 (claro) e 1,43:1 (escuro) contra `--card`. | Corrigido: token escurecido, teste de contraste cobra o `--input`. |
| 🟡 | `select.tsx:39`, `native-select.tsx:17` (`dark:hover:bg-input/50`) | Com o `--input` novo, o placeholder do `Select` vazio sob o mouse no escuro cai de 6,23:1 para 4,22:1, abaixo de 4,5:1. Só no hover. | Corrigido por decisão do usuário: `dark:hover:bg-input/30` nos dois arquivos, com guarda. |
| 🟢 | `packages/auth/redirect.ts:59` | `onPostLoginOrigin` devolve sem mudança o que não começa com `/`. Hoje nenhuma entrada não confiável chega assim (o `redirect` passa antes pelo `postAuthRedirectTarget`; o resto vem da própria app), mas um chamador futuro que passe valor cru herdaria o risco. | Registrado; o docstring diz de onde a entrada pode vir. |
| 🟢 | `packages/CLAUDE.md`, linha do `switch.tsx` | O motivo citava o `--input` a 1,4:1, valor que deixou de existir. | Corrigido: passa a falar do `bg-input` do registro. |

### Correções aplicadas

- `packages/auth/redirect.ts`: novo `onPostLoginOrigin(destination, origin)`. Prefixa a origem só em caminho que
  começa com uma `/`, por concatenação de string, então o host é sempre o configurado. Sem origem, devolve o destino
  como veio.
- `packages/auth/provider.tsx`: prop `postLoginOrigin` no `AuthProvider`. No ramo `full-page` do `completeSignIn`, o
  destino passa por `onPostLoginOrigin` depois do saneador. O modo `client` não muda.
- `packages/design-system/providers/auth.tsx`: o `AuthProviderWithAlerts` repassa `postLoginOrigin`.
- `apps/web/app/[locale]/clientLayout.tsx`: passa `postLoginOrigin={env.NEXT_PUBLIC_APP_URL}`. Sem a variável, nada
  muda (navegação cliente, origem atual).
- `packages/design-system/components/ui/sidebar.tsx:215`: tira `[&>button]:hidden` do `SheetContent` mobile e põe
  `[&_[data-sidebar=header]]:pr-10`, para um nome de marca longo não passar por baixo do X. O botão é o fechar do
  `sheet.tsx`: `pressable`, anel de 3 px (a regra global leva ao `--ring` a 70 %) e rótulo `components.dialog.close`,
  que já existe nos três idiomas. Nenhuma chave nova.
- `packages/design-system/styles/globals.css`: `--input` de `oklch(0.88 0.008 264)` para `oklch(0.64 0.014 264)` no
  claro e de `oklch(0.32 0.014 264)` para `oklch(0.52 0.014 264)` no escuro.
- `packages/design-system/__tests__/themeContrast.test.ts`: o `--input` entra nos pares não textuais (3:1) contra
  `--card`, `--background` e `--popover`, nos dois temas.
- `packages/design-system/__tests__/shadcnDivergences.test.ts`: caso novo no `sidebar.tsx`, que reprova a volta do
  `[&>button]:hidden` e a perda do recuo do cabeçalho.
- `packages/CLAUDE.md`: linha nova do `sidebar.tsx` na tabela de divergências; motivo do `switch.tsx` atualizado.
- `packages/design-system/components/ui/select/components/select.tsx:39` e `native-select.tsx:17`:
  `dark:hover:bg-input/50` virou `dark:hover:bg-input/30`. Guarda nova no `shadcnDivergences.test.ts` e linha na tabela
  de divergências do `packages/CLAUDE.md`.
- `docs/DESIGN.md`: a linha de `--input` na tabela de tokens passa a exigir 3:1 contra `--card` e `--background`, e o
  parágrafo do `themeContrast.test.ts` cita a borda.

### Contraste do `--input`

Calculado com a mesma conversão OKLab → sRGB do `themeContrast.test.ts`:

| Tema | Valor | `--card` | `--background` | `--popover` | `--sidebar` | `--muted` |
|---|---|---|---|---|---|---|
| claro, antes | `oklch(0.88 0.008 264)` | 1,44 | 1,37 | 1,44 | 1,32 | 1,26 |
| claro, depois | `oklch(0.64 0.014 264)` | 3,36 | 3,22 | 3,36 | 3,08 | 2,95 |
| escuro, antes | `oklch(0.32 0.014 264)` | 1,43 | 1,52 | 1,35 | 1,56 | 1,26 |
| escuro, depois | `oklch(0.52 0.014 264)` | 3,29 | 3,50 | 3,10 | 3,59 | 2,90 |

`--muted` fica abaixo de 3:1 nos dois temas; nenhum campo do repo fica sobre `bg-muted`, então o teste não cobra
esse par.

O escuro também pinta o fundo dos campos com `bg-input` translúcido, que clareia junto com o token. Sobre o cartão:

| Fundo | Placeholder (`--muted-foreground`), antes → depois | Texto, antes → depois |
|---|---|---|
| `bg-input/20` (input, textarea, select, combobox, OTP, botão `outline`) | 6,89 → 6,06 | 15,45 → 13,58 |
| `bg-input/30` (rádio, checkbox, aba ativa) | 6,68 → 5,41 | 14,96 → 12,13 |
| `bg-input/50` (hover de `select` e `native-select` com o valor do registro) | 6,23 → 4,22 | 13,97 → 9,46 |
| `bg-input/30` (hover de `select` e `native-select`, valor adotado) | 6,23 → 5,41 | 13,97 → 12,13 |

### Raio de impacto

- `postLoginOrigin` é prop opcional nova: o `apps/app` não passa e não muda. Consumidores do `AuthProvider`: os
  provedores do `app` e da `web`, pelo `AuthProviderWithAlerts`.
- `--input` atinge todo componente com `border-input` ou `bg-input`: `input`, `textarea`, `select`, `native-select`,
  `combobox`, `input-otp`, `input-group`, `calendar`, `radio-group`, a busca do `table`, o botão `outline`, o `toggle`
  `outline`, o separador do `button-group` e a aba ativa no escuro. Onde fica mais pesado: o botão `outline` e o
  `toggle` ganham contorno tão marcado quanto o dos campos, e o separador do `button-group` (uma linha de 1 px) fica
  bem visível. No app, `ButtonGroup`, `InputGroup` e `Toggle` só aparecem no playground; o `NativeSelect` está no
  `AccountTabs`; o botão `outline` está nas telas de entrada (app e landing), no convite e nos painéis da conta
  (segundo fator, cobrança, métodos de entrada, privacidade, códigos de recuperação). O rádio, que estava a 1,44:1,
  passa a 3:1 de graça.
- O `sheet.tsx` não mudou; só o sheet mobile da sidebar deixa de esconder o fechar. O `SidebarTrigger` fica fora do
  sheet, coberto pelo fundo enquanto ele está aberto, então os dois não competem.

### Segurança (orientação, `security-audit`)

Fronteira: o `?redirect=` vem de um link que um terceiro pode montar, e a vítima entra com a própria conta. O valor
passa primeiro pelo `postAuthRedirectTarget`, que só aceita caminho relativo com prefixo de idioma e recusa `//`,
URL absoluta, `javascript:` e as formas com `\`, tab e `..` que o parser de URL transformaria em host. O que sobra é
concatenado a uma origem que vem do build (`NEXT_PUBLIC_APP_URL`), nunca da requisição. O
`packages/auth/__tests__/postLoginOrigin.test.ts` cobre `//evil.com`, `https://evil.com`, `javascript:alert(1)`,
`/\evil.com`, `/pt-br/../\evil.com` e `\\evil.com`: todos caem no início do painel, com host `app.example.com`. Sem
achado confirmado.

### `web-design-guidelines` e `sloplint`

- O fechar é um `<button>` do Radix com texto para leitor de tela, anel visível em `:focus-visible` e sem
  `outline-none` sem substituto. O ícone tem 16 px; nenhum outro alvo fica a menos de 24 px dele (o cabeçalho da
  sidebar não é clicável), o que atende a exceção de espaçamento do WCAG 2.5.8.
- `sloplint` estático no `sidebar.tsx`: 3 FAIL da regra 10a (`transition-[width]` e afins nas linhas 251, 262 e 511),
  os mesmos dispensados na seção 3.3 do plano. Nada novo.

### Gates

| Gate | Resultado |
|---|---|
| `pnpm turbo run typecheck` em `@repo/design-system`, `@repo/auth`, `app`, `web` | 4 de 4 sem erro |
| `pnpm check` | 1385 arquivos, sem erro |
| `pnpm turbo run test --filter=@repo/design-system --filter=@repo/auth` | design-system 307, auth 266, internationalization 74, shared 125, todos passando |
| `apps/app` `postLoginFullPageNavigation.test.tsx` | 8 de 8 (2 casos novos) |
| `apps/web` `clientLayoutPostLogin`, `languageSwitcherQuery`, `signInFormRedirect` | 14 de 14 |
| Paridade de i18n | Não se aplica: nenhuma chave nova |

### Lacunas de teste

- Login da landing com `?redirect=`: fechada nesta rodada em unidade (helper) e no provedor (`replace` recebe
  `https://app.example.com/en/account`). Falta a medição no navegador.
- Fechar do sheet mobile: a guarda é de fonte; o jsdom não aplica a classe do Tailwind, então a visibilidade fica
  para o `/test`.
- As lacunas da parte 2 do `report.md` (profiler da renovação, link por e-mail, AVIF dos avatares, regra do Biome sem
  teste) continuam abertas como estavam; esta rodada não mexe nelas.

### Verificar no `/test`

1. **Login da landing chega ao painel autenticado.** Com `NEXT_PUBLIC_APP_URL=http://localhost:3000` na web (build de
   produção), entrar por `/pt-br/sign-in` sem `redirect` leva a `http://localhost:3000/pt-br` com sessão; por
   `/pt-br/sign-in?redirect=%2Fpt-br%2Faccount` leva a `http://localhost:3000/pt-br/account`; trocar para English antes
   de entrar mantém o destino. Com `?redirect=%2F%2Fevil.com`, cai em `http://localhost:3000/pt-br`.
2. **Fechar do sheet a 390 px.** Abrir a sidebar pelo gatilho, dar Tab até o X, ver o anel de 3 px, Enter fecha e o
   foco volta ao gatilho. Nos três idiomas (rótulo "Fechar", "Close", "Cerrar") e nos dois temas. Conferir que o nome
   da marca não passa por baixo do X.
3. **Contraste renderizado da borda dos campos** em `/pt-br/entities/create` e na busca de uma lista, claro e escuro:
   esperado 3,36:1 e 3,29:1 contra o cartão, 3,22:1 e 3,50:1 contra o fundo.
4. **Campos sem regressão**: foco (borda `--ring` e anel), `aria-invalid` (borda vermelha) e o botão `outline` nos dois
   temas. Olhar o separador do `ButtonGroup` e o `Toggle` no playground, onde o contorno ficou mais pesado.
5. **Hover do `Select` vazio no escuro**: medir o placeholder sobre o `bg-input/30`. Esperado 5,41:1 pelo cálculo.

### Decisões do usuário (segunda rodada)

1. **Placeholder do `Select` sob o mouse no escuro.** O usuário mandou corrigir. O hover do `select.tsx` e do
   `native-select.tsx` passou de `bg-input/50` para `bg-input/30`, e o placeholder sobre esse fundo voltou a 5,41:1
   (texto digitado em 12,13:1). As duas mudanças são divergências do shadcn, guardadas no `shadcnDivergences.test.ts`
   e listadas no `packages/CLAUDE.md`. A alternativa descartada era aceitar os 4,22:1 por acontecer só no hover.
2. **Contorno do botão `outline`, do `toggle` e do separador do `button-group`.** O usuário decidiu manter o valor
   novo do `--input` e julgar o peso na medição do `/test` (item 4 de "Verificar no `/test`"). Se ficar pesado, a saída
   é um token próprio para contorno de botão, em outra feature.
3. O usuário aprovou o plano de commits abaixo para o orquestrador executar.

### Plano de commits da segunda rodada

Em cima dos 34 commits já enviados, sem reescrever histórico.

1. `fix(auth): load the post-login redirect on the panel origin` — `packages/auth/redirect.ts`,
   `packages/auth/provider.tsx`, `packages/auth/__tests__/postLoginOrigin.test.ts`
2. `fix(design-system): pass the post-login origin through the alerting auth provider` —
   `packages/design-system/providers/auth.tsx`
3. `fix(design-system): darken the field border token to 3:1` — `packages/design-system/styles/globals.css`,
   `packages/design-system/__tests__/themeContrast.test.ts`,
   `packages/design-system/components/ui/select/components/select.tsx`,
   `packages/design-system/components/ui/native-select.tsx`, `packages/design-system/__tests__/shadcnDivergences.test.ts`
   (só o trecho do `select.tsx and native-select.tsx`, por `git add -p` com `nnnyn`)
4. `fix(design-system): show the close button of the mobile sidebar sheet` —
   `packages/design-system/components/ui/sidebar.tsx`, `packages/design-system/__tests__/shadcnDivergences.test.ts`
   (só os trechos do `MOBILE_SHEET_CLASS` e do caso do sidebar, por `git add -p` com `nyyn`)
5. `test(design-system): cover the touch hit area and the button press guards` —
   `packages/design-system/__tests__/hitArea.test.ts`, o restante de
   `packages/design-system/__tests__/shadcnDivergences.test.ts`
6. `docs(design-system): list the mobile sheet close, the select hover and the button guards as shadcn divergences` —
   `packages/CLAUDE.md`
7. `fix(web): send the landing sign-in redirect to the panel` — `apps/web/app/[locale]/clientLayout.tsx`,
   `apps/web/__tests__/clientLayoutPostLogin.test.tsx`
8. `test(web): cover the language switcher query and the signed-in visitor redirect` —
   `apps/web/__tests__/languageSwitcherQuery.test.tsx`, `apps/web/__tests__/signInFormRedirect.test.tsx`
9. `test(app): cover the post-login origin in full-page navigation` —
   `apps/app/__tests__/postLoginFullPageNavigation.test.tsx`
10. `docs: require 3:1 for the field border in the design contract` — `docs/DESIGN.md`
11. `docs(features): ui-ux-design-review` — `docs/features/ui-ux-design-review/test/`,
    `docs/features/ui-ux-design-review/review/review.md`, `docs/features/ui-ux-design-review/STATE.md`

Commits realizados nesta rodada: _(o orquestrador preenche)_

### Commits da segunda rodada

Feitos em 2026-12-03 14:24 na branch `fix/ui-ux-design-review`, com o plano aprovado pelo usuário para execução direta. Cada commit foi conferido contra a lista do plano com `git show`. O `shadcnDivergences.test.ts` foi dividido por hunk: a guarda do select entrou no commit 3, a do sheet mobile no 4 e as do botão no 5, o que foi conferido no conteúdo de cada commit.

1. `745899a5` fix(auth): load the post-login redirect on the panel origin
2. `04d79208` fix(design-system): pass the post-login origin through the alerting auth provider
3. `7f79f334` fix(design-system): darken the field border token to 3:1
4. `17401233` fix(design-system): show the close button of the mobile sidebar sheet
5. `7d22ac23` test(design-system): cover the touch hit area and the button press guards
6. `40b73143` docs(design-system): list the mobile sheet close, the select hover and the button guards as shadcn divergences
7. `c5832b7d` fix(web): send the landing sign-in redirect to the panel
8. `e2c2cbea` test(web): cover the language switcher query and the signed-in visitor redirect
9. `55f86cb3` test(app): cover the post-login origin in full-page navigation
10. `6ac95f99` docs: require 3:1 for the field border in the design contract
11. `2121e6f7` docs(features): ui-ux-design-review

Envio ao remoto: com a aprovação do usuário, `git push` para `origin/fix/ui-ux-design-review`. Este registro entrou por emenda no commit `docs(features)` antes do envio.
