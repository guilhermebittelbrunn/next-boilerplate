# Análise e blueprint: erros do navegador no mesmo coletor

- **Spec de origem:** [`client-error-reporting`](../../../../specs/features/client-error-reporting.md), aprovada no board.
- **Branch:** `feat/client-error-reporting`.
- **Rodada:** dentro de um ciclo, sem ninguém para responder. As decisões estão no fim, com a regra e a alternativa descartada.
- **Precedente:** [`csp-violation-reports`](../../csp-violation-reports/analyze/plan.md), a outra rota pública que recebe relato do navegador.

## Conferência da spec no código

| Citação da spec | Hoje | Situação |
|-----------------|------|----------|
| `apps/app/app/global-error.tsx:25` recebe só `reset` | `:27` | andou 2 linhas; em `apps/web/app/global-error.tsx`, `:26` |
| `errorCollector.ts:196`, `:290` | `buildExceptionEnvelope` e `captureRequestError` (`:290`) | confere |
| `requestErrorReporter.ts:17-24` | `pathWithoutQuery`, `:22`, não exportada | confere |
| dois `error.tsx` que entregam a tela ao `PageRenderError` | `(common)/(pages)/error.tsx` e `(admin)/admin/(pages)/error.tsx`, só com `reset` | confere |
| "a mesma limpeza que o servidor faz no caminho" | o servidor tira a query, mas mantém os ids do caminho | o relato do navegador vai além e mascara os ids (D7) |

## Etapa 1: análise

### Objetivo

Quando uma tela quebra no navegador, o coletor que já recebe os erros do servidor recebe um evento com o app, a página,
o tipo do erro e os frames do stack. Quem opera o fork deixa de depender da reclamação do cliente.

### Escopo

Entra o corte da spec e os dois `error.tsx` por segmento da app, com o envio num lugar só: `PageRenderError`.

Fica fora, por decisão da spec: erro em manipulador de evento, promessa rejeitada, replay, desempenho no navegador e
`error.tsx` na landing.

**`apps/api/app/global-error.tsx` não entra.** A API não tem nenhuma `page.tsx`, então essa tela nunca é renderizada por um
erro de produto. Erro em route handler passa pelo `onRequestError` da API.

### Impacto por área

| Área | Impacto |
|------|---------|
| `packages/shared` | leitura de frames sai do `errorCollector` para um módulo que o navegador pode importar; relato do navegador; envelope de erro do navegador |
| `packages/sdk` | action `clientError.report` |
| `apps/api` | `POST /client-errors`, validação, limpeza, teto de envios; proxy com balde próprio |
| `apps/app` | indicador de build, `reportClientError`, `global-error`, `PageRenderError` e os dois `error.tsx` |
| `apps/web` | indicador de build, `reportClientError`, `global-error` |
| `turbo.json` | `SENTRY_DSN` no `env` da task `build` |
| Docs | `SETUP`, `SECURITY`, `PRE-PRODUCTION`, `ROPA`, `SUBPROCESSORS`, `FORKING`, três `.env.example` |

N/A: Firestore, guard, `error.code` novo, i18n (nenhum texto novo), hooks de dados, formulário, tabela, plano,
`NEXT_PUBLIC_PRODUCT_MODE`. A tela de erro não muda de aparência. Sob personificação nada muda: a rota ignora quem chama.

Com `NEXT_PUBLIC_APP_LAYOUT=single` as duas front-ends têm a mesma origem. Por isso o nome do app vem do cliente do SDK, e
não do cabeçalho `Origin`.

### Como o navegador sabe que há coletor

`global-error` substitui o layout raiz e não recebe prop do servidor. Opções comparadas:

| Opção | Problema |
|-------|----------|
| `NEXT_PUBLIC_*` nova | a spec diz "nenhuma variável nova" |
| Atributo no `<html>` ou `<meta>` do layout raiz | some quando o próprio layout falha, e o `global-error` monta outro `<html>` |
| Perguntar à API se há coletor | é uma requisição, e revela a configuração a qualquer um |
| **Booleano derivado de `SENTRY_DSN` no `next.config.ts`** | o valor é fixado no build |

Fica a última. `next.config.ts` lê `SENTRY_DSN` do próprio projeto e publica só `"true"` ou `"false"` pela opção `env`. Medi
nesta análise, carregando com o `loadConfig` do Next 16.4.6 uma configuração temporária dentro de `apps/app` (já
removida) que importava `collectorDsnState` de `@repo/shared`:

| `SENTRY_DSN` | `process.env.CLIENT_ERROR_REPORTING_ENABLED` embutido |
|--------------|---------|
| `https://k@host/1` | `"true"` |
| `""` | `"false"` |
| `nope` | `"false"` |

A [documentação](https://nextjs.org/docs/app/api-reference/config/next-config-js/env) marca a opção `env` como "legacy",
ainda suportada, e confirma que o valor entra no bundle no build. O que não medi: o bundle real do Turbopack com esse
valor (item 2 do `/test`).

Como os projetos da Vercel têm variáveis separadas:

| DSN em | O que acontece |
|--------|----------------|
| front e API | evento no coletor e uma linha no log da API |
| só no front | o navegador envia, a API grava a linha `[request] client-failed` e responde 204; nada chega ao coletor |
| só na API | nada sai do navegador; os erros de servidor desse front também não chegam ao coletor |
| nenhum | nada sai, e a tela se comporta como hoje |

O `env-doctor` já acusa a configuração parcial: `inEveryApp` lista os apps sem DSN válido
(`scripts/env-doctor/features.mjs:163-167`).

**Cache do turbo.** `build.env` em `turbo.json` só lista `APP_ZONE_URL`. Sem `SENTRY_DSN` ali, ligar o coletor pode
devolver um `.next` em cache com o indicador antigo. A variável entra na lista.

### Erro que o servidor já enviou

Erro de Server Component chega ao boundary com `digest`, que o Next põe no servidor antes de chamar o `onRequestError`
(`node_modules/next/dist/server/app-render/create-error-handler.js`, `createReactServerErrorHandler` e
`createHTMLErrorHandler`). **Erro com `digest` não é reenviado.** A regra é segura porque o indicador do front e o
`onRequestError` do front leem a mesma variável do mesmo projeto: se o navegador pode enviar, o servidor já enviou.

Resta um caso de dois eventos: componente cliente que falha no SSR e falha de novo no navegador. O segundo erro nasce sem
`digest`. Os dois são falhas em ambientes diferentes, com frames diferentes, e a tag `runtime=browser` separa. Fica
assim.

### Repetição

| Causa | Quem segura |
|-------|-------------|
| StrictMode, novo render | `Set` em memória no módulo, marcado antes do envio |
| "Tentar de novo" com o mesmo erro | o mesmo `Set`: a chave é página, tipo e frame mais interno, não o objeto do erro |
| Recarregar a página | a API: uma vez por chave a cada 10 minutos, por instância |

A chave não passa pelo `sessionStorage`. O teto da API precisa existir de qualquer forma, porque sem `ARCJET_KEY` é a única
barreira antes do coletor, e ele já cobre a recarga. Guardar no navegador acrescentaria um caminho de falha (storage
bloqueado) e mais um item a declarar no aviso de armazenamento do banner de cookies.

O terceiro sinal de pronto fica assim: recarregar dez vezes dá dez requisições e **um** evento por instância da API a cada
10 minutos. Duas instâncias quentes podem dar dois eventos. O preço é que o número de eventos não conta pessoas afetadas,
e isso vai para a documentação.

### Abuso

- **Com `ARCJET_KEY`:** orçamento padrão do proxy, 60 por minuto por IP, com sujeito próprio (`client-error`). O balde
  estrito é dividido por login, cadastro e contato no mesmo IP, e uma tela quebrada não pode travar o login.
- **Sem `ARCJET_KEY`:** `createLogBudget` limita a 20 relatos distintos a cada 10 minutos por instância. Acima disso a API
  responde 204, não envia nada e grava um aviso único. O teto não reduz chamadas à função, só eventos e linhas de log.
- **Tamanho:** 32 KiB por corpo, no máximo 50 frames. Com 200 caracteres por frame, 50 frames dão cerca de 10 KB.
- **Campos:** `app` é `app` ou `web`; não há campo de tag livre, mensagem ou usuário. O cliente ainda pode mentir entre os
  dois apps e inventar página e tipo: o relato é falsificável, como o da CSP.
- **Resposta:** 204 igual com ou sem coletor. O envio roda em `after()`, então o tempo de resposta também não revela.

### Privacidade

- **A mensagem do erro não sai do navegador.** O stack do V8 começa com a mensagem, então o cliente lê os frames e envia só
  eles. Vale a mesma regra do servidor (`errorCollector.ts`, comentário de `stackFrames`).
- **Página:** só `window.location.pathname`. A API corta `?` e `#` de novo e troca por `*` todo segmento que não parece
  palavra, com a função que a rota da CSP já usa. Um token feito só de até 24 letras minúsculas passaria; é a limitação já
  documentada na CSP. Nenhuma rota do core leva token no caminho.
- **Frames:** fica só o trecho a partir de `/_next/static/`. Caem origem, query, scripts de extensão e frames que apontam para o
  próprio documento, cuja URL pode ter `?oobCode=`.
- **Nome de função e tipo do erro:** aceitos por forma e tamanho; fora dela, omitidos.
- **Não vão:** usuário, sessão, IP, user agent, cabeçalhos. O SDK anexa o bearer quando há sessão, como em toda chamada, e a
  rota não lê.
- **`ROPA.md` precisa mudar:** o registro 12 chama "Coletor de erro de servidor" e diz que o dado vem da requisição que falhou.
  `SUBPROCESSORS.md`, linha 10, também.

### Transporte

O SDK serve dentro do `global-error`:

| Dúvida | Resposta |
|--------|----------|
| Provider ausente | `apiClient` é um módulo sem React (`apps/{app,web}/shared/lib/client.ts`) |
| Redirect em 401 | `setInterceptorError` existe em `base.ts:122`, mas nenhum arquivo de `apps/` chama; a rota também nunca responde 401 |
| CORS | a origem do front já precisa estar em `CORS_ORIGIN`; `Content-Type` e os cabeçalhos do SDK estão liberados |
| CSP | `connect-src` das duas front-ends já inclui `NEXT_PUBLIC_API_URL` (`apps/app/proxy.ts:57`, `apps/web/proxy.ts:53`) |
| `NEXT_PUBLIC_API_URL` vazia | o interceptor do cliente lança antes da rede e escreve um aviso no console; o envio engole o erro |
| Peso | na landing, o SDK só entra pelas telas de conta e formulário. Import dinâmico dentro do envio, para não pesar na home |
| Página descarregando | a tela de erro fica aberta; quem sai antes de a requisição terminar perde aquele relato. Aceito |

Um `ChunkLoadError` (deploy novo com a aba aberta) pode impedir também o import do SDK, e esse relato se perde. Aceito neste
corte.

### Firefox e Safari

Entram. `STACK_FRAME` (`errorCollector.ts:28`) só lê `at ...`, e sem o outro formato todo evento de iPhone chegaria sem
frames. A [MDN](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Error/stack) mostra
`função@arquivo:linha:coluna` nos dois motores, sem a mensagem. Testei as expressões em Node com amostras escritas à mão:

| Amostra | Resultado |
|---------|-----------|
| Chrome, com `async` e `?dpl=` | 3 de 3 frames |
| Firefox, com anônima, `async*run` e `foo/bar<` | 4 de 4 |
| Safari, com linha sem `@`, `global code` e `[native code]` | 3 frames, o nativo descartado |
| V8 sem frame legível e mensagem em duas linhas com `joao@https://x.com/y:1:2` | **a mensagem seria lida como frame** |

Por causa do último caso, o formato novo só vale no navegador, e só quando o stack não tem nenhuma linha `at `. O servidor
continua lendo apenas V8.

## Etapa 2: blueprint

### B1. `packages/shared`

**`utils/helpers/errorFrames.ts` (novo).** Recebe de `errorCollector.ts`, sem mudar comportamento, `StackFrame`, `MAX_FRAMES`,
`STACK_FRAME`, `stackFrames` e `errorType`. Parametrizar a leitura por expressão evita duas cópias:

```ts
export function parseFrames(stack: string, pattern: RegExp): StackFrame[];
export function stackFrames(error: unknown): StackFrame[]; // V8, used on the server
export function errorType(error: unknown): string;
```

O navegador importa este módulo sem arrastar o código de envio.

**`utils/helpers/clientErrorReport.ts` (novo).**

```ts
export type ClientErrorReport = Readonly<{
    page: string;
    type: string;
    frames: StackFrame[];
}>;

const V8_FRAME_LINE = /^\s*at /m;
const GECKO_FRAME = /^(?:([^@:]*)@)?(https?:\/\/.+?):(\d+):(\d+)$/;

const reported = new Set<string>();

/**
 * Firefox and Safari stacks carry frames only. A V8 stack starts with the error message,
 * which could look like one of their frames, so it is never read with their format.
 */
function browserFrames(error: unknown): StackFrame[] {
    const stack = error instanceof Error ? (error.stack ?? "") : "";
    return V8_FRAME_LINE.test(stack)
        ? stackFrames(error)
        : parseFrames(stack, GECKO_FRAME);
}

/**
 * `null` when there is nothing to send: this page load already reported the same failure,
 * or the error has a `digest`, which means the server reported it.
 */
export function claimClientErrorReport(error: unknown): ClientErrorReport | null {
    if ((error as { digest?: string } | null)?.digest) {
        return null;
    }
    const report = {
        page: window.location.pathname,
        type: errorType(error),
        frames: browserFrames(error),
    };
    const key = JSON.stringify([report.page, report.type, report.frames.at(-1)]);
    if (reported.has(key)) {
        return null;
    }
    reported.add(key);
    return report;
}
```

Os frames saem do mais antigo para o mais novo, então `at(-1)` é onde o erro nasceu.

**`utils/helpers/errorCollector.ts`.** Uma função nova, com o mesmo `sendEnvelope`:

```ts
export type ClientErrorInput = Readonly<{
    app: Exclude<ErrorApp, "api">;
    page: string;
    type: string;
    frames: StackFrame[];
}>;

export function buildClientErrorEnvelope(input: ClientErrorInput): string;
export async function captureClientError(input: ClientErrorInput): Promise<void>;
```

Diferenças do evento de servidor: `platform: "javascript"`, `transaction` igual à página, tags `app` e `runtime: "browser"`,
sem `method`, `requestId` nem `digest`. `environment` vem do processo da API. **`release` fica de fora**: quem monta o evento é
a API, e o commit dela pode não ser o do front publicado. `runtimeAttributes()` se divide para isso.

Evento de exemplo:

```json
{ "event_id": "…", "timestamp": 1798800000, "platform": "javascript", "level": "error", "environment": "production",
  "transaction": "/pt-br/entities/edit/*", "tags": { "app": "app", "runtime": "browser" },
  "exception": { "values": [{ "type": "TypeError", "stacktrace": { "frames": [
    { "function": "Page", "filename": "/_next/static/chunks/0a-b_.js", "lineno": 1, "colno": 200, "in_app": true } ] } }] } }
```

O `helpers/index.ts` não exporta `errorCollector` hoje. Os módulos novos também são importados pelo caminho.

### B2. `packages/sdk`

`src/actions/client-error/action.ts`, registrada como `clientError` em `src/client/index.ts`:

```ts
export default class ClientErrorActions {
    /** Public: answers without a session and never says whether a collector is set. */
    async report(body: ClientErrorReport): Promise<void> {
        await this.client.request({
            url: "/client-errors",
            method: "POST",
            data: { ...body, app: this.client.config.project },
        });
    }
}
```

O tipo vem de `@repo/shared/utils/helpers/clientErrorReport`, que `@repo/sdk` já tem como dependência. Nenhum contrato existente muda.

### B3. `apps/api`

**Contrato de `POST /client-errors`**, sem guard:

| Situação | Resposta |
|----------|----------|
| Relato válido, enviado, repetido ou acima do teto | 204 sem corpo |
| JSON inválido, campo faltando, `app` fora da lista, mais de 50 frames | 400 `VALIDATION_FAILED` |
| Corpo acima de 32 KiB | 413 `VALIDATION_FAILED` |
| Origem fora da allowlist | 403 `AUTH_FORBIDDEN_ORIGIN` |
| Limite do Arcjet | 429 `AUTH_RATE_LIMITED` |

**`(shared)/validation/client-error.schema.ts` (novo).** Zod com `app: z.enum(["app", "web"])`, `page` e `type` string, `frames` array
de até 50 com `function?`, `filename`, `lineno` e `colno` inteiros não negativos. Chave não declarada é descartada, inclusive o
`in_app` do cliente. `parseClientError(body)` devolve o relato ou `null`. Texto longo não é recusado aqui: a limpeza corta.

**`(shared)/lib/mask-path.ts` (novo).** `maskPath`, `WORD_SEGMENT` e o corte de 200 saem de `csp-violation.ts`, que passa a
importar. Sem mudança de comportamento na rota da CSP.

**`(shared)/lib/client-error.ts` (novo).** `toClientError(report): ClientErrorInput`:

| Campo | Regra |
|-------|-------|
| `page` | texto antes do primeiro `?` ou `#`, depois `maskPath` |
| `type` | casa com `/^[A-Za-z_$][\w$.]{0,63}$/`; senão, `Error` |
| `filename` | `URL.parse(v)?.pathname` a partir de `/_next/static/`, 200 caracteres; sem esse trecho, o frame é descartado |
| `function` | casa com `/^[\w$.<>/* [\]-]{1,120}$/`; senão, omitido |
| `in_app` | sempre `true` |

O corte por `/_next/static/` foi executado com seis URLs: chunk com `?dpl=`, `/app-static/_next/static/…` do modo `single`,
extensão, página com `oobCode`, e-mail antes do trecho e texto que não é URL. Só os chunks sobraram, sem nada antes do trecho.

**`app/(routes)/client-errors/route.ts` (novo).**

```ts
const MAX_BODY_BYTES = 32_768;
const MAX_REPORTS_PER_WINDOW = 20;
const WINDOW_MS = 600_000;

const claimReport = createLogBudget({ maxLines: MAX_REPORTS_PER_WINDOW, windowMs: WINDOW_MS });

/** Public: the page that broke may have no session, and nothing is read or stored. */
export async function POST(req: Request) {
    const parsedBody = await parseRequestJson(req, MAX_BODY_BYTES);
    if (!parsedBody.ok) {
        return parsedBody.response;
    }
    const report = parseClientError(parsedBody.value);
    if (!report) {
        return Response.json({ error: { code: "VALIDATION_FAILED" } }, { status: HTTP_STATUS.BAD_REQUEST });
    }

    const error = toClientError(report);
    const { app, page, type } = error;
    const claim = claimReport(JSON.stringify([app, page, type, error.frames.at(-1)]));
    if (claim === "write") {
        logEvent("request", "client-failed", { app, page, type });
        after(() => captureClientError(error));
    } else if (claim === "exhausted") {
        logEvent("request", "client-failed-limit", { reports: MAX_REPORTS_PER_WINDOW });
    }
    return new Response(null, { status: NO_CONTENT });
}
```

`captureClientError` já sai sem rede quando não há DSN. A linha de log fica mesmo assim: é o rastro de quando só o front tem
coletor. O comentário de `createLogBudget` diz "bounds log volume and memory only" e passa a citar também os envios.

**`proxy.ts`.** A rota não precisa da exceção de `Origin: null` da CSP, porque o SDK usa requisição em modo CORS, com origem real.
Precisa do balde próprio e do teto de linhas por recusa:

```diff
-const CSP_REPORT_SUBJECT = "csp-report";
-const CSP_REFUSAL_REASONS_LIMIT = 5;
+/** Anyone can post to these. Their own buckets keep a noisy page off the anonymous writes. */
+const PUBLIC_REPORT_SUBJECTS = new Map([
+    [CSP_REPORTS_PATH, "csp-report"],
+    ["/client-errors", "client-error"],
+]);
+const REPORT_REFUSAL_LINES_LIMIT = 10;

 // subjectFor
-    return isCspReport(request) ? CSP_REPORT_SUBJECT : await rateLimitSubject(request);
+    return publicReportSubject(request) ?? (await rateLimitSubject(request));

 // logBlocked
-    if (isCspReport(request) && claimCspRefusalLine(reason) !== "write") {
+    const subject = publicReportSubject(request);
+    if (subject && claimReportRefusalLine(`${subject} ${reason}`) !== "write") {
         return;
     }
```

`isCspReportDelivery` continua restrito à CSP.

### B4. `apps/app` e `apps/web`

Nos dois `next.config.ts`:

```ts
env: {
    // Only whether this project has a collector: the DSN itself must not reach the bundle.
    CLIENT_ERROR_REPORTING_ENABLED: String(
        collectorDsnState(process.env.SENTRY_DSN) === "valid"
    ),
},
```

Em cada app, `shared/lib/reportClientError.ts`:

```ts
export function reportClientError(error: unknown): void {
    if (process.env.CLIENT_ERROR_REPORTING_ENABLED !== "true") {
        return;
    }
    const report = claimClientErrorReport(error);
    if (!report) {
        return;
    }
    import("@/shared/lib/client")
        .then(({ apiClient }) => apiClient.clientError.report(report))
        .catch(() => {
            // The error screen is already up; a report that fails has nothing to add to it.
        });
}
```

Chamadas, sempre em efeito, como a documentação do Next recomenda:

```diff
 // global-error.tsx das duas
-const GlobalError = ({ reset }: GlobalErrorProperties) => {
+const GlobalError = ({ error, reset }: GlobalErrorProperties) => {
+    useEffect(() => reportClientError(error), [error]);

 // PageRenderError.tsx
-type PageRenderErrorProps = { readonly reset: () => void };
+type PageRenderErrorProps = { readonly error: unknown; readonly reset: () => void };
+    useEffect(() => reportClientError(error), [error]);

 // os dois error.tsx
-export default function ErrorBoundary(props: { reset: () => void }) {
-    return <PageRenderError reset={props.reset} />;
+export default function ErrorBoundary(props: { error: unknown; reset: () => void }) {
+    return <PageRenderError error={props.error} reset={props.reset} />;
```

O `reportClientError` se repete nos dois apps porque cada um tem o seu `apiClient`. A regra de o que enviar fica só no `@repo/shared`.

`turbo.json`: `"env": ["APP_ZONE_URL", "SENTRY_DSN"]` na task `build`.

### B5. Documentação

| Arquivo | O que passa a ser falso |
|---------|-------------------------|
| `docs/SETUP.md:173-177` | "erro de servidor fica só no stdout". Dizer que o navegador também envia, que o valor é lido no build do front e que trocar exige deploy novo |
| `docs/SECURITY.md` | 112 rotas e 32 sem guard viram 113 e 33; linha de `/client-errors` na tabela; contagem de handlers com `parseRequestJson`; sujeito próprio no limite; "o contador que existe, o de `/csp-reports`, limita só linhas de log" ganha a exceção do teto de envios; subseção curta com o que sai, o que não sai e o fato de o relato ser falsificável |
| `docs/PRE-PRODUCTION.md`, item 11 | "todo erro que chega ao `onRequestError`" ganha a tela quebrada; DSN só no front ou só na API; um evento por falha a cada 10 minutos por instância, então contagem não é número de pessoas; sugerir o limite por chave do próprio coletor, se ele tiver |
| `docs/ROPA.md`, registro 12 | título "de servidor", dados, medidas e lista de arquivos |
| `docs/SUBPROCESSORS.md`, linha 10 | motivo, dados e chamadas; a referência `errorCollector.ts:258` anda com a refatoração |
| `docs/FORKING.md:981` | "Envia erros de servidor" |
| `apps/{api,app,web}/.env.example` | "unhandled server errors". Em `app` e `web`, acrescentar que o build lê o valor |

Sem mudança: `scripts/env-doctor` e `scripts/vercel-provision` (nenhuma variável nova), política de privacidade da landing (não cita
coletor) e o aviso de armazenamento do banner.

### B6. Testes

Todos unitários. Nenhum precisa de emulador.

| Arquivo | O que prova |
|---------|-------------|
| `packages/shared/__tests__/errorCollector.test.ts` | os casos atuais passam sem edição; envelope do navegador sem `value`, `release` nem `requestId`; sem DSN não há `fetch` |
| `packages/shared/__tests__/clientErrorReport.test.ts` (novo) | frames de Chrome, Firefox e Safari; mensagem que imita frame não passa; `digest` dá `null`; mesma falha em outro objeto de erro dá `null`; outra página ou outro frame passa; só o `pathname` vai |
| `packages/sdk/__tests__/clientErrorAction.test.ts` (novo) | URL, método e `app` vindo de `config.project`, mesmo que o corpo traga outro |
| `apps/api/__tests__/clientError.test.ts` (novo) | tabela de limpeza: id, e-mail, query, fragmento, `oobCode` em frame, extensão, tipo e função fora da forma |
| `apps/api/__tests__/clientErrorsRoute.test.ts` (novo) | 204, 400 e 413; repetido envia uma vez; 21 distintos dão 20 envios e um aviso; sem DSN a linha sai e `fetch` não roda; a resposta é igual com e sem DSN; `after` com o mock de `waitlistRoutes.test.ts:23` |
| `apps/api/__tests__/proxyCspReports.test.ts` | os casos atuais continuam verdes; a tabela de balde e de linhas ganha `/client-errors`; `Origin: null` em `/client-errors` continua 403 |
| `apps/app/__tests__/reportClientError.test.ts` (novo) | desligado não importa o cliente nem chama nada; ligado chama uma vez; rejeição não vira erro |
| `apps/app/__tests__/pageRenderErrorReport.test.tsx` (novo) | cada `error.tsx` repassa o `error`, em `StrictMode`, com um envio |
| `apps/{app,web}/__tests__/globalErrorDictionary.test.tsx` | o `global-error` chama o envio com o erro recebido; desligado, o único `fetch` é o do dicionário |
| `apps/app/__tests__/nextConfigImages.test.ts` e `apps/web/__tests__/nextConfigRewrites.test.ts` | DSN válido, vazio e malformado; o valor do DSN não aparece em `nextConfig.env` |

Em `apps/web`, `reportClientError` tem o mesmo corpo; o teste do `global-error` cobre a ligação.

### Ordem de implementação e commits

1. `refactor(shared): read stack frames in a module the browser can import`
2. `feat(shared): describe and send browser errors to the collector`
3. `feat(sdk): report a browser error`
4. `refactor(api): share the path masking`
5. `feat(api): receive browser errors with a ceiling per instance`
6. `feat(app): report render errors from the error screens`
7. `feat(web): report render errors from the global error screen`
8. `chore: hash SENTRY_DSN in the build task`
9. `docs: describe browser error reporting`
10. `docs(features): client-error-reporting`

Os testes vão no commit do que cobrem.

## Critérios de aceite

- [ ] **Tela do painel que quebra no navegador gera um evento**
  Com `SENTRY_DSN` válida na `app` e na `api`, um componente cliente que lança depois da hidratação em `/pt-br/entities/edit/<id>`
  mostra a tela de erro de hoje e gera um evento com `app=app`, `runtime=browser`, página `/pt-br/entities/edit/*` e o tipo
  do erro. O mesmo vale numa página do admin.
- [ ] **Tela de erro global das duas front-ends gera um evento**
  Um erro de renderização que derruba o layout raiz da app ou da landing gera um evento com o app certo. Título, botões, idioma
  e tema continuam iguais aos de hoje nos três idiomas.
- [ ] **Sem coletor, nada sai**
  Num build sem `SENTRY_DSN`, com ela vazia ou malformada, a tela de erro aparece e a aba de rede não mostra chamada a
  `/client-errors`. O console não ganha linha nova.
- [ ] **O DSN não chega ao navegador**
  Com a variável preenchida no build, a busca pela chave pública e pelo host do coletor em `.next/static` das duas front-ends não acha
  nada. A única marca é o booleano já resolvido no código.
- [ ] **Erro que o servidor já enviou não se repete**
  Um Server Component que lança gera só o evento do `onRequestError`. O boundary recebe o erro com `digest` e não chama a API.
- [ ] **Repetição não multiplica eventos**
  StrictMode, novo render e três cliques em "Tentar de novo" com a mesma falha geram uma requisição. Dez recargas geram dez
  requisições com 204 e um evento na mesma instância da API dentro de 10 minutos.
- [ ] **Abuso fica contido sem Arcjet**
  Com 200 relatos distintos numa instância, o coletor recebe 20 eventos e o log tem 20 linhas `client-failed` e uma
  `client-failed-limit`. Corpo acima de 32 KiB recebe 413, e corpo fora do contrato recebe 400 `VALIDATION_FAILED`.
- [ ] **Mensagem, query e identificador não saem**
  Um erro com e-mail na mensagem, lançado em página com `?token=` e id no caminho, gera requisição, log e evento sem nenhum dos
  três valores. Na requisição do navegador o id ainda está em `page`; a API o mascara antes do log e do envio.
- [ ] **API fora do ar não piora a tela**
  Com a API desligada ou respondendo 429, a tela de erro e os dois botões funcionam, e não aparece promessa rejeitada sem
  tratamento no console.

## Verificar no `/test`

Servidor de captura em `127.0.0.1:9999` e `SENTRY_DSN=http://qa-public-key@127.0.0.1:9999/1`, como em `observability-logging`. Builds de
produção da `app` e da `web`, porque o indicador é do build e o `next dev` cobre a tela com o overlay. Sonda temporária, a remover
no fim, num componente cliente:

```tsx
if (typeof window !== "undefined" && Date.now() > 0) throw new TypeError("sonda qa@example.com");
```

1. O erro da sonda chega ao boundary **sem** `digest` nos três lugares: página comum, página do admin e layout raiz.
2. O indicador é embutido pelo Turbopack no cliente, e a busca pelo DSN em `.next/static` não acha nada.
3. Sonda num Server Component: um evento, do servidor, e nenhuma chamada a `/client-errors`.
4. Componente cliente que lança no SSR e no navegador: contar os eventos. O plano espera dois, com `runtime` só no segundo.
5. Envio real entre origens: preflight 204, `POST` 204, `Origin` presente e sem violação de CSP no painel, que bloqueia.
6. Frames reais do Chromium: nomes de chunk do Turbopack passam pela regra de `filename`, inclusive com `%5B`.
7. Firefox e Safari: o ambiente só tem Chromium. Sem outro motor, fica como não verificado; o unitário usa o formato da MDN.
8. Peso da home da landing com o coletor ligado: comparar o JS carregado antes e depois. O SDK não pode aparecer na carga inicial.
9. Tela de erro em claro, escuro e 390 px nos três idiomas, só para confirmar que nada mudou.

`/impeccable audit` não se aplica: nenhum componente visual é novo ou muda de aparência.

## Riscos

| Risco | Tratamento |
|-------|------------|
| Atacante ocupa as 20 vagas de uma instância | erros reais somem ali por até 10 minutos; `client-failed-limit` avisa |
| Várias instâncias na Vercel | teto e deduplicação são por instância, como na CSP |
| Fork que injeta `SENTRY_DSN` só ao iniciar o processo, sem ela no build | o navegador não envia; `SETUP.md` diz que o valor é lido no build |
| Opção `env` do Next marcada como "legacy" | o teste do `next.config` e o item 2 do `/test` acusam se ela sair numa atualização |
| Stack minificado, sem source map | limitação já registrada no item 11 do `PRE-PRODUCTION.md` |

Reverter é desfazer os commits: não há dado gravado nem migração.

## Decisões tomadas

| # | Decisão | Alternativa descartada | Regra | Produto |
|---|---------|------------------------|-------|---------|
| D1 | Envio pela `apps/api` | direto ao DSN, que o exporia no bundle | `spec` | não |
| D2 | Os dois `error.tsx` da app entram, com o envio no `PageRenderError` | só `global-error`, que não pega a tela do painel | `spec` | sim |
| D3 | `apps/api/app/global-error.tsx` fica fora | incluir por simetria; nenhuma página o renderiza | `least_impact` | não |
| D4 | Booleano derivado de `SENTRY_DSN` no build, e `SENTRY_DSN` em `turbo.json` | variável nova; marcador no HTML, que some com o layout | `spec` | não |
| D5 | Erro com `digest` não é enviado | enviar e agrupar no coletor, com dois eventos por falha | `least_impact` | não |
| D6 | `Set` em memória no navegador e uma vez por falha a cada 10 minutos na API, sem `sessionStorage` | `sessionStorage`, com mais um caminho de falha e um item no aviso de armazenamento | `least_impact` | não |
| D7 | Mensagem nunca sai do navegador; página com ids mascarados | mandar a mensagem para facilitar o diagnóstico; manter o id, como faz o servidor | `repo_pattern` | sim |
| D8 | Orçamento padrão do Arcjet com sujeito próprio | orçamento estrito, dividido com o login no mesmo IP | `repo_pattern` | não |
| D9 | Teto de 20 falhas distintas por 10 minutos e instância | 50, como na CSP; aqui cada vaga gasta cota do coletor | `least_impact` | não |
| D10 | Formato de stack de Firefox e Safari entra, só no navegador | só V8, com eventos de iPhone sem frames | `least_impact` | não |
| D11 | Linha `client-failed` no log mesmo sem coletor na API | silêncio, que esconderia a configuração parcial | `repo_pattern` | não |
| D12 | SDK por import dinâmico | import estático, que põe o SDK no bundle da home da landing | `least_impact` | não |
| D13 | Evento sem `release` | o commit da API, que pode não ser o do front | `least_impact` | não |

## Perguntas em aberto

Nenhuma bloqueia. D2 e D7 são as de produto, para revisão depois do ciclo.

## Referências não lidas

Nenhuma. O guia do Sentry citado na spec não foi reaberto; a nota de pesquisa já traz o trecho usado.

## Pendências de infraestrutura do fork

- `SENTRY_DSN` nos três projetos da Vercel, disponível também no build de `app` e `web`, e deploy novo dos dois.
- `NEXT_PUBLIC_API_URL` na landing e no painel, com as duas origens em `CORS_ORIGIN`. Já eram obrigatórias.
- `ARCJET_KEY` na API, para haver limite por IP.

## Sugestões fora do escopo

- **Source maps do front no coletor.** O core não envia; o item 11 do `PRE-PRODUCTION.md` cita como opcional. Os eventos do
  navegador apontam para chunk minificado, então o ganho agora é maior.
- **Caminho com id nos erros de servidor.** `requestErrorReporter.ts:22` mantém o id, inclusive o de um perfil em
  `/admin/users/edit/<id>`. Com `maskPath` pronto, dá para alinhar, mas perde-se o id que ajuda no suporte.
