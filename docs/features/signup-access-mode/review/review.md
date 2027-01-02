# Revisão: decidir quem pode criar conta

Segunda passada, sobre `git diff origin/main...HEAD` (83 arquivos), com foco nos commits `ca2e2541` e `053ded9f`, que
respondem aos defeitos D1 e D2 do `/test`. Pela leitura, os dois corrigem a causa medida. Sem achado bloqueante. Uma
correção de código e uma de documentação. Além da paridade de i18n, só rodou o arquivo de teste do provider, e o produto
não foi executado.

## Branch

`feat/signup-access-mode`, reutilizada; o nome vem do board. Passa no regex do projeto (forma sem `<project>`, aceita
quando a mudança cobre vários apps). `origin/main` já está contida nela.

## Achados desta passada

| Sev. | Onde | Problema | Ação |
|------|------|----------|------|
| 🟡 | `packages/auth/provider.tsx:597` | Ao desfazer o login, o provider apagava o cookie sem esperar a gravação que o observador do ID token podia ter em andamento. Se o `POST /api/auth/session` respondesse depois do `DELETE`, o cookie voltava. Com a API lenta isso fica mais provável: a pessoa lê "sessão não iniciada" e a visita seguinte entra sozinha | Corrigido |
| 🟡 | `packages/auth/provider.tsx:592` | Só a recusa explícita e o prazo de 15 s desfazem o login. Erro de rede, 429 e 5xx em `POST /auth/sign-in/provider` seguem como sucesso: toast, evento de cadastro e navegação, mesmo em `closed`. Um gateway que corte a função antes dos 15 s cai aqui e repete o sintoma do D1. A API continua negando o acesso | Mantido (decisão 1); medir no `/test` |
| 🟢 | `docs/SECURITY.md:14` | Não citava a conferência da conta depois da gravação de `session` nem o prazo de 15 s da landing | Corrigido |
| 🟢 | `apps/api/(shared)/lib/refused-signup-sessions.ts:36` | O documento ainda pode sobrar se o `getUser` ou o expurgo falhar, ou se a instância morrer entre a gravação e a conferência. A falha fica em `[auth] refused-signup-session-failed`; a morte da instância não deixa log | Aceito, declarado no handoff |
| 🟢 | `apps/api/(shared)/lib/session-tracker.ts:155` | A conferência roda também no modo aberto: um `getUser` a mais no primeiro contato de cada sessão de conta social com até 5 minutos | Aceito (decisão 2) |
| 🟢 | `apps/api/(shared)/lib/account-erasure.ts:317` | A exclusão pelo titular expurga `session` antes do `deleteUser`, com outros passos no meio. Um pedido paralelo pode deixar documento. Já era assim | Sugestão |

## D1: recusa lenta na web

- Uma recusa até 15 s cai em `failure`, desloga e rejeita a mutação. `completeSignIn`, que dá o toast e navega, não
  chega a rodar. `trackEvent` só roda quando a mutação resolve, no `/sign-in` e no `/sign-up`.
- Durante a espera `user` já está preenchido, mas `signInStartedHereRef` e `socialStartedHereRef` impedem a navegação
  dos formulários, e `isPending` mantém os botões desabilitados.
- Estouro do prazo no modo aberto: a conta continua no Firebase, e a sessão desfeita pode ser marcada como encerrada.
  A chave da sessão é o segundo do login, então a nova tentativa abre outra e entra. O evento de cadastro se perde.
- A `apps/app` usa o mesmo provider sem `onNewAccount`, e `reportNewAccount` sai na primeira linha. Login por senha e
  conta que já existia também não esperam.
- O SDK não tem timeout nessa chamada (`packages/sdk/src/client/base.ts:47`), então não há corte antes dos 15 s do lado
  do navegador.

## D2: documento em `session` depois da recusa

| Ordem | Resultado pela leitura |
|-------|------------------------|
| Grava, confere, depois `deleteUser` e expurgo | O expurgo leva o documento |
| `deleteUser`, expurgo, depois grava e confere | O `getUser` responde `auth/user-not-found` e quem gravou expurga |
| Grava entre o `deleteUser` e o expurgo | Os dois expurgam |
| `DELETE /auth/session` ou `GET /auth/me` em paralelo | Gravam com `revoke` e conferem em seguida |

- Os outros pontos que gravam em `session` exigem perfil ou segundo fator. `touchSeen` e `claimNewDeviceCheck` usam
  `update`, que não recria documento apagado.
- Conta existente não perde sessão: o expurgo só roda com `auth/user-not-found`. Qualquer outro erro é registrado e não
  apaga nada.
- Conta existente não é apagada: as condições de `discardRefusedSignup` não mudaram, só a ordem dos testes em
  `isBrandNewSocialAccount`. Data ausente ou ilegível continua impedindo.
- Caminho quente: `resolveApiCredential` ganhou uma comparação de data por pedido, sobre o `UserRecord` que já estava
  carregado. Conta com mais de 5 minutos para nela. Sessão já registrada não consulta de novo.
- A consistência do `getUser` logo depois do `deleteUser` no Firebase de produção não dá para confirmar pelo código.

## Segurança

`security-audit` em modo de orientação, lendo só as fronteiras do diff.

- O `uid` expurgado vem sempre de credencial verificada. Ninguém alcança sessão ou conta de outra pessoa.
- `GET /auth/sign-up` é público, fora do limite estrito, devolve `mode` e `waitlist` e não toca no Firestore.
- Login social, `GET /auth/me`, `POST /auth/sign-in`, `GET /users/:id` e `POST /auth/sign-up` passam por
  `signupRefusalFor`. O retrabalho não abriu caminho novo de criação de perfil.
- Os logs novos levam o nome do erro, sem uid nem endereço.

## Interface

Nenhuma marcação mudou desde a primeira revisão. Reli os componentes com `web-design-guidelines`, sem achado.
`sloplint`: `sign-up-closed.tsx` limpo; `SignUpClosed.tsx` com o `FAIL 26a` já tratado como falso positivo, porque o foco
vem de `buttonVariants` e o `/test` mediu o anel.

## Correções aplicadas

- `packages/auth/provider.tsx`: apaga o cookie na hora e, se havia uma gravação em andamento, apaga de novo quando ela
  termina. A segunda limpeza não segura a tela e não acontece se outro login já tiver começado. A primeira versão desta
  correção esperava a gravação antes de seguir. Foi trocada porque a gravação consulta a mesma API e não tem timeout:
  com a API travada, o prazo de 15 s deixaria de valer e o botão ficaria carregando.
- `docs/SECURITY.md`: conferência depois da gravação, custo, log de falha e prazo da landing.

## Raio de impacto

- `packages/auth`: só a `apps/web` passa `onNewAccount` (`apps/web/app/[locale]/clientLayout.tsx:55`).
- `packages/sdk` e `packages/shared`: só adições.
- `trackSession` ganhou `mayBeDeleted`, opcional; o único chamador é `resolve-api-actor.ts`.
- O corte da spec continua coberto.

## Verificar no `/test`

| # | O que medir | Repro |
|---|-------------|-------|
| 1 | D1, recusa lenta | Atrasar `POST /auth/sign-in/provider` em 4 s, em `closed` e `invite`, conta Google nova no `/sign-in` e no `/sign-up` da web. Esperado: um toast de recusa, nenhum de sucesso, URL igual, nenhum `sign_up`, conta fora do Auth |
| 2 | D1, sem resposta | Mesmo fluxo com atraso acima de 15 s. Esperado: toast de sessão não iniciada, sem navegação, botão em carregamento durante a espera. Em `open`, a segunda tentativa entra |
| 3 | D2 | `closed`, 20 ou mais recusas sociais, metade na app e metade na web. Contar em `session` os documentos cujo uid não existe no Auth, 5 s depois. Esperado: 0 |
| 4 | D2 com a corrida forçada | Atrasar `GET /auth/session` na API para terminar depois do 403 e repetir a contagem |
| 5 | Cookie depois da recusa | Atrasar `POST /api/auth/session` da web em 2 s e recusar o login. Depois de a gravação terminar, conferir que `access-token` não existe no navegador e que recarregar `/sign-in` mostra o formulário. Repetir com a gravação travada: o toast de erro aparece mesmo assim |
| 6 | Falha que não é recusa | `closed`, responder 503 ou cortar a conexão de `POST /auth/sign-in/provider`. Anotar toast, evento e onde a pessoa termina |
| 7 | Modo aberto sem regressão | `open`, conta Google nova e conta existente, app e web: entra, perfil criado com origem, um documento em `session`, que continua lá no logout como encerrado |
| 8 | Testes | `pnpm test:changed`. A correção em `provider.tsx` é posterior aos números do handoff |

## Lacunas de teste

| Lacuna | Situação |
|--------|----------|
| Recusa depois dos 3 s | Fechada em `ca2e2541` (4 s e estouro dos 15 s) |
| `listOpenByEmail`, `POST /auth/sign-up` em `invite` até 201, `signUpAccess()` e falha do expurgo | Fechadas pelo `/test` |
| E2E dos modos restritos | Fora de escopo, decisão 19 do plano |
| Gravação do cookie que termina depois da recusa | Aberta, nova. Cabe em `authProviderLastSignInMethod.test.tsx`: com um `POST` pendente do observador, o erro aparece sem esperar por ele, um segundo `DELETE` sai quando ele termina, e não sai se outro login já começou |
| `DELETE /auth/session` de conta antiga não chama `getUser` | Aberta, nova, risco baixo |

## Decisões

| # | Decisão | Regra | Produto ou visível |
|---|---------|-------|--------------------|
| 1 | Falha que não é recusa continua liberando o login. O plano pede assim, e desfazer o login trancaria o cadastro social de um fork em modo aberto com CORS ou API com defeito. O acesso segue negado pela API | spec | sim |
| 2 | A conferência não depende do modo de cadastro. O custo é uma consulta por sessão nova de conta recém-criada, e o rastreador de sessão não precisa conhecer a regra de cadastro | least_impact | não |
| 3 | O provider apaga o cookie de novo quando uma gravação atrasada termina, sem esperar por ela | least_impact | não |

## Sugestões fora do escopo

1. Repetir a conferência da conta na exclusão pelo titular (`apps/api/(shared)/lib/account-erasure.ts:317`), ou expurgar
   `session` de novo depois do `deleteUser`.
2. Da primeira revisão, ainda abertas: convidar quem já tem conta sem perfil
   (`apps/api/app/(routes)/users/invitations/route.ts:82`) e tratar `auth/user-not-found` como sessão ausente
   (`packages/auth/server.ts:118` e `:126`).

## Gates

| Comando | Resultado |
|---------|-----------|
| `pnpm turbo run lint typecheck`, antes das correções | 18 de 18 tarefas |
| `pnpm turbo run lint typecheck`, na versão final | 18 de 18 tarefas; Biome em 2237 arquivos, sem correção |
| `authProviderLastSignInMethod.test.tsx`, na versão final | 12 testes passam |
| `pnpm --filter @repo/internationalization test` | 13 arquivos, 108 testes |

## Infraestrutura

Sem novidade: continua o item 32 de `docs/PRE-PRODUCTION.md` (`SIGNUP_ACCESS_MODE`, Resend e `NEXT_PUBLIC_APP_URL` no
modo com convite, `ARCJET_KEY`).

## Primeira passada

Cobriu os commits até `2c38764d`, sem bloqueante. Corrigiu `docs/SECURITY.md` e `docs/PRE-PRODUCTION.md` (`11a794ea`).
Apontou como hipótese os dois defeitos que o `/test` confirmou e registrou que conta sem perfil ocupa o e-mail e impede
o convite do admin, com saída manual documentada. As condições de exclusão da conta, os caminhos que criam perfil e a
busca de convite conferidos ali não mudaram no retrabalho. A decisão de manter o limite de 3 s deixou de valer.

## Commits

- `b47ad0d1` `fix(auth): clear a session cookie written after a refused sign-up`
- `2b9c1ba1` `docs: describe the session check after a refused sign-up`
- `docs(features): signup-access-mode`, com este arquivo e o `STATE.md`

Enviados para `origin/feat/signup-access-mode`.
