# Relatório do `/test`: dev-runtime-resilience

Branch: `guilhermebittelbrunn/claude-feat-cycle-backlog` (não protegida; o nome não passa no padrão, e a
proposta do `/review` é `fix/dev-runtime-resilience`). Nenhum commit, branch ou push nesta etapa. O working tree
carrega outras cinco tarefas; só mexi nos dois arquivos de teste abaixo e nos artefatos desta pasta.

Resultado: os 14 critérios passaram, medidos no navegador ou por teste. O controle negativo em `48c4995`
reproduziu a tela de erro em 22 de 22 cargas, e a branch terminou no hero nas mesmas 22. Nenhum defeito de
produção desta tarefa. Fora do escopo ficaram um teste intermitente de outra tarefa e três observações de
Lighthouse e rede.

## Gate do `review`

`review` está `done` no `STATE.md` e não há commit da feature à frente de `main` (o plano de commits espera
aprovação do usuário). O gate está coerente.

## Cobertura

| Comando | Resultado |
|---|---|
| `pnpm --filter @repo/auth test` | 16 arquivos, 231 testes, todos passando (230 do handoff + 1 novo) |
| `pnpm --filter app test` | 168 arquivos, 1502 testes, todos passando |
| `pnpm --filter web test` | 39 arquivos, 347 testes, todos passando |
| `pnpm --filter @repo/internationalization test` (paridade pt-br/en/es + `apiErrors`) | 7 arquivos, 67 testes |
| `pnpm test` (raiz, `turbo test test:emulator`, JDK 21, com cache) | 1ª rodada: 13 de 15 tarefas, falhou `app#test` por 1 teste de outra tarefa (ver "Fora de escopo"). 2ª rodada: 15 de 15, 13 do cache; `api:test` 2067, `api:test:emulator` 304, `app:test` 1502 |
| `pnpm turbo run typecheck --filter=@repo/auth --filter=app` | 2 de 2 |
| `pnpm exec biome check` nos dois arquivos de teste editados | sem achados |

Arquivos desta tarefa rodados isolados depois da edição: `firebaseClient.test.ts` 20 testes;
`authProviderWithoutFirebaseConfig.test.tsx` 3, `authClientNotConfiguredMessage.test.ts` 3 e
`verifyEmailPage.test.tsx` 20, todos passando.

### Testes criados ou reforçados

- `packages/auth/__tests__/firebaseClient.test.ts`: caso novo "com só parte das variáveis obrigatórias,
  registra um erro com as que faltam e não avisa". Com `NODE_ENV=production` e só a chave de API, três
  assinaturas geram um `console.error` com os três nomes ausentes, nenhum `console.warn`, nenhum
  `initializeApp`, e o callback recebe `null`. O teste do erro tipado ganhou
  `expect(signInWithEmailAndPassword).not.toHaveBeenCalled()` e `initializeApp` não chamado.
- `apps/app/__tests__/authProviderWithoutFirebaseConfig.test.tsx`: os testes de login por senha e por Google
  agora afirmam que `signInWithEmailAndPassword`/`signInWithPopup`, `initializeApp` e `getAuth` não foram
  chamados.

## Decisões de custo de teste

| Módulo tocado | Decisão |
|---|---|
| `packages/auth/client.ts` | Unidade em `node`, com `firebase/*` mockado. A decisão de ambiente, o `warn`/`error` e o erro tipado são lógica pura; não precisam de emulador |
| `provider.tsx` consumindo o cliente sem configuração | Componente em jsdom com o `@repo/auth/client` real. Prova o boundary sem processo externo |
| `verify-email/(hooks)/useActionCodeOutcome.ts` e os dois componentes | `verifyEmailPage.test.tsx` em StrictMode cobre os estados e o gasto único. O que o jsdom não prova (hidratação do Next, `logout()` real) foi medido no navegador contra o emulador, sem teste permanente |
| Chave `auth/client-not-configured` | Paridade do pacote de i18n e `authClientNotConfiguredMessage.test.ts` bastam |

Nenhum teste da faixa cara foi criado.

## Verificar no `/test`

| # | Item do `review.md` | Veredito | O que foi medido |
|---|---|---|---|
| 1 | B1, código gasto uma vez em `next dev` | ✅ confirmado | `next dev` de api, app e web contra o emulador. `VERIFY_EMAIL` em `/pt-br`: cartão "E-mail confirmado" em 3,4 s (primeira compilação da rota incluída), 1 `POST /auth/email-verification/confirm` 200, conta com `emailVerified = true`. `verifyAndChangeEmail`: "E-mail alterado" em 1,2 s, 1 `POST /auth/email-change/confirm` 200, endereço novo existe e verificado, `firebaseLocalStorageDb` vazio depois (o `logout()` rodou). Reabrir: 1 `POST` 400 e "Não foi possível confirmar" (1,6 s) / "Não foi possível trocar o e-mail" (1,2 s). Sem código: "Link inválido" em 0,7 s, 0 `POST`. `/en` verificação: "Email confirmed" em 0,9 s, 1 `POST` |
| 2 | A1 com controle negativo | ✅ confirmado | Mesmo instrumento nos dois builds: abre, espera a rede parar e mais 3 s, lê `h1` e console. `48c4995`: 22 de 22 cargas em "Ops, algo deu errado" / "Oops, something went wrong" / "Ups, algo salió mal", sem CTAs de visitante, com `[error] Missing Firebase client configuration…` em todas. Branch: 22 de 22 no `h1` da página ("Monorepo Next.js para quem lança MVPs em série", "Next.js monorepo for teams that ship MVP after MVP", "Monorepo Next.js para quien lanza MVPs en serie", "Preços", "Entrar"), CTAs de visitante no header e exatamente um `[warning] Firebase client not configured, sign-in is unavailable. Missing: …` com os quatro nomes. Cargas: 10 de `/pt-br`, 3 de cada uma de `/en`, `/es`, `/pt-br/pricing`, `/pt-br/sign-in`. A hipótese do plano ("tela de erro em quase toda carga") se confirmou: em toda carga |
| 3 | A1b, configuração parcial | ✅ confirmado | Build com só `NEXT_PUBLIC_FIREBASE_API_KEY` (valor fictício), 5 cargas de `/pt-br`: hero em todas, 1 `[error] Firebase client configuration is incomplete, sign-in is unavailable. Missing: NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN, NEXT_PUBLIC_FIREBASE_PROJECT_ID, NEXT_PUBLIC_FIREBASE_APP_ID` e 0 `warn` por carga. Login nesse build: toast "O login não está disponível neste ambiente." |
| 4 | A2, login degradado sem rede | ✅ confirmado | Landing sem variáveis, `/pt-br`, `/en`, `/es`: senha e Google mostram o toast da chave nova no idioma da rota, a URL fica em `/{locale}/sign-in`, uma aba só, 0 erro no console. Nas 6 cargas a rede registrou só documentos e `POST /api/auth/custom-token` 401; 0 requisição a `identitytoolkit`, `securetoken`, `googleapis`, `firebaseapp` ou `accounts.google`. O mesmo instrumento capturou `identitytoolkit` na passada com emulador, então ele enxerga esses hosts. Dark a 390 px com o toast aberto: sem rolagem horizontal, toast legível no rodapé (texto `lab(95.9 …)` sobre `lab(10.0 …)`) |
| 5 | A3, `next dev` sem variáveis | ✅ confirmado | 5 cargas de `/pt-br`: hero em todas, CTAs de visitante, `[warning] ⚠️  Firebase client not fully configured. Missing: …` (o aviso de `MOCK_CONFIG`), 0 erro |
| 6 | A4, app em build sem variáveis | ✅ confirmado | O build da app passou sem nenhuma variável. 3 cargas de `/pt-br/sign-in` com `h1` "Entrar" e o mesmo `warn`. Senha e Google em pt-br, en e es: toast traduzido, 0 requisição ao Firebase |
| 7 | A5, regressão com emulador | ✅ confirmado | Landing: login por senha (conta 3) faz `signInWithPassword` 200 no emulador, `POST /api/auth/session` 200 e leva a `/pt-br`. App: cadastro (conta 1) e login levam a `/pt-br/onboarding` com `POST /api/auth/session` 200 e `GET /auth/me` 200. Com o emulador configurado, nenhuma carga registra aviso de cliente não configurado |
| 8 | B2 e B3 | ✅ confirmado | B2, `next build && next start` da app contra o emulador e navegador sem sessão (`custom-token` 401): verificação "E-mail confirmado" em 0,5 s, troca "E-mail alterado" em 0,5 s, 1 `POST` 200 cada; reabrir dá 400 e cartão de erro; sem código, "Link inválido" sem `POST`. B3 em `next dev`: "Email changed" em `/en` no escuro e "Correo cambiado" em `/es` a 390 px (`scrollWidth` 390), 1 `POST` cada |
| 9 | Lighthouse da home sem variáveis | ✅ confirmado | Ver a seção abaixo |

## Lighthouse

`lighthouse@12.8.2`, mobile, home `/pt-br` do build sem variáveis, 5 rodadas seguidas, nenhum build rodando ao
mesmo tempo.

| rodada | load average (1 min) | perf | a11y | best practices | SEO | LCP (ms) | TBT (ms) | CLS |
|---|---|---|---|---|---|---|---|---|
| 1 | 5,68 | 85 | 100 | 96 | 83 | 4372 | 90 | 0 |
| 2 | 4,91 | 91 | 100 | 96 | 83 | 3444 | 101 | 0 |
| 3 | 4,66 | 66 | 100 | 96 | 83 | 4109 | 923 | 0 |
| 4 | 4,49 | 88 | 100 | 96 | 83 | 3930 | 56 | 0 |
| 5 | 4,22 | 88 | 100 | 96 | 83 | 3921 | 47 | 0 |

Mediana de performance 88. A rodada 3 teve TBT de 923 ms; atribuo à carga da máquina, sem prova. O elemento de
LCP foi o parágrafo do hero ("Troque marca, domínio e credenciais…") nas 5. `errors-in-console` reprovou nas 5
com as mesmas duas entradas, nenhuma do Firebase: o 401 de `POST /api/auth/custom-token` (esperado, fora de
escopo) e um 404 de `/pt-br/-/icon.png`. SEO 83 vem de `hreflang` e `canonical` em `localhost`.

## Evidências e2e

O texto acima é a prova. Os prints ficam em `test/e2e/` e o `.gitignore` os descarta:

- `01-web-signin-toast-dark-390.png`: login da landing no escuro a 390 px com o toast "O login não está
  disponível neste ambiente." aberto no rodapé, formulário inteiro visível;
- `02-change-en-dark.png`: cartão "Email changed" em `/en` no escuro, ícone de confirmação verde e botão
  "Sign in";
- `03-change-es-390.png`: cartão "Correo cambiado" em `/es` a 390 px, botão "Entrar" na largura do cartão.

Em todas as telas o título do cartão é o elemento que vence; o botão primário é o único acento.

Os links de verificação foram emitidos pelo próprio emulador (`accounts:sendOobCode` com `VERIFY_EMAIL` e
`VERIFY_AND_CHANGE_EMAIL`) e lidos em `/emulator/v1/projects/demo-next-boilerplate/oobCodes`, em vez de pedidos
pela tela da conta. A tela da conta exige `RESEND_TOKEN`, e não quis apontar a API para o Resend de verdade. A
página só consome o `oobCode` e o `mode`, então o link é o mesmo que o e-mail levaria.

## Ambiente do e2e

Todas as portas estavam livres no início; subi e derrubei tudo:

- `next start` da landing na 3001 (build sem variáveis e build parcial, um de cada vez), `next dev` da landing
  na 3001, `next start` da app na 3000 sem variáveis;
- controle negativo: `git worktree add --detach` de `48c4995` no scratchpad, `pnpm install --offline`, build da
  landing e `next start` na 3101. Worktree removido com `git worktree remove --force` e `git worktree prune`;
  `git worktree list` não o mostra mais;
- emulador (`pnpm emulators`, JDK 21 do Homebrew), `next dev` de api (3002), app (3000) e web (3001) com o env
  montado por `buildStackEnv` da suíte e2e; depois `next start` da app contra o mesmo emulador.

Teardown por PID (processo pai e o que escutava a porta); o emulador saiu com `SIGINT`. Um `next-server` da app
ficou com uma conexão em `CLOSED` e só saiu com `kill -9` no PID que eu tinha subido. Ao fim, 3000, 3001, 3002,
3101, 9099, 8080, 9199, 4001, 4400, 4500 e 9150 sem processo escutando.

`apps/web/.next` foi reconstruído sem variáveis no fim, para não deixar o build com a chave fictícia da
configuração parcial. `apps/app/.next` ficou com o build apontado para o emulador (`demo-next-boilerplate`).
Os dois são ignorados pelo git.

## Lacunas

| Lacuna | Origem | Veredito |
|---|---|---|
| Ramo `console.error` da configuração parcial sem teste | review | fechada: teste novo em `firebaseClient.test.ts`, e medido no navegador (A1b) |
| Testes de login sem configuração não afirmavam ausência de chamada ao Firebase | review | fechada: asserções novas no teste do provider e no do erro tipado; no navegador, 0 requisição a host do Firebase |
| `logout()`/`reloadCurrentUser()` reais depois da confirmação | handoff | fechada: `emailVerified = true` depois da verificação e usuário do Firebase removido do navegador depois da troca |
| Landing sem teste novo | handoff | saiu de escopo; o comportamento foi medido no navegador em 22 cargas |
| `signOut` do provider sem configuração sem teste próprio | handoff | continua aberta, risco baixo: sem cliente não há usuário e o botão não aparece |
| Controle negativo do item B no navegador (tela presa em `48c4995` em `next dev`) | plano | não refeito. O vermelho em StrictMode está no handoff (6 de 20) e o defeito foi visto no navegador pelo `/test` de `signup-email-verification`. Aqui só medi o estado corrigido |

## Fora de escopo, para registrar

1. **Teste intermitente de outra tarefa.** `apps/app/__tests__/confirmEmailClient.test.tsx` ("offers to send a
   code when none is live, naming the masked address") falhou uma vez no `pnpm test` da raiz, com load average
   perto de 16: o `findByRole` do botão "Enviar código" esgotou o tempo padrão de 1 s. Passou 3 de 3 vezes
   isolado e na segunda rodada da raiz. O arquivo é da tarefa de `confirm-email`, não rastreado. Sugestão para
   quem cuida dela: dar um `timeout` maior a esse `findByRole`, ou esperar o fim da consulta de status antes de
   procurar o botão.
2. **404 de `/pt-br/-/icon.png`** no `errors-in-console` da landing. Não conferi se já acontece em `main`.
3. **App sem `NEXT_PUBLIC_API_URL`** chama `GET /auth/sign-in/email-link` na própria origem, que redireciona
   para o login. Sem relação com o Firebase; o plano não pedia a app sem a URL da API.

## Estado de dev alterado

Só no emulador, que morreu com o processo: contas `qa-dev-runtime-resilience-1`, `-2`, `-3`, `-4`, `-5`, `-9` e
`-10@example.com`; as trocas criaram os endereços `-6`, `-7`, `-8` e `-11`. Nenhuma conta em projeto real,
nenhum dado em Firestore real. A senha das contas de emulador não foi gravada em arquivo do repositório.
