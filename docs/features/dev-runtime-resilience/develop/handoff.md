# Handoff do develop: dev-runtime-resilience

Plano: `analyze/plan.md`. Dois itens, sem arquivo em comum entre eles e sem arquivo em comum com as outras
tarefas do working tree. `packages/auth/provider.tsx` aparece como modificado no `git status`, mas a mudança é
de outra tarefa; este develop não editou o arquivo.

## Blueprint → arquivos

| item do plano | arquivos |
|---------------|----------|
| 10.2 chave `auth/client-not-configured` | `packages/internationalization/translations/packages/auth/index.ts` (pt-br, en, es) |
| 10.1 cliente sem configuração | `packages/auth/client.ts` |
| testes do 10.1 | `packages/auth/__tests__/firebaseClient.test.ts` (editado), `apps/app/__tests__/authClientNotConfiguredMessage.test.ts` (novo), `apps/app/__tests__/authProviderWithoutFirebaseConfig.test.tsx` (novo) |
| 10.3 hook | `apps/app/app/[locale]/(unauthenticated)/verify-email/(hooks)/useActionCodeOutcome.ts` (novo) |
| 10.4 componentes | `verify-email/components/ConfirmEmailChangeResult.tsx`, `verify-email/components/VerifyEmailResult.tsx` |
| teste do item B | `apps/app/__tests__/verifyEmailPage.test.tsx` (reescrito) |

## Contrato

`@repo/auth/client` ganhou três exports: `AUTH_CLIENT_NOT_CONFIGURED_CODE`, `AuthClientNotConfiguredError` e
`isAuthClientConfigured()`. `subscribeToIdTokenState` e `subscribeToAuthState` não lançam mais quando falta
configuração fora de desenvolvimento: avisam uma vez com `console.warn` (só os nomes das variáveis) e notificam
`null` depois de uma microtarefa. O `unsubscribe` chamado antes cancela a notificação. As ações que dependem de
`getAuthClient()` continuam lançando, agora com o erro tipado e a mesma mensagem de antes.

`getFirebaseApp` e `isAuthClientConfigured` decidem pela mesma função (`resolveClientConfig`), então as duas não
divergem. O caminho de desenvolvimento com `MOCK_CONFIG` e o do emulador ficam como estavam.

Consumidores: os listados na seção 3 do plano. Nenhuma assinatura mudou. Nenhum DTO ou action do SDK mudou.

## Códigos de erro

Nenhum `error.code` de API novo, então `apiErrors` fica intocado. O código novo é do cliente
(`auth/client-not-configured`) e mora em `packages.auth.provider.firebase.error` nos três idiomas, onde o
`FormattedError` já procura códigos do Firebase.

## Desvios

1. **O teste da mensagem traduzida saiu de `packages/auth` para `apps/app`.** O plano o colocava em
   `packages/auth/__tests__/clientNotConfiguredMessage.test.ts`. Lá ele não resolve
   `@repo/shared/utils/helpers/formattedError`: o `package.json` do `@repo/shared` só exporta `./utils`, o
   barril de `helpers` não reexporta o `default` do `FormattedError`, e o Vitest do pacote `auth` não tem o alias
   `@repo` que a `apps/app` tem. Em vez de mexer na config de teste do pacote, o arquivo virou
   `apps/app/__tests__/authClientNotConfiguredMessage.test.ts`, onde os outros testes já importam o
   `FormattedError` desse jeito. O conteúdo é o do plano.
2. **O teste do `AuthProvider` não força `NODE_ENV=production`.** O script `test` roda com `NODE_ENV=test`, que já
   cai no ramo sem configuração. Trocar para `production` com o React de desenvolvimento já carregado mudaria o
   ambiente do Testing Library sem ganho. O teste também confere o toast do login por senha e do Google, além do
   que o plano pedia.
3. **`firebaseClient.test.ts` ficou mais hermético.** O `stubEnv` agora zera também
   `FIREBASE_AUTH_EMULATOR_HOST` e `NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST`, e o mock de `firebase/auth` ganhou
   `connectAuthEmulator`, que o caso "emulador sem as variáveis" usa. Antes, um shell com a variável do emulador
   exportada mudaria o resultado dos testes existentes.
4. **O error boundary do teste é uma classe com `biome-ignore`** (`lint/style/useReactFunctionComponents`). O
   React só oferece error boundary como classe, e o repo não tem outro precedente.
5. **"Gasta o código uma vez por montagem" agora espera a chamada.** O teste antigo olhava o `mutate` do hook
   mockado, que era síncrono. Com o hook real, a `mutationFn` roda depois de algumas microtarefas, então o teste
   espera a chamada com `waitFor`, drena cinco macrotarefas e só então confere que houve exatamente uma.

Nenhuma decisão do plano se mostrou errada.

## Vermelho antes da correção

Todos os testes novos foram escritos e rodados antes de qualquer mudança no código de produção.

- `pnpm --filter @repo/auth exec vitest run __tests__/firebaseClient.test.ts`: 11 falhas. O teste do erro tipado
  falhou com `The instanceof assertion needs a constructor but undefined was given`, os seis da matriz com
  `isAuthClientConfigured is not a function` e os quatro de assinatura com o `throw` de
  `Missing Firebase client configuration`.
- `apps/app`, `vitest run __tests__/authClientNotConfiguredMessage.test.ts`: 3 falhas
  (`AuthClientNotConfiguredError is not a constructor`).
- `apps/app`, `vitest run __tests__/authProviderWithoutFirebaseConfig.test.tsx`: 3 falhas. Na primeira,
  `expected <div></div> to be null` na busca pelo texto do boundary, ou seja, o boundary renderizou. As outras
  duas ficaram com `loading` em `true`. O console registrou `Error: Missing Firebase client configuration` três
  vezes, uma por montagem.
- `apps/app`, `vitest run __tests__/verifyEmailPage.test.tsx`: 6 falhas de 20, exatamente os seis casos dentro de
  `StrictMode`. O DOM das falhas mostrava "Confirmando o novo e-mail…" (8 ocorrências no log) e "Confirmando seu
  e-mail…" (4). Os mesmos seis casos sem `StrictMode` passaram, o que reproduz a tabela da volta 3 do review de
  `auth-session-hygiene`.

Depois da correção: os quatro arquivos passam (19, 3, 3 e 20 testes).

## O que medi sobre a hipótese do item A

A hipótese do planejador é que a tela de erro aparece em quase toda carga de build sem as variáveis. Não medi o
estado anterior no navegador; isso continua com o `/test`, com o controle negativo em `48c4995`. O que medi:

- Em jsdom, antes da correção, o erro do efeito chegou ao boundary nas 3 montagens de 3 (teste do provider acima).
  Pela leitura do código o `throw` é determinístico, e o jsdom concorda. Isso não prova o que o navegador pinta.
- Depois da correção, smoke em `next build && next start` da landing na porta 3191, sem `apps/web/.env.local` e sem
  as variáveis no shell: 5 cargas de `/pt-br` com `agent-browser`, espera de 3 s, leitura de
  `document.querySelector('h1').textContent` e do console. Nas 5, o `h1` foi o título do hero, nenhuma linha com
  `Missing Firebase client configuration` e exatamente um `warning` com os quatro nomes de variável.
- No mesmo build, envio do formulário de `/{locale}/sign-in` em pt-br, en e es: o toast (`[data-sonner-toast]`)
  trouxe a frase da chave nova em cada idioma e a página continuou em `/{locale}/sign-in`.

O servidor foi derrubado pelo PID guardado e a porta 3191 ficou livre (`lsof -sTCP:LISTEN` vazio). O build deixou
`apps/web/.next` com saída de produção, que é ignorado pelo git. Nenhum screenshot foi salvo.

## Gate de design (DESIGN.md §5)

Nenhum markup, texto de tela ou estilo mudou nos dois itens. Os componentes de `/verify-email` trocaram só a fonte
do estado.

1. Específico: não se aplica, a tela não mudou.
2. Evidência: passo pulado, não houve decisão visual.
3. Estados: carregando, sucesso, erro, aviso de sessões e link inválido estão cobertos por teste de componente
   (`verifyEmailPage.test.tsx`), lendo o texto do DOM. Não renderizei em navegador.
4. Conteúdo: nenhum texto novo em JSX; a frase nova está no dicionário dos três idiomas.
5. Hierarquia: inalterada.
6. Limites: tema escuro, 390 px e os cartões de `/verify-email` no navegador ficaram para o `/test`.

## Validação

| gate | comando | resultado |
|------|---------|-----------|
| typecheck e testes | `pnpm turbo run typecheck test --filter=@repo/auth --filter=app --filter=web --filter=@repo/internationalization --continue` | 14 de 14 tarefas. `@repo/auth` 230 testes, `app` 1502, `web` 347, `@repo/internationalization` 67 (inclui paridade) |
| lint | `pnpm check` | 1224 arquivos, nenhum erro |

A primeira rodada do typecheck pegou um erro de tipo no `it.each` da matriz em `firebaseClient.test.ts`, corrigido
com o tipo explícito da tabela.

## A verificar no `/test`

- A1 com controle negativo: o mesmo procedimento do smoke em `48c4995` num `git worktree` à parte. Sem isso, a
  hipótese "tela de erro em quase toda carga" continua sem medida em navegador.
- Lighthouse (`pnpm lighthouse --port <porta>`, 5 rodadas): `errors-in-console` sem entrada do Firebase. Ver se o
  401 do `POST /api/auth/custom-token` aparece ali.
- A2: clique em "Entrar com Google" no build sem variáveis. Esperado o mesmo toast e nenhuma requisição ao
  `identitytoolkit`. Não testei o clique no navegador; o teste de componente cobre o caminho até o toast.
- A3: landing em `next dev` sem variáveis, 5 cargas. O caminho `MOCK_CONFIG` não mudou, mas não subi o dev.
- A4: app em `next build && next start` sem as `NEXT_PUBLIC_FIREBASE_*`, tela de login de pé e toast traduzido.
- A5: regressão com emulador na landing e na app.
- B1 e B2: os links reais de verificação e troca de e-mail em `next dev` e em `next start`, com contagem de `POST`
  de confirmação. Não abri `/verify-email` no navegador.
- B3: cartão de sucesso da troca em `/en` e `/es`, escuro e 390 px.

## Lacunas de teste conhecidas

- O `signOut` do provider sem configuração lança o erro tipado e vira toast pelo mesmo `onError`, mas não tem teste
  próprio. Sem configuração não há usuário logado, então o botão não aparece na prática.
- A landing não tem teste novo. O provider é o mesmo pacote e o teste de componente roda na `apps/app`.
- Os testes de `/verify-email` mockam o `apiClient` e o `@repo/auth/client`. O efeito real do `logout()` e do
  `reloadCurrentUser()` depois da confirmação só aparece com o emulador, no `/test`.

## Decisões em aberto

Nenhuma nova. As perguntas P1 a P5 do plano seguem com a decisão adotada lá; nada do que medi as contradiz.
