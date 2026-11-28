# Handoff do `/develop`: confirmação do e-mail por código no cadastro

Implementação da variante (a) do plano, código só no cadastro. Rodada autônoma do `/cycle`, sem commit e
sem branch. O `status` da spec em `specs/` não mudou.

## Blueprint → arquivos

| Item do plano | Arquivos |
|---------------|----------|
| 10.1 Contrato | `packages/sdk/src/actions/auth/action.ts` (`AuthMePayload.emailVerificationRequired`, `SignUpRequest.locale`, `AuthAccountCreated.emailVerificationRequired`, 4 tipos novos, 3 métodos novos) |
| 4.1 Regra única | `apps/api/(shared)/lib/email-verification-code.ts` (`requiresEmailCodeVerification`, geração, hash com salt, `evaluateIssue`, `evaluateAttempt`, `describeVerificationCode`, constantes) |
| 4.5 Persistência | `apps/api/(shared)/mappers/email-verification-code.mapper.ts`, `apps/api/(shared)/repositories/email-verification-code.repository.ts` (`issue`, `releaseAfterFailedSend`, `attempt` em transação; `findByUid`, `purgeByUid`) |
| 4.3 Serviço de envio | `apps/api/(shared)/lib/email-verification-code-delivery.ts` (`issueAndSendVerificationCode`) |
| 4.3 Ator das rotas | `apps/api/(shared)/lib/email-verification-code-actor.ts` (`resolveVerificationCodeActor`) |
| 4.3 Rotas | `apps/api/app/(routes)/auth/email-verification/code/route.ts` (`GET`, `POST`), `.../code/confirm/route.ts` (`POST`) |
| 4.3 Cadastro | `apps/api/app/(routes)/auth/sign-up/route.ts` |
| 4.4 Zod | `apps/api/(shared)/validation/auth.schema.ts` |
| 4.2 Guard | `apps/api/app/(guards)/common-panel.ts` (a checagem de sujeito virou `resolveSubject`, ver desvios) |
| `/auth/me` | `apps/api/(shared)/mappers/user.mapper.ts` (`toSessionUser`) |
| Exclusão de conta | `apps/api/(shared)/lib/account-erasure.ts` (etapa `authAccount`) |
| 4.7 Rate limit | `apps/api/proxy.ts` |
| 5.3 Design system | `packages/design-system/components/form/hookform/hookformInputOtp.tsx` + `index.ts` |
| 5.4 E-mail | `packages/email/templates/verification-code.tsx`, `templates/previews/verification-code.{en,es}.tsx`, `preview-data.ts`, `packages/email/enabled.ts`, `packages/email/index.ts` |
| 5.1 Tela | `apps/app/app/[locale]/(authenticated)/confirm-email/` (`page.tsx`, `loading.tsx`, `(components)/ConfirmEmailClient.tsx`, `(hooks)/useEmailVerificationCode.ts`, `(validations)/confirmEmailCodeSchema.ts`) |
| 5.1 Gate | `apps/app/lib/server/emailVerification.ts`, `apps/app/shared/lib/emailVerification.ts`, `apps/app/shared/lib/queryKeys.ts` |
| 5.1 Desvios de rota | `(common)/layout.tsx`, `onboarding/page.tsx`, `(unauthenticated)/invite/page.tsx` |
| 5.1 Cadastro e aviso | `SignUpFormClient.tsx`, `shared/components/ui/EmailNotVerifiedNotice.tsx`, `shared/hooks/useEmailVerification.ts` |
| 5.2 Landing | `apps/web/app/[locale]/sign-up/components/sign-up-form-client.tsx` |
| 6 i18n | `translations/apps/app/pages/emailVerification/index.ts`, `translations/packages/email/index.ts`, `translations/packages/shared/utils.ts` |
| 10.7 Docs | `docs/PRE-PRODUCTION.md` (§3 e §8), `docs/SECURITY.md` (contagem de rotas, lista estrita, parágrafo do código) |

## Contrato e raio de impacto

`AuthMePayload` ganhou `emailVerificationRequired` (obrigatório). O único produtor é `toSessionUser`, que
atende `/auth/me`, `/auth/sign-in` e `/auth/sign-in/google`. As fixturas tipadas que o plano citava
(`panelSnapshot`, `serverGuards`, `organizationPagesSwitch`) não quebraram no `tsc` e ficaram como estavam.
`AuthAccountCreated` ganhou `emailVerificationRequired`, lido pela landing. `sendEmailVerification` (link)
perdeu os dois chamadores do front; a rota e a action continuam (pergunta 5 do plano).

## Códigos de erro novos

`AUTH_EMAIL_VERIFICATION_REQUIRED` (403), `EMAIL_VERIFICATION_CODE_INVALID` (400),
`EMAIL_VERIFICATION_CODE_EXPIRED` (400), `EMAIL_VERIFICATION_CODE_LOCKED` (429),
`EMAIL_VERIFICATION_CODE_RECENTLY_SENT` (429 + `Retry-After`), `EMAIL_VERIFICATION_CODE_SEND_LIMIT` (429 +
`Retry-After`). Os seis estão em `apiErrors` nos 3 idiomas; a paridade passa.

## Desvios em relação ao plano

1. **`isEmailEnabled` saiu para `packages/email/enabled.ts`.** O plano punha a regra em módulo que o guard e
   o `user.mapper` importam. O `@repo/email` importa `server-only`, e isso derrubou várias suítes da API na
   primeira rodada (medido: `pnpm --filter api test`). O módulo novo só lê `keys()`, e o `index.ts` continua
   exportando `isEmailEnabled` por cima dele, sem mudar quem já usava.
2. **Tipo do registro no mapper, serviço em arquivo próprio.** `EmailVerificationCodeRecord` fica em
   `email-verification-code.mapper.ts`, como o `OrganizationInvitationRecord`. O serviço de envio fica em
   `email-verification-code-delivery.ts` e o ator em `email-verification-code-actor.ts`, para o módulo das
   regras não importar o repositório que o importa.
3. **Ordem do `evaluateAttempt`.** O plano testava "sem `codeHash`" antes de "esgotado", e aí a sexta
   tentativa depois do bloqueio responderia `EXPIRED`. Aqui o esgotado vem antes: fica `LOCKED` até um código
   novo zerar as tentativas. Endereço diferente ou documento ausente continuam `EXPIRED`.
4. **`evaluateIssue` olha os dois limites juntos.** Com a janela de 1 h cheia, a resposta é `limit-reached`
   com o maior dos dois prazos, mesmo dentro dos 60 s. Sem isso, o `resendAvailableAt` devolvido depois do
   quinto envio diria "60 s" e o sexto pedido bateria no teto.
5. **Guard: `resolveSubject`.** A checagem nova estourou o limite de complexidade do Biome em
   `guardSubject` (18 de 15). A leitura do sujeito, o `acceptsSubject` e a recusa nova foram para uma função
   à parte. O comportamento das outras recusas é o mesmo; `commonPanelGuard.test.ts` e
   `ownAccountGuard.test.ts` passam sem mudança.
6. **Arquivo `hookformInputOtp.tsx`, componente `HookFormInputOTP`.** O Biome recusa duas maiúsculas
   seguidas no nome do arquivo. O componente recebe `length` em vez de `maxLength`.
7. **Ator sem perfil no `GET` do código responde `403 COMMON_PANEL_FORBIDDEN`**, como os dois `POST`. O
   plano dizia "sempre 200" no `GET`, mas também que as três carregam o perfil e recusam sem ele.
8. **Sem `useEmailVerificationCode.test.tsx` separado.** O teste do componente (`confirmEmailClient.test.tsx`)
   cobre o que o plano listava para o hook: cache atualizado pelo envio, `reloadCurrentUser` e navegação na
   confirmação, erros no `errorAlert` e no campo.
9. **`signUpAnalytics.test.tsx` (landing) não foi editado.** Ele não depende do link de verificação; passa
   como está. O que testava o link era `apps/web/__tests__/signUpFormApi.test.tsx`, que foi ajustado.
10. **`docs/SECURITY.md`, contagem de rotas.** Com as duas rotas novas são 58 arquivos e 20 handlers sem
    guard (medido com os dois comandos que o próprio documento cita). O grupo `/auth/*` passou de 12 para 14.

## Arquivos compartilhados com outras tarefas da rodada

O commit precisa de `git add -p` nestes:

- `packages/internationalization/translations/packages/shared/utils.ts`: o `METHOD_NOT_ALLOWED` é de
  `small-runtime-fixes`. As chaves daqui ficam em hunks separados, logo depois de
  `AUTH_EMAIL_VERIFICATION_FAILED` em cada idioma.
- `docs/SECURITY.md`: `docs-truth-sweep` mexeu nas linhas 4-40. A contagem de rotas (linhas 18-25) ficou
  **no mesmo hunk** do outro trabalho e exige `git add -p` com edição manual, ou entrar no commit de docs da
  outra tarefa com o motivo na mensagem. O parágrafo do código e a lista estrita (perto da linha 209) estão
  em hunk próprio.
- `docs/PRE-PRODUCTION.md`: `docs-truth-sweep` tem um hunk na linha 658. Os daqui (448, 864, 878) são
  separados.
- `apps/web/__tests__/signUpAnalytics.test.tsx` e `packages/auth/provider.tsx`: não foram tocados.

## Pré-requisitos de infra (não reprovam a entrega)

- Domínio verificado na Resend antes de preencher `RESEND_FROM` e `RESEND_TOKEN` em produção: com o recurso,
  isso passa a travar o cadastro. Registrado em `docs/PRE-PRODUCTION.md` §3.
- Regras do Firestore: nenhuma mudança. A coleção `emailVerificationCode` depende da publicação que o §1 já
  cobra.

## Validação (medida)

- `pnpm check`: `Checked 1221 files … No fixes applied.`
- `pnpm turbo run typecheck test --filter=api --filter=app --filter=web --filter=@repo/design-system
  --filter=@repo/email --filter=@repo/sdk --filter=@repo/internationalization`: 20/20 tarefas. API
  143 arquivos / 2067 testes; app 166 / 1480; web 39 / 347; design system 15 / 245; e-mail 8 / 234; SDK
  4 / 15; i18n 7 / 67 (paridade incluída).
- `pnpm --filter api test:emulator` com JDK 21 (`JAVA_HOME` do `zulu-21.jdk`): 13 arquivos / 304 testes,
  incluindo `emailVerificationCode.emulator.test.ts` (4) e o `firestoreRules.emulator.test.ts`, que descobre
  a coleção nova pelo `super(db, "emailVerificationCode", …)` do repositório. O emulador foi subido e
  derrubado pelo próprio script.
- Flaky corrigido: o `input-otp` agenda timers de até 50 ms depois de cada mudança, e o primeiro
  `hookformInputOtp.test.tsx` derrubava a suíte do design system com `window is not defined` em 4 de 6
  rodadas. Com a espera de 80 ms no `afterEach` (e `pushPasswordManagerStrategy="none"` nos testes), foram
  0 falhas em 8 rodadas seguidas.

Não houve smoke: nada foi subido além do emulador do teste.

## Testes novos

API: `emailVerificationCode.test.ts` (regras puras e a matriz do modo degradado, com `RESEND_*` ausente e
vazio), `emailVerificationCodeMapper.test.ts`, `authEmailVerificationCodeRoute.test.ts` (as três rotas, cada
código da tabela 4.6, `Retry-After`, código fora da resposta e do `console`, `updateUser` com falha mantendo o
desafio, modo degradado sem 500), `commonPanelEmailVerification.test.ts`, `authSignUpVerificationCode.test.ts`,
`emailVerificationCode.emulator.test.ts`, dois casos novos em `corsOrigin.test.ts` (orçamento estrito) e em
`userProfileSerialization.test.ts` (flag ligada e desligada). App: `emailVerificationPaths.test.ts`,
`confirmEmailCodeSchema.test.ts`, `emailVerificationRedirect.test.ts`, `panelLayoutEmailGate.test.ts`,
`confirmEmailClient.test.tsx`. Landing: `signUpVerificationCode.test.tsx`. Design system:
`hookformInputOtp.test.tsx` e o cenário OTP no `hookformAria.test.tsx`. E-mail: o template novo em
`templates.test.tsx` e `previews.test.tsx`.

## A verificar no `/test`

Receita para ler o código no emulador (o código não sai em log em nenhum ambiente): gravar
`emailVerificationCode/{uid}` com o Admin SDK, com `addressHash = sha256(email.trim().toLowerCase())`,
`codeSalt` em hex, `codeHash = sha256(`${codeSalt}:${código}`)`, `expiresAt` daqui a 10 min,
`failedAttempts: 0`, `lastSentAt`, `sendWindowStartedAt`, `sendsInWindow: 1`, `createdAt`, `updatedAt`,
`deletedAt: null`. Os instantes vão como `Date` (o repositório grava assim). `failedAttempts: 5` produz
`LOCKED`, `expiresAt` no passado produz `EXPIRED`, `lastSentAt` de agora produz `RECENTLY_SENT`. Ambiente:
`RESEND_FROM=qa@example.com` e um `RESEND_TOKEN` de placeholder começando com `re_`.

- V1. `updateUser({ emailVerified: true })` não revoga a sessão: cookie e token continuam aceitos depois da
  confirmação.
- V2. O aviso do painel não pisca depois da confirmação (`reloadCurrentUser` antes do `location.replace`).
- V3. Na landing, o `router.push` do provider não vence o `window.location.assign` para a app. O
  `onSuccess` por chamada do `signIn.mutate` só roda se o formulário ainda estiver montado; se a navegação do
  provider desmontar antes, a pessoa fica na landing e só vê a tela do código ao entrar no painel.
- V4. `autocomplete="one-time-code"` e o preenchimento automático no mobile.
- V5. A tela `/confirm-email` em claro, escuro, 390 px e 1440 px, nos 3 idiomas, com o gate de 6 perguntas
  abaixo. Nenhum item foi renderizado aqui.
- V6. Os 12 fluxos da seção 9 do plano, em especial o convite (`/invite?token=…` → código → volta ao
  convite) e o admin personificando uma conta não confirmada.
- V7. `AUTH_EMAIL_VERIFICATION_FAILED` mantém o texto "Peça um novo link", escrito para o fluxo do link.
  Na tela do código ele aparece quando o Firebase falha ao marcar a conta, e o texto não serve. Decidir se
  vale um texto neutro.

## Gate de 6 perguntas (`docs/DESIGN.md` §5)

1. Específico: a tela é o cartão centralizado do onboarding com o campo de 6 posições, o endereço
   mascarado e a contagem do reenvio. Não há nada além da tarefa. A verificar no `/test`.
2. Evidência: passo pulado. Nenhuma referência (ThinkUI, Uizze) foi consultada; o molde é o onboarding do
   próprio repo.
3. Estados: carregando (`FormSkeleton` e `loading.tsx`), erro (`LoadErrorState` com tentar de novo), sem
   código, com código, erro no campo e envio recusado existem no código e no `confirmEmailClient.test.tsx`
   (10 testes). Excesso (endereço longo) não foi visto renderizado.
4. Conteúdo: nenhum nome de exemplo no markup; o endereço vem da sessão e o prazo de 10 min vem de
   constante.
5. Hierarquia: o campo do código e o botão "Confirmar" vencem; reenviar é `ghost` e sair é `link`. A
   verificar no `/test`.
6. Limites: nada foi renderizado; contraste, foco e o mobile ficam para o `/test`.

## Lacunas de teste conhecidas

- A entrega real do e-mail com o código exige Resend com domínio verificado: não verificável aqui.
- O prazo de 10 min aparece em dois lugares, `VERIFICATION_CODE_TTL_MINUTES` na API e `CODE_TTL_MINUTES` no
  `ConfirmEmailClient`. Nenhum teste pega a divergência se um mudar sem o outro.
- A navegação da landing para a app (V3) só tem teste unitário com o `signIn` falso.

## Decisões em aberto

- Pergunta 1 do plano (endereço mascarado ou inteiro): ficou mascarado, como pede a spec. O plano recomenda
  reavaliar.
- Pergunta 5 do plano: `POST /auth/email-verification/send` e `authApi.sendEmailVerification` ficaram sem
  chamador no front. Dívida concreta para o backlog.
