# Revisão: login com GitHub e Microsoft

Rodada autônoma do `/cycle`, 2026-11-28. Escopo: só o diff desta feature. O working tree também carrega a
`observability-logging` (revisada e testada) e a auditoria de `specs/`; os arquivos compartilhados estão
tratados no plano de commits.

## Branch

`feat/cycle-remaining-specs`, reutilizada (criada pelo `revisor-codigo` na revisão da `observability-logging`,
a partir de `main`). O regex de `git-commits.md` passou: `branch OK: feat/cycle-remaining-specs`. Vários apps
no mesmo PR, por isso sem prefixo de projeto.

## Revisão — social-sign-in-providers

### 🔴 Bloqueante

Nenhum.

### 🟡 Atenção

- `docs/FORKING.md:234` e `docs/PRE-PRODUCTION.md:876-880` — os dois diziam que, com o provedor ligado no
  console do Firebase e a variável vazia, quem concluísse o popup por fora das telas ficaria com uma conta no
  Auth "sem perfil". É falso. A rota de sessão da app (`sessionPOST`, `packages/auth/session-routes.ts:92`)
  não confere `sign_in_provider`, nenhum guard confere, e `GET /auth/me` cria o perfil por
  `getMergedUserByUid` → `findOrCreateProfile` (`apps/api/(shared)/lib/user-merge.ts:26`). A variável controla
  as telas e `POST /auth/sign-in/provider`, não o acesso. **Corrigido** nos dois arquivos e em
  `docs/SECURITY.md:12`, que agora diz que a recusa só vale para esta rota. O comportamento é o mesmo que o
  Google já tinha antes desta feature (o popup sempre logou o cliente no Firebase antes da API); não é
  regressão, era a documentação que prometia mais.
- `docs/PRE-PRODUCTION.md:1382-1386` — a declaração "o que o vínculo de métodos de login não alcança" ainda
  dizia que definir a primeira senha exige "um login com Google". Com a feature, vale qualquer provedor
  social já vinculado à conta (`socialProviderIdsOf`). **Corrigido**.
- `docs/SECURITY.md:10` — listava "o login com Google" entre os usos do Identity Toolkit REST no servidor.
  `identitySignInWithGoogleIdToken` saiu; o Google não passa mais pelo Toolkit. **Corrigido** (item
  removido da lista).
- `packages/internationalization/translations/apps/app/pages/common/account.ts:38,130,133,248` — o pt-br
  usava "pelo {provider}" e "O {provider}", que viram "pelo Microsoft" e "O Microsoft". **Corrigido** com
  "com {provider}" e sem artigo antes do nome ("{provider} vai pedir confirmação"). Inglês e espanhol já
  usavam "with"/"con" sem artigo e ficaram como estavam. O teste que fixava o texto antigo,
  `apps/app/__tests__/accountEmailChangeDialog.test.tsx:320`, foi atualizado. O usuário do Google passa a ver
  "Esta conta entra com Google" em vez de "pelo Google".

### 🟢 Sugestão / nit

- Ordem das checagens em `apps/api/app/(routes)/auth/sign-in/provider/route.ts:45-60`: provedor social,
  depois ligado, depois idade. Token velho de provedor desligado recebe 404 e não 400. As duas respostas
  recusam e o 404 só depende da configuração, então fica como está.
- Um ID token recém-emitido pelo popup pode ser reapresentado à rota durante os 300 s da janela de
  `auth_time`. A resposta é só o perfil do próprio dono do token (allowlist de `toSessionUser`), então não há
  ganho para quem reapresenta.

### ✅ OK

- **Caminho do token.** `POST /auth/sign-in/provider` passa o corpo por `parseRequestJson` e
  `parseSocialSignIn` (só `idToken`, até 4096 caracteres), depois por `getIdTokenSession`
  (`packages/auth/server.ts:189`), o mesmo dos guards: `verifyIdToken`, `getUser`, recusa de conta
  desativada e de token anterior a `tokensValidAfterTime`. Qualquer falha vira `null` e a rota responde
  `400 AUTH_INVALID_TOKEN`.
- **Claim forjado no corpo.** O schema não tem campo de provedor; o provedor sai de
  `decoded.firebase.sign_in_provider`, assinado pelo Firebase. `isSocialProviderId` aceita só os três ids
  (`packages/auth/providers.ts`). `password`, `custom`, `emailLink` e ausente são recusados.
- **Provedor desligado.** `isSocialProviderEnabled` lê a env a cada chamada; só `"true"` (sem diferenciar
  maiúsculas, com `trim`) liga. `env.ts` converte `""` em `undefined`. O Google é sempre ligado, como antes.
- **Token antigo.** `isRecentAuthTime` recusa `auth_time` que não é número, no futuro ou com mais de 300 s.
- **Revogado e desativado.** Cobertos por `getIdTokenSession` antes de qualquer outra checagem.
- **Origem e CSRF.** A API não tem checagem de origem por rota: o `proxy.ts` recusa origem fora da allowlist
  e escrita só com cookie sem `Origin` (`isUnprovenCookieWrite`) para toda rota, esta inclusa. A rota não
  grava cookie e não lê cookie; a sessão é aberta pela rota de sessão da app, que tem `refuseForeignOrigin`.
- **Rate limit.** `/auth/sign-in/provider` na lista estrita, e `STRICT_RATE_LIMITED_METHODS` restringe ao
  `POST` (`apps/api/proxy.ts:82,109`). O `GET` fica fora de qualquer orçamento, como o do link por e-mail.
- **Definir senha.** `account/password/set/route.ts` passa `socialProviderIdsOf(ctx.user)` para
  `isRecentSocialSignIn`, que confere `uid`, provedor contra os vinculados e `auth_time`. O token `custom` do
  bootstrap do cookie continua recusado. Conta só GitHub prova pelo GitHub; token do Google numa conta sem
  Google é recusado.
- **Resposta.** `POST` devolve `{ user }` pela allowlist `toSessionUser`, sem o token. `GET` devolve
  `{ data: { providers } }` com `dynamic = "force-dynamic"`.
- **Raio de impacto do SDK.** `signInWithGoogle` e os tipos `GoogleSignIn*` saíram do SDK; o único
  consumidor (`apps/app/shared/lib/googleSignInApi.ts`) foi renomeado e migrado. `linkGoogle` e
  `reauthenticateWithGoogle` saíram de `@repo/auth/client` sem uso restante fora de testes. A `apps/web`
  usa `useAuth().signInWithGoogle`, que continua exportado e agora chama `signInWithProvider("google.com")`.
  `POST /auth/sign-in/google` deixou de existir; fork que chame a rota direto precisa trocar.
- **i18n.** `AUTH_SIGN_IN_PROVIDER_DISABLED` está em `apiErrors` nos três idiomas; rótulos dos botões e dos
  métodos também. Paridade conferida (abaixo).
- **Docs compartilhados.** `SUBPROCESSORS.md` linhas 11 e 12 e `ROPA.md` registro 1 descrevem o que GitHub e
  Microsoft recebem. Região e DPA dos dois ficaram `[FORK]`, como decidido nesta rodada.

### 👁 Verificar no `/test`

1. **Falha intermitente de `api#test`.** O handoff relata uma rodada do turbo em que `api#test` falhou sem
   motivo capturado; as seguintes passaram. Repro: `pnpm turbo run test --filter=api --force` duas ou três
   vezes, guardando a saída da que falhar.
2. **Claim real do emulador.** Com `GITHUB_SIGN_IN_ENABLED="true"` e `MICROSOFT_SIGN_IN_ENABLED="true"`,
   concluir o popup de cada um no emulador e conferir que `sign_in_provider` chega como `github.com` /
   `microsoft.com` e que a rota responde 200. É a afirmação que sustenta a feature e só existe em teste com
   token simulado.
3. **Provedor desligado depois do popup.** Variável vazia na API, popup do GitHub concluído no emulador:
   `404 AUTH_SIGN_IN_PROVIDER_DISABLED`, toast traduzido, cliente deslogado (`signOut` em
   `socialSignInApi.ts`).
4. **Variável não é barreira (documentado acima).** Com GitHub desligado na API e ligado no emulador, no
   console do navegador da app: `signInWithPopup` com `GithubAuthProvider`, `POST /api/auth/session` com o
   ID token, depois `GET /auth/me`. Esperado hoje: sessão aberta e perfil criado. Serve para confirmar que a
   documentação corrigida descreve o que acontece.
5. **Token inválido no servidor real.** `curl -i -X POST -H 'content-type: application/json' -H
   'origin: http://localhost:3000' -d '{"idToken":"x"}' http://localhost:3002/auth/sign-in/provider` → 400,
   não 500.
6. **Modo degradado.** Env vazia: `curl http://localhost:3002/auth/sign-in/provider` →
   `{"data":{"providers":["google.com"]}}`, e login/cadastro só com o botão do Google.
7. **Google sem mudança visível.** Na rede, um `POST /auth/sign-in/provider` 200 e nenhum
   `/auth/sign-in/google`; mesmo destino e toast.
8. **Aba Segurança com provedor vinculado mas desligado.** Conta com GitHub vinculado e a variável vazia: a
   linha do GitHub continua visível e desvinculável? `knownProviderIds` no painel só inclui os ligados; ler
   o que a linha mostra.
9. **Definir senha numa conta só GitHub** pelo popup do GitHub, e o texto pt-br novo ("Esta conta entra só
   com GitHub", "Confirmar com GitHub e definir senha", "Esta conta entra com Microsoft") nos três idiomas.
10. **Conta existente com outro método.** Popup do GitHub com e-mail já usado por senha:
    `auth/account-exists-with-different-credential`, toast traduzido, nenhuma conta nova.
11. **Duplo clique** nos botões sociais abre um popup só.
12. **CSP**: popups do GitHub e da Microsoft sem violação no console.
13. **Visual**: três botões empilhados em 375 px, claro e escuro, três idiomas, foco visível.

## Lacunas de teste

| Lacuna (do handoff) | Veredito |
|---|---|
| Nenhum teste contra o emulador para o claim real `sign_in_provider` | aberta, item 2 acima |
| Nenhum teste de componente de `SignInForm`/`SignUpFormClient` com a mutation real (spinner só no botão clicado) | aberta |
| Texto pt-br com `{provider}` | fechada aqui: textos reescritos, teste de `accountEmailChangeDialog` atualizado |

Nova: nenhum teste fixa que a variável desligada não impede sessão por fora das telas. Não precisa de teste
de unidade (é comportamento documentado, não garantia); o item 4 do `/test` basta.

## Decisões em aberto

- Região e DPA do GitHub e da Microsoft em `docs/SUBPROCESSORS.md` (linhas 11 e 12 da segunda tabela) ficam
  `[FORK]`. Pendência para `/market-research` se o core passar a trazer isso preenchido.
- Se o fork quiser que a variável vire barreira de acesso, e não só de tela, a conferência de
  `sign_in_provider` teria de ir para a rota de sessão da app, e o token cunhado pelo bootstrap do cookie
  (provedor `custom`) complica a conferência nos guards. Fora do escopo; a documentação agora manda desligar
  no console.

## Gates

| Gate | Comando | Resultado |
|---|---|---|
| Lint | `pnpm check` | 1232 arquivos, sem erro, nenhuma correção |
| Typecheck | `pnpm turbo run typecheck --filter=app --filter=@repo/internationalization` | 2/2 |
| Paridade de i18n | `pnpm --filter @repo/internationalization test` | 7 arquivos, 67 testes |
| Suíte da `app` | incluída por engano num `turbo run typecheck test --filter=app...` | 169 arquivos passaram; não substitui o `/test` |
| `api`, `web`, `auth`, `sdk` | não remedidos: nenhuma edição desta revisão toca esses workspaces | número do handoff |

## Plano de commits

Antes do primeiro commit: o índice **não está vazio**. O `/develop` deixou preparados os `git mv` e `git rm`
desta feature (rota `google` → `provider`, `recent-google-sign-in.ts`, `googleSignInApi.ts`, três testes
renomeados e dois removidos). Rodar `git reset -q` (mixed, preserva o working tree) e adicionar os dois lados
de cada rename no commit indicado; o git refaz a detecção de rename.

Arquivos compartilhados com a `observability-logging`:

- `apps/api/.env.example`: dois hunks separados. No commit 3 da observability, `git add -p` só com o bloco
  `SENTRY_DSN`; o bloco `GITHUB_SIGN_IN_ENABLED`/`MICROSOFT_SIGN_IN_ENABLED` entra no commit S3 abaixo.
- `docs/PRE-PRODUCTION.md`, `docs/SETUP.md`, `docs/SUBPROCESSORS.md`, `docs/ROPA.md`: commit **misto**, um
  só para as duas features (substitui o commit 7 da observability). Motivo: no `SUBPROCESSORS.md` a frase de
  abertura ("São 12 serviços em 8 empresas") conta as duas integrações na mesma linha, e as linhas 10, 11 e
  12 das tabelas são adjacentes, então `git add -p` exigiria editar hunk à mão.

Ordem: commits 1 a 6 da observability → S1 a S9 abaixo → commit misto de docs → `docs(specs)` (commit 8 da
observability) → artefatos.

- **S1** `feat(auth): add federated sign-in for GitHub and Microsoft behind a single provider entry point`
  - `packages/auth/providers.ts`
  - `packages/auth/client.ts`
  - `packages/auth/package.json`
  - `packages/auth/__tests__/socialProvider.test.ts`
  - `packages/auth/__tests__/googleAccountLinking.test.ts`
- **S2** `feat(sdk): replace signInWithGoogle with signInWithProvider and signInProviders`
  - `packages/sdk/src/actions/auth/action.ts`
- **S3** `feat(api): sign in with a Firebase ID token from any enabled social provider`
  - `apps/api/(shared)/lib/social-sign-in.ts`
  - `apps/api/app/(routes)/auth/sign-in/google/route.ts` (removido)
  - `apps/api/app/(routes)/auth/sign-in/provider/route.ts`
  - `apps/api/(shared)/validation/auth.schema.ts`
  - `apps/api/(shared)/lib/firebase-identity-toolkit.ts`
  - `apps/api/env.ts`
  - `apps/api/.env.example` (só o hunk GitHub/Microsoft, `git add -p`)
  - `apps/api/proxy.ts`
  - `apps/api/__tests__/authSignInProviderRoute.test.ts`
  - `apps/api/__tests__/authSignInGoogleRoute.test.ts` (removido)
  - `apps/api/__tests__/authSignInGoogleToolkit.test.ts` (removido)
  - `apps/api/__tests__/googleSignInProfile.test.ts`
  - `apps/api/__tests__/corsOrigin.test.ts`
- **S4** `feat(api): let any linked social provider prove a recent sign-in to set the first password`
  - `apps/api/(shared)/lib/recent-google-sign-in.ts` (removido)
  - `apps/api/(shared)/lib/recent-social-sign-in.ts`
  - `apps/api/(shared)/lib/auth-providers.ts`
  - `apps/api/app/(routes)/account/password/set/route.ts`
  - `apps/api/__tests__/recentGoogleSignIn.test.ts` (removido)
  - `apps/api/__tests__/recentSocialSignIn.test.ts`
  - `apps/api/__tests__/accountPasswordSetRoute.test.ts`
- **S5** `feat(app): exchange the provider popup's Firebase ID token with the API`
  - `apps/app/shared/lib/googleSignInApi.ts` (removido)
  - `apps/app/shared/lib/socialSignInApi.ts`
  - `apps/app/shared/lib/queryKeys.ts`
  - `apps/app/shared/hooks/useSignInProviders.ts`
  - `apps/app/__tests__/googleSignInApi.test.ts` (removido)
  - `apps/app/__tests__/socialSignInApi.test.ts`
  - `apps/app/__tests__/googleSignInApiUrlLocale.test.tsx` (removido)
  - `apps/app/__tests__/socialSignInApiUrlLocale.test.tsx`
- **S6** `feat(app): show GitHub and Microsoft buttons on sign-in and sign-up when enabled`
  - `apps/app/app/[locale]/(unauthenticated)/components/SocialSignInButtons.tsx`
  - `apps/app/app/[locale]/(unauthenticated)/sign-in/components/SignInForm.tsx`
  - `apps/app/app/[locale]/(unauthenticated)/sign-up/components/SignUpFormClient.tsx`
  - `apps/app/__tests__/socialSignInButtons.test.tsx`
  - `apps/app/__tests__/signUpAnalytics.test.tsx`
  - `apps/app/__tests__/signInFormAuthHeader.test.tsx`
  - `apps/app/__tests__/signUpFormApi.test.tsx`
  - `apps/app/__tests__/signUpFormSubmitLock.test.tsx`
  - `apps/app/__tests__/authFormsPersistedSessionRedirect.test.tsx`
  - `apps/app/__tests__/signInEnterResubmit.test.tsx`
  - `apps/app/__tests__/signInEmailLinkEntry.test.tsx`
- **S7** `feat(app): link and confirm any social provider in the account security tab`
  - `apps/app/shared/lib/signInMethods.ts`
  - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountSignInMethodsPanel.tsx`
  - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/useSignInMethodMutations.tsx`
  - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountPasswordSetForm.tsx`
  - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountSecurityForm.tsx`
  - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountProfileForm.tsx`
  - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountPrivacyPanel.tsx`
  - `apps/app/__tests__/signInMethods.test.ts`
  - `apps/app/__tests__/accountSignInMethodsPanel.test.tsx`
  - `apps/app/__tests__/useSignInMethodMutations.test.tsx`
  - `apps/app/__tests__/accountSecurityForm.test.tsx`
  - `apps/app/__tests__/accountSecurityFormRequests.test.tsx`
  - `apps/app/__tests__/accountSignInMethodsSessionsNotRevoked.test.tsx`
  - `apps/app/__tests__/accountEmailChangeDialog.test.tsx`
  - `apps/app/__tests__/accountPrivacyPanel.test.tsx`
- **S8** `feat(internationalization): add GitHub and Microsoft sign-in copy and provider-neutral messages`
  - `packages/internationalization/translations/apps/app/pages/signIn/index.ts`
  - `packages/internationalization/translations/apps/app/pages/signUp/index.ts`
  - `packages/internationalization/translations/apps/app/pages/common/account.ts`
  - `packages/internationalization/translations/packages/auth/index.ts`
  - `packages/internationalization/translations/packages/shared/utils.ts`
- **S9** `docs: document GitHub and Microsoft sign-in in setup, forking and security`
  - `docs/FORKING.md`
  - `docs/SECURITY.md`
  - `docs/delivery/01-security-review.md`
  - `README.md`
- **Misto** `docs: register the error collector and GitHub/Microsoft sign-in as subprocessors`
  - `docs/PRE-PRODUCTION.md`
  - `docs/SETUP.md`
  - `docs/SUBPROCESSORS.md`
  - `docs/ROPA.md`
- **Último** `docs(features): social-sign-in-providers`
  - `docs/features/social-sign-in-providers/` (`STATE.md`, `analyze/plan.md`, `develop/handoff.md`,
    `review/review.md`). Varrido: sem senha, token ou e-mail real.

PR sugerida: `feat: cycle the remaining specs`.

### Commits realizados

(preenchido pelo orquestrador)
