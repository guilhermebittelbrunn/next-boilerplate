# Observabilidade, fatia 2: coletor de erro opt-in e o ruído do cliente que desconecta

> Spec de origem: [`spec.md`](../spec.md)
> (5 de 6 itens entregues pela PR #15). A fatia 1 (log estruturado, request id, readiness) tem os
> artefatos preservados em [`../fatia-1/`](../fatia-1/STATE.md). Este plano cobre só o item que falta
> e o item 13 da fila autônoma antiga (`request-aborted-log-noise`), que a auditoria juntou a esta spec
> ([`AUDIT.md`, Rodada de todas as specs](../../../../specs/reference/AUDIT.md#rodada-de-todas-as-specs-2026-11-28)).
>
> Plano feito em rodada autônoma do `/cycle`. Nenhuma pergunta foi feita; as decisões estão na §13 e as
> perguntas com a opção adotada na §14.

## 1. Contexto

### 1.1 Resumo

Quando um erro não tratado acontece em qualquer um dos três apps, ele passa a ser enviado a um coletor
compatível com o protocolo do Sentry, por `fetch`, sem SDK e sem dependência nova, se `SENTRY_DSN`
estiver definida. Sem a variável (ou com `SENTRY_DSN=""`), o comportamento é o de hoje, byte a byte. A
falha do webhook de pagamento, que hoje é tratada e só vira log, também vai ao coletor. E o erro que o
React lança quando o cliente fecha a conexão no meio da renderização deixa de ser registrado como
`[request] failed` com stack: vira uma linha `[request] aborted` e nunca chega ao coletor.

### 1.2 O que a medição confirmou

| afirmação | evidência |
|-----------|-----------|
| O gancho existe nos três apps e aponta para um só corpo | `apps/api/instrumentation.ts:83-84`, `apps/app/instrumentation.ts:4-5`, `apps/web/instrumentation.ts:4-5` → `packages/shared/utils/helpers/requestErrorReporter.ts:39-53` |
| Nenhum SDK de coletor no repo | `git grep` por `sentry`, `SENTRY`, `@vercel/otel`, `registerOTel` em `apps/` e `packages/` devolve 0. Sem `@vercel/otel`, a armadilha de conflito de OpenTelemetry da prática 6 não se aplica a um envio por HTTP |
| O Next **aguarda** o `onRequestError` | `next@16.4.6/dist/server/base-server.js:439` (`await this.instrumentation.onRequestError(...)`); uma exceção dentro dele vira `console.error('Error in instrumentation.onRequestError:')` (`:447`). Então o envio pode ser `await` com teto de tempo, e precisa engolir a própria falha |
| A mensagem do ruído vem do React, como `Error` comum | `next/dist/compiled/next-server/app-page-turbo.runtime.prod.js`: `e.on("error", a1(n, "The destination stream errored while writing data."))` e `e.on("close", a1(n, "The destination stream closed early."))`. Não há `name` próprio: a detecção tem de ser pela mensagem |
| O próprio Next trata abort por nome em outro caminho | `next/dist/server/pipe-readable.js:31-32` (`name === 'AbortError'` ou `'ResponseAborted'`, constante em `dist/server/web/spec-extension/adapters/next-request.js:39`) |
| O ruído é real e recorrente | `AUDIT.md`, Achados da PR #72: 7 linhas no job `e2e` da PR #72 e 12 no da PR #73, todas `routeType=render` em `/pt-br`, `/pt-br/admin`, `/pt-br/onboarding` |
| Falha do webhook é engolida pelo `catch` e só loga | `apps/api/app/(routes)/webhooks/payments/route.ts:318-331`; o teste atual confere a linha em `apps/api/__tests__/paymentsWebhookRoute.test.ts:494-496` |
| Padrão opt-in de referência | `packages/security/keys.ts:11-27` (`arcjetKeyState`, `readArcjetKey`: vazio é ausente, malformado é ausente e nunca lança) e `packages/security/index.ts:101-104` (sem chave, retorna sem fazer nada); aviso de boot em `apps/api/instrumentation.ts:31-46` |

### 1.3 Corte de MVP

Entra:

1. `SENTRY_DSN` opcional nos três apps. Com valor válido, todo erro que chega ao `onRequestError` vira
   um evento no coletor com tipo do erro, frames do stack, método, caminho sem query, `routeType`,
   `digest`, `requestId` e o nome do app.
2. A falha de processamento do webhook de pagamento (`webhook-handler-failed`) gera um evento no
   coletor além da linha de log. É o sinal de pronto que a spec marca como ❌.
3. Erro de cliente desconectado (as duas mensagens do React e os nomes `AbortError`/`ResponseAborted`)
   vira `[request] aborted` sem stack, e não vai ao coletor.
4. Modo degradado: sem a variável, nenhuma chamada de rede, nenhum aviso, mesmo stdout de hoje (exceto
   o item 3, que vale sempre).
5. DSN presente e malformado: a API avisa uma vez no boot, como faz com `ARCJET_KEY` malformada, e
   trata como ausente.

Fica de fora (e por quê):

- **Erro no navegador** (`global-error.tsx`, exceção de cliente). Exige DSN público, `connect-src` na CSP
  e consentimento; ganho pequeno num MVP. Pergunta Q6.
- **Upload de source map.** Exige `sentry-cli` no build. Sem ele os frames apontam para o chunk
  compilado; o agrupamento funciona, a leitura fica pior. Pré-requisito declarado na §11.
- **Tracing, amostragem, painéis, regra de alerta.** "Fora do corte" da spec.
- **Promover outros `logEvent` a alerta** (`session-revoke-failed`, `invitation-delivery-failed`,
  `emit-failed` e afins). Pergunta Q4; o helper fica pronto para isso.
- **Remover `import-in-the-middle` e `require-in-the-middle`** de `apps/app/package.json`. Achado
  antigo da spec, sem relação com o envio por HTTP; mexe no lockfile. §12.

### 1.4 Apps impactados

| área | impacto |
|------|---------|
| `packages/shared` | helper novo `errorCollector.ts`; `requestErrorReporter.ts` ganha fábrica por app, detecção de desconexão e envio |
| `apps/api` | `instrumentation.ts` (fábrica + aviso de DSN malformado), webhook de pagamento (`alertEvent`), `.env.example` |
| `apps/app`, `apps/web` | `instrumentation.ts` (fábrica, 1 linha cada), `.env.example` |
| `packages/sdk`, `packages/internationalization` | N/A: nada muda no contrato nem na UI |
| docs | `docs/PRE-PRODUCTION.md` §11, `docs/SUBPROCESSORS.md` (linha nova, opcional), `docs/SETUP.md` (variável) |

Área do painel, modo de produto e dependência de plano: N/A. O comportamento é igual em `subscription` e
`simple`.

### 1.5 Genérico ou específico

Genérico. O helper fica em `packages/shared` porque o único consumidor do envio é o
`requestErrorReporter`, que já mora lá e serve aos três apps. Duplicar nos três apps recriaria o defeito
que a fatia 1 corrigiu (desvio registrado em `fatia-1/STATE.md`, Notas). A `cycle-policy` prefere
`apps/*`; o desvio é deliberado e se apoia no mesmo precedente.

### 1.6 Fontes

- Spec, seções "O que segue aberto", "Estado da entrega", "Sinais de pronto" e "Riscos".
- `specs/reference/research/engineering-baseline.md:98-99` (prática 6) e `:138` (Sentry requer conta).
- `AUDIT.md`: "Rodada de todas as specs (2026-11-28)", linha 13 da fila (`:483`), "Achados da PR #72"
  (`:2053`).
- Protocolo de envelope do Sentry (DSN, endpoint `/api/<projeto>/envelope/`, cabeçalho `X-Sentry-Auth`).
  Referência não lida nesta rodada: `https://develop.sentry.dev/sdk/envelopes/` e
  `https://develop.sentry.dev/sdk/overview/#parsing-the-dsn`. O formato descrito na §10 é o conhecido do
  protocolo; o `/develop` confere contra a página antes de fechar o builder, e o `/test` confere contra
  um coletor local (§8).

## 2. Dados (Firestore)

N/A. Nenhuma coleção, campo ou consulta.

## 3. Contrato `@repo/sdk`

N/A. O formato `{ error: { code } }` e o header `x-request-id` não mudam.

## 4. API (`apps/api`)

### 4.1 Rota e guard

Nenhuma rota nova. O webhook (`webhooks/payments/route.ts`) segue sem guard de sessão (assinatura da
Stripe) e com as mesmas respostas.

### 4.2 Validação

A única entrada nova é `SENTRY_DSN`, lida de `process.env` em tempo de execução, no padrão de
`readArcjetKey`. Não entra no `createEnv` de nenhum app: um DSN malformado não pode derrubar o build nem
o boot, só desligar o envio. Regras de `parseCollectorDsn`:

- não string, vazia ou só espaço → `absent`;
- `new URL()` falha, protocolo fora de `http:`/`https:`, sem usuário (chave pública) ou último segmento do
  caminho não numérico → `malformed`;
- caso contrário → `valid`, com `endpoint = <protocolo>//<host><prefixo>/api/<projeto>/envelope/` e
  `publicKey = username`.

### 4.3 Persistência

N/A.

### 4.4 Erros

Nenhum `error.code` novo, nenhuma entrada em `apiErrors`. A resposta do webhook em falha continua
`500 PAYMENTS_WEBHOOK_HANDLER_FAILED`. Falha do coletor (rede, timeout, status ≥ 400) nunca muda a
resposta: vira `[request] collector-failed reason=<timeout|network|status> status=<n>`.

## 5. Front-end

N/A para UI. `apps/app` e `apps/web` só trocam a linha do `onRequestError`. Nenhuma string visível,
nenhuma chave de i18n.

## 6. Autorização e segurança

| risco | decisão |
|-------|---------|
| Mensagem do erro carrega dado pessoal (caminho de documento com uid, e-mail ecoado por provedor) | **não enviar `error.message`** ao coletor. Vai o `name`, os frames e o `digest`. A mensagem completa continua no stdout (`console.error(error)`, `requestErrorReporter.ts:52`), que já é da plataforma; o `requestId` liga um ao outro. Mesmo critério do expurgo de conta (`account-erasure.ts:50-53`, só o nome do erro). Pergunta Q2 |
| Primeira linha do `stack` repete a mensagem | os frames são extraídos só das linhas `    at …`; a linha de cabeçalho do stack é descartada |
| Query string | descartada com o `pathWithoutQuery` existente (`requestErrorReporter.ts:21-23`) antes de montar o evento |
| Contexto do usuário (uid, e-mail) | não enviado. O `onRequestError` não recebe sessão, e decodificar cookie ali é raio grande. Pergunta Q3 |
| Headers e corpo da requisição | não enviados. Só método, caminho e `x-request-id` |
| Campos do `alertEvent` | só `LogFields` (primitivos; `log.ts:23`), então um `Error` não compila ali também |
| Chave do DSN em log | nunca: o aviso de boot diz "malformado", sem ecoar o valor, igual ao `ARCJET_KEY` (`instrumentation.ts:26-30`) |
| Coletor fora do ar ou lento | `AbortSignal.timeout(2000)` e `catch` total; o `onRequestError` nunca lança |
| Recursão | `collector-failed` usa `logEvent`, que só escreve no stdout, nunca chama o coletor |
| Impersonação | N/A: nada no evento identifica ator ou titular |
| Novo subprocessador | Sentry (ou compatível) entra em `docs/SUBPROCESSORS.md` como opcional, com o dado que sai |

## 7. Testes

Todos no nível unitário, sem emulador e sem app de pé.

| arquivo | nível | o que prova |
|---------|-------|-------------|
| `packages/shared/__tests__/errorCollector.test.ts` (novo) | unidade pura | `parseCollectorDsn`/`collectorDsnState`: `undefined`, `""`, `"  "` → absent; `"nope"`, `ftp://k@h/1`, `https://h/1` (sem chave), `https://k@h/abc` → malformed; `https://k@o1.ingest.sentry.io/123` e `https://k@host/prefix/42` → endpoint certo. Builder: envelope com 3 linhas JSON, `event_id` com 32 hex, frames em ordem do mais antigo ao mais recente, **sem a mensagem do erro em lugar nenhum do corpo** (assertiva por `not.toContain` da mensagem), path sem query, tags `app`/`routeType`/`method`/`requestId`. Envio: sem DSN, `fetch` não é chamado; com DSN, `fetch` chamado uma vez com o endpoint, `content-type` e `X-Sentry-Auth`; `fetch` rejeitado, timeout e `status 500` → resolve sem lançar e emite `[request] collector-failed` |
| `packages/shared/__tests__/requestErrorReporter.test.ts` (novo) | unidade com `fetch` e `console` espionados | as duas mensagens do React, `AbortError` e `ResponseAborted` → uma linha `[request] aborted …`, sem `console.error`, sem `fetch` mesmo com DSN; erro comum → `[request] failed app=<app> …` + `console.error(error)` + `fetch` só com DSN; `"just a string"` e `null` não lançam |
| `apps/api/__tests__/instrumentation.test.ts` (estender) | unidade | `SENTRY_DSN` malformado → um `console.error` de boot que não contém o valor; ausente e `""` → nenhum aviso de coletor. Os casos atuais do `onRequestError` (`:166-270`) continuam passando: a parte síncrona (log + `console.error`) roda antes do primeiro `await` |
| `apps/api/__tests__/paymentsWebhookRoute.test.ts` (estender) | rota com mocks já existentes | com `vi.stubEnv("SENTRY_DSN", …)` e `fetch` espionado, a falha do handler continua `500 PAYMENTS_WEBHOOK_HANDLER_FAILED`, a linha de log continua igual (`:494-496`) e há um envio cujo corpo traz `webhook-handler-failed` e `eventType`; sem DSN, nenhum envio. A falha de assinatura (`webhook-failed`) **não** envia |
| `apps/app/__tests__/instrumentationRequestError.test.ts`, `apps/web/__tests__/instrumentationRequestError.test.ts` (ajustar se a asserção de linha mudar) | unidade | a linha passa a ter `app=app`/`app=web`; o resto igual |

Nenhum teste exige processo externo. O envio real a um coletor fica no `/test`, contra um servidor HTTP
local (§8), porque prova a forma do envelope contra algo que o lê, o que o unitário não prova.

## 8. O que o `/test` vai percorrer

Diff sem superfície visual: **não há passada de browser**, temas, viewports nem idiomas (cycle-policy §3.1).

1. **Gates**: suíte dos workspaces `@repo/shared`, `api`, `app`, `web` e o `pnpm test` da raiz.
2. **Modo degradado em build de produção**: `pnpm --filter api build && start` (e `app`, `web`) com
   `SENTRY_DSN` ausente e com `SENTRY_DSN=""`. Esperado: boot sem aviso de coletor; um erro provocado
   produz exatamente `[request] failed app=… method=… path=… routeType=… digest=… requestId=…` seguido do
   objeto, sem `collector-failed`.
3. **Envio real**: um servidor HTTP local de captura (ex.: `node -e` com `http.createServer` em
   `127.0.0.1:9999` que imprime método, caminho, cabeçalhos e corpo) e
   `SENTRY_DSN=http://qa-public-key@127.0.0.1:9999/1`. Provocar erro com uma rota-sonda temporária (como na
   fatia 1, apagada e com rebuild no fim). Conferir: `POST /api/1/envelope/`, `X-Sentry-Auth` com
   `sentry_key=qa-public-key`, envelope com o tipo do erro e frames, **sem a mensagem e sem a query**.
   Repetir com o servidor desligado: resposta da sonda idêntica, `[request] collector-failed reason=network`.
4. **Webhook**: o teste de rota cobre; com a Stripe CLI disponível, `stripe trigger` contra o handler com
   uma falha forçada é opcional. Sem a CLI, critério 🔒 só para o caminho real da Stripe.
5. **Desconexão**: reproduzir com `pnpm e2e` (que já produzia 7 a 12 linhas) e contar no log da `app`:
   zero `[request] failed` com `destination stream`, e linhas `[request] aborted`. Se o ambiente não subir
   o E2E (JDK 21), tentar `curl --max-time 0.05` numa rota de render; se nenhum dos dois reproduzir, 🔒
   com o teste unitário como prova.
6. **Coletor real (Sentry/GlitchTip)**: 🔒 sem conta; não reprova (§11).

## 9. Critérios de aceite

1. Sem `SENTRY_DSN` (ausente ou `""`), os três apps sobem e compilam, e nenhum `fetch` sai do
   `onRequestError` nem do webhook.
2. Sem `SENTRY_DSN`, a linha `[request] failed` só difere da atual pelo campo `app=<api|app|web>`.
3. Com DSN válido, um erro não tratado em cada app gera um `POST` ao endpoint de envelope com tipo, frames,
   método, caminho sem query, `routeType`, `digest`, `requestId` e `app`.
4. O corpo enviado nunca contém `error.message`, query string, cookie nem header além do `x-request-id`.
5. Coletor fora do ar, lento (> 2 s) ou respondendo ≥ 400 não muda a resposta ao cliente e gera
   `[request] collector-failed`.
6. DSN malformado: a API avisa uma vez no boot sem ecoar o valor; nenhum envio acontece.
7. Falha de processamento do webhook gera um evento no coletor com `scope=payments`,
   `event=webhook-handler-failed`, `eventType` e `requestId`, e a resposta segue
   `500 PAYMENTS_WEBHOOK_HANDLER_FAILED`. Falha de assinatura não gera evento.
8. Erro de cliente desconectado gera só `[request] aborted …`, sem stack e sem envio.
9. Nenhuma dependência nova em `package.json` nem no `pnpm-lock.yaml`.
10. `.env.example` dos três apps declara `SENTRY_DSN=""` com comentário; `PRE-PRODUCTION.md` §11,
    `SUBPROCESSORS.md` e `SETUP.md` descrevem a variável.

## 10. Blueprint técnico

### 10.1 `packages/shared/utils/helpers/errorCollector.ts` (novo)

Não exportar pelo barrel `utils/helpers/index.ts`: quem usa importa pelo caminho, como já se faz com
`requestErrorReporter` em `instrumentation.ts`. Assim o código que lê `process.env` não entra no bundle
de cliente por acidente.

```ts
import { type LogFields, type LogScope, logEvent } from "./log";

export type CollectorDsnState = "absent" | "malformed" | "valid";
type CollectorTarget = Readonly<{ endpoint: string; publicKey: string }>;
type ErrorApp = "api" | "app" | "web";

const COLLECTOR_TIMEOUT_MS = 2000;
const MAX_FRAMES = 50;
const STACK_FRAME = /^\s*at (?:(.+?) \()?(.+?):(\d+):(\d+)\)?$/;

export function parseCollectorDsn(value: unknown): CollectorTarget | undefined;
export function collectorDsnState(value: unknown): CollectorDsnState;

// pura, testável sem rede
export function buildExceptionEnvelope(input: {
    error: unknown;
    app: ErrorApp;
    method?: string;
    path?: string;          // já sem query
    routeType?: string;
    digest?: string;
    requestId?: string;
}): string;

export function buildMessageEnvelope(input: {
    scope: LogScope;
    event: string;
    fields?: LogFields;
}): string;

async function sendEnvelope(body: string): Promise<void> {
    const target = parseCollectorDsn(process.env.SENTRY_DSN);
    if (!target) return;
    try {
        const response = await fetch(target.endpoint, {
            method: "POST",
            headers: {
                "content-type": "application/x-sentry-envelope",
                "x-sentry-auth": `Sentry sentry_version=7, sentry_key=${target.publicKey}, sentry_client=repo-shared/1.0`,
            },
            body,
            signal: AbortSignal.timeout(COLLECTOR_TIMEOUT_MS),
        });
        if (!response.ok) logEvent("request", "collector-failed", { reason: "status", status: response.status });
    } catch (error) {
        const reason = (error as { name?: string } | null)?.name === "TimeoutError" ? "timeout" : "network";
        logEvent("request", "collector-failed", { reason });
    }
}

export async function captureRequestError(input: Parameters<typeof buildExceptionEnvelope>[0]): Promise<void>;
// = if (!parseCollectorDsn(...)) return; await sendEnvelope(buildExceptionEnvelope(input))

export async function alertEvent(scope: LogScope, event: string, fields?: LogFields): Promise<void>;
// = logEvent(scope, event, fields); then same guard + sendEnvelope(buildMessageEnvelope(...))
```

O guard de DSN vem **antes** de montar o envelope, para que o modo degradado não gaste nem o parse do stack.

Forma do envelope (três linhas separadas por `\n`):

```text
{"event_id":"<32 hex>","sent_at":"<ISO>"}
{"type":"event"}
{"event_id":"<32 hex>","timestamp":<segundos>,"platform":"node","level":"error",
 "environment":"<VERCEL_ENV || NODE_ENV>","release":"<VERCEL_GIT_COMMIT_SHA, se houver>",
 "transaction":"GET /pt-br/admin",
 "tags":{"app":"app","routeType":"render","method":"GET","requestId":"…","digest":"…"},
 "exception":{"values":[{"type":"TypeError","stacktrace":{"frames":[
   {"function":"…","filename":"…","lineno":1,"colno":2,"in_app":true}]}}]}}
```

- `event_id`: `crypto.randomUUID().replaceAll("-", "")`.
- `type`: `error.name` quando for `Error`; `"NonError"` para string, `null` e afins.
- `frames`: só linhas `at …` do stack, invertidas (o protocolo espera a mais antiga primeiro), no máximo
  `MAX_FRAMES`; `in_app = !filename.includes("node_modules")`.
- Sem `value` na exceção (é onde a mensagem iria). Sem `request.headers`, sem `user`.
- `buildMessageEnvelope`: `level:"error"`, `message:{"formatted":"[payments] webhook-handler-failed"}`,
  `tags:{"scope":"payments","event":"webhook-handler-failed"}`, `extra:<fields sem undefined/null>`,
  `fingerprint:["payments","webhook-handler-failed"]` (um alerta por tipo de falha, não por `requestId`).
- `release` e `environment` ausentes quando a variável não existe, em vez de string vazia (use `||`).

### 10.2 `packages/shared/utils/helpers/requestErrorReporter.ts`

```diff
+import { captureRequestError } from "./errorCollector";
 import { logEvent } from "./log";
 import { REQUEST_ID_HEADER } from "./request-id";
 …
+const CLIENT_DISCONNECT_MESSAGES = new Set([
+    "The destination stream errored while writing data.",
+    "The destination stream closed early.",
+]);
+const CLIENT_DISCONNECT_NAMES = new Set(["AbortError", "ResponseAborted"]);
+
+function isClientDisconnect(error: unknown): boolean {
+    if (!(error instanceof Error)) return false;
+    return CLIENT_DISCONNECT_NAMES.has(error.name) || CLIENT_DISCONNECT_MESSAGES.has(error.message);
+}
+
-export function reportRequestError(error, request, context): void {
-    logEvent("request", "failed", { … });
-    console.error(error);
-}
+export function createRequestErrorReporter(app: "api" | "app" | "web") {
+    return async function reportRequestError(error: unknown, request: ErrorRequest, context: ErrorContext): Promise<void> {
+        const fields = {
+            app,
+            method: request?.method,
+            path: pathWithoutQuery(request?.path),
+            routeType: context?.routeType,
+            requestId: headerValue(request?.headers, REQUEST_ID_HEADER),
+        };
+        if (isClientDisconnect(error)) {
+            logEvent("request", "aborted", fields);
+            return;
+        }
+        const digest = (error as { digest?: string } | null)?.digest;
+        logEvent("request", "failed", { ...fields, digest });
+        console.error(error);
+        await captureRequestError({ error, digest, ...fields });
+    };
+}
```

A ordem dos campos da linha `failed` muda só pela inclusão de `app` no começo; `digest` continua antes do
`requestId` se o `/develop` mantiver a ordem atual (`method, path, routeType, digest, requestId`), que é o
preferível para não quebrar grep de quem já opera. O comentário de topo (`:33-38`) é ajustado para dizer
por que o objeto vai ao stdout e não ao coletor (a mensagem pode carregar dado pessoal), sem citar o fluxo.

Por que mensagem e não `instanceof` de classe: o React cria um `Error` comum com essas mensagens (§1.2).
Por que a linha `aborted` e não silêncio: mantém a contagem visível sem stack nem alerta (Q5).

### 10.3 Os três `instrumentation.ts`

```diff
-import { reportRequestError } from "@repo/shared/utils/helpers/requestErrorReporter";
+import { createRequestErrorReporter } from "@repo/shared/utils/helpers/requestErrorReporter";
 …
-export const onRequestError: Instrumentation.onRequestError = reportRequestError;
+export const onRequestError: Instrumentation.onRequestError = createRequestErrorReporter("api"); // "app" | "web"
```

Só em `apps/api/instrumentation.ts`, dentro de `prepareServer` (`:59-74`), ao lado de
`warnOnDisabledRateLimit()`:

```ts
import { collectorDsnState } from "@repo/shared/utils/helpers/errorCollector";

function warnOnMalformedCollectorDsn(): void {
    if (collectorDsnState(process.env.SENTRY_DSN) === "malformed") {
        console.error("[request] error reporting is DISABLED (SENTRY_DSN is set but is not a valid DSN).");
    }
}
```

Ausência não avisa: coletor é opt-in e não protege nada, diferente do rate limit. `apps/app` e `apps/web`
não ganham `register` só para isso (mudança mínima).

### 10.4 Webhook de pagamento

`apps/api/app/(routes)/webhooks/payments/route.ts`:

```diff
-import { logEvent } from "@repo/shared/utils/helpers/log";
+import { alertEvent } from "@repo/shared/utils/helpers/errorCollector";
+import { logEvent } from "@repo/shared/utils/helpers/log";
 …
     } catch {
-        logEvent("payments", "webhook-handler-failed", {
+        await alertEvent("payments", "webhook-handler-failed", {
             eventType: event.type,
             requestId,
         });
         return handlerFailed();
     }
```

`logEvent` continua importado (outros sete usos no arquivo). A falha de assinatura (`:314`) fica como
log: é tentativa de terceiro ou configuração, não falha do produto, e alertar ali convida ruído.

### 10.5 Env e configuração

`.env.example` dos três apps, junto do `ARCJET_KEY`:

```dotenv
# Optional. A Sentry-compatible DSN (Sentry, GlitchTip). Without it, unhandled server
# errors stay in stdout only, as before. Sent: error type, stack frames, method, path
# without query, request id. Never the error message, headers, body or user.
SENTRY_DSN=""
```

Nenhuma variável obrigatória nova. Nada no `turbo.json` (env é lida em runtime; `envMode: "loose"`).

### 10.6 Documentação

- `docs/PRE-PRODUCTION.md` §11, segundo item: trocar "Plugar um coletor de erro…" por "Definir
  `SENTRY_DSN` nos três projetos" com os passos da §11 deste plano; manter os demais itens intactos.
- `docs/SUBPROCESSORS.md`: linha 10 na lista (Sentry ou compatível; finalidade: alertar erro de servidor;
  dado que sai: tipo do erro, frames, método, caminho sem query, request id, nome do app; opcional
  (`SENTRY_DSN`); onde: `errorCollector.ts`) e linha 10 na tabela de região/DPA com `[FORK]` para região
  e DPA (não pesquisados nesta rodada; nada de número sem fonte).
- `docs/SETUP.md`, junto da seção do Arcjet (`:124-125`): uma entrada para `SENTRY_DSN`.

### 10.7 Árvore de arquivos

```text
packages/shared/utils/helpers/errorCollector.ts          novo
packages/shared/utils/helpers/requestErrorReporter.ts    alterado
packages/shared/__tests__/errorCollector.test.ts         novo
packages/shared/__tests__/requestErrorReporter.test.ts   novo
apps/api/instrumentation.ts                              alterado
apps/api/app/(routes)/webhooks/payments/route.ts         alterado
apps/api/__tests__/instrumentation.test.ts               alterado
apps/api/__tests__/paymentsWebhookRoute.test.ts          alterado
apps/api/.env.example                                    alterado
apps/app/instrumentation.ts                              alterado
apps/app/.env.example                                    alterado
apps/app/__tests__/instrumentationRequestError.test.ts   alterado se a asserção da linha quebrar
apps/web/instrumentation.ts                              alterado
apps/web/.env.example                                    alterado
apps/web/__tests__/instrumentationRequestError.test.ts   alterado se a asserção da linha quebrar
docs/PRE-PRODUCTION.md · docs/SUBPROCESSORS.md · docs/SETUP.md
```

### 10.8 Ordem de implementação e de commit

1. `feat(shared): send unhandled errors to an optional Sentry-compatible collector`:
   `errorCollector.ts` + teste.
2. `fix(shared): log client disconnects as aborted instead of failed`: detecção no
   `requestErrorReporter.ts` + teste. (Pode ir junto do 1 se separar exigir `git add -p`; registrar.)
3. `feat(api): report collector misconfiguration and alert on webhook handler failures`:
   `instrumentation.ts`, webhook, testes, `.env.example`.
4. `feat(app): tag request errors with the app name`: `instrumentation.ts`, `.env.example`, teste.
5. `feat(web): tag request errors with the app name`: idem.
6. `docs: document SENTRY_DSN`: `PRE-PRODUCTION.md`, `SUBPROCESSORS.md`, `SETUP.md`.
7. `docs(features): observability-logging`: artefatos, por último (inclui o `fatia-1/` movido).

Sem SDK e sem i18n nesta fatia.

## 11. Pré-requisitos manuais de infra

Nenhum deles bloqueia a entrega, e o `/test` não reprova por eles: marca 🔒.

1. **Conta num coletor compatível** (Sentry com free tier, ou GlitchTip hospedado ou próprio) e um projeto.
   Um DSN para os três apps basta, porque o evento leva a tag `app`; um projeto por app também funciona.
2. **`SENTRY_DSN` em produção** nos três projetos da plataforma (Vercel: `api`, `app`, `web`). Variável de
   servidor, sem `NEXT_PUBLIC_`. Redeploy depois de definir.
3. **Regra de alerta** no coletor (e-mail ou Slack em issue nova). Sem ela o evento é registrado e ninguém
   é avisado, que é o problema que a spec descreve.
4. **DPA e região** do coletor registrados em `docs/SUBPROCESSORS.md` (`[FORK]`).
5. **Opcional:** upload de source map, se o fork quiser frames legíveis (exige `sentry-cli` no build;
   fora do corte).

Vão para `docs/PRE-PRODUCTION.md` §11 pelo `/develop` (§10.6).

## 12. Achados fora do corte

- `import-in-the-middle` e `require-in-the-middle` seguem declarados e nunca importados
  (`apps/app/package.json`, ver spec). Continuam peso morto; removê-los mexe no lockfile. **Continua aberto.**
- `packages/email` mantém `logEmail` duplicado do `logEvent` e `provider-error` colapsa três falhas
  (spec, "O que segue aberto"). **Continua aberto**, sem relação com o envio.
- Os `console` crus de boot em `apps/api/instrumentation.ts:21,35,42` e o `global-error.tsx` da API
  (spec, Histórico). **Continua aberto.**

## 13. Decisões tomadas sem perguntar

| # | decisão | degrau | alternativa descartada |
|---|---------|--------|------------------------|
| D1 | Envio por `fetch` no protocolo de envelope do Sentry, sem SDK | política (sem dependência nova) + spec ("Sentry ou similar") | `@sentry/nextjs`: dependência nova, `withSentryConfig` nos três `next.config`, setup próprio de OpenTelemetry (prática 6) e cota de trace |
| D2 | Variável `SENTRY_DSN` | padrão de mercado; GlitchTip aceita o mesmo nome | `ERROR_COLLECTOR_DSN`: neutro, mas obriga quem segue a doc do provedor a traduzir |
| D3 | Helper em `packages/shared`, fora do barrel | precedente da fatia 1 (o `requestErrorReporter` já mora lá) | um helper por app: triplica o código e a chance de divergir |
| D4 | DSN lido de `process.env` em runtime, fora do `createEnv` | padrão `readArcjetKey` | validar no `env.ts`: DSN errado derrubaria build e boot de uma feature opcional |
| D5 | Malformado avisa no boot da API; ausente não avisa | padrão `ARCJET_KEY` adaptado | avisar ausência como o rate limit: ruído em todo dev local, e coletor não é proteção |
| D6 | Fábrica `createRequestErrorReporter(app)` com tag `app` | menor raio que ainda deixa um DSN servir os três apps | manter a assinatura e exigir um DSN por app |
| D7 | Envio aguardado com teto de 2 s e falha engolida | o Next aguarda o gancho (`base-server.js:439`); serverless pode congelar promessa solta | fire-and-forget: evento perdido em função serverless |
| D8 | Só `webhook-handler-failed` vira alerta | sinal de pronto da spec; menor raio | promover todos os `logEvent` de falha: muda o volume sem decisão de produto (Q4) |
| D9 | Desconexão detectada por mensagem e nome, e registrada como `[request] aborted` | o React não dá nome próprio ao erro (§1.2) | filtrar no `proxy.ts` da API, como a fila antiga sugeria: o ruído vem do render da `app`, não do proxy da API |
| D10 | Artefatos da fatia 1 movidos para `fatia-1/` (sem `git mv`, para não preparar nada no índice) | pedido do orquestrador de preservar histórico; `/develop` lê `analyze/plan.md` | pasta nova `observability-logging-slice-2`: a spec aponta `feature: observability-logging` e o `/spec --close` arquiva em `docs/features/<slug>/spec.md` |

## 14. Perguntas em aberto

Todas com opção adotada; nenhuma bloqueia o `/develop`.

- **Q1. SDK oficial ou `fetch`?** Opções: (a) `fetch` no protocolo de envelope; (b) `@sentry/nextjs`.
  **Adotada: (a)**, pela política de dependência e para não entrar no conflito de OpenTelemetry. Custo:
  sem breadcrumbs, sem source map automático, sem erro de navegador. Reavaliar se o fork quiser essas três.
- **Q2. Enviar `error.message` ao coletor?** Opções: (a) não, só tipo e frames, com o `requestId` levando
  à mensagem no log da plataforma; (b) sim, aceitando o coletor como destino de dado pessoal.
  **Adotada: (a)**, pelo precedente do expurgo de conta e pelo risco da spec. Custo: o operador abre o log
  para ler a mensagem.
- **Q3. "Contexto do usuário" do item 1 do corte.** Opções: (a) nenhum identificador de pessoa, só
  `requestId`; (b) uid decodificado do cookie de sessão no gancho. **Adotada: (a)**: o gancho não recebe
  sessão e o uid é dado pessoal pseudônimo. O `/spec --close` deve registrar o item como entregue com essa
  leitura.
- **Q4. Quais falhas tratadas viram alerta?** Opções: (a) só `webhook-handler-failed`; (b) também
  `session-revoke-failed`, `invitation-delivery-failed`, `emit-failed`, `password-unlink-email-restore-failed`
  e afins. **Adotada: (a)**. Promover outro é trocar `logEvent` por `alertEvent` no call site.
- **Q5. Desconexão: linha curta ou silêncio?** Opções: (a) `[request] aborted` sem stack; (b) não logar.
  **Adotada: (a)**: mantém a contagem visível para quem investiga cancelamento real.
- **Q6. Erro de navegador.** Opções: (a) fora desta fatia; (b) DSN público + envio do `global-error` +
  `connect-src` na CSP + consentimento. **Adotada: (a)**.
- **Q7. Nome da variável.** Opções: `SENTRY_DSN` ou `ERROR_COLLECTOR_DSN`. **Adotada: `SENTRY_DSN`** (D2).
