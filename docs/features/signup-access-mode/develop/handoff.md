# Handoff: decidir quem pode criar conta

Branch `feat/signup-access-mode`, com a implementação commitada por aplicação.
Nenhum app, browser ou screenshot: o que é comportamento abaixo foi medido em teste unitário ou está na lista
"A verificar no `/test`".

## Blueprint e arquivos

| Plano | Arquivos |
|-------|----------|
| 10.1 SDK e shared | `packages/sdk/src/actions/auth/action.ts` (`SignUpAccessMode`, `SignUpAccess`, `signUpAccess()`), `packages/shared/utils/helpers/signUpRefusal.ts` |
| 10.2 arquivos novos da API | `apps/api/(shared)/lib/signup-access-mode.ts`, `signup-refused-error.ts`, `signup-access.ts`, `refused-signup.ts` |
| 10.3 API alterada | `user-merge.ts`, rotas `auth/sign-up`, `auth/sign-in/provider`, `auth/sign-in`, `auth/me`, `users/[id]`, os dois repositórios de convite, `proxy.ts`, `instrumentation.ts` |
| 10.4 variável | `apps/api/env.ts`, `apps/api/.env.example`, `scripts/env-doctor/{rules,codebase,diagnose,features}.mjs`, `scripts/vercel-provision/{variables.mjs,.env.example}` |
| 10.5 auth e app | `packages/auth/provider.tsx`, `apps/app/shared/lib/socialSignInApi.ts`, `apps/app/lib/server/signUpAccess.ts`, `sign-up/page.tsx`, `SignUpClosed.tsx`, `SignUpFormClient.tsx` |
| 10.6 web | `apps/web/shared/lib/signUpAccess.ts`, `sign-up/page.tsx`, `sign-up-closed.tsx`, `sign-up-form.tsx`, `sign-up-form-client.tsx` |
| 10.7 textos | `apiErrors` e `access.*` das duas telas, em pt-br, en e es |
| 10.8 docs | `docs/FORKING.md`, `docs/SECURITY.md`, `docs/PRE-PRODUCTION.md` (item 32), `docs/AUTH-SSO.md` |

## Contrato e erros

`authApi.signUpAccess()` chama `GET /auth/sign-up` com timeout de 3 s e devolve `{ mode, waitlist }`. Quem consome:
`readSignUpAccess` (app) e `loadSignUpAccess` (web).

Códigos novos: `AUTH_SIGN_UP_CLOSED` e `AUTH_SIGN_UP_INVITE_REQUIRED`, ambos 403, com entrada em `apiErrors` nos
três idiomas (paridade: `pnpm --filter @repo/internationalization test`, 108 testes).

## Comportamento medido

| Afirmação | Instrumento |
|-----------|-------------|
| Vazio, espaço e maiúsculas normalizados; valor desconhecido vira `closed` | `signupAccessMode.test.ts` |
| Aberto e fechado não leem convite; convite do admin vale; o de organização exige membros ligados e organização ativa | `signupAccess.test.ts` |
| Convite vencido, aceito ou removido não conta | `signupInvitationLookup.test.ts` (repositório do admin) |
| `POST` recusado não consulta senha vazada nem chama `createUser`; `GET` nos três modos | `signUpAccessRoute.test.ts` |
| Cada condição que impede apagar; conta inexistente conta como apagada; falha do `deleteUser` encerra a sessão; erro de leitura não apaga | `refusedSignup.test.ts` |
| Arquivado vence a trava; perfil existente não a consulta | `userMergeArchivedProfile.test.ts` |
| 403 no login social e no `sign-in`, 401 no `me`, 404 no `users/:id` | testes das quatro rotas |
| `POST /auth/sign-up` conta no limite estrito e o `GET` não | `proxySignUpBudget.test.ts` |
| Valor inválido avisa uma vez sem ecoar o valor e a API sobe | `instrumentation.test.ts` |
| Recusa pela landing desloga, mostra o erro traduzido e rejeita o `mutateAsync` | `apps/app/__tests__/authProviderLastSignInMethod.test.tsx` |
| Recusa não conta como cadastro na medição | `socialSignInApi.test.ts` |
| Páginas: cada modo, com e sem lista, `redirect` na app, sem `<form>` no fechado da web | `signUpPageAccess.test.tsx` (app e web), `signUpAccess.test.ts` |

## Desvios do plano

- `scripts/vercel-provision/__tests__/variables.test.mjs`: `SENDABLE_COUNT` de 76 para 77. O plano não previu; a
  suíte falhava com `77 !== 76`.
- O teste do provider com `onNewAccount` recusado ficou em `apps/app/__tests__`, onde o harness já existe, e não
  em `apps/web`. A regra está em `packages/auth`.
- Um teste a mais, `signupInvitationLookup.test.ts`, para o filtro de convite aberto no repositório do admin.
- Os testes que quebraram precisaram, além do mock de `signup-access`, de `@/env` (`signUpProfile`,
  `authSignUpVerificationCode`) e de `server-only` (`mergedUserPayload`).
- Log extra `[auth] refused-signup-session-failed` quando gravar ou apagar `session` falha (o plano só dizia
  "registrada").

## Decisões tomadas sem pergunta

| # | Decisão | Regra | Produto ou visível |
|---|---------|-------|--------------------|
| 1 | O cartão "Cadastro fechado" não redireciona quem tem sessão Firebase sem cookie, como o formulário faz. O botão leva ao login, que redireciona | least_impact | sim |
| 2 | O cookie de "último método usado" continua gravado quando o login social é recusado | least_impact | sim |
| 3 | Cartão fechado da app com ícone de cadeado (o `AuthCard` prevê); o da web sem ícone, como o cartão do formulário de lá | repo_pattern | sim |
| 4 | `FAIL 26a` do `sloplint` dispensado (abaixo) | repo_pattern | não |
| 5 | `CHANGELOG.md` e `docs/SETUP.md` não mudam: o primeiro é do `/spec --close`, o segundo está fora do plano | repo_pattern | não |

## Atalhos deliberados

- Cartão fechado sem redirecionamento de quem já tem sessão (decisão 1). Rever se alguém relatar que caiu nele
  logado.
- O provider espera `onNewAccount` por 15 s e depois desfaz o login com o aviso de sessão não iniciada. Detalhes no
  retrabalho, no fim do arquivo.
- `hasOpenByEmail` e `listOpenByEmail` leem todos os convites do endereço e filtram em memória. Há um documento
  por escopo e endereço, então o número é pequeno.
- A falha na leitura do modo registra `[auth] sign-up-access-unavailable` sem status nem causa.

## Componente novo (`hallmark`)

Escopo de componente, `docs/DESIGN.md` travado, sem sorteio de tema, scaffold, carimbo ou log.

- Forma: o cartão de autenticação que já existe, com título, explicação e até dois botões em coluna.
- Hierarquia: "Entrar na minha conta" é o primário; a lista de espera é `outline`.
- Movimento: nenhum além do hover e do press de `buttonVariants`.

`sloplint --scope component`, arquivo por arquivo:

| Arquivo | Resultado |
|---------|-----------|
| `sign-up-closed.tsx` (web) | 0 FAIL |
| `SignUpClosed.tsx` (app) | 1 FAIL 26a, 1 REFLEX 26b |
| `SignUpFormClient.tsx` e `sign-up-form-client.tsx` | 1 FAIL 26a e 2 REFLEX 26b cada, iguais ao `HEAD` |

O `FAIL 26a` é falso positivo: o linter lê só o `.tsx`, e o anel de foco vem de `buttonVariants`
(`packages/design-system/components/ui/button.tsx:8`, `focus-visible:ring-[3px]`) e dos `HookForm*`. Não
acrescentei classe repetida para calar o linter. O `REFLEX` de `:active` é o `pressable` da mesma linha.

## Skills de design

| Skill | Efeito |
|-------|--------|
| `hallmark` | o bloco acima |
| `web-design-guidelines` | regras lidas contra o diff; nada mudou (links são `<a>`/`Link`, um `h1` por cartão, ícone `aria-hidden`) |
| `anti-ui-slop`, `thinkui-anti-slop` | gate abaixo; sem chamada a ThinkUI nem Uizze |
| `break-ui` | leitura parcial: a tela só tem texto de dicionário, sem dado variável. Pior caso real é o rótulo em es num botão `whitespace-nowrap` a 390 px, a medir |
| `emil-design-eng`, `mobile-native` | só os títulos lidos; os botões são `lg` (44 px) e herdam o press. Os links de rodapé seguem o padrão existente, menores que 44 px |
| `frontend-design`, `ui-ux-pro-max`, `design-taste-frontend-v1` | puladas: variação de um cartão pronto, sem direção nova |
| skills de movimento, `ask-sonner`, `pick-ui-library` | puladas: sem animação, toast novo ou biblioteca |

Gate da seção 5 do `DESIGN.md`:

1. Específico: não muito, é um estado de autenticação; o texto fala do convite e da lista deste produto.
2. Evidência: passo pulado.
3. Estados: fechado, convite e aberto cobertos em teste; nenhum renderizado.
4. Conteúdo: sem nome de exemplo nem número.
5. Hierarquia: o botão de entrar no fechado, o formulário no convite.
6. Limites: nada foi renderizado.

## Validação

| Comando | Resultado |
|---------|-----------|
| `pnpm --filter <ws> typecheck` (sdk, shared, auth, internationalization, api, app, web) | sem erro |
| `pnpm check` | 2209 arquivos, sem correção pendente |
| `pnpm --filter api exec vitest run` | 299 arquivos, 4187 testes |
| `pnpm --filter app exec vitest run` | 285 arquivos, 2437 testes |
| `pnpm --filter web exec vitest run` | 71 arquivos, 631 testes |
| `pnpm --filter @repo/internationalization test` | 108 testes |
| `pnpm test:scripts` | 235 testes |
| `env-doctor` e `vercel-provision` (`pnpm test` em cada) | 50 e 48 testes |
| `pnpm test:changed` com `JAVA_HOME` no JDK 21 | saída 0, inclusive os testes de emulador relacionados |
| `pnpm unused` | saída 0 |

Com o JDK 17 padrão da máquina, o bloco de emulador do `test:changed` falha antes de rodar.

## A verificar no `/test`

Auditar com `/impeccable audit` o `/sign-up` da app e da web nos modos convite e fechado. Variável na
`apps/api` (`SIGNUP_ACCESS_MODE`), reiniciando a API; lista com `NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED="true"`
na `api` e na `web`; convite gravado direto em `userInvitation` ou `organizationInvitation` no emulador.

1. Conta Google nova recusada some do emulador de Auth, e `session` fica sem documento dela.
2. Aparece um toast na recusa social, sem "sua sessão expirou" junto (o observador troca o token em paralelo).
3. Conta antiga sem perfil (criada direto no Auth): `/sign-in` não entra em laço com a home.
4. Web, depois da recusa: formulário habilitado, sem navegação.
5. API derrubada: `/sign-up` responde em até 3 s com o formulário.
6. O estado certo vem no primeiro HTML (`curl` de `/sign-up`), e o build da web não congela a página
   (`force-dynamic`; o build não foi rodado).
7. Claro, escuro, 390 px e 1440 px, três idiomas.
8. Convidado de organização em modo convite: `/invite`, criar conta, voltar e aceitar.

## Lacunas de teste

- `listOpenByEmail` só é exercitado por mock.
- A consulta por `email` não rodou contra o emulador (a mesma que `purgeByEmail` já faz).
- Sem E2E dos modos restritos (a suíte sobe uma pilha só).

## Pendências

De infraestrutura, as da seção 12 do plano, registradas no item 32 de `docs/PRE-PRODUCTION.md`. Hipótese não
testada: desligar o cadastro pelo cliente no Identity Platform pode bloquear o primeiro login social do
convidado e o `POST /users` sem e-mail.

## Retrabalho depois do `/test` (D1 e D2)

### D1: recusa lenta aparecia como sucesso na web

O provider (`packages/auth/provider.tsx`) corria `onNewAccount` contra 3 s e tratava o fim do prazo como liberação.
Agora o prazo é de 15 s e há três saídas:

| Resposta | O que acontece |
|----------|----------------|
| Recusa | como antes: desloga, mostra o erro do código e rejeita a mutação |
| Nenhuma em 15 s | desloga, mostra `session.notEstablished` e rejeita a mutação. Sem toast de sucesso, sem navegação, sem contar cadastro |
| Sucesso ou outra falha | segue o login |

Nas duas primeiras o cookie que o observador do ID token possa ter gravado é apagado (`syncSessionCookie(null)`).
Os formulários da web não mudaram: `trackEvent` só roda quando a mutação resolve.

O limite continua existindo para a API pendurada. Quem já tem conta não passa por esse caminho (`isNewAccount`).
Uma conta nova que estoure o prazo tenta de novo e entra, porque na segunda vez ela já existe no Firebase. A app
também espera a resposta da API antes de declarar sucesso.

### D2: recusa deixava documento em `session`

Um pedido verificado antes do `deleteUser` podia gravar a sessão depois do `purgeAllByUid`. Quem grava agora
pergunta ao Firebase Auth, depois da gravação, se a conta ainda existe, e apaga os documentos do uid quando não
existe. Se a conta ainda existe, o `deleteUser` não aconteceu, e o expurgo, que vem depois dele, leva o documento.
Nas duas ordens não sobra registro, sem depender de memória do processo, então vale com várias instâncias.

- Arquivo novo: `apps/api/(shared)/lib/refused-signup-sessions.ts` (`isBrandNewSocialAccount`, que saiu de
  `refused-signup.ts`, e `purgeSessionsIfAccountDeleted`).
- Três gravações cobertas: primeiro contato da sessão (`session-tracker.ts`, com `mayBeDeleted` vindo de
  `resolve-api-actor.ts`), `endRefusedSession` (usada pelo `GET /auth/me`) e `DELETE /auth/session`.
- Custo: um `getUser` a mais na primeira requisição de cada sessão de conta social com menos de 5 minutos, no
  logout dessa mesma conta e a cada sessão encerrada por recusa. Contas antigas e com senha não fazem a consulta
  no primeiro contato nem no logout.
- Nenhuma resposta muda. Falha na consulta é registrada em `[auth] refused-signup-session-failed`.

### Comportamento medido no retrabalho

| Afirmação | Instrumento |
|-----------|-------------|
| Recusa aos 4 s: sem sucesso, sem navegação, deslogado, cookie apagado | `apps/app/__tests__/authProviderLastSignInMethod.test.tsx` |
| Sem resposta em 15 s: o mesmo, com o toast `notEstablished` | mesmo arquivo |
| Gravação depois da exclusão é expurgada; conta viva mantém o registro; conta antiga não é consultada de novo | `resolveApiActorSession.test.ts` |
| O mesmo no `DELETE /auth/session` e em `endRefusedSession`; falha da consulta não derruba o pedido | `authSessionRoute.test.ts`, `refusedSignup.test.ts` |

### Validação do retrabalho

| Comando | Resultado |
|---------|-----------|
| `pnpm --filter <ws> typecheck` (api, app, web, auth) | sem erro |
| `pnpm check` | 2237 arquivos, sem correção pendente |
| `pnpm --filter api exec vitest run` | 300 arquivos, 4294 testes |
| `pnpm test:changed` com JDK 21 | saída 0: api 2650, app 114, web 61, sdk 29, internationalization 39, emulador 94 |

i18n não mudou. Nenhum serviço ou browser foi aberto. Nenhuma tela mudou de marcação, então as skills de design não
rodaram de novo.

### Decisões do retrabalho

| # | Decisão | Regra | Produto ou visível |
|---|---------|-------|--------------------|
| 6 | Sem resposta a tempo, o login da conta nova é desfeito em vez de seguir | spec (recusa não deixa conta nem acesso) | sim |
| 7 | Prazo de 15 s (a recusa medida levou de 40 a 600 ms no emulador; sobra folga para partida a frio, que não foi medida) | least_impact | sim |
| 8 | Reusar o texto `session.notEstablished` | repo_pattern | sim |
| 9 | Fechar a corrida conferindo a conta depois de gravar, sem marca de exclusão nova no Firestore | least_impact | não |

### Atalhos e limites do retrabalho

- Se a instância morrer entre a gravação e a consulta, ou o `getUser` falhar ali, o documento pode sobrar. Rever se
  aparecer `refused-signup-session-failed` em produção; a saída seria um TTL na coleção `session`.
- Depois do estouro de 15 s, uma nova tentativa feita antes de a API responder trata a conta como existente: a web
  mostra sucesso e o painel decide. Nesse caso a origem do cadastro e o evento `sign_up` se perdem.
- A exclusão de conta pelo titular (`account-erasure.ts`) tem a mesma janela entre gravação e expurgo. Não foi
  tratada aqui.

### A verificar no `/test`

- Atrasar `POST /auth/sign-in/provider` em 4 s, em `closed` e `invite`, com Google na web (`/sign-in` e `/sign-up`):
  um toast de recusa, nenhum de sucesso, sem navegação.
- Atrasar em mais de 15 s: toast de sessão não iniciada, sem navegação, e a segunda tentativa em modo aberto entra.
- Repetir a recusa social umas 20 vezes, app e web, e contar em `session` documentos de uid que não existe no Auth.

