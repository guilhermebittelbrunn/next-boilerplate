# Plano: login com GitHub e Microsoft, ligados por configuração

- **Spec:** [`spec.md`](../spec.md) (status `deferred`; tirada do adiamento pelo pedido do usuário nesta rodada, sem mudar o status)
- **Rodada:** `/cycle` autônomo, 2026-11-28, branch `feat/cycle-remaining-specs`
- **Depende de:** `linked-sign-in-methods` (entregue, PR #48)
- **Próxima na fila e que disputa os mesmos arquivos:** `account-security-mfa` (`packages/auth/client.ts`, `provider.tsx`, `SignInForm.tsx`)

## Resumo da decisão central

Hoje o login com Google acontece duas vezes. O popup assina o cliente Firebase, e depois a app manda o ID token **do Google** para `POST /auth/sign-in/google`, que refaz o login no Identity Toolkit com `providerId=google.com` fixo (`apps/api/(shared)/lib/firebase-identity-toolkit.ts:200-221`). Generalizar esse caminho para o GitHub esbarra no que a spec já aponta: o GitHub devolve access token, e o emulador não aceita esse token no `signInWithIdp`.

O plano troca a prova que a API recebe. Em vez do token do provedor, a app manda o **ID token do Firebase** que o popup já produziu. A API verifica esse token com o Admin SDK (`getIdTokenSession`, `packages/auth/server.ts:189-211`, que também recusa conta desativada e token anterior à revogação) e lê dele dois claims que o Firebase assina: `firebase.sign_in_provider` e `auth_time`. O provedor precisa estar ligado na configuração da API e o login precisa ser recente. O repo já faz exatamente essa leitura em `isRecentGoogleSignIn` (`apps/api/(shared)/lib/recent-google-sign-in.ts:13-30`), usada para confirmar identidade antes de definir senha.

Consequências:

- Um único caminho serve Google, GitHub e Microsoft. O Google passa a ser um caso do mesmo mecanismo, com o mesmo popup, o mesmo toast e o mesmo destino.
- O `/test` consegue provar o GitHub no emulador: o popup do emulador simula qualquer provedor federado (o Google já é testado assim, ver `docs/features/app-auth-forms/test/report.md:59`), e o token que sai dele é um ID token do Firebase com `sign_in_provider=github.com`, aceito pelo Admin SDK apontado para o emulador.
- O `signInWithIdp` com Google some da API. A rota `POST /auth/sign-in/google` é substituída por `POST /auth/sign-in/provider`.
- Toda entrada de login social passa por uma função só, `signInWithProvider(providerId)` em `packages/auth/client.ts`. É ali que o `account-security-mfa` vai capturar o `auth/multi-factor-auth-required` do popup.

---

# Etapa 1. Análise

## 1. Contexto

**Em uma frase:** o fork liga GitHub e Microsoft por variável de ambiente da API; cada provedor ligado ganha botão no login e no cadastro da `apps/app` e na aba Segurança da conta, e o Google passa a usar o mesmo mecanismo sem mudança visível.

**Objetivos (corte de MVP da spec, adotado sem alteração):**

1. GitHub e Microsoft, cada um com configuração própria. Ligado: botão no login e no cadastro da app, com texto nos 3 idiomas. Desligado: sem botão, e a API recusa a troca por sessão com esse provedor.
2. Entrar por um provedor cria a conta (perfil e onboarding) ou entra na existente, com a mesma sessão dos outros métodos.
3. E-mail já usado por outro método: a tela explica com mensagem traduzida e orienta a entrar pelo método existente e vincular o provedor na aba Segurança. Nenhuma conta duplicada nasce desse caso (com a configuração padrão do Firebase, uma conta por e-mail).
4. A lista de métodos de login mostra os provedores novos e permite vincular e desvincular.
5. O fluxo do Google vira um caso do mesmo mecanismo, sem mudar o que o usuário vê.

**Acréscimo por defeito no caminho (registrado em "Perguntas em aberto", item 3):** uma conta criada só pelo GitHub não consegue definir senha hoje, porque a confirmação de identidade só aceita Google (`useSignInMethodMutations.tsx:35`, `password/set/route.ts:58-63`). Os textos da conta também dizem "entra pelo Google" para qualquer conta sem senha. O plano generaliza a reautenticação para o provedor social vinculado e põe `{provider}` nesses textos. Para quem entra pelo Google, o texto continua igual.

**Fora de escopo (da spec, mantido):** Apple; Facebook e X; SAML/OIDC empresarial; botões na `apps/web`. Também fica fora: tenant fixo da Microsoft (o padrão aceita contas pessoais e de trabalho), escopos extras do GitHub, flag para desligar o Google.

**Apps impactados:** `packages/auth`, `packages/sdk`, `apps/api`, `apps/app`, `packages/internationalization`, docs (`FORKING.md`, `SETUP.md`, `PRE-PRODUCTION.md`, `SECURITY.md`, `SUBPROCESSORS.md`). `apps/web`: só indireto, porque o `AuthProvider.signInWithGoogle` (`packages/auth/provider.tsx:447-452`, usado em `apps/web/app/[locale]/sign-in/components/sign-in-form-client.tsx:31`) passa a chamar `signInWithProvider("google.com")` por baixo, sem mudar comportamento.

**Área do painel:** telas não autenticadas (login, cadastro) e a aba Segurança da conta, no painel comum.

**Modo de produto:** igual em `subscription` e `simple`. No `simple` o painel é admin-only, mas o login da app continua existindo para o admin; nada muda.

**Assinatura/plano:** não depende.

**Dependências externas:** Firebase Auth (provedores GitHub e Microsoft no console). Nenhuma dependência npm nova: `GithubAuthProvider` e `OAuthProvider` vêm do `firebase/auth` que já está instalado (`packages/auth/package.json`), e os ícones vêm do `react-icons` 5.5.0 já presente em `apps/app/package.json:34`. Nenhum serviço pago: o Firebase oferece os dois provedores no plano gratuito (spec, "Evidência de mercado").

**Genérico ou específico:** genérico. A lista de provedores e a criação do `AuthProvider` do Firebase ficam em `packages/auth` (pacote de integração); a decisão de quais estão ligados fica na env da `apps/api`.

### 1.1 Fontes

Lidas: a spec, `.claude/cycle-policy.md`, `specs/reference/AUDIT.md:93` (o emulador simula provedores federados) e o código citado abaixo. Não há link externo novo a seguir; as fontes de mercado da spec foram lidas pelo `/spec` em 2026-10-16. Referências não lidas: nenhuma.

## 2. Dados (Firestore)

Nenhuma coleção ou campo novo. O perfil nasce pelo caminho que já existe, `getMergedUserByUid` → `findOrCreateProfile` → `createDefaultUserProfile` (`apps/api/(shared)/lib/user-merge.ts:16-62`), que já trata perfil arquivado (`:39-55`). Os provedores vinculados vivem no Firebase Auth (`UserRecord.providerData`), não no Firestore. Regras, índices e backfill: N/A.

## 3. Contrato `@repo/sdk`

Arquivo: `packages/sdk/src/actions/auth/action.ts`.

- Sai: `GoogleSignInRequest`, `GoogleSignInSession`, `GoogleSignInResponse` (`:36-50`) e `signInWithGoogle` (`:149-162`).
- Entra:
  - `SocialSignInRequest = { idToken: string }`, o ID token do Firebase.
  - `SocialSignInResponse = { user: AuthMePayload | null }`. A sessão (ID token) é a do próprio cliente; a API não emite outra.
  - `SignInProvidersAvailability = { providers: string[] }`.
  - `signInWithProvider(body)` → `POST /auth/sign-in/provider`.
  - `signInProviders()` → `GET /auth/sign-in/provider`, no molde de `emailLinkSignInAvailability` (`:179-188`).
- Contexto: as duas ações são públicas (sem guard), como as demais de `/auth/sign-in`.
- Quem quebra: só `apps/app/shared/lib/googleSignInApi.ts:73` chama `authApi.signInWithGoogle`. Os testes que mockam o SDK ou esse módulo mudam junto (lista na §7).

## 4. API (`apps/api`)

### 4.1 Rota

`apps/api/app/(routes)/auth/sign-in/provider/route.ts`, substituindo `auth/sign-in/google/route.ts`:

| Método | O que faz | Guard |
|--------|-----------|-------|
| `GET` | Responde `{ data: { providers } }` com os provedores sociais ligados (sempre inclui `google.com`). `export const dynamic = "force-dynamic"`, como em `auth/sign-in/email-link/route.ts:5`. | nenhum |
| `POST` | Recebe `{ idToken }`, verifica, aplica as regras abaixo, devolve `{ user }`. | nenhum (a prova é o token) |

Regras do `POST`, nesta ordem:

1. `parseRequestJson` + `parseSocialSignIn` (Zod). Corpo inválido → `400 VALIDATION_FAILED`.
2. `getIdTokenSession(idToken)` (`packages/auth/server.ts:189`). Token inválido, expirado, de conta desativada ou anterior à revogação → `400 AUTH_INVALID_TOKEN`. É 400 e não 401 de propósito: o SDK trata todo 401 como fim de sessão (`packages/sdk/src/client/base.ts:85`), e a rota de senha já faz a mesma escolha pelo mesmo motivo (`password/set/route.ts:56-57`).
3. `claims.firebase.sign_in_provider` precisa estar em `SOCIAL_PROVIDER_IDS`. `password`, `custom` (o bootstrap da sessão compartilhada) e `emailLink` → `400 AUTH_INVALID_TOKEN`.
4. O provedor precisa estar ligado. Desligado → `404 AUTH_SIGN_IN_PROVIDER_DISABLED`, no molde de `AUTH_EMAIL_LINK_DISABLED` (`email-link/request/route.ts:47-52`). A recusa só depende da configuração do fork, então não revela nada sobre a conta.
5. `auth_time` com no máximo 300 s (`RECENT_SIGN_IN_MAX_AGE_SECONDS`, `recent-google-sign-in.ts:5`). Mais velho → `400 AUTH_INVALID_TOKEN`. Isso impede que um ID token antigo, de uma sessão que já existia, seja apresentado como login novo.
6. `getMergedUserByUid(uid)`; `null` (perfil arquivado) → `404 USERS_NOT_FOUND`, como hoje (`google/route.ts:49-55`).
7. `200 { user: toSessionUser(user) }`.

Limite honesto da recusa do passo 4: o popup assina o cliente e cria a conta no Firebase Auth antes de a API ser chamada. Se o provedor estiver ligado no console do Firebase e desligado na env da API, a conta Auth nasce sem perfil e a app desloga o cliente (`googleSignInApi.ts:46-53`, comportamento que fica). O bloqueio de verdade é não ligar o provedor no console. Isso vai no `FORKING.md`.

**Rate limit:** em `apps/api/proxy.ts:82`, `"/auth/sign-in/google"` vira `"/auth/sign-in/provider"` e entra em `STRICT_RATE_LIMITED_METHODS` (`:106-109`) com `["POST"]`, para o `GET` de disponibilidade ficar no orçamento padrão. CORS: nenhum header novo.

### 4.2 Validação

Em `apps/api/(shared)/validation/auth.schema.ts`: `googleSignInSchema` (`:47-53`) e `parseGoogleSignIn` (`:136`) viram `socialSignInSchema = z.object({ idToken: z.string().min(1).max(ID_TOKEN_MAX) })` e `parseSocialSignIn`. `GOOGLE_ID_TOKEN_MAX` (`:13`) vira `ID_TOKEN_MAX`, mesmo valor (4096). `requestUri` deixa de existir, porque só servia ao `signInWithIdp`.

### 4.3 Configuração dos provedores

- `apps/api/env.ts`: `GITHUB_SIGN_IN_ENABLED` e `MICROSOFT_SIGN_IN_ENABLED`, ambos `z.string().optional()` no `server`, e no `runtimeEnv` com `process.env.X || undefined`, igual a `EMAIL_LINK_SIGN_IN_ENABLED` (`:30`, `:57-58`). Só `"true"` liga; vazio e ausente desligam.
- Novo `apps/api/(shared)/lib/social-sign-in.ts`: `isSocialProviderEnabled(providerId)` e `enabledSocialProviderIds()`. Google sempre ligado.
- `apps/api/(shared)/lib/auth-providers.ts`: passa a reexportar `GOOGLE_PROVIDER_ID` e a lista de `@repo/auth/providers`, e ganha `socialProviderIdsOf(user)` (os provedores sociais vinculados, na ordem de `SOCIAL_PROVIDER_IDS`).

### 4.4 Reautenticação para definir senha

`recent-google-sign-in.ts` vira `recent-social-sign-in.ts`, com `isRecentSocialSignIn(token, uid, allowedProviderIds, nowMs?)`. A rota `account/password/set/route.ts:58-63` passa `socialProviderIdsOf(ctx.user)`. Assim, quem só tem GitHub prova identidade pelo GitHub. Nenhuma outra regra da rota muda.

### 4.5 Código removido

- `identitySignInWithGoogleIdToken` e `parseIdpResponse` (`firebase-identity-toolkit.ts:172-221`) e o tipo `IdpSuccess`, se nada mais usar (o `/develop` confere com `rg`).
- `apps/api/app/(routes)/auth/sign-in/google/` inteira.

### 4.6 Erros

| `error.code` | Status | Quando | Novo? |
|--------------|--------|--------|-------|
| `VALIDATION_FAILED` | 400 | corpo inválido | não |
| `AUTH_INVALID_TOKEN` | 400 | token inválido, expirado, de conta desativada, revogado, de provedor não social ou com login mais velho que 300 s | não (o status 400 é novo para esse código nesta rota) |
| `AUTH_SIGN_IN_PROVIDER_DISABLED` | 404 | provedor social desligado na env | **sim** |
| `USERS_NOT_FOUND` | 404 | perfil arquivado | não |
| `ACCOUNT_REAUTH_INVALID` | 400 | definir senha sem login recente por um provedor vinculado | não |

`AUTH_SIGN_IN_PROVIDER_DISABLED` entra em `apiErrors` nos 3 idiomas (`packages/internationalization/translations/packages/shared/utils.ts`, ao lado de `AUTH_EMAIL_LINK_DISABLED`, `:132`, `:331`, `:540`).

## 5. Front-end (`apps/app`)

### 5.1 Ponto único de login social (`packages/auth`)

- Novo `packages/auth/providers.ts`, sem dependência do SDK do Firebase (a API importa): `GOOGLE_PROVIDER_ID = "google.com"`, `GITHUB_PROVIDER_ID = "github.com"`, `MICROSOFT_PROVIDER_ID = "microsoft.com"`, `SOCIAL_PROVIDER_IDS` (nessa ordem), tipo `SocialProviderId`, `isSocialProviderId`. Export `"./providers"` no `packages/auth/package.json`.
- `packages/auth/client.ts`:
  - `createFederatedProvider(id)`: Google → `GoogleAuthProvider`; GitHub → `GithubAuthProvider`; Microsoft → `new OAuthProvider("microsoft.com")`.
  - `signInWithProvider(id)` → `signInWithPopup(auth, createFederatedProvider(id))`. É a única chamada de popup de login do repo.
  - `signInWithGoogle = () => signInWithProvider(GOOGLE_PROVIDER_ID)` fica, porque a `apps/web` usa pelo `AuthProvider`.
  - `linkGoogle` → `linkProvider(id)`; `reauthenticateWithGoogle` → `reauthenticateWithProvider(id)`. Os comentários de `:251-262` são reescritos para o caso geral.
- `packages/auth/provider.tsx`: nenhuma mutation nova. A `apps/app` não usa o `signInWithGoogle` do contexto (usa o fluxo pela API), e a `apps/web` está fora do corte.

### 5.2 Fluxo da app

- `apps/app/shared/lib/googleSignInApi.ts` vira `socialSignInApi.ts`, com `signInWithProviderViaApi(providerId, { onAccountCreated })`:
  1. `signInWithProvider(providerId)` (de `@repo/auth/client`) em vez do `GoogleAuthProvider` local (`:36-38`), que é a duplicação de hoje.
  2. `isNewAccount(result)` → `onAccountCreated()`, como hoje (`:40-44`).
  3. `idToken = await result.user.getIdToken()`; `apiClient.authApi.signInWithProvider({ idToken })`.
  4. `POST /api/auth/session` com esse `idToken` e `apiClient.setAuthorizationHeader(idToken)`, como hoje (`:82-96`).
  5. Qualquer falha depois do popup → `signOut(auth)` e relança, como hoje (`:46-53`).
  - Retorno: `{ idToken, user }`. Os chamadores trocam `result.session.idToken` por `result.idToken`.
- `apps/app/shared/lib/signInMethods.ts`: `GOOGLE_PROVIDER_ID` passa a vir de `@repo/auth/providers`. Ganha `firstLinkedSocialProvider(account)`.
- `apps/app/shared/hooks/useSignInProviders.ts` (novo, no molde de `useEmailLinkSignIn.ts:12-23`): `fetchSignInProviders` + `useSignInProviders` com `staleTime` de 5 min e `retry: false`. Chave `queryKeys.auth.signInProviders()` em `apps/app/shared/lib/queryKeys.ts:17-21`.
- `apps/app/shared/components/auth/SocialSignInButtons.tsx` (novo; o nome final da pasta segue o vizinho mais próximo, `app/[locale]/(unauthenticated)/components/`): recebe `onSelect(providerId)`, `pendingProvider`, `disabled` e os rótulos. Renderiza o Google sempre, primeiro, e GitHub e Microsoft quando estão em `providers`. Ícones: `FcGoogle` (como hoje), `FaGithub` e `FaMicrosoft` de `react-icons/fa`, com `aria-hidden`. Botões `variant="outline"`, `size="lg"`, largura cheia, iguais ao do Google hoje (`SignInForm.tsx:154-165`).
- `SignInForm.tsx` e `SignUpFormClient.tsx`: a `useMutation` do Google (`SignInForm.tsx:53-70`, `SignUpFormClient.tsx:52-58`) recebe o `providerId` como variável; `trackEvent(signUp, { method })` com `method` = `google`, `github` ou `microsoft`. O botão do Google é trocado pelo `SocialSignInButtons`. O spinner fica só no botão clicado (`mutation.variables === providerId`), e todos ficam desabilitados enquanto qualquer login está pendente.
- Enquanto a disponibilidade carrega, ou se a consulta falhar, só o Google aparece. É o estado de hoje, o mesmo modo degradado do link por e-mail (`SignInForm.tsx:166`).

### 5.3 Aba Segurança

- `AccountSignInMethodsPanel.tsx`:
  - `KNOWN_PROVIDER_IDS` (`:27`) vira `[PASSWORD, ...providers ligados]`, com os ligados vindos de `useSignInProviders` e Google sempre presente. Provedor vinculado mas desligado continua aparecendo pelo `providerData` (`:83-90`) e pode ser desvinculado.
  - `labelOf` (`:55-63`) usa `methods.github` e `methods.microsoft`.
  - `warningOf`: Google mantém `googleWarning`; GitHub e Microsoft usam `otherWarning` (`:64-73`).
  - O botão de vincular (`:202-215`) aparece para todo provedor social não vinculado da lista, com `linkProvider.replace("{provider}", label)`.
- `useSignInMethodMutations.tsx`:
  - `linkGoogleMutation` vira `linkProviderMutation`, com `mutationFn(providerId)` → `linkProvider(providerId)` + `confirmSignInMethodLinked({ providerId })`. A rota de confirmação já aceita qualquer provedor (`account/sign-in-methods/linked/route.ts:38-43`).
  - `setPasswordMutation` usa `reauthenticateWithProvider(firstLinkedSocialProvider(account))`. O hook passa a receber `account`.
  - O toast `signInMethodLinked` recebe o rótulo do provedor.
- Textos com `{provider}`: `AccountProfileForm.tsx:186` (`emailChange.unsupported`), `AccountPrivacyPanel.tsx:125` (`unsupportedDescription`), `AccountPasswordSetForm.tsx:59` e o botão de salvar (`setPassword.description`, `setPassword.save`). O rótulo vem de `firstLinkedSocialProvider(account)`; sem provedor social, cai no Google, que é o texto de hoje.

### 5.4 i18n

Árvore na §10.6. Nenhuma string solta: rótulos dos botões, nomes dos métodos e a mensagem de conta existente vêm do dicionário.

## 6. Autorização e segurança

- A prova aceita pela API é um ID token do Firebase verificado no servidor, de login recente, por provedor social ligado. A UI esconder o botão não é a proteção; a API recusa com `AUTH_SIGN_IN_PROVIDER_DISABLED`.
- O `sign_in_provider` é um claim assinado pelo Firebase; o corpo não carrega `providerId`, então o cliente não tem como declarar outro provedor.
- Replay: um ID token roubado e ainda válido já dá acesso por qualquer rota com guard. Esta rota só acrescenta a criação do perfil, que qualquer rota autenticada também faz pelo `getMergedUserByUid`. A janela de 300 s reduz ainda mais.
- Impersonação: N/A no login. Na aba Segurança, o botão de vincular já fica desabilitado sob impersonação (`AccountSignInMethodsPanel.tsx:53`) e a rota de confirmação recusa com `AUTH_REQUEST_IMPERSONATION_FORBIDDEN` (`linked/route.ts:20-25`). Nada muda.
- Mesmo e-mail em dois provedores: com "uma conta por e-mail" (padrão do Firebase), o popup do GitHub ou da Microsoft falha no cliente com `auth/account-exists-with-different-credential`. O plano traduz esse código em `packages.auth.provider.firebase.error` (`packages/internationalization/translations/packages/auth/index.ts:14-39` e equivalentes), que o `FormattedError.firebaseAuthMessage` já consulta (`packages/shared/utils/helpers/formattedError.ts`). O Google continua com o comportamento de provedor confiável descrito em `docs/FORKING.md:227-234`.
- E-mail não verificado: o GitHub e a Microsoft podem chegar com `emailVerified=false`. O perfil usa o que o `UserRecord` traz (`mergeAuthAndFirestore`), e o banner de e-mail não verificado continua valendo. O `/test` mede o valor no emulador.
- CSP: o popup do GitHub e da Microsoft passa pelo handler do `authDomain` do Firebase, como o do Google. `packages/security/middleware.ts:14-15` libera `apis.google.com` para o script do popup; o `/test` confirma que o popup abre sem violação de CSP no console.
- Dado sensível: o token não vai para log nem para a resposta.

## 7. Testes (Vitest)

| Teste | Nível | O que prova |
|-------|-------|-------------|
| `apps/api/__tests__/authSignInProviderRoute.test.ts` (substitui `authSignInGoogleRoute.test.ts`, `authSignInGoogleToolkit.test.ts` e o `POST` de `googleSignInProfile.test.ts`) | rota, com `vi.mock` de `@repo/auth/server` (`getIdTokenSession`) e de `user-merge` | corpo inválido 400; token nulo 400 `AUTH_INVALID_TOKEN`; `sign_in_provider` `password` e `custom` 400; GitHub desligado 404 `AUTH_SIGN_IN_PROVIDER_DISABLED`; ligado com `""` continua desligado; `auth_time` de 301 s 400; Google sempre aceito; perfil arquivado 404 `USERS_NOT_FOUND`; caminho feliz 200 `{ user }` sem token na resposta |
| `apps/api/__tests__/authSignInProvidersAvailability.test.ts` | rota | `GET` sem env → `["google.com"]`; com as duas → as três, na ordem; `"TRUE "` liga (mesmo `trim().toLowerCase()` do link por e-mail) |
| `googleSignInProfile.test.ts` | rota | migra para a rota nova; o que prova (criação de perfil, notificação, auditoria) não muda |
| `recentGoogleSignIn.test.ts` → `recentSocialSignIn.test.ts` | unit | aceita o provedor da lista; recusa provedor fora dela; mantém os casos de idade |
| `accountPasswordSetRoute.test.ts` | rota | conta só com GitHub e token recente do GitHub → 200; token recente do Google numa conta só com GitHub → 400 `ACCOUNT_REAUTH_INVALID` |
| `corsOrigin.test.ts:439`, `:823` | rota | caminho renomeado |
| `packages/auth/__tests__/socialProvider.test.ts` (novo) | unit, `vi.mock("firebase/auth")` | `createFederatedProvider` devolve o tipo certo para cada id; `signInWithProvider` chama `signInWithPopup` com ele |
| `packages/auth/__tests__/googleAccountLinking.test.ts` | unit | migra para `linkProvider` / `reauthenticateWithProvider` |
| `apps/app/__tests__/googleSignInApi.test.ts` e `googleSignInApiUrlLocale.test.tsx` → `socialSignInApi*.test.ts` | unit | manda o ID token do Firebase (não o do provedor); desloga o cliente quando a API recusa; `onAccountCreated` antes da troca |
| `apps/app/__tests__/socialSignInButtons.test.tsx` (novo) | componente | só Google sem dados ou com erro; os três com a lista completa; spinner só no clicado; todos desabilitados durante o pendente; rótulos dos 3 idiomas |
| `signInFormAuthHeader`, `signUpFormApi`, `signUpFormSubmitLock`, `signUpAnalytics`, `authFormsPersistedSessionRedirect`, `postLoginFullPageNavigation`, `signInEnterResubmit`, `signInEmailLinkEntry` | componente | trocam o mock de `@/shared/lib/googleSignInApi` pelo novo módulo; `signUpAnalytics` cobre `method: "github"` |
| `accountSignInMethodsPanel.test.tsx`, `useSignInMethodMutations.test.tsx` | componente/hook | linha de GitHub com botão de vincular quando ligado; sem linha quando desligado e não vinculado; linha com desvincular quando vinculado e desligado; `linkProvider("github.com")` + confirmação com o id certo |
| `packages/internationalization` parity | unit | chaves novas nos 3 idiomas |

Nenhum teste novo contra emulador no Vitest. O que só o emulador provaria (o claim `sign_in_provider=github.com` real e o `auth/account-exists-with-different-credential`) fica com o `/test`, que já sobe o emulador para dirigir o navegador.

## 8. O que o `/test` vai percorrer

Ambiente: emulador (`pnpm --filter e2e` ou o `dev` com emulador, como em `app-auth-forms`), `GITHUB_SIGN_IN_ENABLED="true"` e `MICROSOFT_SIGN_IN_ENABLED="true"` no `.env.local` da `apps/api` para os fluxos ligados, e vazias para o modo degradado. Contas de QA com prefixo `qa-social-sign-in-*@example.com`.

| # | Fluxo | Como produzir | Esperado |
|---|-------|---------------|----------|
| F1 | Modo degradado | env vazias | `/pt-br/sign-in` e `/pt-br/sign-up` com só o botão do Google; `GET /auth/sign-in/provider` → `["google.com"]` |
| F2 | Cadastro novo pelo GitHub | ligado; "Continuar com GitHub"; no popup do emulador, "Add new account" com `qa-social-sign-in-github@example.com` | onboarding por carga completa, depois painel; toast de sucesso; aba Segurança lista GitHub vinculado com o e-mail |
| F3 | Microsoft | idem com `qa-social-sign-in-microsoft@example.com` | idem |
| F4 | Google sem mudança | conta Google nova pelo popup | mesmo destino e mesmo toast de antes; nenhum `POST /auth/sign-in/google` na rede, um `POST /auth/sign-in/provider` 200 |
| F5 | E-mail já usado | conta de seed com senha; GitHub com o mesmo e-mail no popup | toast traduzido de conta existente; continua no login; nenhuma conta nova no emulador (conferir em `http://127.0.0.1:4000/auth`). Se o emulador não reproduzir o erro, o critério vira 🔒 com o motivo |
| F6 | Provedor desligado na API, popup concluído | GitHub ligado na sessão do navegador e desligado na API (reiniciar a API sem a env com a tela aberta, ou forçar o `POST` com `curl` usando o ID token do F2) | `404 AUTH_SIGN_IN_PROVIDER_DISABLED`, toast traduzido, cliente deslogado, formulário de volta |
| F7 | Vincular e desvincular | conta de senha, aba Segurança | linhas GitHub e Microsoft "Não vinculado" com botão; vincular abre popup e vira "Vinculado"; desvincular pede confirmação com `otherWarning` |
| F8 | Definir senha numa conta só GitHub | conta do F2 | o texto diz "GitHub"; "Confirmar com o GitHub e definir senha" abre o popup do GitHub; senha definida |
| F9 | Visual | F1 e F2 | light, dark e mobile (375 px), pt-br/en/es; três botões empilhados sem quebra de rótulo; foco visível; gate de 6 perguntas do `docs/DESIGN.md` |

Não observável sem infra externa (vira 🔒): o login real no GitHub e na Microsoft com app OAuth de produção, e o comportamento de `emailVerified` em cada provedor real.

## 9. Critérios de aceite

Gerados pelo `/test` no formato §9.1, a partir dos fluxos F1 a F9 e da tabela de erros da §4.6. Pontos que precisam estar lá: o modo degradado com env vazia `""`; o 404 com código exato; o duplo clique (um popup só); a troca de idioma com os botões visíveis; e a não criação de conta duplicada.

---

# Etapa 2. Blueprint técnico

## 10.1 Contrato

```ts
// packages/auth/providers.ts
export const GOOGLE_PROVIDER_ID = "google.com";
export const GITHUB_PROVIDER_ID = "github.com";
export const MICROSOFT_PROVIDER_ID = "microsoft.com";
export const SOCIAL_PROVIDER_IDS = [
    GOOGLE_PROVIDER_ID,
    GITHUB_PROVIDER_ID,
    MICROSOFT_PROVIDER_ID,
] as const;
export type SocialProviderId = (typeof SOCIAL_PROVIDER_IDS)[number];
export const isSocialProviderId = (value: unknown): value is SocialProviderId =>
    typeof value === "string" &&
    (SOCIAL_PROVIDER_IDS as readonly string[]).includes(value);
```

```ts
// packages/sdk/src/actions/auth/action.ts
export type SocialSignInRequest = { idToken: string };
export type SocialSignInResponse = { user: AuthMePayload | null };
export type SignInProvidersAvailability = { providers: string[] };

async signInWithProvider(body: SocialSignInRequest): Promise<SocialSignInResponse> {
    const { data } = await this.client.request<SocialSignInResponse>({
        url: "/auth/sign-in/provider", method: "POST", data: body,
    });
    return data;
}

async signInProviders(): Promise<SignInProvidersAvailability> {
    const { data } = await this.client.request<Response<SignInProvidersAvailability>>({
        url: "/auth/sign-in/provider", method: "GET",
    });
    return data.data;
}
```

O `POST` mantém a forma sem envelope `data` que a rota do Google usa hoje (`google/route.ts:57-64`), para não mudar o padrão de resposta das rotas de login.

## 10.2 Rota

```ts
// apps/api/app/(routes)/auth/sign-in/provider/route.ts
export const dynamic = "force-dynamic";

export function GET() {
    return Response.json({ data: { providers: enabledSocialProviderIds() } });
}

export async function POST(req: Request) {
    const body = await parseRequestJson(req);
    if (!body.ok) return body.response;
    const parsed = parseSocialSignIn(body.value);
    if (!parsed.ok) return parsed.response;

    const session = await getIdTokenSession(parsed.value.idToken);
    const providerId = session?.decoded.firebase?.sign_in_provider;
    if (!(session && isSocialProviderId(providerId))) {
        return errorResponse("AUTH_INVALID_TOKEN", HTTP_STATUS.BAD_REQUEST);
    }
    if (!isSocialProviderEnabled(providerId)) {
        return errorResponse("AUTH_SIGN_IN_PROVIDER_DISABLED", HTTP_STATUS.NOT_FOUND);
    }
    if (!isRecentAuthTime(session.decoded.auth_time)) {
        return errorResponse("AUTH_INVALID_TOKEN", HTTP_STATUS.BAD_REQUEST);
    }

    const user = await getMergedUserByUid(session.user.uid);
    if (!user) {
        return errorResponse("USERS_NOT_FOUND", HTTP_STATUS.NOT_FOUND);
    }
    return Response.json({ user: toSessionUser(user) });
}
```

`isRecentAuthTime` sai de `recent-social-sign-in.ts`, para a rota de senha e esta usarem a mesma conta de idade.

Exemplo:

```http
POST /auth/sign-in/provider
{ "idToken": "eyJhbGciOi..." }

200 { "user": { "id": "...", "email": "qa-social-sign-in-github@example.com", "type": "COMMON", ... } }
404 { "error": { "code": "AUTH_SIGN_IN_PROVIDER_DISABLED" } }

GET /auth/sign-in/provider
200 { "data": { "providers": ["google.com", "github.com"] } }
```

## 10.3 Configuração

```ts
// apps/api/(shared)/lib/social-sign-in.ts
const isOn = (value: string | undefined) => value?.trim().toLowerCase() === "true";

const ENABLED_BY_PROVIDER: Record<SocialProviderId, () => boolean> = {
    [GOOGLE_PROVIDER_ID]: () => true,
    [GITHUB_PROVIDER_ID]: () => isOn(env.GITHUB_SIGN_IN_ENABLED),
    [MICROSOFT_PROVIDER_ID]: () => isOn(env.MICROSOFT_SIGN_IN_ENABLED),
};

export const isSocialProviderEnabled = (id: SocialProviderId) => ENABLED_BY_PROVIDER[id]();
export const enabledSocialProviderIds = () => SOCIAL_PROVIDER_IDS.filter(isSocialProviderEnabled);
```

```diff
 // apps/api/env.ts (server)
+        // "true" turns on sign-in with GitHub. Anything else, empty included, keeps it off.
+        GITHUB_SIGN_IN_ENABLED: z.string().optional(),
+        MICROSOFT_SIGN_IN_ENABLED: z.string().optional(),
 // runtimeEnv
+        GITHUB_SIGN_IN_ENABLED: process.env.GITHUB_SIGN_IN_ENABLED || undefined,
+        MICROSOFT_SIGN_IN_ENABLED: process.env.MICROSOFT_SIGN_IN_ENABLED || undefined,
```

```diff
 # apps/api/.env.example (ao lado de EMAIL_LINK_SIGN_IN_ENABLED, :58)
+GITHUB_SIGN_IN_ENABLED=""
+MICROSOFT_SIGN_IN_ENABLED=""
```

`apps/api/.env.example` já está modificado no working tree pela `observability-logging`; o `/develop` acrescenta as linhas sem tocar nas dela.

## 10.4 Cliente

```ts
// packages/auth/client.ts
const createFederatedProvider = (providerId: SocialProviderId): AuthProvider => {
    if (providerId === GITHUB_PROVIDER_ID) return new GithubAuthProvider();
    if (providerId === MICROSOFT_PROVIDER_ID) return new OAuthProvider(MICROSOFT_PROVIDER_ID);
    return new GoogleAuthProvider();
};

export const signInWithProvider = (providerId: SocialProviderId) =>
    signInWithPopup(getAuthClient(), createFederatedProvider(providerId));

export const signInWithGoogle = () => signInWithProvider(GOOGLE_PROVIDER_ID);

export const linkProvider = (providerId: SocialProviderId) =>
    linkWithPopup(requireCurrentUser(), createFederatedProvider(providerId));

export const reauthenticateWithProvider = async (providerId: SocialProviderId) => {
    const result = await reauthenticateWithPopup(requireCurrentUser(), createFederatedProvider(providerId));
    return result.user.getIdToken();
};
```

```ts
// apps/app/shared/lib/socialSignInApi.ts
export async function signInWithProviderViaApi(
    providerId: SocialProviderId,
    { onAccountCreated }: SocialApiSignInOptions = {}
): Promise<SocialApiSignInResult> {
    const auth = getAuthClient();
    const result = await signInWithProvider(providerId);
    if (isNewAccount(result)) onAccountCreated?.();
    try {
        return await exchangeForApiSession(result);
    } catch (error) {
        await signOut(auth).catch(() => null);
        throw error;
    }
}
// exchangeForApiSession: idToken = await result.user.getIdToken();
// apiClient.authApi.signInWithProvider({ idToken }); depois o mesmo POST /api/auth/session de hoje.
```

## 10.5 Árvore de arquivos

```
packages/auth/
  providers.ts                       novo
  client.ts                          signInWithProvider, linkProvider, reauthenticateWithProvider
  package.json                       export "./providers"
  __tests__/socialProvider.test.ts   novo
  __tests__/googleAccountLinking.test.ts   migra
packages/sdk/src/actions/auth/action.ts    tipos e duas ações
apps/api/
  env.ts, .env.example
  proxy.ts                                         caminho e método no orçamento estrito
  (shared)/lib/social-sign-in.ts                   novo
  (shared)/lib/auth-providers.ts                   reexporta ids, socialProviderIdsOf
  (shared)/lib/recent-google-sign-in.ts → recent-social-sign-in.ts
  (shared)/lib/firebase-identity-toolkit.ts        remove o signInWithIdp do Google
  (shared)/validation/auth.schema.ts               socialSignInSchema
  app/(routes)/auth/sign-in/google/                removida
  app/(routes)/auth/sign-in/provider/route.ts      nova
  app/(routes)/account/password/set/route.ts       provedores vinculados
  __tests__/…                                      ver §7
apps/app/
  shared/lib/googleSignInApi.ts → socialSignInApi.ts
  shared/lib/signInMethods.ts                      ids do pacote, firstLinkedSocialProvider
  shared/lib/queryKeys.ts                          auth.signInProviders
  shared/hooks/useSignInProviders.ts               novo
  app/[locale]/(unauthenticated)/components/SocialSignInButtons.tsx   novo
  app/[locale]/(unauthenticated)/sign-in/components/SignInForm.tsx
  app/[locale]/(unauthenticated)/sign-up/components/SignUpFormClient.tsx
  app/[locale]/(authenticated)/(common)/(pages)/account/(components)/
    AccountSignInMethodsPanel.tsx, AccountPasswordSetForm.tsx,
    AccountProfileForm.tsx, AccountPrivacyPanel.tsx
  app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/useSignInMethodMutations.tsx
  __tests__/…                                      ver §7
packages/internationalization/translations/
  apps/app/pages/signIn/index.ts, signUp/index.ts
  apps/app/pages/common/account.ts
  packages/auth/index.ts
  packages/shared/utils.ts
docs/FORKING.md, SETUP.md, PRE-PRODUCTION.md, SECURITY.md, SUBPROCESSORS.md
```

## 10.6 i18n (pt-br / en / es, mesma estrutura)

```
apps.app.pages.signIn
  githubSignIn       "Continuar com GitHub" / "Continue with GitHub" / "Continuar con GitHub"
  microsoftSignIn    "Continuar com Microsoft" / "Continue with Microsoft" / "Continuar con Microsoft"
apps.app.pages.signUp
  githubSignIn, microsoftSignIn   (mesmos textos)
apps.app.pages.common.account.security.signInMethods
  methods.github     "GitHub"
  methods.microsoft  "Microsoft"
  linkGoogle → linkProvider   "Vincular conta {provider}" / "Link {provider} account" / "Vincular cuenta de {provider}"
apps.app.pages.common.account.security.setPassword
  description, save           "Google" → "{provider}"
apps.app.pages.common.account.profile.emailChange.unsupported   "Google" → "{provider}"
apps.app.pages.common.account.privacy…unsupportedDescription    "Google" → "{provider}"
apps.app.pages.common.account.messages.signInMethodLinked       "Conta {provider} vinculada." / "{provider} account linked." / "Cuenta de {provider} vinculada."
packages.auth.provider.firebase.error
  "auth/account-exists-with-different-credential"
    pt-br "Este e-mail já tem uma conta com outro método de login. Entre pelo método que você já usa e vincule este na aba Segurança da conta."
    en    "This email already has an account with another sign-in method. Sign in the way you usually do and link this one in the account's Security tab."
    es    "Este correo ya tiene una cuenta con otro método de acceso. Entra con el método que ya usas y vincula este en la pestaña Seguridad de la cuenta."
packages.utils.apiErrors
  AUTH_SIGN_IN_PROVIDER_DISABLED
    pt-br "Entrar por este provedor não está disponível."
    en    "Sign-in with this provider is not available."
    es    "Entrar con este proveedor no está disponible."
```

O caminho exato das chaves de privacidade e perfil segue o arquivo (`account.ts:36-38`, `:242-243`); o `/develop` usa a skill `/i18n-sync`. Com `{provider}` = "Google", os textos de hoje ficam idênticos, caractere por caractere.

## 10.7 Documentação

- `docs/FORKING.md:227-237`: passo 3 cita GitHub e Microsoft como opcionais, com o roteiro do §12 abaixo; passo 4 lembra que os popups deles também dependem dos domínios autorizados.
- `docs/SETUP.md:118`: parágrafo das duas variáveis, ao lado do link por e-mail.
- `docs/PRE-PRODUCTION.md`: seção nova com os pré-requisitos do §12 (arquivo modificado pela `observability-logging` no working tree; acrescentar sem mexer no resto).
- `docs/SECURITY.md:212`: o caminho na lista estrita (a contagem de 23 não muda).
- `docs/SUBPROCESSORS.md:32`: a linha do Firebase Authentication cita GitHub e Microsoft como provedores de login opcionais; o `/develop` mede se `docs/ROPA.md` também precisa da menção.

## 10.8 Ordem de implementação e de commit

1. `packages/auth`: `providers.ts`, `client.ts`, testes. (`feat(auth): add a single federated sign-in entry for Google, GitHub and Microsoft`)
2. `packages/sdk`: tipos e ações. (`feat(sdk): replace Google sign-in action with a provider-agnostic one`)
3. `apps/api`: env, `social-sign-in.ts`, rota nova, remoção da rota e do `signInWithIdp`, proxy, testes. (`feat(api): …`)
4. `apps/api`: reautenticação por provedor vinculado na rota de senha. (`fix(api): …`)
5. `apps/app`: `socialSignInApi`, hook de disponibilidade, botões, login e cadastro. (`feat(app): …`)
6. `apps/app`: aba Segurança e textos com `{provider}`. (`feat(app): …`)
7. `packages/internationalization`. (`feat(internationalization): …`)
8. `docs`. (`docs: …`)
9. `docs(features): social-sign-in-providers`, por último.

## 10.9 Env nova

| Variável | App | Padrão | Efeito |
|----------|-----|--------|--------|
| `GITHUB_SIGN_IN_ENABLED` | `apps/api` | `""` | `"true"` mostra o botão do GitHub e aceita a troca por sessão |
| `MICROSOFT_SIGN_IN_ENABLED` | `apps/api` | `""` | idem para a Microsoft |

Nenhuma variável na `apps/app`: os botões seguem o `GET` da API. Client ID e segredo do app OAuth ficam no console do Firebase, nunca em env do repo.

---

## 11. Pós-entrega e rollback

Rollback é reverter os commits. Não há dado gravado novo; contas criadas pelo GitHub ou pela Microsoft continuam no Firebase Auth e entram pelo provedor enquanto ele estiver ligado no console.

## 12. Pré-requisitos manuais de infra (por fork, fora do ciclo)

Nada disso bloqueia a entrega; o `/test` roda no emulador. Vão para `docs/PRE-PRODUCTION.md`.

1. **GitHub:** criar um OAuth App em GitHub → Settings → Developer settings → OAuth Apps, com a callback `https://<authDomain>/__/auth/handler` (o `authDomain` é o de `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`). Copiar Client ID e Client secret.
2. **Microsoft:** registrar um app no Microsoft Entra ID (portal do Azure → App registrations), com "Accounts in any organizational directory and personal Microsoft accounts" e a mesma URI de redirecionamento. Criar um client secret e anotar a validade, porque ele expira e precisa ser renovado.
3. **Firebase console:** Authentication → Sign-in method → ligar GitHub e Microsoft, colando ID e segredo de cada um.
4. **Domínios autorizados:** conferir em Authentication → Settings → Authorized domains que o domínio do painel está lá (o mesmo passo do Google, `FORKING.md:237`).
5. **User account linking:** manter "uma conta por e-mail" (padrão). Com a outra opção, o mesmo e-mail em dois provedores vira duas contas, e o critério 3 do corte deixa de valer.
6. **Variáveis:** `GITHUB_SIGN_IN_ENABLED="true"` e/ou `MICROSOFT_SIGN_IN_ENABLED="true"` na `apps/api` de cada ambiente (Vercel).

---

## Perguntas em aberto

Todas foram decididas pela escada do `/cycle` (spec → padrão do repo → menor raio) e implementadas assim; ficam aqui para revisão.

1. **Que prova a API recebe no login social?**
   Opções: (a) generalizar o `signInWithIdp`, mandando o token do provedor; (b) mandar o ID token do Firebase e ler `sign_in_provider` e `auth_time`.
   **Adotada: (b).** A spec deixa a escolha para esta etapa e exige um caminho que o `/test` prove. (a) depende do access token do GitHub no emulador, que a spec diz não funcionar, e mantém o login duplo do Google. (b) segue `isRecentGoogleSignIn`, que já está no repo. O custo é remover a rota `/auth/sign-in/google`; um fork que chame essa rota direto precisa trocar para `/auth/sign-in/provider`.

2. **Onde mora a configuração de cada provedor?**
   Opções: (a) env da API, com `GET` de disponibilidade; (b) `NEXT_PUBLIC_*` na app e na API, que precisam bater.
   **Adotada: (a).** A spec pede que a API recuse o provedor desligado, e o link por e-mail já usa esse molde (`EMAIL_LINK_SIGN_IN_ENABLED` + `GET /auth/sign-in/email-link`). O custo é o botão aparecer depois da consulta, como o link por e-mail.

3. **Generalizar a definição de senha e os textos "entra pelo Google"?**
   Opções: (a) deixar como está e registrar como limitação; (b) reautenticar pelo provedor social vinculado e pôr `{provider}` nos textos.
   **Adotada: (b).** Sem isso, a conta criada só pelo GitHub não consegue definir senha e lê "Google" em quatro textos. A `cycle-policy` §3 manda corrigir defeito achado no caminho. São duas linhas de lógica na API e textos que, para o Google, ficam idênticos. Se você preferir o corte mais estreito, os passos 4 e 6 da §10.8 saem sem afetar o resto.

4. **O Google ganha uma flag para desligar?**
   **Adotada: não.** A spec não pede, e com a flag desligada por padrão as telas mudariam para todo fork. Fica sempre ligado.

5. **Microsoft com tenant fixo (só contas de uma empresa)?**
   **Adotada: não.** O padrão do Firebase aceita contas pessoais e de trabalho, que é o que a spec descreve ("quem usa conta Microsoft no trabalho"). Um fork que queira restringir acrescenta `setCustomParameters({ tenant })` em `createFederatedProvider`.

6. **Botões na `apps/web`?**
   **Adotada: não**, como manda a spec ("Fora do corte"). A web continua só com o Google, que passa por `signInWithProvider` por baixo.
