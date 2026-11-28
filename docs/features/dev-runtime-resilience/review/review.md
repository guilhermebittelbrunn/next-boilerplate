# Review: dev-runtime-resilience

Escopo: só os arquivos desta tarefa. O working tree carrega outras cinco tarefas desta rodada e `specs/`; nenhum
arquivo delas foi lido como parte do diff nem editado. Base `main` em `48c4995`.

## Branch

- Atual: `guilhermebittelbrunn/claude-feat-cycle-backlog`. Regex do padrão: **inválida** (prefixo
  `guilhermebittelbrunn` não é projeto, e `claude-feat-cycle-backlog` não tem `type`). Sem upstream e sem commit
  à frente de `origin/main`.
- Proposta para esta tarefa: `fix/dev-runtime-resilience`, a partir da branch atual. Regex: **passou**. Sem
  prefixo de projeto porque o diff cruza `apps/app` com dois pacotes (`auth`, `internationalization`).
- Não criei nem renomeei branch: a rodada do `/cycle` não cria branch, e as outras tarefas do working tree
  também vão precisar de nome. Fica em "Decisões em aberto".

## Achados

| sev. | arquivo:linha | problema | ação |
|------|---------------|----------|------|
| 🟡 | `packages/auth/client.ts:150` | Configuração parcial em produção (uma `NEXT_PUBLIC_FIREBASE_*` presente, outra faltando) caía no mesmo `console.warn` do opt-out. Antes da tarefa ela quebrava a página; depois, degradava em silêncio. O plano (P3) decidiu degradar para o caso "sem as variáveis", que é o opt-out que o `.env.example` publica, e não tratou o parcial. | Corrigido: parcial continua degradando, mas sai em `console.error` com os nomes que faltam. Todas vazias segue em `warn`. |
| 🟢 | `packages/auth/__tests__/firebaseClient.test.ts`, `apps/app/__tests__/authProviderWithoutFirebaseConfig.test.tsx:175-207` | Os testes de login sem configuração não afirmam que `signInWithEmailAndPassword`/`signInWithPopup` não foram chamados. Pela leitura isso é garantido: `getAuthClient()` é a primeira linha de `signIn` (`client.ts:210`), `signInWithGoogle` (`:234`) e `signInWithGoogleViaApi` (`apps/app/shared/lib/googleSignInApi.ts:35`), e lança antes de qualquer chamada ao Firebase. | Lacuna para o `/test`. |
| 🟢 | `apps/app/app/[locale]/(unauthenticated)/verify-email/(hooks)/useActionCodeOutcome.ts:22-31` | O efeito não tem limpeza, então a promessa pode chamar `setOutcome` depois de uma desmontagem real. No React 19 isso é no-op sem aviso. Uma flag de cancelamento na limpeza descartaria o resultado justamente na desmontagem simulada do StrictMode, que é o defeito corrigido aqui. | Sem mudança. Decisão correta. |
| 🟢 | mesmo arquivo `:23` | Se o `oobCode` mudar com o componente montado, o código novo não é gasto (`spentRef` já é `true`). Comportamento idêntico ao de `48c4995`; a página entrega o código por `searchParams` e não há navegação que troque o código na mesma instância. | Sem mudança. |
| ✅ | `apps/app/__tests__/authProviderWithoutFirebaseConfig.test.tsx:84` | `biome-ignore lint/style/useReactFunctionComponents` no error boundary de teste. O React só oferece error boundary como classe, `react-error-boundary` não é dependência do repo, e o arquivo é teste. Justificativa aceita. | Nenhuma. |

Nada bloqueante.

### Itens conferidos por leitura

**Modo sem configuração (`client.ts`).** `resolveClientConfig` (`:104`) mantém a ordem de decisão de `48c4995`:
configuração completa, depois emulador, depois `MOCK_CONFIG` em `development`, e só então `null`. `getFirebaseApp`
e `isAuthClientConfigured` usam a mesma função, então o `next dev` com `MOCK_CONFIG` e o emulador seguem pelo
mesmo caminho de antes. Sem configuração, as ações lançam `AuthClientNotConfiguredError` (`:135`) com
`code = "auth/client-not-configured"` e a mensagem antiga, antes de tocar a rede. Dentro de `mutationFn` o React
Query converte o `throw` síncrono em erro da mutation, e o `onError` do provider passa por `FormattedError`, que
acha o `code` em `packages.auth.provider.firebase.error`.

**`provider.tsx` (alterado por `auth-session-hygiene`) recebendo `null` numa microtarefa.** Em StrictMode o
efeito assina, desassina e assina de novo dentro do mesmo commit; a microtarefa da primeira assinatura já
encontra `subscribed = false` e não chama o callback. Só a segunda notifica. O callback incrementa
`idTokenEventRef`, roda `adoptSharedSession` (um `POST /api/auth/custom-token`) e termina em `loading = false`,
porque `isSuperseded()` é falso: nenhum outro evento chega sem cliente. Se o cookie compartilhado existir e a
rota devolver token, `loginWithCustomToken` lança o erro tipado dentro do `try` de `bootstrapFromSessionCookie`,
que devolve `false`, e o resultado é o mesmo. `handleSessionEnded` chama `logout()`, que lançaria, mas só é
alcançado com usuário, e sem cliente não há usuário. O provider de `48c4995` tem o mesmo formato de efeito, então
o teste novo do provider vale com ou sem os commits da outra tarefa.

**`useActionCodeOutcome`.** `mutateAsync` é o `observer.mutate` ligado no construtor do `MutationObserver`
(`@tanstack/query-core@5.90.20`, `mutationObserver.ts`, `bindMethods`) e o observador nasce num `useState`, então
a referência é estável e o efeito não roda de novo por identidade. `mutate` devolve
`this.#currentMutation.execute(variables)`, uma promessa que resolve mesmo depois de `onUnsubscribe` tirar o
observador da mutation. O StrictMode preserva refs entre a desmontagem simulada e a remontagem, então
`spentRef` impede o segundo gasto do código. A rejeição é tratada no segundo argumento do `then`, sem rejeição
solta.

**`verifyEmailPage.test.tsx` contra `48c4995`.** Os 10 casos antigos continuam, com asserções iguais ou mais
fortes:

- os 4 de roteamento da página estão idênticos;
- "spends the code once per mount" passou a conferir a chamada da API com `{ oobCode: "code-1" }`, um nível
  abaixo do `mutate("code-1")` mockado de antes, e roda em StrictMode com `rerender`;
- os 4 casos de cartão (`success`, `AUTH_SESSIONS_NOT_REVOKED`, outro código, erro genérico) mantêm todas as
  asserções e rodam com e sem StrictMode. Ganharam contagem de `confirm` e `logout`.

O `afterEach(cleanup)` saiu do arquivo, mas o `apps/app/vitest.setup.ts` já registra o mesmo `cleanup`, como a
§6 do checklist pede. `VerifyEmailResult` ganhou 6 casos que não existiam. Total: 20, o número do handoff.

**Comentários.** Os três comentários novos (`client.ts` na classe do erro, em `notifySignedOut` e no
`reportNotConfiguredOnce`; o do hook) explicam um porquê não evidente e não citam o fluxo.

## Correções aplicadas

- `packages/auth/client.ts:148-169`: `warnNotConfiguredOnce` virou `reportNotConfiguredOnce`. Quando faltam só
  algumas das quatro variáveis obrigatórias, registra `console.error` ("Firebase client configuration is
  incomplete, sign-in is unavailable. Missing: …"). Quando faltam todas, o `console.warn` de antes. A página
  continua de pé nos dois casos e a mensagem traduzida do login não muda. As duas chamadas (`:294`, `:309`)
  foram renomeadas.

Antes, para uma única `NEXT_PUBLIC_FIREBASE_API_KEY` definida em produção: um `warn`, invisível no
`errors-in-console` do Lighthouse e fácil de perder num deploy. Depois: um `error` listando as três que faltam.

## Raio de impacto

- Contrato novo de `@repo/auth/client`: `AUTH_CLIENT_NOT_CONFIGURED_CODE`, `AuthClientNotConfiguredError`,
  `isAuthClientConfigured`. Nenhuma assinatura existente mudou.
- Consumidores de `@repo/auth/client` lidos: `packages/auth/provider.tsx`, `apps/app/shared/lib/googleSignInApi.ts`,
  `apps/app/shared/hooks/useEmailVerification.ts`, `apps/app/shared/hooks/useSignedInRedirect.ts`,
  `apps/app/.../account/(hooks)/useSignInMethodMutations.tsx`, `apps/app/.../confirm-email/(hooks)/useEmailVerificationCode.ts`
  e os dois formulários da landing (`isNewAccount`, que não depende de configuração). Todos chamam as ações
  dentro de `mutationFn`, função `async` ou `.catch`, então o erro tipado vira erro tratado, não exceção de
  render.
- Chave nova `auth/client-not-configured` nos 3 idiomas, dentro de `packages.auth.provider.firebase.error`.
  Nenhum `apiErrors` mexido.
- `verify-email`: só os dois componentes da pasta trocam a fonte do estado. Markup, textos e estilos iguais.

## Verificar no `/test`

Prioridade pela afirmação que sustenta o corte.

1. **B1, código gasto uma vez em `next dev`** (maior risco do item B). Com o emulador, abrir o link real de
   `verifyAndChangeEmail` e o de `VERIFY_EMAIL` em `pnpm dev`. Contar os `POST` de confirmação no painel de rede
   ou no log da API: esperado 1 por link, e o cartão de sucesso em até 5 s. Reabrir o mesmo link: cartão de erro,
   não "Confirmando…". O teste de componente prova o StrictMode em jsdom; não prova o que o Next faz na
   hidratação.
2. **A1 com controle negativo.** O smoke do handoff (5 cargas, `h1` do hero) não tem o estado anterior medido.
   Repetir em `48c4995` num `git worktree` à parte e na branch: `pnpm --filter web build && pnpm --filter web start`
   sem as variáveis, ler `document.querySelector('h1')?.textContent` e o console depois da carga.
3. **A1b, configuração parcial** (comportamento novo desta revisão). Mesmo build da landing com só
   `NEXT_PUBLIC_FIREBASE_API_KEY` definida: página de pé, exatamente um `console.error` com
   `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID` e `NEXT_PUBLIC_FIREBASE_APP_ID`, nenhum
   `warn` do Firebase. A variável é inlined no build, então precisa de build próprio.
4. **A2, login degradado sem rede.** No build sem variáveis, enviar o formulário e clicar em "Entrar com Google"
   em `/pt-br`, `/en` e `/es`: toast com a frase da chave nova e nenhuma requisição a `identitytoolkit` nem a
   `securetoken`.
5. **A3, `next dev` sem variáveis**: 5 cargas de `/pt-br`, sem tela de erro (caminho `MOCK_CONFIG`).
6. **A4, app em build sem variáveis**: `/pt-br/sign-in` de pé e toast traduzido.
7. **A5, regressão com emulador** na landing e na app.
8. **B2 e B3** como no plano (`next start`; `/en`, `/es`, escuro e 390 px no cartão de sucesso).
9. Lighthouse da home sem variáveis: `errors-in-console` sem entrada do Firebase; registrar o 401 do
   `custom-token` sem reprovar por ele.

## Lacunas de teste

| lacuna | veredito |
|--------|----------|
| `signOut` do provider sem configuração sem teste próprio (handoff) | continua aberta, risco baixo: sem cliente não há usuário e o botão não aparece |
| landing sem teste novo (handoff) | fora de escopo: o provider é o mesmo pacote e o teste roda na `apps/app` |
| `logout()`/`reloadCurrentUser()` reais depois da confirmação, só com emulador (handoff) | continua aberta, coberta pelo item 1 da lista acima |
| ramo `console.error` da configuração parcial | nova, aberta. Sugestão: em `firebaseClient.test.ts`, `NODE_ENV=production` com só `NEXT_PUBLIC_FIREBASE_API_KEY`, assinar duas vezes, esperar um `console.error` com os três nomes e nenhum `console.warn` |
| testes de login sem configuração não afirmam ausência de chamada ao Firebase | nova, aberta. Sugestão: `expect(signInWithEmailAndPassword).not.toHaveBeenCalled()` e o mesmo para `signInWithPopup` nos dois testes do provider e no do erro tipado |

## Decisões em aberto

1. **Nome da branch.** Proposta `fix/dev-runtime-resilience`, criada a partir da branch atual. Recomendação:
   separar cada tarefa do working tree na própria branch antes dos commits; se o usuário preferir uma branch só
   para a rodada, ela também precisa de nome válido (a atual não passa no regex).
2. **Configuração parcial em `error`.** Adotei `console.error` com a página de pé. A alternativa mais dura é
   voltar a lançar no caso parcial, o que traz de volta a tela de erro num deploy com uma variável a menos.
   Recomendação: manter como está.

## Gates

| gate | comando | resultado |
|------|---------|-----------|
| lint | `pnpm check` | 1224 arquivos, nenhum erro |
| typecheck | `pnpm turbo run typecheck --filter=@repo/auth --filter=app --filter=web` | 3 de 3 |
| paridade de i18n | `pnpm --filter @repo/internationalization test` | 7 arquivos, 67 testes |

Suíte de `@repo/auth` e `app` não rodada aqui. A minha correção não altera nenhum caminho que os testes atuais
exercitam (a matriz parcial de `firebaseClient.test.ts` não assina; o teste do provider zera as quatro
variáveis e cai no `warn`), mas isso é leitura: o `/test` roda as duas suítes.

Varredura de segredo em `docs/features/dev-runtime-resilience/` e nos testes novos: nenhuma senha, token ou
e-mail real. Os e-mails de teste usam `example.com`.

## Plano de commits

Antes do primeiro: `git diff --cached --stat` vazio (conferido nesta revisão).

1. `feat(internationalization): add copy for sign-in without a Firebase client`
   - `packages/internationalization/translations/packages/auth/index.ts`
2. `fix(auth): keep pages up when the Firebase client is not configured`
   - `packages/auth/client.ts`
   - `packages/auth/__tests__/firebaseClient.test.ts`
3. `test(app): cover AuthProvider and its error copy without Firebase client configuration`
   - `apps/app/__tests__/authProviderWithoutFirebaseConfig.test.tsx`
   - `apps/app/__tests__/authClientNotConfiguredMessage.test.ts`
4. `fix(app): read email action results from the promise so dev StrictMode cannot strand them`
   - `apps/app/app/[locale]/(unauthenticated)/verify-email/(hooks)/useActionCodeOutcome.ts`
   - `apps/app/app/[locale]/(unauthenticated)/verify-email/components/ConfirmEmailChangeResult.tsx`
   - `apps/app/app/[locale]/(unauthenticated)/verify-email/components/VerifyEmailResult.tsx`
   - `apps/app/__tests__/verifyEmailPage.test.tsx`
5. `docs(features): dev-runtime-resilience`
   - `docs/features/dev-runtime-resilience/STATE.md`
   - `docs/features/dev-runtime-resilience/analyze/plan.md`
   - `docs/features/dev-runtime-resilience/develop/handoff.md`
   - `docs/features/dev-runtime-resilience/review/review.md`

`packages/auth/provider.tsx` fica fora: a mudança é de `auth-session-hygiene`. Nenhum arquivo acima é
compartilhado com outra tarefa, então nenhum commit precisa de `git add -p`. PR sugerida:
`fix: keep pages up without Firebase client config and unstick verify-email in dev`.

### Commits realizados

(preenchido pelo orquestrador)
