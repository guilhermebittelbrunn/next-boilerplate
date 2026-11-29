# Plano: segundo fator (TOTP) com códigos de recuperação, ligado por configuração

> Spec: [`specs/features/account-security-mfa.md`](../spec.md), fatia 3 (itens 5 e 6 do
> corte). As fatias 1 (política de senha) e 2 (sessões) já foram entregues. O histórico da fatia 1, que ocupava esta
> pasta, foi movido para [`password-policy/`](../password-policy/STATE.md); a fatia 2 vive em
> [`docs/features/account-active-sessions/`](../../account-active-sessions/STATE.md).
>
> Plano feito em rodada autônoma do `/cycle`. Ninguém foi consultado; cada decisão tomada sem perguntar está na seção
> "Perguntas em aberto", com a opção adotada e o porquê.

## Resumo da decisão central

O segundo fator é **TOTP implementado na própria API**, com `node:crypto` e nenhuma dependência nova, e não o TOTP do
Firebase/Identity Platform. A API passa a guardar, no registro de sessão que a fatia 2 já consulta a cada requisição, se
aquela sessão ainda deve o segundo fator. Enquanto deve, a API recusa tudo, exceto as rotas do desafio, e o front-end
não consegue gravar o cookie de sessão, porque `sessionPOST` pergunta à API antes de escrever. O controle mora no
servidor, cobre todas as entradas de login (senha, Google/GitHub/Microsoft, link por e-mail, app e web) e funciona sob o
emulador.

A feature liga com uma única variável na `apps/api`, `AUTH_SECOND_FACTOR_KEY` (32 bytes em base64), que também é a chave
que cifra os segredos TOTP guardados. Vazia ou ausente, nada muda: o painel não aparece, nenhuma sessão é marcada como
pendente e o login é o de hoje.

O custo dessa escolha é um risco residual que o TOTP nativo não teria, descrito em 6.3 e na pergunta P1: quem tem só a
senha ainda obtém um ID token do Firebase e pode usar a REST do Identity Toolkit contra o registro da conta (trocar a
senha, apagar a conta). Não alcança dado nenhum, porque Firestore e Storage negam todo cliente e a API recusa a sessão,
mas pode trancar o dono fora do login.

# Etapa 1. Análise

## 1. Contexto

**Problema.** A conta vale o que vale a senha (ou a conta do provedor social). Não há segundo fator. A spec pede um
segundo fator **opcional**, que o usuário liga por conta própria, exigido em todo login enquanto ligado, e entregue
**junto** com códigos de recuperação, porque sem eles quem perde o celular vira fila de suporte.

**Objetivo desta fatia (itens 5 e 6 do corte).**

1. Na aba Segurança da conta, o usuário liga o segundo fator: lê o segredo num app autenticador, confirma com um código
   de 6 dígitos e recebe 10 códigos de recuperação, mostrados uma única vez.
2. Com o fator ligado, todo login novo para numa tela de desafio. Ele entra com o código do app ou com um código de
   recuperação, que só vale uma vez.
3. Ele pode desligar o fator e gerar novos códigos de recuperação, e as duas ações pedem um código válido.
4. Sem `AUTH_SECOND_FACTOR_KEY`, a app sobe, o build passa, a aba Segurança fica como hoje e o login também.

**Fora de escopo (da spec, mantido).** Passkeys/WebAuthn, SMS, MFA obrigatório por política (admins ou fork inteiro),
reautenticação para ações sensíveis, alerta de novo dispositivo, bloqueio por tentativa no login de senha.

**Fora de escopo (decidido aqui, ver perguntas).** QR code na tela de ativação (exige dependência nova, P3); desafio na
própria landing `apps/web` (P4); reset do segundo fator pelo admin (P5); painel na área admin (P6).

**Corte de MVP.** O menor corte que entrega o valor sem criar fila de suporte: TOTP + 10 códigos de recuperação + desligar
+ regenerar códigos. Sem QR, sem reset pelo admin.

**Apps impactados.** `apps/api` (núcleo), `apps/app` (tela de desafio e painel), `apps/web` (só reconhece a recusa e
avisa), `packages/auth` (estado de sessão "segundo fator pendente"), `packages/sdk` (ações e mapeamento da recusa),
`packages/internationalization`.

**Área do painel.** Comum (aba Segurança da conta). **Modo de produto:** ambos. **Depende de plano:** não.

### 1.1 Fontes

| Fonte | O que diz | Coletado |
|-------|-----------|----------|
| Spec `account-security-mfa.md` | corte, armadilha dos códigos de recuperação, custo do GCIP "não confirmado", notas para a fatia 3 | 2026-11-28 |
| [firebase.google.com/docs/auth/web/totp-mfa](https://firebase.google.com/docs/auth/web/totp-mfa) | TOTP só depois do upgrade para "Firebase Authentication with Identity Platform"; "MFA requires email verification"; liga por `projectConfigManager().updateProjectConfig({ multiFactorConfig })` (Admin SDK ≥ 11.6.0); custom token não suporta MFA | 2026-11-28 |
| [firebase.google.com/docs/emulator-suite/connect_auth](https://firebase.google.com/docs/emulator-suite/connect_auth) | o emulador documenta MFA **por SMS**; TOTP não é mencionado | 2026-11-28 |
| [firebase.google.com/pricing](https://firebase.google.com/pricing) | Identity Platform: 50 mil MAU sem custo (Spark e Blaze), acima disso "Google Cloud pricing"; não traz preço de MFA nem o preço por MAU | 2026-11-28 |
| [cloud.google.com/identity-platform/pricing](https://cloud.google.com/identity-platform/pricing) | não foi lido: a página veio truncada | 2026-11-28 |

Nenhuma nota nova foi gravada em `specs/reference/research/`: o preço do Identity Platform deixou de decidir a fatia,
porque a abordagem adotada não usa o serviço. A pergunta P1 registra que a alternativa nativa precisa dessa nota se um
dia for reconsiderada.

### 1.2 As duas abordagens

| | **A. TOTP nativo do Firebase (Identity Platform)** | **B. TOTP próprio na API (adotada)** |
|---|---|---|
| Infra | upgrade do projeto para Identity Platform + ligar TOTP por Admin SDK (provisionamento, fora do mandato do ciclo) | nenhuma; uma env com chave gerada localmente |
| Custo | 0 até 50 mil MAU; acima, preço por MAU não confirmado | zero |
| Dependência nova | nenhuma | nenhuma (`node:crypto`) |
| Emulador | TOTP não documentado no emulador → sem teste no CI nem no `/test` | funciona igual sob o emulador |
| Códigos de recuperação | **o Firebase não tem**; teria de ser construído do mesmo jeito, e usar um código exigiria a API desinscrever o fator sem ter visto o primeiro fator concluir | parte do mesmo modelo |
| Pré-requisito da conta | e-mail verificado | nenhum (conta só social também liga) |
| Força | não emite ID token antes do segundo fator; nada passa | o Firebase emite o ID token com o primeiro fator; a API recusa a sessão. Resta o risco da REST do Identity Toolkit (6.3) |
| Raio no código | `packages/auth/client.ts` (resolver de `auth/multi-factor-auth-required`), três telas, rotas de inscrição no cliente | registro de sessão, uma rota de desafio, painel |

**Por que B, pela escada.** A spec manda que tudo seja opt-in e que nenhum fork pague pelo que não usa (item 6 e
"Riscos"). A política do ciclo proíbe serviço pago e provisionamento sem relatório, e exige modo degradado testado. A
abordagem A falha em três pontos concretos: precisa de provisionamento, não tem teste possível sob o emulador e não
resolve os códigos de recuperação, que a spec põe como condição. A abordagem B atende tudo isso e reaproveita a peça que
a fatia 2 deixou pronta: a consulta ao registro de sessão em toda requisição (`resolve-api-actor.ts:57-79`). **A
descartada fica registrada como caminho de endurecimento (P1).**

## 2. Dados (Firestore)

### 2.1 Coleção nova `userSecondFactor`

Um documento por conta, id `encodeURIComponent(uid)` (mesma regra de `sessionDocId`, `session-key.ts:20-23`). Nunca sai
pela API como está: o DTO público é outro (seção 3).

| campo | tipo | default | null? | por quê |
|-------|------|---------|-------|---------|
| `uid` | string | - | não | dono |
| `secret` | `{ iv, tag, data }` (base64) | `null` | sim | segredo TOTP ativo, cifrado com AES-256-GCM, AAD = uid |
| `pendingSecret` | `{ iv, tag, data }` | `null` | sim | segredo gerado na ativação, ainda não confirmado |
| `pendingCreatedAt` | Timestamp | `null` | sim | o pendente expira em 10 min |
| `enabledAt` | Timestamp | `null` | sim | `!= null` ⇔ fator ligado |
| `lastUsedStep` | number | `null` | sim | último passo de 30 s aceito; recusa reuso do mesmo código |
| `recoveryCodes` | `{ hash: string; usedAt: Timestamp \| null }[]` | `[]` | não | HMAC-SHA256 de cada código; uso único |
| `recoveryCodesGeneratedAt` | Timestamp | `null` | sim | mostrado no painel |
| `createdAt` / `updatedAt` | Timestamp | agora | não | padrão do repo |
| `deletedAt` | Timestamp | `null` | sim | padrão do `BaseRepository`; desligar **apaga** o documento (não há o que preservar) |

### 2.2 Campos novos no registro `session` (fatia 2)

| campo | tipo | default | por quê |
|-------|------|---------|---------|
| `secondFactorRequired` | boolean | ausente = `false` | gravado na criação do registro quando a conta tem fator ligado |
| `secondFactorVerifiedAt` | Timestamp | `null` | sessão liberada |
| `secondFactorFailures` | number | `0` | tentativas erradas no desafio desta sessão |

São dois campos e não um status de propósito: `createSeen` grava com `merge` (`session.repository.ts:111-126`), e uma
requisição paralela que crie o registro depois da verificação regravaria `"pending"` por cima de `"verified"`. Com
`secondFactorRequired: true` + `secondFactorVerifiedAt`, a escrita atrasada não apaga a liberação.

O motivo de revogação ganha o valor `"second-factor"` (`REVOKED_REASONS`, `session.mapper.ts:38-42`), para a sessão
encerrada por excesso de tentativas.

### 2.3 Consultas

Só leituras por id (`findById`) e transações sobre um documento. Nenhum índice novo, nenhuma consulta com `orderBy`. O
limite do `BaseRepository` não pesa.

### 2.4 Dados existentes

Nenhuma migração. Registros de sessão antigos não têm `secondFactorRequired` e leem como `false`. Contas sem documento
em `userSecondFactor` têm o fator desligado.

### 2.5 Ciclo de vida da conta

- Exclusão de conta: `account-erasure.ts` ganha `userSecondFactorRepository.purgeByUid(uid)` ao lado das purgas de
  sessão (`:231`) e de código de verificação (`:238`).
- Exportação de dados: o segredo e os hashes **não** entram. Conferir no `/develop` que `account-export.ts` monta a
  exportação por lista explícita de coleções; se montar, não muda nada.
- `firestore.rules` nega todo cliente (`firestore.rules:32`); a coleção nova herda isso.

## 3. Contrato `@repo/sdk`

Contexto `common` (conta própria) e `auth` (desafio, sem guard de painel).

```ts
// packages/sdk/src/types/account/... (junto dos tipos de sessão)
export type AccountSecondFactorStatusDTO = {
    available: boolean;              // a API tem a chave configurada
    enabled: boolean;
    enabledAt: string | null;
    recoveryCodesRemaining: number;  // 0 quando desligado
    recoveryCodesGeneratedAt: string | null;
};
export type AccountSecondFactorSetupDTO = {
    secret: string;                  // base32, para digitar no app
    otpauthUri: string;              // otpauth://totp/<issuer>:<email>?secret=...&issuer=...
    expiresAt: string;
};
export type AccountSecondFactorCodeRequest = { code: string };       // TOTP (6 dígitos) ou código de recuperação
export type AccountRecoveryCodesDTO = { recoveryCodes: string[] };   // mostrados uma única vez
export type AuthSecondFactorVerifyRequest =
    | { code: string; recoveryCode?: never }
    | { recoveryCode: string; code?: never };
export type AuthSecondFactorVerified = { verified: true };
```

Ações novas:

| ação | método/rota | onde |
|------|-------------|------|
| `account.secondFactorStatus()` | `GET /account/second-factor` | `actions/account/action.ts` |
| `account.startSecondFactorSetup()` | `POST /account/second-factor/setup` | idem |
| `account.enableSecondFactor(body)` | `POST /account/second-factor/enable` → `AccountRecoveryCodesDTO` | idem |
| `account.disableSecondFactor(body)` | `POST /account/second-factor/disable` | idem |
| `account.regenerateRecoveryCodes(body)` | `POST /account/second-factor/recovery-codes` → `AccountRecoveryCodesDTO` | idem |
| `authApi.verifySecondFactor(body)` | `POST /auth/second-factor/verify` | `actions/auth/action.ts` |

`sessionAuthority` (`packages/sdk/src/client/sessionAuthority.ts:46-59`) passa a devolver
`"second-factor-required"` quando a API responde `401 AUTH_SECOND_FACTOR_REQUIRED`, ao lado de
`isSessionRevokedError` (`:9-20`). **Quem quebra:** ninguém; `SessionStanding` ganha um membro e o único `switch` sobre
ele é `refuseRevokedSession` (`session-routes.ts:62-79`), ajustado na mesma fatia.

## 4. API (`apps/api`)

### 4.1 Peças puras (`(shared)/lib`)

- `totp.ts`: RFC 6238 sobre `createHmac("sha1")`, 6 dígitos, passo de 30 s, aceita o passo atual e um de cada lado.
  `generateTotpSecret()` (20 bytes de `randomBytes`), `encodeBase32`/`decodeBase32` (RFC 4648, ~25 linhas),
  `buildOtpauthUri({ issuer, account, secret })`, `matchTotpStep(secret, code, now): number | null` (devolve o passo
  que casou, para o controle de reuso). Comparação com `timingSafeEqual`.
- `second-factor-key.ts`: lê `env.AUTH_SECOND_FACTOR_KEY`, decodifica base64 e exige 32 bytes. Valor malformado conta
  como ausente e registra `logEvent("auth", "second-factor-key-invalid")` uma vez. Exporta `isSecondFactorAvailable()`,
  `sealSecret(uid, secret)` / `openSecret(uid, sealed)` (AES-256-GCM, IV de 12 bytes, AAD = uid) e
  `hashRecoveryCode(code)` (HMAC-SHA256 com subchave derivada por `hkdfSync("sha256", key, "", "recovery-codes", 32)`).
- `recovery-codes.ts`: `generateRecoveryCodes()` gera 10 códigos `XXXXX-XXXXX` num alfabeto base32 sem `0/O/1/I`
  (50 bits cada); `normalizeRecoveryCode()` tira espaço e hífen e põe em maiúsculas.
- `second-factor.ts`: regra de decisão pura, no molde de `evaluateAttempt` da verificação por e-mail
  (`email-verification-code.repository.ts:140-177`): `evaluateSecondFactorAttempt(record, input, now)` →
  `{ status: "verified", via: "totp" | "recovery", step?, codeIndex? } | { status: "invalid" }`.

Por que HMAC e não SHA-256 puro nos códigos de recuperação: 50 bits com hash rápido é quebrável offline em escala de
dias com GPU. Com a chave fora do banco, um vazamento do Firestore não basta.

### 4.2 Estado da sessão

`session-tracker.ts`:

- `trackSession` (`:106-136`) passa a responder `"active" | "revoked" | "second-factor-required"`.
- Registro conhecido: `record.secondFactorRequired && !record.secondFactorVerifiedAt` → `"second-factor-required"`.
  Não consulta mais nada.
- Registro novo (`recordNewSession`, `:73-95`): **só quando `isSecondFactorAvailable()`**, lê
  `userSecondFactor/<uid>`; com `enabledAt`, grava `secondFactorRequired: true` e responde
  `"second-factor-required"`. A leitura acontece uma vez por sessão, não por requisição.
- **Falha fechada só onde importa.** Hoje uma falha de leitura deixa passar (`:116-119`), com o argumento de que o guard
  lê o perfil logo depois. Para o segundo fator isso vira brecha, então: se a leitura de `userSecondFactor` falhar, o
  registro não é criado e a resposta é `"second-factor-required"`. Sem a chave, essa leitura nem acontece, então forks
  sem a feature não ganham ponto de falha novo.

`resolve-api-actor.ts`:

- `ApiCredential` ganha `{ status: "second-factor-required"; user; sessionKey }`.
- `sessionKey === null` (`:66-68`): com a feature ligada, consulta o fator da conta e, se ligado, responde
  `"second-factor-required"`. Na prática todo ID token traz `auth_time`, mas o caminho sem chave não pode ser a porta
  dos fundos.
- `resolveApiActor` (`:82-87`) continua devolvendo `null` para tudo que não é `"active"`. Resultado: **todos os guards
  (`admin.ts:34-42`, `common-panel.ts:113-120`), `/auth/me` e `/auth/email-verification/send` recusam a sessão
  pendente sem nenhuma linha alterada**, com o `401 AUTH_INVALID_TOKEN` de hoje.

### 4.3 Rotas

| rota | guard | o que faz |
|------|-------|-----------|
| `GET /auth/session` (existe, `auth/session/route.ts:12-29`) | `resolveApiCredential` | novo ramo: `401 AUTH_SECOND_FACTOR_REQUIRED` |
| `DELETE /auth/session` (existe, `:32-44`) | idem | encerra também a sessão pendente ("Cancelar" na tela de desafio) |
| `POST /auth/second-factor/verify` | `resolveApiCredential` (aceita a pendente) | valida código ou código de recuperação, libera a sessão |
| `GET /account/second-factor` | `requireOwnAccountApi` | status; `available: false` quando sem chave |
| `POST /account/second-factor/setup` | `requireOwnAccountApi` | gera `pendingSecret`, devolve segredo e URI |
| `POST /account/second-factor/enable` | `requireOwnAccountApi` | confere o código contra o pendente, liga, gera códigos, libera a sessão atual e encerra as outras |
| `POST /account/second-factor/disable` | `requireOwnAccountApi` | confere código (TOTP ou recuperação), apaga o documento |
| `POST /account/second-factor/recovery-codes` | `requireOwnAccountApi` | confere TOTP, troca todos os códigos |

`requireOwnAccountApi` (`common-panel.ts:203-207`) aceita o titular comum e o admin agindo sobre si, e já recusa escrita
sob personificação. Todas as rotas usam `ctx.user.uid` (dono da credencial), como as rotas de sessão
(`revoke-others/route.ts:19-23`).

**`POST /auth/second-factor/verify` em detalhe.**

1. `resolveApiCredential(req)`: `anonymous` → `401 AUTH_INVALID_TOKEN`; `revoked` → `401 AUTH_SESSION_REVOKED`;
   `active` → `200 { verified: true }` (idempotente: a sessão já está liberada); sem chave configurada →
   `404 AUTH_SECOND_FACTOR_UNAVAILABLE`.
2. `parseRequestJson` + Zod: exatamente um entre `code` (`/^\d{6}$/`) e `recoveryCode` (até 32 caracteres).
3. Transação em `userSecondFactor/<uid>` + `session/<id>`: avalia com `evaluateSecondFactorAttempt`.
   - TOTP: passo casado `> lastUsedStep`, senão inválido. Grava `lastUsedStep`.
   - Recuperação: compara o HMAC com cada hash não usado (sempre todos, tempo constante), marca `usedAt`.
   - Acerto: `session.secondFactorVerifiedAt = now`, zera `secondFactorFailures`.
   - Erro: `secondFactorFailures + 1`. Na 5.ª, a sessão é revogada (`revokedReason: "second-factor"`) e a resposta é
     `401 AUTH_SECOND_FACTOR_TOO_MANY_ATTEMPTS`; antes disso, `400 AUTH_SECOND_FACTOR_INVALID_CODE`.
4. Auditoria: `recordAuditEvent` com `ACCOUNT_SECOND_FACTOR_RECOVERY_USED` quando entrou por código de recuperação.

O limite de 5 é por sessão. Um atacante com a senha abre sessões novas à vontade, então o teto real vem do rate limit do
Arcjet já existente (`rate-limit-subject.ts`) e da janela pequena do TOTP (3 passos × 10⁶ códigos). Ver 6.2.

**`POST /account/second-factor/enable`.** Confere o código contra `pendingSecret` (expirado → `409
ACCOUNT_SECOND_FACTOR_SETUP_EXPIRED`), move para `secret`, grava `enabledAt`, gera os 10 códigos, grava os hashes e
devolve os códigos em claro **uma vez**. Em seguida: `sessionRepository` marca a sessão atual como liberada
(`resolveRequestSessionKey`, `session-key.ts:36-56`) e chama `revokeOthers` (`session.repository.ts:169-206`), porque as
outras sessões começaram antes do fator e nunca passaram por ele. Auditoria `ACCOUNT_SECOND_FACTOR_ENABLE`.

**`disable`** aceita código TOTP ou de recuperação (quem perdeu o celular e ainda tem os códigos consegue desligar).
Auditoria `ACCOUNT_SECOND_FACTOR_DISABLE`. **`recovery-codes`** aceita só TOTP (regenerar com código de recuperação
deixaria um código vazado renovar os próprios códigos). Auditoria `ACCOUNT_SECOND_FACTOR_RECOVERY_REGENERATE`.

### 4.4 Validação

Schemas em `(shared)/validation/second-factor.schema.ts`: `parseSecondFactorCode` (`{ code }`, TOTP de 6 dígitos ou
código de recuperação normalizado) e `parseSecondFactorVerify` (`code` xor `recoveryCode`). Falha → `400
VALIDATION_FAILED`, como o resto do repo.

### 4.5 Erros

| `error.code` | status | quando |
|--------------|--------|--------|
| `AUTH_SECOND_FACTOR_REQUIRED` | 401 | sessão pendente consultada por `GET /auth/session` e respondida por `sessionPOST` |
| `AUTH_SECOND_FACTOR_INVALID_CODE` | 400 | código errado, reusado ou de recuperação já usado |
| `AUTH_SECOND_FACTOR_TOO_MANY_ATTEMPTS` | 401 | 5.ª tentativa errada; sessão encerrada |
| `AUTH_SECOND_FACTOR_UNAVAILABLE` | 404 | rota chamada sem a chave configurada |
| `ACCOUNT_SECOND_FACTOR_ALREADY_ENABLED` | 409 | `setup`/`enable` com o fator ligado |
| `ACCOUNT_SECOND_FACTOR_NOT_ENABLED` | 409 | `disable`/`recovery-codes` com o fator desligado |
| `ACCOUNT_SECOND_FACTOR_SETUP_EXPIRED` | 409 | `enable` sem pendente ou com pendente vencido |

Todos entram em `apiErrors` nos 3 idiomas (`translations/packages/shared/utils.ts`). Sem chave, nenhuma rota responde
500: `GET /account/second-factor` responde `200 { available: false, ... }` e as outras, `404
AUTH_SECOND_FACTOR_UNAVAILABLE`.

### 4.6 Auditoria

Quatro valores novos em `AuditAction` (`packages/sdk/src/types/audit/audit.ts:2-20`) com `AuditTargetType.SESSION` ou
um alvo `ACCOUNT` se já existir; os rótulos traduzidos seguem o precedente de `ACCOUNT_SESSIONS_REVOKE_OTHERS`.

## 5. Front-end

### 5.1 `packages/auth`: um estado novo, um ponto de saída

- `types.ts:44`: `SessionStanding = "active" | "revoked" | "second-factor-required" | "unknown"`.
- `session-routes.ts`: `refuseRevokedSession` (`:62-79`) passa a responder `401 AUTH_SECOND_FACTOR_REQUIRED` para o novo
  standing, **sem** apagar cookie. Vale para `sessionPOST`, `sessionRefreshPOST` e `customTokenPOST`.
- `provider.tsx`:
  - prop nova `secondFactorPath?: () => string`;
  - `onAuthSuccess` (`:422-438`) vira `completeSignIn(user)`. Quando `establishSession` (`:405-420`) recebe
    `SessionCookieRejectedError` com `AUTH_SECOND_FACTOR_REQUIRED`, ela **não** faz `logout`: com `secondFactorPath`,
    navega para `${secondFactorPath()}?redirect=<o redirect atual>`; sem ele (a web), faz `logout` e mostra
    `packages.auth.provider.session.secondFactorElsewhere`;
  - contexto ganha `completeSecondFactor(): Promise<void>`, que pega o ID token do usuário Firebase atual, grava o
    cookie e segue o mesmo caminho de sucesso (alerta, `resolvePostLoginPath`, navegação). A tela de desafio chama isso
    depois do `verifySecondFactor`;
  - `applySignedInUser` (`:324-358`) já não faz `logout` para código que não é fim de sessão (`:351-354`), então o
    observador de token não derruba o usuário pendente. Nada muda ali.
- Entradas cobertas por esse ponto único: senha na app e na web (`signInMutation`, `:440-445`), Google na web
  (`:447-452`), link por e-mail (`:454-457`, a tela `EmailLinkCompletion.tsx` só vê sucesso e navegação).

### 5.2 `apps/app`

- `AppDesignProvider.tsx:34-35`: passa `secondFactorPath={() => \`/${locale}/sign-in/second-factor\`}`.
- **Login social** (`shared/lib/socialSignInApi.ts`): `exchangeForApiSession` (`:56-81`) grava o cookie por conta
  própria e, na falha, o chamador faz `signOut` (`:42-47`). Passa a ler o `error.code` da resposta de `/api/auth/session`
  e lançar `SecondFactorRequiredError` sem `signOut`. `SignInForm.tsx` e `SignUpFormClient.tsx` (uma conta existente
  pode clicar "Continuar com Google" no cadastro) tratam esse erro navegando para o desafio, com um helper único
  `goToSecondFactor(locale)` em `shared/lib/secondFactorNavigation.ts`.
- **`useSignedInRedirect.ts`**: hoje, sem cookie, faz `logout` (`:53-56`). Com `AUTH_SECOND_FACTOR_REQUIRED`, passa a
  levar ao desafio. Sem isso, um usuário pendente que volte ao `/sign-in` perderia o login de senha já feito.
- **Tela nova** `app/[locale]/(unauthenticated)/sign-in/second-factor/`:
  - `page.tsx` (RSC, metadados) + `components/SecondFactorChallenge.tsx` (`"use client"`) +
    `validations/secondFactorSchema.ts`;
  - `/sign-in` já é rota pública no proxy (`proxy.ts:90-91`), e o prefixo cobre o caminho novo;
  - sem usuário Firebase no cliente (visita direta, aba nova) → `router.replace("/<locale>/sign-in")`;
  - formulário: `HookFormInputOTP` (6 dígitos, `autoComplete="one-time-code"`) e um botão-link "Usar um código de
    recuperação" que troca para `HookFormInput`; enviar chama `apiClient.authApi.verifySecondFactor` e depois
    `completeSecondFactor()`;
  - `AUTH_SECOND_FACTOR_TOO_MANY_ATTEMPTS` e `AUTH_SESSION_REVOKED` → `signOut` + volta ao `/sign-in` com o alerta
    traduzido; `AUTH_SECOND_FACTOR_INVALID_CODE` → erro no campo, foco no campo;
  - "Cancelar e sair" → `useAuth().signOut`, que já chama `DELETE /api/auth/session` e marca a sessão pendente como
    encerrada.
- **Aba Segurança**: `AccountSecondFactorPanel.tsx`, renderizado por `AccountSecurityForm.tsx` junto do
  `AccountSessionsPanel` (mesmo bloco `passwordOnly ? null : ...`). Com `available: false` o componente devolve `null`:
  é isso que mantém a tela idêntica sem a env.
  - Hook de dados `useFindAccountSecondFactor.tsx` (`queryKeys.account.secondFactor`), mutações em
    `useAccountSecondFactorMutations.tsx`, no molde de `useListAccountSessions.tsx` e `useAccountSessionMutations.tsx`.
  - Desligado: descrição + botão "Ativar". O diálogo de ativação tem três passos: (1) segredo em grupos de 4
    caracteres, botão copiar, link `otpauth://` "Abrir no app autenticador" (abre o app no celular); (2) código de 6
    dígitos; (3) os 10 códigos de recuperação, com "Copiar" e "Baixar .txt" (Blob local), e o botão "Concluir" só
    habilita depois da caixa "Guardei os códigos em lugar seguro".
  - Ligado: "Ativado em <data>", "N códigos de recuperação restantes" (aviso quando ≤ 2), botões "Gerar novos códigos"
    e "Desativar", cada um abrindo um diálogo que pede código.
  - Sob personificação: botões desabilitados, como os de sessão (`isImpersonating`).
- Estados: carregando (skeleton do `SettingsSection`), erro (mensagem traduzida + tentar de novo), vazio não se aplica.

### 5.3 `apps/web`

Nenhuma tela nova. Sem `secondFactorPath`, o provider faz `logout` e mostra
`packages.auth.provider.session.secondFactorElsewhere` ("Esta conta usa verificação em duas etapas. Entre pelo
painel."). O usuário Firebase da web vive na origem da web; a tela de desafio da app não consegue usá-lo (P4).

### 5.4 i18n

Chaves novas nos 3 idiomas (árvore na seção 10.6): `apps.app.pages.signIn.secondFactor.*`,
`apps.app.pages.common.account.security.secondFactor.*`, `packages.auth.provider.session.secondFactorElsewhere`,
sete `apiErrors` e quatro rótulos de auditoria. `aria-label` do campo OTP e do botão copiar também vêm do dicionário.

## 6. Autorização e segurança

### 6.1 O que o servidor garante

- **O cookie só nasce depois do segundo fator.** `sessionPOST` consulta a API antes de gravar (`session-routes.ts:106`),
  e a API responde `AUTH_SECOND_FACTOR_REQUIRED` para a sessão pendente.
- **Mesmo sem cookie, nada passa.** O bearer de uma sessão pendente é recusado por todo guard, porque
  `resolveApiActor` devolve `null` (4.2).
- **API fora do ar não abre brecha.** `refuseRevokedSession` deixa gravar quando a API não responde (`:57-61`); um cookie
  gravado assim continua pendente na API e não alcança dado nenhum. A proxy deixa a navegação passar, e cada tela que
  busca dados recebe `401`.
- **SSO entre app e web.** O custom token herda a origem da sessão (`SESSION_ORIGIN_CLAIM`, `session-routes.ts:227-232`);
  a chave da sessão é a mesma (`session-key.ts:13-18`) e a liberação também. O custom token só é emitido a partir de
  cookie, que só existe depois do segundo fator.
- **Reuso de código.** `lastUsedStep` impede usar o mesmo TOTP duas vezes, inclusive em duas requisições simultâneas
  (transação).
- **Códigos de recuperação.** HMAC com chave fora do banco, uso único por transação, regenerar invalida todos.
- **Segredos em repouso.** AES-256-GCM com AAD = uid: um segredo copiado para o documento de outra conta não abre.
- **Personificação.** Admin personificando não liga, não desliga, não regenera (`requireOwnAccountApi` + escrita
  bloqueada) e o painel fica desabilitado. O desafio não é afetado: personificar não cria sessão nova.

### 6.2 Força do desafio contra adivinhação

Cada sessão tem 5 tentativas e cada tentativa acerta com probabilidade 3/10⁶ (3 passos aceitos). Abrir sessões novas
exige refazer o primeiro fator, e o rate limit do Arcjet na API já se aplica. O `/review` confere se
`/auth/second-factor/verify` entra na regra de rate limit existente; se não entrar, a rota passa a usar
`rateLimitSubject` como as rotas de código por e-mail.

### 6.3 Riscos residuais (registrados, não resolvidos)

1. **REST do Identity Toolkit com o ID token do primeiro fator.** Quem tem a senha consegue `accounts:update` (trocar
   senha, pedir troca de e-mail) e `accounts:delete` direto no Firebase. Não lê dado (Firestore/Storage negam cliente,
   a API recusa), mas pode trancar o dono fora do login ou apagar o registro de autenticação. Sem segundo fator esse
   mesmo atacante já fazia tudo isso e mais; com o fator, o estrago se limita ao registro de login. Fechar de verdade
   exige a abordagem A ou blocking functions do Identity Platform (P1). Vai para `docs/SECURITY.md` e
   `docs/PRE-PRODUCTION.md`.
2. **`POST /auth/sign-in/provider`** chama `getIdTokenSession` direto (`route.ts:45`) e devolve o perfil para um
   ID token de sessão pendente. Expõe só o próprio perfil a quem já autenticou no provedor social. Mantido, porque a
   rota cria o perfil no primeiro login.
3. **Trocar ou perder a chave** invalida todos os segredos cifrados: quem tinha o fator ligado não consegue mais passar
   pelo TOTP, só pelos códigos de recuperação. Remover a chave desliga a exigência para todo mundo. As duas coisas vão
   para `PRE-PRODUCTION.md`, como passo de operação.
4. **Sem reset pelo admin.** Quem perde celular e códigos depende do operador mexer no Firestore à mão (P5).

## 7. Testes (Vitest)

Todos no nível mais barato. Nenhum exige o emulador, salvo o último, que existe para provar a transação.

| arquivo | nível | prova |
|---------|-------|-------|
| `apps/api/__tests__/totp.test.ts` | unitário puro | vetores do RFC 6238 (segredo ASCII `12345678901234567890`, T=59 → `287082` em 6 dígitos), janela ±1, base32 ida e volta, URI `otpauth://` |
| `apps/api/__tests__/secondFactorKey.test.ts` | unitário | chave ausente, `""` e malformada → indisponível; selar/abrir; AAD de outro uid falha; HMAC estável |
| `apps/api/__tests__/recoveryCodes.test.ts` | unitário | 10 códigos únicos no formato, normalização |
| `apps/api/__tests__/secondFactorAttempt.test.ts` | unitário puro | TOTP certo, reuso do passo, código de recuperação usado, 5.ª falha |
| `apps/api/__tests__/sessionTrackerSecondFactor.test.ts` | unitário com `vi.mock` dos repositórios | registro novo com fator → pendente; sem chave → não lê `userSecondFactor`; falha de leitura → pendente; registro liberado → ativo |
| `apps/api/__tests__/resolveApiCredentialSecondFactor.test.ts` | unitário | `resolveApiActor` devolve `null` para pendente; sessão sem chave com fator → pendente |
| `apps/api/__tests__/authSessionRouteSecondFactor.test.ts` | rota com mock | `GET` → `401 AUTH_SECOND_FACTOR_REQUIRED`; `DELETE` encerra pendente |
| `apps/api/__tests__/authSecondFactorVerifyRoute.test.ts` | rota com mock | todos os códigos da tabela 4.5 da rota, idempotência, auditoria do código de recuperação |
| `apps/api/__tests__/accountSecondFactorRoutes.test.ts` | rota com mock | status sem chave; setup/enable/disable/recovery-codes; `revokeOthers` no enable; personificação recusada |
| `apps/api/__tests__/accountErasure*.test.ts` (existente) | unitário | acrescenta a purga de `userSecondFactor` |
| `packages/auth/__tests__/sessionRoutesAuthority.test.ts` (existente) | unitário | novo standing → `401 AUTH_SECOND_FACTOR_REQUIRED`, cookie intacto |
| `packages/sdk/__tests__/sessionAuthority.test.ts` (existente) | unitário | `401 AUTH_SECOND_FACTOR_REQUIRED` → `"second-factor-required"` |
| `apps/app/__tests__/authProviderSecondFactor.test.tsx` | componente | senha e link por e-mail com recusa → navega ao desafio com `redirect` preservado, sem `logout`; sem `secondFactorPath` → `logout` + alerta |
| `apps/app/__tests__/socialSignInApi.test.ts` (existente) | unitário | recusa de segundo fator → `SecondFactorRequiredError`, sem `signOut` |
| `apps/app/__tests__/useSignedInRedirectSecondFactor.test.tsx` | hook | recusa → desafio, não `logout` |
| `apps/app/__tests__/secondFactorChallenge.test.tsx` | componente | envio do código, troca para recuperação, erro no campo, excesso de tentativas → sair |
| `apps/app/__tests__/accountSecondFactorPanel.test.tsx` | componente | `available: false` → nada renderiza; fluxo de ativação até os códigos; personificação desabilita |
| paridade i18n (existente) | unitário | as chaves novas nos 3 idiomas |
| `apps/api/__tests__/emulator/secondFactorTransactions.emulator.test.ts` | emulador (`test:emulator`) | duas verificações simultâneas com o mesmo código: uma passa, a outra recebe `INVALID_CODE`; idem para um código de recuperação. O unitário com mock não prova a semântica da transação do Firestore |

## 8. O que o `/test` vai percorrer

Ambiente: emulador + api/app/web, com `AUTH_SECOND_FACTOR_KEY` gerada por `openssl rand -base64 32` só no `.env.local`
da api. O código TOTP é calculado pelo QA a partir do segredo exibido, com um one-liner Node sobre `node:crypto` (não
entra no repo). Conta de teste `qa-second-factor@example.com`, listada para limpeza.

1. **Sem a env**: aba Segurança idêntica à de hoje (nenhum painel novo); login de senha, Google (popup do emulador) e
   link por e-mail chegam ao painel como hoje.
2. **Ativar**: passos 1 a 3 do diálogo; código errado mostra erro; os 10 códigos aparecem; "Concluir" só com a caixa
   marcada; outra sessão aberta antes (segundo navegador) cai.
3. **Login com senha (app)** → desafio → código → painel, respeitando `?redirect=`.
4. **Login com Google (app, popup do emulador)** e **pelo cadastro** com conta existente → desafio.
5. **Link por e-mail** → desafio.
6. **Código de recuperação** → entra; o mesmo código de novo → `INVALID_CODE`; contador do painel cai de 10 para 9.
7. **5 códigos errados** → volta ao `/sign-in` com o alerta; a sessão aparece encerrada.
8. **Visitar `/sign-in/second-factor` sem login** → vai ao `/sign-in`. **"Cancelar e sair"** → `/sign-in`.
9. **Pendente tentando o painel** pela URL → a proxy manda ao `/sign-in` (sem cookie), e lá vai ao desafio.
10. **Web**: login de senha com fator → alerta `secondFactorElsewhere`, continua deslogado.
11. **Regenerar** e **desativar** com código; desativado, o login volta a ser direto.
12. Personificação: painel desabilitado.

Temas light e dark, 375 px e desktop, pt-br/en/es nas telas novas (desafio e painel). Estados: carregando do painel,
erro do painel (API parada), erro do campo no desafio.

## 9. Critérios de aceite

Gerados pelo `/test` no formato §9.1 a partir das seções 4.5, 6 e 8. Os que dependem de infra fora do emulador (chave de
produção, rate limit do Arcjet real) entram como "não verificado", não como reprovado.

# Etapa 2. Blueprint técnico

## 10.1 Contrato

Seção 3. Os tipos ficam em `packages/sdk/src/types/account/` junto de `AccountSessionDTO`; o request do desafio em
`types` do `auth`.

## 10.2 Esqueleto da rota de desafio

```ts
// apps/api/app/(routes)/auth/second-factor/verify/route.ts
export async function POST(req: NextRequest) {
    if (!isSecondFactorAvailable()) {
        return apiError("AUTH_SECOND_FACTOR_UNAVAILABLE", HTTP_STATUS.NOT_FOUND);
    }
    const credential = await resolveApiCredential(req);
    if (credential.status === "anonymous") return apiError("AUTH_INVALID_TOKEN", 401);
    if (credential.status === "revoked") return apiError("AUTH_SESSION_REVOKED", 401);
    if (credential.status === "active") return Response.json({ data: { verified: true } });

    const body = await parseRequestJson(req);
    if (!body.ok) return body.response;
    const parsed = parseSecondFactorVerify(body.value);
    if (!parsed.ok) return parsed.response;

    const outcome = await userSecondFactorRepository.verifyForSession({
        uid: credential.user.uid,
        sessionKey: credential.sessionKey,   // null → tratar como pendente sem registro: recusa INVALID_CODE
        input: parsed.value,
        now: new Date(),
    });
    // outcome.status: "verified" | "invalid" | "locked"
    ...
}
```

Payload e resposta:

```http
POST /auth/second-factor/verify
Authorization: Bearer <ID token da sessão pendente>
{ "code": "287082" }

200 { "data": { "verified": true } }
400 { "error": { "code": "AUTH_SECOND_FACTOR_INVALID_CODE" } }
401 { "error": { "code": "AUTH_SECOND_FACTOR_TOO_MANY_ATTEMPTS" } }
```

```http
POST /account/second-factor/enable
{ "code": "123456" }

200 { "data": { "recoveryCodes": ["7KQ2M-XW9PD", "..."] } }
```

## 10.3 Documento

```jsonc
// userSecondFactor/<encodeURIComponent(uid)>
{
  "uid": "abc",
  "secret": { "iv": "base64", "tag": "base64", "data": "base64" },
  "pendingSecret": null,
  "pendingCreatedAt": null,
  "enabledAt": "Timestamp",
  "lastUsedStep": 59012345,
  "recoveryCodes": [{ "hash": "hex", "usedAt": null }],
  "recoveryCodesGeneratedAt": "Timestamp",
  "createdAt": "Timestamp", "updatedAt": "Timestamp", "deletedAt": null
}
// session/<uid>_<sessionKey>: + secondFactorRequired, secondFactorVerifiedAt, secondFactorFailures
```

## 10.4 Pseudo-diffs dos arquivos existentes

```diff
// packages/auth/types.ts
-export type SessionStanding = "active" | "revoked" | "unknown";
+export type SessionStanding = "active" | "revoked" | "second-factor-required" | "unknown";

// packages/auth/session-routes.ts (refuseRevokedSession → refuseUnusableSession)
     const standing = await authority.check(credential, ...);
+    if (standing === "second-factor-required") {
+        return jsonError("AUTH_SECOND_FACTOR_REQUIRED", HTTP_STATUS.UNAUTHORIZED);
+    }
     if (standing !== "revoked") return null;

// packages/sdk/src/client/sessionAuthority.ts
-            } catch (error) {
-                return isSessionRevokedError(error) ? "revoked" : "unknown";
+            } catch (error) {
+                if (isSessionRevokedError(error)) return "revoked";
+                return isSecondFactorRequiredError(error) ? "second-factor-required" : "unknown";

// apps/api/(shared)/lib/resolve-api-actor.ts
 export type ApiCredential =
     | { status: "active"; user: UserRecord; sessionKey: string | null }
+    | { status: "second-factor-required"; user: UserRecord; sessionKey: string | null }
     | { status: "revoked" }
     | { status: "anonymous" };

// apps/api/(shared)/lib/session-tracker.ts
-    if (record?.revokedAt) { return "revoked"; }
+    if (record?.revokedAt) { return "revoked"; }
+    if (record?.secondFactorRequired && !record.secondFactorVerifiedAt) {
+        return "second-factor-required";
+    }
 // recordNewSession: quando isSecondFactorAvailable(), lê o fator antes do createSeen
 // e passa secondFactorRequired; falha da leitura → não grava, responde "second-factor-required"

// apps/api/(shared)/mappers/session.mapper.ts: três campos novos no DTO interno e em toPersistence
// apps/api/(shared)/repositories/session.repository.ts: createSeen aceita secondFactorRequired;
//   markSecondFactorVerified(uid, key, at); a transação do desafio mora no repositório do fator

// apps/api/app/(routes)/auth/session/route.ts
+    if (credential.status === "second-factor-required") {
+        return apiError("AUTH_SECOND_FACTOR_REQUIRED", HTTP_STATUS.UNAUTHORIZED);
+    }
 // DELETE: revoga também quando status === "second-factor-required"

// packages/auth/provider.tsx
+    secondFactorPath?: () => string;
 // establishSession distingue AUTH_SECOND_FACTOR_REQUIRED; onAuthSuccess → completeSignIn(user)
 // contexto: + completeSecondFactor

// apps/app/shared/providers/AppDesignProvider.tsx
+            secondFactorPath={() => `/${locale}/sign-in/second-factor`}

// apps/api/env.ts
+        // 32 bytes in base64 turn on the second factor and seal the stored secrets. Empty keeps it off.
+        AUTH_SECOND_FACTOR_KEY: z.string().optional(),
 ...
+        AUTH_SECOND_FACTOR_KEY: process.env.AUTH_SECOND_FACTOR_KEY || undefined,
```

## 10.5 Árvore de arquivos

```
packages/sdk/src/
  types/account/...                         (+ DTOs do segundo fator)
  types/audit/audit.ts                      (+ 4 AuditAction)
  actions/account/action.ts                 (+ 5 ações)
  actions/auth/action.ts                    (+ verifySecondFactor)
  client/sessionAuthority.ts                (+ standing novo)
packages/auth/
  types.ts · session-routes.ts · provider.tsx
apps/api/
  env.ts · .env.example
  (shared)/lib/totp.ts                      (novo)
  (shared)/lib/second-factor-key.ts         (novo)
  (shared)/lib/recovery-codes.ts            (novo)
  (shared)/lib/second-factor.ts             (novo, regra pura)
  (shared)/lib/session-tracker.ts · resolve-api-actor.ts · account-erasure.ts
  (shared)/mappers/session.mapper.ts
  (shared)/mappers/user-second-factor.mapper.ts         (novo)
  (shared)/repositories/session.repository.ts
  (shared)/repositories/user-second-factor.repository.ts (novo)
  (shared)/validation/second-factor.schema.ts            (novo)
  app/(routes)/auth/session/route.ts
  app/(routes)/auth/second-factor/verify/route.ts        (novo)
  app/(routes)/account/second-factor/route.ts            (novo, GET)
  app/(routes)/account/second-factor/setup/route.ts      (novo)
  app/(routes)/account/second-factor/enable/route.ts     (novo)
  app/(routes)/account/second-factor/disable/route.ts    (novo)
  app/(routes)/account/second-factor/recovery-codes/route.ts (novo)
apps/app/
  shared/providers/AppDesignProvider.tsx
  shared/lib/socialSignInApi.ts
  shared/lib/secondFactorNavigation.ts      (novo)
  shared/hooks/useSignedInRedirect.ts
  shared/lib/queryKeys (ou onde mora queryKeys.account)
  app/[locale]/(unauthenticated)/sign-in/components/SignInForm.tsx
  app/[locale]/(unauthenticated)/sign-up/components/SignUpFormClient.tsx
  app/[locale]/(unauthenticated)/sign-in/second-factor/page.tsx                    (novo)
  app/[locale]/(unauthenticated)/sign-in/second-factor/components/SecondFactorChallenge.tsx (novo)
  app/[locale]/(unauthenticated)/sign-in/second-factor/validations/secondFactorSchema.ts    (novo)
  app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountSecurityForm.tsx
  app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountSecondFactorPanel.tsx (novo)
  app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/useFindAccountSecondFactor.tsx    (novo)
  app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/useAccountSecondFactorMutations.tsx (novo)
packages/internationalization/translations/
  apps/app/pages/signIn/...                 (+ secondFactor)
  apps/app/pages/common/account.ts          (+ security.secondFactor)
  packages/auth/index.ts                    (+ session.secondFactorElsewhere)
  packages/shared/utils.ts                  (+ 7 apiErrors)
  rótulos de auditoria                      (+ 4)
```

## 10.6 i18n (pt-br; en/es com a mesma estrutura)

```ts
signIn.secondFactor = {
  meta: { title: "Verificação em duas etapas" },
  title: "Confirme que é você",
  description: "Digite o código de 6 dígitos do seu app autenticador.",
  codeLabel: "Código de verificação",
  useRecoveryCode: "Usar um código de recuperação",
  useAuthenticatorCode: "Usar o código do app",
  recoveryCodeLabel: "Código de recuperação",
  recoveryCodeDescription: "Cada código de recuperação funciona uma única vez.",
  submit: "Verificar",
  cancel: "Cancelar e sair",
  validation: { codeRequired: "...", codeLength: "...", recoveryCodeRequired: "..." },
};
account.security.secondFactor = {
  title: "Verificação em duas etapas",
  description: "Peça um código do seu celular além da senha sempre que entrar.",
  enabledAt: "Ativada em {date}",
  recoveryRemaining: "{count} códigos de recuperação restantes",
  recoveryLow: "Restam poucos códigos. Gere novos antes que acabem.",
  enable: "Ativar", disable: "Desativar", regenerate: "Gerar novos códigos",
  setup: {
    stepSecret: { title: "...", description: "...", copy: "Copiar chave", copied: "Chave copiada", openApp: "Abrir no app autenticador" },
    stepCode: { title: "...", codeLabel: "...", confirm: "Confirmar" },
    stepRecovery: { title: "Guarde seus códigos de recuperação", description: "...", copy: "Copiar códigos", download: "Baixar .txt", acknowledge: "Guardei os códigos em lugar seguro", done: "Concluir" },
  },
  disableDialog: { title: "...", description: "...", codeLabel: "Código do app ou de recuperação", confirm: "Desativar" },
  regenerateDialog: { title: "...", description: "Os códigos atuais deixam de funcionar.", codeLabel: "Código do app", confirm: "Gerar" },
  toasts: { enabled: "...", disabled: "...", regenerated: "..." },
  loadError: "...", retry: "...",
};
packages.auth.provider.session.secondFactorElsewhere =
  "Esta conta usa verificação em duas etapas. Entre pelo painel.";
apiErrors: AUTH_SECOND_FACTOR_REQUIRED, AUTH_SECOND_FACTOR_INVALID_CODE, AUTH_SECOND_FACTOR_TOO_MANY_ATTEMPTS,
  AUTH_SECOND_FACTOR_UNAVAILABLE, ACCOUNT_SECOND_FACTOR_ALREADY_ENABLED, ACCOUNT_SECOND_FACTOR_NOT_ENABLED,
  ACCOUNT_SECOND_FACTOR_SETUP_EXPIRED
```

O texto exato fica com o `/develop`, pela skill `/i18n-sync`. O emissor do TOTP (`issuer` da URI) vem do nome do
produto que a marca já expõe (`brand-config`); não é string nova.

## 10.7 Documentação

- `docs/SETUP.md`: a variável, como gerar, o que acontece sem ela.
- `docs/PRE-PRODUCTION.md`: guardar a chave num cofre; trocar a chave invalida os fatores ligados; remover a chave
  desliga a exigência; o risco 6.3.1 e o caminho para fechá-lo (P1).
- `docs/SECURITY.md`: parágrafo do segundo fator (onde é exigido, o que o servidor garante, o residual).
- `docs/AUTH-SSO.md`: sessão pendente e o que `sessionPOST` responde.
- `docs/FORKING.md`: uma linha na lista de features opt-in.

## 10.8 Ordem de implementação e de commit

1. `feat(sdk)`: tipos, ações, `AuditAction`, standing novo no `sessionAuthority` (+ testes).
2. `feat(auth)`: `SessionStanding`, `session-routes`, `provider.tsx` (+ testes).
3. `feat(api)`: peças puras (`totp`, chave, códigos, regra) + testes.
4. `feat(api)`: sessão pendente (mapper, repositório, tracker, `resolve-api-actor`, `auth/session`) + testes.
5. `feat(api)`: rota de desafio + teste de emulador da transação.
6. `feat(api)`: rotas da conta + purga na exclusão + env + `.env.example`.
7. `feat(app)`: tela de desafio e roteamento das entradas (`AppDesignProvider`, social, `useSignedInRedirect`).
8. `feat(app)`: painel da aba Segurança e hooks.
9. `feat(internationalization)`: chaves e `apiErrors`.
10. `docs`: SETUP, PRE-PRODUCTION, SECURITY, AUTH-SSO, FORKING.
11. `docs(features)`: `account-security-mfa` (inclui a mudança de pasta da fatia 1 para `password-policy/`).

## 10.9 Env nova

| variável | app | valor | ausente/`""` |
|----------|-----|-------|--------------|
| `AUTH_SECOND_FACTOR_KEY` | `apps/api` | 32 bytes em base64 (`openssl rand -base64 32`) | feature desligada; leitura com `||` |

Nenhuma variável nova na `app` nem na `web`: o painel descobre a disponibilidade por `GET /account/second-factor`.

## 11. Pós-entrega e rollback

Rollback é esvaziar a env: nenhuma sessão nova fica pendente e o painel some. Sessões que estavam pendentes no instante
do rollback continuam pendentes até o usuário entrar de novo. Os documentos `userSecondFactor` ficam no banco sem efeito.

## 12. Pré-requisitos manuais de infra (por fork, fora do ciclo)

Nenhum bloqueia a entrega nem reprova o `/test`.

- [ ] Gerar `AUTH_SECOND_FACTOR_KEY` por ambiente e guardar num cofre (perder a chave = todo usuário com fator ligado
      entra só pelos códigos de recuperação).
- [ ] Conferir que a regra de rate limit do Arcjet de produção (`ARCJET_KEY`) cobre `POST /auth/second-factor/verify`.
- [ ] (Opcional, endurecimento) Avaliar o upgrade para Identity Platform para fechar o risco 6.3.1 (P1).

## Perguntas em aberto

Cada uma já tem a opção adotada; o `/develop` segue a adotada.

**P1. TOTP próprio ou nativo do Identity Platform?**
Opções: (a) próprio na API; (b) nativo, com upgrade do projeto.
**Adotada: (a).** A spec exige opt-in sem custo herdado e códigos de recuperação; o nativo precisa de provisionamento,
não tem TOTP documentado no emulador e não tem códigos de recuperação. Custo da escolha: o risco 6.3.1 (a REST do
Identity Toolkit aceita o ID token do primeiro fator para trocar senha ou apagar a conta). Se o fork precisar fechar
isso, o caminho é (b), e aí vale uma nota em `specs/reference/research/` com o preço por MAU acima de 50 mil.

**P2. Ligar o segundo fator encerra as outras sessões?**
Opções: (a) sim; (b) não.
**Adotada: (a).** Elas começaram antes do fator e nunca passaram por ele; deixá-las vivas anula o propósito para quem
liga o fator porque desconfia de acesso indevido. Reaproveita `revokeOthers` da fatia 2.

**P3. QR code na ativação?**
Opções: (a) sem QR, chave para digitar + link `otpauth://`; (b) dependência nova (ex.: um gerador de QR sem
dependências transitivas).
**Adotada: (a).** Nenhum gerador de QR existe no lockfile, e a política proíbe dependência nova sem passar pelo
relatório. A chave digitada e o link funcionam em todo app autenticador comum, mas com mais atrito no desktop.
Recomendação para depois: aprovar uma lib pequena de QR e acrescentá-la ao passo 1.

**P4. Desafio na `apps/web`?**
Opções: (a) a web avisa e manda entrar pelo painel; (b) tela de desafio também na web.
**Adotada: (a).** O usuário Firebase da web vive na origem da web, e a tela da app não o enxerga. Uma segunda tela
duplica componente e i18n para uma entrada secundária.

**P5. Reset do segundo fator pelo admin?**
Opções: (a) fora desta fatia; (b) botão na edição de usuário do admin.
**Adotada: (a).** Os códigos de recuperação cobrem a perda do celular, e o reset pelo admin abre uma superfície de
engenharia social que pede desenho próprio (auditoria, confirmação por e-mail). Até lá, o operador apaga o documento
`userSecondFactor/<uid>` no console, procedimento que vai para `PRE-PRODUCTION.md`.

**P6. Painel também na área admin?**
Opções: (a) só onde o painel de sessões aparece (área comum); (b) também na conta do admin.
**Adotada: (a).** Segue o precedente da fatia 2 (`AccountTabs.tsx:106`, `passwordOnly={isAdminArea}`), e a API já aceita
o admin agindo sobre si (`requireOwnAccountApi`), então abrir para a área admin depois é só UI. Vale reavaliar: o admin
é a conta que mais se beneficia do fator.

**P7. O que fazer quando a chave está malformada?**
Opções: (a) tratar como ausente e registrar um evento de log; (b) derrubar o boot em produção, como o `CORS_ORIGIN`.
**Adotada: (a).** Menor raio: a API sobe e o login continua funcionando. O custo é que um erro de digitação desliga a
exigência em silêncio para quem tinha o fator ligado; o evento de log e a linha em `PRE-PRODUCTION.md` compensam em
parte.

**P8. Uma leitura falha do fator na criação da sessão deve bloquear?**
Opções: (a) sim, a sessão fica pendente; (b) não, deixa passar como as outras leituras do tracker.
**Adotada: (a).** Deixar passar seria uma brecha de segundo fator disparada por instabilidade. Só acontece com a chave
configurada, e o usuário pode tentar de novo.
