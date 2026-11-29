# Handoff do `/develop`: observabilidade, fatia 2

Plano: [`../analyze/plan.md`](../analyze/plan.md). Rodada autônoma do `/cycle`. Nada commitado, nenhuma
branch criada, índice vazio (`git diff --cached --stat` sem saída).

## Desvios do plano

O plano pedia para conferir o protocolo antes de fechar o builder. Li as páginas atuais do Sentry
(`develop.sentry.dev/sdk/foundations/envelopes/`, `.../transport/authentication/`,
`.../envelopes/event-payloads/`, `.../event-payloads/message/` e `.../event-payloads/stacktrace/`, baixadas
com `curl` em 2026-11-28). Quatro pontos do plano estavam errados ou incompletos, e foram corrigidos:

1. **O id do projeto não precisa ser numérico.** A página de autenticação diz "All segments, including
   PROJECT_ID, are of type String". O plano tratava `https://k@host/abc` como malformado. Agora ele é
   válido; malformado é só o DSN sem segmento de projeto (`https://key@host`, `https://key@host/`). O teste
   cobre os dois lados.
2. **`sentry_secret` vai no cabeçalho quando o DSN tem a parte secreta.** A doc diz que a chave secreta
   está obsoleta, mas que, quando presente, "should still be allowed and passed through". O plano a
   ignorava. `parseCollectorDsn` devolve `secretKey` e o `X-Sentry-Auth` inclui `sentry_secret=…` só nesse
   caso.
3. **`logentry` no lugar de `message`** no evento de alerta (`buildMessageEnvelope`). O exemplo da página
   de mensagem usa `logentry: { formatted }`. O plano usava `message: { formatted }`, que é a forma legada.
4. **`stacktrace` é omitido quando não há frame.** A página do stack trace diz que `frames` é "a non-empty
   list". Para string, `null` ou um `Error` sem linhas `at …`, a exceção vai só com `type`.

Dois acréscimos pequenos, também a partir da doc:

- o cabeçalho do item leva `length` em bytes (a doc recomenda declarar sempre);
- valor de tag é truncado em 199 caracteres (a doc exige tag com menos de 200).

O resto do envelope bate com o que o plano descreveu: endpoint `{proto}://{host}{prefixo}/api/{projeto}/envelope/`,
`content-type: application/x-sentry-envelope`, `X-Sentry-Auth: Sentry sentry_version=7, sentry_client=…, sentry_key=…`,
cabeçalho do envelope com `event_id` (32 hex minúsculos) e `sent_at` em ISO, `event_id` do evento igual ao
do cabeçalho, frames do mais antigo ao mais recente.

Outros desvios:

- `captureRequestError` tem um `try` em volta da montagem do envelope. Se o parse do stack lançar, sai
  `[request] collector-failed reason=build` em vez de propagar para o gancho. O plano previa só
  `timeout|network|status`.
- `sendEnvelope` recebe o alvo já resolvido em vez de ler `process.env` de novo; o DSN é lido uma vez por
  envio.
- O corpo da resposta do coletor é descartado com `response.body?.cancel()`, para não segurar o socket.
- `docs/ROPA.md` não foi editado. O `SUBPROCESSORS.md` (linha 103) pede um registro no ROPA para cada
  provedor novo. Fica como pendência para o `/review` decidir se entra nesta fatia.

## Blueprint → arquivos

| item do plano | arquivos |
|---|---|
| 10.1 helper do coletor | `packages/shared/utils/helpers/errorCollector.ts` (novo, fora do barrel) |
| 10.2 fábrica e detecção de desconexão | `packages/shared/utils/helpers/requestErrorReporter.ts` |
| 10.3 os três `instrumentation.ts` | `apps/api/instrumentation.ts` (fábrica + `warnOnMalformedCollectorDsn` no `prepareServer`), `apps/app/instrumentation.ts`, `apps/web/instrumentation.ts` |
| 10.4 webhook | `apps/api/app/(routes)/webhooks/payments/route.ts` (`await alertEvent(...)` no `catch` do handler; a falha de assinatura segue com `logEvent`) |
| 10.5 env | `apps/api/.env.example`, `apps/app/.env.example`, `apps/web/.env.example` (`SENTRY_DSN=""` logo abaixo do `ARCJET_KEY`) |
| 10.6 docs | `docs/PRE-PRODUCTION.md` §11 (item reescrito com os cinco passos), `docs/SUBPROCESSORS.md` (linha 10 nas duas tabelas, linha no quadro de DPA, Sentry fora de "O que não entra", contagem 10 serviços/6 empresas), `docs/SETUP.md` (seção nova depois do Arcjet) |
| 7 testes | `packages/shared/__tests__/errorCollector.test.ts` (novo, 31 casos), `packages/shared/__tests__/requestErrorReporter.test.ts` (novo, 8 casos), `apps/api/__tests__/instrumentation.test.ts` (+4 casos de DSN, linhas com `app=api`), `apps/api/__tests__/paymentsWebhookRoute.test.ts` (+4 casos de alerta), `apps/app/__tests__/instrumentationRequestError.test.ts` e `apps/web/__tests__/instrumentationRequestError.test.ts` (linha com `app=app`/`app=web`) |

## Contrato

Nada muda em `@repo/sdk`. `reportRequestError` deixou de ser exportada; o substituto é
`createRequestErrorReporter(app)`. Os únicos consumidores eram os três `instrumentation.ts`
(`git grep reportRequestError -- apps packages` antes da mudança: 3 arquivos, todos alterados). O gancho
agora devolve `Promise<void>`, o que o tipo `Instrumentation.onRequestError` do Next aceita (os três
typechecks passam).

A linha `[request] failed` ganhou `app=<api|app|web>` como primeiro campo. A ordem dos outros campos não
mudou (`method, path, routeType, digest, requestId`).

## Códigos de erro

Nenhum `error.code` novo e nenhuma chave de i18n. A resposta do webhook em falha continua
`500 PAYMENTS_WEBHOOK_HANDLER_FAILED`.

## Validação (medida)

| o quê | comando | resultado |
|---|---|---|
| typecheck + testes de `@repo/shared`, `api`, `app`, `web` | `pnpm turbo run typecheck test --filter=api --filter=app --filter=web --filter=@repo/shared` | 17/17 tarefas; `@repo/shared` 117 testes, `api` 2075, `app` 1502, `web` 347, todos passando |
| lint | `pnpm check` | `Checked 1227 files`, sem erro |
| build da `app` sem `SENTRY_DSN` | `pnpm --filter app build` com as variáveis de emulador e `SENTRY_DSN` não definida | exit 0, `✓ Compiled successfully` |
| build da `web` sem `SENTRY_DSN` | dentro de `pnpm turbo run build --filter=web …` | `web:build: ✓ Compiled successfully in 66s` |
| build da `api` | `pnpm --filter api build` | **não passou neste checkout**, por um motivo sem relação com a fatia: o worktree não tem `.env.local` e o `createEnv` da API exige `FIREBASE_ADMIN_*` no build (`Invalid environment variables`, `FIREBASE_ADMIN_CLIENT_EMAIL`/`PRIVATE_KEY`). Não inventei credencial |
| aviso de boot com DSN malformado | `next dev -p 3012` na `apps/api` com `SENTRY_DSN=not-a-dsn`, log grepado | 1 linha `[request] error reporting is DISABLED (SENTRY_DSN is set but is not a valid DSN).`; 0 ocorrências de `not-a-dsn` no log |
| sem aviso com DSN vazio | mesmo comando com `SENTRY_DSN=""` | 0 linhas com `SENTRY_DSN` no log |
| nenhuma dependência nova | `git diff --stat -- '**/package.json' pnpm-lock.yaml` | sem saída |

Nos dois boots de dev, o `register` parou depois do aviso, no `getFirestoreAdmin`, por falta de service
account. É o comportamento esperado da API sem credencial; os avisos rodam antes. A porta 3012 foi liberada
no fim (`lsof -ti tcp:3012` vazio).

O que os testes unitários provam, com `fetch` espionado: sem DSN (ausente, `""`, malformado) não há
chamada de rede; com DSN há uma chamada ao endpoint certo, com `content-type` e `X-Sentry-Auth`; o corpo não
contém a mensagem do erro nem a query; status 500, rejeição de rede e `TimeoutError` resolvem sem lançar e
escrevem `collector-failed reason=status|network|timeout`; as duas mensagens do React, `AbortError` e
`ResponseAborted` viram uma linha `[request] aborted …` sem `console.error` e sem `fetch`, mesmo com DSN; o
webhook com falha de handler responde 500, mantém a linha de log e envia um evento com
`webhook-handler-failed`, o `eventType` e o `requestId`; a falha de assinatura não envia.

## A verificar no `/test`

- **Forma do envelope contra um leitor de verdade.** O unitário confere o JSON que eu montei, não que um
  coletor o aceite. Repro: servidor HTTP local em `127.0.0.1:9999` que imprime método, caminho, cabeçalhos
  e corpo; `SENTRY_DSN=http://qa-public-key@127.0.0.1:9999/1`; rota-sonda temporária que lança. Esperado:
  `POST /api/1/envelope/`, `x-sentry-auth` com `sentry_key=qa-public-key`, três linhas JSON mais a quebra
  final, `length` do item igual ao tamanho em bytes da terceira linha, sem a mensagem e sem a query.
- **Coletor fora do ar.** Mesma sonda com o servidor desligado: resposta igual e
  `[request] collector-failed reason=network` no log.
- **Build e start da `api` sem `SENTRY_DSN`** num checkout com `.env.local`: boot sem linha de coletor e
  `[request] failed app=api …` num erro provocado.
- **Desconexão real** na `app`: `pnpm e2e` (ou `curl --max-time 0.05` numa rota de render) e contagem de
  `[request] failed` com `destination stream` (esperado 0) e de `[request] aborted`.
- **Gancho no runtime edge.** O `onRequestError` da `app` e da `web` pode rodar no edge. `fetch`,
  `crypto.randomUUID`, `TextEncoder` e `AbortSignal.timeout` existem lá, mas não medi um erro de edge.
- **Coletor real (Sentry ou GlitchTip):** depende de conta, fica 🔒 (§11 do plano).

## Lacunas de teste conhecidas

- Nenhum teste prova que o Next aguarda a promessa do gancho. O plano se apoia em
  `next/dist/server/base-server.js:439`; não reli o arquivo nesta etapa.
- O parse de frames foi testado com stack sintético de três linhas. Stack com `eval`, `<anonymous>` ou
  `native` cai fora da regex e o frame é descartado; não há teste para isso.

## Pendências herdadas do plano (§12)

- `import-in-the-middle` e `require-in-the-middle` em `apps/app/package.json`: continua aberto.
- `logEmail` duplicado em `packages/email`: continua aberto.
- `console` cru no boot da API e `global-error.tsx` da API: continua aberto (o aviso novo de DSN segue o
  mesmo padrão de `console.error` dos vizinhos).
- `docs/ROPA.md` sem o coletor: aberto, ver desvios.
