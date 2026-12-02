# Revisão: caminho sem idioma respeita o cookie `x-locale`

## Branch

`fix/cycle-backlog-2026-12-02`, reutilizada. É a branch da rodada do `/cycle`, que já carrega outros três
pacotes, e a instrução da rodada foi mantê-la. O nome passou no regex de `.claude/agents/revisor-codigo.md`
(`branch OK`, forma sem `project`, aceita para diff que toca mais de um app). Não tem upstream nem commit
à frente de `origin/main`, e o índice estava vazio (`git diff --cached --stat` sem saída).

## Sobreposição com os outros pacotes

- `apps/app/proxy.ts` e `apps/app/__tests__/proxy.test.ts`: o `git diff` só traz hunks desta tarefa.
- `apps/web/proxy.ts` e `apps/web/__tests__/proxyLocale.test.ts`: dividem hunks com
  `web-not-found-and-hygiene`. Os desta tarefa são o import de `resolveLocale` e o corpo de `route()` no
  proxy, e o `makeRequest` com o 4º parâmetro mais o `describe("web proxy locale from cookie")` no teste.
  A separação foi conferida: um patch com só os hunks do outro pacote aplica limpo no índice
  (`git apply --cached --check`), e nesse estado intermediário o proxy ainda importa `getDefaultLocale`,
  que `rewriteToDefaultLocale` usa, então cada commit compila sozinho.

## Revisão

### 🔴 Bloqueante

Nenhum.

### 🟡 Atenção

Nenhum.

### 🟢 Sugestão / nit

- `apps/web/proxy.ts:131-139`: o 404 de `/favicon.ico` e `/api` continua no idioma padrão mesmo com
  `x-locale=en` válido. O plano deixou isso fora de escopo (seção 1) e o outro pacote decidiu não gravar o
  cookie ali. Ler o cookie sem gravar resolveria; fica como melhoria possível, sem ação nesta rodada.
- O literal `"x-locale"` continua repetido nos dois proxies e em `packages/internationalization`. Também
  fora de escopo pelo plano.

### ✅ OK

- **Caminho de auth da app intacto.** O diff de `apps/app/proxy.ts` toca só o import (`:5-8`) e o bloco
  de redirect por idioma (`:233-252`). A leitura de `access-token` (`:259`), `isPublicPath` (`:258`), o
  redirect para `/${currentLocale}/sign-in?redirect=...` (`:265-269`), o bounce de quem já tem sessão e a
  checagem de sessão encerrada em outro aparelho não mudaram. `/api/*` e asset estático continuam saindo
  antes de `route()`.
- **O cookie não injeta caminho.** `resolveLocale` (`packages/internationalization/utils.ts:27-38`) só
  devolve um dos três valores de `locales`; qualquer outra coisa vira o padrão validado ou `locales[0]`.
  O teste da landing cobre `fr`, `""` e `../`; o da app cobre `fr`. Como o destino é sempre um idioma
  válido, o redirect seguinte não entra em laço.
- **O idioma do caminho vence o cookie.** Com `/es/pricing` e `x-locale=en`, a landing não redireciona e
  grava `es` (teste em `apps/web/__tests__/proxyLocale.test.ts:166-182`).
- **Query preservada na app.** `${search}` continua no destino (`apps/app/proxy.ts:247-250`), com teste.
- **Falsos de cookie nos testes.** O `makeRequest` da app passou a responder a partir de um mapa; nenhum
  teste existente usa `token: ""`, então o comportamento para os casos antigos não mudou.
- Efeito colateral aceito pelo plano: com `NEXT_PUBLIC_DEFAULT_LOCALE` fora da lista, o redirect vai para
  `locales[0]` em vez de entrar em cadeia.

## Correções aplicadas

Nenhuma. O diff não pediu correção.

## Raio de impacto

Nenhum contrato público mudou. `resolveLocale` já existia e não foi alterado. O efeito fica restrito ao
redirect de caminho sem idioma nos dois proxies.

## Verificar no `/test`

O teste unitário usa um `NextRequest` falso. Falta confirmar que o `request.cookies` real do Next entrega o
cookie do navegador do mesmo jeito. Sem superfície visual nova; `curl` no build basta, sem `agent-browser`.

Landing (`pnpm --filter web build && pnpm --filter web start`, porta 3001):

```bash
curl -s -D - -o /dev/null -b 'x-locale=en' http://localhost:3001/          # location: /en/  e set-cookie x-locale=en
curl -s -D - -o /dev/null -b 'x-locale=es' http://localhost:3001/pricing   # location: /es/pricing
curl -s -D - -o /dev/null -b 'x-locale=fr' http://localhost:3001/          # location: /pt-br/  e set-cookie x-locale=pt-br
curl -s -D - -o /dev/null -b 'x-locale=../' http://localhost:3001/pricing  # location: /pt-br/pricing
curl -s -D - -o /dev/null http://localhost:3001/                           # location: /pt-br/
# repro do achado original, que deve deixar de reproduzir
curl -s -c jar -b jar -o /dev/null http://localhost:3001/en && curl -s -D - -o /dev/null -c jar -b jar http://localhost:3001/   # location: /en/
```

App (porta 3000), anônimo:

```bash
curl -s -D - -o /dev/null -b 'x-locale=es' 'http://localhost:3000/sign-in?x=1'   # location: /es/sign-in?x=1
curl -s -D - -o /dev/null -b 'x-locale=en' http://localhost:3000/entities        # location: /en/entities, e o próximo salto vai para /en/sign-in?redirect=%2Fen%2Fentities
```

O segundo caso da app é o de maior risco: confirma que o idioma do cookie chega até o redirect de login
sem mudar a regra de acesso.

## Lacunas de teste

- `NEXT_PUBLIC_DEFAULT_LOCALE` fora da lista: continua aberta. O caminho é de `resolveLocale`, não dos
  proxies; um teste em `packages/internationalization` fecharia.
- `../` e `""` no proxy da app: não testados lá, mas a regra é a mesma função já coberta na landing. Fora
  de escopo.

## Decisões em aberto

Nenhuma.

## Gates

| Gate | Comando | Resultado |
|------|---------|-----------|
| Typecheck | `pnpm --filter web --filter app typecheck` | sem erro |
| Lint | `pnpm check` | 1348 arquivos, nenhum problema |
| Paridade de i18n | não rodada | i18n não mudou |

As suítes `web` e `app` foram rodadas no `/develop` (392 e 1736 testes); a revisão não mexeu em código,
então não foram repetidas.

## Plano de commits

Este é o plano consolidado da branch `fix/cycle-backlog-2026-12-02`, com os cinco pacotes da rodada e a correção de E2E da rodada 2 do `/test`:
`account-erasure-purge-followups`, `api-url-missing-handling`, `web-not-found-and-hygiene`, este e
`last-used-sign-in-method`. A ordem segue a dependência: pacotes, depois `api`, as chaves de i18n que o
código usa, `app`, `web`, `e2e`, o resto do i18n, a documentação, o fechamento da spec e os artefatos.
Todo arquivo de `git status --short` está em exatamente um commit; `apps/web/proxy.ts` e
`apps/web/__tests__/proxyLocale.test.ts` são a exceção combinada, divididos por hunk entre o 17 e o 18.

Antes do primeiro commit, `git diff --cached --stat` tem de sair vazio. Depois de cada um, conferir
`git show --stat --oneline HEAD` contra a lista.

1. `docs(specs): audit backlog after PR #88`
   - `specs/BACKLOG.md`
   - `specs/reference/AUDIT.md`
2. `refactor(design-system): export the sidebar trigger selector`
   - `packages/design-system/components/ui/sidebar.tsx`
3. `fix(shared): import global translations by package name`
   - `packages/shared/utils/helpers/formattedError.ts`
4. `feat(auth): remember the last used sign-in method`
   - `packages/auth/last-sign-in-method.ts`
   - `packages/auth/package.json`
   - `packages/auth/provider.tsx`
   - `packages/auth/vitest.config.mts`
   - `packages/auth/__tests__/lastSignInMethod.test.ts`
5. `fix(api): purge the second factor when an admin deletes a user`
   - `apps/api/app/(routes)/users/[id]/route.ts`
   - `apps/api/__tests__/usersAdminArchiveAccess.test.ts`
   - `apps/api/__tests__/mergedUserPayload.test.ts`
   - `apps/api/__tests__/usersAdminAuditTrail.test.ts`
   - `apps/api/__tests__/organizationOwnerExitArchivedMember.test.ts`
   - `apps/api/__tests__/usersAdminDeleteBilling.test.ts`
6. `fix(api): purge the email confirmation code on link confirmation`
   - `apps/api/app/(routes)/auth/email-verification/confirm/route.ts`
   - `apps/api/__tests__/authEmailVerification.test.ts`
7. `feat(internationalization): add sign-up unavailable copy and API_NOT_CONFIGURED error`
   - `packages/internationalization/translations/apps/web/pages/signUp/index.ts`
   - `packages/internationalization/translations/packages/shared/utils.ts`
8. `feat(internationalization): add the last used sign-in method label`
   - `packages/internationalization/translations/packages/auth/index.ts`
9. `refactor(app): reuse the sidebar trigger selector in the unsaved changes guard`
   - `apps/app/shared/providers/UnsavedChangesProvider.tsx`
10. `fix(app): sign the client out on sign-in when the API URL is missing`
    - `apps/app/shared/lib/apiUrl.ts`
    - `apps/app/shared/lib/client.ts`
    - `apps/app/shared/hooks/useSignedInRedirect.ts`
    - `apps/app/__tests__/useSignedInRedirect.test.tsx`
    - `apps/app/__tests__/authFormsPersistedSessionRedirect.test.tsx`
11. `fix(app): refuse the session cookie with API_NOT_CONFIGURED when the API URL is missing`
    - `apps/app/app/api/auth/session/route.ts`
    - `apps/app/__tests__/authSessionRouteApiUrl.test.ts`
12. `fix(app): redirect paths without a locale to the x-locale cookie`
    - `apps/app/proxy.ts`
    - `apps/app/__tests__/proxy.test.ts`
13. `feat(app): remember the social sign-in method`
    - `apps/app/shared/lib/socialSignInApi.ts`
    - `apps/app/__tests__/socialSignInApi.test.ts`
    - `apps/app/__tests__/lastSignInMethodCookie.test.ts`
    - `apps/app/__tests__/authProviderLastSignInMethod.test.tsx`
14. `feat(app): show a last used badge on the sign-in screen`
    - `apps/app/app/[locale]/(unauthenticated)/components/LastUsedBadge.tsx`
    - `apps/app/app/[locale]/(unauthenticated)/components/SocialSignInButtons.tsx`
    - `apps/app/app/[locale]/(unauthenticated)/components/AuthActionLink.tsx`
    - `apps/app/app/[locale]/(unauthenticated)/sign-in/components/SignInForm.tsx`
    - `apps/app/app/[locale]/(unauthenticated)/sign-in/page.tsx`
    - `apps/app/__tests__/signInLastUsedBadge.test.tsx`
    - `apps/app/__tests__/authPagesRedirect.test.tsx`
15. `fix(web): fail API calls locally when the API URL is missing`
    - `apps/web/shared/lib/apiUrl.ts`
    - `apps/web/shared/lib/client.ts`
    - `apps/web/env.ts`
    - `apps/web/package.json`
    - `pnpm-lock.yaml`
    - `apps/web/__tests__/apiClientUrl.test.ts`
16. `fix(web): show contact and email sign-up as unavailable without the API URL`
    - `apps/web/app/[locale]/contact/page.tsx`
    - `apps/web/app/[locale]/sign-up/page.tsx`
    - `apps/web/app/[locale]/sign-up/components/sign-up-form.tsx`
    - `apps/web/app/[locale]/sign-up/components/sign-up-form-client.tsx`
    - `apps/web/__tests__/contactPageAvailability.test.tsx`
    - `apps/web/__tests__/signUpPageAvailability.test.tsx`
    - `apps/web/__tests__/signUpFormUnavailable.test.tsx`
    - `apps/web/__tests__/signUpAnalytics.test.tsx`
    - `apps/web/__tests__/signUpFormApi.test.tsx`
    - `apps/web/__tests__/signUpFormSubmitLock.test.tsx`
    - `apps/web/__tests__/signUpFormValidation.test.tsx`
    - `apps/web/__tests__/signUpVerificationCode.test.tsx`
17. `fix(web): serve the localized 404 on /favicon.ico and /api`
    - `apps/web/proxy.ts`, menos os hunks do commit 18
    - `apps/web/__tests__/proxyLocale.test.ts`, menos os hunks do commit 18
    - `apps/web/__tests__/proxyBotProtection.test.ts`
18. `fix(web): redirect paths without a locale to the x-locale cookie`
    - `apps/web/proxy.ts`, só os hunks do import de `resolveLocale` e do corpo de `route()`
    - `apps/web/__tests__/proxyLocale.test.ts`, só os hunks do `makeRequest` (parâmetro `localeCookie` e
      `cookies.get`) e do `describe("web proxy locale from cookie")`
19. `feat(web): show a last used badge on the landing sign-in`
    - `apps/web/app/[locale]/sign-in/page.tsx`
    - `apps/web/app/[locale]/sign-in/components/sign-in-form.tsx`
    - `apps/web/app/[locale]/sign-in/components/sign-in-form-client.tsx`
    - `apps/web/app/[locale]/sign-in/components/LastUsedBadge.tsx`
    - `apps/web/__tests__/signInLastUsedBadge.test.tsx`
20. `test(e2e): match the sign-in submit button by its leading label`
    - `apps/e2e/support/signIn.ts`
21. `test(e2e): scope the onboarding assertions to the visible main landmark`
    - `apps/e2e/tests/signUp.spec.ts`
22. `fix(internationalization): list x-timezone and bp:last-sign-in-method in the cookie policy`
    - `packages/internationalization/translations/apps/web/pages/legal/index.ts`
    - `packages/internationalization/__tests__/legalSections.test.ts`
23. `docs: record the second factor collection and both code purges in the ROPA`
    - `docs/ROPA.md`
24. `docs: describe the app and landing behavior without NEXT_PUBLIC_API_URL`
    - `docs/SETUP.md`
25. `docs: document the account data rights guard in AUTH-PANEL`
    - `docs/AUTH-PANEL.md`
26. `docs: add x-timezone and bp:last-sign-in-method to the cookie inventory`
    - `docs/PRE-PRODUCTION.md`
27. `docs(specs): close last-used-sign-in-method` (produzido pelo `/spec --close` depois do `/test`)
    - `specs/features/last-used-sign-in-method.md` → `docs/features/last-used-sign-in-method/spec.md`
    - os hunks que o fechamento acrescentar em `specs/BACKLOG.md` e `specs/reference/AUDIT.md`, se houver;
      nesse caso o commit 1 leva só os hunks da auditoria (`git add -p`)
28. `docs(features): account-erasure-purge-followups`
    - `docs/features/account-erasure-purge-followups/`
29. `docs(features): api-url-missing-handling`
    - `docs/features/api-url-missing-handling/`
30. `docs(features): web-not-found-and-hygiene`
    - `docs/features/web-not-found-and-hygiene/`
31. `docs(features): web-root-locale-from-cookie`
    - `docs/features/web-root-locale-from-cookie/`
32. `docs(features): last-used-sign-in-method`
    - `docs/features/last-used-sign-in-method/`, menos o `spec.md` que o commit 27 já levou

As cinco pastas de `docs/features/` foram varridas por segredo: nada encontrado.

Título de PR da rodada: `fix: cycle backlog 2026-12-02`.

Commits realizados: (preenchido pelo orquestrador)
