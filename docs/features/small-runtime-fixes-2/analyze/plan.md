# Plano: small-runtime-fixes-2

Tarefa direta, sem spec. Junta cinco correções pequenas da fila autônoma de `specs/reference/AUDIT.md`
(itens 9 a 13, `AUDIT.md:908-912`, montada sobre `e0932a1`). O achado de origem do item B está em
`AUDIT.md:3064`. Branch: definida pelo `/review`. Infra: nenhuma.

| item | slug da fila | app | tamanho |
|------|--------------|-----|---------|
| A | `web-segment-404-skip-home` | `apps/web` | P |
| B | `table-paginator-announcement-clear` | `packages/design-system` | P |
| C | `app-api-url-required` | `apps/app` | P |
| D | `firebase-mock-config-error-copy` | `packages/auth` + `docs/SETUP.md` | P |
| E | `web-icon-404` | `apps/web` | P |

Os itens não disputam arquivo entre si, salvo A e E, que tocam arquivos diferentes da mesma app
(`(home)/page.tsx` e `proxy.ts`). Cada item vira um commit próprio.

---

## Etapa 1: análise

### 1. Contexto, objetivo e corte

**A. O 404 de um segmento que não é idioma carrega a home inteira.** O pedido de `/favicon.ico` (o matcher
do proxy o exclui, `apps/web/proxy.ts:61`) ou de `/api` (o proxy deixa passar, `isApiPath` em
`proxy.ts:65-67` e `:94`) chega a `app/[locale]` com `locale = "favicon.ico"` e casa com a home. O layout
recusa o segmento (`apps/web/app/[locale]/layout.tsx:27`) e o `generateMetadata` da home também
(`(home)/page.tsx:22`, corrigido em `small-runtime-fixes`), mas o componente `Home` (`(home)/page.tsx:31`)
não recebe `params` e não chama `ensureSupportedLocale`. O Next renderiza layout e página em paralelo, então
o payload do 404 leva o RSC da home (cerca de 50 KB, segundo a fila).

Objetivo: `Home` recebe `params` e chama `ensureSupportedLocale` antes de qualquer outra coisa, como o
`generateMetadata` ao lado. O helper já existe (`apps/web/shared/lib/localeSegment.ts:9-14`).

**B. A região viva do paginador guarda o último anúncio.** A `Table` anuncia "Página X de N" num `span`
`sr-only` com `aria-live="polite"` (`packages/design-system/components/ui/table.tsx:483-485`), preenchido por
`goToPage` (`table.tsx:213-216`) e esvaziado só quando a busca muda (`updateSearch`, `table.tsx:192-197`).
Depois de navegar, a árvore de acessibilidade tem o texto visível (`data-slot="table-page-status"`,
`table.tsx:480-482`) e a região com o mesmo texto, e um leitor de tela no modo de navegação pode ler o par
(`AUDIT.md:3064`).

Objetivo: a região se esvazia alguns segundos depois de cada anúncio. Proposta: constante
`PAGE_ANNOUNCE_CLEAR_MS = 5000` ao lado de `SEARCH_ANNOUNCE_DELAY_MS` (`table.tsx:79`) e um `useEffect`
que, com `pageAnnouncement` não vazio, agenda `setPageAnnouncement("")` e limpa o temporizador no cleanup.
Cinco segundos dão folga para a fila de fala do leitor de tela, que lê o texto no momento da mutação. A
remoção de texto numa região `polite` não é anunciada (o `aria-relevant` padrão é `additions text`).

Efeito colateral aceito: depois do esvaziamento, repetir uma ação que gera o mesmo texto volta a anunciar.
Hoje o React não altera o estado quando o texto é igual e o leitor fica mudo.

**C. Sem `NEXT_PUBLIC_API_URL`, a app chama a si mesma.** `apps/app/shared/lib/client.ts:4` passa
`process.env.NEXT_PUBLIC_API_URL as string` ao SDK. Sem a variável o `baseURL` do axios fica `undefined`
(`packages/sdk/src/client/base.ts:28`), a chamada vai para um caminho relativo e bate no Next da própria app,
que devolve HTML ou 404. A pessoa vê "erro inesperado" e não tem pista de que falta uma variável.

A variável é obrigatória na app (`docs/FORKING.md:508`, `docs/SETUP.md:69`) e o `.env.example` já traz
`http://localhost:3002` (`apps/app/.env.example:73`). Não é feature opt-in, mas o build e os testes não
podem passar a depender dela: o CI roda `lint typecheck test test:emulator` sem `.env`
(`.github/workflows/ci.yml:53`) e o `/test` de rodadas anteriores fez build sem variáveis. Por isso a falha
fica no momento da chamada, não no import:

- `client.ts` lê `process.env.NEXT_PUBLIC_API_URL || ""` (string vazia é ausência, `cycle-policy` §3).
- Sem URL, registra um interceptor de requisição no `restClient` do `apiClient` que rejeita com um
  `AxiosError` de código `ERR_API_URL_NOT_CONFIGURED` e mensagem que nomeia a variável, e escreve essa
  mensagem uma vez com `console.error` (permitido pelo `biome.jsonc:33-37`). Nenhuma requisição sai.
- A UI continua com a cópia traduzida de erro inesperado: `FormattedError` trata `AxiosError` sem resposta
  com o fallback do dicionário (`packages/shared/utils/helpers/formattedError.ts:47-50`). Um `Error` comum
  mostraria a mensagem em inglês no toast (`formattedError.ts:52-54`), por isso o `AxiosError`.
- Com a variável preenchida, nada muda: nenhum interceptor, mesmo `baseURL`.

O `apps/app/env.ts` fica como está. O pacote `docs-and-manifest-hygiene` vai editá-lo antes (remove
`RESEND_*`), e este plano não depende das linhas dele.

**D. O login em `next dev` sem as variáveis do Firebase mostra o código cru.** Em desenvolvimento sem as
variáveis obrigatórias, `resolveClientConfig` devolve `MOCK_CONFIG` (`packages/auth/client.ts:59-64`,
`:126-128`). O Firebase inicializa com a chave `mock`, o login vai à rede e volta com um código que o
dicionário não conhece, e o toast mostra o código. Em produção o mesmo caso já tem modo degradado:
`resolveClientConfig` devolve `null`, `getFirebaseApp` lança `AuthClientNotConfiguredError` com o código
`auth/client-not-configured` (`client.ts:99-111`, `:143-145`), e o `FormattedError` traduz pelo dicionário
de erros do Firebase (`formattedError.ts:150-166`). As três traduções existem
(`packages/internationalization/translations/packages/auth/index.ts:43-44`, `:90-91`, `:140-141`). As
assinaturas de estado de auth já tratam o cliente sem configuração (`notifySignedOut`, `client.ts:182-192`,
e `client.ts:311-336`).

Objetivo: desenvolvimento passa a seguir o modo degradado de produção. Remove `MOCK_CONFIG`, o ramo
`NODE_ENV === "development"` e o `console.warn` do ramo mock (`client.ts:147-152`). Quem roda `next dev`
sem variáveis vê "O login não está disponível neste ambiente." (e o equivalente em en/es), e o console
recebe o aviso de `reportNotConfiguredOnce` (`client.ts:159-178`). Nenhuma chave de tradução nova.

O emulador continua igual: `authEmulatorOrigin()` vem antes (`client.ts:122-124`) e devolve
`EMULATOR_CONFIG`. O e2e usa o emulador (`apps/e2e/support/stackEnv.ts:30-31`).

`docs/SETUP.md:59` afirma que em dev o cliente cai num app "mock"; a frase muda junto.

**E. O 404 de `/pt-br/-/icon.png` na landing.** O `/test` de `dev-runtime-resilience` viu esse 404 no
`errors-in-console` do Lighthouse (`docs/features/dev-runtime-resilience/test/report.md:83-85`). A causa,
lida no código do Next 16.4.6 (`apps/web/package.json:28`):

1. Os ícones ficam em `apps/web/app/[locale]/icon.png` e `apple-icon.png`, um arquivo estático de metadata
   debaixo de segmento dinâmico.
2. Para esse caso o Next preenche o segmento dinâmico com `-` e exporta o arquivo uma vez só:
   `fillMetadataSegment('/a/[slug]', {}, 'icon.png', true) -> '/a/-/icon.png'`
   (`node_modules/next/dist/esm/lib/metadata/get-metadata-route.js`, `fillMetadataSegment` e
   `getStaticMetadataPrerenderPathname`; o loader usa `fillStaticMetadataSegment` em
   `build/webpack/loaders/next-metadata-image-loader.js:112`). O `<link rel="icon">` aponta para
   `/-/icon.png?<hash>`.
3. O proxy da landing roda nesse caminho (o matcher em `proxy.ts:60-62` não o exclui), vê `-` como primeiro
   segmento, que não é idioma, e redireciona para `/pt-br/-/icon.png` (`proxy.ts:112-124`). Esse caminho
   não existe e cai em `[...rest]`, que responde 404.

A `apps/app` não tem o problema porque os ícones dela ficam em `apps/app/app/icon.png`, fora de segmento
dinâmico, e o proxy dela deixa passar caminho com extensão (`apps/app/proxy.ts:135-145`).

Objetivo: o proxy da landing deixa passar `/-/...` como já deixa `/api`: sem idioma, sem Arcjet, só os
cabeçalhos de segurança. Um helper `isStaticMetadataPath(pathname)` (`pathname.startsWith("/-/")`) entra
na condição de `proxy.ts:94`. Nenhuma página da landing começa com `-`.

Hipótese a medir no `/test`: `curl -sI http://localhost:3001/-/icon.png` responde hoje 307 para
`/pt-br/-/icon.png`, e depois 200 `image/png`. Se o 307 não se reproduzir em `main`, o item fecha com a
medição e o código volta (critério da fila).

**Fora de escopo**

- Esvaziar o mesmo padrão em `apps/web/shared/lib/client.ts:4`. Na landing a variável é opcional
  (`apps/web/.env.example:49` publica vazia, `apps/web/env.ts:16`) e o catálogo de planos já checa
  (`apps/web/shared/lib/planCatalog.ts:40`). Vira achado se alguém confirmar outra chamada sem guarda.
- `apps/app/lib/server/sessionAuthority.ts:5` e `apiServerClient.ts:24` recebem a mesma variável.
  O segundo já devolve `null` sem ela; o primeiro fica como está.
- Tornar `NEXT_PUBLIC_API_URL` obrigatória no `env.ts` tipado (pergunta 1).
- Mover os ícones da landing para `apps/web/app/` (pergunta 4).
- Mudar o tempo de fala da busca da `Table` ou o foco do paginador.

### 1.1 Fontes

`specs/reference/AUDIT.md:908-912` (fila), `:1040-1042` (lotes), `:3064` (achado do paginador);
`docs/features/dev-runtime-resilience/test/report.md:83-85` (404 do ícone);
`docs/features/small-runtime-fixes/analyze/plan.md` (item C de lá, o `generateMetadata` da home). O código do
Next foi lido em `apps/web/node_modules/next/dist/esm/`. Nenhuma referência inacessível.

### 1.2 Apps, área e modo de produto

| item | app | área | modo `subscription`/`simple` |
|------|-----|------|------------------------------|
| A | `apps/web` | pública | indiferente |
| B | `@repo/design-system` (tabelas paginadas de `apps/app`, como `/admin/users`) | comum e admin | indiferente |
| C | `apps/app` | todas as telas que chamam a API | indiferente |
| D | `@repo/auth` (login de `apps/app` e `apps/web`) | pública | indiferente |
| E | `apps/web` | pública | indiferente |

Nenhum depende de assinatura ou plano.

### 2. Dados (Firestore)

N/A. Nenhum item lê ou grava documento.

### 3. Contrato `@repo/sdk`

N/A. O item C usa o `restClient` público do `BaseClient` (`base.ts:24`) sem mudar o SDK.

### 4. API

N/A. Nenhuma rota, guard ou `error.code` novo. O `ERR_API_URL_NOT_CONFIGURED` do item C é código de
`AxiosError` no navegador, não sai da API e não entra em `apiErrors`.

### 5. Front

- A: `apps/web/app/[locale]/(home)/page.tsx` (assinatura de `Home`).
- B: `packages/design-system/components/ui/table.tsx` (constante + efeito).
- C: `apps/app/shared/lib/client.ts`.
- E: `apps/web/proxy.ts`.

Sem rota, hook, `queryKey` ou formulário novo. Estados de tela não mudam, salvo a cópia do toast em D.

### 6. i18n

Nenhuma chave nova. D passa a usar `packages.auth.provider.firebase.error["auth/client-not-configured"]`,
que já existe nos três idiomas.

### 7. Autorização e segurança

- E: o caminho `/-/...` deixa de passar pelo Arcjet. É arquivo estático de metadata e continua com os
  cabeçalhos de segurança, como `/api`. Bot que pedir `/-/qualquer` recebe 404 do Next.
- C: nenhuma requisição sai sem URL, então nenhum token vai para a própria app por engano.
- Impersonação: nenhum item toca.

### 8. Testes

| item | teste | nível | o que prova |
|------|-------|-------|-------------|
| A | `apps/web/__tests__/localeSegment.test.ts`, novo `describe("home page")` | unitário, `notFound` mockado | `Home({ params })` com `favicon.ico` e `api` lança `NEXT_NOT_FOUND` sem chamar `getDictionary`; com `pt-br` não chama `notFound` |
| B | `packages/design-system/__tests__/tablePagination.test.tsx`, no `describe("anúncio da página da Table")` | componente, jsdom, `vi.useFakeTimers` | depois de "Próxima" a região tem "Página 2 de 3"; em `PAGE_ANNOUNCE_CLEAR_MS - 1` ainda tem; em `PAGE_ANNOUNCE_CLEAR_MS` está vazia; o texto visível continua; um segundo clique antes do prazo reinicia a contagem; desmontar zera `vi.getTimerCount()` |
| C | `apps/app/__tests__/apiClientUrl.test.ts` (novo) | unitário, `vi.stubEnv` + `vi.resetModules` + import dinâmico | sem a variável e com `""`: `apiClient.request` rejeita com `code === "ERR_API_URL_NOT_CONFIGURED"`, um adapter falso no `restClient.defaults.adapter` não é chamado, `console.error` uma vez; com a variável: `restClient.defaults.baseURL` é a URL e o adapter é chamado |
| D | `packages/auth/__tests__/firebaseClient.test.ts` | unitário (já existe) | o `describe("configuração incompleta em desenvolvimento")` passa a esperar `AuthClientNotConfiguredError` e `initializeApp` não chamado; a linha "desenvolvimento sem as variáveis" do `isAuthClientConfigured` passa a `false`; o teste de aviso troca `console.warn` do mock pelo de `reportNotConfiguredOnce` (configuração parcial vai para `console.error`, `client.ts:168-172`) |
| E | `apps/web/__tests__/proxyLocale.test.ts` | unitário (já existe) | `proxy(makeRequest("/-/icon.png"))` não redireciona (sem `location`), não grava cookie `x-locale` e traz os cabeçalhos de segurança; `/-/apple-icon.png` idem; `/pricing` continua redirecionando |

Nenhum teste precisa de emulador ou app de pé.

### 8.1 O que o `/test` percorre

- A: build de produção da landing (`pnpm --filter web build && pnpm --filter web start`). `curl -s
  http://localhost:3001/favicon.ico | wc -c` e `curl -s http://localhost:3001/api | wc -c`, com status 404
  nos dois, antes (em `e0932a1`) e depois; o HTML depois não contém texto do hero
  (`dictionary.apps.web.pages.home`). Sem navegador.
- B: `/admin/users` (ou a página de playground da `Table`, se houver) com mais de uma página. Clicar
  "Próxima", conferir a árvore de acessibilidade do `agent-browser` logo depois (texto duas vezes) e após 6 s
  (texto uma vez). Três idiomas pela cópia de `pageStatus`. Leitor de tela real fica 🔒.
- C: `pnpm --filter app dev` com `NEXT_PUBLIC_API_URL=""`. Abrir uma tela que lista dados: o console mostra
  a mensagem com o nome da variável, o painel de rede não tem chamada relativa para `/entities` (ou
  equivalente) na porta 3000, e o toast mostra a cópia traduzida de erro inesperado. Com a variável, a
  mesma tela carrega.
- D: `next dev` da landing e da app sem `NEXT_PUBLIC_FIREBASE_*` e sem emulador. Tentar login: toast "O
  login não está disponível neste ambiente." em pt-br, "Sign-in is not available in this environment." em
  en e "El inicio de sesión no está disponible en este entorno." em es; nenhuma chamada a
  `identitytoolkit.googleapis.com`. Light, dark e 390 px numa passada.
- E: `curl -sI http://localhost:3001/-/icon.png` e `/-/apple-icon.png` em build, antes e depois (307 →
  200 `image/png`). `pnpm lighthouse` sem o 404 no `errors-in-console` (o 401 de
  `/api/auth/custom-token` continua e está fora de escopo).

### 9. Critérios de aceite

- **A1.** `GET /favicon.ico` e `GET /api` na landing em build respondem 404 sem o HTML da home; o tamanho
  da resposta cai em relação a `e0932a1`, medido com o mesmo comando.
- **A2.** `/pt-br`, `/en` e `/es` continuam renderizando a home.
- **B1.** A região `aria-live` do paginador fica vazia `PAGE_ANNOUNCE_CLEAR_MS` depois do último anúncio, e
  o texto visível "Página X de N" continua.
- **B2.** Os testes existentes de anúncio de página e de busca continuam verdes sem mudança de expectativa.
- **C1.** Sem `NEXT_PUBLIC_API_URL` (ausente ou vazia), nenhuma chamada do `apiClient` sai, o console mostra
  uma mensagem que nomeia a variável e a UI mostra a cópia traduzida de erro.
- **C2.** Com a variável, o comportamento é o de hoje; `pnpm build`, `pnpm turbo run test` e `pnpm e2e`
  continuam passando.
- **D1.** Em `next dev` sem as variáveis do Firebase e sem emulador, o login mostra a mensagem traduzida de
  "login não disponível" nos três idiomas e não vai à rede.
- **D2.** Com o emulador, o login funciona como hoje.
- **E1.** `/-/icon.png` e `/-/apple-icon.png` respondem 200 com `image/png` e sem redirect; o Lighthouse
  da home não lista 404 de ícone. Se o 307 não se reproduzir em `main`, E fecha com a medição e sem código.

---

## Etapa 2: blueprint

### 10.1 A. `apps/web/app/[locale]/(home)/page.tsx`

```diff
-export default async function Home() {
+export default async function Home({ params }: HomeProps) {
+    ensureSupportedLocale((await params).locale);
     const { dictionary } = await getDictionary();
```

`HomeProps` e o import de `ensureSupportedLocale` já existem (`page.tsx:6`, `:15-17`).

Teste em `localeSegment.test.ts`, importando `default` de `@/app/[locale]/(home)/page`:

```ts
describe("home page", () => {
    it.each(["favicon.ico", "api"])("answers 404 for %j before reading the dictionary", async (segment) => {
        await expect(Home({ params: Promise.resolve({ locale: segment }) })).rejects.toThrow("NEXT_NOT_FOUND");
        expect(getDictionaryMock).not.toHaveBeenCalled();
    });
});
```

O caso positivo renderizaria `Hero`, `FAQ` etc. Basta conferir que `notFound` não foi chamado depois de
`await Home(...)` com `pt-br`; se o render das seções exigir mocks demais, o caso positivo fica para o
`/test` (A2) e o handoff registra.

### 10.2 B. `packages/design-system/components/ui/table.tsx`

```diff
 const SEARCH_ANNOUNCE_DELAY_MS = 500;
+const PAGE_ANNOUNCE_CLEAR_MS = 5000;
```

```diff
+  useEffect(() => {
+    if (!pageAnnouncement) {
+      return;
+    }
+    const timer = setTimeout(() => setPageAnnouncement(""), PAGE_ANNOUNCE_CLEAR_MS);
+    return () => clearTimeout(timer);
+  }, [pageAnnouncement]);
```

Junto do efeito da busca (`table.tsx:182-190`). Um comentário de uma linha cabe pela regra 2.1 de
`code-comments.md` (o porquê de esvaziar: o texto visível já está na página e a região repetiria). O teste
duplica a constante, como faz com `SEARCH_ANNOUNCE_DELAY_MS` (`tablePagination.test.tsx:29`).

### 10.3 C. `apps/app/shared/lib/client.ts`

```ts
import { Client } from "@repo/sdk/src/client/index";
import { AxiosError } from "axios";

const API_URL_NOT_CONFIGURED_CODE = "ERR_API_URL_NOT_CONFIGURED";
const API_URL_NOT_CONFIGURED_MESSAGE =
    "NEXT_PUBLIC_API_URL is not set, so the app cannot reach the API. Set it in apps/app/.env.local.";

const apiUrl = process.env.NEXT_PUBLIC_API_URL || "";

export const apiClient = new Client({ url: apiUrl, project: "app", context: "common" });

if (!apiUrl) {
    let reported = false;
    apiClient.restClient.interceptors.request.use(() => {
        if (!reported) {
            reported = true;
            console.error(API_URL_NOT_CONFIGURED_MESSAGE);
        }
        throw new AxiosError(API_URL_NOT_CONFIGURED_MESSAGE, API_URL_NOT_CONFIGURED_CODE);
    });
}
```

Esboço, não código final. `axios` não está declarado em `apps/app/package.json`; hoje só o SDK declara
(`packages/sdk/package.json:10`, `^1.21.1`), e o import resolveria apenas pelo `public-hoist-pattern[]=*`
do `.npmrc`, o que é dependência fantasma. O `desenvolvedor` declara `"axios": "^1.21.1"` em
`apps/app/package.json` (mesma faixa do SDK) e roda `pnpm install`: o lockfile ganha só a ligação do
importer, sem pacote novo baixado. Se o `pnpm-lock.yaml` mudar além do importer de `apps/app`, para e
registra no handoff (pergunta 6).

`process.env.NEXT_PUBLIC_*` é inlinado no build do Next; o acesso direto (sem `env.ts`) mantém o padrão de
hoje (`client.ts:4`, `apiServerClient.ts:24`).

### 10.4 D. `packages/auth/client.ts`

```diff
-const MOCK_CONFIG = {
-    apiKey: "mock",
-    authDomain: "mock",
-    projectId: "mock",
-    appId: "mock",
-};
```

```diff
     if (authEmulatorOrigin()) {
         return EMULATOR_CONFIG;
     }
-
-    if (process.env.NODE_ENV === "development") {
-        return MOCK_CONFIG;
-    }

     return null;
```

```diff
     if (!config) {
         throw new AuthClientNotConfiguredError();
     }
-
-    if (config === MOCK_CONFIG) {
-        console.warn(...);
-    }

     return initializeOnce(config);
```

O comentário de `EMULATOR_CONFIG` (`client.ts:66-71`) cita `MOCK_CONFIG`; reescrever sem a referência
("cair num projeto qualquer aqui faria o login entrar noutro projeto..."), mantendo o porquê.

`docs/SETUP.md:59`, nova redação: "Sem essas variáveis (e sem o emulador), o login responde com a mensagem
traduzida de login indisponível, em desenvolvimento e em produção; auth real exige as variáveis."

Testes em `firebaseClient.test.ts`: os dois casos de `:135-177` viram um `describe` "configuração
incompleta em desenvolvimento segue o modo degradado" (lança `AuthClientNotConfiguredError`,
`initializeApp` não chamado); a linha `:246-251` passa a `expected: false`. O título do `describe` de
`:289` ("fora de desenvolvimento") pode perder o qualificador.

### 10.5 E. `apps/web/proxy.ts`

```diff
 function isApiPath(pathname: string): boolean {
     return pathname === "/api" || pathname.startsWith("/api/");
 }
+
+function isStaticMetadataPath(pathname: string): boolean {
+    return pathname.startsWith("/-/");
+}
```

```diff
-    if (isApiPath(request.nextUrl.pathname)) {
+    const { pathname } = request.nextUrl;
+    if (isApiPath(pathname) || isStaticMetadataPath(pathname)) {
```

Comentário de uma a duas linhas em `isStaticMetadataPath`, pela regra 2.1: o Next serve os ícones de
`app/[locale]/` em `/-/`, com `-` no lugar do idioma, e redirecionar esse caminho quebra o ícone. O
comentário de `proxy.ts:92-93` passa a cobrir os dois casos.

### 10.6 Ordem de implementação e commits

1. `fix(web): skip the home render for an unsupported locale segment` (A + teste).
2. `fix(web): serve static metadata icons without a locale redirect` (E + teste).
3. `fix(design-system): clear the paginator live region after the announcement` (B + teste).
4. `fix(app): refuse API calls when NEXT_PUBLIC_API_URL is missing` (C + teste + `apps/app/package.json`
   e `pnpm-lock.yaml`).
5. `fix(auth): use the unconfigured sign-in path in development` (D + teste).
6. `docs: describe sign-in without Firebase variables in development` (`docs/SETUP.md:59`), ou junto do 5
   se o `/review` preferir.
7. `docs(features): small-runtime-fixes-2`.

Env nova: nenhuma. Pré-requisito de infra: nenhum.

---

## Perguntas em aberto

Decisões adotadas sem perguntar, pela precedência da rodada (fila, padrão do repo, menor raio de impacto).

1. **C: onde falhar sem `NEXT_PUBLIC_API_URL`?** Opções: (a) `z.url()` obrigatório no `apps/app/env.ts`;
   (b) lançar no import de `client.ts`; (c) recusar cada chamada com interceptor. **Adotada: (c).** (a) e
   (b) quebram o build e a suíte sem `.env` (o CI não tem `.env`, `ci.yml:53`), contra a `cycle-policy`
   §3, e (a) ainda disputaria o `env.ts` com `docs-and-manifest-hygiene`.
2. **C: o que a pessoa vê no toast?** Opções: (a) a mensagem em inglês com o nome da variável; (b) a cópia
   traduzida de erro inesperado, com a mensagem clara no console. **Adotada: (b).** Texto de UI sem
   tradução fere a regra de ouro 2, e quem pode corrigir a variável é quem olha o console.
3. **D: mensagem nova de "Firebase não configurado" em dev ou o modo degradado de produção?** A fila
   aceita os dois. **Adotada: modo degradado de produção.** Remove código (`MOCK_CONFIG`), reaproveita o
   erro tipado e as três traduções que existem e testadas, e não cria chave nova. Descartada: chave nova
   só para dev, que deixaria dois caminhos para o mesmo estado.
4. **E: liberar `/-/` no proxy ou mover os ícones para `apps/web/app/`?** **Adotada: liberar no proxy.**
   Na landing o layout raiz fica em `app/[locale]/layout.tsx` e não há layout em `app/`; não está provado
   por leitura que o Next coleta ícone estático de um segmento sem layout para as páginas de baixo. A
   mudança no proxy é de uma condição e tem teste unitário. Descartada também a variante "deixar passar
   todo caminho com extensão", como na `apps/app` (`proxy.ts:135-145`): o raio é maior e a landing não
   precisa.
5. **B: quanto tempo até esvaziar?** **Adotado: 5000 ms.** A fila diz "alguns segundos"; 5 s cobrem a fila
   de fala de um leitor de tela sem deixar a duplicata por muito tempo.
6. **C: como produzir o `AxiosError` na app?** Opções: (a) declarar `axios` em `apps/app/package.json` com a
   faixa do SDK; (b) importar `axios` sem declarar, pelo hoist; (c) uma classe de erro própria com
   `isAxiosError = true`; (d) abortar a requisição com `AbortSignal.abort()` no interceptor, para o axios
   criar um `CanceledError`. **Adotada: (a).** Não traz pacote novo ao lockfile e não depende de detalhe
   interno do axios. (b) é dependência fantasma, (c) imita a checagem interna do `isAxiosError`, e (d) faz
   a falha parecer cancelamento para quem filtra `axios.isCancel`. O item da fila
   `package-manifest-hygiene` mexe nos manifestos antes deste (`AUDIT.md:1032-1033`), então a branch parte
   de `main` com ele mergeado.
