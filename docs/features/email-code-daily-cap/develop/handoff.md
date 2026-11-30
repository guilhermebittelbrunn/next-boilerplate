# Handoff do develop: teto diário de envios do código de confirmação

Implementação do blueprint de `analyze/plan.md` §12, na ordem `packages/shared` → `apps/api` → `apps/app` →
`packages/internationalization` → docs. Nada foi commitado e nenhuma branch foi criada.

## Blueprint → arquivos

| item | arquivos |
|------|----------|
| 12.1 constantes compartilhadas | `packages/shared/utils/helpers/emailVerificationCode.ts` (novo), `packages/shared/utils/helpers/index.ts` (export depois de `./cookies`) |
| 12.2 regra das duas janelas | `apps/api/(shared)/lib/email-verification-code.ts`: importa prazo e intervalo do `@repo/shared`, `VERIFICATION_CODE_SENDS_PER_DAY = 20`, `DAILY_SEND_WINDOW_MS`, `IssueDecision.allowed` com `dailyWindowStartedAt`/`sendsInDailyWindow`, helpers `windowEndsAt`/`windowIsOpen`/`windowIsFull`/`nextWindow`, `evaluateIssue` reescrito |
| 12.3 mapper e repositório | `apps/api/(shared)/mappers/email-verification-code.mapper.ts` (DTO, `toDTO` com `instantOrNull`/`countOf`, `toPersistence`); `apps/api/(shared)/repositories/email-verification-code.repository.ts` (grava os dois campos em `issue()`, comentários citam os dois tetos) |
| 12.4 entrega | `apps/api/(shared)/lib/email-verification-code-delivery.ts`: `VERIFICATION_CODE_TTL_MINUTES` vem do `@repo/shared` |
| 12.5 tela | `apps/app/app/[locale]/(authenticated)/confirm-email/(components)/ConfirmEmailClient.tsx`: some `CODE_TTL_MINUTES`, `sendLimitReached` compara com `VERIFICATION_CODE_RESEND_COOLDOWN_SECONDS`, `countdownLabel` com faixa de horas (`SECONDS_PER_HOUR`) |
| §7 i18n | `packages/internationalization/translations/packages/shared/utils.ts` (`EMAIL_VERIFICATION_CODE_SEND_LIMIT` neutro nos 3 idiomas); `packages/internationalization/translations/apps/app/pages/emailVerification/index.ts` (`resendInHours` nos 3 idiomas) |
| §8 docs | `docs/SECURITY.md` (parágrafo "Código de confirmação do cadastro"), `docs/PRE-PRODUCTION.md` (parágrafo do código de confirmação sem `ARCJET_KEY`) |
| §9 testes | `apps/api/__tests__/emailVerificationCode.test.ts`, `apps/api/__tests__/emailVerificationCodeMapper.test.ts`, `apps/api/__tests__/authEmailVerificationCodeRoute.test.ts` (fixture), `apps/api/__tests__/emailVerificationCode.emulator.test.ts` (2 asserções), `apps/app/__tests__/confirmEmailClient.test.tsx` |

A rota `auth/email-verification/code/route.ts` não mudou: `limit-reached` já virava `429` com `Retry-After`.

## Contrato

`@repo/sdk` sem mudança. O DTO interno `EmailVerificationCodeRecord` (só da API) ganhou
`dailyWindowStartedAt: string | null` e `sendsInDailyWindow: number`. Quem consome: `evaluateIssue`,
`describeVerificationCode`, o repositório e os testes listados acima (`grep -rln sendsInWindow apps packages`).

`VERIFICATION_CODE_TTL_MINUTES` e `VERIFICATION_CODE_RESEND_COOLDOWN_SECONDS` deixaram de ser exportados por
`apps/api/(shared)/lib/email-verification-code.ts`. Os únicos importadores eram a entrega e a própria lib
(`grep -rn VERIFICATION_CODE_TTL_MINUTES apps packages` antes da mudança).

## Códigos de erro

Nenhum código novo. `EMAIL_VERIFICATION_CODE_SEND_LIMIT` passou a cobrir o teto diário também; o texto nos 3
idiomas não cita mais "última hora". Chave nova de UI: `apps.app.pages.emailVerification.code.resendInHours`.

## Desvios

Nenhum desvio de decisão. Dois detalhes de implementação:

- O esqueleto do plano tinha `windowIsOpen`/`windowIsFull`/`nextWindow`; somei `windowEndsAt` para não
  repetir `startedAt + lengthMs` nem precisar de `as Date`.
- Documento antigo (sem `dailyWindowStartedAt`) abre a janela diária com contagem 1 no próximo envio, mesmo que
  a janela por hora já tenha envios. Os envios anteriores ao deploy não entram no teto diário, então nas
  primeiras 24 horas uma conta pode passar de 20 envios. É o que o plano descreve em §3, sem migração.

## Decisões em aberto

Nenhuma bloqueante.

- `docs/ROPA.md` não foi tocado (decisão 7 do plano). `grep -n "emailVerificationCode\|sendsInWindow"
  docs/ROPA.md` não devolve nada hoje; quando a tarefa direta 2 escrever a linha, ela precisa citar
  `dailyWindowStartedAt` e `sendsInDailyWindow` se listar campos.
- Artefatos antigos de `docs/features/signup-email-verification/` citam o texto anterior da mensagem
  ("na última hora"). São histórico e ficaram como estão.

## Arquivo compartilhado com `second-factor-test-timer`

`apps/app/__tests__/confirmEmailClient.test.tsx` já tinha alterações da outra tarefa. `git diff -U0` mostra
quatro hunks:

| hunk | dono |
|------|------|
| `@@ -115,0 +116,2 @@` (`DAILY_CEILING_WAIT_MS`, `DAILY_CEILING_LABEL`) | esta tarefa |
| `@@ -210,5 +212 @@` (remove `INPUT_OTP_SETTLE_MS` e o `async` do `afterEach`) | `second-factor-test-timer` |
| `@@ -216 +213,0 @@` (remove a espera de 80 ms no `afterEach`) | `second-factor-test-timer` |
| `@@ -514,0 +512,26 @@` (caso "shows the daily ceiling in hours, with its message, %s") | esta tarefa |

Com `git add -p`, os hunks 1 e 4 vão no commit do app desta tarefa e os hunks 2 e 3 no da outra. A remoção da
espera de 80 ms foi preservada. `apps/app/vitest.setup.ts` e `apps/app/__tests__/inputOtpTeardownMarker.test.tsx`
não foram tocados.

## Validação

| comando | resultado |
|---------|-----------|
| `npx vitest run __tests__/emailVerificationCode.test.ts __tests__/emailVerificationCodeMapper.test.ts __tests__/authEmailVerificationCodeRoute.test.ts` (em `apps/api`) | 3 arquivos, 64 testes passando |
| `pnpm test` em `apps/api` (rodou a suíte inteira) | 167 arquivos, 2581 testes passando |
| `pnpm --filter api typecheck` | sem erro |
| `npx vitest run __tests__/confirmEmailClient.test.tsx` (em `apps/app`) | 19 testes passando |
| `pnpm --filter app test` | 186 arquivos, 1690 testes passando |
| `pnpm --filter app typecheck` | sem erro |
| `pnpm --filter @repo/shared typecheck` / `test` | sem erro / 8 arquivos, 125 testes |
| `pnpm --filter @repo/internationalization test` | 7 arquivos, 67 testes, `parity.test.ts` passando |
| `pnpm --filter @repo/internationalization typecheck` | sem erro |
| `pnpm check` | "Checked 1337 files … No fixes applied." (a primeira rodada acusou 4 `noMagicNumbers` no teste da API, já corrigidos com constantes) |

O que os testes unitários provam, caso a caso:

- primeiro envio abre as duas janelas; envio dentro delas soma 1 em cada (`emailVerificationCode.test.ts`);
- 21.º envio com a diária cheia e a por hora livre → `limit-reached`, `retryAfterSeconds: 72000`;
- as duas cheias → vale o fim mais tarde (3.600 s quando a diária fecha depois, 600 s quando a por hora fecha
  depois);
- janela diária vencida abre outra com 1, com a por hora aberta seguindo a contagem;
- registro sem `dailyWindowStartedAt` e com `sendsInDailyWindow: 0` → `allowed`, abre a diária em `now`;
- `describeVerificationCode` devolve `resendAvailableAt` 20 h à frente com a diária cheia aberta há 4 h;
- mapper lê documento sem os campos como `dailyWindowStartedAt: null` e `sendsInDailyWindow: 0`, converte
  `Timestamp` para ISO e `toPersistence` repassa os dois campos (`emailVerificationCodeMapper.test.ts`);
- tela com `resendAvailableAt` a 71.997 s mostra o botão "Reenviar em 20 h" desabilitado e a mensagem do limite,
  com e sem código (`confirmEmailClient.test.tsx`). O caso do teto por hora ("Reenviar em 50 min") segue passando.

`test:emulator` não foi rodado (fica para o `/test`, exige JDK 21).

## Gate de design (DESIGN.md §5)

A mudança visual é um rótulo de botão em faixa nova ("Reenviar em N h") e um texto de mensagem mais curto. Nada
de layout, cor ou movimento mudou.

1. Propósito da tela: inalterado.
2. Um acento só, tokens: nenhuma classe nova (no `git diff` do componente, `className` só aparece em linha de contexto).
3. Estados vazio/carregando/erro: inalterados; o estado novo (teto diário) tem teste de componente.
4. `pressable`/movimento: nenhum elemento novo.
5. Pior caso de texto (es/en no botão a 375 px): a verificar no `/test`.
6. Claro/escuro: a verificar no `/test`.

## A verificar no `/test`

- `POST /auth/email-verification/code` com o documento em `sendsInDailyWindow: 20` e `dailyWindowStartedAt`
  4 h atrás → `429`, `{ "error": { "code": "EMAIL_VERIFICATION_CODE_SEND_LIMIT" } }`, `Retry-After` perto de
  72.000. Repro: gravar no emulador e chamar com `curl -i` e o cookie da conta.
- `test:emulator`: as duas asserções novas em `emailVerificationCode.emulator.test.ts`
  (`dailyWindowStartedAt` gravado como `Timestamp`, `sendsInDailyWindow` igual a 1).
- Tela `/[locale]/confirm-email` no estado do teto diário: "Reenviar em 20 h" desabilitado e a mensagem nova,
  em pt-br/en/es, claro e escuro, 375 px e desktop, sem quebrar o botão.
- Teto por hora (`sendsInWindow: 5`, janela aberta há 10 min) continua em "Reenviar em 50 min".
- Documento antigo real (criado sem os campos novos) aceita o próximo envio e passa a ter os dois campos
  gravados.

## Lacunas de teste conhecidas

- Nenhum teste cobre a transição em que o rótulo passa de horas para minutos com a página aberta (o contador
  atravessa 3.600 s). A lógica é a mesma comparação de `countdownLabel`; dá para conferir no browser com a
  janela diária a 1 h e 1 min do fim.
- A virada da janela diária com 40 envios em cerca de 8 horas (§8 do plano) é comportamento aceito e não tem
  teste dedicado.
