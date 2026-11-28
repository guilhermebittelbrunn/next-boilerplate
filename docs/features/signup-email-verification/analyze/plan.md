# Plano: confirmação do e-mail por código no cadastro

> Spec de origem: [`specs/features/signup-email-verification.md`](../spec.md)
> (status `proposed`, não alterado aqui). Variante adotada: **(a) código só no cadastro**, como recomenda a
> pergunta 1 da spec e a fila do `specs/BACKLOG.md`. Rodada autônoma do `/cycle`: as decisões que a spec não
> fecha estão em "Perguntas em aberto", com a adotada e o porquê.

## Etapa 1: análise

### 1. Contexto

**Resumo.** Com e-mail configurado (`RESEND_FROM` e `RESEND_TOKEN` preenchidos), uma conta comum que ainda
não confirmou o endereço só entra no painel depois de digitar um código de 6 dígitos enviado por e-mail. Sem
e-mail configurado, nada muda.

**Objetivos (o corte da spec, sem acréscimo):**

- Cadastro com senha, no app ou na landing, termina numa tela "confirme seu e-mail" com campo de 6 dígitos,
  endereço mascarado, reenviar e sair. O e-mail traz o código nos 3 idiomas.
- O painel comum não abre até confirmar: o layout redireciona no servidor e as rotas da API do painel comum
  recusam com `AUTH_EMAIL_VERIFICATION_REQUIRED`.
- Código válido por 10 minutos, 5 tentativas erradas por código, guardado só como hash. Esses limites vivem no
  Firestore e valem sem `ARCJET_KEY`.
- Reenviar gera código novo e invalida o anterior; 60 s entre envios e teto de 5 envios por hora.
- Quem fecha a aba volta à tela do código no próximo acesso.
- Acertar marca `emailVerified` no Firebase Auth e abre o painel sem novo login.
- Google e login por link não passam pela tela (chegam verificados).
- Sem e-mail configurado o fluxo é o de hoje, e o aviso de e-mail não confirmado perde o botão de reenvio.
- Textos e `error.code` novos nos 3 idiomas.

**Fora de escopo** (o "Fora do corte" da spec): código também no login (variantes b e c); trocar o e-mail
digitado errado na própria tela; remover o link de verificação (`/verify-email` continua servindo a troca de
e-mail, `auth-action-links.ts:17-18`); limpeza automática de contas que nunca confirmam.

**Apps impactados:** `packages/sdk`, `apps/api`, `apps/app`, `apps/web`, `packages/email`,
`packages/design-system` (um `HookFormInputOTP`, ver pergunta 3), `packages/internationalization`.

**Área do painel:** só a comum. Admin não passa pelo bloqueio (pergunta 4 da spec).

**Modo de produto:** o comportamento é o mesmo em `subscription` e `simple`. Hoje o modo `simple` não
redireciona ninguém por papel (medido e registrado em `docs/AUTH-SSO.md:99-106`), então o usuário comum
continua chegando ao painel nos dois modos e o bloqueio se aplica igual.

**Plano/assinatura:** não depende.

**Dependências externas:** Resend (já usada) e Firebase Auth (Admin `updateUser`). Nenhuma variável de
ambiente nova e nenhuma dependência nova: `crypto` do Node cobre geração e hash, e `input-otp` já está no
design system (`packages/design-system/package.json:21`).

**Genérico × específico:** genérico. A spec é do core; a lógica fica em `apps/api` e `apps/app`, o template em
`packages/email` (pacote de integração).

#### 1.1 Fontes

Lidas: a spec completa, a nota de pesquisa citada por ela, `.claude/cycle-policy.md`, e os artefatos de
`auth-recovery-verification`, `magic-link-sign-in` (relatório de teste, para saber como o QA lê e-mail no
emulador), `onboarding-flow`, `account-email-change`, `app-auth-refused-session-reload-loop` e
`auth-session-hygiene` (em andamento nesta rodada, mexe em `packages/auth/provider.tsx` e nos formulários de
login). Não há card nem Figma. Nenhuma referência ficou sem ler.

### 1.2 O que o código já faz e onde o plano se apoia

| Fato | Evidência |
|------|-----------|
| O guard lê o `UserRecord` fresco do Firebase a cada requisição, não o claim do token | `packages/auth/server.ts:199` (`getUser` depois do `verifyIdToken`) e `:328` (depois do `verifySessionCookie`); `resolve-api-actor.ts:82-87` devolve esse registro |
| O `/auth/me` também monta a resposta a partir do `UserRecord` fresco | `user-merge.ts:16-31` (`getMergedUserByUid` chama `getUser`), `user.mapper.ts:13` serializa `emailVerified` |
| O layout comum já desvia para outra tela no servidor antes de renderizar | `(common)/layout.tsx:56-59` (onboarding) |
| O onboarding mora fora do layout comum, sob `(authenticated)`, com `requireSession` | `(authenticated)/layout.tsx:14`, `(authenticated)/onboarding/page.tsx` |
| O proxy da app não sabe papel nem verificação: isso vive atrás da API | comentário em `apps/app/proxy.ts:276-279` |
| Depois do login a app navega por carga completa para `/{locale}` | `packages/auth/provider.tsx:404-418`, `apps/app/CLAUDE.md` ("Pós-login é carga completa") |
| Recarregar o usuário no cliente já existe (`reload` + token novo) | `packages/auth/client.ts:265-276` (`reloadCurrentUser`) |
| Detecção de e-mail trata string vazia como ausência | `packages/email/keys.ts` (`emptyToUndefined`), `packages/email/index.ts:78-81` (`isEmailEnabled`) |
| `sendEmail` nunca lança e nunca loga destinatário | `packages/email/index.ts:44-52` e o bloco `catch` |
| Padrão de repositório com transação, id determinístico, cooldown e desfecho tipado | `organization-invitation.repository.ts:113-164` (`issue`) |
| Hash de segredo de uso único já existe para convite | `organization-invitation.ts:26-28` |
| `429` é o status do "enviado há pouco" no repo | `organization/invitations/route.ts:121-126` |
| Rotas de entrada sem guard ficam na lista estrita do rate limit | `apps/api/proxy.ts:74-101` |
| Regras do Firestore negam tudo ao cliente, e o teste de regras descobre coleções novas sozinho | `firestore.rules`, `apps/api/__tests__/firestoreRules.emulator.test.ts:32-51` |
| Exclusão de conta apaga por etapas nomeadas | `account-erasure.ts:203-241` |
| Evento de auditoria da verificação por link | `auth/email-verification/confirm/route.ts:38-63` (`ACCOUNT_EMAIL_VERIFY`) |
| Aceitar convite usa o guard comum e não exige e-mail verificado | `invitations/accept/route.ts:43-49` |
| `InputOTP` existe e não é usado | `packages/design-system/components/ui/input-otp.tsx`, reexportado em `components/ui/index.ts:29` |

### 2. Dados (Firestore)

#### 2.1 Coleção nova `emailVerificationCode`

Um documento por conta, com id = **UID do Firebase Auth**. As rotas do código resolvem o ator pelo UID, e um
desafio por conta basta: emitir de novo sobrescreve o anterior, o que já invalida o código antigo.

| Campo | Tipo | Default | `null`? | Por quê |
|-------|------|---------|---------|---------|
| `addressHash` | string | sha256 do e-mail normalizado | não | Prende o código ao endereço para o qual foi enviado. Se o endereço mudar, o código vira inválido |
| `codeHash` | string | sha256 de `salt:código` | sim | `null` quando não há código ativo (consumido, esgotado ou envio falhou) |
| `codeSalt` | string | 16 bytes aleatórios, hex | sim | Junto do `codeHash` |
| `expiresAt` | Timestamp | agora + 10 min | sim | Validade |
| `failedAttempts` | number | 0 | não | Tentativas erradas do código atual; zera a cada emissão |
| `lastSentAt` | Timestamp | agora | sim | Base do intervalo de 60 s. `null` depois de falha de envio, para a pessoa tentar de novo na hora |
| `sendWindowStartedAt` | Timestamp | agora | não | Início da janela de 1 h do teto de envios |
| `sendsInWindow` | number | 1 | não | Envios na janela atual, inclusive os que falharam no provedor |
| `createdAt` · `updatedAt` · `deletedAt` | Timestamp · Timestamp · `null` | do `BaseRepository` | | Convenção do repo |

Nomes alternativos considerados para a coleção: `emailVerificationChallenge` e `emailCode`. Fica
`emailVerificationCode`, que diz o que o documento guarda.

O documento **não** guarda o e-mail em claro nem o código: guarda hashes e contadores. Não entra no dossiê de
exportação (`account-export.ts`), porque não há dado pessoal legível nele.

**Escopo:** da pessoa, não da organização. Ninguém além da própria conta lê o documento, e só pela API.

**Soft delete:** não se aplica. O documento é apagado de vez (`purge`) quando a confirmação dá certo e na
exclusão da conta. É estado transitório, como `session`.

#### 2.2 Consultas

Só `get`/`set` por id dentro de transação. Nenhuma consulta com filtro, nenhum índice composto, nenhuma
mudança em `firestore.indexes.json`.

#### 2.3 Dados existentes e regras

- Contas sem documento: lidas como "sem código ativo". A tela oferece "Enviar código".
- Contas comuns antigas não confirmadas: caem na tela no próximo acesso (pergunta 3 da spec, adotada). Inclui
  as criadas pelo admin (`users/route.ts:69`, cadastro pelo Identity Toolkit sem confirmação).
- Sem backfill.
- `firestore.rules`: nenhuma mudança. A negação padrão cobre a coleção nova, e o
  `firestoreRules.emulator.test.ts` passa a provar isso sem código novo, porque descobre as coleções pelos
  repositórios.

### 3. Contrato `@repo/sdk`

Tudo em `packages/sdk/src/actions/auth/action.ts`, que é onde moram os tipos de auth hoje.

- `AuthMePayload` ganha `emailVerificationRequired: boolean`. Obrigatório, não opcional: o layout decide em
  cima dele.
- `SignUpRequest` ganha `locale?: string` (idioma do e-mail com o código).
- `AuthAccountCreated` passa a `{ created: true; emailVerificationRequired: boolean }`. A landing precisa
  saber se manda a pessoa para a tela do código. O campo descreve a configuração do fork, não a conta, então
  não abre enumeração.
- Tipos novos: `EmailVerificationCodeStatus`, `EmailVerificationCodeSendBody`, `EmailVerificationCodeSent`,
  `EmailVerificationCodeConfirmBody`.
- Métodos novos em `AuthActions`: `emailVerificationCodeStatus()`, `sendEmailVerificationCode(body?)`,
  `confirmEmailVerificationCode(body)`. Sem contexto `common`/`admin`: são rotas de conta, como as outras de
  `authApi`.

**Quem quebra:** `AuthMePayload` é usado em `apps/app/lib/server/{authSession,panelSnapshot,onboarding,requireAdmin,notFoundHome}.ts`,
`apps/app/app/layout.tsx`, `apps/app/shared/lib/googleSignInApi.ts`, `invite/page.tsx` e nas fixtures de
`apps/app/__tests__/{panelSnapshot,serverGuards}.test.ts` e `organizationPagesSwitch.test.tsx`. Código de
produção só lê o objeto, então não quebra; as fixturas tipadas precisam do campo novo. Do lado da API,
`toSessionUser` (`user.mapper.ts:84-92`) é o único produtor e atende `/auth/me`, `/auth/sign-in` e
`/auth/sign-in/google`.

### 4. API (`apps/api`)

#### 4.1 Regra única: quem precisa confirmar

Helper puro `requiresEmailCodeVerification({ email, emailVerified, type })` em
`(shared)/lib/email-verification-code.ts`:

```
isEmailEnabled() && type === UserType.COMMON && Boolean(email) && emailVerified !== true
```

`emailVerified !== true`, e não `!emailVerified`, só para não depender de o campo vir preenchido. A regra
olha o estado da conta, não o provedor nem a data de criação. Conta Google chega com `emailVerified: true`
(comentário em `SignUpFormClient.tsx:85-91`) e o login por link só é emitido para conta já verificada
(`auth-action-links.ts:48-50`), então as duas saem naturalmente.

**Fonte da verdade (o risco "token desatualizado" da spec):** o `UserRecord` lido do Firebase a cada
requisição (`server.ts:199` e `:328`), nunca o claim `email_verified` do token. Depois do `updateUser`, a
próxima requisição já vê `true`, sem renovar token nem refazer login. O cliente recarrega o próprio usuário
(`reloadCurrentUser`) só para o aviso do painel não mostrar estado velho.

#### 4.2 Guard do painel comum

Em `guardSubject` (`common-panel.ts:51-143`), logo depois do `acceptsSubject` (linha 97-111):

```ts
if (
    !resolved.data.isImpersonating &&
    requiresEmailCodeVerification({
        email: userRecord.email,
        emailVerified: userRecord.emailVerified,
        type: subjectProfile.type,
    })
) {
    return Response.json(
        { error: { code: "AUTH_EMAIL_VERIFICATION_REQUIRED" } },
        { status: HTTP_STATUS.FORBIDDEN }
    );
}
```

Vale para `requireCommonPanelApi`, `requireOwnAccountApi` e, por composição, `requireOrganizationApi`
(`organization.ts:50`). Sem personificação o sujeito é o próprio ator, então `userRecord` e `subjectProfile`
falam da mesma conta. Admin personificando passa: o ator é admin e quem opera é ele, em modo leitura
(`impersonation-read-only.ts`). Admin na própria conta passa porque `type` é `ADMIN`.

A checagem vem antes de `recordUserActivity`: uma conta presa na confirmação não conta como ativa.

#### 4.3 Rotas novas

| Método e path | Auth | Rate limit (`proxy.ts`) | Faz |
|---------------|------|-------------------------|-----|
| `GET /auth/email-verification/code` | `resolveApiActor` | fora da lista (a tela lê ao abrir) | Estado do desafio da própria conta |
| `POST /auth/email-verification/code` | `resolveApiActor` | estrito, só `POST` | Emite e envia código novo |
| `POST /auth/email-verification/code/confirm` | `resolveApiActor` | estrito | Confere o código e marca a conta como verificada |

Nenhuma das três passa pelo guard comum, que recusaria justamente quem precisa delas. Todas resolvem o ator
real (`resolveApiActor`), como o envio do link faz hoje (`send/route.ts:15-23`): um admin personificando não
dispara e-mail para a caixa de outra pessoa. Nenhuma recebe endereço no corpo, então não existe como
perguntar "esse e-mail tem conta?".

As três carregam o perfil (`userRepository.findByReferenceId`) para saber o `type`. Ator sem perfil responde
`COMMON_PANEL_FORBIDDEN` 403, como o guard.

**Ordem das checagens no `POST /code` (enviar):**

1. Sem ator → `401 AUTH_INVALID_TOKEN`.
2. `!isEmailEnabled()` → `503 EMAIL_NOT_CONFIGURED`.
3. Não precisa confirmar (verificada, admin, sem e-mail) → `200 { data: { requested: true } }`, sem enviar
   nada. É o mesmo desfecho idempotente do envio de link (`send/route.ts:32-34`).
4. Corpo `{ locale? }` validado (`VALIDATION_FAILED`).
5. `emailVerificationCodeRepository.issue(...)` em transação: intervalo de 60 s →
   `429 EMAIL_VERIFICATION_CODE_RECENTLY_SENT` com `Retry-After`; teto de 5 por hora →
   `429 EMAIL_VERIFICATION_CODE_SEND_LIMIT` com `Retry-After`; senão grava código novo (zera tentativas).
6. `sendEmail(verificationCodeEmail, …)`. Falhou → `releaseAfterFailedSend(uid, codeHash)` limpa
   `codeHash` e `lastSentAt` (o envio continua contando no teto de 1 h) e a rota responde
   `503 EMAIL_SEND_FAILED`. A pessoa pode tentar de novo na hora, e ninguém fica com um código que nunca
   recebeu.
7. `200 { data: { sent: true, expiresAt, resendAvailableAt } }`. O código nunca aparece na resposta nem em
   log.

**`POST /code/confirm`:**

1. Sem ator → 401. `!isEmailEnabled()` → 503 `EMAIL_NOT_CONFIGURED`.
2. Já verificada ou não precisa → `200 { data: { confirmed: true } }`, sem auditoria. Clique duplo e reenvio
   do formulário depois do sucesso caem aqui.
3. Corpo `{ code }`: string de exatamente 6 dígitos (`/^\d{6}$/`, depois de `trim`) → senão
   `400 VALIDATION_FAILED`. Não conta tentativa.
4. `emailVerificationCodeRepository.attempt(uid, { addressHash, code, now })` em transação:
   - sem documento, sem `codeHash`, `addressHash` diferente ou `expiresAt` vencido →
     `400 EMAIL_VERIFICATION_CODE_EXPIRED`;
   - `failedAttempts >= 5` → `429 EMAIL_VERIFICATION_CODE_LOCKED`;
   - hash diferente (comparado com `timingSafeEqual`) → incrementa `failedAttempts`; se chegou a 5, zera
     `codeHash` e responde `429 EMAIL_VERIFICATION_CODE_LOCKED`, senão `400 EMAIL_VERIFICATION_CODE_INVALID`;
   - hash igual → `matched`, **sem apagar ainda**.
5. `getAuthInstance().updateUser(uid, { emailVerified: true })`. Falhou →
   `503 AUTH_EMAIL_VERIFICATION_FAILED` (código existente) e o desafio fica intacto: a pessoa repete o mesmo
   código sem gastar tentativa.
6. `purge` do documento (falha só loga), `recordAccountLifecycleEvent({ action: ACCOUNT_EMAIL_VERIFY,
   profileId, uid, label: email })`, que é o mesmo evento que a rota do link grava (`confirm/route.ts:56-62`).
   Uma vez por conta, porque depois disso o passo 2 responde antes.
7. `200 { data: { confirmed: true } }`.

**`GET /code`:** sem ator → 401. Responde sempre 200, inclusive sem e-mail configurado:
`{ data: { required, pending, expiresAt, resendAvailableAt } }`. `pending` é `true` quando há `codeHash`,
não venceu e não esgotou. Sem e-mail configurado vem `required: false, pending: false`.

**Cadastro (`POST /auth/sign-up`):** aceita `locale` opcional. Depois do `createDefaultUserProfile`
(`sign-up/route.ts:54-73`), se `isEmailEnabled()`, emite e envia o primeiro código pelo mesmo serviço, em
`try/catch` que só loga um evento estável sem endereço (`logEvent("auth", "verification-code-send-failed",
{ requestId, reason })`). A conta existe a essa altura, então falha de envio nunca vira erro do cadastro. A
resposta passa a `{ data: { created: true, emailVerificationRequired: isEmailEnabled() } }`.

#### 4.4 Validação (Zod)

Em `(shared)/validation/auth.schema.ts`, ao lado das que já existem:

```ts
const VERIFICATION_CODE = /^\d{6}$/;
export const signUpSchema = z.object({ email, password, locale: localeSchema.optional() });
export const emailVerificationCodeSendSchema = z.object({ locale: localeSchema.optional() });
export const emailVerificationCodeConfirmSchema = z.object({
    code: z.string().trim().regex(VERIFICATION_CODE),
});
export const parseEmailVerificationCodeSend = …;
export const parseEmailVerificationCodeConfirm = …;
```

#### 4.5 Persistência

- `(shared)/repositories/email-verification-code.repository.ts`:
  `class EmailVerificationCodeRepository extends BaseRepository<EmailVerificationCodeRecord>` com
  `super(db, "emailVerificationCode", emailVerificationCodeMapper)`. Métodos:
  `findByUid(uid)`, `issue(input): Promise<IssueOutcome>`, `releaseAfterFailedSend(uid, codeHash)`,
  `attempt(uid, input): Promise<AttemptOutcome>`, `purgeByUid(uid)`. `issue` e `attempt` usam
  `db.runTransaction`, como `organizationInvitationRepository.issue` (`:113-164`).
- `(shared)/mappers/email-verification-code.mapper.ts`: `toDTO` normaliza os quatro instantes com
  `normalizeFirestoreInstant`; `toPersistence` em whitelist.
- O tipo `EmailVerificationCodeRecord` fica na API (`(shared)/lib/email-verification-code.ts`), não no SDK:
  carrega hash e salt e nunca sai do servidor.
- A lógica de decisão fica em funções puras no mesmo módulo do helper, para o teste unitário cobrir sem
  Firestore: `generateVerificationCode()` (`randomInt(0, 1_000_000)`, com zeros à esquerda),
  `hashVerificationCode(code, salt)`, `matchesVerificationCode(code, record)`, `evaluateIssue(record, now)` e
  `evaluateAttempt(record, input, now)`. Constantes exportadas: `VERIFICATION_CODE_TTL_MINUTES = 10`,
  `VERIFICATION_CODE_MAX_ATTEMPTS = 5`, `VERIFICATION_CODE_RESEND_COOLDOWN_SECONDS = 60`,
  `VERIFICATION_CODE_SENDS_PER_HOUR = 5`.
- O serviço que emite e envia (`issueAndSendVerificationCode({ uid, email, displayName, locale, now })`) fica
  em `(shared)/lib/email-verification-code.ts` e é chamado pela rota de envio e pelo cadastro.

**Exclusão de conta:** `account-erasure.ts:236-239`, na etapa `authAccount`, chama
`emailVerificationCodeRepository.purgeByUid(input.uid)` antes do `deleteUser`. O documento tem o ciclo de vida
da conta do Auth e não precisa de etapa nova (o que mudaria `ErasureStepName` e o contrato do relatório).

#### 4.6 Erros

| `error.code` | Status | Quando | Novo? |
|--------------|--------|--------|-------|
| `AUTH_EMAIL_VERIFICATION_REQUIRED` | 403 | Guard comum, conta comum com e-mail configurado e não confirmada | novo |
| `EMAIL_VERIFICATION_CODE_INVALID` | 400 | Código errado, ainda há tentativas | novo |
| `EMAIL_VERIFICATION_CODE_EXPIRED` | 400 | Vencido, inexistente ou de outro endereço | novo |
| `EMAIL_VERIFICATION_CODE_LOCKED` | 429 | 5 tentativas erradas no código atual | novo |
| `EMAIL_VERIFICATION_CODE_RECENTLY_SENT` | 429 + `Retry-After` | Pedido antes de 60 s | novo |
| `EMAIL_VERIFICATION_CODE_SEND_LIMIT` | 429 + `Retry-After` | 6º envio dentro de 1 h | novo |
| `EMAIL_NOT_CONFIGURED` | 503 | Rotas do código sem Resend | existente |
| `EMAIL_SEND_FAILED` | 503 | Provedor recusou ou caiu | existente |
| `AUTH_EMAIL_VERIFICATION_FAILED` | 503 | `updateUser` falhou depois do código certo | existente (status novo nesta rota) |
| `AUTH_INVALID_TOKEN` | 401 | Sem sessão | existente |
| `VALIDATION_FAILED` | 400 | Corpo malformado ou código fora do formato | existente |
| `AUTH_RATE_LIMITED` | 429 | Arcjet estrito, só com `ARCJET_KEY` | existente |

Os seis novos entram em `apiErrors` nos 3 idiomas.

#### 4.7 Rate limit

`apps/api/proxy.ts`: `"/auth/email-verification/code"` e `"/auth/email-verification/code/confirm"` entram
em `STRICT_RATE_LIMITED_PATHS`, e o primeiro ganha `["POST"]` em `STRICT_RATE_LIMITED_METHODS` (o `GET` de
estado é lido toda vez que a tela abre, como `/organization/invitations`). O comentário do topo ganha uma
frase explicando que o teto de envios e de tentativas vale sem a chave, porque mora no documento. Sem
`ARCJET_KEY` não há limite de borda (`instrumentation.ts:32-43`), e é por isso que os limites do código não
podem depender dela.

### 5. Front-end

#### 5.1 `apps/app`

**Tela nova `/[locale]/confirm-email`**, em `app/[locale]/(authenticated)/confirm-email/`, ao lado do
onboarding: fica fora do layout comum (que redirecionaria para ela mesma) e herda o `requireSession` do grupo.
`/verify-email` já existe para o link e continua; o nome novo evita a colisão.

```
app/[locale]/(authenticated)/confirm-email/
  page.tsx                       RSC: lê /auth/me; se não precisa, redirect(destino); prefetch do estado
  loading.tsx                    mesmo esqueleto do onboarding (Card + FormSkeleton fields={1})
  (components)/ConfirmEmailClient.tsx
  (hooks)/useEmailVerificationCode.ts   useEmailVerificationCodeStatus + fetchEmailVerificationCodeStatus
                                        + useEmailVerificationCodeMutations (send, confirm)
  (validations)/confirmEmailCodeSchema.ts   buildConfirmEmailCodeSchema(dictionary)
```

- `page.tsx`: `getAppSessionUser()`; se `!emailVerificationRequired`, `redirect(destination)`. O destino vem do
  `?redirect=` passado por `postAuthRedirectTarget` e recusa apontar para `/confirm-email` (evita laço), no
  mesmo molde de `resolveOnboardingDestination` (`shared/lib/onboarding.ts:85-92`). Faz `prefetchQuery` de
  `queryKeys.emailVerification.codeStatus()` com o cliente do servidor. Não há caso de personificação aqui:
  `/auth/me` resolve o ator, e um admin nunca precisa confirmar, então ele é redirecionado antes.
- `generateMetadata` com `createMetadata(dictionary.apps.app.pages.emailVerification.code.meta)`, como o
  onboarding. A tela não é do painel, então não entra em `PANEL_PAGE_TITLES`.
- Layout visual: o mesmo cartão centralizado do onboarding (`OnboardingClient.tsx:146-198`: `main` com
  `max-w-[440px]`, cabeçalho com `h1`, `Card`), sem barra de progresso.

**Gate no servidor:** `apps/app/lib/server/emailVerification.ts` com
`resolveEmailVerificationRedirect(locale)`, irmão de `resolveOnboardingRedirect`
(`lib/server/onboarding.ts:32-41`): lê `getAppSessionUser()` (já em `cache`) e devolve
`buildConfirmEmailPath(locale, headers().get(APP_PATH_HEADER))`, ou `null`. Os helpers puros
(`buildConfirmEmailPath`, `resolveConfirmEmailDestination`, `maskEmail`) ficam em
`apps/app/shared/lib/emailVerification.ts`. Usado em três lugares:

1. `(common)/layout.tsx`, **antes** do onboarding: a API do onboarding (`/account/onboarding`) usa o guard
   comum e recusaria a conta não confirmada.
2. `(authenticated)/onboarding/page.tsx`: quem digita `/onboarding` direto também vai para o código.
3. `(unauthenticated)/invite/page.tsx`: o convite é página pública e de código de uso único (o proxy não
   devolve a pessoa logada para casa, `proxy.ts:104-108`). Sem o desvio, quem se cadastra a partir do convite
   voltaria para `/invite?token=…` e o "Aceitar" bateria em `AUTH_EMAIL_VERIFICATION_REQUIRED`. Com o desvio,
   a pessoa confirma e o `?redirect=` devolve ao convite.

O `proxy.ts` da app não muda. Ele não conhece papel nem verificação sem uma chamada à API no caminho quente
(`proxy.ts:276-279`), e a página nova não é pública, então já exige sessão.

**`ConfirmEmailClient` (estados):**

| Estado | Como aparece |
|--------|--------------|
| Carregando o estado | `FormSkeleton fields={1}` dentro do cartão (o `loading.tsx` cobre a primeira carga) |
| Erro ao ler o estado | `LoadErrorState` com `onRetry={() => refetch()}` e `retrying={isFetching}` |
| Sem código ativo (envio falhou no cadastro, conta antiga, código esgotado ou vencido) | Texto explicando e botão primário "Enviar código" |
| Código ativo | `HookFormInputOTP` de 6 posições, botão "Confirmar", linha "Reenviar código" com contagem regressiva até `resendAvailableAt` (`tabular-nums`), aviso de validade de 10 min |
| Enviando / confirmando | `loading` no botão, ref contra clique duplo (padrão `inFlightRef` do `OnboardingClient.tsx:48-94`) |
| Código errado | mensagem do `apiErrors` no campo (`form.setError("code", …)`), campo limpo e focado |
| Vencido, esgotado | volta ao estado "sem código ativo" com a mensagem do erro |
| Envio recusado (`RECENTLY_SENT`, `SEND_LIMIT`, `EMAIL_SEND_FAILED`) | `errorAlert` com a mensagem traduzida; o botão de envio continua disponível quando faz sentido |
| Sucesso | `reloadCurrentUser()` (falha ignorada) e `window.location.replace(destination)`; carga completa, como o pós-login |
| Sair | `useAuth().signOut.mutate()`, link secundário "Sair e usar outro e-mail" |

O código digitado completo não envia sozinho no MVP: a pessoa aperta "Confirmar" (ou Enter). Envio automático
com ref de trava é uma melhoria que dá para medir depois.

**Hooks:** `useEmailVerificationCodeStatus` usa `useAuthorizedQuery` (regra de `apps/app/CLAUDE.md`), chave
`queryKeys.emailVerification.codeStatus()`. As mutations atualizam o cache do estado com `setQueryData` a
partir da resposta do envio (`pending: true`, `expiresAt`, `resendAvailableAt`) e invalidam o estado nos
erros que mudam o desafio (`EXPIRED`, `LOCKED`). Erro via
`handleClientError(new FormattedError(error, locale))` + `errorAlert`.

**Cadastro (`SignUpFormClient.tsx`):** sai o `requestVerificationEmail` (`:92-100`) e o
`apiClient.setAuthorizationHeader` que ele faz. O `signUp` passa `locale`. O resto segue igual: o login leva
a `/{locale}` por carga completa, e o layout comum desvia para o código. Com e-mail desligado, aquele envio de
link já respondia `EMAIL_NOT_CONFIGURED` e era engolido, então nada se perde.

**Aviso `EmailNotVerifiedNotice`:** com e-mail ligado, a conta comum não confirmada não chega ao painel, e na
personificação o aviso já se esconde (`EmailNotVerifiedNotice.tsx:28`). Ele só aparece com e-mail desligado,
justamente quando o reenvio não funciona. Então o botão sai, a `description` deixa de dizer "enviamos um
link" e o hook perde o `resendVerificationMutation`. Fica o aviso informativo, como pede a spec.

**Página `/verify-email`:** os textos de erro dizem "Peça um novo pelo aviso no painel"
(`emailVerification` pt-br `error.description` e `invalidLink.description`). Esse caminho deixa de existir,
então a copy passa a mandar entrar na conta.

#### 5.2 `apps/web`

`sign-up-form-client.tsx`: sai o `requestVerificationEmail` (`:41-52`); `signUp` passa `locale`. Quando a
resposta traz `emailVerificationRequired: true` e `env.NEXT_PUBLIC_APP_URL` existe, o `onSuccess` do
`signIn.mutate` navega com `window.location.assign(`${appUrl}/${locale}/confirm-email`)`, montando a URL como
o `forgotPasswordUrl` do login da landing já faz (`sign-in-form-client.tsx:36-38`). Sem a URL da app, a
pessoa fica na landing como hoje e encontra a tela do código quando entrar no painel. Nenhuma copy nova na
landing.

O `onSuccess` do provider (`provider.tsx:404-418`) roda antes e faz `router.push("/{locale}")` na landing; a
carga completa para a app vem depois e vence. Isso fica na lista do `/test` (item V3).

#### 5.3 `packages/design-system`

`components/form/hookform/hookformInputOTP.tsx`: `HookFormInputOTP` no padrão dos outros `HookForm*`
(`FormField` + `FormControl` em volta do `InputOTP`, `FormLabel` opcional, `FormMessage`), com
`maxLength`, `pattern` (`REGEXP_ONLY_DIGITS` de `input-otp`), `inputMode="numeric"`,
`autoComplete="one-time-code"` e as `InputOTPSlot` desenhadas a partir de `maxLength`. Reexportado no
`index.ts` da pasta. Justificativa e alternativa na pergunta 3.

#### 5.4 `packages/email`

`templates/verification-code.tsx` (`id: "verification-code"`), com `VerificationCodeData = { name, code,
expiresInMinutes }`, no molde do `action-link.tsx`: título, corpo, o código grande em fonte monoespaçada com
espaçamento entre letras, a validade e a nota "se não foi você, ignore". Sem botão e sem link. Previews em
`templates/previews/verification-code.{en,es}.tsx` e dado de exemplo em `preview-data.ts`.

### 6. i18n

```
apps.app.pages.emailVerification           (arquivo existente)
  notice.description                       muda: não promete link enviado
  notice.resend                            sai
  messages.resent                          sai
  error.description · invalidLink.description   mudam: "entre na sua conta" em vez de "aviso no painel"
  code
    meta { title, description }
    title                    "Confirme seu e-mail"
    description              "Enviamos um código de 6 dígitos para {email}."
    noCodeDescription        "Peça um código para confirmar {email}."
    fieldLabel               "Código de confirmação"
    expiryHint               "O código vale por {minutes} minutos."
    confirm                  "Confirmar"
    send                     "Enviar código"
    resend                   "Reenviar código"
    resendIn                 "Reenviar em {seconds} s"
    sent                     "Enviamos um código novo."
    signOut                  "Sair e usar outro e-mail"
    loadError                "Não foi possível carregar a confirmação."
    validation { length }    "Digite os 6 dígitos."

packages.email.verificationCode
  subject   "Seu código de confirmação em {brand}"
  preview   "Use este código para confirmar seu e-mail em {brand}"
  title     "Olá, {name}"
  body      "Digite o código abaixo na tela de confirmação para terminar o cadastro."
  expiry    "O código vale por {minutes} minutos."
  ignoreNote "Se você não criou uma conta, ignore este e-mail."

packages.shared.utils.apiErrors (seis códigos novos da tabela 4.6)
```

Os textos acima são o pt-br de referência; `en` e `es` seguem a mesma estrutura. Usar `/i18n-sync`; o teste
de paridade (`packages/internationalization/__tests__/parity.test.ts`) reprova chave faltando.

### 7. Autorização e segurança

| Ponto | Decisão | Onde |
|-------|---------|------|
| Bloqueio no servidor | guard comum + layout comum + onboarding + convite | 4.2, 5.1 |
| Personificação | admin personificando passa no guard; rotas do código usam o ator real, então não enviam e-mail ao personificado | 4.2, 4.3 |
| Admin | nunca bloqueado (`type === ADMIN`) | 4.1 |
| Enumeração | nenhuma rota do código recebe endereço; a resposta do cadastro só reflete configuração | 4.3, 3 |
| Força bruta online | 5 tentativas por código, 5 envios por hora: até 25 palpites por hora num espaço de 1 milhão. Vale sem Arcjet | 4.3 |
| Hash do código | sha256 com salt aleatório por emissão, comparação em tempo constante. Limite honesto: com acesso de leitura ao banco, 6 dígitos caem por força bruta offline em pouco tempo; o que protege é a validade de 10 min e o fato de o Firestore só ser lido pela service account | 4.5 |
| Código em log | nunca: logs usam evento estável com `requestId` e motivo, sem endereço nem código; `sendEmail` já não loga destinatário | 4.3 |
| Laço de sessão recusada | a tela nova está sob `requireSession`; sessão recusada vai para o login como qualquer tela autenticada. O desvio do layout e o redirect da tela leem o mesmo `/auth/me`, então não se alternam | 5.1 |
| Troca de e-mail | `/account/email` usa o guard comum, então conta não confirmada não troca e-mail antes de confirmar. Se o endereço mudar por outro caminho, o `addressHash` invalida o código | 2.1 |
| Exclusão de conta | conta não confirmada não alcança `/account/deletion` (guard comum). Fica registrado em "Riscos" | 9 |

### 8. Testes (Vitest)

Nível mais barato que prova cada comportamento. Arquivos em `__tests__/` planos.

**`apps/api`**

| Arquivo | Nível | Prova |
|---------|-------|-------|
| `emailVerificationCode.test.ts` | unit | `generateVerificationCode` (6 dígitos, zero à esquerda), hash com salt, `matchesVerificationCode`, `evaluateIssue` (60 s, janela de 1 h, 6º envio), `evaluateAttempt` (vencido, outro endereço, 5ª errada esgota, certo), matriz de `requiresEmailCodeVerification` (e-mail desligado com `RESEND_*` ausente e com string vazia, admin, verificada, sem e-mail, `emailVerified` ausente) |
| `emailVerificationCodeMapper.test.ts` | unit | `Timestamp` → ISO e campos ausentes |
| `authEmailVerificationCodeRoute.test.ts` | rota com `vi.mock` do repositório, `sendEmail`, `resolveApiActor`, `getAuthInstance` e auditoria | cada linha da tabela 4.6 para as três rotas; envio com falha libera o código e responde 503; resposta e `console` nunca contêm o código (espião em `console.*`); `updateUser` falhando mantém o desafio; sucesso chama `updateUser({ emailVerified: true })`, apaga o documento e grava `ACCOUNT_EMAIL_VERIFY` uma vez; admin e verificada respondem 200 sem efeito; **modo degradado**: com `RESEND_*` vazio as três respondem `EMAIL_NOT_CONFIGURED`/`required: false`, nunca 500 |
| `commonPanelEmailVerification.test.ts` | guard com os mocks de `commonPanelGuard.test.ts` | e-mail ligado + comum não confirmada → 403 `AUTH_EMAIL_VERIFICATION_REQUIRED`; confirmada passa; **e-mail desligado passa** (degradado); admin personificando conta não confirmada passa no `GET`; admin na própria conta (`requireOwnAccountApi`) passa; `recordUserActivity` não é chamado na recusa |
| `authSignUpVerificationCode.test.ts` | rota | e-mail ligado: emite, envia com o `locale` e responde `emailVerificationRequired: true`; envio falhando mantém 201; **e-mail desligado: não emite, responde `false`** |
| `authMeRoute.test.ts` (existente) | rota | `emailVerificationRequired` nos casos ligado/desligado |
| `accountErasure.test.ts` (existente) | unit | a etapa `authAccount` apaga o desafio antes do `deleteUser` |
| teste de budgets do proxy, se houver um que liste caminhos estritos | unit | os dois caminhos novos são estritos e o `GET` de estado não |
| `emailVerificationCode.emulator.test.ts` | emulador | Duas tentativas erradas concorrentes no mesmo código terminam com `failedAttempts` = 2, e a 5ª concorrente não deixa passar uma 6ª. Prova a transação contra o Firestore real, o que o mock do repositório não prova; também confere a ida e volta dos `Timestamp`. A negação de acesso do cliente já sai do `firestoreRules.emulator.test.ts` sem código novo |

**`apps/app`**

| Arquivo | Nível | Prova |
|---------|-------|-------|
| `emailVerificationPaths.test.ts` | unit | `buildConfirmEmailPath`, `resolveConfirmEmailDestination` (open redirect, não aponta para si), `maskEmail` (local curto, um caractere, domínio preservado) |
| `confirmEmailCodeSchema.test.ts` | unit | só 6 dígitos, mensagem do dicionário nos 3 idiomas |
| `useEmailVerificationCode.test.tsx` | hook | envio atualiza o cache do estado; confirmação chama `reloadCurrentUser` e navega; erros chegam ao `errorAlert` |
| `confirmEmailClient.test.tsx` | componente | sem código → "Enviar código"; com código → OTP + contagem; clique duplo envia uma vez; `INVALID` põe erro no campo |
| `panelLayoutEmailGate.test.ts` | RSC com mocks (molde de `panelLayoutTitle.test.ts`) | layout comum desvia para o código antes do onboarding; sem exigência não desvia; onboarding e convite também desviam |
| `emailNotVerifiedNotice.test.tsx` (existente) | componente | o aviso não tem botão |
| `useEmailVerification.test.tsx` (existente) | hook | sai o bloco do `resendVerificationMutation` |
| fixturas de `panelSnapshot`, `serverGuards`, `organizationPagesSwitch` | | ganham `emailVerificationRequired: false` |

**`apps/web`:** `signUpVerificationCode.test.tsx` (com a flag e a URL da app navega para
`/{locale}/confirm-email` da app; sem a flag ou sem a URL não navega) e ajuste de `signUpAnalytics.test.tsx`,
que hoje espera o envio de link. Esse arquivo também está modificado no working tree por
`auth-session-hygiene`: o `/develop` lê o estado atual antes de editar.

**`packages/email`:** `templates.test.tsx` e `previews.test.tsx` cobrem o template novo nos 3 idiomas (o
código aparece, não há `href`). **`packages/design-system`:** `hookformInputOTP.test.tsx` (mensagem de erro
ligada por `aria-describedby`, só dígitos). **`packages/internationalization`:** paridade.

### 9. O que o `/test` percorre

**Ambiente sem infra externa:** emulador (Auth + Firestore), `apps/api` e `apps/app` (mais `apps/web` para o
cadastro da landing), com `RESEND_FROM=qa@example.com` e um `RESEND_TOKEN` de placeholder começando com
`re_`. Isso liga `isEmailEnabled()` e faz a Resend recusar o envio, o que exercita o estado de falha.

**Como o QA lê o código sem e-mail real:** o código não sai em log em nenhum ambiente (decisão na pergunta
2). O QA grava o desafio direto no emulador com o Admin SDK, com um código que ele escolhe:

```
emailVerificationCode/{uid} = {
  addressHash: sha256(email.trim().toLowerCase()),
  codeSalt: <hex>, codeHash: sha256(`${codeSalt}:${código}`),
  expiresAt: agora + 10 min, failedAttempts: 0,
  lastSentAt: agora, sendWindowStartedAt: agora, sendsInWindow: 1,
  createdAt, updatedAt, deletedAt: null
}
```

Variando `expiresAt` (passado), `failedAttempts` (4) e `lastSentAt` (agora) ele produz vencido, esgotado e
"enviado há pouco". O template é conferido no preview local do `apps/email` (porta 3003) nos 3 idiomas.

**Fluxos:**

1. Cadastro pela app com e-mail ligado → `/confirm-email` (o envio falha com o placeholder, então a tela abre
   em "Enviar código") → "Enviar código" mostra `EMAIL_SEND_FAILED` traduzido → semear o desafio → recarregar →
   OTP com contagem → código errado (mensagem no campo) → código certo → painel (ou onboarding) sem novo
   login, sem o aviso de não confirmado.
2. Navegar direto para `/{locale}/entities` e `/{locale}/onboarding` com a conta não confirmada → volta para
   `/confirm-email?redirect=…`; depois de confirmar, cai no destino pedido.
3. API com a conta não confirmada: `GET /entities` → 403 `AUTH_EMAIL_VERIFICATION_REQUIRED`.
4. Vencido, 5 erradas (`LOCKED`) e reenviar antes de 60 s (`RECENTLY_SENT`): mensagens nos 3 idiomas.
5. Fechar a aba, entrar de novo pelo login → `/confirm-email`.
6. "Sair e usar outro e-mail" → login.
7. Google pelo emulador → painel direto.
8. Cadastro pela landing com e-mail ligado e `NEXT_PUBLIC_APP_URL` → tela do código na app.
9. Convite: cadastro a partir de `/invite?token=…` → código → volta ao convite e aceita.
10. Admin: entra no `/admin` sem tela; personificando uma conta não confirmada, vê o painel dela em leitura.
11. **Degradado:** `RESEND_*` vazios → cadastro vai direto ao painel como hoje; aviso sem botão; rotas do
    código respondem `EMAIL_NOT_CONFIGURED`, nunca 500.
12. Troca de e-mail pelo link (`/verify-email?mode=verifyAndChangeEmail`) continua funcionando, com o
    `oobCode` lido do emulador como no relatório de `magic-link-sign-in`.

**Combinações da tela nova:** light, dark, 390 px e 1440 px, pt-br/en/es, e o gate de 6 perguntas do
`docs/DESIGN.md` §5. A tela é de operar uma tarefa só: o elemento que vence é o campo do código; o resto
(reenviar, sair) é secundário.

**Verificar no `/test`** (o que leitura de código não fecha):

- V1. `updateUser({ emailVerified: true })` não revoga a sessão: o cookie e o token continuam aceitos depois
  da confirmação, no emulador.
- V2. O aviso do painel não pisca depois da confirmação (o `reloadCurrentUser` chega antes da carga).
- V3. Na landing, o `router.push` do provider não vence a navegação para a app.
- V4. O preenchimento automático do código pelo sistema (`autocomplete="one-time-code"`) não quebra o campo
  no mobile.

**🔒 Não verificável sem infra externa:** entrega real do e-mail com o código (exige Resend com domínio
verificado). Vira "não verificado", não reprovação.

### 10. Critérios de aceite (resumo; o `/test` escreve no formato §9.1)

- Com e-mail ligado, cadastro com senha pela app termina em `/confirm-email`, nunca no painel.
- Painel comum, onboarding e convite redirecionam a conta não confirmada; as rotas guardadas respondem 403
  `AUTH_EMAIL_VERIFICATION_REQUIRED`.
- Código certo abre o painel sem novo login e grava `account.email.verify` uma vez.
- Errado, vencido, esgotado, reenvio antes de 60 s e 6º envio na hora respondem com o `error.code` da tabela
  4.6 e mensagem traduzida.
- Admin e personificação não são bloqueados; Google não passa pela tela.
- Sem e-mail configurado, nada muda no cadastro e no painel, o aviso não tem botão e as rotas novas nunca
  respondem 500.
- O código não aparece em resposta, log nem documento em claro.

## Etapa 2: blueprint técnico

### 10.1 Contrato (`packages/sdk/src/actions/auth/action.ts`)

```ts
export type AuthMePayload = {
    uid: string;
    type: UserType | null;
    email: string | null;
    preferences: UserPreferences | null;
    onboarding: OnboardingStateDTO | null;
    /** True while a common account must confirm its address by code before using the panel. */
    emailVerificationRequired: boolean;
};

export type SignUpRequest = {
    email: string;
    password: string;
    /** Language of the verification code email. */
    locale?: string;
};

export type AuthAccountCreated = { created: true; emailVerificationRequired: boolean };

export type EmailVerificationCodeStatus = {
    required: boolean;
    pending: boolean;
    expiresAt: string | null;
    resendAvailableAt: string | null;
};

export type EmailVerificationCodeSendBody = { locale?: string };

export type EmailVerificationCodeSent = {
    sent: true;
    expiresAt: string;
    resendAvailableAt: string;
};

export type EmailVerificationCodeConfirmBody = { code: string };

// AuthActions
async emailVerificationCodeStatus(): Promise<EmailVerificationCodeStatus>        // GET  /auth/email-verification/code
async sendEmailVerificationCode(body?: EmailVerificationCodeSendBody)
    : Promise<EmailVerificationCodeSent | AuthActionRequested>                   // POST /auth/email-verification/code
async confirmEmailVerificationCode(body: EmailVerificationCodeConfirmBody)
    : Promise<AuthActionConfirmed>                                               // POST /auth/email-verification/code/confirm
```

### 10.2 Rotas

**Esqueleto do confirm** (`apps/api/app/(routes)/auth/email-verification/code/confirm/route.ts`):

```ts
export async function POST(req: NextRequest) {
    const actor = await resolveApiActor(req);
    if (!actor) return invalidToken();
    if (!isEmailEnabled()) return emailNotConfigured();

    const profile = await userRepository.findByReferenceId(actor.uid);
    if (!profile) return commonPanelForbidden();
    if (!requiresEmailCodeVerification({ email: actor.email, emailVerified: actor.emailVerified, type: profile.type })) {
        return Response.json({ data: { confirmed: true } });
    }

    const parsedBody = await parseRequestJson(req);
    if (!parsedBody.ok) return parsedBody.response;
    const parsed = parseEmailVerificationCodeConfirm(parsedBody.value);
    if (!parsed.ok) return parsed.response;

    const outcome = await emailVerificationCodeRepository.attempt(actor.uid, {
        addressHash: hashAddress(actor.email),
        code: parsed.value.code,
        now: new Date(),
    });
    if (outcome.status !== "matched") return refusalFor(outcome);   // INVALID | EXPIRED | LOCKED

    try {
        await getAuthInstance().updateUser(actor.uid, { emailVerified: true });
    } catch (error) {
        logEvent("auth", "email-verify-update-failed", { requestId: requestIdFrom(req), reason: adminAuthErrorReason(error) });
        return Response.json({ error: { code: "AUTH_EMAIL_VERIFICATION_FAILED" } }, { status: HTTP_STATUS.SERVICE_UNAVAILABLE });
    }

    await emailVerificationCodeRepository.purgeByUid(actor.uid).catch(logPurgeFailure);
    await recordAccountLifecycleEvent({
        action: AuditAction.ACCOUNT_EMAIL_VERIFY,
        profileId: profile.id,
        uid: actor.uid,
        label: actor.email ?? null,
        requestId: requestIdFrom(req),
    });

    return Response.json({ data: { confirmed: true } });
}
```

**Exemplos:**

```http
POST /auth/email-verification/code
{ "locale": "pt-br" }
→ 200 { "data": { "sent": true, "expiresAt": "2026-11-28T11:10:00.000Z", "resendAvailableAt": "2026-11-28T11:01:00.000Z" } }
→ 429 { "error": { "code": "EMAIL_VERIFICATION_CODE_RECENTLY_SENT" } }   Retry-After: 42

POST /auth/email-verification/code/confirm
{ "code": "048213" }
→ 200 { "data": { "confirmed": true } }
→ 400 { "error": { "code": "EMAIL_VERIFICATION_CODE_INVALID" } }

GET /auth/email-verification/code
→ 200 { "data": { "required": true, "pending": true, "expiresAt": "…", "resendAvailableAt": "…" } }

POST /auth/sign-up
{ "email": "qa-signup-code@example.com", "password": "<senha>", "locale": "es" }
→ 201 { "data": { "created": true, "emailVerificationRequired": true } }
```

Tabela `error.code` → status: seção 4.6.

### 10.3 Persistência

```ts
// (shared)/lib/email-verification-code.ts
export type EmailVerificationCodeRecord = {
    id: string;                 // UID do Firebase Auth
    addressHash: string;
    codeHash: string | null;
    codeSalt: string | null;
    expiresAt: string | null;
    failedAttempts: number;
    lastSentAt: string | null;
    sendWindowStartedAt: string;
    sendsInWindow: number;
    createdAt: string;
    updatedAt: string;
    deletedAt: string | null;
};

export type IssueOutcome =
    | { status: "issued"; code: string; expiresAt: Date; resendAvailableAt: Date }
    | { status: "recently-sent"; retryAfterSeconds: number }
    | { status: "limit-reached"; retryAfterSeconds: number };

export type AttemptOutcome =
    | { status: "matched" }
    | { status: "invalid" }
    | { status: "expired" }
    | { status: "locked" };
```

O código em claro só existe no `IssueOutcome`, em memória, até virar o `data` do `sendEmail`.

### 10.4 Pseudo-diffs de arquivos existentes

```diff
// apps/api/app/(guards)/common-panel.ts  (depois do bloco das linhas 97-111)
+        if (
+            !resolved.data.isImpersonating &&
+            requiresEmailCodeVerification({
+                email: userRecord.email,
+                emailVerified: userRecord.emailVerified,
+                type: subjectProfile.type,
+            })
+        ) {
+            return Response.json(
+                { error: { code: "AUTH_EMAIL_VERIFICATION_REQUIRED" } },
+                { status: 403 }
+            );
+        }
```

```diff
// apps/api/(shared)/mappers/user.mapper.ts  toSessionUser
     onboarding: plainObjectOrNull(merged.onboarding),
+    emailVerificationRequired: requiresEmailCodeVerification({
+        email: typeof merged.email === "string" ? merged.email : null,
+        emailVerified: merged.emailVerified === true,
+        type: userTypeOrNull(merged.type),
+    }),
```

```diff
// apps/api/app/(routes)/auth/sign-up/route.ts  (depois do createDefaultUserProfile)
+    const emailVerificationRequired = isEmailEnabled();
+    if (emailVerificationRequired) {
+        await issueAndSendVerificationCode({ uid, email: parsed.value.email, displayName: null,
+            locale: resolveLocale(parsed.value.locale), now: new Date() })
+            .catch(() => logEvent("auth", "verification-code-send-failed", { requestId: requestIdFrom(req) }));
+    }
     return Response.json(
-        { data: { created: true } },
+        { data: { created: true, emailVerificationRequired } },
```

```diff
// apps/api/proxy.ts
     "/auth/email-change/confirm",
+    "/auth/email-verification/code",
+    "/auth/email-verification/code/confirm",
 ...
 const STRICT_RATE_LIMITED_METHODS = new Map<string, readonly string[]>([
     ["/organization/invitations", ["POST"]],
+    ["/auth/email-verification/code", ["POST"]],
 ]);
```

```diff
// apps/api/(shared)/lib/account-erasure.ts  etapa authAccount
         await runStep("authAccount", async () => {
+            await emailVerificationCodeRepository.purgeByUid(input.uid);
             await revokeUserSessions(input.uid);
```

```diff
// apps/app/app/[locale]/(authenticated)/(common)/layout.tsx
+    const emailVerificationPath = await resolveEmailVerificationRedirect(locale);
+    if (emailVerificationPath) {
+        redirect(emailVerificationPath);
+    }
+
     const onboardingPath = await resolveOnboardingRedirect(locale);
```

```diff
// apps/app/app/[locale]/(unauthenticated)/sign-up/components/SignUpFormClient.tsx
-    const requestVerificationEmail = async (credential: UserCredential) => { … };
     const createAccount = useMutation({
-        mutationFn: (credentials: SignUpRequest) => apiClient.authApi.signUp(credentials),
+        mutationFn: (credentials: SignUpRequest) => apiClient.authApi.signUp({ ...credentials, locale }),
         …
-            signIn.mutate(credentials, { onSuccess: requestVerificationEmail });
+            signIn.mutate({ email: credentials.email, password: credentials.password });
```

```diff
// apps/web/app/[locale]/sign-up/components/sign-up-form-client.tsx
-    const requestVerificationEmail = async (credential: UserCredential) => { … };
     const createAccount = useMutation({
-        mutationFn: (credentials: SignUpRequest) => apiClient.authApi.signUp(credentials),
+        mutationFn: (credentials: SignUpRequest) => apiClient.authApi.signUp({ ...credentials, locale }),
         …
-        onSuccess: (_created, credentials) => {
+        onSuccess: (created, credentials) => {
             trackEvent(ANALYTICS_EVENT.signUp, { method: "email" });
-            signIn.mutate(credentials, { onSuccess: requestVerificationEmail });
+            signIn.mutate(
+                { email: credentials.email, password: credentials.password },
+                { onSuccess: () => confirmEmailUrl && created.emailVerificationRequired && window.location.assign(confirmEmailUrl) }
+            );
```

```diff
// apps/app/shared/components/ui/EmailNotVerifiedNotice.tsx
-    const { resendVerificationMutation } = useEmailVerification();
 …
-                    <Button …>{noticeCopy.resend}</Button>
```

### 10.5 Árvore de arquivos

```
packages/sdk/src/actions/auth/action.ts                                   (tipos + 3 métodos)
apps/api/(shared)/lib/email-verification-code.ts                          (novo: regra, puros, serviço)
apps/api/(shared)/mappers/email-verification-code.mapper.ts               (novo)
apps/api/(shared)/repositories/email-verification-code.repository.ts      (novo)
apps/api/(shared)/validation/auth.schema.ts                               (locale no sign-up + 2 schemas)
apps/api/app/(routes)/auth/email-verification/code/route.ts               (novo: GET, POST)
apps/api/app/(routes)/auth/email-verification/code/confirm/route.ts       (novo: POST)
apps/api/app/(routes)/auth/sign-up/route.ts                               (emite o primeiro código)
apps/api/app/(guards)/common-panel.ts                                     (recusa)
apps/api/(shared)/mappers/user.mapper.ts                                  (flag no toSessionUser)
apps/api/(shared)/lib/account-erasure.ts                                  (purge)
apps/api/proxy.ts                                                         (budget estrito)
apps/app/app/[locale]/(authenticated)/confirm-email/**                    (novo)
apps/app/lib/server/emailVerification.ts                                  (novo)
apps/app/shared/lib/emailVerification.ts                                  (novo: puros)
apps/app/shared/lib/queryKeys.ts                                          (emailVerification.codeStatus)
apps/app/app/[locale]/(authenticated)/(common)/layout.tsx                 (desvio)
apps/app/app/[locale]/(authenticated)/onboarding/page.tsx                 (desvio)
apps/app/app/[locale]/(unauthenticated)/invite/page.tsx                   (desvio)
apps/app/app/[locale]/(unauthenticated)/sign-up/components/SignUpFormClient.tsx
apps/app/shared/components/ui/EmailNotVerifiedNotice.tsx
apps/app/shared/hooks/useEmailVerification.ts                             (sai o reenvio)
apps/web/app/[locale]/sign-up/components/sign-up-form-client.tsx
packages/design-system/components/form/hookform/hookformInputOTP.tsx      (novo) + index.ts
packages/email/templates/verification-code.tsx                            (novo) + previews + preview-data
packages/internationalization/translations/apps/app/pages/emailVerification/index.ts
packages/internationalization/translations/packages/email/index.ts
packages/internationalization/translations/packages/shared/utils.ts
docs/PRE-PRODUCTION.md                                                    (§3 e §8, ver 10.7)
docs/SECURITY.md                                                          (linha do rate limit e do bloqueio)
```

### 10.6 Ordem de implementação e commits

1. `feat(sdk): add email verification code contract`
2. `feat(api): add email verification code store and rules` (lib, mapper, repositório, schemas, testes
   unitários e o de emulador)
3. `feat(api): add email verification code routes` (as duas rotas, `proxy.ts`, testes de rota)
4. `feat(api): send the first code on sign-up and require it in the common panel` (sign-up, guard,
   `toSessionUser`, erasure, testes)
5. `feat(design-system): add HookFormInputOTP`
6. `feat(email): add verification code template`
7. `feat(app): add the confirm-email screen` (página, hooks, schema, helpers, testes)
8. `feat(app): send unverified accounts to confirm-email` (layout, onboarding, convite, cadastro, aviso,
   fixturas)
9. `feat(web): lead landing sign-up to the confirm-email screen`
10. `feat(internationalization): add email verification code copy and errors`
11. `docs: email verification code in pre-production and security`
12. `docs(features): signup-email-verification` (último)

### 10.7 Env e o que cada fork configura

Nenhuma variável nova. O comportamento liga sozinho quando `RESEND_FROM` e `RESEND_TOKEN` estão preenchidos.

**Pré-requisitos manuais de infra** (o `/develop` não os satisfaz e o `/test` não reprova por eles; o
`/develop` registra em `docs/PRE-PRODUCTION.md`):

- **§3 (Resend com domínio verificado) muda de peso.** Com o recurso, preencher `RESEND_*` passa a travar o
  cadastro na entrega do e-mail. Uma chave da Resend com domínio ainda não verificado só entrega para o
  endereço do dono da conta Resend, e qualquer outra pessoa fica presa na tela do código. A ordem é verificar
  o domínio e só então preencher as variáveis no ambiente de produção.
- **Regras do Firestore:** nenhuma regra nova, mas a coleção depende da publicação que o §1 já cobra.
- **§8 (`ARCJET_KEY`):** acrescentar que os limites do código não dependem dela; ela só soma o limite por IP.

**Rollback:** reverter os commits. Os documentos de `emailVerificationCode` ficam órfãos e inofensivos, e as
contas confirmadas continuam confirmadas.

## Riscos

- **Provedor fora do ar com e-mail ligado.** Ninguém termina o cadastro enquanto a Resend recusa. A tela
  mostra `EMAIL_SEND_FAILED`, libera tentar de novo na hora e oferece sair. Não há bypass, de propósito.
- **Conta presa sem conseguir excluir.** A conta não confirmada não alcança `/account/deletion`. Ela some se
  confirmar e excluir, ou pela mão do admin. Expurgo automático é a pergunta 5 da spec, fora do corte.
- **Força bruta offline com o banco vazado.** Ver seção 7: o hash impede ler o código, não adivinhá-lo.
- **Arquivos em contenção com outras tarefas da rodada:** `apps/web/__tests__/signUpAnalytics.test.tsx` e o
  `packages/auth/provider.tsx` (lido, não editado por este plano) estão modificados por
  `auth-session-hygiene`. O `/develop` parte do estado atual do working tree.

## Perguntas em aberto

1. **Mostrar o endereço inteiro na tela do código, em vez de mascarado?**
   Opções: (a) mascarado, como diz a spec; (b) inteiro.
   Adotada: **(a)**, porque é o que a spec pede (escada, degrau 1). Recomendo reavaliar para (b): quem errou o
   próprio e-mail só percebe vendo o endereço, e a máscara esconde justamente a parte local; a tela só abre
   para o próprio titular logado, então a máscara protege pouco.

2. **Como o QA lê o código no emulador?**
   Opções: (a) log do código só com emulador ligado; (b) o QA grava o desafio direto no emulador com um
   código conhecido; (c) um transporte de e-mail local de captura.
   Adotada: **(b)**. Não exige código de produto, e a regra "sem código em log" não fica dependendo de uma
   variável de ambiente que um fork pode deixar ligada em produção. (c) exigiria dependência ou serviço novo.

3. **`HookFormInputOTP` no design system ou `InputOTP` controlado na página?**
   Opções: (a) `HookFormInputOTP` genérico; (b) `InputOTP` com `useState` local.
   Adotada: **(a)**. A regra 7 manda formulário passar pelos `HookForm*`, e o MFA (`account-security-mfa`, no
   backlog) vai pedir o mesmo campo de 6 dígitos. É abstração com um uso só hoje; se preferir o menor raio,
   (b) evita mexer em `packages/design-system`.

4. **O botão de reenvio do aviso do painel sai de vez?**
   Opções: (a) sai, e o aviso fica só informativo; (b) fica só quando o e-mail está ligado; (c) o aviso sai
   inteiro.
   Adotada: **(a)**. Com e-mail ligado a conta não confirmada não chega ao painel, então (b) é código que
   nunca renderiza; (c) contraria a spec, que pede o aviso sem o reenvio.

5. **A rota `POST /auth/email-verification/send` (link) fica sem chamador no front.**
   Opções: (a) manter; (b) remover junto com a action do SDK.
   Adotada: **(a)**. A spec manda não remover o link, a rota é pequena e já tem teste, e remover API pública
   está fora do corte. Fica registrada como dívida concreta para o backlog.

6. **Teto de envios por hora.**
   A spec pede "teto por hora" sem número. Adotado: **5**, que dá 25 palpites por hora com 5 tentativas por
   código e deixa folga para quem não recebeu o primeiro e-mail.
