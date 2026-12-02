# Revisão: api-url-missing-handling

## Branch

`fix/cycle-backlog-2026-12-02`, reutilizada. Foi criada nesta rodada a partir de `main` e já carrega o pacote
`account-erasure-purge-followups`; este pacote entra na mesma branch e na mesma PR.

Regex de `.claude/rules/git-commits.md`: `branch OK: fix/cycle-backlog-2026-12-02`.

## Escopo lido

`git diff` dos arquivos de `apps/app`, `apps/web`, `packages/internationalization`, `docs/SETUP.md`,
`pnpm-lock.yaml` e os arquivos novos (`apiUrl.ts` nas duas apps e quatro testes). Os arquivos do outro pacote
(`apps/api`, `docs/ROPA.md`, `specs/`) ficaram fora, exceto pela conferência abaixo.

### O `pnpm fix` do `/develop` reformatou o outro pacote?

Não. `git diff --stat` e `git diff -w --ignore-blank-lines --stat` dão a mesma contagem nos 8 arquivos de
`apps/api` e no `docs/ROPA.md` (209 inserções, 11 remoções), então não há hunk só de espaço. Os hunks de
`users/[id]/route.ts` e `email-verification/confirm/route.ts` trazem apenas o expurgo do segundo fator e do
código de confirmação, e os testes trazem apenas o `vi.mock` do repositório novo e os casos da feature deles.
Nenhum arquivo fora dos dois pacotes aparece modificado no `git status`.

## Revisão

### 🔴 Bloqueante

Nenhum.

### 🟡 Atenção

Nenhum.

### 🟢 Sugestão / nit

- `apps/app/app/api/auth/session/route.ts:15`: a guarda roda antes do `refuseForeignOrigin` de
  `sessionPOST`, então um `POST` de outra origem sem a URL recebe `503 API_NOT_CONFIGURED` em vez de
  `403 AUTH_FORBIDDEN_ORIGIN`. Nenhum cookie é gravado nos dois casos, então não há risco. Mantido.
- `packages/internationalization/translations/packages/shared/utils.ts:180`, `:405`, `:640`:
  `apiErrors.API_NOT_CONFIGURED` hoje não aparece na tela, porque o provider de `packages/auth` mostra
  `session.notEstablished` para qualquer recusa do `POST /api/auth/session` (`provider.tsx:499`). Foi a
  decisão da pergunta 2 do plano; a chave fica pronta para quem passar a mapear o código.
- `apps/app/shared/lib/apiUrl.ts` e `apps/web/shared/lib/apiUrl.ts` são cópias de uma função de uma linha.
  Cada app lê a própria env e tem o próprio `client.ts`, então mover para um pacote não paga o custo.

### ✅ OK

- A leitura de `process.env.NEXT_PUBLIC_API_URL` continua literal dentro de `configuredApiUrl()`, e o Next
  inlina a variável no bundle do cliente. String vazia conta como ausente (`||`), como a política do ciclo
  pede.
- `useSignedInRedirect.ts:73`: a guarda fica depois do `queryClient.isMutating() > 0`, então não disputa
  com o login iniciado no formulário. O `logout()` chama o `DELETE /api/auth/session`, que segue sem guarda.
- `apps/web/shared/lib/client.ts:9`: mesmo interceptor da app, mensagem única no console, código
  `ERR_API_URL_NOT_CONFIGURED`. Os consumidores do `apiClient` na landing são cadastro, contato,
  `clientLayout`/header (só mexem em header, sem requisição) e `planCatalog.ts`, que já sai cedo sem
  `env.NEXT_PUBLIC_API_URL`.
- `apps/web/env.ts`: `|| undefined` deixa o `planCatalog` com o mesmo comportamento para string vazia.
- `sign-up-form-client.tsx:129`: o aviso usa a marcação do aviso do contato (`contact-form-client.tsx:79-89`),
  com tokens (`text-muted-foreground`) e sem clicável novo. O botão Google e o link de login continuam.
- A prop `available` é obrigatória em `SignUpForm` e `SignUpFormClient`; os consumidores são
  `sign-up/page.tsx` e os testes da landing, e todos passam a prop (typecheck limpo).
- Copy nova nos três idiomas, sem string solta em JSX.
- Comentários novos (`route.ts:13-14`, `client.ts` da landing) explicam o porquê e não citam o fluxo.
- `axios` na `apps/web` usa a faixa da app e do SDK (`^1.21.1`); o lockfile ganha só a ligação do importer
  com a versão 1.21.1 que já existia.

### 👁 Verificar no `/test`

Nada disto se confirma lendo código. Prioridade na ordem.

1. A1, o corte da feature: com `NEXT_PUBLIC_API_URL=""` na `apps/app` e um usuário Firebase persistido, abrir
   `/pt-br/sign-in`. Medir na aba de rede que não há `GET /pt-br` repetido em 10 s, que há no máximo um
   `POST /api/auth/custom-token` por reload e que o formulário aparece.
2. A2: login pelo formulário da app com a URL vazia. Esperado `POST /api/auth/session` com `503` e corpo
   `{"error":{"code":"API_NOT_CONFIGURED"}}`, toast `session.notEstablished`, URL parada em `/sign-in`.
   Status rápido: `curl -i -X POST localhost:3000/api/auth/session -H 'Origin: http://localhost:3000' -H 'Content-Type: application/json' -d '{"idToken":"x"}'`.
3. B1: `pnpm --filter app build` e `pnpm --filter web build` com `NEXT_PUBLIC_API_URL=""`. Confere que a
   validação do `env.ts` e a pré-renderização de contato e cadastro não quebram.
4. W1: landing sem a URL, enviar o contato não é possível (aviso) e nenhuma XHR sai para a própria origem
   fora de `/api/auth/*`; a mensagem do interceptor aparece uma vez no console se algo chamar o `apiClient`.
5. W2: aviso do cadastro e do contato em pt-br, en e es, claro e escuro, 390 px e desktop. Ver o espaçamento
   entre o aviso e o botão Google (`space-y-7` do card), que ninguém viu renderizado.
6. A3 e W3: com a URL configurada, login, redirecionamento de quem já está logado, contato e cadastro como
   antes; `pnpm e2e` cobre o caminho feliz.

## Lacunas de teste

| lacuna (do handoff) | veredito |
|---------------------|----------|
| Provider de `packages/auth` recebendo o `503` e mostrando `notEstablished` | aberta; cobre o item 2 acima no navegador |
| Build com a env vazia | aberta; é o item 3 acima |

Não encontrei lacuna nova. Os caminhos novos (guarda do hook, `503` da rota, interceptor da landing,
`available` das duas páginas e o aviso do formulário) têm teste por leitura em
`useSignedInRedirect.test.tsx`, `authSessionRouteApiUrl.test.ts`, `apiClientUrl.test.ts`,
`contactPageAvailability.test.tsx`, `signUpPageAvailability.test.tsx` e `signUpFormUnavailable.test.tsx`.

## Correções aplicadas

Nenhuma. Não achei defeito que pedisse edição.

## Decisões em aberto

Nenhuma.

## Gates

| comando | resultado |
|---------|-----------|
| `pnpm check` | 1348 arquivos, "No fixes applied" |
| `pnpm --filter app --filter web typecheck` | os dois sem erro |
| `pnpm --filter @repo/internationalization test` | 7 arquivos, 67 testes, paridade incluída |

As suítes de `app` e `web` não foram rodadas aqui; o handoff registra 1733 e 378 testes verdes, e o `/test`
remede.

## Plano de commits

Vale só para este pacote, depois dos commits do `account-erasure-purge-followups`. Antes do primeiro commit,
`git diff --cached --stat` tem de sair vazio.

O commit de i18n vem antes dos da landing porque `sign-up-form-client.tsx` lê
`dictionary.apps.web.pages.signUp.unavailable`, e a landing não passaria no typecheck sem as chaves. A app
não depende das chaves para compilar.

1. `fix(app): sign the client out on sign-in when the API URL is missing`
   - `apps/app/shared/lib/apiUrl.ts`
   - `apps/app/shared/lib/client.ts`
   - `apps/app/shared/hooks/useSignedInRedirect.ts`
   - `apps/app/__tests__/useSignedInRedirect.test.tsx`
   - `apps/app/__tests__/authFormsPersistedSessionRedirect.test.tsx`
2. `fix(app): refuse the session cookie with API_NOT_CONFIGURED when the API URL is missing`
   - `apps/app/app/api/auth/session/route.ts`
   - `apps/app/__tests__/authSessionRouteApiUrl.test.ts`
3. `feat(internationalization): add sign-up unavailable copy and API_NOT_CONFIGURED error`
   - `packages/internationalization/translations/apps/web/pages/signUp/index.ts`
   - `packages/internationalization/translations/packages/shared/utils.ts`
4. `fix(web): fail API calls locally when the API URL is missing`
   - `apps/web/shared/lib/apiUrl.ts`
   - `apps/web/shared/lib/client.ts`
   - `apps/web/env.ts`
   - `apps/web/package.json`
   - `pnpm-lock.yaml`
   - `apps/web/__tests__/apiClientUrl.test.ts`
5. `fix(web): show contact and email sign-up as unavailable without the API URL`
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
6. `docs: describe the app and landing behavior without NEXT_PUBLIC_API_URL`
   - `docs/SETUP.md`
7. `docs(features): api-url-missing-handling`
   - `docs/features/api-url-missing-handling/` (varrida por segredo: nada encontrado)

Título de PR da rodada: `fix: cycle backlog 2026-12-02`.

Commits realizados: (preenchido pelo orquestrador)
