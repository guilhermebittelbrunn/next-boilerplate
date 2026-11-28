# Handoff do `/develop`: `auth-session-hygiene`

Plano: [`analyze/plan.md`](../analyze/plan.md). Os três itens saíram como o blueprint descreve. Há um desvio: uma
suíte que o plano não listou afirmava o comportamento removido e teve a asserção invertida (ver "Desvios").

## Blueprint → arquivos

| item | arquivos |
|------|----------|
| 1. `Authorization` depois da sessão recusada (app) | `apps/app/app/[locale]/(unauthenticated)/sign-in/components/SignInForm.tsx`: sai `handleSuccessSignIn`, o segundo argumento do `signIn.mutate` e os imports `UserCredential` e `apiClient` |
| 1. idem (landing) | `apps/web/app/[locale]/sign-in/components/sign-in-form-client.tsx`: sai `handleSuccessSignIn`; o `mutate` da senha recebe só os valores; o `onSuccess` do Google só registra o `sign_up`. `apps/web/app/[locale]/clientLayout.tsx`: o efeito segue o `accessToken` do provider (com token grava, sem token chama `removeHeader("Authorization")`) |
| 2. uma gravação por ID token | `packages/auth/provider.tsx`: `postSessionCookie` no nível do módulo; `sessionWriteRef` guarda `{ idToken, written }`; `syncSessionCookie` devolve a promessa guardada quando o token é o mesmo, apaga o registro na falha (se ainda for o dela), no `DELETE` e quando o observador recebe `null` |
| 3. `getMergedUserFromIdToken` | `apps/api/(shared)/lib/user-merge.ts` (função e import `getCurrentUser`), `apps/api/__tests__/userMergeArchivedProfile.test.ts` (`describe` da função e `getCurrentUserMock`) |
| T1 a T6 | `apps/app/__tests__/authProviderSessionWriteOnce.test.tsx` (novo, 7 casos: T4 virou dois, link e Google) |
| T7 | `apps/app/__tests__/signInFormAuthHeader.test.tsx` (novo) |
| T8 | `apps/web/__tests__/clientLayoutAuthHeader.test.tsx` (novo, 3 casos) |
| T9 | `apps/web/__tests__/signInFormRedirect.test.tsx` (caso novo; o arquivo ganhou mocks de `@repo/analytics/events-context` e `@repo/auth/client` e o `setAuthorizationHeader` virou espião) |
| T10 | o mesmo `userMergeArchivedProfile.test.ts`; os seis casos de `getMergedUserByUid` ficam como estavam |

`git grep -n getMergedUserFromIdToken -- apps packages` sai vazio.

## Contrato

Nenhum DTO, action do SDK, rota ou `AuthContextType` mudou. `setAuthorizationHeader` e `removeHeader` já existiam
em `packages/sdk/src/client/base.ts`. Quem consome o provider (`apps/app` via `AppDesignProvider`, `apps/web` via o
layout raiz) recebe o mesmo contexto.

## Códigos de erro novos

Nenhum. Sem chave nova de i18n.

## Desvios

- **`apps/web/__tests__/signUpAnalytics.test.tsx` teve duas asserções invertidas.** Os casos do formulário de login
  da landing (`describe("web sign-in form — sign_up event")`) exigiam `setAuthorizationHeader` chamado com o token
  depois do Google. É exatamente a escrita que o item 1 remove, e o plano (§7, "suítes existentes") não listou esse
  arquivo. As duas linhas passaram a `not.toHaveBeenCalled()` e o segundo caso foi renomeado para "reports nothing
  for a returning Google account and leaves the token to the session". As asserções do evento `sign_up` não
  mudaram. Não é afrouxamento: a asserção antiga descrevia o defeito. O `/review` deve conferir essa leitura.
- Nenhuma suíte do provider mudou asserção: `sessionExpiredSignOut.test.tsx`, `authProviderSessionNotEstablished.test.tsx`,
  `postLoginFullPageNavigation.test.tsx`, `authProviderLanguageSwitch.test.tsx`, `useSignedInRedirect.test.tsx` e
  `authHeaderOwnership.test.tsx` estão intactos (`git status` não os lista) e passam na suíte da `app`.

## Decisões em aberto e riscos

- **A contagem de F7 e F9 no `/test` pode dar 2 com o init script do laço.** A dedupe só junta as duas chamadas se a
  segunda pedir a gravação antes de a primeira falhar, porque o registro é apagado na falha (decisão do plano, que
  permite a nova tentativa). Na recusa real a gravação passa pelo servidor (`verifyIdToken` e `createSessionCookie`),
  mais lenta que a renovação que volta `AUTH_NO_SESSION`, então as duas chamadas se sobrepõem. O init script do laço
  responde ao `fetch` do `POST /api/auth/session` no próprio navegador, sem rede: a falha chega em microtarefas, antes
  de a renovação (que vai à rede) voltar, e o observador grava de novo. Era 2 antes desta tarefa, então não é
  regressão. No F9 isso reproduz o estado "alerta com cookie válido" que o laço já tinha aceitado, porque o script
  deixa passar a segunda gravação. Se o `/test` medir 2, o caminho para separar defeito de artefato do instrumento é
  fazer o script atrasar a resposta recusada (por exemplo 300 ms) e contar de novo.
- O observador que já estava em andamento quando `onAuthSuccess` desloga ainda chama `syncSessionCookie` depois da
  renovação; com o registro apagado pelo `null`, ele grava. Isso existia antes e é o mesmo mecanismo do item acima.
  Fica como achado, não mexi.
- O risco residual da Q6 do plano continua: mesmo ID token, cookie apagado no mesmo documento e observador
  disparando de novo com esse token não regrava. Recarregar a página recria o provider.

## Validação

| gate | comando | resultado |
|------|---------|-----------|
| Biome nos arquivos tocados | `pnpm exec biome check <11 arquivos>` | sem erro |
| Lint do repo | `pnpm check` | `Checked 1187 files`, sem erro |
| Typecheck | `pnpm turbo run typecheck --filter=app --filter=web --filter=api --filter=@repo/auth` | 4/4 |
| Testes | `pnpm turbo run test --filter=app --filter=web --filter=api --filter=@repo/auth` | app 161 arquivos / 1435 testes; web 37 / 343; api 138 / 1992; auth 16 / 219; todos verdes |
| Os testes novos pegam o defeito | provider de `HEAD` no lugar do novo, `vitest run authProviderSessionWriteOnce.test.tsx` | 7 de 7 falham com `expected … to have a length of 1 but got 2`; restaurado depois |
| idem para os formulários e o layout | `SignInForm.tsx`, `sign-in-form-client.tsx` e `clientLayout.tsx` de `HEAD`, rodando T7, T8 e T9 | T7 falha; T8 falha nos 3 casos; T9 falha; restaurados depois |
| Paridade de i18n | não rodada | nenhum arquivo de tradução tocado |

Sem smoke local: os três itens são medidos por teste de componente, e o que só aparece na rede fica para o `/test`.

## A verificar no `/test`

Nada do que segue foi medido em navegador. Roteiro e instrumento estão no §8 do plano.

- F1, F2, F3, F5, F6: um `POST /api/auth/session` por login, contado com `page.on("request")` (método `POST`, caminho
  exato). A garantia hoje vem dos testes T1 e T4 com `fetch` mockado.
- F4 (Google da app): 2 `POST`, fora de escopo; registrar o número.
- F7 e F8: depois da recusa, a próxima chamada do `apiClient` no mesmo documento sai sem `Authorization` (app:
  "Esqueci a senha"; landing: contato). Ver o risco de contagem acima.
- F5, caminho feliz da landing: o envio do contato depois do login leva `Authorization: Bearer …`. O T8 prova só que
  o `ClientLayout` chama `setAuthorizationHeader` com o `accessToken`.
- F9: nova tentativa depois da recusa grava e entra.
- E2E de regressão: `signIn.spec.ts`, `signUp.spec.ts`, `crossAppSignOut.spec.ts`.

## Lacunas de teste conhecidas

- Nenhum teste roda o `ClientLayout` com o `AuthProvider` real; o T8 mocka o `useAuth`. A integração (o `accessToken`
  vai a `null` na recusa e o header sai) só se mede no F8.
- A ordem "a gravação recusada termina antes de o observador pedir" não tem teste. O T3 segura a resposta até as duas
  chamadas pedirem, que é o caso da recusa vinda do servidor.
