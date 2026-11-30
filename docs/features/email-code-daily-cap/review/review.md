# Revisão: teto diário de envios do código de confirmação

Rodada autônoma do `/cycle`, sem ninguém na tela. Escopo: o diff desta feature no working tree em 2026-11-30 16:34
(`packages/shared` → `apps/api` → `apps/app` → `packages/internationalization` → `docs/SECURITY.md` e
`docs/PRE-PRODUCTION.md`). Na mesma branch também estão, ainda sem commit, a tarefa `second-factor-test-timer` (revisada
em `docs/features/second-factor-test-timer/review/review.md`) e a auditoria do backlog em `specs/`. O plano de commits
abaixo cobre a branch inteira.

## Branch

- Atual: `guilhermebittelbrunn/claude-cycle-remaining-backlog-2`. Reprova no regex do padrão
  `<project>/<type>/<title>`. Não tem upstream nem commit à frente de `origin/main`.
- O nome que a revisão de `second-factor-test-timer` tinha decidido, `app/test/second-factor-test-timer`, não cobre mais
  o diff: agora a branch carrega uma feature que toca `apps/api`, `apps/app` e três pacotes.
- Decidido: **`feat/email-code-daily-cap`**. Passa no regex (`OK`). O tipo é `feat` porque a feature é o assunto
  principal, e o projeto fica de fora porque o diff toca mais de um app, que é a forma sem prefixo que o padrão aceita.
  O commit de teste da tarefa anterior e o da auditoria entram na mesma PR, cada um com o próprio escopo.
- A branch **não foi criada**: o `/cycle` não mexe em branch. Na aprovação dos commits, a partir da branch atual:

  ```bash
  git switch -c feat/email-code-daily-cap
  ```

## Revisão: teto diário (shared, api, app, i18n, docs)

### 🔴 Bloqueante

Nenhum.

### 🟡 Atenção

- `docs/SECURITY.md:216`: duas afirmações não batiam com o código, e foram corrigidas.
  - "no máximo 25 palpites por hora" e "na virada da janela diária cabem até 40 envios em cerca de 8 horas, uma vez".
    Com janelas fixas que abrem no primeiro envio (`nextWindow`, `apps/api/(shared)/lib/email-verification-code.ts`), o
    limite vale por janela, não por qualquer hora corrida. A virada da janela por hora deixa passar 9 envios em menos
    de 10 minutos (1 envio abre a janela, 4 no fim dela e 5 no começo da seguinte, com 60 s entre eles). A virada da
    diária deixa passar 39 em pouco mais de 7 horas (19 no fim da janela, 20 no começo da seguinte, em 8 janelas por
    hora seguidas). "Uma vez" também não procede: o mesmo arranjo se repete a cada duas viradas. O texto passou a dizer
    "por janela de uma hora", trouxe os dois números e disse o que acontece depois: a conta espera a nova janela diária
    vencer.
  - "`Retry-After` até o fim da janela que mais demora a fechar": o código só considera as janelas **cheias**
    (`fullWindowEnds` filtra por `windowIsFull`). O texto passou a dizer "janela cheia".

### 🟢 Sugestão / nit

- Nenhum teste fixa a borda exata da janela (`now` igual a `startedAt + lengthMs`). Lendo o código, ela é coerente:
  `windowIsOpen` usa `now < endsAt`, então no instante do fim a janela já fechou, e `secondsUntil` arredonda para cima.
  Quem espera o `Retry-After` inteiro consegue enviar. Lacuna para o `/test`, sem edição aqui.
- `ConfirmEmailClient.tsx` (`countdownLabel`): o arredondamento é para cima, então 3.601 s aparece como "2 h". É o mesmo
  critério da faixa de minutos e nunca promete menos espera do que a real. Sem ação.
- `docs/features/email-code-daily-cap/analyze/plan.md:183` e `:445` repetem o "40 envios em cerca de 8 horas, uma vez".
  É histórico da análise e fica como está; o número correto está no `SECURITY.md` e aqui.

### ✅ OK

- **Bordas das duas janelas:** as duas usam o mesmo `SendWindow` com `windowIsOpen`, `windowIsFull` e `nextWindow`. Uma
  janela fechada não conta como cheia e abre outra com 1 no próximo envio. A janela diária vencida reabre mesmo com a
  por hora aberta, e vice-versa. As duas se avaliam de forma independente.
- **Documento antigo:** `instantOrNull(undefined)` dá `null` e `countOf(undefined)` dá `0`
  (`email-verification-code.mapper.ts:30-38`). Com `startedAt: null`, a janela diária não está aberta nem cheia, e
  `nextWindow` a abre em `now` com 1. O teto por hora segue valendo no documento antigo. Os envios anteriores ao deploy
  não contam no teto diário; o handoff registra isso como o comportamento do plano, sem migração.
- **Transação no `issue()`:** a leitura (`tx.get`), a decisão (`evaluateIssue`) e a escrita (`tx.set`) estão no mesmo
  `runTransaction` (`email-verification-code.repository.ts:83-117`). O `tx.set` regrava o documento inteiro e leva os
  dois campos novos. Os outros escritores (`releaseAfterFailedSend` e os de confirmação) usam `tx.update`, que não apaga
  os campos. Fora o repositório e a lib, nenhum outro arquivo de produção escreve `sendsInWindow` ou
  `sendWindowStartedAt` (grep).
- **`Retry-After` com o teto diário cheio:** `retryAfterSeconds` é o maior entre o fim das janelas cheias e o fim do
  intervalo de reenvio. A rota repassa o valor sem mudança (`auth/email-verification/code/route.ts:24`, `:92`). Com a
  diária cheia aberta há 4 h, dá 72.000 s, como o teste unitário confere.
- **A tela e a API concordam:** `describeVerificationCode` deriva `resendAvailableAt` do mesmo `evaluateIssue`
  (`email-verification-code.ts:276-282`), e a tela trata qualquer espera acima de
  `VERIFICATION_CODE_RESEND_COOLDOWN_SECONDS` como teto atingido. O teto por hora espera no máximo 3.600 s, então cai
  sempre na faixa de minutos; só o diário chega à faixa de horas.
- **Texto do erro neutro nos 3 idiomas:** `EMAIL_VERIFICATION_CODE_SEND_LIMIT` em pt-br, en e es não cita mais "última
  hora" nem prazo. A tela mostra a espera no botão.
- **`noMagicNumbers`:** `DAILY_SEND_WINDOW_MS`, `VERIFICATION_CODE_SENDS_PER_DAY` e `SECONDS_PER_HOUR` são constantes
  nomeadas. `pnpm check` passa.
- **Constantes em `@repo/shared`:** `apps/api` e `apps/app` já dependem de `@repo/shared` (`package.json`). As cópias
  locais (`CODE_TTL_MINUTES` na tela, os dois exports da lib da API) saíram. O comentário JSDoc do arquivo novo explica
  por que o valor é compartilhado.
- **Contrato:** `@repo/sdk` sem mudança, nenhum `error.code` novo. A chave nova `resendInHours` existe nos 3 idiomas. O
  DTO `EmailVerificationCodeRecord` é interno da API.
- **`docs/PRE-PRODUCTION.md:1038`:** "os tetos de 5 envios por hora e 20 em 24 horas [...] moram no documento do
  desafio" confere com `VERIFICATION_CODE_SENDS_PER_HOUR`, `VERIFICATION_CODE_SENDS_PER_DAY` e o repositório.
- **Segredo:** nada em `docs/features/email-code-daily-cap/`. As ocorrências de "password" são o nome do arquivo
  `passwordPolicy.ts`, e "token" aparece como token de design.

### 👁 Verificar no `/test`

- **Afirmação de maior risco: o `429` do teto diário chega com o `Retry-After` certo.** Repro: no emulador, gravar em
  `emailVerificationCode/{uid}` `sendsInDailyWindow: 20` com `dailyWindowStartedAt` 4 h atrás, e a janela por hora
  vencida; `curl -i -X POST .../auth/email-verification/code` com o cookie da conta. Esperado: `429`,
  `{ "error": { "code": "EMAIL_VERIFICATION_CODE_SEND_LIMIT" } }`, `Retry-After` perto de 72.000.
- **Documento antigo real:** criar o documento sem `dailyWindowStartedAt` e `sendsInDailyWindow`, pedir um código e
  conferir que o envio sai e que os dois campos ficam gravados (`Timestamp` e `1`).
- **`test:emulator`** (JDK 21), com as duas asserções novas de `emailVerificationCode.emulator.test.ts`.
- **Tela no teto diário:** "Reenviar em 20 h" desabilitado e a mensagem neutra, em pt-br, en e es, claro e escuro, a
  375 px e no desktop, sem quebrar o botão.
- **Teto por hora:** `sendsInWindow: 5`, janela aberta há 10 min, continua em "Reenviar em 50 min".
- **Borda exata:** com a janela diária cheia, esperar o `Retry-After` inteiro (ou gravar `dailyWindowStartedAt`
  exatamente 24 h atrás) e conferir que o envio seguinte sai com `sendsInDailyWindow: 1`.

## Correções aplicadas

- `docs/SECURITY.md:216`: "25 palpites por hora" virou "por janela de uma hora". O trecho "40 envios em cerca de 8
  horas, uma vez" foi trocado pelos números certos das duas viradas (9 em menos de 10 minutos, 39 em pouco mais de 7
  horas) e pelo que vem depois. "Janela que mais demora" virou "janela cheia que mais demora".

## Raio de impacto

- `@repo/shared`: arquivo novo e um export no barril `helpers/index.ts`. Quem consome: a lib e a entrega da API, e a
  tela de confirmação.
- `apps/api`: o DTO interno ganhou dois campos; consumidores são `evaluateIssue`, `describeVerificationCode`, o
  repositório e quatro arquivos de teste. A rota não mudou.
- `apps/app`: só `ConfirmEmailClient.tsx`.
- i18n: uma chave nova e o texto de um `apiErrors` nos 3 idiomas.

## Lacunas de teste

Lacunas que o handoff listava:

- Transição de horas para minutos com a página aberta: **continua aberta**. Fica para o `/test`, no browser.
- Virada da janela diária com rajada de envios: **continua aberta**. O número que o plano usava estava errado e foi
  corrigido no `SECURITY.md`. Um teste unitário de `evaluateIssue` com 39 envios em sequência fixaria o comportamento.

Lacuna nova:

- Borda exata da janela, já descrita em 🟢: **aberta**.

## Decisões em aberto

1. **Nome da branch: `feat/email-code-daily-cap`**, substituindo o `app/test/second-factor-test-timer` da revisão
   anterior. Recomendação: aceitar.
2. **Ordem i18n antes da app.** A tela usa `codeCopy.resendInHours`, e o tipo do dicionário só tem essa chave depois do
   commit de i18n. Seguir a ordem da regra (app antes de i18n) deixaria um commit que não passa no typecheck.
   Recomendação: commit de i18n antes do da app, e commits separados. Assim cada commit compila e cada app continua num
   commit próprio. Juntar os dois cruzaria pacote com app, que a regra proíbe.

## Gates

| Comando | Resultado |
|---------|-----------|
| `pnpm check` | `Checked 1337 files in 732ms. No fixes applied.` |
| `pnpm --filter api typecheck` | exit 0 |
| `pnpm --filter app typecheck` | exit 0 |
| `pnpm --filter @repo/shared typecheck` | exit 0 |
| `pnpm --filter @repo/internationalization typecheck` | exit 0 |
| `pnpm --filter @repo/internationalization test` (paridade) | `Test Files 7 passed (7)`, `Tests 67 passed (67)`, `parity.test.ts` 2 testes |
| Suítes de api/app/shared | não rodadas aqui (são do `/test`); o handoff registra api 2581, app 1690 e shared 125 testes |

## Plano de commits (branch inteira)

Antes do primeiro commit, `git diff --cached --stat` tem de sair vazio.

`apps/app/__tests__/confirmEmailClient.test.tsx` tem hunks das duas tarefas. Com o contexto padrão do `git add -p`, o
arquivo mostra três hunks, nesta ordem:

1. `@@ -113,6 +113,8 @@`: `DAILY_CEILING_WAIT_MS` e `DAILY_CEILING_LABEL`, desta feature.
2. `@@ -207,13 +209,8 @@`: remove `INPUT_OTP_SETTLE_MS` e a espera do `afterEach`, de `second-factor-test-timer`. Com
   contexto 3, os dois hunks que o handoff via com `-U0` (`-210` e `-216`) viram este hunk único.
3. `@@ -512,6 +509,32 @@`: o caso "shows the daily ceiling in hours, with its message, %s", desta feature.

No commit 1, `git add -p apps/app/__tests__/confirmEmailClient.test.tsx` e responder `n`, `y`, `n`. No commit 5, o
`git add` do arquivo inteiro leva o que sobrou (hunks 1 e 3). Depois de cada um, conferir com `git show HEAD --
apps/app/__tests__/confirmEmailClient.test.tsx`.

1. `test(app): wait for input-otp timers before jsdom teardown`
   - `apps/app/vitest.setup.ts`
   - `apps/app/__tests__/inputOtpTeardownMarker.test.tsx`
   - `apps/app/__tests__/confirmEmailClient.test.tsx`: **só o hunk 2**
2. `feat(shared): share email verification code ttl and resend interval`
   - `packages/shared/utils/helpers/emailVerificationCode.ts`
   - `packages/shared/utils/helpers/index.ts`
3. `feat(api): cap email verification code sends at 20 per 24 hours`
   - `apps/api/(shared)/lib/email-verification-code.ts`
   - `apps/api/(shared)/lib/email-verification-code-delivery.ts`
   - `apps/api/(shared)/mappers/email-verification-code.mapper.ts`
   - `apps/api/(shared)/repositories/email-verification-code.repository.ts`
   - `apps/api/__tests__/emailVerificationCode.test.ts`
   - `apps/api/__tests__/emailVerificationCodeMapper.test.ts`
   - `apps/api/__tests__/authEmailVerificationCodeRoute.test.ts`
   - `apps/api/__tests__/emailVerificationCode.emulator.test.ts`
4. `feat(internationalization): add resend-in-hours label and neutral send limit message`
   - `packages/internationalization/translations/apps/app/pages/emailVerification/index.ts`
   - `packages/internationalization/translations/packages/shared/utils.ts`
5. `feat(app): show the daily resend ceiling in hours on confirm email`
   - `apps/app/app/[locale]/(authenticated)/confirm-email/(components)/ConfirmEmailClient.tsx`
   - `apps/app/__tests__/confirmEmailClient.test.tsx`: hunks 1 e 3 (o restante do arquivo)
6. `docs: describe the daily email verification code ceiling`
   - `docs/SECURITY.md`
   - `docs/PRE-PRODUCTION.md`
7. `docs(specs): sync backlog after PR #86`
   - `specs/BACKLOG.md`
   - `specs/reference/AUDIT.md`
8. `docs(features): second-factor-test-timer`
   - `docs/features/second-factor-test-timer/STATE.md`
   - `docs/features/second-factor-test-timer/analyze/plan.md`
   - `docs/features/second-factor-test-timer/develop/handoff.md`
   - `docs/features/second-factor-test-timer/review/review.md`
9. `docs(features): email-code-daily-cap`
   - `docs/features/email-code-daily-cap/STATE.md`
   - `docs/features/email-code-daily-cap/analyze/plan.md`
   - `docs/features/email-code-daily-cap/develop/handoff.md`
   - `docs/features/email-code-daily-cap/review/review.md`

Título de PR sugerido: `feat: cap email verification code sends per day`.

Commits realizados: _(preenchido pelo orquestrador)_
