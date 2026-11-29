# Handoff do `/develop`: login com GitHub e Microsoft

Rodada autônoma do `/cycle`, 2026-11-28, branch `feat/cycle-remaining-specs`. Nada commitado. O working tree também carrega a `observability-logging` e a auditoria de `specs/`; nenhum arquivo delas foi alterado aqui, exceto `apps/api/.env.example` e `docs/PRE-PRODUCTION.md`, onde só acrescentei blocos.

## Blueprint → arquivos

| Item do plano | Arquivos |
|---|---|
| `packages/auth`: ids e ponto único de popup | novo `packages/auth/providers.ts`; `packages/auth/client.ts` (`createFederatedProvider`, `signInWithProvider`, `signInWithGoogle` vira atalho, `linkProvider`, `reauthenticateWithProvider`); export `./providers` em `packages/auth/package.json` |
| Testes do pacote | novo `packages/auth/__tests__/socialProvider.test.ts`; `googleAccountLinking.test.ts` migrado para `linkProvider`/`reauthenticateWithProvider` |
| SDK | `packages/sdk/src/actions/auth/action.ts`: saem `GoogleSignIn*` e `signInWithGoogle`; entram `SocialSignInRequest`, `SocialSignInResponse`, `SignInProvidersAvailability`, `signInWithProvider`, `signInProviders` |
| API: env e configuração | `apps/api/env.ts` (`GITHUB_SIGN_IN_ENABLED`, `MICROSOFT_SIGN_IN_ENABLED`, com `|| undefined`); `apps/api/.env.example` (bloco novo depois de `EMAIL_LINK_SIGN_IN_ENABLED`); novo `apps/api/(shared)/lib/social-sign-in.ts` |
| API: rota | `app/(routes)/auth/sign-in/google/` vira `app/(routes)/auth/sign-in/provider/route.ts` (`git mv` + reescrita), com `GET` e `POST` |
| API: validação | `(shared)/validation/auth.schema.ts`: `socialSignInSchema`/`parseSocialSignIn`, `ID_TOKEN_MAX`; `requestUri` e as constantes dele saem |
| API: código removido | `identitySignInWithGoogleIdToken`, `parseIdpResponse` e `IdpSuccess` saem de `firebase-identity-toolkit.ts` (nenhum outro uso) |
| API: rate limit | `apps/api/proxy.ts`: caminho renomeado e `["/auth/sign-in/provider", ["POST"]]` em `STRICT_RATE_LIMITED_METHODS` |
| API: definir senha | `recent-google-sign-in.ts` vira `recent-social-sign-in.ts` (`isRecentAuthTime`, `isRecentSocialSignIn`); `auth-providers.ts` ganha `socialProviderIdsOf`; `account/password/set/route.ts` passa os provedores vinculados |
| Testes da API | novo `authSignInProviderRoute.test.ts` (substitui `authSignInGoogleRoute.test.ts` e `authSignInGoogleToolkit.test.ts`, removidos); `googleSignInProfile.test.ts` migrado para a rota nova; `recentGoogleSignIn.test.ts` vira `recentSocialSignIn.test.ts`; `accountPasswordSetRoute.test.ts` com dois casos novos; `corsOrigin.test.ts` com o caminho novo e um caso do `GET` fora do orçamento |
| App: troca de sessão | `shared/lib/googleSignInApi.ts` vira `shared/lib/socialSignInApi.ts` (`signInWithProviderViaApi`, retorno `{ idToken, user }`) |
| App: disponibilidade | `shared/lib/queryKeys.ts` (`auth.signInProviders`); novo `shared/hooks/useSignInProviders.ts` (`useSignInProviders`, `useEnabledSocialProviders`) |
| App: botões | novo `app/[locale]/(unauthenticated)/components/SocialSignInButtons.tsx`; `SignInForm.tsx` e `SignUpFormClient.tsx` usam a mutation com `providerId` |
| App: aba Segurança | `AccountSignInMethodsPanel.tsx` (lista com os ligados, botão de vincular por provedor, `SignInMethodSummary` extraído), `useSignInMethodMutations.tsx` (`linkProviderMutation`, `setPasswordMutation` com `{ password, providerId }`), `AccountPasswordSetForm.tsx` (recebe `account`), `AccountSecurityForm.tsx`, `AccountProfileForm.tsx`, `AccountPrivacyPanel.tsx` |
| App: helpers | `shared/lib/signInMethods.ts`: `firstLinkedSocialProvider`, `socialProviderLabel`, `linkedSocialProviderLabel`, `analyticsMethodOf` |
| Testes da app | novos `socialSignInButtons.test.tsx`, `socialSignInApi.test.ts`, `socialSignInApiUrlLocale.test.tsx` (os dois últimos substituem os de `googleSignInApi`); atualizados `accountSignInMethodsPanel`, `useSignInMethodMutations`, `accountSecurityForm`, `accountSecurityFormRequests`, `accountSignInMethodsSessionsNotRevoked`, `accountEmailChangeDialog`, `accountPrivacyPanel`, `signUpAnalytics`, `signInMethods` e o caminho do mock em `signInFormAuthHeader`, `signUpFormApi`, `signUpFormSubmitLock`, `authFormsPersistedSessionRedirect`, `signInEnterResubmit`, `signInEmailLinkEntry` |
| i18n | `translations/apps/app/pages/signIn/index.ts`, `signUp/index.ts`, `apps/app/pages/common/account.ts`, `packages/auth/index.ts`, `packages/shared/utils.ts` |
| Docs | `docs/FORKING.md`, `docs/SETUP.md`, `docs/PRE-PRODUCTION.md` (item 20 novo), `docs/SECURITY.md`, `docs/SUBPROCESSORS.md`, `docs/ROPA.md`, `docs/delivery/01-security-review.md`, `README.md` |

## Contrato

- `POST /auth/sign-in/provider` recebe `{ idToken }` (ID token do Firebase) e responde `{ user }`, sem envelope `data`, como a rota do Google respondia. Não devolve `session`: a sessão é o próprio ID token do cliente.
- `GET /auth/sign-in/provider` responde `{ data: { providers } }`, sempre com `google.com` e na ordem Google, GitHub, Microsoft.
- `POST /auth/sign-in/google` deixou de existir. Um fork que chame essa rota direto precisa trocar.
- Quem consome: `apps/app/shared/lib/socialSignInApi.ts` (POST) e `useSignInProviders` (GET). A `apps/web` continua usando `useAuth().signInWithGoogle`, que agora passa por `signInWithProvider("google.com")` e não chama a API.

## Códigos de erro

`AUTH_SIGN_IN_PROVIDER_DISABLED` (404) é o único novo. Está em `apiErrors` nos 3 idiomas, ao lado de `AUTH_EMAIL_LINK_DISABLED`. A rota também responde `VALIDATION_FAILED` (400), `AUTH_INVALID_TOKEN` (400) e `USERS_NOT_FOUND` (404), que já existiam.

## Segurança da entrada de login

O pedido do `/cycle` foi conferir cada ponto da troca para o ID token do Firebase. Como ficou, com o teste que prova cada um (todos em `apps/api/__tests__/authSignInProviderRoute.test.ts`, salvo indicação):

- O token passa por `getIdTokenSession` (`packages/auth/server.ts`), o mesmo usado pelos guards: `verifyIdToken` do Admin SDK, recusa de conta desativada e de token com `auth_time` anterior a `tokensValidAfterTime`. O teste da rota confere que a rota chama `getIdTokenSession` com o token e responde `400 AUTH_INVALID_TOKEN` quando ele devolve `null`. A recusa de desativada e revogada em si é coberta por `packages/auth/__tests__/serverSessionRevocation.test.ts`, que já existia.
- `sign_in_provider` precisa ser um id social. `password`, `custom`, `emailLink`, `anonymous`, `phone`, `apple.com` e ausente dão `400 AUTH_INVALID_TOKEN`, sem buscar perfil.
- O provedor precisa estar ligado. GitHub com a variável ausente, `""`, `"false"` e `"1"`, e Microsoft ausente e `""`, dão `404 AUTH_SIGN_IN_PROVIDER_DISABLED`. GitHub ligado não libera a Microsoft. Um `providerId` no corpo é ignorado: vale o claim.
- `auth_time` com mais de 300 s, no futuro, nulo, em texto ou ausente dá `400 AUTH_INVALID_TOKEN`. Exatamente 300 s passa.
- A resposta de sucesso não contém o token (o teste procura a string no corpo).

Ordem das checagens: provedor social, depois ligado, depois idade. Um token antigo de provedor desligado recebe 404 e não 400. Isso não abre nada (as duas respostas recusam), e mantém o código de "desligado" independente da conta.

## Desvios em relação ao plano

1. **Sem reexport de ids em `auth-providers.ts` e `signInMethods.ts`.** O plano pedia que os dois reexportassem `GOOGLE_PROVIDER_ID` e companhia de `@repo/auth/providers`. O Biome recusa (`lint/performance/noBarrelFile`), então os consumidores importam direto do pacote.
2. **Mais três textos do pacote `auth` ficaram neutros.** `auth/credential-already-in-use`, `auth/user-mismatch` e `auth/unauthorized-domain` diziam "Google" e agora aparecem também nos popups do GitHub e da Microsoft. Ficaram sem nome de provedor nos 3 idiomas (por exemplo, "Esta conta do provedor já está vinculada a outro usuário."). Muda o texto que um usuário do Google vê nesses três erros.
3. **A ordem dos botões é a da app, não a da resposta.** `useEnabledSocialProviders` filtra `SOCIAL_PROVIDER_IDS` pela resposta, em vez de seguir a ordem que veio da API, e mantém o Google mesmo que a resposta não o liste. Coberto em `socialSignInButtons.test.tsx`.
4. **`SignInMethodSummary` extraído do painel.** O acréscimo do botão por provedor passou o limite de complexidade cognitiva do Biome (17 contra 15). A marcação foi movida sem mudança.
5. **Testes apagados:** `authSignInGoogleToolkit.test.ts` testava o `signInWithIdp` removido. O caso que ele cobria (conta desativada) agora é recusa do `getIdTokenSession`, coberta no pacote `auth`. Os casos de `requestUri` do teste antigo da rota saíram junto com o campo.
6. **pt-br com Microsoft.** Os textos com `{provider}` usam "pelo {provider}" para continuarem idênticos com Google. Com Microsoft fica "entra pelo Microsoft", gramaticalmente torto. Não mudei para não alterar o texto do Google.

Nenhuma decisão do plano estava errada a ponto de exigir correção.

## Decisões em aberto

- O item 6 acima: aceitar "pelo Microsoft" ou reescrever os quatro textos pt-br sem preposição contraída (o que muda o texto de hoje para quem usa Google).
- Regiões e DPA do GitHub e da Microsoft em `docs/SUBPROCESSORS.md` ficaram como `[FORK]`, sem pesquisa. Se o core deve trazer isso preenchido, é trabalho de `/market-research`.

## Validação

| Gate | Comando | Resultado |
|---|---|---|
| Typecheck e testes dos workspaces tocados | `pnpm turbo run typecheck test --filter=api --filter=web --filter=@repo/auth --filter=@repo/sdk --filter=@repo/internationalization --filter=app` | 19/19 tasks. api 142 arquivos / 2093 testes; app 169 / 1532; web 39 / 347; auth 17 / 243; sdk 4 / 15; internationalization 7 / 67 |
| Paridade de i18n | incluída acima (`@repo/internationalization:test`) | 67 passaram |
| Lint | `pnpm check` | "Checked 1232 files ... No fixes applied", sem erro |

Uma rodada intermediária da mesma linha do turbo falhou em `api#test` sem eu ter capturado o motivo; a rodada seguinte e `pnpm test` direto em `apps/api` passaram com 2093/2093. Não sei se foi intermitência de carga ou algo real. Vale o `/review` rodar de novo.

Smoke da API: tentei subir `next dev -p 3002` com as duas variáveis vazias para medir o `GET` e um `POST` com token inválido. A API não sobe sem credencial do Firebase Admin ou emulador (`instrumentation.ts` aborta com "Firebase Admin credentials are not configured"). Derrubei o processo (porta 3002 conferida livre com `lsof`). O modo degradado está medido só nos testes de rota.

## A verificar no `/test`

Nada abaixo foi medido no app rodando.

- Modo degradado com env vazia (`""`): login e cadastro com só o botão do Google, e `curl http://localhost:3002/auth/sign-in/provider` → `{"data":{"providers":["google.com"]}}`.
- `POST /auth/sign-in/provider` com token inválido no servidor real responde 400 e não 500 (`curl -i -X POST -H 'content-type: application/json' -d '{"idToken":"x"}' http://localhost:3002/auth/sign-in/provider`).
- Google sem mudança visível: mesmo destino e toast; na rede, um `POST /auth/sign-in/provider` 200 e nenhum `/auth/sign-in/google`.
- GitHub e Microsoft no emulador com as duas variáveis em `"true"`: o claim `sign_in_provider` real que o emulador emite é `github.com`/`microsoft.com` e a API aceita.
- Provedor desligado na API com o popup concluído: `404 AUTH_SIGN_IN_PROVIDER_DISABLED`, toast traduzido, cliente deslogado.
- `auth/account-exists-with-different-credential` no emulador com e-mail já usado por senha: toast traduzido e nenhuma conta nova.
- Aba Segurança: linhas GitHub e Microsoft com "Vincular conta {provider}"; vincular e desvincular; conta só GitHub definindo senha pelo popup do GitHub.
- Duplo clique nos botões de login abre um popup só (o botão fica desabilitado depois do primeiro clique, mas só o navegador prova a janela entre clique e re-render).
- CSP: o popup do GitHub e da Microsoft abre sem violação no console.
- `emailVerified` da conta criada pelo GitHub no emulador.
- Visual: três botões empilhados em 375 px, rótulos nos 3 idiomas, claro e escuro, foco visível.

## Gate de design (DESIGN.md §5)

1. Específico: os botões repetem o botão do Google que já existia (mesmo `variant`, tamanho e ícone de marca). Não há nada próprio do produto além disso; é um padrão de login.
2. Evidência: passo pulado, sem consulta a ThinkUI ou Uizze. A decisão visual foi copiar o botão existente.
3. Estados: carregando e erro da disponibilidade caem no estado de hoje (só Google), medido em `socialSignInButtons.test.tsx`. Excesso: no máximo três botões. Não vi renderizado.
4. Conteúdo: nenhum texto fixo; todos os rótulos vêm do dicionário (teste nos 3 idiomas).
5. Hierarquia: o botão de envio do formulário continua sendo o único `default`; os sociais são `outline`. Não conferido na tela.
6. Limites: nada foi renderizado no navegador; ver a lista acima.

## Lacunas de teste conhecidas

- Nenhum teste Vitest contra o emulador: o claim real `sign_in_provider=github.com` e o erro de conta existente só aparecem no `/test`.
- Não há teste de componente do `SignInForm`/`SignUpFormClient` que prove o spinner só no botão clicado com a mutation real; o componente de botões cobre isso com props.
