# Análise e blueprint: receber os relatos da política de segurança do navegador

- **Spec de origem:** [`csp-violation-reports`](../../../../specs/features/csp-violation-reports.md), aprovada no board.
- **Branch:** `feat/csp-violation-reports`.
- **Rodada:** modo board, sem ninguém para responder. As decisões estão no fim, com a alternativa descartada.

## O que mudou ao conferir a spec

O diagnóstico da spec vale. Várias linhas andaram desde 2026-12-24:

| Citação da spec | Hoje | Situação |
|-----------------|------|----------|
| `apps/web/proxy.ts:69` (`REPORT_ONLY`) | `:68` | andou 1 |
| `packages/security/middleware.ts:165-190` | `:165-185` | mesmo trecho |
| `packages/shared/utils/helpers/log.ts` | escopo `security` em `:19`, troca de quebra de linha em `:31-35` | confere |
| `parse-request-json.ts:34-51` | `:34-54` | confere |
| `apps/api/proxy.ts:143` | `rateLimitBudgetFor`, `:144-156` | confere |
| `apps/api/proxy.ts:257` | `logBlocked` na recusa por limite, `:269` | andou 12 |
| `cors.ts:12-20` | `ALLOWED_HEADERS`, `:13-19` | confere |
| `apps/web/app/[locale]/layout.tsx:41` | `AnalyticsProvider`, `:48-65` | andou; entrou em `7c8ff7cc`, de 2026-09-16 |
| `apps/app/proxy.ts:59-77` | listas em `:28-35` e uso em `:62-89` | andou |
| `securityPolicySources.test.ts:91-104` | igual | confere: o teste ainda diz que a landing não monta analítica |
| `docs/PRE-PRODUCTION.md:1258-1264` | item 10, `:1460-1466` | andou cerca de 200 linhas |
| `api-hardening/develop/handoff.md:227-233` | igual | confere: contagem do console, em desenvolvimento |

Quatro pontos que a spec não traz e que mudam o desenho:

1. **O formato antigo deve chegar com `Origin: null`.** As duas front-ends mandam `Referrer-Policy: no-referrer`
   (`packages/security/__tests__/csp.test.ts`, "still sends the non-CSP headers"). A MDN diz que, com essa política, um
   `POST` fora do modo `cors` leva `Origin: null`
   ([Referrer-Policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Referrer-Policy#effect_on_the_origin_header)).
   `isOriginAllowed("null", …)` é falso (`cors.ts:49-54`), então a API responderia 403 e gravaria um `blocked` por relato.
   Que o `report-uri` use um modo diferente de `cors` é hipótese: a especificação não pôde ser aberta nesta sessão.
2. **Sem `Origin` também há uma recusa.** `isUnprovenCookieWrite` (`cookie-write-origin.ts:12-20`) devolve 403 quando o
   `POST` traz o cookie `access-token` e não traz `Origin`.
3. **O nosecone já conhece `reportUri` e `reportTo`** (`nosecone/index.d.ts:35-36`), mas não o cabeçalho
   `Reporting-Endpoints`. Sem ele o `report-to` não tem destino.
4. **O painel lista as origens do GA com `startsWith("G-")` sem `trim`** (`apps/app/proxy.ts:38-40`), e a analítica
   apara o valor antes (`packages/analytics/keys.ts:7-13`). Um id com espaço na frente monta a tag e fica fora da
   política. A função compartilhada da seção B2 corrige isso.

Correção também na documentação: `docs/SECURITY.md` afirma "Nunca há contador em memória". O teto de log desta tarefa é um
contador em memória. Ele limita linhas de log por instância e não protege rota nenhuma; o texto precisa dizer isso.

## Etapa 1: análise

### Objetivo

Quando o navegador de um visitante acusa violação da CSP na landing ou no painel, a API grava uma linha de log com a
diretiva, a origem barrada e a página. A landing passa a bloquear quando o fork define uma variável.

### Escopo

Entra o corte da spec inteiro. Fica fora, por decisão dela: painel de violações, `nonce`, serviço externo, relatos da
própria API e erros de JavaScript (`client-error-reporting`). As violações não vão ao coletor de erros.

### Impacto por área

| Área | Impacto |
|------|---------|
| `packages/security` | `csp-report.ts` novo (caminho e URL do destino); opção `reportUrl` em `applySecurityHeaders` |
| `packages/analytics` | `policy-sources.ts` novo: as origens que a medição carrega, para os dois proxies |
| `apps/api` | rota `POST /csp-reports`, validação, normalização, teto de log, exceção de origem no proxy |
| `apps/app` | destino no proxy; origens da analítica vêm do pacote |
| `apps/web` | destino, chave de bloqueio e origens da analítica |
| `scripts/` | variável nova em `env-doctor/rules.mjs` e `vercel-provision` |
| Docs | `PRE-PRODUCTION`, `SECURITY`, `SETUP`, `FORKING`, `ROPA`, `delivery/02` |

N/A: Firestore, SDK (quem envia é o navegador), i18n (nenhum texto nem `error.code` novo), hooks, formulários, tabela,
impersonação, plano, `NEXT_PUBLIC_PRODUCT_MODE`.

`NEXT_PUBLIC_APP_LAYOUT=single`: os caminhos do painel saem com os cabeçalhos do app
(`apps/web/proxy.ts:130-134`), e a página tem a origem do domínio público, que já precisa estar em `CORS_ORIGIN`. A
variável da landing não afeta esses caminhos.

### Segurança e dados pessoais

A rota é pública por natureza: o navegador não manda credencial. Ela não lê nem escreve dado do produto, então dispensa
guard, como `/waitlist` e `/contact`. O que ela protege é o log.

**Onde os tokens viajam.** Todas as rotas com token o levam na query:

| Página | Onde |
|--------|------|
| `/invite?token=` | `apps/api/(shared)/lib/organization-invitation.ts:54` |
| `/email-preferences/unsubscribe?token=` | `lifecycle-email-delivery.ts:26` |
| `/waitlist/leave?token=` | `waitlist-confirmation.ts:63` |
| `/reset-password?oobCode=`, `/verify-email?oobCode=`, `/sign-in/email-link?oobCode=` | `packages/auth/client.ts:217` e links do Firebase |

No caminho há identificadores: `/entities/edit/[id]`, `/admin/announcements/edit/[id]` e `/admin/users/edit/[id]`, este
último o id de uma pessoa. Um fork também pode criar rota com token no caminho. Por isso a página sai sem query, sem
fragmento e com todo segmento que não parece palavra trocado por `*`.

**Limites que a documentação precisa declarar:** o relato é falsificável; um slug com nome de pessoa
(`/clientes/joao-silva`) passa pela máscara; e o IP continua no log de requisição da plataforma, como em toda rota.

### Como a API trata cada chegada hoje e depois

| Chegada | Hoje | Depois, só em `/csp-reports` |
|---------|------|-----------------------------------|
| Preflight com origem da allowlist | 204 com `Content-Type` liberado | igual |
| `POST` com origem da allowlist | passa | igual |
| `POST` com `Origin: null` | 403 e uma linha | tratado como origem ausente: passa, sem `Access-Control-Allow-Origin` |
| `POST` sem `Origin`, sem cookie | passa | igual |
| `POST` sem `Origin`, com cookie `access-token` | 403 e uma linha | passa: a rota ignora a sessão |
| Origem fora da allowlist | 403 e uma linha por recusa | 403 e no máximo uma linha por motivo a cada 10 min |
| Acima do limite do Arcjet | 429 e uma linha por recusa | 429 e no máximo uma linha por motivo a cada 10 min |

Não há checagem de bot na API: o `secure()` com `detectBot` só roda nos proxies de `app` e `web`. O Shield está em
`DRY_RUN` (`packages/security/index.ts:28`). Se um fork o puser em `LIVE`, um relato que cite um ataque pode ser recusado
com 429, e a linha limitada mostra isso.

## Etapa 2: blueprint

### B1. `packages/security`

`packages/security/csp-report.ts` (novo):

```ts
/** Path of the route in the API that receives the reports. */
export const CSP_REPORTS_PATH = "/csp-reports";

const TRAILING_SLASHES = /\/+$/;
// The URL goes verbatim into two headers, where a quote, `;` or `,` would open a value of its own.
const PLAIN_URL = /^https?:\/\/[\w.:[\]/%~-]+$/;

export function cspReportUrl(apiUrl: string | undefined): string | undefined {
    const base = apiUrl?.trim().replace(TRAILING_SLASHES, "");
    return base && PLAIN_URL.test(base) ? `${base}${CSP_REPORTS_PATH}` : undefined;
}
```

`packages/security/middleware.ts`, em `applySecurityHeaders`:

```diff
+const REPORTING_ENDPOINTS_HEADER = "reporting-endpoints";
+/** Never "default": browsers also send deprecation and crash reports to that name. */
+const CSP_ENDPOINT_NAME = "csp-endpoint";

 export type ApplySecurityHeadersFlags = {
     reportOnly?: boolean;
     noIndex?: boolean;
+    /** Where browsers send CSP violations. Absent, no destination is announced. */
+    reportUrl?: string;
 };

     for (const [name, value] of headers.entries()) {
-        const headerName =
-            reportOnly && name === CSP_HEADER ? CSP_REPORT_ONLY_HEADER : name;
-        response.headers.set(headerName, value);
+        if (name === CSP_HEADER) {
+            response.headers.set(
+                reportOnly ? CSP_REPORT_ONLY_HEADER : CSP_HEADER,
+                reportUrl
+                    ? `${value} report-uri ${reportUrl}; report-to ${CSP_ENDPOINT_NAME};`
+                    : value
+            );
+            continue;
+        }
+        response.headers.set(name, value);
     }
+    if (reportUrl) {
+        response.headers.set(REPORTING_ENDPOINTS_HEADER, `${CSP_ENDPOINT_NAME}="${reportUrl}"`);
+    }
```

O valor do nosecone já termina em `;` (`createContentSecurityPolicy`, `nosecone/index.js`). A API não passa `reportUrl` e
continua com os mesmos cabeçalhos.

Resposta esperada na landing com `NEXT_PUBLIC_API_URL=https://api.example.com`:

```http
Reporting-Endpoints: csp-endpoint="https://api.example.com/csp-reports"
Content-Security-Policy-Report-Only: default-src 'self'; …; report-uri https://api.example.com/csp-reports; report-to csp-endpoint;
```

### B2. `packages/analytics`

`keys.ts` passa a exportar a regra que hoje está dentro do `preprocess`, sem mudar o comportamento:

```ts
export const toGaMeasurementId = (value: unknown): string | undefined => {
    const id = typeof value === "string" ? value.trim() : "";
    return id.startsWith("G-") ? id : undefined;
};
```

`packages/analytics/policy-sources.ts` (novo), com as constantes que saem de `apps/app/proxy.ts:28-35`:

```ts
export function analyticsPolicySources(measurementId: string | undefined): {
    scriptSrc: string[];
    connectSrc: string[];
    imgSrc: string[];
} {
    const isGoogleOn = Boolean(toGaMeasurementId(measurementId));
    const isDevelopment = process.env.NODE_ENV === "development";
    return {
        scriptSrc: [
            ...(isGoogleOn ? [TAG_MANAGER_ORIGIN] : []),
            ...(isDevelopment ? [VERCEL_SCRIPTS_ORIGIN] : []),
        ],
        connectSrc: isGoogleOn ? GOOGLE_ANALYTICS_ORIGINS : [],
        imgSrc: isGoogleOn ? [TAG_MANAGER_ORIGIN] : [],
    };
}
```

O módulo não importa React nem `server-only`, então o proxy pode usá-lo. `@repo/analytics` já é dependência de `app` e
`web`. Confira que os imports de `keys.ts` (`createEnv`, `zod`) não trazem efeito colateral ao proxy; ele já os carrega por
`@/env`.

**Outras origens da landing**, conferidas no código:

| Recurso | Origem | Situação |
|---------|--------|----------|
| Avatar do Google e avatar enviado em produção | `lh3.googleusercontent.com`, `storage.googleapis.com` | já em `ACCOUNT_AVATAR_ORIGINS` (`apps/web/proxy.ts:28-31`) |
| Logo da marca | origem da URL | já coberta |
| Vercel Analytics em produção | `/_vercel/insights/script.js`, mesma origem | coberta por `'self'` |
| Vercel Analytics em desenvolvimento | `va.vercel-scripts.com` | faltava; entra pela função compartilhada |
| Avatar enviado no emulador do Storage | `http://127.0.0.1:9199` | falta, só em desenvolvimento; é a violação de `landing-session-awareness/test/report.md:149-152`. Fora do corte, vira sugestão |
| Imagens, scripts e blog da landing | mesma origem | nenhum recurso externo em `apps/web/app`, `shared` e `content` |

### B3. `apps/api`

#### Contrato

`POST /csp-reports`, sem guard. O formato é decidido pelo corpo. O `Content-Type` não é conferido.

```json
{ "csp-report": { "document-uri": "https://example.com/pt-br/invite?token=abc", "referrer": "", "blocked-uri": "https://img.example.net/a.png", "effective-directive": "img-src", "disposition": "report" } }
```

```json
[{ "type": "csp-violation", "url": "https://example.com/pt-br", "age": 12, "body": { "documentURL": "https://example.com/pt-br", "blockedURL": "https://img.example.net/a.png", "effectiveDirective": "img-src", "disposition": "report", "sourceFile": null, "sample": "" } }]
```

O objeto do segundo formato também vale fora de array.

| Situação | Resposta |
|----------|----------|
| JSON com relato reconhecido, gravado, repetido ou descartado | 204 sem corpo |
| Array, inclusive vazio ou com itens de outro tipo | 204; os itens não reconhecidos são ignorados |
| JSON válido que não é relato (`{}`, `"x"`, `null`) | 400 `VALIDATION_FAILED` |
| JSON inválido ou corpo ausente | 400 `VALIDATION_FAILED` |
| Corpo acima de 100 KiB | 413 `VALIDATION_FAILED`, com `connection: close` |
| Origem fora da allowlist | 403 `AUTH_FORBIDDEN_ORIGIN` |
| Limite do Arcjet | 429 `AUTH_RATE_LIMITED` |
| Outro método | 405 do Next, como em `/waitlist` |

Linha gravada:

```
[security] csp-violation directive=img-src blocked=https://img.example.net page=https://example.com/pt-br/invite disposition=report
```

#### Arquivos

`apps/api/(shared)/validation/csp-report.schema.ts`: dois esquemas Zod (formato antigo e novo) e

```ts
export type RawCspReport = {
    page: string;
    directive: string;
    blocked: string;
    source: string;
    disposition: string;
};
/** `null` when the body is not a report in either format. */
export function parseCspReports(body: unknown): RawCspReport[] | null;
```

- Array: `slice(0, MAX_REPORTS_PER_REQUEST)`, com 100, e `safeParse` item a item; o que falha é ignorado.
- Objeto: `safeParse` no antigo, depois no novo; falhou nos dois, `null`.
- `effective-directive` ausente cai em `violated-directive`, primeira palavra. A MDN trata o segundo como nome histórico do
  primeiro ([report-uri](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/report-uri)).
- `referrer`, `script-sample`/`sample`, `original-policy`, `user_agent` e linha/coluna não entram no esquema, então não
  saem do parse.
- `blocked` e `source` aceitam `null` e ausência, que viram `""`.

`apps/api/(shared)/lib/csp-violation.ts`: transforma o relato cru no que pode ir ao log.

```ts
export type CspViolation = {
    directive: string;
    blocked: string;
    pageOrigin: string;
    pagePath: string;
    disposition: "enforce" | "report";
};
/** `null` for what must not be logged: extensions, unknown directives, pages of other sites. */
export function toCspViolation(report: RawCspReport, allowedOrigins: string[]): CspViolation | null;
```

| Campo | Regra |
|-------|-------|
| Extensão | `/^(?:[a-z-]*extension\|webkit-masked-url)(?::\|$)/i` em `blocked` **ou** `source` descarta. Cobre `chrome-`, `moz-`, `safari-` e `safari-web-extension`, com ou sem `://`, e a URL mascarada do Safari |
| `directive` | lista fechada das diretivas da CSP (`default-src`, `script-src[-elem\|-attr]`, `style-src[-elem\|-attr]`, `img-src`, `font-src`, `connect-src`, `media-src`, `object-src`, `frame-src`, `child-src`, `worker-src`, `manifest-src`, `base-uri`, `form-action`, `frame-ancestors`); fora dela, descarta |
| `blocked` | palavra conhecida (`inline`, `eval`, `wasm-eval`, `self`, `data`, `blob`, `filesystem`, `about`) sai igual; `http`, `https`, `ws` e `wss` viram `new URL(v).origin`; `data:…`, `blob:…` e `filesystem:…` viram só o nome do esquema; o resto, `""` inclusive, vira `other`. Corte em 200 caracteres |
| Página | só `http(s)` com `origin` na allowlist de `CORS_ORIGIN`; senão, descarta. `origin` já elimina `usuario:senha@` |
| Caminho | cada segmento que não casa com `/^(?:[a-z]{1,24}\|\d{1,4})(?:-(?:[a-z]{1,24}\|\d{1,4}))*$/` vira `*`. Corte em 200 caracteres |
| `disposition` | `enforce` fica; qualquer outro valor é `report`. A MDN documenta `report` no formato antigo e `reporting` no novo ([CSPViolationReport](https://developer.mozilla.org/en-US/docs/Web/API/CSPViolationReport)) |

As regras de máscara, esquema e extensão foram executadas em Node 22 nesta análise:

| Entrada | Saída |
|---------|-------|
| `https://user:pw@example.com/pt-br/invite?token=abc#x` | `https://example.com/pt-br/invite` |
| `/en/entities/edit/Ab3kLmN0pQrStUvWxYz1` | `/en/entities/edit/*` |
| `/pt-br/blog/como-criar-mvp-em-2026` | igual |
| UUID, hexadecimal de 32, e-mail, telefone de 13 dígitos | `*` |
| `https://u:p@cdn.example.net:8443/a?tok=1` em `blocked` | `https://cdn.example.net:8443` |

`apps/api/(shared)/lib/log-budget.ts`: um fator para o teto, usado pela rota e pelo proxy.

```ts
export type LogClaim = "write" | "skip" | "exhausted";

/**
 * One line per distinct key and a ceiling of lines per window, counted in this process. It
 * bounds log volume and memory only; it does not limit requests.
 */
export function createLogBudget({ maxLines, windowMs }: { maxLines: number; windowMs: number }) {
    let windowStartedAt = Date.now();
    let isExhausted = false;
    const written = new Set<string>();

    return (key: string): LogClaim => {
        const now = Date.now();
        if (now - windowStartedAt >= windowMs) {
            windowStartedAt = now;
            isExhausted = false;
            written.clear();
        }
        if (written.has(key) || isExhausted) {
            return "skip";
        }
        if (written.size >= maxLines) {
            isExhausted = true;
            return "exhausted";
        }
        written.add(key);
        return "write";
    };
}
```

A memória fica limitada a `maxLines` chaves, e cada parte da chave tem lista fechada ou corte de tamanho.

`apps/api/app/(routes)/csp-reports/route.ts`:

```ts
const NO_CONTENT = 204;
const MAX_LINES_PER_WINDOW = 50;
const WINDOW_MS = 600_000;

const allowedOrigins = resolveAllowedOrigins(env.CORS_ORIGIN, process.env.NODE_ENV === "production");
const claimLine = createLogBudget({ maxLines: MAX_LINES_PER_WINDOW, windowMs: WINDOW_MS });

function record({ directive, blocked, pageOrigin, pagePath, disposition }: CspViolation): void {
    const claim = claimLine([disposition, directive, blocked, pageOrigin].join(" "));
    if (claim === "write") {
        logEvent("security", "csp-violation", {
            directive, blocked, page: `${pageOrigin}${pagePath}`, disposition,
        });
    } else if (claim === "exhausted") {
        logEvent("security", "csp-violation-limit", { lines: MAX_LINES_PER_WINDOW });
    }
}

export async function POST(req: Request) {
    const parsedBody = await parseRequestJson(req);
    if (!parsedBody.ok) {
        return parsedBody.response;
    }
    const reports = parseCspReports(parsedBody.value);
    if (!reports) {
        return Response.json({ error: { code: "VALIDATION_FAILED" } }, { status: HTTP_STATUS.BAD_REQUEST });
    }
    for (const report of reports) {
        const violation = toCspViolation(report, allowedOrigins);
        if (violation) {
            record(violation);
        }
    }
    return new Response(null, { status: NO_CONTENT });
}
```

O agrupamento usa disposição, diretiva, origem barrada e app (origem da página). O caminho fica fora da chave: uma origem
esquecida em 200 artigos do blog gera uma linha, que cita a primeira página, em vez de esgotar o teto e esconder a segunda
origem.

#### Proxy

```diff
+const CSP_REPORT_SUBJECT = "csp-report";
+const CSP_REFUSAL_REASONS_LIMIT = 5;
+const CSP_REFUSAL_WINDOW_MS = 600_000;
+const claimCspRefusalLine = createLogBudget({
+    maxLines: CSP_REFUSAL_REASONS_LIMIT,
+    windowMs: CSP_REFUSAL_WINDOW_MS,
+});
+
+const isCspReport = (request: NextRequest): boolean =>
+    request.nextUrl.pathname === CSP_REPORTS_PATH;
+
+/**
+ * Our pages send `Referrer-Policy: no-referrer`, so a report outside CORS mode arrives with
+ * the literal "null". The route reads no session, so there it counts as an absent origin.
+ */
+function readOrigin(request: NextRequest): string | null {
+    const origin = request.headers.get("origin");
+    const isOpaqueReport =
+        origin === "null" && request.method === "POST" && isCspReport(request);
+    return isOpaqueReport ? null : origin;
+}

 function logBlocked(reason, request, requestId): void {
+    // Anyone can post here: a line per refusal would trade one flood of lines for another.
+    if (isCspReport(request) && claimCspRefusalLine(reason) !== "write") {
+        return;
+    }
     logEvent("security", "blocked", { … });
 }

-    const origin = request.headers.get("origin");
+    const origin = readOrigin(request);
…
-    if (isUnprovenCookieWrite(request)) {
+    if (!isCspReport(request) && isUnprovenCookieWrite(request)) {
…
-            subject: budget === "standard" ? await rateLimitSubject(request) : undefined,
+            subject: await subjectFor(request, budget),
```

`subjectFor` devolve `CSP_REPORT_SUBJECT` nesta rota, `rateLimitSubject(request)` no resto do orçamento padrão e
`undefined` no estrito. Com sujeito próprio, uma página barulhenta não gasta o balde `anonymous` do IP, que é o das
escritas sem login. O limite continua sendo o padrão, 60 por minuto por endereço.

### B4. `apps/app/proxy.ts`

- Saem `TAG_MANAGER_ORIGIN`, `GOOGLE_ANALYTICS_ORIGINS`, `VERCEL_SCRIPTS_ORIGIN`, `isDevelopment` e `isAnalyticsEnabled`;
  entra `const analytics = analyticsPolicySources(env.NEXT_PUBLIC_GA_MEASUREMENT_ID)`, espalhado em `scriptSrc`,
  `connectSrc` e `imgSrc`.
- As duas chamadas de `applySecurityHeaders` recebem a mesma constante:

```ts
const securityFlags = {
    noIndex: true,
    reportUrl: cspReportUrl(env.NEXT_PUBLIC_API_URL),
};
```

### B5. `apps/web`

`env.ts`: `NEXT_PUBLIC_GA_MEASUREMENT_ID: z.string().optional()` em `client` e, em `server`:

```ts
// "true" makes the browser block what the landing's policy forbids. Anything else, empty
// included, only reports it.
CSP_ENFORCEMENT_ENABLED: z.string().optional(),
```

As duas com `|| undefined` no `runtimeEnv`.

`proxy.ts`:

```diff
-const REPORT_ONLY = true;
+const securityFlags = {
+    reportOnly: env.CSP_ENFORCEMENT_ENABLED?.trim().toLowerCase() !== "true",
+    reportUrl: cspReportUrl(env.NEXT_PUBLIC_API_URL),
+};
```

As três chamadas passam `securityFlags`. O comentário acima da constante troca "surfaces the real origins in the console"
por "in the API log". `scriptSrc`, `connectSrc` e `imgSrc` recebem `analyticsPolicySources(...)`.

`CSP_ENFORCEMENT_ENABLED` é lida pelo processo quando o proxy carrega. Não é `NEXT_PUBLIC_`, então o build não a embute.
Na Vercel, trocar o valor ainda pede um deploy novo. `NEXT_PUBLIC_API_URL` é embutida no build, como hoje.

`.env.example`: bloco novo com `CSP_ENFORCEMENT_ENABLED=""`, dizendo o que liga e apontando o item 10 do
`PRE-PRODUCTION.md`.

### B6. Ferramentas de ambiente

| Arquivo | Mudança |
|---------|---------|
| `scripts/env-doctor/rules.mjs` | `CSP_ENFORCEMENT_ENABLED: { apps: ["web"] }`; sem isso o `rules.test.mjs` falha |
| `scripts/vercel-provision/variables.mjs` | nome em `READABLE`, porque não é segredo |
| `scripts/vercel-provision/.env.example` | `CSP_ENFORCEMENT_ENABLED=""` em "Protection, error reporting and analytics" |
| `turbo.json` | nada: `build.env` só lista o que muda a saída do build, e esta variável não muda |
| `apps/e2e/support/stackEnv.ts` | nada: o valor vem vazio do `.env.example`, e a suíte segue em observação |
| `scripts/production-smoke/checks.mjs` | nada: já aceita os dois modos na landing |

### B7. Documentação

- **`docs/PRE-PRODUCTION.md`, item 10**, reescrito. Sai a frase das zero violações. Conteúdo:
  1. Pré-requisitos: `NEXT_PUBLIC_API_URL` na `web` e a origem da landing em `CORS_ORIGIN`.
  2. Ler: no log da API, filtrar `csp-violation`; o que significam `directive`, `blocked`, `page` e `disposition`. Uma linha
     por combinação a cada 10 minutos por instância, então número de linhas não é número de violações.
     `csp-violation-limit` quer dizer que houve mais do que coube.
  3. Prova de que o canal funciona, antes de confiar no silêncio: abrir a landing publicada, rodar
     `new Image().src = "https://example.org/x.png"` no console e achar a linha.
  4. Decidir: conferir quem é dono da origem antes de incluí-la na política. O relato pode ser falso.
  5. Virar a chave quando sete dias de tráfego real, com consentimento de analítica aceito em parte das visitas, passarem sem
     origem legítima nova. Definir `CSP_ENFORCEMENT_ENABLED="true"` na `web`, fazer deploy e percorrer home, preços,
     contato, cadastro, login e blog.
  6. Voltar atrás: esvaziar a variável e fazer deploy.
- **`docs/SECURITY.md`**: `/csp-reports` na tabela de rotas sem guard (`:24-37`), com o total de handlers refeito; linha da
  `apps/web` na tabela de cabeçalhos; subseção "Relatos de violação" com destino, formatos,
  o que fica fora do log, máscara, teto e o fato de o relato ser falsificável; exceção de `Origin` na tabela de CORS;
  sujeito próprio na seção de limite; "Nunca há contador em memória" passa a valer para o limite de requisições, com o teto de
  log citado; a contagem "38 handlers" deve ser refeita (hoje são 49 arquivos em `apps/api/app` que chamam `parseRequestJson`, antes desta rota).
- **`docs/SETUP.md`**: a variável, junto da seção do Arcjet, e a nota de que o `.env.example` da web traz
  `NEXT_PUBLIC_API_URL` vazia, então a landing local não anuncia destino até ela ser preenchida.
- **`docs/FORKING.md`**: linha na tabela de variáveis da seção 8; na regra "Origem externa nova", dizer que o log acusa a que
  faltou.
- **`docs/ROPA.md`**, registro 2, observações: o log de violação guarda diretiva, origem barrada e página sem query nem
  identificadores, e não guarda IP.
- **`docs/delivery/02-infra-hardening.md`**, 2.18: citar a variável ao lado do ponteiro para o item 10.

O `CHANGELOG.md` recebe a linha da entrega no `/spec --close`. Texto para "quem atualiza o fork": a landing passa a relatar
violações à API; a variável é opcional e vazia nada bloqueia; quem acrescentou origens de analítica à mão em
`apps/app/proxy.ts` resolve o conflito em `packages/analytics/policy-sources.ts`.

### B8. Testes

Todos unitários. Nenhum precisa de emulador.

| Arquivo | O que prova |
|---------|-------------|
| `packages/security/__tests__/csp.test.ts` | com `reportUrl`, os dois modos trazem `report-uri`, `report-to` e `Reporting-Endpoints` com o mesmo nome; sem ela, nenhum dos três e a política igual à de antes; a política da API não muda |
| `packages/security/__tests__/cspReport.test.ts` (novo) | `cspReportUrl`: ausente, `""`, só espaços, barra no fim, sem esquema, com `;`, vírgula, aspas ou credencial |
| `packages/analytics/__tests__/policySources.test.ts` (novo) | sem id, `UA-…`, `G-…`, `" G-… "`; origem da Vercel só em `development` |
| `apps/api/__tests__/cspViolation.test.ts` (novo) | tabela de normalização: tokens das seis páginas, id no caminho, credencial na URL, `blocked` com query, `data:`, `blob:`, `inline`, `eval`, vazio; extensões em `blocked` e em `source`; diretiva desconhecida; página de outro site; `reporting` vira `report` |
| `apps/api/__tests__/logBudget.test.ts` (novo) | repetição, teto, um só `exhausted` por janela, janela nova (`vi.useFakeTimers`) |
| `apps/api/__tests__/cspReportsRoute.test.ts` (novo) | os dois formatos, objeto único e lote; lote misto; 204, 400 e 413; 51 combinações dão 50 linhas mais um aviso; a linha inteira não contém `token`, `sample`, `referrer` nem `user_agent` do relato; `parseRequestJson` real, `logEvent` observado por `console.warn` |
| `apps/api/__tests__/proxyCspReports.test.ts` (novo) | `null` passa sem `Access-Control-Allow-Origin`; o mesmo `null` em `/contact` continua 403; ausente com cookie passa aqui e é 403 fora; preflight de origem permitida libera `Content-Type`; origem estranha é 403; 100 recusas por limite dão uma linha, e em outra rota dão 100; orçamento `standard` com sujeito `csp-report`; `CSP_REPORTS_PATH` aponta para uma rota que existe em disco |
| `apps/app/__tests__/securityHeaders.test.ts` | página, redirect e `/api/*` anunciam o destino |
| `apps/app/__tests__/securityPolicySources.test.ts` | casos atuais continuam verdes sem edição; sem URL da API não há destino |
| `apps/web/__tests__/securityHeaders.test.ts` | variável ausente, `""`, `"false"` e `"1"` observam; `"true"` e `" TRUE "` bloqueiam; destino presente nos dois modos e nas três saídas do proxy |
| `apps/web/__tests__/securityPolicySources.test.ts` | o caso "carries no analytics origin at all" vira "sem id, nenhuma origem"; com id, as mesmas do painel; sem URL da API, sem destino |
| `scripts/env-doctor/__tests__/rules.test.mjs` | já cobra a variável; sem edição |

### Ordem de implementação e commits

1. `packages/security`: `feat(security): announce a destination for CSP reports`
2. `packages/analytics`: `feat(analytics): export the origins the measurement tags load`
3. `apps/api`: `feat(api): bound log lines per window`
4. `apps/api`: `feat(api): receive CSP violation reports`
5. `apps/api`: `feat(api): accept opaque-origin reports without flooding the log`
6. `apps/app`: `feat(app): send CSP violations to the API`
7. `apps/web`: `feat(web): report CSP violations and enforce the policy by configuration`
8. `scripts/`: `chore: declare CSP_ENFORCEMENT_ENABLED in the env tooling`
9. `docs/`: `docs: explain how to read CSP reports and when to enforce`
10. `docs(features): csp-violation-reports`

Os testes vão no commit do que cobrem. O 7 e o 8 dependem um do outro no `rules.test.mjs`: entre os dois, esse teste falha.
O CI só avalia a ponta da branch.

## Riscos

| Risco | Tratamento |
|-------|------------|
| Sem Arcjet, qualquer um chama a rota à vontade | o log e a memória têm teto; a invocação da função não. Mesma exposição de `/health` e `/waitlist`. Documentar |
| Um atacante esgota as 50 linhas de uma instância | relatos legítimos somem ali até a janela virar; `csp-violation-limit` avisa |
| Na Vercel há várias instâncias | o teto é por instância, como a spec aceita |
| Agrupar sem o caminho esconde a segunda página com a mesma violação | a origem e a diretiva aparecem, e outra página surge na janela ou na instância seguinte |
| Origem do front ausente em `CORS_ORIGIN` | os relatos não chegam; a linha `blocked reason=origin path=/csp-reports` denuncia. O passo 3 do roteiro pega isso |
| Extensão que injeta script inline sem se identificar | passa como `inline`; o roteiro avisa |
| Mais chamadas ao Arcjet, uma por envio | conferir a cota, já pedido no item 8 |
| Fork que editou as origens do GA em `apps/app/proxy.ts` | conflito de merge, com nota no `CHANGELOG.md` |

Reverter é desfazer os commits: não há dado gravado nem migração.

## Verificar no /test

Só o navegador prova estes itens. Para o fluxo, preencher `NEXT_PUBLIC_API_URL="http://localhost:3002"` na `apps/web` e
rodar com `build && start`, além do `next dev`. A mesma combinação de diretiva, origem e app só gera linha uma vez a cada 10
minutos: use outro host por rodada ou reinicie a API.

1. **O formato novo chega.** Na landing, `new Image().src = "https://example.org/a.png"` no console. Esperado: preflight
   204, `POST` 204 e uma linha com `blocked=https://example.org`. Anotar o `Origin` e o `Content-Type` recebidos. O envio
   pode demorar; no Chromium há a flag `--short-reporting-delay`, a conferir.
2. **Destino em `http://localhost`.** A MDN diz que destino não seguro é ignorado
   ([Reporting-Endpoints](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Reporting-Endpoints)). Não se
   sabe se o Chromium aceita localhost. Se nada chegar, medir com a API atrás de HTTPS antes de tratar como defeito.
3. **O formato antigo chega, e com qual `Origin`.** Navegador atual ignora `report-uri` quando há `report-to`. Repro: página
   mínima servida na porta 3001 só com `report-uri http://localhost:3002/csp-reports` e `Referrer-Policy: no-referrer`.
   Sem navegador, `curl -H 'Origin: null' -H 'Content-Type: application/csp-report'` prova a API, mas não prova o valor do
   cabeçalho.
4. **Painel.** A mesma imagem numa tela logada: não carrega, e a linha traz `disposition=enforce`. Repetir em
   `/entities/edit/<id>`: `page` termina em `/edit/*`.
5. **Landing bloqueando.** `CSP_ENFORCEMENT_ENABLED="true"`: a imagem não carrega e o relato chega. Percorrer home, preços,
   contato, cadastro, login, blog, política e 404 nos três idiomas, claro, escuro e 390 px, sem `Refused to` no console.
6. **Token.** `/pt-br/email-preferences/unsubscribe?token=segredo-de-teste` com um host novo: a linha não contém o valor.
7. **Google Analytics.** Com `NEXT_PUBLIC_GA_MEASUREMENT_ID` preenchido, bloqueio ligado e consentimento aceito, `gtag.js`
   carrega e o envio de medição sai. Repetir no painel. Se aparecer violação de host do Google fora da lista (por exemplo
   `*.analytics.google.com`), corrigir em `packages/analytics/policy-sources.ts`, que vale para os dois apps. Sem
   propriedade real do GA, o recebimento fica 🔒.
8. **Sem URL da API.** `curl -sI` na landing e no painel: nenhum `reporting-endpoints`, `report-uri` ou `report-to`.
9. **Corpos ruins.** `curl` com JSON quebrado, 200 KiB, vazio e `{}`: 400, 413, 400 e 400.
10. **Enxurrada.** 200 `POST` com hosts diferentes: 50 linhas `csp-violation` e uma `csp-violation-limit`.
11. **Extensão real.** 🔒 se o navegador do ambiente não carregar extensão; o teste unitário cobre os valores conhecidos.

Estados visuais novos: nenhum. O `/impeccable audit` não se aplica, porque nenhum componente muda.

## Decisões tomadas

| # | Decisão | Alternativa descartada | Regra |
|---|---------|------------------------|-------|
| D1 | Violações não vão ao coletor de erros | enviar por padrão | spec |
| D2 | Variável `CSP_ENFORCEMENT_ENABLED`, só de servidor, ligada por `"true"` | `NEXT_PUBLIC_…`, que mostraria a configuração ao navegador; `CSP_MODE=enforce\|report`, com mais valores a errar | padrão do repo (`*_ENABLED`) |
| D3 | Rota `/csp-reports`, com a constante no `@repo/security` | caminho repetido em três apps | padrão do repo |
| D4 | `reportUrl` em `applySecurityHeaders` | `reportUri`/`reportTo` do nosecone nas opções, que separaria a diretiva do cabeçalho | menor impacto |
| D5 | Não conferir `Content-Type` | 415 fora dos dois tipos, que recusaria variação de navegador sem ganho, já que o corpo é validado | menor impacto |
| D6 | 204 para relato descartado e para lote sem relato | 400, que pode levar o navegador a reenviar | menor impacto |
| D7 | Teto padrão de 100 KiB | 16 KiB, que cortaria lotes: cada relato repete a política inteira | padrão do repo |
| D8 | `Origin: null` e a escrita com cookie sem origem passam só nesta rota | ignorar a origem de todo; origem estranha continua 403 | spec |
| D9 | Descartar página fora de `CORS_ORIGIN` | gravar qualquer página, o que abriria o log a texto de terceiros | menor impacto |
| D10 | Máscara por forma do segmento | lista de rotas com id, que envelhece a cada rota nova | spec (sem dado pessoal) |
| D11 | Uma linha por combinação a cada 10 min, 50 por janela, sem contagem de repetições | contar e gravar no fim da janela, que exige temporizador, pouco confiável em função serverless | menor impacto |
| D12 | Recusas desta rota limitadas a uma linha por motivo | isentar do Arcjet, que tiraria o único limite por IP; ou não gravar nada, que esconderia `CORS_ORIGIN` errado | spec |
| D13 | Sujeito `csp-report` no orçamento padrão | dividir o balde `anonymous`, onde uma página barulhenta barraria outras escritas do mesmo IP | menor impacto |
| D14 | Origens da analítica em `@repo/analytics` | copiar a lista na landing: foi a cópia que faltou em setembro | política (corrigir na raiz) |
| D15 | Lista de origens do GA igual à do painel de hoje | ampliar para curingas do Google: a página do Google não pôde ser aberta nesta sessão | spec |
| D16 | Campo `disposition` na linha | omitir; sem ele não se sabe se a tela quebrou ou só relatou | menor impacto |

## Perguntas em aberto

Nenhuma.

## Referências não lidas

O acesso foi negado na sessão a `w3.org/TR/CSP3`, `w3.org/TR/reporting-1`, `fetch.spec.whatwg.org`,
`developers.google.com/tag-platform/security/guides/csp` e aos dados de compatibilidade da MDN no GitHub. As páginas da MDN
abriram e estão citadas onde foram usadas. A de
[`report-to`](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/report-to), lida em
2026-12-30, marca a diretiva como disponível nos navegadores atuais desde março de 2026. O modo de requisição de cada formato
e o reenvio em caso de erro não foram confirmados em fonte primária.

## Pendências de infraestrutura do fork

- `NEXT_PUBLIC_API_URL` no projeto da landing e origens da landing e do painel em `CORS_ORIGIN`; as duas já são obrigatórias.
- `CSP_ENFORCEMENT_ENABLED="true"` na landing, quando os relatos permitirem.
- `ARCJET_KEY` na API, para haver limite por IP.

## Sugestões fora do escopo

- **Emulador do Storage fora da política da landing.** `apps/web/proxy.ts:53-56` não inclui
  `NEXT_PUBLIC_FIREBASE_STORAGE_EMULATOR_HOST`, que o painel inclui (`apps/app/proxy.ts:57-59`). Em desenvolvimento, todo
  avatar enviado gera relato na landing e, com o bloqueio ligado, não aparece. Pede variável nova na `web`, em
  `env-doctor/rules.mjs` (hoje `apps: ["app"]`) e na documentação.
