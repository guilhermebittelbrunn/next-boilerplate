# QA: higiene da sessão no login (`auth-session-hygiene`)

- **Data:** 2026-11-28, rodada autônoma do `/cycle`.
- **Branch:** `guilhermebittelbrunn/claude-feat-cycle-backlog` (não protegida; a branch `fix/auth-session-hygiene` só
  nasce quando o usuário aprovar os commits). Nada foi commitado.
- **Resultado:** `test = done` na volta 2. A volta 1 terminou `blocked` com um critério falhando (a landing logada
  perdia o `Authorization` quando o login vencia a tentativa inicial de SSO). O `/review` corrigiu o provider e a volta
  2 mediu o defeito fechado, o `session-write-after-sign-out` fechado junto e nenhuma regressão nos outros fluxos.

## Volta 2 (depois da correção do provider)

A correção está em `packages/auth/provider.tsx`: um contador `idTokenEventRef` e um `isSuperseded()` por evento do
observador, para que o trabalho assíncrono de um evento antigo (a tentativa de SSO, a renovação) não desfaça o que um
evento mais novo fez. Detalhe na seção "Volta 2" do `review/review.md`. Mesmo instrumento da volta 1, com `app` e `web`
rebuildadas antes do `next start` (os `.next` tinham build de outra medição).

### Verificar no `/test` (volta 2)

| item | veredito | medição |
|---|---|---|
| 1. O defeito: contato com `Bearer` com o `custom-token` atrasado 2,5 s e no primeiro login frio | **confirmado** | `custom-token` 401 atrasado 2,5 s: Bearer em 2/2. Primeiro login depois de subir a landing, sem atraso: Bearer em 3/3 (três subidas). Servidor quente sem atraso: Bearer em 2/2. Na volta 1 os dois primeiros casos davam ausente |
| 2. F7 e F9 com o init script instantâneo: 1 `POST`; F9 sem cookie válido com a pessoa deslogada | **confirmado** | F7 `init:0`: 1 `POST` (2/2; era 2). F9 `init:0`, 1ª tentativa: 1 `POST`, recusado, e nenhum `access-token` no navegador (2/2; na volta 1 a gravação do observador passava e deixava o cookie). `route:0` também caiu para 1 em F7, F8 e F9 (era 2) |
| 3. F8 continua sem header depois da recusa | **confirmado** | `POST /contact` sem `Authorization` em `init:0`, `route:0` e `route:real` |
| 4. Regressão de contagem | **confirmado** | F1 1, F2 1, F3 1, F4 2, F5 1, F6 1. O `agent-browser` repetiu F5: `refresh` 401, `session` 200, e o `POST /contact` seguinte com `Authorization: Bearer` |
| 5. SSO entre apps e E2E | **confirmado** | Login na app e landing aberta em seguida no mesmo contexto: `POST /api/auth/custom-token` da landing 200, botão "Sair" visível, e-mail do contato preenchido com a conta, `POST /contact` com Bearer. E2E `signIn`, `signUp`, `crossAppSignOut`: 16/16 |

Em todas as recusas da volta 2: um alerta por vez ("Não foi possível iniciar sua sessão. Tente entrar novamente."),
nenhuma navegação de documento, URL em `/pt-br/sign-in`, e a segunda tentativa do F9 com 1 `POST` chegando ao painel.

### Testes (volta 2)

| comando | resultado |
|---|---|
| `pnpm test` na raiz, com cache e `JAVA_HOME` no JDK 21 | 15/15 tarefas; app 1438 (3 casos novos do `/review`), web 346, api 1992, `@repo/auth` 219, `api:test:emulator` 284 |
| `pnpm --filter app exec vitest run __tests__/authProviderSessionWriteOnce.test.tsx` | 10/10 |
| `pnpm --filter e2e exec playwright test signIn signUp crossAppSignOut` | 16/16, 1,4 min |
| seis suítes do provider | sem diff no arquivo, verdes dentro do `pnpm test` |

Não criei teste: os três casos novos de `authProviderSessionWriteOnce` cobrem a corrida no nível de componente, e o
que só a rede mostra foi medido no navegador.

### Lacunas (volta 2)

| lacuna | veredito |
|---|---|
| `ClientLayout` com o `AuthProvider` real | medida no navegador nas duas voltas; continua sem teste automatizado |
| ordem "a gravação recusada termina antes de o observador pedir" | **fechada**: teste do `/review` e medição (1 `POST` com recusa instantânea) |
| gravação depois de deslogar (`session-write-after-sign-out`) | **fechada**: teste do `/review` e medição (F9 sem cookie) |
| SSO velho aceito trocando o usuário depois de um login manual | fora de escopo, registrado pelo `/review`; exige cookie de outra app e login antes da rota responder. Não medido |
| risco residual Q6 | fora de escopo |

### Ambiente (volta 2)

Portas livres no começo, nada reutilizado. O `playwright test` subiu e derrubou a própria stack. Para a sonda subi
emulador, `api` (`next dev`), `app` e `web` (`next start`, a `web` reiniciada duas vezes para os logins frios), cada um
no próprio grupo de processo, e derrubei pelo grupo; as nove portas saíram vazias no `lsof`. Sessão `qa-ash2` do
`agent-browser` fechada. Contas `qa-auth-session-hygiene-4@example.com` (senha), `-5` e `-6` (Google) só no emulador,
que sumiram com ele. `apps/app/.next` e `apps/web/.next` ficaram com o build desta medição (emulador; a `web` com
`NEXT_PUBLIC_APP_SUPPORT_EMAIL=support@example.com`).

## Volta 1

Tudo daqui para baixo é a primeira medição, antes da correção do provider. Fica como histórico do defeito.

## Cobertura

| comando | resultado |
|---|---|
| `pnpm turbo run test --filter=app --filter=web --filter=api --filter=@repo/auth` (com cache, sem `--force`) | app 161 arquivos / 1435 testes; web 38 / 346; api 138 / 1992; `@repo/auth` 16 / 219; todos verdes. `app` e `api` rodaram (cache miss), `web` e `auth` vieram do cache |
| `pnpm --filter app exec vitest run` nos 8 arquivos do provider e do formulário | 54/54. Inclui os 7 casos de `authProviderSessionWriteOnce` e o de `signInFormAuthHeader` |
| `pnpm test` na raiz, com `JAVA_HOME` no JDK 21 | 15/15 tarefas; `api:test:emulator` 284/284; `e2e:test` 41/41 |
| `pnpm --filter e2e exec playwright test signIn signUp crossAppSignOut` | 16/16 (4 setup, 7 chromium, 5 mobile), 3,4 min |
| `git grep -n getMergedUserFromIdToken -- apps packages` | vazio |
| paridade de i18n | não rodada à parte: nenhum arquivo de tradução no diff. A suíte de `@repo/internationalization` passou dentro do `pnpm test` |
| typecheck | não remedido: o `/review` mediu 4/4 e esta etapa não mexeu em código |

Os seis arquivos de teste do provider que o plano mandou manter (`sessionExpiredSignOut`,
`authProviderSessionNotEstablished`, `postLoginFullPageNavigation`, `authProviderLanguageSwitch`, `useSignedInRedirect`,
`authHeaderOwnership`) não têm diff no working tree. A `web` tem 346 testes contra os 343 do handoff porque outra tarefa
da rodada acrescentou um arquivo; nada desta feature.

Não criei teste. Ver "Decisões de custo".

## Critérios de aceite

| critério | status | meio | número medido |
|---|---|---|---|
| Login aceito pelo provider grava uma vez (F1, F2, F3, F5, F6) | ✅ | e2e (sonda Playwright, `context.on("request")`), F1 também no `agent-browser` | 1 `POST` em cada fluxo |
| Google da app segue com duas (F4) | ✅ | e2e | 2 `POST` |
| Recusa na app sem `Authorization` (F7) | ✅ | e2e | `POST /auth/password/reset-request` sem header nos 4 instrumentos |
| Recusa na landing sem `Authorization` (F8) | ✅ | e2e | `POST /contact` sem header nos 4 instrumentos |
| Um alerta, uma carga, formulário | ✅ | e2e | no máximo 1 alerta na tela; 0 navegação de documento; URL `/pt-br/sign-in` |
| Recusa grava uma vez no tempo do servidor | ✅ | e2e | 1 com tempo real ou 300 ms; 2 com resposta instantânea |
| Nova tentativa grava e entra (F9) | ✅ | e2e | 1 `POST` na 2ª tentativa; painel em 1 carga |
| Landing logada manda `Authorization` (F5) | ❌ na volta 1, ✅ na volta 2 | e2e | Bearer em 5/5 com servidor aquecido; ausente em 2/2 no primeiro login depois de subir a landing e em 2/2 com o `custom-token` atrasado |
| `getMergedUserFromIdToken` removida | ✅ | `git grep` + suíte da `api` | 0 ocorrências; 1992 testes |
| Suítes do provider sem mudar asserção | ✅ | unit/componente | 54/54, sem diff nos arquivos |
| Renovação sem mudança (F10) | ✅ | componente | T6 e `sessionExpiredSignOut` verdes |
| Regressão E2E | ✅ | Playwright do repo | 16/16 |

## Verificar no `/test` (lista do `review.md`)

| item | veredito | medição |
|---|---|---|
| 1. F1, F2, F3, F5, F6: 1 `POST` por login | **confirmado** | 1 em cada. F1 deu 1 também pelo `network requests` do `agent-browser`: `refresh` 401, `session` 200, e `refresh` 200 depois da carga completa |
| 2. F7 e F9 podem contar 2; repetir com 300 ms | **confirmado** | F7: 2 com o init script instantâneo, 1 com 300 ms. F9 (1ª tentativa): 2 instantâneo, 1 com 300 ms. Instrumento extra: `context.route` respondendo 401 na hora deu 2; `context.route` deixando o servidor responder e trocando a resposta por 401 (tempo real) deu 1 em F7 (2 execuções), F8 e F9 |
| 3. Header depois da recusa (F7 app, F8 landing) | **confirmado** | `POST /auth/password/reset-request` e `POST /contact` saem sem `Authorization` nos quatro instrumentos |
| 4. Caminho feliz da landing (F5) leva `Bearer` | **derrubado em parte** | Leva com o servidor aquecido. Sem header quando o login vence a tentativa inicial de SSO. Ver "Defeito" |
| 5. F4: registrar o número | **confirmado** | 2 `POST` |
| 6. E2E de regressão | **confirmado** | 16/16 |
| 7. Suítes do provider sem mudar asserção | **confirmado** | 54/54, arquivos sem diff |

## Defeito (corrigido na volta 2)

🟡 **A landing perde o `Authorization` quando o login termina antes da tentativa inicial de SSO.**

Repro (landing em `next start`, emulador com o seed):

1. Abrir `/pt-br/sign-in` da landing num contexto novo, sem cookie e sem usuário Firebase.
2. Entrar com `user@example.com` antes de o `POST /api/auth/custom-token` responder. Acontece sozinho no primeiro login
   depois de subir a landing; para reproduzir sempre, atrasar a resposta dessa rota em 2,5 s no navegador.
3. Esperar `/pt-br`, abrir o contato pelo menu e enviar.

Esperado: `POST /contact` com `Authorization: Bearer …`. Medido: sem o header (2/2 frio, 2/2 com atraso; 5/5 com
header quando o servidor estava aquecido e nada foi atrasado).

Linha do tempo medida no primeiro login frio: `refresh` 401 `AUTH_NO_SESSION` em 1246 ms, `custom-token` 401
`AUTH_NO_SESSION` em 1276 ms, `session` 200 em 1381 ms. Depois de recarregar a página o header volta.

Causa, por leitura de `packages/auth/provider.tsx`: o observador recebe `null` na carga e chama `adoptSharedSession`,
que espera o `custom-token`. Enquanto isso o login acontece, o observador recebe o usuário e `applySignedInUser` publica
o `accessToken`. Quando o `custom-token` volta 401, `adoptSharedSession` faz `setAccessToken(null)` (`:349`/`:355`) por
cima do login. O `ClientLayout` agora segue o `accessToken` e remove o header. A corrida já existia no provider; antes
ela não aparecia na landing porque o `ClientLayout` seguia o `user`, que não é zerado nesse caminho, e o formulário
gravava o header direto. Essa comparação com o código anterior é leitura, não medição: não rodei `main`. A app não
sente o defeito: navega por carga completa e o provider renasce.

Impacto hoje: pequeno, porque a única chamada autenticada que a landing faz é o contato, que aceita anônimo. O header só
volta com recarga ou com a renovação do token (até uma hora).

Correção sugerida (hipótese para o `/review`/`/develop`): um contador de geração incrementado a cada evento do
observador; depois do `await bootstrapFromSessionCookie()`, se a geração mudou, `adoptSharedSession` não mexe no
`accessToken` (nem em `loading`). É o mesmo desenho que o `review.md` propôs para `session-write-after-sign-out`, então
as duas correções cabem juntas. Teste barato no padrão de `authProviderSessionWriteOnce`: o observador emite `null` com
o `fetch` do `custom-token` pendente, emite o usuário, o `custom-token` resolve 401, e o `accessToken` exposto continua
o token do login.

## Decisões de custo de teste

| módulo tocado | decisão |
|---|---|
| `packages/auth/provider.tsx` | Os 7 casos de `authProviderSessionWriteOnce` (componente, `fetch` mockado) cobrem a dedupe. A contagem na rede foi medida no navegador, sem `.test.ts` novo: o que a rede acrescenta é a ordem real entre renovação e gravação, e isso depende do tempo do servidor. O teste do defeito acima é da faixa barata e fica para quem corrigir |
| `apps/app/.../SignInForm.tsx` | `signInFormAuthHeader` já prova que o formulário não grava o header |
| `apps/web/.../clientLayout.tsx` e `sign-in-form-client.tsx` | `clientLayoutAuthHeader` (3 casos) e o caso novo de `signInFormRedirect` cobrem a escrita e a remoção do header. A integração com o provider real foi medida no navegador (F5, F8) |
| `apps/api/(shared)/lib/user-merge.ts` | remoção; `userMergeArchivedProfile` e a suíte da `api` bastam |

Nenhum teste da faixa cara foi criado.

## Evidências no navegador

### Por que uma passada só (pt-br, claro, desktop)

O diff não mexe em layout, cópia nem estilo, e o alerta da recusa nos três idiomas já foi medido pelo `/test` de
`app-auth-refused-session-reload-loop`. O que importa aqui é a rede: quantos `POST` e qual header. Gate de 6 perguntas
do `DESIGN.md`: não se aplica, sem superfície visual nova.

### Instrumento

- `app` e `web` em `next build` + `next start` (`NODE_ENV=production`) com o ambiente de `apps/e2e/support/stackEnv.ts`;
  a `web` com `NEXT_PUBLIC_APP_SUPPORT_EMAIL=support@example.com` a mais, sem o qual a tela de contato não mostra o
  formulário. `api` em `next dev` (o build dela exige credencial do Admin SDK). Emulador com o seed.
- Sonda Playwright descartável no scratchpad da sessão, com o `@playwright/test` de `apps/e2e`, um contexto limpo por
  caso. Conta `POST /api/auth/session` por `context.on("request")` (método e caminho exatos) e lê os headers de cada
  requisição à `api` por `request.allHeaders()`.
- Recusa por quatro instrumentos: init script que embrulha `window.fetch` e responde 401 `AUTH_INVALID_TOKEN` na hora
  (`init:0`) ou depois de 300 ms (`init:300`), contando em `sessionStorage` porque a requisição não chega à rede;
  `context.route` respondendo 401 na hora (`route:0`); e `context.route` deixando o servidor processar e trocando a
  resposta por 401 (`route:real`), com o cookie que o servidor gravou apagado em seguida.
- Alertas: `[data-sonner-toast]` lidos a cada 150 ms por 5 s.
- `agent-browser` 0.27.0 repetiu F1 em sequência: login, `network requests --method POST --filter api/auth/session`, e
  um print do painel (`test/e2e/01-f1-painel.png`, descartado pelo `.gitignore`). O print saiu no tema escuro, que é o
  padrão do navegador do `agent-browser`; mostra o painel "Olá" com "Entidades 4", "Ativas 3" e o sino com "13".

### Fluxos aceitos

| fluxo | `POST /api/auth/session` | `refresh` | documentos depois do clique | destino |
|---|---|---|---|---|
| F1 app, senha | 1 | 2 | `/pt-br` | painel |
| F2 app, link por e-mail (código do emulador) | 1 | 2 | `/pt-br/sign-in/email-link`, `/pt-br` | painel |
| F3 app, cadastro (`qa-auth-session-hygiene-1@example.com`) | 1 | 2 | `/pt-br`, `/pt-br/onboarding` | onboarding |
| F4 app, Google (`qa-auth-session-hygiene-2@example.com`) | **2** | 2 | popup, `/pt-br`, `/pt-br/onboarding` | onboarding |
| F5 landing, senha | 1 (6 execuções) | 1 | nenhum (navegação client-side) | `/pt-br` da landing |
| F6 landing, Google (`qa-auth-session-hygiene-3@example.com`) | 1 | 1 | só o popup | `/pt-br` da landing |

O segundo `refresh` da app é o do provider na carga completa do painel, que responde 200 com o cookie já gravado.

### Recusas

| caso | `init:0` | `init:300` | `route:0` | `route:real` |
|---|---|---|---|---|
| F7 app: `POST` | 2 | 1 | 2 | 1 (2 execuções) |
| F7: `Authorization` no `reset-request` | ausente | ausente | ausente | ausente |
| F8 landing: `POST` | 2 | 1 | 2 | 1 |
| F8: `Authorization` no `/contact` | ausente | ausente | ausente | ausente |
| F9 1ª tentativa: `POST` (recusados) | 2 (1) | 1 (1) | 2 (2) | 1 (1) |
| F9 2ª tentativa: `POST` / chegou ao painel | 1 / sim | 1 / sim | 1 / sim | 1 / sim |

Em todos os casos de recusa: um alerta por vez, "Não foi possível iniciar sua sessão. Tente entrar novamente.", nenhuma
navegação de documento e URL em `/pt-br/sign-in`. No `F9 init:0` a segunda gravação da primeira tentativa passou e
deixou um cookie válido com a pessoa deslogada; é o `session-write-after-sign-out` do backlog.

## Lacunas herdadas

| lacuna | veredito |
|---|---|
| `ClientLayout` com o `AuthProvider` real (T8 mocka o `useAuth`) | **fechada no navegador** (F5, F8). Foi essa medição que achou o defeito. Continua sem teste automatizado |
| Ordem "a gravação recusada termina antes de o observador pedir" sem teste | **continua aberta**. Medida no navegador (2 `POST` com recusa instantânea, 1 com tempo real); o teste fica com `session-write-after-sign-out` |
| Gravação depois de deslogar | **continua aberta**, reproduzida no `F9 init:0`. Backlog |
| Risco residual Q6 (mesmo token, cookie apagado no mesmo documento) | **fora de escopo**; sem gatilho encontrado no percurso |

## Ambiente do e2e

Todas as portas (3000, 3001, 3002, 8080, 9099, 9199, 4001, 4400, 4500) estavam livres no começo; nada foi reutilizado.

- O `playwright test` subiu e derrubou o próprio emulador, `api`, `app` e `web`.
- Para a sonda subi, cada um no próprio grupo de processo: `pnpm emulators`, `api` (`next dev -p 3002`), `app`
  (`next start -p 3000`) e `web` (`next start -p 3001`; reiniciada duas vezes, para rebuild e para medir o primeiro
  login frio). Derrubei pelo grupo (SIGINT no emulador, SIGTERM nos outros) e as nove portas saíram vazias no `lsof`.
- Sessão `qa-ash` do `agent-browser` fechada.
- A sonda e os logs ficaram no scratchpad da sessão, fora do repo. No repo só entrou `test/e2e/01-f1-painel.png`
  (ignorado pelo git).

## Estado de dev alterado

- Contas `qa-auth-session-hygiene-1@example.com` (senha), `-2` e `-3` (Google) criadas **só no emulador**, que roda sem
  `--export-on-exit`; sumiram ao derrubá-lo. Nenhuma conta no projeto Firebase real, nada para o `docs/PRE-PRODUCTION.md`.
  A senha das contas de emulador é a do seed, documentada em `docs/SETUP.md`.
- `apps/app/.next` e `apps/web/.next` ficaram com o build de produção apontado para o emulador; a `web` com
  `NEXT_PUBLIC_APP_SUPPORT_EMAIL=support@example.com`. Os dois diretórios são ignorados. `pnpm dev` não usa esse build;
  um `next start` sem rebuild usaria.

## Cross-check

| eixo | situação |
|---|---|
| `apps/app` × `apps/web` | os dois medidos; o defeito é só da `web` (navegação client-side depois do login) |
| comum × admin × impersonação | só conta comum; impersonação não passa pela gravação do cookie (leitura do `/review`), sem passada |
| `subscription` × `simple` | não se aplica |
| light × dark, mobile × desktop, 3 idiomas | sem mudança visual; passada em pt-br, claro, desktop. O E2E rodou também em mobile |
