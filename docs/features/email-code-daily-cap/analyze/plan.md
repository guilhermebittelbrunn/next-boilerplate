# Plano: teto diário de envios do código de confirmação e constantes num lugar só

Tarefa direta, sem spec: item 3 de "Tarefas diretas" em `specs/BACKLOG.md:58`. Evidência em
`specs/reference/AUDIT.md:3007-3008` (achados abertos depois da PR #85) e `:3180` (reconferência em `f1e2a8e`).
Tamanho: P.

## 1. Contexto

O código de 6 dígitos que confirma o e-mail do cadastro tem quatro limites, todos em
`apps/api/(shared)/lib/email-verification-code.ts:12-15`: 10 minutos de validade, 5 tentativas erradas por
código, 60 segundos entre envios e 5 envios por hora. Não existe teto diário. Com 5 tentativas por código e
5 códigos por hora, quem tem a sessão de uma conta não confirmada chega a 25 palpites por hora, cerca de 600
por dia num espaço de um milhão (1 em 1.700). O mesmo volume cai na caixa de quem teve o endereço usado num
cadastro alheio: até 120 e-mails por dia.

O segundo problema é a duplicação. A tela de confirmação repete o prazo de 10 minutos em
`apps/app/app/[locale]/(authenticated)/confirm-email/(components)/ConfirmEmailClient.tsx:25`
(`CODE_TTL_MINUTES = 10`) e usa os 60 segundos como limiar em `:139-141` (`SECONDS_PER_MINUTE`, com o
comentário "a longer wait can only be the hourly ceiling"). Os valores batem hoje e nenhum teste pega uma
divergência.

### Objetivos

1. Teto de **20 envios em 24 horas** por conta, decidido no mesmo documento e na mesma transação do teto por
   hora. É o número que o `/review` original sugeriu (`AUDIT.md:3007`). Com ele, o pior caso cai para 100
   palpites e 20 e-mails por janela diária.
2. Prazo de validade e intervalo entre envios definidos uma vez só, em `@repo/shared`, lidos pela API e pela
   tela.
3. A tela mostra uma espera longa de forma legível ("Reenviar em 20 h", não "Reenviar em 1200 min") e a
   mensagem do limite deixa de dizer "na última hora" quando o limite batido foi o diário.
4. `docs/SECURITY.md` e `docs/PRE-PRODUCTION.md` passam a citar o teto diário.

### Fora de escopo

- Janela deslizante exata (lista de instantes de envio). Ver decisão 2 em "Perguntas em aberto".
- Mudar os outros limites (5 tentativas, 5 por hora, 60 s, 10 min).
- Limite por endereço de destino entre contas diferentes. O documento é por UID
  (`email-verification-code.repository.ts:53-55`); cada conta tem o seu teto.
- `docs/ROPA.md`: a linha da coleção `emailVerificationCode` é a tarefa direta 2, que corre em paralelo
  (`AUDIT.md:1001`). Ver §6.
- Remover `POST /auth/email-verification/send` ou qualquer outro achado aberto da mesma seção da auditoria.

### Apps impactados

| área | impacto |
|------|---------|
| `packages/shared` | arquivo novo `utils/helpers/emailVerificationCode.ts` + linha no `index.ts` |
| `apps/api` | biblioteca do código, mapper, repositório (só comentários e campos gravados), testes |
| `apps/app` | `ConfirmEmailClient.tsx` e `confirmEmailClient.test.tsx` |
| `packages/internationalization` | texto de `EMAIL_VERIFICATION_CODE_SEND_LIMIT` (3 idiomas) e chave nova `resendInHours` (3 idiomas) |
| `packages/sdk` | nenhum: o contrato (`resendAvailableAt`) já carrega a espera |
| `apps/web` | nenhum |

Área do painel: tela `confirm-email`, fora de `(common)` e `(admin)`. Independe do modo de produto e de
assinatura. Só vale com a Resend configurada (`requiresEmailCodeVerification`,
`email-verification-code.ts:36-48`).

## 2. Mecanismo atual (lido no código)

- **Documento**: um por conta, `emailVerificationCode/{uid}` (`email-verification-code.repository.ts:53-55`).
  Campos de contagem: `lastSentAt`, `sendWindowStartedAt`, `sendsInWindow`
  (`mappers/email-verification-code.mapper.ts:9-22`).
- **Janela por hora**: fixa, aberta no primeiro envio e válida por `SEND_WINDOW_MS = 3_600_000`
  (`email-verification-code.ts:22`). Fechada a janela, o próximo envio abre outra com contagem 1
  (`:152-158`).
- **Decisão**: `evaluateIssue(record, now)` (`:103-159`) devolve `allowed` (com a janela nova), `recently-sent`
  (dentro dos 60 s) ou `limit-reached`. A janela cheia vence o intervalo e responde com o mais tarde dos dois
  instantes (`:130-141`).
- **Transação**: `issue()` lê o documento, chama `evaluateIssue` e grava tudo com `tx.set`
  (`email-verification-code.repository.ts:76-113`). Envio recusado pela Resend libera o código e o intervalo,
  mas continua contando no teto (`releaseAfterFailedSend`, `:119-136`).
- **Rota**: `POST /auth/email-verification/code` mapeia `limit-reached` para
  `429 EMAIL_VERIFICATION_CODE_SEND_LIMIT` com `Retry-After` (`apps/api/app/(routes)/auth/email-verification/code/route.ts:19-28`, `:91-95`).
  O `GET` devolve `resendAvailableAt`, calculado por `describeVerificationCode` a partir do mesmo
  `evaluateIssue` (`email-verification-code.ts:211-238`). O cadastro chama o mesmo caminho
  (`auth/sign-up/route.ts:28`, via `issueAndSendVerificationCode`).
- **Tela**: conta os segundos até `resendAvailableAt` (`ConfirmEmailClient.tsx:39-61`). Acima de 60 s trata
  como teto atingido, mostra "Reenviar em N min" (`:143-149`) e a mensagem de `apiErrors`
  `EMAIL_VERIFICATION_CODE_SEND_LIMIT` abaixo do botão (`:156-160`). O 429 do envio vira toast pelo
  `handleClientError` (`(hooks)/useEmailVerificationCode.ts:67-68`).
- **Rate limit por IP** (Arcjet, `apps/api/proxy.ts`) também cobre o `POST` dessa rota, mas só com
  `ARCJET_KEY` (`docs/SECURITY.md:214`). O teto do documento vale sem a chave.

## 3. Dados (Firestore)

Coleção `emailVerificationCode`, documento `{uid}`. Dois campos novos, no mesmo molde dos da janela por hora:

| campo | tipo no Firestore | DTO | default | justificativa |
|-------|-------------------|-----|---------|---------------|
| `dailyWindowStartedAt` | `Timestamp` | `string \| null` | ausente → `null` | início da janela de 24 h, aberta no primeiro envio dela |
| `sendsInDailyWindow` | `number` | `number` | ausente → `0` (`countOf`) | envios contados na janela de 24 h |

- **Documentos que já existem** não têm os campos. O mapper lê `dailyWindowStartedAt` com `instantOrNull`
  (não com `normalizeFirestoreInstant`, que devolveria a época e só por acaso daria janela fechada). `null`
  conta como janela fechada: o próximo envio permitido abre a janela diária com contagem 1. Sem migração.
- **Consultas**: nenhuma nova. Tudo é leitura por id dentro da transação. **Não precisa de índice.**
- **Regras**: a coleção só é lida pela service account; `firestore.rules` não cita a coleção e nada muda.
- Ownership pelo UID no id do documento; sem soft delete (o repositório apaga com `purge`, `:186-188`).

## 4. Contrato `@repo/sdk`

Sem mudança. `EmailVerificationCodeStatus.resendAvailableAt` e `EmailVerificationCodeSent.resendAvailableAt`
já trazem o instante em que o próximo envio é permitido, qualquer que seja o limite.

## 5. API

### 5.1 Regra

`evaluateIssue` passa a avaliar duas janelas fixas. Ordem:

1. Calcula o fim do intervalo de 60 s, se ainda corre.
2. Janela por hora aberta e cheia (`sendsInWindow >= 5`) → fim dela é candidato.
3. Janela diária aberta e cheia (`sendsInDailyWindow >= 20`) → fim dela é candidato.
4. Havendo algum candidato de teto, responde `limit-reached` com o **maior** entre os fins dos tetos cheios
   e o fim do intervalo. Assim o contador da tela mostra a espera que vale de verdade.
5. Sem teto cheio e com o intervalo correndo → `recently-sent`.
6. Senão `allowed`, devolvendo as duas janelas (mantém a aberta e soma 1, ou abre uma nova em `now` com 1).

### 5.2 `error.code`

**Reutiliza `EMAIL_VERIFICATION_CODE_SEND_LIMIT` (429, `Retry-After`).** Para quem chama, os dois tetos
significam a mesma coisa: espere até `resendAvailableAt`. Um código novo obrigaria a mudar o tipo de
`IssueDecision`, o repositório, a entrega, a rota, a tela e seis entradas de `apiErrors`, sem nada que a tela
fizesse de diferente. O que muda é o texto da mensagem, que hoje diz "na última hora"
(`translations/packages/shared/utils.ts:171-172`, `:394-395`, `:628-629`) e passaria a mentir quando o teto
batido fosse o diário.

| `error.code` | status | quando |
|--------------|--------|--------|
| `EMAIL_VERIFICATION_CODE_RECENTLY_SENT` | 429 | dentro dos 60 s, sem teto cheio (sem mudança) |
| `EMAIL_VERIFICATION_CODE_SEND_LIMIT` | 429 | teto por hora **ou** diário cheio (amplia o significado) |

### 5.3 Constantes

| constante | onde fica | por quê |
|-----------|-----------|---------|
| `VERIFICATION_CODE_TTL_MINUTES = 10` | `packages/shared/utils/helpers/emailVerificationCode.ts` (move) | lida pela API (validade, cópia do e-mail) e pela tela (`expiryHint`) |
| `VERIFICATION_CODE_RESEND_COOLDOWN_SECONDS = 60` | idem (move) | lida pela API (intervalo) e pela tela (limiar que separa intervalo de teto) |
| `VERIFICATION_CODE_MAX_ATTEMPTS = 5` | fica na API | só o servidor usa |
| `VERIFICATION_CODE_SENDS_PER_HOUR = 5` | fica na API | idem |
| `VERIFICATION_CODE_SENDS_PER_DAY = 20` | nova, na API | idem |

`@repo/shared` já é dependência das duas apps (`apps/api/package.json:24`, `apps/app/package.json:23`). O
precedente é `packages/shared/utils/helpers/passwordPolicy.ts`: política de autenticação que API e tela
precisam ler igual, importada pelo caminho do arquivo
(`apps/app/.../sign-up/validations/signUpSchema.ts:2`). O código de confirmação é recurso do core, presente
em todo fork, e as duas constantes não carregam domínio de produto, então cabem no pacote utilitário. Os
nomes ficam os mesmos de hoje, para o diff na API se limitar à troca do import.

## 6. Front

Só `ConfirmEmailClient.tsx`:

- importa `VERIFICATION_CODE_TTL_MINUTES` e `VERIFICATION_CODE_RESEND_COOLDOWN_SECONDS` de
  `@repo/shared/utils/helpers/emailVerificationCode` e apaga `CODE_TTL_MINUTES`;
- `sendLimitReached` passa a comparar com `VERIFICATION_CODE_RESEND_COOLDOWN_SECONDS`; o comentário diz que
  uma espera maior que o intervalo só pode ser um dos tetos;
- `countdownLabel` ganha a faixa de horas: acima de 3.600 s mostra `resendInHours` com
  `Math.ceil(seconds / 3600)`; entre 61 e 3.600 s segue em minutos; até 60 s segue em segundos. O teto por
  hora nunca passa de 3.600 s, então continua aparecendo em minutos.

Estados: carregando, erro e "sem código" já existem e não mudam. O estado novo observável é o teto diário: o
botão desabilitado com "Reenviar em N h" e a mensagem do limite embaixo.

## 7. i18n

| chave | pt-br | en | es |
|-------|-------|----|----|
| `packages.utils.apiErrors.EMAIL_VERIFICATION_CODE_SEND_LIMIT` (edita) | "Você pediu códigos demais. Espere para pedir outro." | "You asked for too many codes. Wait before asking for another." | "Pediste demasiados códigos. Espera para pedir otro." |
| `apps.app.pages.emailVerification.code.resendInHours` (nova) | "Reenviar em {hours} h" | "Resend in {hours} h" | "Reenviar en {hours} h" |

A mensagem não cita o prazo porque o botão ao lado já mostra quanto falta. Rodar o `/i18n-sync` para a
paridade.

## 8. Autorização e segurança

- Nenhuma rota, guard ou credencial muda. As rotas continuam resolvendo o ator real
  (`resolveVerificationCodeActor`), então personificação não conta envio em nome de outra conta.
- O teto é por UID. Quem cria várias contas para o mesmo endereço ganha um teto por conta; isso já vale para o
  teto por hora e fica limitado pelo Arcjet no `/auth/sign-up` quando há `ARCJET_KEY`
  (`docs/SECURITY.md:238`).
- Janela fixa tem uma borda: 20 envios no fim de uma janela e 20 no começo da seguinte cabem em menos de
  24 horas corridas. O teto por hora segura o ritmo (5 por hora), então o pior caso é 40 envios em cerca de
  8 horas, uma vez, e depois volta a 20 por janela. É uma redução de 120 para 40 no pior caso, e de 120 para 20
  no caso normal.

### Documentação que precisa mudar

| arquivo | linha | o que muda |
|---------|-------|------------|
| `docs/SECURITY.md` | `:216` | "60 segundos entre envios e 5 envios por hora" passa a incluir "e 20 envios em 24 horas"; "no máximo 25 palpites por hora" ganha "e 100 por janela de 24 horas" |
| `docs/PRE-PRODUCTION.md` | `:1038-1039` | "o teto de 5 envios por hora" passa a "os tetos de 5 envios por hora e 20 em 24 horas" |
| `docs/ROPA.md` | não toca | a tarefa direta 2 escreve a linha de `emailVerificationCode`; se ela listar os campos, precisa citar `dailyWindowStartedAt` e `sendsInDailyWindow`. Quem entrar depois no `main` confere a outra (nota no `STATE.md`) |

`apps/api/CLAUDE.md`, `docs/AUTH-SSO.md` e `docs/ARCHITECTURE.md` não citam os limites (grep por
"envios por hora" e `SENDS_PER_HOUR`).

## 9. Testes

Todos unitários. Nenhum precisa de emulador novo.

| arquivo | nível | o que prova |
|---------|-------|-------------|
| `apps/api/__tests__/emailVerificationCode.test.ts` | função pura | (a) o primeiro envio abre as duas janelas; (b) envio dentro das duas soma 1 em cada; (c) a 21.ª tentativa com a janela diária cheia e a por hora livre responde `limit-reached` com espera até o fim da diária; (d) com as duas cheias, vale o fim mais tarde; (e) janela diária vencida abre outra com 1, mesmo com a por hora aberta; (f) registro sem `dailyWindowStartedAt` (documento antigo) é permitido e abre a janela; (g) `describeVerificationCode` devolve `resendAvailableAt` no fim da janela diária cheia. O `record()` do arquivo ganha os dois campos |
| `apps/api/__tests__/emailVerificationCodeMapper.test.ts` | mapper | converte `dailyWindowStartedAt` de `Timestamp` para ISO, lê ausente como `null` e `sendsInDailyWindow` ausente como `0`; `toPersistence` repassa os dois |
| `apps/api/__tests__/authEmailVerificationCodeRoute.test.ts` | rota com repositório mockado | só ajusta a fixture (`:115-116`) com os campos novos; o mapeamento `limit-reached` → 429 já está coberto |
| `apps/api/__tests__/emailVerificationCode.emulator.test.ts` | emulador (já existe) | soma duas asserções ao teste de `:110`: `dailyWindowStartedAt` gravado como `Timestamp` e `sendsInDailyWindow` igual a 1. O teste já existe para provar a serialização contra o documento real; o unitário do mapper não prova o que a transação grava |
| `apps/app/__tests__/confirmEmailClient.test.tsx` | componente | caso novo: `resendAvailableAt` 20 h à frente mostra o botão desabilitado com "Reenviar em 20 h" e a mensagem do limite, nos dois estados (com e sem código). O caso do teto por hora (`:484-508`, "Reenviar em 50 min") continua passando sem mudança. Partir do working tree atual, que já tem alterações da tarefa `second-factor-test-timer` nesse arquivo |

O teste de paridade de i18n do pacote cobre a chave nova.

## 10. O que o `/test` vai percorrer

Diff com UI pequena (um rótulo novo). Percorrer a tela `/[locale]/confirm-email` com uma conta comum não
confirmada e a Resend configurada (ou o emulador com o e-mail habilitado):

1. Estado teto diário: gravar no documento `emailVerificationCode/{uid}` do emulador
   `dailyWindowStartedAt` = agora menos 4 h e `sendsInDailyWindow` = 20. Abrir a tela: botão desabilitado
   com "Reenviar em 20 h" e a mensagem nova do limite.
2. Estado teto por hora: `sendWindowStartedAt` = agora menos 10 min e `sendsInWindow` = 5 → "Reenviar em
   50 min".
3. `curl` do `POST` no estado 1: `429`, `{ "error": { "code": "EMAIL_VERIFICATION_CODE_SEND_LIMIT" } }`,
   `Retry-After` perto de 72.000.
4. Temas claro e escuro, 375 px e desktop, pt-br/en/es no estado 1 (rótulo e mensagem não podem quebrar o
   botão).

## 11. Critérios de pronto

- A 21.ª solicitação de código em 24 horas na mesma conta recebe `429 EMAIL_VERIFICATION_CODE_SEND_LIMIT`
  com `Retry-After` até o fim da janela diária, mesmo com a janela por hora livre.
- Documento sem os campos novos continua funcionando, sem migração.
- O prazo de validade e o intervalo entre envios são definidos só em
  `packages/shared/utils/helpers/emailVerificationCode.ts`; a API e `ConfirmEmailClient.tsx` importam de lá
  e não têm constante própria para nenhum dos dois.
- A tela mostra horas acima de 60 minutos de espera e a mensagem do limite não cita "última hora" em nenhum
  idioma.
- `docs/SECURITY.md:216` e `docs/PRE-PRODUCTION.md:1038-1039` citam o teto diário.
- `pnpm check`, `pnpm turbo run lint typecheck test` e a paridade de i18n verdes; `test:emulator` verde com
  as duas asserções novas.

## 12. Blueprint técnico

### 12.1 `packages/shared/utils/helpers/emailVerificationCode.ts` (novo)

```ts
/** The email copy and the confirm screen state the validity through this value. */
export const VERIFICATION_CODE_TTL_MINUTES = 10;
export const VERIFICATION_CODE_RESEND_COOLDOWN_SECONDS = 60;
```

`packages/shared/utils/helpers/index.ts`: `export * from "./emailVerificationCode";` na ordem alfabética,
depois de `./cookies`.

### 12.2 `apps/api/(shared)/lib/email-verification-code.ts`

```diff
+import {
+    VERIFICATION_CODE_RESEND_COOLDOWN_SECONDS,
+    VERIFICATION_CODE_TTL_MINUTES,
+} from "@repo/shared/utils/helpers/emailVerificationCode";
 ...
-/** The email copy states the validity through `expiresInMinutes`, so it follows this value. */
-export const VERIFICATION_CODE_TTL_MINUTES = 10;
 export const VERIFICATION_CODE_MAX_ATTEMPTS = 5;
-export const VERIFICATION_CODE_RESEND_COOLDOWN_SECONDS = 60;
 export const VERIFICATION_CODE_SENDS_PER_HOUR = 5;
+export const VERIFICATION_CODE_SENDS_PER_DAY = 20;
 ...
 const SEND_WINDOW_MS = 3_600_000;
+const DAILY_SEND_WINDOW_MS = 86_400_000;

 export type IssueDecision =
-    | { status: "allowed"; sendWindowStartedAt: Date; sendsInWindow: number }
+    | {
+          status: "allowed";
+          sendWindowStartedAt: Date;
+          sendsInWindow: number;
+          dailyWindowStartedAt: Date;
+          sendsInDailyWindow: number;
+      }
     | { status: "recently-sent"; retryAfterSeconds: number }
     | { status: "limit-reached"; retryAfterSeconds: number };
```

Esqueleto do `evaluateIssue` (um helper para não repetir a lógica de janela):

```ts
type SendWindow = { startedAt: Date | null; sends: number; lengthMs: number; ceiling: number };

const windowIsOpen = (w: SendWindow, now: Date) =>
    w.startedAt !== null && now.getTime() - w.startedAt.getTime() < w.lengthMs;

const windowIsFull = (w: SendWindow, now: Date) => windowIsOpen(w, now) && w.sends >= w.ceiling;

const nextWindow = (w: SendWindow, now: Date) =>
    windowIsOpen(w, now)
        ? { startedAt: w.startedAt as Date, sends: w.sends + 1 }
        : { startedAt: now, sends: 1 };

// evaluateIssue:
//   sem record → allowed com as duas janelas em now e contagem 1
//   hourly = { startedAt: instant(record.sendWindowStartedAt), sends: record.sendsInWindow, SEND_WINDOW_MS, SENDS_PER_HOUR }
//   daily  = { startedAt: instant(record.dailyWindowStartedAt), sends: record.sendsInDailyWindow, DAILY_SEND_WINDOW_MS, SENDS_PER_DAY }
//   fullEnds = [hourly, daily].filter(full).map(startedAt + lengthMs)
//   fullEnds não vazio → limit-reached, retryAt = max(...fullEnds, cooldownEnds ?? 0)
//   coolingDown → recently-sent
//   allowed com nextWindow(hourly) e nextWindow(daily)
```

O comentário do `evaluateIssue` troca "the hourly window" por "the hourly and daily windows" e "A full window"
por "A full window, hourly or daily,".

### 12.3 Mapper e repositório

`mappers/email-verification-code.mapper.ts`:

```diff
     sendWindowStartedAt: string;
     sendsInWindow: number;
+    dailyWindowStartedAt: string | null;
+    sendsInDailyWindow: number;
 ...
+            dailyWindowStartedAt: instantOrNull(record.dailyWindowStartedAt),
+            sendsInDailyWindow: countOf(record.sendsInDailyWindow),
 ...
             "sendsInWindow",
+            "dailyWindowStartedAt",
+            "sendsInDailyWindow",
```

`repositories/email-verification-code.repository.ts`, no `document` de `issue()` (`:93-105`):

```diff
                 sendsInWindow: decision.sendsInWindow,
+                dailyWindowStartedAt: decision.dailyWindowStartedAt,
+                sendsInDailyWindow: decision.sendsInDailyWindow,
```

Comentários de `issue()` (`:72-75`, "the hourly ceiling") e de `releaseAfterFailedSend` (`:115-118`, "counts
towards the hourly ceiling") passam a citar os dois tetos.

### 12.4 `apps/api/(shared)/lib/email-verification-code-delivery.ts`

```diff
-import {
-    describeVerificationCode,
-    hashVerificationAddress,
-    VERIFICATION_CODE_TTL_MINUTES,
-} from "./email-verification-code";
+import { VERIFICATION_CODE_TTL_MINUTES } from "@repo/shared/utils/helpers/emailVerificationCode";
+import { describeVerificationCode, hashVerificationAddress } from "./email-verification-code";
```

A rota `auth/email-verification/code/route.ts` não muda.

### 12.5 `ConfirmEmailClient.tsx`

```diff
+import {
+    VERIFICATION_CODE_RESEND_COOLDOWN_SECONDS,
+    VERIFICATION_CODE_TTL_MINUTES,
+} from "@repo/shared/utils/helpers/emailVerificationCode";
 ...
-const CODE_TTL_MINUTES = 10;
 const MS_PER_SECOND = 1000;
 const SECONDS_PER_MINUTE = 60;
+const SECONDS_PER_HOUR = 3600;
 ...
-    // The resend interval is one minute, so a longer wait can only be the hourly ceiling.
+    // A wait longer than the resend interval can only come from the hourly or the daily ceiling.
     const sendLimitReached =
-        secondsUntilResend !== null && secondsUntilResend > SECONDS_PER_MINUTE;
+        secondsUntilResend !== null &&
+        secondsUntilResend > VERIFICATION_CODE_RESEND_COOLDOWN_SECONDS;

-    const countdownLabel = (seconds: number) =>
-        seconds > SECONDS_PER_MINUTE
-            ? codeCopy.resendInMinutes.replace(...)
-            : codeCopy.resendIn.replace("{seconds}", String(seconds));
+    const countdownLabel = (seconds: number) => {
+        if (seconds > SECONDS_PER_HOUR) {
+            return codeCopy.resendInHours.replace("{hours}", String(Math.ceil(seconds / SECONDS_PER_HOUR)));
+        }
+        if (seconds > SECONDS_PER_MINUTE) {
+            return codeCopy.resendInMinutes.replace("{minutes}", String(Math.ceil(seconds / SECONDS_PER_MINUTE)));
+        }
+        return codeCopy.resendIn.replace("{seconds}", String(seconds));
+    };
 ...
-                                String(CODE_TTL_MINUTES)
+                                String(VERIFICATION_CODE_TTL_MINUTES)
```

`SECONDS_PER_MINUTE` continua como unidade de conversão do rótulo; não é a política.

### 12.6 Exemplo de resposta

```http
POST /auth/email-verification/code
429 Too Many Requests
Retry-After: 72000

{ "error": { "code": "EMAIL_VERIFICATION_CODE_SEND_LIMIT" } }
```

```json
GET /auth/email-verification/code
{ "data": { "required": true, "pending": false, "expiresAt": null, "resendAvailableAt": "2026-12-01T12:00:00.000Z" } }
```

### 12.7 Ordem de commit

1. `feat(shared): share verification code validity and resend interval`: arquivo novo + `index.ts`.
2. `feat(api): cap verification code sends at 20 per day`: biblioteca, mapper, repositório, entrega e os
   quatro testes da API.
3. `feat(app): read verification code timings from shared and show waits in hours`: `ConfirmEmailClient.tsx`
   e o teste.
4. `feat(internationalization): neutral send limit copy and resend in hours`: `apiErrors` e
   `resendInHours`.
5. `docs: daily verification code cap in SECURITY and PRE-PRODUCTION`.
6. `docs(features): email-code-daily-cap`.

O commit 3 depende da chave do commit 4 para o typecheck, como em toda feature do repo que segue a ordem
SDK → API → app → i18n. O `/review` decide se junta os dois ou inverte.

### 12.8 Env nova

Nenhuma.

## 13. Pré-requisitos manuais de infra

Nenhum. Não há índice novo (só leitura por id em transação), nem mudança em `firestore.rules`, nem variável
de ambiente. Os documentos que já existem em produção passam a ganhar os campos novos no próximo envio, sem
migração.

## Perguntas em aberto

Rodada autônoma do `/cycle`: cada item tem a decisão adotada.

1. **Valor do teto diário.** Opções: 10, 20 ou 24 (o máximo que 5 por hora em janelas cheias permitiria sem
   parar). **Adotado: 20 em 24 horas**, a sugestão do `/review` original (`AUDIT.md:3007`). Leva o pior
   caso de 600 para 100 palpites por janela e não atrapalha quem erra e pede de novo algumas vezes.
2. **Janela fixa ou deslizante.** Deslizante exata pede guardar a lista de instantes de envio no documento.
   **Adotado: janela fixa**, igual à por hora (`email-verification-code.ts:126-158`), com dois campos no
   mesmo molde. Custa a borda de até 40 envios em cerca de 8 horas uma vez (§8); descartada a lista por
   mudar a forma do documento e a lógica de duas janelas que já existe.
3. **`error.code` novo ou reaproveitado.** **Adotado: reaproveitar `EMAIL_VERIFICATION_CODE_SEND_LIMIT`** e
   tirar "na última hora" do texto nos 3 idiomas. Descartado `EMAIL_VERIFICATION_CODE_DAILY_LIMIT`: a tela
   faria a mesma coisa com os dois, e o código novo espalharia a mudança por tipo, repositório, entrega, rota
   e seis entradas de tradução.
4. **Quais constantes vão para `@repo/shared`.** Opções: só as duas que a tela lê, ou as cinco. **Adotado: só
   prazo (10 min) e intervalo (60 s)**, o que o item do backlog pede e o que as duas apps leem. As
   tentativas e os tetos são política do servidor e ficam na API, perto da transação que os aplica.
5. **Nome do arquivo novo.** **Adotado: `emailVerificationCode.ts`**, camelCase como `passwordPolicy.ts` e
   `formatPlanPrice.ts` na mesma pasta, mantendo os nomes de constante atuais para o diff na API ser só de
   import.
6. **Rótulo de espera longa.** **Adotado: chave nova `resendInHours` ("Reenviar em {hours} h")** acima de
   60 minutos. Descartado formatar "20 h 15 min": a precisão não ajuda quem espera um dia e pediria mais
   chaves.
7. **ROPA.** **Adotado: não tocar**, porque a tarefa direta 2 escreve a linha da coleção. Se ela listar os
   campos, precisa incluir os dois novos; anotado no `STATE.md` para quem entrar por último no `main`.
