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
- O provider espera `onNewAccount` por 3 s (limite anterior). Uma recusa que demore mais é ignorada ali: a API
  ainda recusa e apaga, e o navegador segue tentando abrir sessão. Rever se o `/test` mostrar a recusa lenta.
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
