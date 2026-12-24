# Enviar ao navegador só o idioma e o app em uso

Spec: `specs/features/client-dictionary-splitting.md`. Branch: `feat/client-dictionary-splitting`.
Medições feitas em 2026-12-24 sobre `c587662b`, com Next 16.4.6 (Turbopack) e build de produção.

## Resumo

- **Seguir com a spec.** Na home da landing, o protótipo tirou 83,3 KB gzip de JavaScript. O HTML cresceu 10,3 KB
  e o prefetch do Next cresceu 11,5 KB. Na primeira visita sobram 62,4 KB a menos, contra o mínimo de 25 KB.
- **Forma escolhida:** o layout do servidor passa ao `LocaleProvider` os textos de um idioma e de um app. O
  navegador guarda esses textos num registro por idioma, que `getDictionary()` e `FormattedError` leem.
- **Troca de idioma no painel:** o layout raiz da `apps/app` fica acima de `[locale]` e não é refeito na troca. O
  seletor carrega antes os textos do novo idioma por uma rota estática e só depois navega.
- **Chamadores:** os 137 arquivos seguem lendo do mesmo jeito. Destes, mudam três: os dois `global-error.tsx` e o
  `LanguageSwitcher` da app.

## Etapa 1: análise

### 1. Contexto e escopo

O problema, o corte de MVP e o "Fora do corte" são os da spec. Continuam fora: separar por rota, trocar o sistema
próprio por biblioteca, mover textos de componentes de cliente para o servidor. Os textos de e-mail saem do navegador,
porque a seleção por app já os exclui sem trabalho extra.

| Área | Impacto |
|------|---------|
| `packages/internationalization` | registro, seleção por app, provider, carregador, apoio de teste |
| `packages/shared` | `FormattedError` lê o registro |
| `packages/next-config` | uma rota nova na lista de caminhos do painel (layout `single`) |
| `apps/web` · `apps/app` | layout, rota estática, `global-error`, setup de teste; na app, também o seletor de idioma |
| `packages/design-system` | só o setup de teste |
| `packages/sdk` · `packages/auth` · `apps/api` · `apps/email` · Firestore | nenhuma mudança de código |

Modo de produto, assinatura, guards, ownership, Zod, `error.code` e chaves de tradução novas: N/A.

### 2. O que o código faz hoje

- `packages/internationalization/client.ts:5` importa `globalTranslations`. É o primeiro caminho para o navegador.
- `packages/shared/utils/helpers/formattedError.ts:1` faz o mesmo. É o segundo.
- Percorri os imports a partir de todos os arquivos `"use client"` (15 na web, 120 na app). Esses dois são os únicos
  pontos que chegam a `translations/`, nos dois apps.
- Os outros imports de valor de `translations/global` ficam no servidor: `server.ts:4`, `packages/email/copy.ts:1` e
  `apps/web/shared/lib/openGraph.ts:1`. Os 24 arquivos de schema, `paths.ts` e afins usam `import type`, que some no
  build. `apps/e2e/support/dictionary.ts` roda em Node.
- Os arquivos de `translations/` guardam os três idiomas no mesmo objeto. Importar `webTranslations["pt-br"]` ainda
  leva os três: 13,1 KB gzip no esbuild, com o texto em espanhol dentro. Separar só por `import` não funciona.
- O dicionário não tem funções, só dados serializáveis. Pode atravessar a fronteira servidor/cliente.

**Fatias lidas**, contadas por acesso direto no código: `apps/app` lê `apps.app`, `components`, `packages.auth` e
`packages.utils`; `apps/web` lê `apps.web`, `components` e `packages.auth`; `packages/design-system` lê só `components`;
`packages/auth` lê `packages.auth`; `packages/shared` lê `packages.auth` e `packages.utils`. Nenhum componente de um app
lê a fatia do outro. A landing importa `apps/app/shared/providers/QueryProvider`, que não lê textos.

**Quem usa `FormattedError`, e em qual runtime:**

| Chamador | Runtime | O que acontece |
|----------|---------|----------------|
| 44 arquivos de `apps/app` e `apps/web` | navegador, e SSR no caso de erro já presente no render | chamam com `locale`; precisam do texto |
| `packages/auth/provider.tsx`, `packages/design-system/providers/auth.tsx` | navegador | idem, por `handleClientError` |
| `packages/sdk/src/client/base.ts:86` | navegador e servidor | `setInterceptorError` não tem nenhum chamador hoje |
| `packages/shared/utils/decorators/formatError.ts` | nenhum | decorator sem uso |
| `apps/app/proxy.ts` e `apps/web/proxy.ts` | proxy (Node) | passam o erro cru a `handleClientError`, que devolve um texto fixo sem ler o dicionário |
| `apps/api` (25 arquivos importam o barril `@repo/shared/utils`) | Node | carrega o módulo, nunca o instancia |

Proxy e API, portanto, não precisam de textos. Basta o módulo não falhar ao ser importado sem nada registrado.

### 3. Medição

#### 3.1 JavaScript inicial e HTML (medido)

Soma dos `.js` da rota em gzip nível 9, um arquivo de cada vez, em KB de 1.000 bytes, sem o polyfill `nomodule`. O HTML
é o prerenderizado (web) ou a resposta de `next start` (app).

| Rota | JS antes | JS protótipo | Diferença | HTML antes | HTML protótipo |
|------|---------:|-------------:|----------:|-----------:|---------------:|
| web `/pt-br` | 391,1 | 307,8 | -83,3 | 19,0 | 29,3 |
| web `/en` | 391,1 | 307,8 | -83,3 | 18,7 | 28,5 |
| web `/es` | 391,1 | 307,8 | -83,3 | 19,1 | 29,6 |
| web `/pt-br/sign-up` | 429,6 | 346,4 | -83,2 | 10,9 | 22,0 |
| web `/pt-br/legal/privacy` | 348,2 | 265,0 | -83,2 | 10,2 | 20,7 |
| app `/pt-br/sign-in` | 426,8 | 352,8 | -74,0 | 8,3 | 29,8 |
| app dashboard comum | 448,3 | 374,2 | -74,1 | não medido | não medido |
| app home do admin | 444,3 | 370,2 | -74,1 | não medido | não medido |

O arquivo que contém o dicionário pesa 74,6 KB; o dicionário sozinho, 67,8 KB (esbuild, minificado). Na landing, o
Turbopack também redistribuiu outros módulos entre arquivos, e por isso a queda passa desse valor. Não identifiquei quais
módulos. O texto visível do HTML prerenderizado ficou idêntico nos três idiomas.

#### 3.2 Bytes na rede (medido)

Chromium sem interface, 1280x800, contra `next start`, somando o que trafegou. O valor de cada arquivo difere da tabela
anterior porque inclui cabeçalhos e a compressão do servidor.

| Momento na landing | Antes | Protótipo | Diferença |
|--------------------|------:|----------:|----------:|
| Primeira visita: JS | 404,9 | 320,7 | -84,2 |
| Primeira visita: HTML | 20,8 | 31,1 | +10,3 |
| Primeira visita: prefetch RSC | 19,2 | 30,7 | +11,5 |
| **Primeira visita: total** | **444,9** | **382,5** | **-62,4** |
| Recarregar a página, com o JS em cache | 42,0 | 65,4 | +23,4 |
| Abrir o menu de idioma | 20,5 | 46,2 | +25,7 |

Os textos chegam duas vezes por carga completa: no HTML e no prefetch do segmento `/$d$locale`, que o Next faz a partir
dos links da página. Antes esse segmento não era pedido em separado; com os textos ele passou a 14,4 KB. Ninguém tinha
previsto esse custo, e ele já está no total acima.

Uma página estática sem mudança responde 304 sem corpo quando o navegador manda o `ETag`, então a visita repetida à
mesma página pode custar menos que o recarregamento medido.

Na troca `pt-br` para `es` da landing, o documento foi o mesmo (sem recarga), nenhum erro apareceu no console e um
`MutationObserver` só viu o estado final em espanhol. No painel, o protótipo sem carregador **não trocou os textos**: a
tela de login continuou em português em `/es`. Isso confirma que o layout raiz da app não é refeito.

#### 3.3 As duas formas

| Critério | (a) Textos no HTML/RSC | (b) Arquivo por idioma e app |
|----------|------------------------|------------------------------|
| JS inicial na landing | -83,3 KB (medido) | igual (estimado: o mesmo código sem o dicionário) |
| Peso dos textos | web 10,0 a 10,7 KB; app 19,0 a 20,5 KB (JSON em gzip, medido) | os mesmos, uma vez só |
| Primeira visita à landing | -62,4 KB (medido) | cerca de -73 KB (estimado) |
| Carga completa repetida | +23,4 KB (medido) | cerca de 0, com URL versionada (estimado) |
| Hidratação | os textos chegam com o HTML | espera um segundo download |
| Falha de rede | não tem download a mais | página visível e sem interação se o arquivo não vier |
| SSR | usa a mesma prop | precisa dos textos no módulo de cliente só no servidor, dependendo de o bundler eliminar o ramo |
| Troca de idioma | landing pronta; painel precisa de carregador | carregador nos dois |

A forma (b) economizaria mais: cerca de 11 KB na primeira visita e 23 KB por recarregamento. Escolhi a (a) porque ela
passa do mínimo com folga, mantém `getDictionary()` síncrono desde a hidratação e não cria um jeito novo de a página
ficar sem interação. O carregador que o painel precisa para a troca de idioma já deixa o caminho aberto para a (b),
restrito ao `LocaleProvider`, se um fork medir que vale.

#### 3.4 Como repetir

O script fica fora do repositório. Salve em `/tmp/weigh.mjs`:

```js
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { join } from "node:path";

const [dist, mode, target] = process.argv.slice(2);
const gz = (content) => gzipSync(content, { level: 9 }).length;
const read = (file) => readFileSync(join(dist, decodeURIComponent(file)));
const files = new Set();
let html = null;

if (mode === "route") {
    const scope = {};
    const manifest = `server/app${target}_client-reference-manifest.js`;
    new Function("globalThis", readFileSync(join(dist, manifest), "utf8"))(scope);
    const [entry] = Object.values(scope.__RSC_MANIFEST);
    const build = JSON.parse(readFileSync(join(dist, "build-manifest.json"), "utf8"));
    for (const f of [...build.rootMainFiles, ...Object.values(entry.entryJSFiles).flat()]) files.add(f);
} else {
    const headers = process.env.COOKIE ? { cookie: process.env.COOKIE } : {};
    html = target.startsWith("http")
        ? await (await fetch(target, { headers })).text()
        : readFileSync(target, "utf8");
    for (const [tag, src] of html.matchAll(/<script\b[^>]*\bsrc="\/_next\/([^"?]+\.js)[^>]*>/g)) {
        if (!/nomodule/i.test(tag)) files.add(src);
    }
}

let total = 0;
for (const f of files) total += gz(read(f));
const spanish = [...files].filter((f) => read(f).includes("No se pudo"));
console.log(`${files.size} arquivos, JS ${(total / 1000).toFixed(1)} KB gzip`);
if (html) console.log(`HTML ${(gz(html) / 1000).toFixed(1)} KB gzip`);
console.log(`arquivos com espanhol: ${spanish.length}`);
```

O build usa variáveis fictícias na linha de comando. Rode em `apps/web` e em `apps/app`:

```bash
NEXT_TELEMETRY_DISABLED=1 NEXT_PUBLIC_API_URL=http://localhost:3002 \
NEXT_PUBLIC_APP_URL=http://localhost:3000 NEXT_PUBLIC_WEB_URL=http://localhost:3001 \
NEXT_PUBLIC_FIREBASE_PROJECT_ID=demo-next-boilerplate NEXT_PUBLIC_FIREBASE_API_KEY=demo-key \
NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 \
NEXT_PUBLIC_PRODUCT_MODE=subscription npx next build

node /tmp/weigh.mjs apps/web/.next html apps/web/.next/server/app/pt-br.html
node /tmp/weigh.mjs apps/app/.next route "/[locale]/(authenticated)/(common)/(pages)/page"
```

- **JS do dashboard, sem sessão:** o modo `route` lê o manifesto do build. Na home da landing e no login da app,
  antes e depois, deu o mesmo número que o HTML.
- **HTML do dashboard, com sessão:** build de produção com os emuladores ligados, login normal e
  `COOKIE="<cookies da sessão>" node /tmp/weigh.mjs apps/app/.next html http://localhost:3000/pt-br`. Não grave o cookie
  em arquivo. O esperado é um acréscimo perto do login: 21,5 KB.
- **Antes:** a tabela 3.1 já serve de base. O `/test` mede só o depois, com as mesmas variáveis.

O script acima, rodado em `c587662b`, devolve os números da coluna "antes": 391,1 e 19,0 KB na landing, 448,3 KB no
dashboard.

### 4. Leituras fora do React, SSR e hidratação

- **Registro por idioma.** `registry.ts` guarda um `Map<Locale, dicionário>`. No servidor o módulo é compartilhado entre
  requisições, mas a chave é o idioma e o conteúdo é público e igual para todos. A requisição lê pelo idioma do contexto
  React, como hoje (`client.ts:43-48`). Nenhum "idioma atual" fica guardado no servidor.
- **Navegador.** `lastRenderedBrowserLocale` continua dizendo o idioma ativo para callbacks. Ele vai para o registro, para
  o `FormattedError` ler também.
- **Hidratação.** Servidor e navegador recebem a mesma prop e registram antes de renderizar os filhos.
- **Idioma do provider.** Regra única nos dois lados: usa o segmento da URL se ele for suportado **e** já estiver
  registrado; senão, usa o idioma que veio do servidor. Isso cobre o 404 da raiz da app, onde não há segmento e o
  servidor resolve pelo cookie.
- **`FormattedError`** continua síncrono e com a mesma assinatura. Procura o idioma pedido e, se ele não estiver no
  registro, usa o ativo. Sem nada registrado (proxy, API), cai na mensagem fixa que já existe em `formattedError.ts:30`.
- **`global-error.tsx`.** Quase sempre o erro acontece depois de um layout ter sido renderizado no navegador, e o registro
  já tem os textos. Se o próprio layout falhou, a tela busca os textos pela rota estática. Enquanto carrega, ou se a
  busca falhar, mostra "500" e um link com o nome do produto. Assim nada fica em branco e nenhum outro idioma é embutido.

### 5. Troca de idioma

- **Landing:** o layout está em `[locale]`, então a navegação já traz os textos novos junto com a tela.
- **Painel:** `LanguageSwitcher.tsx:46-57` passa a carregar os textos de `/api/dictionary/app/<idioma>` e só então chama
  `router.push`. A tela atual fica no lugar durante o download. Se ele falhar, `window.location.assign` faz uma carga
  completa, e o servidor entrega tudo no idioma novo.
- **Outro caminho para um idioma não carregado no painel:** não achei nenhum no código. Se um fork criar, o provider
  mantém o idioma anterior nos componentes de cliente, busca o novo num efeito e re-renderiza.
- **Voltar do navegador:** o idioma anterior continua no registro.

No layout `single`, a landing reescreve para o painel só os caminhos listados em `packages/next-config/app-layout.ts`
(`APP_ZONE_PATH_PREFIXES`). Sem incluir `/api/dictionary/app` ali, a troca de idioma daria 404 nesse modo. O teste
`appZoneContract.test.ts` já falha se a rota for criada fora de `/api/auth`, e muda junto.

A regra "nunca `fetch` cru" vale para a `apps/api`. Esta rota é do próprio app, como `/api/auth/session`, que
`packages/auth/provider.tsx:180` já chama com `fetch`.

### 6. Segurança

A rota devolve textos públicos, que hoje já vão no JavaScript de qualquer visitante. Só aceita os três idiomas
(`dynamicParams = false`) e não lê sessão. A CSP da landing já permite `connect-src 'self'`, e a do painel usa o mesmo
construtor. Nada muda na impersonação; `router.refresh()` volta a trazer os textos do painel (cerca de 20 KB) a cada
troca de contexto.

### 7. Testes

Todos em Vitest, sem app de pé.

| Teste | Nível | O que prova |
|-------|-------|-------------|
| `apps/web/__tests__/clientDictionaryGraph.test.ts` e o par em `apps/app` | grafo de imports | nenhum arquivo `"use client"` chega a `translations/` por import de valor, inclusive `import()` |
| `internationalization/__tests__/clientDictionary.test.ts` | função pura | um idioma, um app, sem `email`; os três idiomas têm as mesmas chaves |
| `internationalization/__tests__/localeProvider.test.ts` (ajustar) | render | casos atuais, mais: prop registra antes dos filhos, concorrência com dicionários diferentes, segmento não registrado |
| `internationalization/__tests__/registry.test.ts` | função pura | ordem de busca e registro vazio |
| `shared/__tests__/formattedErrorDictionary.test.ts` | função pura | idioma pedido, idioma ativo, registro vazio |
| `apps/app/__tests__/languageSwitcherLoad.test.tsx` | componente | carrega antes de navegar; na falha, carga completa |
| `apps/*/__tests__/globalErrorDictionary.test.tsx` | componente | com registro, sem registro e com falha de rede |
| `apps/*/__tests__/dictionaryRoute.test.ts` | handler | devolve um idioma e um app |
| `appZoneContract`, `appLayout`, `nextConfigRewrites` (ajustar) | função pura | caminho novo no layout `single` |

O teste de grafo roda em cada app porque o turbo calcula o cache do `test` por workspace e dependências: um teste num
pacote não rodaria de novo quando só o app mudasse. Validei a ideia com um script descartável: na branch atual ele acusa
os dois caminhos (`client.ts` e `formattedError.ts`) nos dois apps; no protótipo não acusa nenhum. Levou menos de 0,3 s
por app, sem import não resolvido.

A paridade (`parity.test.ts`) não muda. Os cerca de 40 testes que montam `LocaleProvider` sem props continuam válidos,
porque o setup de cada workspace registra os três idiomas. Os que usam `vi.resetModules()` com o módulo de cliente
(`accountTabs`, `commonNavRoutes`, `docsUrlEnv`) e os dois `apiClientUrl` podem precisar registrar de novo depois do reset.

## Etapa 2: blueprint técnico

### `packages/internationalization`

**`registry.ts`** (novo; sem `"use client"`, porque proxy e API também o importam)

```ts
import type { IGetDictionaryResponse, Locale } from "./utils";

type Dictionary = IGetDictionaryResponse["dictionary"];

const dictionaries = new Map<Locale, Dictionary>();
let activeBrowserLocale: Locale | null = null;

export function registerDictionary(locale: Locale, dictionary: Dictionary): void;
export function hasDictionary(locale: Locale): boolean;
export function setActiveBrowserLocale(locale: Locale): void;
export function getActiveBrowserLocale(): Locale | null;
export function readDictionary(locale?: Locale): Dictionary | undefined;
```

- `registerDictionary` mantém o objeto já registrado, para `dictionary` seguir estável em `useMemo`. Em desenvolvimento
  substitui, para a edição de um texto aparecer sem recarregar.
- `readDictionary`: idioma pedido, depois o ativo no navegador, depois o primeiro registrado na ordem de `locales`.
- `setActiveBrowserLocale` não faz nada no servidor.

**`clientDictionary.ts`** (novo; função pura, usada pelo servidor e pelos testes)

```ts
export type ClientApp = "app" | "web";
export type ClientDictionary = { locale: Locale; dictionary: IGetDictionaryResponse["dictionary"] };

export function pickClientDictionary(app: ClientApp, locale: Locale): ClientDictionary {
    const { apps, components, packages } = globalTranslations[locale];
    const dictionary = {
        apps: { [app]: apps[app] },
        components,
        packages: { auth: packages.auth, utils: packages.utils },
    };
    return { locale, dictionary: dictionary as IGetDictionaryResponse["dictionary"] };
}
```

O tipo continua o completo, e com isso os chamadores não mudam. Ler a fatia do outro app compila e falha em execução;
quem pega isso é o setup de teste, que registra só a fatia do próprio app.

**`server.ts`**: exporta `getClientDictionary(app, locale)`, que valida o idioma e chama `pickClientDictionary`. O
`server-only` impede que um componente de cliente o importe.

**`client.ts`**

```diff
-import { globalTranslations } from "./translations/global";
+import { getActiveBrowserLocale, hasDictionary, readDictionary, registerDictionary, setActiveBrowserLocale } from "./registry";

-export function LocaleProvider({ children }) {
+type LocaleProviderProps = {
+    readonly app?: ClientApp;
+    readonly clientDictionary?: ClientDictionary;
+    readonly children: ReactNode;
+};
+export function LocaleProvider({ app, clientDictionary, children }: LocaleProviderProps) {
```

- Registra `clientDictionary` durante o render e escolhe o idioma pela regra da seção 4.
- `getDictionary`, `useDictionary` e `getDictionaryForLocale` mantêm nome e retorno. Sem nada registrado, lançam um erro
  que diz para montar o `LocaleProvider` com `clientDictionary`.
- `loadClientDictionary(app, locale): Promise<void>`: devolve na hora se o idioma já está registrado; senão faz `fetch`,
  confere `response.ok` e registra. Reaproveita a promessa em andamento e a descarta se falhar.
- `useStandaloneDictionary(app): { locale; dictionary: Dictionary | null }`: para o `global-error`. Chama
  `loadClientDictionary` num efeito quando faltar o idioma e engole a falha, deixando `null`.
- Importe só os **tipos** de `clientDictionary.ts` (`import type`). O teste de grafo acusa se virar import de valor.

**`testing/registerDictionaries.ts`** (novo): `registerAllDictionaries(app)` registra os três idiomas.
**`testing/clientImportGraph.ts`** (novo): `findTranslationImports(appDir)` devolve as cadeias de import, para a mensagem
de falha dizer por onde o texto entrou. Lê com `typescript`, que já é devDependency do pacote. Ignora `import type`,
resolve `@/`, `@repo/*` (pelo `exports` de cada pacote) e caminhos relativos, e falha se algum desses não resolver.

**`package.json`**: exports `./registry`, `./testing/registerDictionaries` e `./testing/clientImportGraph`.

### `packages/shared`

```diff
-import { globalTranslations } from "@repo/internationalization/translations/global";
-import type { Locale } from "@repo/internationalization/utils";
+import { readDictionary } from "@repo/internationalization/registry";
+import type { IGetDictionaryResponse, Locale } from "@repo/internationalization/utils";
...
-    translations: (typeof globalTranslations)[keyof typeof globalTranslations];
-    constructor(error: unknown, locale: Locale = "pt-br") {
-        this.translations = globalTranslations[locale];
+    translations: IGetDictionaryResponse["dictionary"] | undefined;
+    constructor(error: unknown, locale?: Locale) {
+        this.translations = readDictionary(locale);
```

O corpo já usa `this.translations?.`, e `handleClientError.ts:5` também; não há outro leitor de `.translations`. Tirar o
padrão `"pt-br"` faz o erro sem idioma seguir o idioma ativo.

### `packages/next-config`

`app-layout.ts`: `APP_ZONE_PATH_PREFIXES` ganha `"/api/dictionary/app"`.

### `apps/web`

- `app/[locale]/layout.tsx`: `<LocaleProvider app="web" clientDictionary={getClientDictionary("web", locale)}>`.
  Não use `getDictionary()` do servidor aqui: ele lê cookie e header e tiraria a landing do prerender.
- `app/api/dictionary/web/[locale]/route.ts` (novo):

```ts
export const dynamic = "force-static";
export const dynamicParams = false;
export const generateStaticParams = () => locales.map((locale) => ({ locale }));

export async function GET(_request: Request, { params }: { params: Promise<{ locale: string }> }) {
    return Response.json(getClientDictionary("web", resolveLocale((await params).locale)));
}
```

- `app/global-error.tsx`: usa `useStandaloneDictionary("web")` e o estado sem textos da seção 4 (`getBrand().name`).
- `vitest.setup.ts` (novo) com `registerAllDictionaries("web")`, ligado em `vitest.config.mts`.

### `apps/app`

- `app/layout.tsx`: `clientDictionary={getClientDictionary("app", locale)}`, com o `locale` que o layout já resolve.
- `app/api/dictionary/app/[locale]/route.ts` (novo): igual à da web.
- `app/global-error.tsx`: igual ao da web, com `homePath` que já usa `commonHomePath(locale)`.
- `shared/components/ui/LanguageSwitcher.tsx`:

```diff
-    const switchLanguage = (newLocale: string) => {
+    const switchLanguage = async (newLocale: Locale) => {
         ...
-        router.push(newPath);
+        try {
+            await loadClientDictionary("app", newLocale);
+        } catch {
+            window.location.assign(newPath);
+            return;
+        }
+        router.push(newPath);
     };
```

  Dois cliques seguidos em idiomas diferentes: só o último navega. Guarde o idioma pedido num `ref` e confira depois do
  `await`.
- `vitest.setup.ts`: acrescenta `registerAllDictionaries("app")`.

### `packages/design-system`

`vitest.setup.ts` (novo) com `registerAllDictionaries("app")`, ligado em `vitest.config.mts`. Nenhum componente muda.

### Documentação

`docs/ARCHITECTURE.md` (seção de internacionalização), `apps/app/CLAUDE.md:64`, `AGENTS.md:25` e
`.claude/skills/i18n-sync/SKILL.md:13`: o cliente lê do registro, e importar `translations/` em código de navegador é
proibido, com o teste que cobra. `docs/RESEARCH-tanstack-vs-next.md:42`: marcar o item como resolvido.

### Quantos arquivos mudam

| Grupo | Arquivos |
|-------|---------:|
| Dos 137 que importam o módulo de cliente | 3 |
| Outro código de produção existente (layouts, `client`, `server`, `package.json`, `formattedError`, `app-layout`) | 7 |
| Código de produção novo (`registry`, `clientDictionary`, duas rotas) | 4 |
| Apoio de teste, setups, testes e documentação | cerca de 25 |

### Ordem de tarefas

1. Escrever o apoio de grafo e os dois testes; ver os dois falharem pelos dois caminhos.
2. `registry`, `clientDictionary`, `server`, `client` e os testes do pacote.
3. `FormattedError`.
4. `app-layout`.
5. Web: layout, rota, `global-error`, setup.
6. App: layout, rota, `global-error`, seletor, setup.
7. Setup do design system; rodar `pnpm turbo run lint typecheck test`.
8. Build da web e da app; medir com o script da seção 3.4. **Critério de parada:** se a home da landing tiver menos de
   25 KB de ganho líquido (JS menos o crescimento do HTML e do prefetch), pare e devolva para encerrar a spec.
9. Documentação.

### Commits

Entre o commit 1 e os dos apps, os layouts ainda não passam os textos. Só a branch completa funciona; a ordem segue a
regra de um commit por pacote.

1. `feat(internationalization): keep client dictionaries in a per-locale registry`
2. `refactor(shared): translate api errors from the client dictionary registry`
3. `feat(next-config): rewrite the panel dictionary route in the single layout`
4. `test(design-system): register dictionaries in the test setup`
5. `perf(web): send only the active locale and landing copy to the browser`
6. `feat(app): load the next locale before switching languages`
7. `perf(app): send only the active locale and panel copy to the browser`
8. `docs: describe how client dictionaries reach the browser`
9. `docs(features): client-dictionary-splitting`

### Ambiente e infra

Nenhuma variável, índice ou serviço novo.

## Riscos

| Risco | Tratamento |
|-------|------------|
| Carga completa repetida cresce (+23,4 KB na landing) | aceito e medido; vai ao relatório |
| Fork com dicionário grande incha o HTML | a forma (b) cabe no `LocaleProvider`; anotar em `ARCHITECTURE.md` |
| Rota do painel ausente no layout `single` | `APP_ZONE_PATH_PREFIXES` e teste de contrato |
| Aba aberta durante um deploy recebe textos de outra versão ao trocar de idioma | aceito: exige chave removida entre versões |
| Componente lê texto sem provider | erro explícito em vez de `undefined`; setup de teste por app |
| Abrir o menu de idioma da landing busca os outros idiomas (+25,7 KB) | aceito: só depois do clique, e deixa a troca imediata |
| `crud-code-generator` em outra branch | a forma de ler não muda; o código gerado continua válido |

## O que o `/test` confere

Fluxos em 1280 e 390 px, claro e escuro, nos três idiomas.

1. Abrir `/pt-br` na landing. Nenhum `.js` baixado contém "No se pudo", e nem o HTML nem os `.js` contêm um texto
   exclusivo de `en` ou `es`. Repetir em `/en` e `/es`. O texto fixo em português de `formattedError.ts:30` aparece em
   qualquer idioma e não conta.
2. O HTML e os `.js` da landing não têm texto do painel; os do painel não têm texto da landing.
3. Trocar de idioma na landing e no painel logado: mesmo documento, sem tela em branco, sem mistura. No painel, conferir
   menu lateral, barra superior, breadcrumb, menu da conta e banner de cookies.
4. No painel, bloquear `/api/dictionary/app/*` e trocar de idioma: a página recarrega inteira no idioma novo.
5. Trocar de idioma, usar Voltar e Avançar: os textos acompanham a URL.
6. Provocar erro da API nos dois apps (login errado, formulário inválido) nos três idiomas, antes e depois de trocar de
   idioma: o toast sai no idioma ativo.
7. `global-error` nos dois apps, com os textos registrados e com a busca bloqueada ("500" e link com o nome do produto).
8. 404 da landing e 404 da raiz da app.
9. Impersonação e troca de painel comum/admin depois de mudar o idioma.
10. Layout `single`: `/api/dictionary/app/es` responde pelo domínio da landing.
11. Reintroduzir o import de `translations/global` em `client.ts` e depois em `formattedError.ts`: o teste de grafo falha
    nos dois casos. Desfazer.
12. Pesos depois, com o script da seção 3.4: home da landing e dashboard, JS e HTML.
13. Bytes de RSC no carregamento do dashboard, que ainda não foram medidos.
14. Console sem erro de hidratação nas telas acima.

## Decisões tomadas

| # | Decisão | Regra | Alternativa descartada |
|---|---------|-------|------------------------|
| 1 | Levar a spec adiante: 62,4 KB líquidos contra o mínimo de 25 KB | spec | encerrar com o número registrado |
| 2 | Textos pela prop do layout, forma (a) | menor impacto | arquivo por idioma: poupa mais 11 KB na primeira visita e 23 KB por recarga, mas a hidratação passa a esperar um download |
| 3 | Manter os três idiomas no mesmo arquivo de origem | padrão do repo | separar ou gerar arquivos por idioma |
| 4 | Painel carrega o idioma novo antes de navegar | spec ("sem tela em branco nem texto misturado") | recarregar a página inteira a cada troca |
| 5 | Rota estática para os textos | padrão do repo (`/api/auth/*`) | Server Action, que o repositório evita para dicionário (`serverOnly.test.ts`) e que exige configurar origens no layout `single` |
| 6 | **Produto, texto visível:** `global-error` sem textos mostra "500" e o nome do produto | menor impacto | embutir os três idiomas nessa tela, o que descumpre o corte |
| 7 | `FormattedError` mantém a assinatura e lê o registro | spec (mesma forma de ler) | receber o dicionário em cada chamada, mudando 44 arquivos |
| 8 | Tipo do dicionário continua completo | menor impacto | tipo por app, com mudança em schemas e hooks |
| 9 | Regressão por grafo de imports, por app | política (teste mais barato) | ler o resultado do build, que exige `next build` |
| 10 | **Escopo:** textos de e-mail saem do navegador | spec | mantê-los |
| 11 | **Escopo:** páginas legais continuam nos textos do cliente (1,2 KB gzip) | spec (separar por rota está fora) | excluí-las; rodapé, cadastro e lista de espera leem parte delas |

## Perguntas em aberto

Nenhuma.

## Não verificado

- HTML e RSC do dashboard com sessão. O JS dele foi medido pelo manifesto.
- A troca de idioma do painel com o carregador: o protótipo só provou que sem ele não funciona.
- A forma (b) não foi prototipada; os números dela são estimativas a partir do JSON medido.
- `global-error` nos dois estados.
- Testes existentes com o registro novo. Rodei apenas os builds.
