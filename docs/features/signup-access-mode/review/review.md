# Revisão: decidir quem pode criar conta

Escopo: `git diff origin/main...HEAD` (73 arquivos). Nenhum achado bloqueante e nenhuma linha de código alterada.
Duas imprecisões de documentação foram corrigidas. Nada foi executado além dos gates estáticos.

## Branch

`feat/signup-access-mode`, reutilizada; o nome vem do board. Passa no regex do projeto (forma sem `<project>`,
aceita quando a mudança cobre vários apps).

## Achados

| Sev. | Onde | Problema | Ação |
|------|------|----------|------|
| 🟡 | `apps/api/app/(routes)/users/invitations/route.ts:82` | Conta do Firebase sem perfil ocupa o e-mail: o convite do admin responde `409 USERS_AUTH_EMAIL_ALREADY_IN_USE`. Antes, essa pessoa ganhava perfil ao entrar. Agora, no modo fechado, ela não entra e o admin não consegue convidá-la; em `invite`, só o convite de organização a destrava. Qualquer um cria essa conta com a chave pública e um e-mail alheio. O critério "Conta antiga sem perfil" do plano só vale para o convite de organização | Saída manual documentada; correção no código vira sugestão |
| 🟡 | `packages/auth/provider.tsx:573` | Na web, recusa que passa de 3 s é ignorada. O provider tenta abrir a sessão e pode mostrar "sucesso", contar o cadastro e mandar a pessoa ao painel, que a devolve ao login. Em `invite` a recusa encadeia cerca de dez idas ao Firebase e ao Firestore, então uma partida a frio pode passar do limite | Medir no `/test` |
| 🟢 | `docs/SECURITY.md:14` | Dizia "Nenhuma outra rota apaga conta". O rollback do cadastro, o `POST /users`, o aceite do convite e a exclusão de conta também apagam | Corrigido |
| 🟢 | `docs/PRE-PRODUCTION.md:1425` | Não avisava que a conta criada pela chave pública impede o convite do admin | Corrigido |
| 🟢 | `apps/api/(shared)/lib/refused-signup.ts:76` | O observador do navegador grava o documento de `session` em paralelo. Se a gravação chegar depois do `purgeAllByUid`, sobra um documento com uid, navegador e sistema, sem TTL | Medir no `/test` |
| 🟢 | `packages/auth/server.ts:118` e `:126` | `auth/user-not-found` não está nas listas de falha esperada. O cookie de uma conta recém-apagada registra `session-cookie-verify-failed` a cada visita, até ser substituído | Sugestão |
| 🟢 | `apps/app/lib/server/signUpAccess.ts:23`, `apps/web/shared/lib/signUpAccess.ts:15` | O log `sign-up-access-unavailable` não traz status nem causa, ao contrário de `catalog-unavailable` em `planCatalog.ts` | Aceito, já declarado no handoff |

### Exclusão da conta recusada

| Cenário | Conclusão pela leitura |
|---------|------------------------|
| Conta com perfil ativo ou arquivado | Não chega à exclusão: `findOrCreateProfile` responde antes, e `discardRefusedSignup` lê os dois de novo |
| Conta antiga | `creationTime` com mais de 300 s, ausente ou ilegível impede a exclusão (`NaN <= 300000` é falso) |
| Conta criada pelo cadastro, pelo admin ou pelo convite | Nasce com senha, e `hasPasswordProvider` a protege enquanto o perfil é gravado |
| Duas recusas em paralelo | A segunda recebe `auth/user-not-found` e segue para a limpeza |
| Firestore fora do ar | A leitura lança, a resposta é 500 e nada é apagado |
| Convite aceito entre a segunda leitura e o `deleteUser` | Janela de uma ida ao Firebase, aceita no plano |

### Caminhos que criam usuário ou perfil

Procurei `userRepository.create`, `createUser(`, `identitySignUp` e `getMergedUserByUid` em `apps` e `packages`.
Cadastro por senha, login social, `GET /auth/me`, `POST /auth/sign-in` e `GET /users/:id` passam por
`signupRefusalFor`. Ficam fora, como o plano pede, `POST /users`, o aceite do convite do admin e os dois scripts
de desenvolvimento. `GET /account`, a exportação e as outras leituras por id partem de um perfil que já existe.

### Outras conferências de segurança

- **E-mail:** normalizado com `normalizeInvitationEmail` antes da consulta. Conta sem e-mail é recusada em `invite`.
- **E-mail não confirmado:** ganha perfil, mas `requireCommonPanelApi` exige o código. A conta nasce comum mesmo
  quando o convite era de admin.
- **Convite:** vencido, aceito e removido não contam (`isInvitationOpen`); cancelado é apagado do banco.
- **Valor inválido:** fecha o cadastro e avisa na subida sem repetir o valor.
- **Orçamento de IP:** só o `GET` de `/auth/sign-up` saiu. Ele lê duas variáveis e não toca no Firestore. O `POST`
  continua no limite estrito.
- **Endpoint público:** devolve só `mode` e `waitlist`.
- **Enumeração:** em `invite`, a resposta diz se o e-mail foi convidado. A spec aceita.

## Correções aplicadas

- `docs/SECURITY.md`: a frase agora diz quais recusas desta regra nunca apagam conta.
- `docs/PRE-PRODUCTION.md`, item 32: a conta sem perfil ocupa o e-mail, e o que fazer antes de convidar a pessoa.

## Raio de impacto

- `packages/sdk`: só adições (`signUpAccess`, `SignUpAccess`, `SignUpAccessMode`).
- `packages/shared`: `isSignUpRefused` é novo, lido por `packages/auth` e por `socialSignInApi.ts`.
- `packages/auth`: o comportamento novo só existe com a prop `onNewAccount`, que só a web passa. As duas telas da
  web que chamam `signInWithGoogle` tratam a rejeição.
- `user-merge.ts`: `getMergedUserByUid` passou a lançar. Os quatro chamadores diretos que podem receber uid sem
  perfil tratam `SignupRefusedError`.
- `origin/main` trouxe a edição de preço dos planos. Não toca em autenticação, perfil ou convite; em `apiErrors`
  os dois conjuntos de chaves convivem.
- O corte da spec está coberto. O convite do admin entrou, como a spec previa. As 19 decisões da §13 do plano
  batem com o código.

## Interface

- `web-design-guidelines`: sem achado nos componentes do diff. Links são `<a>` ou `Link`, há um `h1` por cartão e
  o ícone é `aria-hidden`.
- `docs/DESIGN.md`: só tokens, um acento, sem animação nova. O handoff responde as seis perguntas; evidência
  externa foi pulada e nada foi renderizado.
- `sloplint` (estático, rodado aqui): `sign-up-closed.tsx` limpo; `FAIL 26a` nos outros três. Confirmo o falso
  positivo: o foco vem de `buttonVariants` e dos `HookForm*`, e os links de texto mantêm o contorno do navegador.

## Verificar no `/test`

| # | O que medir | Repro |
|---|-------------|-------|
| 1 | Recusa lenta na web (acima de 3 s) | Atrasar `POST /auth/sign-in/provider` em 4 s na rede, `closed`, conta Google nova em `/sign-up`. Ver se aparece "sucesso", se o evento de cadastro sai e onde a pessoa termina |
| 2 | Conta recusada some do Auth e não sobra documento em `session` | `closed`, login social novo na app e na web, três vezes cada. Contar os documentos do uid 5 s depois |
| 3 | Um toast só na recusa social | Mesmo fluxo do 2, olhando os toasts por 5 s |
| 4 | Conta antiga sem perfil não entra em laço | Criar a conta com senha direto no emulador de Auth, entrar pela app em `closed` e contar os redirecionamentos |
| 5 | Web utilizável depois da recusa | Formulário habilitado, URL igual, segunda tentativa possível |
| 6 | Convite do admin para e-mail com conta sem perfil | Mesma conta do 4. Com Resend, `POST /users/invitations` deve responder 409; sem Resend, `POST /users` deve responder 400 |
| 7 | Convite de organização libera a conta do 4 | `invite`, membros ligados, convite aberto gravado no emulador, entrar de novo |
| 8 | API fora do ar | `/sign-up` responde em até 3 s com o formulário, na app e na web |
| 9 | Modo no primeiro HTML e build sem congelar | `curl` de `/sign-up` nos três modos. Na web, build com `open`, trocar a API para `closed` e repetir |
| 10 | Telas | Convite e fechado, app e web, claro e escuro, 390 e 1440 px, três idiomas. Atenção ao rótulo em espanhol dos botões a 390 px |
| 11 | Convidado de organização em `invite` | `/invite`, criar conta, voltar e aceitar |

## Lacunas de teste

| Lacuna | Situação |
|--------|----------|
| `listOpenByEmail` só exercitado por mock (handoff) | Aberta. `signupInvitationLookup.test.ts` já tem o molde |
| Consulta por `email` sem emulador (handoff) | Aberta, risco baixo: é a consulta do `purgeByEmail` |
| E2E dos modos restritos (handoff) | Fora de escopo, decisão 19 do plano |
| `POST /auth/sign-up` em `invite` com convidado, chegando a 201 | Aberta, nova. Os testes da rota só cobrem a recusa |
| `signUpAccess()` do SDK: caminho, método e timeout | Aberta, nova |
| Recusa que chega depois dos 3 s do provider | Aberta, nova |
| Falha do `purgeAllByUid` não muda a resposta | Aberta, nova |

## Decisões

| Decisão | Regra | Produto ou visível |
|---------|-------|--------------------|
| O convite do admin para conta sem perfil fica como está, com a saída manual documentada. Aceitar essa conta muda o aceite do convite (senha e e-mail confirmado numa conta que já existe) e sai do corte | least_impact | sim |
| O limite de 3 s do provider fica, até o `/test` medir a recusa lenta | least_impact | sim |

## Sugestões fora do escopo

1. **Convidar quem já tem conta sem perfil** (`apps/api/app/(routes)/users/invitations/route.ts:82`,
   `apps/api/(shared)/lib/accept-user-invitation.ts:66`). O convite deveria aceitar conta do Firebase sem perfil
   ativo nem arquivado, e o aceite definir a senha e criar o perfil.
2. **Tratar `auth/user-not-found` como sessão ausente** (`packages/auth/server.ts:118`, `:126`), para a conta
   apagada não encher o log de falha.

## Gates

| Comando | Resultado |
|---------|-----------|
| `pnpm turbo run lint typecheck` | 18 de 18 tarefas; Biome com 2227 arquivos, sem correção |
| `pnpm --filter @repo/internationalization test` | 13 arquivos, 108 testes |

## Infraestrutura

As pendências do item 32 de `docs/PRE-PRODUCTION.md` continuam: `SIGNUP_ACCESS_MODE` na `api`, Resend e
`NEXT_PUBLIC_APP_URL` para o modo com convite, e `ARCJET_KEY`.

## Plano de commits

1. `docs: correct what a refused sign-up leaves behind`: `docs/SECURITY.md`, `docs/PRE-PRODUCTION.md`
2. `docs(features): signup-access-mode`: `docs/features/signup-access-mode/review/review.md`,
   `docs/features/signup-access-mode/STATE.md`

Commits realizados:

- `64f57094` merge de `origin/main` na branch, sem conflito
- `11a794ea` docs: correct what a refused sign-up leaves behind
- O último commit, `docs(features): signup-access-mode`, traz este arquivo e o `STATE.md`.

Todos vão para `origin/feat/signup-access-mode` no fim desta etapa.
