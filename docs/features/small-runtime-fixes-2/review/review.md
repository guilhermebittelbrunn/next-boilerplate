# Revisão: correções pequenas de runtime (2)

Escopo: `apps/web/app/[locale]/(home)/page.tsx`, `apps/web/proxy.ts`,
`packages/design-system/components/ui/table.tsx`, `apps/app/shared/lib/client.ts`, `apps/app/package.json`,
`pnpm-lock.yaml` (as 3 linhas do importer de `apps/app`), `packages/auth/client.ts`, `docs/SETUP.md` e os
testes `apps/web/__tests__/{localeSegment,proxyLocale}.test.ts`, `apps/app/__tests__/apiClientUrl.test.ts`,
`packages/auth/__tests__/firebaseClient.test.ts` e `packages/design-system/__tests__/tablePagination.test.tsx`.

É a última revisão da rodada, por isso o fim deste arquivo traz também o plano de commits da branch inteira.

## Branch

`fix/cycle-backlog-2026-12-01`, reutilizada (criada na revisão de `email-code-followups` a partir de
`e0932a1`). Regex do `/review`: `branch OK`.

## Revisão: small-runtime-fixes-2

### 🔴 Bloqueante

Nenhum.

### 🟡 Atenção

- `apps/web/proxy.ts:69-71`: o item E liberava qualquer caminho que começasse com `/-/`, sem idioma e sem a
  checagem de bot do Arcjet. Fora os dois ícones, tudo que chega por ali cai em `app/[locale]/` com `-` no
  lugar do idioma. O `[...rest]` e o layout respondem 404 pelo `ensureSupportedLocale`, mas o
  `opengraph-image.tsx` não valida o idioma (`resolveOpenGraphCard` cai no idioma padrão) e tem
  `generateStaticParams` sem `dynamicParams = false`. Com isso, `/-/opengraph-image` passava a gerar o PNG
  sob demanda, com `ImageResponse` e busca do logo, sem passar pelo Arcjet. Antes da mudança esse caminho
  ia para `/pt-br/-/opengraph-image` e dava 404. **Corrigido**: a liberação vale só para os arquivos de
  ícone (`/^\/-\/(apple-)?icon[^/]*$/`), e o comentário diz por quê. O teste ganhou três casos que
  continuam redirecionando: `/-/opengraph-image`, `/-/pricing` e `/-/icon.png/extra`.

### 🟢 Sugestão / nit

Nenhum.

### ✅ OK

- **A** (`(home)/page.tsx:31-32`): `Home` chama `ensureSupportedLocale` antes de `getDictionary`, como o
  `generateMetadata` ao lado; o tipo `HomeProps` já existia.
- **B** (`table.tsx:193-204`): o `useEffect` limpa o temporizador no cleanup, então uma página nova reinicia
  o prazo e desmontar não deixa timer vivo. A pasta `components/ui` fica fora do Biome e manteve os 2
  espaços.
- **C** (`apps/app/shared/lib/client.ts`):
  - O interceptor de requisição só é registrado sem URL e roda antes de qualquer outro (o axios executa os
    interceptors de requisição do último registrado para o primeiro), então nada sai para a origem da
    própria app.
  - O erro é um `AxiosError` sem `response`. O único interceptor de resposta do SDK
    (`packages/sdk/src/client/base.ts:82-90`) só age em `401`, e o `FormattedError` devolve a cópia
    traduzida de erro inesperado, o que o teste confere em pt-br.
  - O `console.error` em inglês é log de desenvolvedor, não copy de UI.
  - Com a URL preenchida, nada muda.
- **D** (`packages/auth/client.ts`):
  - Sem `MOCK_CONFIG`, o emulador continua completo por conta própria (`resolveClientConfig` devolve
    `EMULATOR_CONFIG` quando há `authEmulatorOrigin()`). Nenhum arquivo de `apps/e2e` ou `packages/auth`
    fora dos testes depende de `"mock"`.
  - Sem configuração, `subscribeToAuthState` e `subscribeToIdTokenState` avisam e notificam "deslogado"
    sem tocar no Firebase. O `getIdToken` só é chamado dentro de `completeSecondFactor` (async,
    `provider.tsx:504`), depois de um login que não acontece sem configuração.
- **Afirmação do `SETUP.md`, "o console lista as variáveis que faltam"**: confere lendo o código. O
  `AuthProvider` (`packages/auth/provider.tsx:410`) assina `subscribeToIdTokenState` num `useEffect` ao
  montar. A assinatura chama `reportNotConfiguredOnce` (`client.ts:141-163`), que escreve as variáveis
  faltantes: `console.warn` quando faltam todas, `console.error` quando falta só parte. O provider é
  montado pelo `DesignSystemProvider` (`packages/design-system/index.tsx:32`), usado na `web`
  (`app/[locale]/layout.tsx`) e na `app` (`shared/providers/AppDesignProvider.tsx`). O doc fica como está.
- **E**, fora o ponto acima: o matcher continua rodando em `/-/icon.png`, e a resposta liberada mantém os
  cabeçalhos de segurança.
- Lock: as 3 linhas novas ligam `axios` ao importer de `apps/app` na versão `1.21.1`, que já estava no lock.
  A seção de pacotes continua com 2472 entradas, e `git diff --numstat pnpm-lock.yaml` dá `12 0` somando
  as 9 linhas de `docs-and-manifest-hygiene`. Nenhum pacote novo.
- Nenhum `error.code` de API, chave de tradução ou contrato do SDK mudou. `ERR_API_URL_NOT_CONFIGURED`
  existe só no navegador.

### 👁 Verificar no `/test`

1. Rodar de novo `apps/web/__tests__/proxyLocale.test.ts`: a revisão estreitou a regra do `/-/` e somou três
   casos sem executar o arquivo.
2. **E**, build da landing: `curl -sI http://localhost:3001/-/icon.png` e `/-/apple-icon.png` dão 200
   `image/png`, e `curl -sI http://localhost:3001/-/opengraph-image` dá 307 para `/pt-br/-/opengraph-image`.
   Conferir no HTML da home que o `<link rel="icon">` aponta para `/-/icon.png` (com ou sem query): se o
   Next usar outro nome de arquivo, a regra não casa. Se o 307 do ícone não se reproduzir em `e0932a1`, o
   critério da fila manda reverter E.
3. **A**, build da landing: `/favicon.ico` e `/api` respondem 404 sem o texto do hero no HTML; `/pt-br`,
   `/en` e `/es` mostram a home.
4. **B**, `/admin/users` com mais de uma página: depois de "Próxima", a árvore de acessibilidade tem o texto
   da página duas vezes logo em seguida e uma vez depois de 6 s.
5. **C**, `pnpm --filter app dev` com `NEXT_PUBLIC_API_URL=""`: uma tela com lista escreve no console a
   mensagem que nomeia a variável, o painel de rede não mostra chamada relativa na porta 3000, o toast traz
   a cópia traduzida e nada responde 500. Com a variável, a tela carrega. `pnpm e2e` continua passando.
6. **D**, `next dev` de app e landing sem `NEXT_PUBLIC_FIREBASE_*` e sem emulador: o login mostra "O login
   não está disponível neste ambiente." (e en/es), o console mostra o `console.warn` com as quatro
   variáveis e não há chamada a `identitytoolkit.googleapis.com`. Login com o emulador igual a antes.

7. **Rodada 2, laço de redirecionamento**: entrar com `NEXT_PUBLIC_API_URL` preenchida, parar a `app`,
   subir de novo com `NEXT_PUBLIC_API_URL=""` (a `api` pode continuar no ar) e abrir `/pt-br`. Esperado: um
   redirect para `/pt-br/sign-in` e a tela de login servida, sem `ERR_TOO_MANY_REDIRECTS` (`curl -sI` com o
   cookie `access-token` em `/pt-br/sign-in` não traz `location`). Conferir também que, já no browser, o
   `AuthProvider` não navega sozinho de volta para `/pt-br` com o usuário do Firebase ainda em memória: a
   revisão não conseguiu fechar esse caminho por leitura (`applySignedInUser`, `packages/auth/provider.tsx`).
   Com a variável preenchida, entrar e abrir `/pt-br/sign-in` continua levando para `/pt-br`.

## Lacunas de teste

- `<link rel="icon">` real da landing sem teste: continua aberta, medida pelo item 2.
- Toast de D sem teste de componente: continua aberta. O caminho `AuthClientNotConfiguredError` →
  `FormattedError` → dicionário já tem teste em `@repo/shared` e `@repo/auth`.

## Correções aplicadas

- `apps/web/proxy.ts`: `isStaticMetadataPath` passa a casar só os ícones (`STATIC_METADATA_ICON_PATH`), com
  o comentário estendido.
- `apps/web/__tests__/proxyLocale.test.ts`: `it.each` novo com os três caminhos sob `/-/` que continuam
  redirecionando.

## Decisões em aberto

Nenhuma.

## Gates estáticos

| comando | resultado |
|---------|-----------|
| `pnpm check` | 1342 arquivos, sem correção nem erro |
| `pnpm turbo run typecheck --filter=web --filter=app --filter=@repo/auth --filter=@repo/design-system` | 4/4 tasks ok |
| paridade de i18n | não rodada: nenhuma chave mudou; último resultado 7 arquivos / 67 testes |
| varredura de segredo em `docs/features/small-runtime-fixes-2/` | nada encontrado |

## Rodada 2: laço de redirecionamento sem `NEXT_PUBLIC_API_URL`

O `/test` achou que, com sessão no navegador e a `app` reiniciada com `NEXT_PUBLIC_API_URL=""`, `/pt-br` e
`/pt-br/sign-in` redirecionam um para o outro até `ERR_TOO_MANY_REDIRECTS`.

**Causa.** São dois pontos do servidor que respondem de forma oposta à mesma falta:

1. `/pt-br`: o proxy aceita o cookie, porque `getUserFromSessionCookie` só consulta o Firebase. O layout
   `(authenticated)/layout.tsx:14` chama `requireSession`, que depende de `getServerApiClient`
   (`lib/server/apiServerClient.ts:24-27`). Sem URL, ele devolve `null`, `getAppSessionUser` devolve `null`
   e `requireSession` redireciona para `/pt-br/sign-in` (`lib/server/authSession.ts:32-36`).
2. `/pt-br/sign-in`: o proxy vê rota pública com cookie e usuário válido e pergunta à API se a sessão foi
   encerrada (`isEndedElsewhere`). O `createSessionAuthority` responde `"unknown"` quando não há URL
   (`packages/sdk/src/client/sessionAuthority.ts`), `"unknown"` não é `"revoked"`, e o proxy manda o
   visitante para `/pt-br`.

**É anterior a esta branch.** Nenhum desses arquivos mudou desde `e0932a1` (`git diff e0932a1 --stat` em
`apps/app/proxy.ts`, `apps/app/lib/` e `sessionAuthority.ts` sai vazio). O item C só tinha tratado o
`apiClient` do navegador.

**Correção aplicada** (`apps/app/proxy.ts:271-281`): sem `NEXT_PUBLIC_API_URL`, o proxy não manda para
casa o visitante logado que abre uma rota pública; ele recebe a página de login. Isso não afrouxa a
autenticação, porque o efeito é o contrário: a sessão que não pode ser confirmada deixa de ser tratada como
"logada" naquele desvio. Rota protegida sem cookie continua indo para o login, e com a URL preenchida nada
muda. O teste existente "still bounces home when the API confirms the session or does not answer" segue
passando: o `"unknown"` de uma API fora do ar, com a URL configurada, continua levando para casa, que é a
decisão registrada em `packages/auth/types.ts:46-48`.

**Testes** (`apps/app/__tests__/proxy.test.ts`): o mock de `@/env` virou um objeto mutável com
`NEXT_PUBLIC_API_URL` preenchida por padrão, e entrou o `describe("proxy without the API URL")` com três
casos: logado em `/pt-br/sign-in` com a URL ausente e com a URL vazia recebe a página sem `location`, sem
consultar a API e sem apagar o cookie; anônimo em `/pt-br/entities` sem URL continua indo para
`/pt-br/sign-in?redirect=%2Fpt-br%2Fentities`.

| medição | resultado |
|---------|-----------|
| `pnpm exec vitest run __tests__/proxy.test.ts __tests__/securityHeaders.test.ts __tests__/securityPolicySources.test.ts` (em `apps/app`) | 3 arquivos, 91 testes passando |
| mesmo `proxy.test.ts` com o `proxy.ts` de `HEAD` | 2 falhas (URL ausente e vazia), 37 passando |
| `pnpm --filter app typecheck` | sem erro |
| `pnpm check` | 1342 arquivos, sem correção nem erro |

**O que fica de fora, como achado.** Com a URL configurada e a API fora do ar, o mesmo laço existe: o
layout recebe erro em `/auth/me` e manda para o login, e o proxy, com `"unknown"`, manda de volta. Fechar
esse caso pede decidir o que o proxy faz com uma sessão que a API não confirma, o que é desenho de auth e
contraria o teste citado acima. Não mexi. Repro: entrar, derrubar a `api` (porta 3002) e abrir `/pt-br`.

A mensagem de configuração no servidor também não mudou: o visitante cai no login sem aviso na tela, e o
aviso aparece no console do navegador quando alguma tela chama o `apiClient`.

## Plano de commits desta feature

1. `fix(design-system): clear the table page announcement after it is read`
   - `packages/design-system/components/ui/table.tsx`
   - `packages/design-system/__tests__/tablePagination.test.tsx`
2. `fix(auth): use the not-configured mode in development instead of a mock app`
   - `packages/auth/client.ts`
   - `packages/auth/__tests__/firebaseClient.test.ts`
3. O `apps/app/package.json` e as linhas dele no lock entram no commit único de dependências (commit 5 do
   plano consolidado), junto com as de `docs-and-manifest-hygiene`.
4. `fix(app): handle a missing NEXT_PUBLIC_API_URL in the client and the proxy`
   - `apps/app/shared/lib/client.ts`
   - `apps/app/__tests__/apiClientUrl.test.ts`
   - `apps/app/proxy.ts`
   - `apps/app/__tests__/proxy.test.ts`
5. `fix(web): answer 404 on the home page for a segment that is not a locale`
   - `apps/web/app/[locale]/(home)/page.tsx`
   - `apps/web/__tests__/localeSegment.test.ts`
6. `fix(web): serve locale segment icons without the locale redirect`
   - `apps/web/proxy.ts`
   - `apps/web/__tests__/proxyLocale.test.ts`
7. `docs: describe sign-in without Firebase config in SETUP`
   - `docs/SETUP.md`
8. `docs(features): small-runtime-fixes-2`
   - `docs/features/small-runtime-fixes-2/`

## Plano de commits consolidado da branch

Ordem: pacotes, dependências, `api`, `app`, `web`, docs, specs, artefatos. Não há commit de i18n: nenhuma
chave mudou. Os 47 caminhos do `git status --porcelain` (43 arquivos e as 4 pastas de feature, contando os dois da rodada 2) estão em
exatamente um commit, conferido com `diff` entre a saída do `git status` e a lista abaixo. Antes do primeiro, `git diff --cached --stat` tem de
sair vazio, e cada commit é conferido com `git show --stat --oneline HEAD`.

1. `fix(design-system): return focus and first Escape to the mobile sidebar sheet`
   - `packages/design-system/components/ui/sidebar.tsx`
2. `fix(design-system): clear the table page announcement after it is read`
   - `packages/design-system/components/ui/table.tsx`
   - `packages/design-system/__tests__/tablePagination.test.tsx`
3. `chore(auth): drop export of missing client-ui file`
   - `packages/auth/package.json`
4. `fix(auth): use the not-configured mode in development instead of a mock app`
   - `packages/auth/client.ts`
   - `packages/auth/__tests__/firebaseClient.test.ts`
5. `chore: declare dependencies used by shared, web and app`
   - `packages/shared/package.json`
   - `apps/web/package.json`
   - `apps/app/package.json`
   - `pnpm-lock.yaml`

   Corpo: "One commit for the three manifests because pnpm-lock.yaml carries all three importers.
   Splitting it would need a partial add and leave intermediate commits whose lockfile does not match
   their manifests."
6. `fix(api): purge email confirmation code when admin deletes a user`
   - `apps/api/app/(routes)/users/[id]/route.ts`
   - `apps/api/__tests__/usersAdminArchiveAccess.test.ts`
   - `apps/api/__tests__/mergedUserPayload.test.ts`
   - `apps/api/__tests__/organizationOwnerExitArchivedMember.test.ts`
   - `apps/api/__tests__/usersAdminAuditTrail.test.ts`
   - `apps/api/__tests__/usersAdminDeleteBilling.test.ts`
7. `fix(app): refresh confirm email status after send limit refusals`
   - `apps/app/app/[locale]/(authenticated)/confirm-email/(hooks)/useEmailVerificationCode.ts`
   - `apps/app/__tests__/useEmailVerificationCode.test.tsx`
   - `apps/app/__tests__/confirmEmailClient.test.tsx`
8. `fix(app): close the mobile sidebar on navigation and return focus from the unsaved changes dialog`
   - `apps/app/shared/providers/UnsavedChangesProvider.tsx`
   - `apps/app/shared/components/ui/Sidebar.tsx`
   - `apps/app/__tests__/sidebarMobileCloseOnNavigate.test.tsx`
   - `apps/app/__tests__/unsavedChangesGuard.test.tsx`
   - `apps/app/__tests__/unsavedDialogFocusOpener.test.tsx`
9. `fix(app): stop validating email provider keys in the app env`
   - `apps/app/env.ts`
   - `apps/app/.env.example`
   - `apps/app/__tests__/appEnvEmail.test.ts`
10. `fix(app): handle a missing NEXT_PUBLIC_API_URL in the client and the proxy`
    - `apps/app/shared/lib/client.ts`
    - `apps/app/__tests__/apiClientUrl.test.ts`
    - `apps/app/proxy.ts`
    - `apps/app/__tests__/proxy.test.ts`
11. `fix(web): answer 404 on the home page for a segment that is not a locale`
    - `apps/web/app/[locale]/(home)/page.tsx`
    - `apps/web/__tests__/localeSegment.test.ts`
12. `fix(web): serve locale segment icons without the locale redirect`
    - `apps/web/proxy.ts`
    - `apps/web/__tests__/proxyLocale.test.ts`
13. `docs: declare email confirmation code in ROPA`
    - `docs/ROPA.md`
14. `docs: document account data rights guard and recount guarded routes`
    - `docs/SECURITY.md`
    - `apps/api/CLAUDE.md`
15. `docs: point contact form docs to the support inbox`
    - `docs/FORKING.md`
16. `docs: describe sign-in without Firebase config in SETUP`
    - `docs/SETUP.md`
17. `docs(claude): write changelog line when sync archives a spec`
    - `.claude/skills/spec-audit/SKILL.md`
18. `docs(specs): audit backlog`
    - `specs/BACKLOG.md`
    - `specs/reference/AUDIT.md`
19. `docs(features): email-code-followups`
    - `docs/features/email-code-followups/`
20. `docs(features): app-shell-nav-and-focus`
    - `docs/features/app-shell-nav-and-focus/`
21. `docs(features): docs-and-manifest-hygiene`
    - `docs/features/docs-and-manifest-hygiene/`
22. `docs(features): small-runtime-fixes-2`
    - `docs/features/small-runtime-fixes-2/`

Dependência entre commits: o 5 vem antes do 10, porque o `client.ts` da app importa `axios`. Os prints de
`docs/features/**/test/e2e/` ficam fora pelo `.gitignore` e não precisam ser excluídos à mão.

Título de PR sugerido: `fix: cycle backlog 2026-12-01`.

### Commits realizados

(preenchido pelo orquestrador)
