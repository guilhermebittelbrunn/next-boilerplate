# Plano: diagnóstico do ambiente por comando (`env:doctor`)

Spec: [`specs/features/environment-doctor.md`](../../../../specs/features/environment-doctor.md). Medições feitas em
`49f8469d` (mesmo código de `766163d1`), num clone descartável fora do repositório.

## 1. Produto

**Problema.** Quem abre um fork preenche três arquivos de ambiente à mão. O erro só aparece longe da causa: login
indisponível, cobrança desligada, build quebrado na Vercel.

**Entrega.** `pnpm run env:doctor` lê os três apps, lista cada problema com app, variável e correção, mostra o estado dos
recursos opcionais e sai com código 1 se houver erro.

**Fora do corte** (da spec): interface gráfica, escrever ou corrigir arquivos, conferir painéis, ler da Vercel, testar conexão
com o Arcjet.

**Impacto.** Ferramenta de linha de comando em `scripts/`. Nenhum arquivo de `apps/*` ou `packages/*` muda. SDK, rotas,
Firestore, autorização, telas e i18n: N/A. O slice `entity` não se aplica; o modelo é `scripts/kickoff/` (módulos `.mjs`,
texto em português, testes com `node --test`).

### Cobertura do corte

| # | Item da spec | Onde neste plano |
|---|--------------|------------------|
| 1 | Lê os três apps na precedência do Next e lista app, variável, correção | §4.2, §4.5, §4.7 |
| 2 | Erro: obrigatória vazia, formato, grupo pela metade, valor diferente entre apps | §4.4 |
| 3 | Preenchida num app e vazia em outro: aviso com efeito | §4.4, regra R6 |
| 4 | Emulador ligado não cobra a conta de serviço | §4.4, R1 |
| 5 | Recurso ligado, desligado ou incompleto | §4.5 |
| 6 | Opção de produção, com arquivo por app | §4.4 (R7 a R10), §4.7 |
| 7 | Opção de conexão só de leitura | §4.6 |
| 8 | Nenhuma credencial na saída | §4.6, §4.7 |
| 9 | Código de saída | §4.7 |
| 10 | CI confere os três exemplos no `verify` | §4.8 |

## 2. O que foi medido

Tudo abaixo rodou no protótipo. `D` = `node --experimental-strip-types --disable-warning=ExperimentalWarning scripts/env-doctor/cli.mjs`.

| Pergunta | Medição | Resultado |
|----------|---------|-----------|
| Dá para importar as regras Zod? | `import()` de `apps/{api,app,web}/env.ts` com um loader do Node que troca `createEnv` por um coletor de schemas | Sim. 46, 30 e 25 variáveis declaradas (26 na web somando `packages/analytics/keys.ts`). Cerca de 0,3 s |
| Em quais versões do Node? | Mesmo teste em 22.12.0 (`.nvmrc`), 22.13.0 e 24.21.0 | Passa nas três. Na 22.12.0 o type stripping exige `--experimental-strip-types` |
| `server-only` atrapalha? | O loader o troca por módulo vazio | Resolvido sem `--conditions=react-server` |
| `skipValidation` atrapalha? | O coletor nunca valida, só guarda os schemas | `NEXT_PUBLIC_PRODUCT_MODE="banana"` e `NEXT_PUBLIC_WEB_URL="nope"` são recusados, embora `packages/next-config/keys.ts:87` pule a validação |
| `@next/env` resolve sem dependência nova? | `createRequire` de `apps/api` até `next`, e de lá até `@next/env` | Sim, 16.4.6, a mesma versão do Next do repo |
| Precedência em desenvolvimento | `loadEnvConfig(dir, true)` com os quatro arquivos | `.env.development.local`, `.env.local`, `.env.development`, `.env` |
| Precedência em produção | `loadEnvConfig(dir, false)` | `.env.production.local`, `.env.local`, `.env.production`, `.env` |
| Expansão e aspas | `REF="${A}-x"`, `LIT='$A'`, `"a\$A"`, `"l1\nl2"` | `$VAR` expande até em aspas simples; `\$` escapa; `\n` em aspas duplas vira quebra de linha |
| Variável do terminal | `A=shell` com `A="env"` no arquivo | No Next o terminal vence, até vazio, e contamina a expansão. Com `process.env = {}` durante a leitura, não vaza |
| Os exemplos passam? | `D --api=apps/api/.env.example --app=... --web=...` | 0 erro, 3 avisos (`NEXT_PUBLIC_API_URL`, `_APP_URL` e `_WEB_URL` vazias na web), saída 0. **Nenhum exemplo precisa de correção** |
| Exemplos em produção | O mesmo com `--production` | 24 erros, 5 avisos, saída 1 |
| Só uma chave da Stripe | `STRIPE_SECRET_KEY` preenchida | Erro em `STRIPE_WEBHOOK_SECRET` dizendo que ela falta |
| Modo de produto diferente | `simple` na api, `subscription` nos outros | Erro citando api, app e web |
| Workspace novo | `pnpm install --offline` com `scripts/env-doctor` em `pnpm-workspace.yaml` | O lockfile ganha só `scripts/env-doctor: {}` |
| Cache do turbo | Editar `.env.example` da web, `packages/auth/keys.ts` e `apps/app/env.ts`, um por vez | Cada edição dá `cache miss`; desfazer volta a `cache hit` |
| Glob com `(shared)` | `$TURBO_ROOT$/apps/api/(shared)/lib/*.ts` | O turbo 2.5.8 recusa (`Invalid glob`). `$TURBO_ROOT$/apps/api/*/lib/*.ts` funciona |
| Deploy na Vercel | `turbo run build --filter=api --dry=json` | Nenhuma tarefa do `env-doctor` entra |
| Chave falsa na Resend | `GET https://api.resend.com/domains` | 400, `name: "validation_error"`, "API key is invalid" |
| Chave falsa na Stripe | `GET https://api.stripe.com/v1/prices?limit=1` | 401; a mensagem repete os quatro últimos caracteres da chave |
| Conta de serviço falsa | `POST https://oauth2.googleapis.com/token` | 400, `invalid_grant` |
| Arquivo de produção no Git | `git check-ignore apps/api/.env.production apps/web/.env.foo` | Ignorados por `.env*` (`.gitignore:64`) |

Fontes lidas: [ordem de carga do Next](https://nextjs.org/docs/app/guides/environment-variables) e
[códigos de erro da Stripe](https://docs.stripe.com/api/errors) (401 chave inválida, 403 sem permissão, 429 limite).

### Hipóteses a verificar

Não havia permissão para abrir a documentação da Resend e do Google, nem credencial real para testar.

- **H1.** Chave da Resend restrita a envio responde com `name: "restricted_api_key"`. O SDK instalado (6.2.2) não lista esse
  nome, então o código trata qualquer outro 401 ou 403 como aviso, nunca como erro. Importa porque
  `docs/delivery/02-infra-hardening.md:162` recomenda justamente a chave restrita.
- **H2.** Com conta de serviço real, a listagem do Firestore responde 200 para coleção vazia e 404 quando o projeto ou o banco
  não existe.
- **H3.** Stripe e Resend respondem 200 a uma chave válida nas rotas escolhidas.

Sem credencial, as três ficam 🔒 no `/test`. Não reprovam a entrega.

### Contagens da spec

Conferem: 43, 32 e 34 variáveis; 60 nomes; 51 em `ce3f847d`; 129 itens abertos no `PRE-PRODUCTION.md`; todas as linhas citadas.

### Divergências entre documentação e código

| Documento | Código | O que fazer |
|-----------|--------|-------------|
| `FORKING.md` §8 marca `_MESSAGING_SENDER_ID` e `_MEASUREMENT_ID` como obrigatórias | `packages/auth/client.ts` exige só `API_KEY`, `AUTH_DOMAIN`, `PROJECT_ID` e `APP_ID` (`SETUP.md` já diz quatro) | Corrigir o `FORKING.md`; o comando exige quatro |
| `FORKING.md` §8: `SESSION_ABSOLUTE_MAX_AGE_DAYS` só em app e web | `apps/api/.env.example` a declara e pede o mesmo valor | Corrigir o `FORKING.md` |
| `FORKING.md` §8: `NEXT_PUBLIC_DEFAULT_LOCALE` só em app e web | O schema comum a declara também para a api | Corrigir o `FORKING.md` |
| `FORKING.md` §8: "string vazia sempre conta como ausente" | `NEXT_PUBLIC_APP_URL=""` derruba o build da api com `Invalid URL` (`apps/api/env.ts:69,116`, medido) | Fora do escopo; registrar como achado |
| A tabela da §8 não cita 14 variáveis dos exemplos (`SENTRY_DSN`, `AUTH_SECOND_FACTOR_KEY`, `EMAIL_LINK_SIGN_IN_ENABLED`, `GITHUB_` e `MICROSOFT_SIGN_IN_ENABLED`, quatro `BILLING_*`, `ENTITY_FREE_LIMIT`, `ENTITY_CREDIT_COST`, `NEXT_PUBLIC_ENTITY_REQUIRED_FEATURE`, hosts do emulador de Storage) | Estão nos `.env.example` | Uma frase na §8 aponta para o comando e para os exemplos; não duplicar a tabela |

## 3. Decisões tomadas

| # | Decisão | Regra | Produto? |
|---|---------|-------|----------|
| D1 | Importar os schemas com um loader do Node, sem editar `packages/*`. Descartado: subprocesso por app (os schemas não dependem do ambiente), extrair schemas para módulos puros (editaria 8 arquivos de produção) e `jiti`/`esbuild` (dependência só transitiva) | least_impact | não |
| D2 | Workspace `scripts/env-doctor`, com script `test`. Entra no `turbo run test` sem mudar o `ci.yml` nem os dez documentos que citam a linha de gates | least_impact | não |
| D3 | Comando `env:doctor`; opções `--production`, `--connection`, `--api=`, `--app=`, `--web=`. Não usar `--env-file`, que é opção do próprio Node | spec | sim |
| D4 | Texto do CLI em português, sem o pacote de i18n. A regra vale para UI de produto; `scripts/kickoff/validate.mjs` já fala português | repo_pattern | sim |
| D5 | O diagnóstico lê só os arquivos. Variável conhecida que também está no terminal vira aviso, só com o nome | least_impact | não |
| D6 | Nunca imprimir valor de variável, nem pública. Uma chave colada na variável errada também não vaza | policy | não |
| D7 | Nunca imprimir texto vindo do provedor: cada resposta vira uma frase fixa | spec | não |
| D8 | Resend é obrigatória em produção, como diz a §8 do `FORKING.md`. Arcjet, marca e contato de privacidade são recomendadas: aviso | repo_pattern | sim |
| D9 | `SESSION_COOKIE_DOMAIN` só é cobrada em produção quando os hosts de `NEXT_PUBLIC_APP_URL` e `NEXT_PUBLIC_WEB_URL` diferem | repo_pattern | não |
| D10 | Interruptor ligado sem a dependência aparece como `incompleto` com o que falta, sem virar erro. Metade de um grupo e valor malformado são erro | spec | sim |
| D11 | Emulador pela metade (api: Firestore e Auth; app e web: Auth de servidor e de navegador) é erro de grupo | repo_pattern | não |
| D12 | Firebase é testado com `fetch` e JWT assinado por `node:crypto`, sem `firebase-admin`: prazo controlável e nenhuma dependência no workspace | least_impact | não |
| D13 | `FIREBASE_WEB_API_KEY` fica fora do teste de conexão; o comando confere só se ela está preenchida | least_impact | sim |
| D14 | `--connection` avisa e segue, sem confirmação interativa: a opção já é o pedido, e o comando precisa servir a script | spec | não |

## 4. Blueprint

### 4.1 Arquivos

```
scripts/env-doctor/
  package.json      workspace "env-doctor"
  loader.mjs        resolve/load do Node: troca createEnv, server-only e @/env; acha @repo/* em .ts
  shims.mjs         coletor de schemas e env vivo
  codebase.mjs      registra o loader e exporta schemas e funções do repo
  envFiles.mjs      lê os arquivos de um app com @next/env
  rules.mjs         tabela de variáveis, grupos e pares
  diagnose.mjs      envs -> issues (puro)
  features.mjs      envs -> estado dos recursos (puro)
  connection.mjs    chamadas de leitura
  report.mjs        issues, recursos e conexões -> texto
  cli.mjs           argumentos, orquestração, código de saída
  __tests__/{envFiles,rules,diagnose,features,connection,cli}.test.mjs
```

Editar: `package.json` (raiz), `pnpm-workspace.yaml`, `pnpm-lock.yaml` (via `pnpm install`), `turbo.json`, `README.md`,
`CLAUDE.md`, `docs/SETUP.md`, `docs/FORKING.md`, `docs/ARCHITECTURE.md`, `docs/delivery/02-infra-hardening.md`.

`.github/workflows/ci.yml` não muda.

### 4.2 Leitura das regras e dos arquivos (copie: já medido)

```json
// scripts/env-doctor/package.json (sem este comentário)
{
    "name": "env-doctor",
    "private": true,
    "type": "module",
    "scripts": {
        "test": "NODE_ENV=test node --experimental-strip-types --disable-warning=ExperimentalWarning --test __tests__/*.test.mjs"
    }
}
```

```js
// shims.mjs
export const createEnv = ({ extends: inherited = [], server, client }) => ({
    declared: [
        ...inherited.flatMap((entry) => entry.declared ?? []),
        { ...server, ...client },
    ],
});

export const env = new Proxy(
    {},
    { get: (_target, name) => process.env[name] || undefined }
);
```

```js
// loader.mjs
import path from "node:path";

const REPO_ROOT = new URL("../../", import.meta.url);
const SHIMS = new URL("./shims.mjs", import.meta.url).href;
const SHIMMED = new Set(["@t3-oss/env-nextjs", "server-only", "@/env"]);
const REPO_PACKAGE = /^@repo\/([^/]+)\/(.+)$/;

export const resolve = (specifier, context, nextResolve) => {
    if (SHIMMED.has(specifier)) {
        return { url: SHIMS, format: "module", shortCircuit: true };
    }
    const match = REPO_PACKAGE.exec(specifier);
    if (match) {
        const target = `packages/${match[1]}/${match[2]}.ts`;
        return nextResolve(new URL(target, REPO_ROOT).href, context);
    }
    const lacksExtension =
        specifier.startsWith(".") && path.extname(specifier) === "";
    return nextResolve(lacksExtension ? `${specifier}.ts` : specifier, context);
};

export const load = (url, context, nextLoad) =>
    url.endsWith(".ts")
        ? nextLoad(url, { ...context, format: "module-typescript" })
        : nextLoad(url, context);
```

`codebase.mjs`:

- Chama `register("./loader.mjs", import.meta.url)` antes de qualquer import do repo, e por isso só usa `import()` dinâmico.
- Exporta `withEnv(values, read)`: troca `process.env` por `{ ...values }`, roda `read()` síncrono e restaura no `finally`.
- Com `process.env = {}` (restaurado no fim), importa `apps/{api,app,web}/env.ts`, `packages/analytics/keys.ts`,
  `packages/auth/{keys,emulator}.ts`, `packages/security/keys.ts`, `packages/next-config/app-layout.ts`,
  `packages/shared/utils/helpers/errorCollector.ts` e, de `apps/api/(shared)/lib/`, `second-factor-key-format.ts`,
  `billing-currency.ts` e `entity-plan.ts`. O ambiente vazio é necessário: `apps/api/env.ts` chama `auth()` ao carregar, e uma
  conta de serviço parcial no terminal derrubaria o import.
- Exporta `schemas = { api, app, web }`, cada um a lista `env.declared`; app e web recebem também `analytics.keys().declared`.
  É lista porque a web redeclara `NEXT_PUBLIC_API_URL` como `z.string()`, mais fraca que a de `next-config`: valide contra
  **todos** os schemas do nome.
- Exporta os módulos importados (`auth`, `emulator`, `security`, `collector`, `factor`, `currency`, `plan`, `appLayout`).

`envFiles.mjs` exporta `readAppEnv({ app, file, production }) -> { files: string[], values: Record<string, string> }`:

```js
const require = createRequire(import.meta.url);
const fromApi = createRequire(path.join(repoRoot, "apps/api/package.json"));
const { loadEnvConfig, processEnv } = require(
    createRequire(fromApi.resolve("next/package.json")).resolve("@next/env")
);
// sem file:  withEnv({}, () => loadEnvConfig(dir, !production, silentLog, true)) -> parsedEnv, loadedEnvFiles
// com file:  withEnv({}, () => processEnv([{ path: file, contents, env: {} }], repoRoot, silentLog, true)) -> [, values]
```

Descarte valor vazio ou só com espaços e **mantenha os demais sem `trim`**: `" sk_..."` quebra no app e tem de aparecer.
Nunca chame `loadEnvConfig` fora do `withEnv({})`: o pacote guarda o primeiro `process.env` que vê. `--api` e irmãs resolvem a
partir do diretório atual.

### 4.3 Regras no código: `rules.mjs`

`VARIABLES[nome] = { apps, required?, requiredIn?, recommended?, same?, emulator?, fallback?, empty? }`. `required` é
`"real-firebase"` (cobrada quando o app não usa emulador, e sempre em produção) ou `"production"`. `empty` é o efeito, em
português. As 61 entradas, conferidas contra os exemplos e schemas:

| Variável | Apps | Igual | Exigida | Efeito quando vazia |
|----------|------|-------|---------|---------------------|
| `FIREBASE_ADMIN_PROJECT_ID` | api app web | sim | real-firebase | a api não sobe; app e web ficam sem sessão |
| `FIREBASE_ADMIN_CLIENT_EMAIL`, `FIREBASE_ADMIN_PRIVATE_KEY` | api app web | | real-firebase | idem |
| `FIREBASE_WEB_API_KEY` (fallback `NEXT_PUBLIC_FIREBASE_API_KEY`) | api | | real-firebase | login e cadastro pela api não funcionam |
| `NEXT_PUBLIC_FIREBASE_API_KEY`, `_AUTH_DOMAIN`, `_APP_ID` | app web | sim | real-firebase | o login fica indisponível |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` (`requiredIn: app web`) | api app web | sim | real-firebase | o login fica indisponível |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`, `_MEASUREMENT_ID` | app web | sim | | a configuração do Firebase fica diferente entre app e web |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | app web | | | recurso opcional |
| `FIREBASE_STORAGE_BUCKET` (fallback `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`) | api | par | | o upload funciona só de um lado |
| `FIRESTORE_EMULATOR_HOST` (emulator) | api | | | |
| `FIREBASE_AUTH_EMULATOR_HOST` (emulator) | api app web | sim | | um lado usa o emulador e o outro o projeto real: o perfil não é encontrado |
| `NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST` (emulator) | app web | sim | | idem |
| `FIREBASE_STORAGE_EMULATOR_HOST` (emulator) | api | par | | o upload funciona só de um lado |
| `NEXT_PUBLIC_FIREBASE_STORAGE_EMULATOR_HOST` (emulator) | app | par | | idem |
| `NEXT_PUBLIC_API_URL` | app web | sim | production | o front não alcança a api |
| `NEXT_PUBLIC_APP_URL` | api app web | sim | production | e-mails de conta e cobrança desligados na api; botões de entrar sem destino na web |
| `NEXT_PUBLIC_WEB_URL` | api app web | sim | production | links para a landing, sitemap e robots caem no endereço padrão |
| `CORS_ORIGIN` | api | | production | em produção a api não sobe |
| `RESEND_TOKEN`, `RESEND_FROM` | api | | production | sem recuperação de senha nem verificação de e-mail |
| `SESSION_COOKIE_DOMAIN` | app web | sim | R9 | a sessão não passa da web para o painel |
| `SESSION_COOKIE_MAX_AGE_DAYS` | app web | sim | | o lado vazio usa 5 dias |
| `SESSION_ABSOLUTE_MAX_AGE_DAYS` | api app web | sim | | o lado vazio usa 30 dias e a lista de sessões fica errada |
| `NEXT_PUBLIC_APP_LAYOUT` | api app web | sim | | o lado vazio usa `split` |
| `APP_ZONE_URL` | web | | R8 | no `single`, os caminhos do painel respondem 404 |
| `NEXT_PUBLIC_PRODUCT_MODE` | api app web | sim | | o lado vazio usa `subscription` |
| `NEXT_PUBLIC_DEFAULT_LOCALE` | api app web | sim | | o lado vazio usa `pt-br` |
| `NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED` | api app | sim | | telas e rotas de membros ficam em desacordo |
| `NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED` | api web | sim | | formulário e rota da lista de espera ficam em desacordo |
| `NEXT_PUBLIC_ENTITY_REQUIRED_FEATURE` | api app | sim | | tela e api discordam sobre quem pode criar |
| `NEXT_PUBLIC_APP_NAME` | api app web | sim | recomendada | aparece `next-boilerplate` no lugar do nome |
| `NEXT_PUBLIC_APP_LOGO_URL` | api app web | sim | recomendada | aparece um ícone genérico |
| `NEXT_PUBLIC_APP_SUPPORT_EMAIL` | api app web | sim | recomendada | o formulário de contato fica indisponível |
| `NEXT_PUBLIC_PRIVACY_CONTACT` | web | | recomendada | as páginas legais apontam para o formulário de contato |
| `ARCJET_KEY` | api app web | | recomendada | rotas públicas sem limite de requisições |
| `SENTRY_DSN`, `VERCEL_PROJECT_PRODUCTION_URL` | api app web | | | |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | app web | | | |
| `NEXT_PUBLIC_DOCS_URL`, `NEXT_PUBLIC_APP_AUTHOR`, `NEXT_PUBLIC_APP_AUTHOR_URL`, `NEXT_PUBLIC_TWITTER_HANDLE` | web | | | |
| `ONBOARDING_ENABLED` | app | | | |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `AUTH_SECOND_FACTOR_KEY`, `EMAIL_LINK_SIGN_IN_ENABLED`, `GITHUB_SIGN_IN_ENABLED`, `MICROSOFT_SIGN_IN_ENABLED`, `BILLING_CURRENCY_BY_COUNTRY`, `BILLING_CURRENCY_BY_LOCALE`, `BILLING_AUTOMATIC_TAX_ENABLED`, `BILLING_PROMOTION_CODES_ENABLED`, `ENTITY_FREE_LIMIT`, `ENTITY_CREDIT_COST`, `CRON_SECRET`, `REENGAGEMENT_EMAILS_ENABLED`, `REENGAGEMENT_INACTIVE_DAYS` | api | | | |

Também em `rules.mjs`:

- `PLATFORM_VARIABLES`: `ANALYZE`, `NEXT_RUNTIME`, `VERCEL`, `VERCEL_ENV`, `VERCEL_URL`, `VERCEL_REGION`, `LANGUNE_API_KEY`,
  `LANGUNE_PROJECT_ID`. São declaradas nos schemas e o comando as ignora.
- `GROUPS`: Stripe (api, 2 chaves), Resend (api, 2), emuladores na api (`FIRESTORE_EMULATOR_HOST`,
  `FIREBASE_AUTH_EMULATOR_HOST`), emuladores em app e em web (`FIREBASE_AUTH_EMULATOR_HOST`,
  `NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST`).
- `PAIRS`: bucket (api `FIREBASE_STORAGE_BUCKET`, app `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`) e emulador de Storage (api
  `FIREBASE_STORAGE_EMULATOR_HOST`, app `NEXT_PUBLIC_FIREBASE_STORAGE_EMULATOR_HOST`).

### 4.4 `diagnose(envs, { production }) -> Issue[]`

`envs = { api, app, web }`, com `null` no app sem arquivo. `Issue = { level: "erro" | "aviso", app, name, text }`. Um par
app e variável aparece **uma vez**: o primeiro erro fica, e erro substitui aviso. Avalie as regras na ordem das linhas da tabela. `text` diz o problema, o efeito e a correção.

| Regra | Quando | Nível | Texto |
|-------|--------|-------|-------|
| R0 | app sem nenhum arquivo (`name: ".env"`); os demais testes desse app são pulados | erro | nenhum arquivo de ambiente; rode `cp apps/<app>/.env.example apps/<app>/.env` |
| R2 | valor preenchido recusado por um schema, ou schema que devolve `undefined` para ele (GA sem `G-`) | erro | formato inválido: + `describeIssue` |
| R3 | `arcjetKeyState`, `collectorDsnState` (três apps) ou `secondFactorKeyState` (api) igual a `malformed`; moeda, limite gratuito ou custo em crédito preenchidos e ignorados pela função do repo | erro | formato inválido: + como deve ser |
| R4 | `withEnv({ FIREBASE_ADMIN_PROJECT_ID: "", ...values }, () => auth.keys())` lança, com ao menos um dos três campos preenchido | erro | falta para completar a conta de serviço do Firebase; X já tem valor. Preencha as três |
| R5 | grupo de `GROUPS` pela metade | erro, na que falta | falta para completar <grupo>; X já tem valor. Preencha tudo ou esvazie tudo |
| R6 | `same` ou par | erro se há valores diferentes; aviso em cada app vazio se outro está preenchido | valor diferente entre <apps>; use o mesmo / vazia aqui e preenchida em <apps>: <efeito>. Copie o valor |
| R1 | `required` vazia, sem `fallback` preenchido. `real-firebase`: em produção ou se `emulator.isEmulated()` é falso naquele app | erro | obrigatória e vazia: <efeito>. Preencha |
| R7 | produção: `recommended` vazia | aviso | recomendada e vazia: <efeito>. Preencha |
| R8 | web com `NEXT_PUBLIC_APP_LAYOUT="single"` e `appLayout.buildAppZoneRewrites(APP_ZONE_URL)` vazio | erro | obrigatória com o layout single: <efeito>. Use a URL do deploy da app |
| R9 | produção, app e web: hosts de `NEXT_PUBLIC_APP_URL` e `NEXT_PUBLIC_WEB_URL` diferentes e `SESSION_COOKIE_DOMAIN` vazia | erro | obrigatória com landing e painel em hosts diferentes: <efeito>. Use o domínio comum |
| R10 | produção, por valor: variável `emulator` preenchida; endereço local; `*FIREBASE_PROJECT_ID` começando com `demo-` | erro | emulador ligado; esvazie / endereço local; use o endereço público / projeto de demonstração; use o id real |

A comparação de R6 ignora espaços nas pontas e barra final, e usa o `fallback` quando a variável está vazia. Endereço local
(lista de `CORS_ORIGIN` incluída):

```js
/(^|[/@,\s])(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(?=[:/,\s]|$)/i
```

`describeIssue(issue)` olha só o tipo do problema e nunca o valor nem `issue.message`: `invalid_value` lista `issue.values`;
`too_big` usa `issue.maximum`; `format` `starts_with` usa `issue.prefix`; `url` diz "use uma URL completa"; `email` diz "use um
endereço de e-mail"; o resto diz "valor recusado; veja o comentário no .env.example".

### 4.5 `readFeatures(envs) -> { label, state, missing }[]`

| Recurso | Ligado quando | Incompleto quando |
|---------|---------------|-------------------|
| E-mail (Resend) | token e remetente | só um |
| Cobrança (Stripe) | duas chaves, `NEXT_PUBLIC_APP_URL` na api e modo diferente de `simple` | alguma chave preenchida e falta outra peça |
| Moeda regional | `currency.isRegionalCurrencyEnabled()` | preenchida e a função devolve falso |
| Imposto automático; Códigos promocionais | valor exatamente `"true"` (`apps/api/(shared)/lib/billing.ts`) e as chaves da Stripe | sem as chaves |
| Upload de arquivo | api: emulador de Storage, ou bucket sem emulador; app: bucket ou emulador | só um lado |
| Limite de requisições (Arcjet); Relato de erros (Sentry) | estado `valid` nos três apps | alguma preenchida, e não todas válidas |
| Verificação em duas etapas | `secondFactorKeyState` = `valid` | `malformed` |
| Login por link de e-mail | `"true"`, Resend e `NEXT_PUBLIC_APP_URL` | falta uma dependência |
| Login com GitHub; Login com Microsoft | `"true"` | nunca |
| Membros e convites | `"true"` em api e app, Resend e `NEXT_PUBLIC_APP_URL` | ligado de um lado ou sem dependência |
| Lista de espera | `"true"` em api e web | ligada só de um lado |
| E-mail de retorno a inativos | `"true"`, `CRON_SECRET`, Resend, `NEXT_PUBLIC_APP_URL` e `_WEB_URL` na api | falta uma dependência |
| Limite gratuito de entidades; Custo em créditos por entidade | `plan.entityFreeLimit()` / `plan.entityCreditCost()` não nulo | preenchido e nulo |
| Entidade exige recurso do plano | preenchida em api e app | só um lado |
| Google Analytics | id em app e web | só um lado |
| Domínio único | `single` na web com `APP_ZONE_URL` válida | `single` sem ela |

Fora os dois interruptores de cobrança, `"true"` é comparado sem diferenciar maiúsculas, como faz a api. `missing` traz
`VARIAVEL (app)`.

### 4.6 `connection.mjs`

`runConnections(envs, issues) -> { service, level: "ok" | "aviso" | "erro" | "pulado", text }[]`. Só `fetch`, com
`AbortSignal.timeout(10_000)`.

| Serviço | Chamada | Leitura da resposta |
|---------|---------|---------------------|
| Firebase (cada app) | JWT RS256 com `createSign`, `iss` = e-mail da conta, `aud` = `https://oauth2.googleapis.com/token`, `scope` = `https://www.googleapis.com/auth/datastore`, validade de 300 s; `POST` no `aud` com `grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer` | assinatura lança: a chave privada não é PEM; diferente de 200: conta de serviço recusada |
| Firestore (só api) | `GET https://firestore.googleapis.com/v1/projects/<id>/databases/(default)/documents/health?pageSize=1&mask.fieldPaths=__name__` | 200 ok; 404 projeto ou banco não encontrado; outro: leitura recusada, com o status |
| Stripe | `GET https://api.stripe.com/v1/prices?limit=1` | 200 ok, dizendo se a chave é de teste ou de produção; 401 chave recusada; outro: status |
| Resend | `GET https://api.resend.com/domains` | 200 ok; `name` `restricted_api_key`: ok, restrita a envio; 400 ou `invalid_api_key`: recusada; outro 401 ou 403: **aviso**, a chave pode ser só de envio; resto: status |

O `POST` do token troca credencial e não grava nada. `\n` escapado na chave privada vira quebra de linha antes de assinar, como em
`packages/auth/server.ts`.


Nível de cada resposta: o que a tabela chama de ok é `ok`; 403 da Stripe é `aviso`, porque uma chave aceita pode não ter
permissão de ler preços; o outro 401 ou 403 da Resend também é `aviso`; todo o resto é `erro`.
Tempo esgotado: "sem resposta em 10 segundos". Falha de rede: "não foi possível conectar".

Pule, com o motivo: credencial vazia, credencial com erro em `issues` e Firebase de app com `isEmulated()`. Falha de conexão conta
como erro no código de saída; aviso não. O corpo da resposta e `error.message` **nunca** entram no texto.

### 4.7 CLI e saída

Script da raiz: `"env:doctor": "node --experimental-strip-types --disable-warning=ExperimentalWarning scripts/env-doctor/cli.mjs"`.

```bash
pnpm run env:doctor                                  # desenvolvimento, arquivos do Next
pnpm run env:doctor --production                     # .env.production.local, .env.local, .env.production, .env
pnpm run env:doctor --production --api=apps/api/.env.production-check --app=... --web=...
pnpm run env:doctor --connection                     # combina com as demais
```

Com `--api`, só aquele arquivo vale para a api. App sem opção segue a ordem do Next.

Códigos: 0 sem erro, 1 com erro, 2 para opção desconhecida ou arquivo indicado que não existe. No caso 2, mostre o uso em uma
linha no stderr, sem stack trace.

```
Ambiente de desenvolvimento
  api  apps/api/.env
  app  apps/app/.env.local, apps/app/.env
  web  apps/web/.env

Erros (1)
  STRIPE_WEBHOOK_SECRET (api): falta para completar Stripe; STRIPE_SECRET_KEY já tem valor. Preencha tudo ou esvazie tudo.

Avisos (1)
  NEXT_PUBLIC_API_URL (web): vazia aqui e preenchida em app: o front não alcança a api. Copie o valor.

Recursos opcionais
  ligado      Upload de arquivo
  desligado   E-mail (Resend)
  incompleto  Cobrança (Stripe): falta STRIPE_WEBHOOK_SECRET (api)

1 erro, 1 aviso.
```

- Issues com a mesma variável e o mesmo texto saem numa linha só, com os apps juntos.
- Com `--connection`, o CLI imprime antes de chamar: "Vou usar as credenciais dos arquivos acima para consultar Firebase, Stripe e
  Resend. São chamadas de leitura; nada é gravado." Depois vem a seção "Conexões".
- Aviso do terminal: para nomes de `VARIABLES` presentes em `process.env`, quando ao menos um app lê os arquivos do Next, uma
  linha "definidas no terminal, onde vencem o arquivo no Next: <nomes>. Este diagnóstico leu só os arquivos.". Conta como aviso.
- Cada bloco sai num único `process.stdout.write`. Com um `console` por linha, `| head` derruba o processo com `EPIPE` (medido).

### 4.8 Gates

```yaml
# pnpm-workspace.yaml
packages:
  - "apps/*"
  - "packages/*"
  - "scripts/env-doctor"
```

```json
"env-doctor#test": {
  "env": [],
  "inputs": [
    "$TURBO_DEFAULT$",
    "$TURBO_ROOT$/apps/*/.env.example",
    "$TURBO_ROOT$/apps/*/env.ts",
    "$TURBO_ROOT$/apps/api/*/lib/*.ts",
    "$TURBO_ROOT$/packages/*/*.ts",
    "$TURBO_ROOT$/packages/shared/utils/helpers/*.ts"
  ]
}
```

Os globs cobrem tudo que o `codebase.mjs` importa (conferido com `--dry=json`: 145 arquivos). O workspace não tem `build`, então
não entra no deploy, nem `typecheck`, porque é `.mjs` como os outros scripts. O `//#lint` da raiz já cobre a pasta.

### 4.9 Documentação

| Arquivo | Mudança |
|---------|---------|
| `docs/SETUP.md` | Em "Variáveis por serviço", subseção curta "Conferir o ambiente": comando, as quatro opções, códigos de saída, o terminal vence o arquivo no Next |
| `docs/FORKING.md` | §2: rodar depois de copiar os `.env`. §6: conferir com `--production` antes do deploy, com um arquivo por app chamado `.env.production-check` (o `.gitignore` cobre `.env*` e o Next não carrega esse nome); ele contém segredo, **não versione e apague depois**. §8: dizer que as regras moram em `scripts/env-doctor/rules.mjs` e corrigir as três linhas de §2 deste plano. §11: item de checklist com `--production --connection` |
| `docs/delivery/02-infra-hardening.md` | Item 2.1, "Como verificar": o comando em produção e o mesmo aviso sobre o arquivo. O relatório recebe só a contagem, nunca o arquivo |
| `docs/ARCHITECTURE.md:120` | Acrescentar `scripts/env-doctor` à lista de workspaces |
| `README.md` | Linha em "Comandos" (Verificar) e `env-doctor/` na árvore de `scripts/` |
| `CLAUDE.md` | Linha `pnpm run env:doctor` em "Comandos essenciais" |

O `CHANGELOG.md` fica para o `/spec --close`.

## 5. Testes

Tudo com `node --test`, sem rede e sem processo externo além do próprio CLI. O teste usa o mesmo loader do comando, o que um
`vi.mock` não provaria.

| Arquivo | Prova |
|---------|-------|
| `envFiles` | precedência em desenvolvimento e produção num diretório temporário; expansão de `$VAR`; variável do terminal não entra; vazio some e espaço na ponta fica. Para testar com diretório temporário, `readAppEnv` aceita `root` opcional |
| `rules` | todo nome dos três `.env.example` (regex `^[A-Z][A-Z0-9_]*=`) e dos schemas está em `VARIABLES` ou `PLATFORM_VARIABLES`, e a falha lista os nomes; nenhum nome de `VARIABLES` sobra sem exemplo nem schema; os três exemplos dão zero erro em desenvolvimento e erro em produção |
| `diagnose` | um caso por regra R0 a R10; emulador ligado sem conta de serviço passa; metade da conta de serviço falha mesmo com emulador; deduplicação |
| `features` | ligado, desligado e incompleto; `"TRUE"` não liga imposto automático; uploads com e sem emulador |
| `connection` | `fetch` trocado: cada status da tabela, tempo esgotado e, no caso principal, provedor que repete a chave na mensagem sem ela aparecer no texto; chave RSA gerada no teste |
| `cli` | processo filho: exemplos saem com 0; uma chave da Stripe sai com 1; opção desconhecida sai com 2; marcador falso em cada variável secreta nunca aparece em stdout nem stderr |

Mutação obrigatória no `/develop`: declarar uma variável nova em `apps/api/env.ts` e outra em `apps/web/.env.example`, ver o teste
falhar com o nome e desfazer.

**No `/test`:** não há tela, então nada de browser nem print. Rodar os cinco sinais de pronto pelo comando real, com `.env` de
rascunho (nunca os locais da pessoa), na versão da `.nvmrc`, e `--connection` com chaves falsas. H1 a H3 ficam 🔒.

## 6. Critérios de aceite

- [ ] **Clone com os exemplos termina sem erro**
  Com os três `.env.example` copiados para `.env`, o comando sai com 0, mostra três avisos da web e lista os recursos. Só "Upload
  de arquivo" aparece ligado, por causa do emulador.
- [ ] **Precedência do Next**
  Um valor em `apps/app/.env.local` vence o de `apps/app/.env`, e o cabeçalho cita os dois arquivos na ordem. Em `--production`,
  `.env.development` não é lido.
- [ ] **Obrigatória vazia**
  Sem emulador, a falta da conta de serviço é erro nos três apps, com o efeito e a correção. Com emulador, não é cobrada.
- [ ] **Formato inválido**
  `STRIPE_SECRET_KEY` começando com `pk_`, URL sem protocolo (`example.com`) e `ARCJET_KEY` sem `ajkey_` são erros que dizem o formato esperado. A
  URL declarada em `packages/next-config/keys.ts` também é conferida.
- [ ] **Grupo pela metade**
  Só uma das chaves da Stripe preenchida produz um erro na que falta. O mesmo vale para Resend, conta de serviço e emuladores.
- [ ] **Valor diferente entre apps**
  `NEXT_PUBLIC_PRODUCT_MODE` com valores diferentes em dois apps é erro que cita os dois. Diferença só na barra final não é erro.
- [ ] **Preenchida num app e vazia em outro**
  É aviso com o efeito, e o código de saída continua 0.
- [ ] **Recursos opcionais**
  Cada um dos 20 recursos aparece com um dos três estados. O incompleto diz o que falta e em qual app.
- [ ] **Produção**
  Os exemplos são recusados com os motivos: emulador ligado, projeto de demonstração, endereço local e obrigatórias vazias. Com um
  arquivo por app, o `.env` local não interfere.
- [ ] **Conexão**
  Sem a opção, o comando não faz nenhuma chamada de rede. Com ela, avisa antes, testa só o que está preenchido e válido, e pula o
  Firebase emulado. Credencial recusada é falha do serviço e código 1.
- [ ] **Nenhum valor de credencial na saída**
  Vale para erro de formato, valor diferente, resposta do provedor, arquivo ausente e falha de rede.
- [ ] **Terminal não contamina**
  `STRIPE_SECRET_KEY` exportada no terminal não muda o diagnóstico; aparece um aviso só com o nome.
- [ ] **Uso inválido**
  Opção desconhecida ou arquivo inexistente sai com 2 e uma mensagem curta, sem stack trace.
- [ ] **CI**
  `pnpm turbo run lint typecheck test test:emulator` executa `env-doctor#test`. Mudar qualquer um dos três exemplos invalida o
  cache, e variável nova sem regra derruba o teste com o nome dela.

## 7. Ordem de implementação e commits

1. `feat: read the env rules and files of the three apps`: workspace, `loader`, `shims`, `codebase`, `envFiles`, `rules`,
   `turbo.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml` e os testes de `envFiles` e dos nomes em `rules`.
2. `feat: diagnose env problems and optional features`: `diagnose`, `features`, seus testes e o caso dos exemplos em `rules`.
3. `feat: add the env:doctor command`: `cli`, `report`, script da raiz e o teste do CLI.
4. `feat: check firebase, stripe and resend credentials on demand`: `connection`, seu teste e a opção no CLI.
5. `docs: document env:doctor and fix the env reference`.
6. `docs(features): environment-doctor`.

O Biome exige bloco em todo `if`, constante nomeada para número e import ordenado. Rode `pnpm fix` antes de cada commit.

## 8. Riscos

- `@/env` vira um env vivo e `@repo/*` vira `.ts`. Se um dos três módulos da api importados ganhar outro import com `@/`, o
  comando deixa de subir. O teste acusa na mesma PR.
- `--experimental-strip-types` pode sumir numa versão futura do Node. Funciona da 22.12 à 24.21; confira ao trocar a `.nvmrc`.
- Um fork que cria variável nova precisa classificá-la em `rules.mjs`. É o objetivo do teste, e a mensagem de falha deve dizer isso.
- O arquivo de produção contém segredo. O comando só lê; a documentação manda apagar.

**Infra:** nenhuma variável, dependência, índice ou serviço novo.

## 9. Achados fora do escopo

- `NEXT_PUBLIC_APP_URL=""` derruba o build da api (`apps/api/env.ts:116` sem `|| undefined`), contra a regra de vazio como ausente.
- Com emulador ligado, **apagar** as linhas `FIREBASE_ADMIN_*` da api (em vez de esvaziá-las) faz `packages/auth/keys.ts:47` cair
  para o projeto público e exigir a conta de serviço. O comando não detecta.
- `pnpm kickoff:test` (68 testes, todos passando) não roda em nenhum job do CI. O workspace novo mostra um caminho.
- `BILLING_AUTOMATIC_TAX_ENABLED` e `BILLING_PROMOTION_CODES_ENABLED` só aceitam `"true"` exato; os demais interruptores da api
  aceitam maiúsculas.
- `NEXT_PUBLIC_DEFAULT_LOCALE` não aparece em nenhum `.env.example`.

## 10. Perguntas em aberto

Nenhuma. O que era ambíguo está em "Decisões tomadas".
