# Revisão: higiene da sessão no login (`auth-session-hygiene`)

- **Escopo:** só os arquivos desta tarefa (provider de auth, formulários de login da app e da landing, `ClientLayout`
  da landing, `user-merge.ts` e os testes), lidos contra o [`docs/review-checklist.md`](../../../review-checklist.md),
  o [`analyze/plan.md`](../analyze/plan.md) e o [`develop/handoff.md`](../develop/handoff.md). O working tree tem
  outras tarefas da mesma rodada do `/cycle` sem commit; nenhum arquivo delas foi lido como parte desta revisão nem
  editado. Rodada autônoma, 2026-11-28.
- **Spec:** nenhuma (tarefa direta, itens 5 a 7 da fila de `specs/reference/AUDIT.md`). O que foi implementado bate
  com o corte do plano: três correções, sem contrato, rota, Firestore nem i18n.
- **Bloqueante:** nenhum na primeira volta. O `/test` achou um 🟡 de produção que esta revisão deixou passar (landing
  logada perde o `Authorization`); a correção está na seção [Volta 2](#volta-2).

## Branch

| campo | valor |
|---|---|
| atual | `guilhermebittelbrunn/claude-feat-cycle-backlog` |
| regex na atual | `BRANCH INVALIDA` (prefixo `guilhermebittelbrunn/` não é projeto, `claude-feat-cycle-backlog` não é `<type>/<title>`) |
| situação da atual | sem commit à frente de `origin/main`, sem upstream, índice vazio (`git diff --cached --stat` sem saída) |
| proposta | `fix/auth-session-hygiene`, criada a partir da atual (base `main` em `48c4995`) |
| regex na proposta | `OK: fix/auth-session-hygiene` |
| por que sem `<project>` | o diff cruza `apps/api`, `apps/app`, `apps/web` e `packages/auth`; com vários apps a regra manda omitir o projeto |
| por que não criada agora | a rodada do `/cycle` não cria branch e o working tree mistura tarefas. A criação fica para quando o usuário aprovar o plano de commits |

## Achados

| sev. | arquivo:linha | problema | ação |
|---|---|---|---|
| 🟢 | `apps/app/__tests__/signInFormAuthHeader.test.tsx` | Arquivo novo na `app` repetia `afterEach(() => cleanup())`, que o `apps/app/vitest.setup.ts` já registra (checklist §6). | Corrigido: saíram o bloco, o import `cleanup` e o `afterEach` do `vitest`. |
| 🟢 | `packages/auth/provider.tsx:320` e `:390` com `apps/web/app/[locale]/clientLayout.tsx:15-19` | O provider publica o `accessToken` **antes** de o cookie ser aceito. Na landing, o `ClientLayout` grava o header nesse intervalo e o remove quando a recusa zera o token. O estado final está certo (sem header); a janela é a duração do `POST`, e na tela de login nada chama o `apiClient` nela. | Registrado, sem mudança. Mover o `setAccessToken` para depois da gravação mexe no laço de sessão recusada. |
| 🟢 | `packages/auth/provider.tsx:329-330` com `clientLayout.tsx:19` | Com usuário Firebase persistido e falha na gravação do cookie (rede), o `accessToken` vai a `null` e a landing passa a chamar a API sem `Authorization`, mesmo com o `user` ainda presente. Antes o header ficava. Coerente com "sem sessão, sem credencial", mas é mudança de comportamento fora do login. | Registrado. As chamadas da landing que dependem de auth são poucas (`contact.send` aceita anônimo); nenhuma regressão encontrada lendo `apps/web`. |
| ✅ | `packages/auth/provider.tsx:188-214`, `:370` | Dedupe por ID token: leitura de concorrência abaixo, sem caminho em que o cookie deixa de ser gravado quando devia. | Aprovado por leitura; a contagem na rede fica para o `/test`. |
| ✅ | `apps/web/__tests__/signUpAnalytics.test.tsx:258`, `:261-267` | Asserção invertida pelo `/develop`. Corrige o teste, não afrouxa (justificativa abaixo). | Aceito. |
| ✅ | `apps/app/app/[locale]/(unauthenticated)/sign-in/components/SignInForm.tsx:106-110`, `apps/web/app/[locale]/sign-in/components/sign-in-form-client.tsx:86`, `:138-144` | As escritas do `Authorization` saíram; os imports `UserCredential` e `apiClient` também, sem sobra. | OK. |
| ✅ | `apps/api/(shared)/lib/user-merge.ts`, `apps/api/__tests__/userMergeArchivedProfile.test.ts` | `getMergedUserFromIdToken` e o mock `getCurrentUser` removidos; `git grep -n getMergedUserFromIdToken -- apps packages` sai vazio. Os seis casos de `getMergedUserByUid` ficaram intactos. | OK. |
| ✅ | comentários | O único comentário novo (`provider.tsx:194-195`) explica a corrida, que não é óbvia lendo o código, e não cita o fluxo. | OK. |
| ✅ | artefatos | Varredura de `docs/features/auth-session-hygiene/` por senha, token, chave e e-mail real: nada. Os e-mails citados são `@example.com`. | OK. |

## A dedupe lida com olhar de concorrência

O registro `sessionWriteRef` guarda `{ idToken, written }`. Com o mesmo token devolve a promessa guardada; com token
diferente grava e substitui; na falha apaga o registro se ainda for o dela (`provider.tsx:196-203`); no `DELETE`
(`:207`) e no observador com `null` (`:370`) também apaga. A referência a `written` dentro do próprio `.catch` é
segura: callback de promessa nunca roda no mesmo tique, então `written` já está atribuído.

| caminho | leitura |
|---|---|
| login (senha, link, cadastro, Google da landing) | observador e `onAuthSuccess` pedem com o mesmo token (`credential.user` é o mesmo objeto, `getIdToken()` devolve o cache). Uma requisição, mesmo resultado para os dois. |
| renovação de hora em hora | a renovação troca o token. Se o cookie existe, `refreshSessionCookie` responde `refreshed`/`skipped` e nada é gravado; se sumiu, `no-session` grava com o token novo, que não bate com o registro. Sem mudança. |
| renovação durante uma gravação em andamento | token novo grava e substitui o registro; a falha tardia da gravação antiga não apaga o registro novo (comparação por `written`). |
| troca de usuário | todo login novo emite ID token novo, então nunca cai no atalho. |
| impersonação | não passa pelo cookie: os headers `x-*` e o token são do `AuthRequestPanelProvider`; o usuário Firebase não muda. Sem efeito. |
| saída (nesta aba ou noutra da mesma origem) | o observador recebe `null` e o `DELETE` também zera; o próximo login grava. Coberto pelo T5. |
| SSO por custom token | `loginWithCustomToken` gera token próprio; a renovação acha o cookie e não grava. Sem efeito. |
| sessão encerrada (`expired`/`revoked`) | `handleSessionEnded` desloga, o observador recebe `null` e o registro é apagado. |
| sessão recusada | as duas chamadas recebem a mesma recusa quando se sobrepõem; o registro é apagado na falha e a nova tentativa grava (T3). |
| falha de rede no `POST` | `fetch` rejeita, o registro é apagado, a próxima chamada grava. |
| cookie some com o mesmo token | só quem apaga o cookie sem trocar o token e sem passar pelo `null` do observador regrava errado. Na mesma origem não há esse caminho. Entre origens (sair na app com a landing aberta), a landing só pede gravação de novo com token novo (renovação ou login), então também não cai no atalho. Recarregar recria o provider. Risco residual do plano (Q6), sem gatilho encontrado. |

Conclusão: nenhum caminho em que o cookie deixa de ser gravado quando devia.

## O desvio em `signUpAnalytics.test.tsx`

As duas asserções vieram com a PR #73 (`5829ea3`), que acrescentou o evento `sign_up` ao `onSuccess` do Google no
formulário de login da landing. Elas garantiam que a escrita do header continuava acontecendo junto do evento, ou
seja, fixavam o comportamento que o item 1 desta tarefa remove por ser o defeito (header de quem foi recusado).

A responsabilidade de manter o header da landing logada mudou de lugar: agora é do `ClientLayout`, que segue o
`accessToken` do provider, e o `clientLayoutAuthHeader.test.tsx` prova gravar, remover e regravar. As asserções do
evento `sign_up` não mudaram. Então a troca para `not.toHaveBeenCalled()` corrige o teste e não afrouxa nada: o que
ele garantia continua garantido, só que no componente que passou a ser dono. A asserção nova é trivialmente verdadeira
hoje (o formulário nem importa o `apiClient`), e serve de trava contra a escrita voltar.

## O `ClientLayout` no caminho feliz

> Esta seção está errada no ponto da janela. A leitura considerou só os caminhos que publicam o token e não o que o
> zera de forma assíncrona: a tentativa de SSO da carga (`adoptSharedSession`) pode responder depois do login e zerar o
> `accessToken`. O `/test` mediu o efeito e a [Volta 2](#volta-2) corrige. O texto original fica abaixo.

O `accessToken` é publicado em `establishSession` (`provider.tsx:390`) e em `applySignedInUser` (`:320`) antes do
`POST` e da navegação. O efeito do `ClientLayout` roda no commit seguinte, bem antes de `onAuthSuccess` chegar ao
`router.push` (`:417`). O layout fica montado no `[locale]`, então a navegação não o desmonta e o header continua lá.
Não há janela em que uma chamada sai sem header logo depois de um login aceito. O cadastro da landing
(`sign-up-form-client.tsx:48-51`) grava o header e chama a API em seguida; o `accessToken` já tem o mesmo token nessa
hora, o `ClientLayout` não o remove e o axios lê os defaults na chamada.

Ganho que o plano já apontava: o header agora acompanha a renovação, porque o `accessToken` muda a cada token novo e
o `user` do Firebase não mudava.

## O achado novo do handoff: gravação depois de deslogar

> Decisão revista na [Volta 2](#volta-2): a correção do defeito do `/test` usa o mesmo contador e fecha este item
> junto, com teste. O backlog `session-write-after-sign-out` não é mais necessário.

O observador que já estava esperando a renovação quando `onAuthSuccess` desloga continua e chama `syncSessionCookie`;
com o registro apagado pelo `null`, ele grava. Existia antes desta tarefa.

A correção é barata (um contador de geração incrementado no ramo `null` do observador e conferido em
`applySignedInUser` antes de gravar, por volta de seis linhas). Não apliquei aqui porque:

- ela suprime gravações, que é justamente o eixo em que um erro deixa a pessoa sem cookie;
- mexe no laço de sessão recusada, que o `/test` desta tarefa vai medir (F7 e F9), e mudaria a contagem esperada no
  meio da rodada;
- precisa de teste de corrida novo, e criar ou rodar teste não é desta etapa.

Vira item de backlog: `session-write-after-sign-out` (🟢, P), com o desenho acima. Se entrar, o F7 passa a dar 1
`POST` também com o init script que responde sem rede.

## Correções aplicadas

| arquivo | mudança |
|---|---|
| `apps/app/__tests__/signInFormAuthHeader.test.tsx` | sai o `afterEach(() => cleanup())` e os imports `cleanup` e `afterEach`; o setup da `app` já faz a limpeza depois de cada teste |

## Raio de impacto

Nenhum contrato mudou: `AuthContextType`, SDK, rotas e `error.code` são os mesmos. `syncSessionCookie` é interno ao
provider. Consumidores do `AuthProvider`: `apps/app` (via `AppDesignProvider`) e `apps/web` (layout raiz), os dois
cobertos pela leitura acima. `getMergedUserFromIdToken` não tinha chamador. `getCurrentUser` segue exportado por
`@repo/auth/server` para os outros usuários.

## Verificar no `/test` (volta 1, já medida)

O handoff não mediu nada em navegador. Contar `POST /api/auth/session` com `page.on("request")` (método `POST`,
caminho exato, origin da tela), como no §8 do plano.

1. **F1, F2, F3, F5, F6: 1 `POST` por login.** É a afirmação que sustenta o item 2; hoje só os testes com `fetch`
   mockado a provam. Repro: login aceito em cada fluxo, contar a partir do clique até a tela de destino.
2. **F7 e F9 podem contar 2.** Com o init script do laço respondendo o `POST` sem rede, a recusa chega antes de a
   renovação voltar, o registro é apagado e o observador grava de novo. Não é regressão (era 2). Se medir 2, repetir
   com o script atrasando a resposta recusada em cerca de 300 ms: com a sobreposição real, o esperado é 1. Registrar
   os dois números.
3. **Header depois da recusa (F7 app, F8 landing).** Na app, "Esqueci a senha" pela navegação client-side e envio;
   na landing, `/contato` pelo menu e envio. A requisição seguinte do `apiClient` sai **sem** `Authorization`.
4. **Caminho feliz da landing (F5).** Depois do login aceito, o envio do contato leva `Authorization: Bearer …`. O T8
   só prova que o `ClientLayout` chama `setAuthorizationHeader`; a integração com o provider real não tem teste.
5. **F4 (Google da app): 2 `POST`.** Fora de escopo; registrar o número.
6. **Regressão E2E:** `signIn.spec.ts`, `signUp.spec.ts`, `crossAppSignOut.spec.ts`.
7. **Suítes do provider sem mudar asserção:** `sessionExpiredSignOut.test.tsx`, `authProviderSessionNotEstablished.test.tsx`,
   `postLoginFullPageNavigation.test.tsx`, `authProviderLanguageSwitch.test.tsx`, `useSignedInRedirect.test.tsx`,
   `authHeaderOwnership.test.tsx`. O handoff diz que passam; esta revisão não rodou a suíte.

## Lacunas de teste (volta 1)

| lacuna (do handoff) | veredito |
|---|---|
| `ClientLayout` com o `AuthProvider` real (o T8 mocka o `useAuth`) | continua aberta; coberta pelo item 3 e 4 da lista acima |
| ordem "a gravação recusada termina antes de o observador pedir" sem teste | continua aberta; é o mecanismo do item 2 acima e do backlog `session-write-after-sign-out` |

Nenhuma lacuna nova. As correções desta revisão não fecharam nenhuma.

## Decisões em aberto (volta 1)

1. **Gravação depois de deslogar.** Recomendação: backlog (`session-write-after-sign-out`, P), fora desta PR.
   Revista na volta 2: corrigida aqui.
2. **Nome da branch.** Recomendação: `fix/auth-session-hygiene`, criada a partir da branch atual na hora dos commits.
3. **Teste do provider junto do `fix(auth)` ou separado.** As regras pedem um commit por pacote; o teste mora em
   `apps/app`. Recomendação: commit `test(app)` separado, logo depois do `fix(auth)`.

## Gates estáticos (volta 1)

| gate | comando | resultado |
|---|---|---|
| typecheck | `pnpm turbo run typecheck --filter=app --filter=web --filter=api --filter=@repo/auth` | 4/4, 3 do cache (a `app` rodou por causa da edição no teste) |
| lint | `pnpm check` | `Checked 1187 files`, sem erro |
| paridade de i18n | não rodada | nenhum arquivo de tradução tocado |
| suíte Vitest | não rodada (é do `/test`) | o handoff registra app 161/1435, web 37/343, api 138/1992, auth 16/219 |

## Volta 2

### O defeito

O `/test` mediu ([`test/report.md`](../test/report.md), seção "Defeito"): numa landing aberta em contexto novo, se o
login termina antes de o `POST /api/auth/custom-token` da carga responder, o contato enviado depois sai sem
`Authorization` (2/2 no primeiro login depois de subir a landing, 2/2 com a rota atrasada em 2,5 s; 5/5 com header
no servidor aquecido).

Causa, confirmada por teste: o observador recebe `null` na carga e `adoptSharedSession` espera o `custom-token`. O login
acontece nesse meio tempo e publica o `accessToken`. Quando o `custom-token` volta `401`, `adoptSharedSession` faz
`setAccessToken(null)` por cima do login, e o `ClientLayout`, que agora segue o `accessToken`, remove o header. A
corrida já existia no provider; antes o `ClientLayout` seguia o `user`, que esse caminho não zera. Esta tarefa expôs o
defeito, então conta como regressão da rodada. A minha leitura da primeira volta afirmou que não havia janela sem
header depois de um login aceito e errou: olhei quem publica o token e não quem o zera de forma assíncrona.

### A correção

`packages/auth/provider.tsx`: um contador `idTokenEventRef` incrementado a cada evento do observador. Cada evento leva
um `isSuperseded()` que fica verdadeiro quando chega um evento mais novo. Trabalho assíncrono de um evento antigo não
desfaz o que o mais novo fez:

| ponto | antes | agora |
|---|---|---|
| `adoptSharedSession`, depois do `custom-token` recusado | `setAccessToken(null)` sempre | só se nenhum evento mais novo chegou |
| ramo `null` do observador, `setLoading(false)` | sempre que não está adotando | idem, e só se o evento ainda é o mais novo |
| `applySignedInUser`, depois do `getIdToken()` | publica o token | sai sem publicar se o evento ficou velho |
| `applySignedInUser`, depois da renovação | age sobre o resultado | sai sem agir se o evento ficou velho; é aqui que a gravação depois de deslogar deixa de acontecer |
| `applySignedInUser`, `catch` | `setAccessToken(null)` | só se o evento ainda é o mais novo; o tratamento de `expired`/`revoked` continua sempre |

O ternário que traduz o erro em motivo de encerramento saiu para `rejectedSessionEndReason`, no nível do módulo, para a
função caber no limite de complexidade do Biome. Sem mudança de comportamento ali.

Por que pular o evento velho é seguro: o evento mais novo tem a própria execução. Se ele é `null`, a pessoa saiu e não
há cookie a gravar nem token a publicar. Se ele traz um usuário, a execução dele publica o token, pede a renovação e
grava se faltar cookie. O último evento nunca fica velho, então sempre há uma execução que termina o trabalho e baixa
o `loading`. `onAuthSuccess` não passa pelo observador e não muda.

O que fica de fora: se a tentativa de SSO velha **aceita** (havia cookie compartilhado) e o login manual aconteceu no
meio, `loginWithCustomToken` ainda troca o usuário. Exige cookie de outra app e login antes de a rota responder;
comportamento anterior, sem mudança aqui.

**O item 1 não reabre.** A recusa zera o token por caminhos que não passam pelo guarda: o `catch` de `establishSession`
e o ramo `null` do observador quando a tentativa de SSO já foi feita (`bootstrapAttemptedRef`), que zera na hora, sem
`await`. A alternativa de o `ClientLayout` deixar de remover o header foi descartada porque reabriria exatamente o
header depois da recusa (F8).

### Medição

Três casos novos em `apps/app/__tests__/authProviderSessionWriteOnce.test.tsx`, no `describe` "trabalho de um evento
antigo do observador não sobrescreve o mais novo":

| caso | provider sem a correção | com a correção |
|---|---|---|
| login conclui com o `custom-token` da carga pendente; o `custom-token` responde `401` depois: o `accessToken` continua o do login, `loading` falso, 1 `POST` | falha: `expected null to be 'id-token'` | passa |
| login recusado na hora com a renovação pendente; o `logout` emite `null`; a renovação responde `AUTH_NO_SESSION` depois: continua 1 `POST` e token nulo (o F7/F9 com o init script instantâneo) | falha: `expected [...] to have a length of 1 but got 2` | passa |
| controle: usuário emitido sem evento mais novo, renovação pendente que responde `AUTH_NO_SESSION`: grava 1 vez | passa | passa |

`renderProvider` ganhou a opção `waitForLoading: false` (a carga fica em `loading` enquanto o `custom-token` não
responde) e o `fetch` mockado responde `/api/auth/custom-token` por `server.customToken`.

Suítes: `pnpm turbo run test --filter=app --filter=web --filter=@repo/auth` verde, app 161 arquivos / 1438 testes, web
38 / 346, auth 16 / 219. As seis suítes do provider (`sessionExpiredSignOut`, `authProviderSessionNotEstablished`,
`postLoginFullPageNavigation`, `authProviderLanguageSwitch`, `useSignedInRedirect`, `authHeaderOwnership`) seguem sem
diff e verdes. A contagem da web inclui um arquivo de outra tarefa da rodada.

### Verificar no `/test` (volta 2)

1. **O defeito.** Landing em contexto novo, `custom-token` atrasado 2,5 s no navegador, login com a conta do seed,
   contato pelo menu e envio: `POST /contact` com `Authorization: Bearer …`. Repetir sem atraso no primeiro login
   depois de subir a landing.
2. **F7 e F9 com o init script instantâneo.** Esperado agora 1 `POST` (era 2). No F9 `init:0`, depois da primeira
   tentativa recusada, nenhum cookie de sessão válido com a pessoa deslogada.
3. **F8.** Depois da recusa na landing, o contato continua sem `Authorization` (prova de que o item 1 não reabriu).
4. **Regressão de contagem.** F1, F2, F3, F5, F6 seguem com 1 `POST`; F4 com 2.
5. **SSO entre apps.** Entrar na app e abrir a landing em seguida: a landing adota a sessão (usuário presente, contato
   com header). E2E `crossAppSignOut.spec.ts`, `signIn.spec.ts`, `signUp.spec.ts`.

### Lacunas de teste (volta 2)

| lacuna | veredito |
|---|---|
| `ClientLayout` com o `AuthProvider` real | continua sem teste automatizado; medida no navegador (item 1 acima) |
| ordem "a gravação recusada termina antes de o observador pedir" | **fechada aqui** pelo segundo caso novo |
| gravação depois de deslogar | **fechada aqui** pelo mesmo caso |
| risco residual Q6 | fora de escopo, como no `/test` |

### Gates estáticos (volta 2)

| gate | comando | resultado |
|---|---|---|
| typecheck | `pnpm turbo run typecheck --filter=app --filter=web --filter=api --filter=@repo/auth` | 4/4; como o turbo respondeu do cache, `tsc --noEmit` rodou direto em `packages/auth` e `apps/app`, sem erro |
| lint | `pnpm check` | `Checked 1189 files`, sem erro |
| testes | `pnpm turbo run test --filter=app --filter=web --filter=@repo/auth` | verde (números acima) |

### Correções aplicadas (volta 2)

| arquivo | mudança |
|---|---|
| `packages/auth/provider.tsx` | `idTokenEventRef` e `isSuperseded` por evento do observador; guardas em `adoptSharedSession`, no `setLoading` do ramo `null` e em `applySignedInUser`; `rejectedSessionEndReason` no nível do módulo |
| `apps/app/__tests__/authProviderSessionWriteOnce.test.tsx` | três casos novos, `emitIdToken`, `server.customToken` e a opção `waitForLoading` |

## Volta 3

### A suspeita

O `/test` de `signup-email-verification` (`docs/features/signup-email-verification/test/report.md`, achado 3, fluxo
12) viu `/pt-br/verify-email?mode=verifyAndChangeEmail&oobCode=…` da app parada em "Confirmando o novo e-mail…" por
mais de 20 s, com `POST /auth/email-change/confirm` respondendo 200 e a troca feita. Hipóteses do QA: (a) o `logout()`
da mutation não resolve com o provider desta tarefa; (b) o StrictMode do `next dev` solta a mutation chamada no
`useEffect`. O QA rodou em `next dev`.

### Leitura

- `ConfirmEmailChangeResult.tsx` chama `mutate(oobCode)` dentro de um `useEffect`, protegido por `submittedRef` para
  gastar o código uma vez só, e mostra o `AuthPending` enquanto a mutation não está em `isSuccess` nem `isError`.
- A `mutationFn` (`apps/app/shared/hooks/useEmailVerification.ts:24-37`) chama a API e depois `logout()` de
  `@repo/auth/client`, que é o `signOut` do Firebase. O provider não participa: ele só reage ao evento `null` do
  observador e não põe nada na fila de operações do Firebase Auth nesse caminho (`loginWithCustomToken` só roda quando
  a sessão compartilhada é adotada, e o `custom-token` responde 401). Nenhum `loading` do provider envolve a página.
- `@tanstack/react-query` 5.90.20: `useMutation` assina o `MutationObserver` por `useSyncExternalStore`. No
  StrictMode de desenvolvimento o React desmonta e remonta os efeitos logo depois da primeira montagem. A ordem fica:
  assina, `mutate` (o observador entra na mutation), desassina (`onUnsubscribe` tira o observador da mutation),
  assina de novo. O `MutationObserver` não tem `onSubscribe`, então não volta para a mutation, e o `submittedRef`
  impede o segundo `mutate`. A mutation termina sem avisar ninguém e a tela fica no estado inicial.
- O `next dev` liga o StrictMode no App Router quando `reactStrictMode` não está no config
  (`next/dist/build/define-env.js`, `__NEXT_STRICT_MODE_APP`), e nem `apps/app/next.config.ts` nem
  `packages/next-config` definem a opção. Em `next build && next start` o StrictMode não duplica efeitos.

### Teste

Matriz num teste descartável em `apps/app/__tests__` (apagado depois): `ConfirmEmailChangeResult` real com o
`useEmailVerification` real, `apiClient.authApi.confirmEmailChange` resolvendo, `logout` emitindo `null` ao
observador, `fetch` respondendo 401 `AUTH_NO_SESSION`. Variáveis: StrictMode ligado ou não; sem provider, com o
provider deste working tree, ou com o provider de `main` (`48c4995`, copiado para o teste); com ou sem usuário
Firebase na carga.

| StrictMode | provider | usuário na carga | tela | `confirm` | `logout` |
|---|---|---|---|---|---|
| não | nenhum | não | sucesso | 1 | 1 |
| não | atual | não | sucesso | 1 | 1 |
| não | atual | sim | sucesso | 1 | 1 |
| não | `main` | não | sucesso | 1 | 1 |
| não | `main` | sim | sucesso | 1 | 1 |
| sim | nenhum | não | presa em "Confirmando" | 1 | 1 |
| sim | atual | não | presa em "Confirmando" | 1 | 1 |
| sim | atual | sim | presa em "Confirmando" | 1 | 1 |
| sim | `main` | não | presa em "Confirmando" | 1 | 1 |
| sim | `main` | sim | presa em "Confirmando" | 1 | 1 |

`logout()` resolveu em todos os casos. O que decide é o StrictMode, com ou sem provider.

### Veredito

Não é regressão do provider desta tarefa. É a combinação, que já existe em `main`, de `mutate` dentro de `useEffect`
com o guarda de execução única e o StrictMode do desenvolvimento. Em produção não deve acontecer. Não mexi em código:
a tela é de outra área e outro revisor está editando a vizinha `confirm-email/`.

O que a leitura não explica: o `/test` de `account-email-change` (2026-09-29) viu o cartão de sucesso em `next dev`.
Naquele commit (`f377c84`) a app estava em `next@16.0.0`; hoje está em `16.4.6`, subida na PR #64. React Query
continuava em 5.90.20. A troca de versão do Next é a diferença mais provável, mas é hipótese: não medi.

Achado para o backlog (🟢, P, `verify-email-strict-mode-pending`): `ConfirmEmailChangeResult` e, pelo mesmo padrão,
`VerifyEmailResult` dependem do observador da mutation para sair do estado inicial. Uma saída é guardar o resultado
em estado local a partir da promessa de `mutateAsync`, que resolve mesmo com o observador desligado.

### Como o QA confirma

1. `pnpm --filter app build && pnpm --filter app start` (sem StrictMode duplicando efeitos) e o mesmo link: esperado o
   cartão "E-mail alterado".
2. `main` num `git worktree add ../scallop-main 48c4995` com `pnpm install`, `next dev` em porta livre e o mesmo link:
   esperado preso em "Confirmando", o que prova que é anterior a esta rodada. Não usar `git stash`, que é compartilhado
   entre worktrees.

### Gates

Nada mudou em código nesta volta. Os gates da volta 2 continuam valendo; as seis suítes do provider seguem sem diff.

## Plano de commits

Revisto na volta 2. Ordem: `api` → `auth` → `app` → `web` → artefatos. Conferir `git diff --cached --stat` vazio antes
do primeiro e `git show --stat --oneline HEAD` depois de cada um. `apps/web/__tests__/localeSegment.test.ts` e
`apps/web/app/[locale]/(home)/page.tsx` são de outra tarefa e não entram.

A correção da volta 2 entra no mesmo commit do provider: separar exigiria `git add -p` em `provider.tsx`, e a dedupe e o
guarda são a mesma unidade (o que o observador grava e publica). Os casos novos ficam no mesmo arquivo de teste.

1. `refactor(api): remove unused getMergedUserFromIdToken`
   - `apps/api/(shared)/lib/user-merge.ts`
   - `apps/api/__tests__/userMergeArchivedProfile.test.ts`
2. `fix(auth): write the session cookie once per ID token and ignore stale token events`
   - `packages/auth/provider.tsx`
3. `test(app): cover the session cookie write and stale ID-token events`
   - `apps/app/__tests__/authProviderSessionWriteOnce.test.tsx`
4. `fix(app): stop the sign-in form from writing the Authorization header`
   - `apps/app/app/[locale]/(unauthenticated)/sign-in/components/SignInForm.tsx`
   - `apps/app/__tests__/signInFormAuthHeader.test.tsx`
5. `fix(web): keep the Authorization header in step with the session`
   - `apps/web/app/[locale]/clientLayout.tsx`
   - `apps/web/app/[locale]/sign-in/components/sign-in-form-client.tsx`
   - `apps/web/__tests__/clientLayoutAuthHeader.test.tsx`
   - `apps/web/__tests__/signInFormRedirect.test.tsx`
   - `apps/web/__tests__/signUpAnalytics.test.tsx`
6. `docs(features): auth-session-hygiene`
   - `docs/features/auth-session-hygiene/` (inteira, depois do `/test`)

Título de PR sugerido: `fix: auth session hygiene on sign-in`.

### Commits realizados

(preenchido pelo orquestrador)
