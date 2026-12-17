# Plano: Modo de uso com um domínio só (flag split/single)

- **Spec:** [`spec.md`](../spec.md)
- **Rodada:** `/cycle app-layout-single-domain`, autônoma. As decisões que a spec não tomou estão na seção
  "Perguntas em aberto", cada uma com a opção adotada, a descartada e o motivo.
- **Decisões do usuário que este plano não reabre:** multi-zones do Next (a `apps/web` é a zona principal e
  reescreve para a `apps/app`); flag `NEXT_PUBLIC_APP_LAYOUT` = `split` | `single`, default `split`; home logada em
  `/{locale}/dashboard` no `single`; autenticação inteira servida pela `apps/app`; `NEXT_PUBLIC_PRODUCT_MODE` vira só o
  interruptor da cobrança; cabeçalho no lugar da sidebar e landing ciente da sessão ficam para outras specs.
- **Fonte externa lida:** https://nextjs.org/docs/app/guides/multi-zones, conferida contra o código do Next 16.4.6
  instalado em `node_modules` (citações abaixo).

---

# Etapa 1: Análise

## 1. Contexto

### Problema e valor

Todo fork sobe dois endereços: a landing (`apps/web`) e o painel (`apps/app`). Para um produto com duas ou três
telas, o segundo domínio é configuração a mais e um salto entre sites a cada login. O único interruptor que existe,
`NEXT_PUBLIC_PRODUCT_MODE=simple`, só esconde a cobrança (`docs/AUTH-SSO.md:96-119` admite isso na nota de medição).
Esta entrega cria o arranjo `single`: um domínio, os dois apps atuais, cada um servindo os próprios caminhos.

### Corte de MVP (o da spec, sem mudança)

1. `NEXT_PUBLIC_APP_LAYOUT` nos três apps, com helper no `@repo/next-config` no molde de `getProductMode()`.
2. `split` idêntico ao de hoje: endereços, redirecionamentos e testes.
3. `single`: a web reescreve para o app a área logada, o admin e a autenticação; a home logada responde em
   `/{locale}/dashboard`.
4. Links que atravessam de um app para o outro fazem navegação completa (`<a>`) e, em `single`, usam caminho relativo.
5. Usuário comum (CRUD, conta) e admin (`/admin`, personificação) operam sem sair do domínio.
6. Documentação dos dois arranjos e fim da tabela do modo `simple`; A1/E10 fecham.
7. `pnpm dev` sobe o `single` localmente, com `localhost:3001` servindo também a área logada.

### Fora de escopo

- Cabeçalho no lugar da sidebar (`single-layout-top-navigation`).
- Landing que mostra a sessão e links de volta ao site (`landing-session-awareness`). Por isso o sign-out no `single`
  segue o comportamento de hoje (vai para a home do painel e o proxy manda ao sign-in), sem levar à landing.
- Um deploy só: cada zona continua com o próprio projeto na Vercel.
- Renomear ou remover `NEXT_PUBLIC_PRODUCT_MODE`.
- Suíte Playwright própria do `single` (ver pergunta 14).

### Apps impactados

| Onde | Muda? | O quê |
|------|-------|-------|
| `packages/next-config` | sim | `app-layout.ts` novo (flag, home, contrato das zonas), chave em `keys.ts`, comentários de `product-mode.ts` |
| `packages/auth` | sim | checagem de origem das rotas de sessão aceita a origem pública no `single` |
| `packages/design-system` | sim | prop opcional `homePath` no provider de auth (default igual ao de hoje) |
| `apps/web` | sim | `rewrites` no `next.config.ts`, proxy ignora caminhos da outra zona, `ZoneLink`, CTAs relativos |
| `apps/app` | sim | `assetPrefix`, rota alias `dashboard`, helper único de home, imagens sem otimizador no `single` |
| `apps/api` | pouco | link "abrir o painel" do e-mail de ciclo de vida aponta para a home do `single` |
| `packages/sdk`, `packages/internationalization` | não | nenhum contrato e nenhuma chave nova |

Área do painel: comum e admin, as duas. Modo de produto: indiferente; `split`/`single` é ortogonal a
`subscription`/`simple`. Assinatura: não depende.

## 1.1 Fontes

- Spec lida por inteiro. Âncoras conferidas; duas estão deslocadas no `specs/reference/AUDIT.md`: E10 está em
  `:1432` e A1 em `:2086` (a spec cita `:1283` e `:1865`). O `/spec --close` usa as linhas atuais.
- Documentação de multi-zones (link acima). Pontos usados: rewrites no app principal com destino na URL da outra zona;
  `assetPrefix` na outra zona; link entre zonas por `<a>`; um caminho pertence a uma zona só; Server Actions pedem
  `experimental.serverActions.allowedOrigins`.
- Código do Next 16.4.6 em `node_modules/.pnpm/next@16.4.6_*/node_modules/next/dist/`:
  - `server/lib/router-utils/proxy-request.js:32` usa `changeOrigin: true` e `:37` manda `x-forwarded-host` com o host
    original. Na zona do app, o header `Host` é o endereço interno, e não o domínio público.
  - `server/web/adapter.js:428-431` relativiza o `Location` de um redirect do proxy quando o host é o mesmo da
    requisição. Os redirects do `apps/app/proxy.ts` chegam ao navegador como caminho relativo.
  - `server/config.js:592-594` prefixa `images.path` com `basePath`, mas não com `assetPrefix`. O `/_next/image` da
    zona do app iria para o otimizador da web.
- Nenhuma referência ficou sem leitura.

## 2. Dados (Firestore)

N/A. Nenhuma coleção, campo ou consulta nova.

## 3. Contrato `@repo/sdk`

N/A. Nenhum DTO ou action muda.

## 4. API (`apps/api`)

Nenhuma rota nova e nenhum `error.code` novo. Duas mudanças pequenas:

- `apps/api/(shared)/lib/lifecycle-email-delivery.ts:20-23` (`appLink`) monta `${NEXT_PUBLIC_APP_URL}/${locale}`. No
  `single` esse caminho é a landing, então o link ganha o sufixo da home (`/dashboard`). É o único link de e-mail que
  cai na raiz do locale. Os outros já apontam para caminhos da zona do app e funcionam com a URL pública:
  `auth-action-links.ts:65` e `:134-139` (`sign-in/email-link`, `reset-password`, `verify-email`),
  `organization-invitation.ts:51-56` (`/invite`), `billing.ts:81-90` (`/account?tab=billing`). `waitlist.ts:38` e o
  descadastro (`lifecycle-email-delivery.ts:25-26`) usam `NEXT_PUBLIC_WEB_URL` e caminhos da landing.
- `apps/api/.env.example` ganha `NEXT_PUBLIC_APP_LAYOUT` e passa a declarar `NEXT_PUBLIC_PRODUCT_MODE`, que só aparece
  num comentário (`:75`) apesar de `billing.ts:2` ler o modo. Isso fecha o achado 🟢 de `specs/reference/AUDIT.md:3737`.
- `CORS_ORIGIN` não muda no código. No `single` o navegador só conhece a origem pública, então a lista de produção tem
  uma origem. Em dev o default (`apps/api/(shared)/lib/cors.ts:9`) já inclui `localhost:3001`.

## 5. Front-end

### 5.1 Inventário de colisões e dono de cada caminho no `single`

Levantado de `find apps/{web,app}/app` (páginas, rotas, arquivos de metadata).

| Caminho público | `apps/web` hoje | `apps/app` hoje | Dono no `single` | Como |
|---|---|---|---|---|
| `/` | `app/route.ts` (redireciona ao locale) | `app/page.tsx` (redireciona ao locale) | web | sem rewrite |
| `/{locale}` | `(home)/page.tsx` (landing) | `(common)/(pages)/page.tsx` (home comum) | web | home logada vai para `/{locale}/dashboard` |
| `/{locale}/dashboard` | cai no `[...rest]` (404) | não existe | **app** | rota alias nova + rewrite |
| `/{locale}/pricing`, `/contact`, `/legal/*`, `/waitlist/leave`, `/email-preferences/unsubscribe` | páginas | não existem | web | sem rewrite |
| `/{locale}/opengraph-image` | `opengraph-image.tsx` | não existe | web | sem rewrite |
| `/{locale}/sign-in`, `/sign-up` | páginas próprias (sem segundo fator) | páginas com segundo fator | **app** | rewrite; as da web ficam sombreadas no `single` e seguem servindo o `split` |
| `/{locale}/sign-in/second-factor`, `/sign-in/email-link` | `[...rest]` | páginas | **app** | rewrite (`sign-in/:path*`) |
| `/{locale}/forgot-password`, `/reset-password`, `/verify-email`, `/invite` | `[...rest]` | páginas públicas | **app** | rewrite |
| `/{locale}/onboarding`, `/confirm-email` | `[...rest]` | páginas logadas | **app** | rewrite |
| `/{locale}/entities/*`, `/account`, `/organization`, `/playground` | `[...rest]` | páginas comuns | **app** | rewrite |
| `/{locale}/admin/*` | `[...rest]` | admin | **app** | rewrite |
| `/{locale}/*` não listado | `[...rest]` + `not-found.tsx` | `not-found.tsx` | web | 404 localizado da landing |
| `/api/auth/session`, `/session/refresh`, `/custom-token` | `app/api/auth/*` | `app/api/auth/*` | **app** | rewrite; as da web ficam sombreadas |
| `/api` (exato) | 404 localizado (`apps/web/proxy.ts:69`) | rota de API | web | sem rewrite |
| `/robots.txt`, `/sitemap.xml` | `robots.ts`, `sitemap.ts` | não existem | web | sem rewrite; o sitemap só lista páginas da landing (`apps/web/app/sitemap.ts:11-15`) |
| `/-/icon*`, `/-/apple-icon*` | ícones de `[locale]/` (`apps/web/proxy.ts:84-90`) | não | web | sem rewrite |
| `/icon.png`, `/apple-icon.png` | não servidos (o proxy redirecionaria ao locale) | `app/icon.png`, `app/apple-icon.png` | **app** | rewrite; os arquivos são idênticos aos da web (mesmo md5) |
| `/favicon.ico` | 404 localizado (`apps/web/proxy.ts:69`) | não existe | web | sem rewrite |
| `/showcase/*` | `public/showcase` | não | web | sem rewrite |
| `/app-static/_next/*` | não | assets do app com `assetPrefix` | **app** | rewrite |
| `/_next/*` | assets da web | não | web | o app passa a pedir os dele em `/app-static` |
| `/_next/image` | otimizador da web | otimizador do app (`RecordAvatar` usa `next/image`) | web | o app desliga o otimizador no `single` (decisão 8) |

`apps/app/public` não existe, então não há arquivo público do app para prefixar à mão.

### 5.2 Home comum em `/{locale}/dashboard`

Rota alias `apps/app/app/[locale]/(authenticated)/(common)/(pages)/dashboard/page.tsx`, que no `single` renderiza a
mesma home (`(pages)/page.tsx`) e no `split` redireciona (307) para `/{locale}`. O caminho fica igual nas duas zonas:
o browser mostra `/pt-br/dashboard` e o app também recebe `/pt-br/dashboard`. Isso mantém `usePathname()`, o item
ativo da sidebar e a hidratação coerentes (decisão 2).

Todo lugar que hoje monta a home comum passa por um helper só. `withLocalePath(locale, "/")`
(`apps/app/shared/lib/localePath.ts:15-17`) já é o ponto que a maioria usa, e passa a devolver
`/${locale}${commonHomeSuffix()}`. Isso cobre sem editar:

- `COMMON_ROUTES.root` (`(common)/paths.ts:11-14`), usado na sidebar e em 7 breadcrumbs;
- troca de painel e personificação (`shared/providers/AuthRequestPanelContext.tsx:228-233`);
- `PageBreadcrumb` (`shared/components/ui/PageBreadcrumb.tsx:36`) e o 404 (`lib/server/notFoundHome.ts`).

Os literais `` `/${locale}` `` que significam "home" trocam para `withLocalePath(locale, "/")`:

| Arquivo:linha | Contexto |
|---|---|
| `apps/app/proxy.ts:291-294` | fallback do redirect do visitante logado numa rota pública |
| `apps/app/app/page.tsx:6` | raiz do app (inalcançável pelo domínio público no `single`, ajustado por coerência) |
| `apps/app/app/[locale]/(authenticated)/(admin)/admin/layout.tsx:47` | admin personificando é mandado à área comum |
| `apps/app/lib/server/requireAdmin.ts:18` | comum que abre `/admin` |
| `apps/app/app/global-error.tsx:60` | link "voltar ao início" |
| `apps/app/app/[locale]/(unauthenticated)/sign-in/components/SignInForm.tsx:87` | `fallbackPath` pós-login |
| `apps/app/app/[locale]/(unauthenticated)/sign-up/components/SignUpFormClient.tsx:76` | `fallbackPath` pós-cadastro |
| `apps/app/shared/hooks/useSignedInRedirect.ts:92` | `fallbackPath` |
| `apps/app/app/[locale]/(unauthenticated)/verify-email/components/VerifyEmailResult.tsx:25` | link de saída |
| `apps/app/app/[locale]/(unauthenticated)/verify-email/components/ConfirmEmailChangeResult.tsx:36` | link de saída |
| `apps/app/shared/lib/postLoginNavigation.ts:97` | destino quando o idioma preferido difere |
| `apps/app/shared/lib/emailVerification.ts:33` | fallback da confirmação de e-mail |
| `apps/app/shared/lib/onboarding.ts:89` | fallback do onboarding |

`isLocaleHome` em `emailVerification.ts:21-23` e `onboarding.ts:75-…` decide se o caminho da confirmação/onboarding
leva `?redirect=`. Passa a reconhecer também `/{locale}/dashboard` quando o modo é `single`, por um
`isCommonHomePath(path)` em `localePath.ts`. Sem isso a URL ganharia um `?redirect=/pt-br/dashboard` inútil.

O provider de auth usa `` `/${locale}` `` em dois lugares que o app não controla hoje:
`packages/design-system/providers/auth.tsx:25` (`getRedirectPath`, fallback pós-login e destino do sign-out em
`packages/auth/provider.tsx:255` e `:605`). Ganha a prop opcional `homePath?: (locale: string) => string`, repassada
por `packages/design-system/index.tsx:11-25`; o default continua `` `/${locale}` ``, então a web e o `split` não
mudam. `apps/app/shared/providers/AppDesignProvider.tsx:33-40` passa `homePath={commonHomePath}`.

`LanguageSwitcher` (`shared/components/ui/LanguageSwitcher.tsx:50-56`) troca só o prefixo e já funciona com
`/pt-br/dashboard`.

### 5.3 Links que saem da landing para o painel

| Arquivo:linha | Hoje | No `single` |
|---|---|---|
| `apps/web/app/[locale]/components/header/index.tsx:220-230` e `:290-305` | `<Link href="/{locale}/sign-in">` (sign-in da web) | `ZoneLink`, que vira `<a>` para caminho da zona do app |
| `header/index.tsx:61-63`, `:232-240` | `resolveSignUpHref({ appUrl })` em `<Link>` | `/{locale}/sign-up` relativo, em `ZoneLink` |
| `apps/web/app/[locale]/(home)/components/hero.tsx:41-50` | idem | idem |
| `apps/web/app/[locale]/(home)/components/cta.tsx:35-50` | idem | idem |
| `apps/web/app/[locale]/pricing/page.tsx:69-77` + `pricing/components/plan-card.tsx:74` | `resolvePlanCtaHref` | `/{locale}/sign-up?redirect=<billing>` relativo (assinatura) ou `/{locale}/sign-up` (sem assinatura), em `ZoneLink` |
| `apps/web/shared/lib/pricingCta.ts:49-57` (`resolvePanelHomeHref`) | `${appUrl}/{locale}` | `/{locale}/dashboard`; só o `clientLayout` usa, e ele não monta no `single` |

`next/link` com caminho relativo faria prefetch e navegação suave contra a outra zona, o que a documentação de
multi-zones proíbe. O `ZoneLink` (`apps/web/shared/components/ZoneLink.tsx`) decide por `isAppZonePath()`; no `split`
devolve o `<Link>` de sempre.

As páginas `sign-in`/`sign-up` da web e o `clientLayout.tsx:32-49` ficam como estão. No `single` o rewrite as sombreia
e o `AuthProvider` da landing não monta em nenhuma página servida.

### 5.4 Links que saem do painel para a landing

`privacyPolicyUrl` (`apps/app/shared/lib/privacyPolicyUrl.ts:8-9`) e `contactPageUrl` (`contactPageUrl.ts:5-7`) já são
renderizados como `<a>` (`ProfileDropdown.tsx:97`, `AccountPrivacyPanel.tsx:91-95`). No `single` passam a devolver o
caminho relativo (`/{locale}/legal/privacy`, `/{locale}/contact`) mesmo sem `NEXT_PUBLIC_WEB_URL`. No `split` nada
muda.

### 5.5 O proxy do app atrás do rewrite

- O proxy da web roda primeiro (middleware vem antes dos rewrites). Sem ajuste, ele aplicaria os cabeçalhos de
  segurança dele (`apps/web/proxy.ts:108-130`, CSP em report-only) por cima dos do app, duplicando `X-Frame-Options`
  e afins, e rodaria o Arcjet duas vezes. No `single`, caminho da zona do app sai do proxy da web com
  `NextResponse.next()` e nada mais.
- O proxy do app (`apps/app/proxy.ts:226-314`) recebe o caminho público intacto, porque o rewrite é 1:1. Locale,
  default-deny e `PUBLIC_PATHS` (`:90-97`) funcionam sem mudança. A rota `dashboard` nasce protegida pelo default-deny.
- Os redirects do proxy (`:247-252`, `:264-269`, `:295-297`) montam URL absoluta com o host interno. O Next 16
  relativiza o `Location` quando o host é o da requisição (`adapter.js:428-431`), então o navegador resolve contra o
  domínio público. O `/develop` confere com `curl -sI` (seção 8) antes de seguir; se vier absoluto, monta a URL a
  partir de `NEXT_PUBLIC_WEB_URL` no `single`.
- `assetPrefix`: o proxy do app vê `/app-static/_next/static/*.js`, que termina em extensão e passa por
  `isStaticAssetPath` (`:143-145`). O matcher (`:127`) não precisa mudar.

### 5.6 Formulários, tabelas, estados

N/A. Nenhuma tela nova, nenhum formulário. A rota `dashboard` reusa a home com os estados que ela já tem.

## 5.7 i18n

N/A. Nenhum texto novo. Rótulos, toasts e erros são os de hoje.

## 6. Autorização e segurança

- **CSRF das rotas de sessão.** `isSameOriginRequest` (`packages/auth/session.ts:79-90`) compara o host do `Origin`
  com o header `Host`. Atrás do rewrite o `Host` é o endereço interno (`proxy-request.js:32`) e o `Origin` é o domínio
  público, então `POST /api/auth/session` responderia 403 `AUTH_FORBIDDEN_ORIGIN` e ninguém entraria. No `single` a
  função aceita também o host de `NEXT_PUBLIC_WEB_URL`, a origem pública configurada (decisão 7). No `split` a
  comparação é a de hoje. A origem continua amarrada a um valor do servidor; nenhum header que o cliente controla
  entra na decisão.
- **Cookie de sessão.** No `single` o cookie `access-token` é gravado pela resposta reescrita e fica host-only no
  domínio público (com `SESSION_COOKIE_DOMAIN` vazio) ou no domínio registrável (preenchido). As duas formas
  funcionam. O bootstrap por `custom-token` continua existindo e só roda quando o cliente Firebase perde a sessão com
  o cookie ainda válido; no caminho normal o login e o painel estão na mesma origem e o IndexedDB é o mesmo. Nada sai
  do código, e o `split` não muda.
- **Segundo fator.** Só o app trata (`docs/AUTH-SSO.md`, seção "Sessão pendente do segundo fator"). No `single` todo
  login passa pelo app, então o usuário com segundo fator entra pelo domínio único sem desvio.
- **Guards.** Nenhum guard muda. A API continua exigindo `requireCommonPanelApi`/`requireAdminApi`; o que muda é só o
  roteamento das páginas.
- **Personificação.** A troca de painel navega para `withLocalePath(locale, "/")`, que vira `/dashboard` no `single`.
  O cabeçalho `x-role` e o alvo personificado seguem no store do cliente, que é o mesmo porque a origem é a mesma.
- **Server Actions.** O app não tem nenhuma hoje (o único `"use server"` em apps é `apps/web/proxy.ts:1`). Mesmo
  assim o `next.config.ts` do app declara `experimental.serverActions.allowedOrigins` com o host público no `single`,
  como a documentação pede, para o fork que acrescentar uma (decisão 9).
- **Indexação.** As páginas do app continuam com `noIndex` (`apps/app/proxy.ts:200-207`), porque o proxy da web sai
  do caminho e quem responde os cabeçalhos é o app.
- **Endereço interno.** A URL do deploy do app fica em `APP_ZONE_URL`, variável só de servidor da web, lida no
  `next.config.ts` durante o build. Ela não entra no bundle do cliente.

## 7. Testes (Vitest, nível mais barato)

| # | Arquivo | Nível | Prova |
|---|---|---|---|
| T1 | `packages/next-config/__tests__/appLayout.test.ts` (novo) | função pura | `getAppLayout()` com `undefined`, `""`, `"SINGLE"`, `"split"`, `"single"`; `commonHomeSuffix()` nos dois modos; `buildAppZoneRewrites()` com destino válido, com barra final, vazio e inválido (`[]`); `isAppZonePath()` em tabela (`/pt-br/entities/create` sim, `/pt-br` não, `/pt-br/pricing` não, `/api/auth/session` sim, `/api` não, `/app-static/_next/static/a.js` sim, `/pt-br/sign-in/second-factor` sim, `/entities` não); cada `source` gerado casa com `isAppZonePath` |
| T2 | `apps/app/__tests__/appZoneContract.test.ts` (novo) | leitura de disco | o primeiro segmento real de cada rota sob `apps/app/app/[locale]` (pulando grupos `(x)`) é exatamente `APP_ZONE_LOCALE_SEGMENTS`; `app/api/*` só tem `auth`; os ícones da raiz estão em `APP_ZONE_ROOT_FILES`. Falha quando um fork cria rota e esquece o contrato |
| T3 | `apps/web/__tests__/appZoneContract.test.ts` (novo) | leitura de disco | a interseção entre os segmentos de `apps/web/app/[locale]` e a zona do app é exatamente `{sign-in, sign-up}`; `app/api` da web só tem `auth`. Colisão nova quebra o teste |
| T4 | `apps/web/__tests__/nextConfigRewrites.test.ts` (novo) | config | `split`: sem `rewrites`; `single` + `APP_ZONE_URL`: `beforeFiles` igual a `buildAppZoneRewrites`; `single` sem `APP_ZONE_URL`: sem rewrites e um `console.warn` |
| T5 | `apps/app/__tests__/nextConfigImages.test.ts` (estende) | config | `single`: `assetPrefix` `/app-static`, `images.unoptimized` `true`, `allowedOrigins` com o host de `NEXT_PUBLIC_WEB_URL`; `split`: os três ausentes, `remotePatterns` como hoje |
| T6 | `packages/auth/__tests__/sessionOrigin.test.ts` (estende) | função pura | `single`: `Origin` público com `Host` interno aceito; origem estranha recusada; `split`: o mesmo par recusado; `NEXT_PUBLIC_WEB_URL` vazio ou inválido não aceita nada a mais |
| T7 | `apps/app/__tests__/localePath.test.ts` (novo ou no teste existente do helper) | função pura | `withLocalePath(l, "/")` devolve `/pt-br` no `split` e `/pt-br/dashboard` no `single`; `isCommonHomePath` |
| T8 | `apps/app/__tests__/emailVerificationPaths.test.ts`, `onboardingRedirect.test.ts`, `postLoginPreferences.test.ts` (estende) | função pura | fallbacks e `isLocaleHome` no `single` |
| T9 | `apps/app/__tests__/proxy.test.ts` (estende) | proxy com mocks | visitante logado em `/pt-br/sign-in` sem `redirect` vai para `/pt-br/dashboard` no `single` e `/pt-br` no `split` |
| T10 | `apps/web/__tests__/proxyLocale.test.ts` ou novo `proxyAppZone.test.ts` | proxy com mocks | no `single`, `/pt-br/entities` e `/api/auth/session` saem sem cabeçalho de segurança da web e sem cookie de locale; `/pt-br/pricing` segue o fluxo de hoje; no `split` nada muda |
| T11 | `apps/web/__tests__/pricingCta.test.ts` (estende) | função pura | `single`: hrefs relativos com o `redirect` de cobrança preservado; `split`: os casos atuais intactos |
| T12 | `apps/api/__tests__/lifecycleEmailDelivery.test.ts` (estende) | função | link do painel com `/dashboard` no `single`; igual ao de hoje no `split` |
| T13 | `packages/design-system` (teste do provider, se houver um de `AuthProviderWithAlerts`; senão no `apps/app/__tests__/postLoginFullPageNavigation.test.tsx`) | componente | `homePath` repassado vira o fallback pós-login e o destino do sign-out |

O `ZoneLink` não ganha teste próprio: no HTML estático `<Link>` e `<a>` saem iguais, e o comportamento (navegação
completa, sem prefetch na outra zona) só se mede no navegador. A decisão dele é `isAppZonePath`, coberta pelo T1.

Nenhum teste com emulador ou app de pé. A suíte E2E do `single` fica fora deste corte (pergunta 14).

## 8. O que o `/test` percorre

Duas configurações, uma passada de navegador cada, com emulador de Auth e Firestore e as contas do seed:

**A. `single` local** (`localhost:3001`). `.env.local` temporário, restaurado no fim:
- web: `NEXT_PUBLIC_APP_LAYOUT=single`, `APP_ZONE_URL=http://localhost:3000`;
- app: `NEXT_PUBLIC_APP_LAYOUT=single`, `NEXT_PUBLIC_WEB_URL=http://localhost:3001`, `NEXT_PUBLIC_APP_URL=http://localhost:3001`;
- api: `NEXT_PUBLIC_APP_LAYOUT=single`, `NEXT_PUBLIC_APP_URL=http://localhost:3001`.

Fluxos:
1. Anônimo em `/pt-br`: landing. "Entrar" do cabeçalho faz navegação completa (nova requisição de documento) para
   `localhost:3001/pt-br/sign-in`, que é o sign-in do app (tem "Esqueci a senha" e o fluxo de segundo fator).
2. Login de usuário comum: termina em `localhost:3001/pt-br/dashboard` com a home do painel. Cookie `access-token`
   gravado para `localhost`.
3. Sidebar: Entidades (listar, criar, editar), Organização, Conta. Nenhuma navegação sai de `localhost:3001`; nenhuma
   requisição a `localhost:3000` aparece na aba de rede do navegador.
4. Breadcrumb "Início" e item ativo da sidebar apontam para `/pt-br/dashboard`.
5. Troca de idioma no painel (`/en/dashboard`) e volta à landing em `/en`: os dois seguem `en`.
6. Admin: login cai em `/pt-br/admin`; personificar um usuário leva a `/pt-br/dashboard`; encerrar volta a `/pt-br/admin`.
7. Usuário com segundo fator ligado (exige `AUTH_SECOND_FACTOR_KEY` na API local): entra pelo domínio único.
8. Anônimo em `/pt-br/entities`: redirecionado a `/pt-br/sign-in?redirect=%2Fpt-br%2Fentities` no mesmo host.
9. Sign-out no painel: vai a `/pt-br/sign-in?redirect=%2Fpt-br%2Fdashboard`.
10. Caminho inexistente `/pt-br/nada`: 404 localizado da landing.
11. CTA de plano em `/pt-br/pricing` (com cobrança ligada) leva a `/pt-br/sign-up?redirect=…billing…`.
12. Avatar de usuário na lista do admin carrega (otimizador desligado; `img` aponta para o host remoto).

Medições por `curl`, sem navegador:
- `curl -sI localhost:3001/pt-br/entities` → 307 com `Location` relativo.
- `curl -sI localhost:3001/pt-br/sign-in | grep -ci x-frame-options` → `1`.
- `curl -s -o /dev/null -w '%{http_code}' -X POST localhost:3001/api/auth/session -H 'Origin: http://localhost:3001'`
  → `400` (corpo vazio), não `403`.
- Um asset `/app-static/_next/static/...` tirado do HTML do sign-in → `200`.

Pela regra da política, a confirmação final acontece em `pnpm --filter web build && start` e
`pnpm --filter app build && start`, não só em `next dev`.

**B. `split` (regressão).** Os mesmos fluxos 1, 2 e 3 em `localhost:3000`/`3001` com as variáveis de hoje, mais a
suíte `pnpm e2e` como está.

Temas light/dark e viewport mobile: uma volta no fluxo 2 e 3 do `single`, para confirmar que os assets do app
(CSS e fontes via `/app-static`) carregam. Três idiomas: fluxo 5 e o 404 do fluxo 10. Não há tela nova, então nada
passa por `/impeccable audit`.

## 9. Critérios de aceite

# Critérios de Aceite (Checklist)

- [ ] **A flag existe nos três apps com default `split`**
  `NEXT_PUBLIC_APP_LAYOUT` é aceita por `@repo/next-config/keys.ts` e lida por `getAppLayout()` em
  `packages/next-config/app-layout.ts`. Qualquer valor diferente de `single`, incluindo ausente, string vazia e
  `SINGLE` em maiúsculas, vale `split`. Os três `.env.example` publicam a variável com `split`.

- [ ] **`split` não muda nada**
  Com a flag ausente ou `split`, os endereços, redirecionamentos, links da landing e a suíte de testes são os de hoje.
  `/{locale}` no app continua sendo a home comum, o sign-in da landing continua sendo o da web, e `/{locale}/dashboard`
  no app redireciona (307, não 308) para `/{locale}`. A suíte `pnpm e2e` passa sem alteração.

- [ ] **No `single`, a landing continua inteira no domínio**
  `/{locale}`, preços, contato, waitlist, páginas legais, descadastro de e-mail, `opengraph-image`, `robots.txt` e
  `sitemap.xml` são respondidos pela web. Um caminho que nenhuma zona conhece devolve o 404 localizado da landing.

- [ ] **No `single`, a área logada e o admin respondem no mesmo domínio**
  `/{locale}/dashboard`, `entities`, `account`, `organization`, `playground`, `admin`, `onboarding` e `confirm-email`
  são servidos pela zona do app através do domínio da web, sem que o endereço do navegador mude de host. A navegação
  interna do painel continua suave (sem recarregar a página) e nenhuma requisição do navegador vai ao endereço interno
  do app.

- [ ] **Home logada em `/{locale}/dashboard`**
  Login, cadastro, confirmação de e-mail, onboarding, breadcrumb "Início", item da sidebar, troca de painel do admin,
  links das telas de verificação de e-mail e o link "voltar" do erro global levam a `/{locale}/dashboard` no `single`.
  Nenhum deles leva à landing por engano. Com um `redirect` válido na URL, o destino é o `redirect`, como hoje.

- [ ] **Autenticação inteira pela zona do app**
  `sign-in` (incluindo `second-factor` e `email-link`), `sign-up`, `forgot-password`, `reset-password`, `verify-email`,
  `invite` e `/api/auth/*` são os do app no `single`. Um usuário com segundo fator ligado completa o desafio e entra.
  `POST /api/auth/session` com `Origin` igual ao domínio público é aceito; com origem estranha devolve 403
  `AUTH_FORBIDDEN_ORIGIN`, como hoje.

- [ ] **Links entre zonas fazem navegação completa**
  Os botões "Entrar", "Criar conta" e os CTAs de plano da landing apontam para caminhos relativos e são `<a>` no
  `single`, sem prefetch contra a outra zona. O CTA de plano com assinatura preserva o `redirect` para a aba de
  cobrança. Os links do painel para contato e política de privacidade são relativos no `single`, mesmo sem
  `NEXT_PUBLIC_WEB_URL`.

- [ ] **Redirects do app ficam no domínio público**
  Anônimo em `/{locale}/entities` é mandado a `/{locale}/sign-in?redirect=…` com `Location` relativo. Logado em
  `/{locale}/sign-in` é mandado à home do modo. Nenhum redirect expõe o endereço interno do deploy do app.

- [ ] **Cabeçalhos de segurança sem duplicata**
  Respostas da zona do app no `single` trazem um único `X-Frame-Options`, um único CSP (o do app) e o `noindex` do
  app. O proxy da web não grava cookie de locale nem roda o Arcjet em caminho da zona do app.

- [ ] **Assets e imagens do app carregam**
  CSS, JS e fontes do app saem de `/app-static/_next/...` com status 200, nos temas claro e escuro e no mobile. O
  avatar do usuário na lista do admin aparece; no `single` o app não usa o otimizador de imagem.

- [ ] **Idioma compartilhado**
  O cookie `x-locale` é o mesmo nos dois apps (nome, `path=/`, host-only), então trocar o idioma de um lado vale do
  outro no `single`. Não há código novo para isso.

- [ ] **Personificação funciona no domínio único**
  O admin personifica um usuário, cai em `/{locale}/dashboard` vendo os dados dele e, ao encerrar, volta a
  `/{locale}/admin`. Tudo no mesmo host.

- [ ] **E-mails apontam para o domínio único**
  Com `NEXT_PUBLIC_APP_URL` igual ao domínio público, os links de confirmação, redefinição, login por link, convite,
  retorno da Stripe e o botão do e-mail de ciclo de vida abrem caminhos que a zona do app atende. O botão do ciclo de
  vida aponta para `/{locale}/dashboard` no `single` e para `/{locale}` no `split`.

- [ ] **Modo degradado sem `APP_ZONE_URL`**
  Com `single` e `APP_ZONE_URL` vazio ou inválido, a web sobe e o build passa, sem rewrites, com um aviso no build
  dizendo que os caminhos do painel vão dar 404. A landing funciona; os caminhos do painel devolvem o 404 da landing,
  nunca 500.

- [ ] **Contrato das zonas guardado por teste**
  Criar uma rota nova em `apps/app/app/[locale]` sem acrescentar o segmento ao contrato faz o teste
  `appZoneContract` do app falhar. Criar uma página na web com o nome de um segmento do app faz o teste da web falhar.

- [ ] **`pnpm dev` sobe o `single`**
  Com as variáveis da seção 8, `pnpm dev` serve a landing e a área logada em `localhost:3001`. A documentação diz quais
  variáveis trocar e avisa que o hot reload do app pode não passar pelo `3001`.

- [ ] **Documentação descreve o código**
  `docs/AUTH-SSO.md`, `docs/FORKING.md`, `docs/SETUP.md` e `docs/GLOSSARY.md` descrevem os dois arranjos e os
  pré-requisitos de infra do `single`. A tabela do modo `simple` sai de `docs/AUTH-SSO.md`, e
  `NEXT_PUBLIC_PRODUCT_MODE` aparece só como interruptor da cobrança, inclusive nos comentários de
  `product-mode.ts` e `keys.ts` e nos `.env.example`. Nenhum documento promete comportamento de navegação do modo
  `simple`.

---

# Etapa 2: Blueprint técnico

## 10.1 `packages/next-config/app-layout.ts` (novo)

```ts
import type { Rewrite } from "next/dist/lib/load-custom-routes";

export type AppLayout = "split" | "single";

export const DEFAULT_APP_LAYOUT: AppLayout = "split";

export function getAppLayout(): AppLayout {
    return process.env.NEXT_PUBLIC_APP_LAYOUT === "single"
        ? "single"
        : DEFAULT_APP_LAYOUT;
}

export function isSingleLayout(): boolean {
    return getAppLayout() === "single";
}

/** In `single` the locale root is the landing, so the panel home moves one segment down. */
export const COMMON_HOME_SEGMENT = "dashboard";

export function commonHomeSuffix(): string {
    return isSingleLayout() ? `/${COMMON_HOME_SEGMENT}` : "";
}

export const APP_ZONE_ASSET_PREFIX = "/app-static";

/** First URL segment, after the locale, of every route under apps/app/app/[locale]. */
export const APP_ZONE_LOCALE_SEGMENTS = [
    COMMON_HOME_SEGMENT,
    "entities",
    "account",
    "organization",
    "playground",
    "admin",
    "onboarding",
    "confirm-email",
    "sign-in",
    "sign-up",
    "forgot-password",
    "reset-password",
    "verify-email",
    "invite",
] as const;

const APP_ZONE_PREFIXES = ["/api/auth", APP_ZONE_ASSET_PREFIX] as const;
export const APP_ZONE_ROOT_FILES = ["/icon.png", "/apple-icon.png"] as const;

export function isAppZonePath(pathname: string): boolean { /* mesma regra dos sources abaixo */ }

export function buildAppZoneRewrites(destination: string | undefined): Rewrite[] {
    // destino inválido ou vazio → []
    // `/:locale/${segment}/:path*` → `${origin}/:locale/${segment}/:path*`
    // `/api/auth/:path*`, `/app-static/:path*` → mesmo caminho na origem
    // `/icon.png`, `/apple-icon.png` → mesmo caminho na origem
}
```

Se o tipo `Rewrite` não estiver exposto de forma estável, declarar `{ source: string; destination: string }` local.
`:locale` fica sem restrição de valor, igual nos dois lados: o pacote não importa `@repo/internationalization`, e um
locale inválido cai no redirect de locale do proxy do app.

## 10.2 `packages/next-config/keys.ts`

```diff
+            /**
+             * How the two front-ends share the address bar. `split`: landing and panel on their
+             * own domains. `single`: the landing domain also serves the panel, rewriting its
+             * paths to the app deployment. Defaults to `split`. See `getAppLayout()`.
+             */
+            NEXT_PUBLIC_APP_LAYOUT: z.enum(["split", "single"]).optional(),
             /**
-             * Product navigation/auth model. `subscription`: users operate in the app
-             * panel (admin manages users); `simple`: users operate inside web, panel is
-             * admin-only. Defaults to `subscription`. See `getProductMode()`.
+             * Billing switch. `subscription` turns the plans and checkout on; `simple` hides
+             * them. Navigation does not depend on it. Defaults to `subscription`.
              */
 ...
+            NEXT_PUBLIC_APP_LAYOUT: process.env.NEXT_PUBLIC_APP_LAYOUT,
```

`product-mode.ts:1-11` e o JSDoc de `isSubscriptionMode` passam a descrever só a cobrança (fecha o 🟢 de
`AUDIT.md:3738`).

## 10.3 `packages/auth/session.ts`

```diff
+import { isSingleLayout } from "@repo/next-config/app-layout";
+
+/** In `single` the session routes sit behind the landing's rewrite: `Host` is the app deployment. */
+function publicOriginHost(): string | null {
+    if (!isSingleLayout()) return null;
+    const raw = process.env.NEXT_PUBLIC_WEB_URL?.trim();
+    if (!raw) return null;
+    try { return new URL(raw).host; } catch { return null; }
+}
+
 export function isSameOriginRequest(request: Request): boolean {
 ...
-        return new URL(origin).host === host;
+        const originHost = new URL(origin).host;
+        return originHost === host || originHost === publicOriginHost();
```

`packages/auth/package.json` ganha `"@repo/next-config": "workspace:*"`. É dependência de workspace, sem pacote
externo novo.

## 10.4 `packages/design-system`

```diff
 // providers/auth.tsx
 export type AuthProviderWithAlertsProps = {
     ...
+    /** Where "home" is for this front-end; defaults to the locale root. */
+    homePath?: (locale: string) => string;
 };
-    const getRedirectPath = () => `/${getDictionary().locale}`;
+    const getRedirectPath = () => {
+        const { locale } = getDictionary();
+        return homePath ? homePath(locale) : `/${locale}`;
+    };
```

`index.tsx:14-26` repassa `homePath`.

## 10.5 `apps/api`

```diff
 // (shared)/lib/lifecycle-email-delivery.ts
+import { commonHomeSuffix } from "@repo/next-config/app-layout";
 const appLink = (locale: Locale): string | undefined =>
     env.NEXT_PUBLIC_APP_URL
-        ? `${env.NEXT_PUBLIC_APP_URL}/${locale}`
+        ? `${env.NEXT_PUBLIC_APP_URL}/${locale}${commonHomeSuffix()}`
         : undefined;
```

`.env.example`: `NEXT_PUBLIC_APP_LAYOUT="split"` e `NEXT_PUBLIC_PRODUCT_MODE="subscription"`, com comentário dizendo
que no `single` `NEXT_PUBLIC_APP_URL` é o domínio público e `CORS_ORIGIN` tem essa origem só.

## 10.6 `apps/app`

Arquivos:

```
apps/app/
  next.config.ts                                         # assetPrefix, images.unoptimized, allowedOrigins no single
  app/[locale]/(authenticated)/(common)/(pages)/dashboard/page.tsx   # alias novo
  shared/lib/localePath.ts                               # withLocalePath("/") → home do modo; commonHomePath; isCommonHomePath
  shared/lib/privacyPolicyUrl.ts, contactPageUrl.ts      # relativo no single
  shared/providers/AppDesignProvider.tsx                 # homePath={commonHomePath}
  (13 literais da tabela da seção 5.2)
  .env.example                                           # NEXT_PUBLIC_APP_LAYOUT; comentário de PRODUCT_MODE corrigido
  __tests__/appZoneContract.test.ts, localePath.test.ts  # novos
```

`next.config.ts`:

```diff
+import {
+    APP_ZONE_ASSET_PREFIX,
+    isSingleLayout,
+} from "@repo/next-config/app-layout";
 ...
+const publicHost = (() => {
+    const raw = process.env.NEXT_PUBLIC_WEB_URL?.trim();
+    if (!raw) return undefined;
+    try { return new URL(raw).host; } catch { return undefined; }
+})();
+
 let nextConfig: NextConfig = {
     ...config,
     ...
 };
+
+if (isSingleLayout()) {
+    nextConfig = {
+        ...nextConfig,
+        assetPrefix: APP_ZONE_ASSET_PREFIX,
+        // The landing owns /_next/image on the shared domain, and assetPrefix does not move
+        // the optimizer, so the panel's few remote images load straight from their host.
+        images: { ...nextConfig.images, unoptimized: true },
+        experimental: {
+            ...nextConfig.experimental,
+            serverActions: { allowedOrigins: publicHost ? [publicHost] : [] },
+        },
+    };
+}
```

`dashboard/page.tsx`:

```tsx
import { isSingleLayout } from "@repo/next-config/app-layout";
import { redirect } from "next/navigation";
import CommonHome from "../page";

type DashboardPageProperties = {
    readonly params: Promise<{ locale: string }>;
};

export default async function DashboardPage({ params }: DashboardPageProperties) {
    if (!isSingleLayout()) {
        const { locale } = await params;
        redirect(`/${locale}`);
    }
    return <CommonHome />;
}
```

`redirect` (307) e não `permanentRedirect`: um navegador que guardasse um 308 levaria `/dashboard` para a landing
depois que o fork trocasse para `single`.

`localePath.ts`:

```diff
+import { commonHomeSuffix } from "@repo/next-config/app-layout";
 ...
     if (normalized === "/") {
-        return `/${locale}`;
+        return `/${locale}${commonHomeSuffix()}`;
     }
 ...
+export const commonHomePath = (locale: string): string => withLocalePath(locale, "/");
+
+/** `/pt-br` in split; `/pt-br` or `/pt-br/dashboard` in single (the first is unreachable there). */
+export function isCommonHomePath(path: string): boolean { ... }
```

## 10.7 `apps/web`

Arquivos:

```
apps/web/
  next.config.ts                       # rewrites beforeFiles no single
  proxy.ts                             # sai cedo em caminho da zona do app no single
  shared/components/ZoneLink.tsx       # novo
  shared/lib/pricingCta.ts             # ramos do single
  app/[locale]/components/header/index.tsx, (home)/components/hero.tsx, (home)/components/cta.tsx,
  app/[locale]/pricing/components/plan-card.tsx   # Link → ZoneLink nos CTAs de auth
  .env.example                         # NEXT_PUBLIC_APP_LAYOUT, APP_ZONE_URL; comentário de PRODUCT_MODE corrigido
  __tests__/appZoneContract.test.ts, nextConfigRewrites.test.ts   # novos
```

`next.config.ts`:

```diff
+import { buildAppZoneRewrites, isSingleLayout } from "@repo/next-config/app-layout";
 ...
+if (isSingleLayout()) {
+    const appZoneRewrites = buildAppZoneRewrites(process.env.APP_ZONE_URL?.trim() || undefined);
+    if (appZoneRewrites.length === 0) {
+        console.warn(
+            "NEXT_PUBLIC_APP_LAYOUT=single without a valid APP_ZONE_URL: the panel paths will answer 404."
+        );
+    }
+    nextConfig = {
+        ...nextConfig,
+        // Every landing page lives under [locale], prerendered, plus a [...rest] catch-all, so
+        // the panel paths have to win before the filesystem is consulted.
+        rewrites: async () => ({ beforeFiles: appZoneRewrites, afterFiles: [], fallback: [] }),
+    };
+}
```

O bloco de `redirects` de hoje passa a espalhar em vez de mutar o `config` compartilhado (`nextConfig.redirects = …`
altera o objeto exportado por `@repo/next-config`), já que o arquivo vai ganhar uma segunda atribuição.

`proxy.ts`:

```diff
+import { isAppZonePath, isSingleLayout } from "@repo/next-config/app-layout";
 ...
 export default async function proxy(request: NextRequest) {
     const { pathname } = request.nextUrl;
+    // The app zone answers these with its own headers, locale and bot check.
+    if (isSingleLayout() && isAppZonePath(pathname)) {
+        return NextResponse.next();
+    }
```

O matcher (`:59-64`) é literal estático e não muda.

`ZoneLink.tsx`:

```tsx
import { isAppZonePath, isSingleLayout } from "@repo/next-config/app-layout";
import Link from "next/link";
import type { ComponentProps } from "react";

type ZoneLinkProperties = Omit<ComponentProps<typeof Link>, "href"> & { href: string };

const pathOf = (href: string) => href.split(/[?#]/, 1)[0] ?? href;

export function ZoneLink({ href, prefetch, replace, scroll, ...anchorProps }: ZoneLinkProperties) {
    if (isSingleLayout() && isAppZonePath(pathOf(href))) {
        return <a href={href} {...anchorProps} />;
    }
    return <Link href={href} prefetch={prefetch} replace={replace} scroll={scroll} {...anchorProps} />;
}
```

`pricingCta.ts`:

```diff
+import { commonHomeSuffix, isSingleLayout } from "@repo/next-config/app-layout";
 export function resolvePlanCtaHref({ appUrl, locale, subscriptionMode, priceId }: PlanCtaInput): string {
+    if (isSingleLayout()) {
+        if (!subscriptionMode) return `/${locale}/sign-up`;
+        const billingPath = `/${locale}/account?tab=billing&plan=${encodeURIComponent(priceId)}`;
+        return `/${locale}/sign-up?redirect=${encodeURIComponent(billingPath)}`;
+    }
 ...
 export function resolveSignUpHref({ appUrl, locale }) {
-    return appUrl
+    return appUrl && !isSingleLayout()
 ...
 export function resolvePanelHomeHref({ appUrl, locale }) {
+    if (isSingleLayout()) return `/${locale}${commonHomeSuffix()}`;
     return appUrl ? `${panelOrigin(appUrl)}/${locale}` : null;
 }
```

## 10.8 Payloads e erros

Nenhuma rota nova. A única resposta de API que muda de comportamento é a das rotas de sessão no `single`:

| Requisição | `split` | `single` |
|---|---|---|
| `POST /api/auth/session` com `Origin` = host da requisição | segue | segue |
| idem com `Origin` = domínio público e `Host` interno | 403 `AUTH_FORBIDDEN_ORIGIN` | segue |
| idem com origem estranha | 403 `AUTH_FORBIDDEN_ORIGIN` | 403 `AUTH_FORBIDDEN_ORIGIN` |

Nenhum `error.code` novo, nenhuma entrada nova em `apiErrors`.

## 10.9 i18n

Nenhuma chave nova.

## 10.10 Documentação

| Arquivo | Mudança |
|---|---|
| `docs/AUTH-SSO.md:96-119` | a seção "Modo de produto" e a nota de medição saem. Entra "Arranjo dos apps (`split` × `single`)": quem serve cada caminho, cookie host-only no domínio público, `custom-token` como recuperação, origem pública aceita nas rotas de sessão. Uma linha remete `NEXT_PUBLIC_PRODUCT_MODE` ao `PAYMENTS.md` como interruptor da cobrança |
| `docs/AUTH-SSO.md` "Cookie: dev vs prod" | um parágrafo para o `single`: `SESSION_COOKIE_DOMAIN` pode ficar vazio |
| `docs/FORKING.md:469`, `:556`, `:568`, `:709-710` | linhas de env de `NEXT_PUBLIC_APP_LAYOUT` e `APP_ZONE_URL`; `NEXT_PUBLIC_WEB_URL` sem "redirecionamentos do modo `simple`"; `NEXT_PUBLIC_PRODUCT_MODE` só como cobrança; o aviso do e-mail de ciclo de vida reescrito (a premissa "painel só do admin" era falsa). Seção nova "Um domínio só" com o passo a passo e os pré-requisitos da seção 12 deste plano |
| `docs/SETUP.md:71`, `:80` | idem, mais como subir o `single` no `pnpm dev` |
| `docs/GLOSSARY.md:63-65` | "Modo de produto" vira interruptor da cobrança; entrada nova "Arranjo dos apps / zona" |
| `.claude/skills/new-crud/SKILL.md` | um item no checklist: segmento novo vai para `APP_ZONE_LOCALE_SEGMENTS` (o teste do contrato cobra) |
| `specs/reference/AUDIT.md` | **não** é editado pelo `/develop`. O `/spec --close` fecha A1 (`:2086`), E10 (`:1432`) e os 🟢 de `:3737` e `:3738` com a evidência desta entrega |

`docs/PAYMENTS.md` já trata `simple` só como cobrança e não muda.

## 10.11 Ordem de implementação e de commits

Sem SDK e sem i18n. Pacotes primeiro, porque os apps importam deles.

1. `feat(next-config): add app layout flag and zone contract`: `app-layout.ts`, `keys.ts`, comentários de
   `product-mode.ts`, T1.
2. `feat(auth): accept the public origin on session routes in single layout`: `session.ts`, `package.json`, T6.
3. `feat(design-system): let the auth provider take the home path`: `providers/auth.tsx`, `index.tsx`, T13.
4. `feat(api): point the lifecycle email to the single layout home`: `lifecycle-email-delivery.ts`, `.env.example`, T12.
5. `feat(app): route the common home through one helper`: `localePath.ts`, os 13 literais, `AppDesignProvider`,
   T7, T8, T9.
6. `feat(app): serve the panel as a zone in single layout`: `next.config.ts`, `dashboard/page.tsx`, links relativos,
   `.env.example`, T2, T5.
7. `feat(web): rewrite panel paths to the app zone in single layout`: `next.config.ts`, `proxy.ts`, `.env.example`,
   T3, T4, T10.
8. `feat(web): open panel links with full navigation in single layout`: `ZoneLink`, `pricingCta.ts`, header, hero,
   cta, plan-card, T11.
9. `docs: describe the split and single layouts`: `AUTH-SSO.md`, `FORKING.md`, `SETUP.md`, `GLOSSARY.md`.
10. `docs(claude): add the zone contract to the new-crud checklist`.
11. `docs(features): app-layout-single-domain`: por último.

## 10.12 Env nova

| Variável | Apps | Valor | Default | Sem ela |
|---|---|---|---|---|
| `NEXT_PUBLIC_APP_LAYOUT` | api, app, web (mesmo valor nos três) | `split` \| `single` | `split` | `split` |
| `APP_ZONE_URL` | web (só servidor, lida no build) | URL de produção do deploy do app, ex. `https://<projeto-app>.vercel.app` | vazio | no `single`, sem rewrites e aviso no build |

No `single`, `NEXT_PUBLIC_APP_URL` (api, app) e `NEXT_PUBLIC_WEB_URL` (api, app, web) recebem o domínio público. A
web não precisa de `NEXT_PUBLIC_APP_URL` no `single`.

## 11. Smoke do `/develop` (para se desbloquear, sem guardar evidência)

Depois do passo 7, com o `single` local da seção 8, rodar os quatro `curl` da seção 8. Três deles conferem premissas
lidas no código do Next:
- `Location` relativo (`adapter.js:428-431`). Se vier absoluto com `localhost:3000`, o proxy do app monta os
  redirects a partir de `NEXT_PUBLIC_WEB_URL` no `single`, e isso vira desvio no handoff.
- `POST /api/auth/session` devolvendo 400 e não 403 (`proxy-request.js:32`, já tratado no passo 2).
- Asset em `/app-static/_next/static/...` com 200. Se o proxy do app interceptar e redirecionar ao locale, o matcher
  de `apps/app/proxy.ts:127` ganha `app-static/`.

## 12. Pré-requisitos manuais de infra

O `/develop` não cumpre estes itens e o `/test` não reprova por eles. O `/cycle` os registra em
`docs/PRE-PRODUCTION.md`.

1. Dois projetos na Vercel, um por zona (`apps/web` e `apps/app`), como já é hoje.
2. O domínio público (`exemplo.com`) aponta só para o projeto da web. O projeto do app fica sem domínio público ou
   com um domínio que ninguém divulga.
3. `APP_ZONE_URL` no projeto da web com a URL de produção estável do projeto do app. É lida no build: trocar o valor
   exige novo deploy da web.
4. Deployment Protection (Vercel Authentication) desligada no ambiente de produção do projeto do app, ou com bypass
   configurado para o rewrite. Com ela ligada, o rewrite recebe a tela de login da Vercel.
5. `NEXT_PUBLIC_APP_LAYOUT=single` nos três projetos (web, app, api).
6. `NEXT_PUBLIC_APP_URL=https://exemplo.com` na api e no app; `NEXT_PUBLIC_WEB_URL=https://exemplo.com` nos três.
7. `CORS_ORIGIN=https://exemplo.com` na api.
8. `SESSION_COOKIE_DOMAIN` vazio (cookie host-only no domínio público) ou o domínio registrável. As duas formas valem.
9. Firebase Auth: o domínio público na lista de domínios autorizados (login com Google e continue URL do login por
   link em `auth-action-links.ts:62-66`).
10. Stripe: as URLs de retorno saem de `NEXT_PUBLIC_APP_URL`, então nada a configurar além do item 6.

Os critérios que só se provam com esses itens (rewrite na borda da Vercel, cookie em domínio real) ficam 🔒 no
`/test`.

## 13. Riscos para o `/develop`

- **Hot reload pelo `3001`.** O `next dev` do app atende HMR em `${assetPrefix}/_next/webpack-hmr`
  (`router-server.js:745-749`), e o websocket passa pelo proxy da web com `ws: true` (`proxy-request.js:34`), mas o
  `blockCrossSiteDEV` do app (`router-server.js:389`) pode recusar a origem `localhost:3001`. Se recusar, a página
  funciona sem hot reload; documentar e seguir, ou declarar `allowedDevOrigins` no app só em dev.
- **`next dev` não é produção.** A política pede confirmar em `build && start` antes de tratar algo como defeito.
- **Vercel faz o rewrite na borda, não o `httpxy` do Next.** O `Host` e o `x-forwarded-host` que o app recebe podem
  diferir do local. A decisão 7 não depende de nenhum dos dois, de propósito.
- **Fork que cria rota no app.** Precisa acrescentar o segmento a `APP_ZONE_LOCALE_SEGMENTS`. O teste T2 falha até
  isso acontecer, e o checklist do `new-crud` avisa.
- **Timeout do proxy local.** O `httpxy` do Next corta em 30 s (`proxy-request.js:36`). Nenhuma página do painel chega
  perto disso, mas uma rota lenta no `single` local aparece como erro do proxy.
- **`NEXT_PUBLIC_*` é inlinado no build.** Trocar `NEXT_PUBLIC_APP_LAYOUT` exige rebuild dos três apps.
- **Conflito com a fila.** `contends_on` da spec: `packages/next-config/keys.ts`, `apps/web/next.config.ts`,
  `apps/app/next.config.ts`. As três specs que dependem desta (`landing-session-awareness`,
  `single-layout-top-navigation`, `kickoff-app-layout-decision`) devem partir de `main` com esta mergeada.

---

## Perguntas em aberto

Todas já têm opção adotada, porque a rodada é autônoma. O usuário confirma ou inverte no relatório do `/cycle`.

1. **Significado de `NEXT_PUBLIC_APP_URL` no `single`.** A spec diz que ela passa a ser o endereço interno do deploy
   do app. **Adotado:** ela continua sendo o endereço público do painel (no `single`, o próprio domínio), e o destino
   dos rewrites vai numa variável nova só de servidor da web, `APP_ZONE_URL`. **Descartado:** o desenho da spec.
   **Por quê:** a API monta link público a partir de `NEXT_PUBLIC_APP_URL` em seis lugares (seção 4); com a URL
   interna, cada um precisaria trocar de variável conforme o modo, e um esquecido mandaria e-mail para o endereço
   interno, onde não há cookie de sessão. O prefixo `NEXT_PUBLIC_` também inlinaria o endereço interno no bundle da
   web. E a spec já listava como risco o fork que troca de modo sem atualizar a variável. Esta é a única divergência
   em relação ao texto da spec.
2. **Como a home responde em `/{locale}/dashboard`.** **Adotado:** rota alias no app, com rewrite 1:1. **Descartado:**
   rewrite de `/{locale}/dashboard` para `/{locale}` do app. **Por quê:** com caminhos diferentes, o servidor do app
   renderiza com `/pt-br` e o cliente hidrata com `/pt-br/dashboard`, o que quebra o item ativo da sidebar e arrisca
   erro de hidratação; a navegação interna para `/pt-br` cairia na landing.
3. **`/dashboard` no `split`.** **Adotado:** redireciona (307) para `/{locale}`. **Descartado:** servir a home também
   ali, ou 404. **Por quê:** o `split` fica igual ao de hoje para quem não conhece a rota, e um fork que alterne o
   modo não deixa link quebrado. 307 e não 308 para o navegador não guardar o redirect.
4. **Fase dos rewrites.** **Adotado:** `beforeFiles`. **Descartado:** o array simples da documentação (vira
   `afterFiles`). **Por quê:** todas as páginas da web ficam sob `[locale]`, com pré-renderização e um `[...rest]`;
   `beforeFiles` garante que os caminhos do app vencem sem depender da ordem da checagem do sistema de arquivos.
5. **Lista explícita de caminhos do app × tudo-que-não-é-da-landing vai para o app.** **Adotado:** lista explícita no
   `@repo/next-config`, guardada pelos testes T2 e T3. **Descartado:** rewrite por middleware com a landing listando
   as próprias páginas. **Por quê:** a spec trata a lista de rewrites como o contrato do `single`; mantém o 404 da
   landing para caminho desconhecido (no outro desenho, virava redirect ao sign-in); o teste de disco pega o segmento
   esquecido.
6. **Proxy da web em caminho da outra zona.** **Adotado:** sai cedo, sem cabeçalhos. **Descartado:** deixar rodar.
   **Por quê:** duplicaria `X-Frame-Options` e CSP na mesma resposta (valor duplicado pode ser ignorado pelo
   navegador) e rodaria o Arcjet duas vezes.
7. **CSRF das rotas de sessão atrás do rewrite.** **Adotado:** aceitar também o host de `NEXT_PUBLIC_WEB_URL` quando
   o modo é `single`. **Descartado:** comparar com `x-forwarded-host`. **Por quê:** o valor vem da configuração do
   servidor, enquanto o `x-forwarded-host` depende de quem faz o proxy (o Next local manda o host original; a borda
   da Vercel pode mandar outro) e de qualquer cliente fora do navegador.
8. **Imagens do app no `single`.** **Adotado:** `images.unoptimized` no app. **Descartado:** `images.path` em
   `/app-static/_next/image`. **Por quê:** o Next não prefixa o otimizador com `assetPrefix` (`config.js:592-594`) e
   não está confirmado que serve o otimizador sob o prefixo; as imagens do painel são avatares de 36 px de hosts que o
   CSP do app já libera (`apps/app/proxy.ts:70-76`).
9. **`serverActions.allowedOrigins` sem Server Action no app.** **Adotado:** declarar no `single`. **Descartado:**
   omitir até existir uma. **Por quê:** é configuração de três linhas que a documentação de multi-zones exige, e a
   primeira Server Action de um fork quebraria no `single` sem aviso.
10. **Ícones `/icon.png` e `/apple-icon.png` do app.** **Adotado:** rewrite para o app. **Descartado:** deixar a web
    redirecionar ao locale. **Por quê:** sem o rewrite a aba do painel ficaria sem ícone; os arquivos são idênticos aos
    da web e a web não usa esses caminhos.
11. **Flag na `apps/api`.** **Adotado:** sim, só para o link do e-mail de ciclo de vida. `CORS_ORIGIN` continua sendo
    configuração. **Descartado:** derivar `CORS_ORIGIN` do modo. **Por quê:** a recomendação da spec era sim; derivar
    CORS de flag mudaria uma checagem de segurança que hoje é explícita.
12. **Cookie de idioma entre os apps.** **Adotado:** nada a fazer. **Por quê:** os dois proxies gravam `x-locale` com
    `path=/`, host-only (`packages/shared/utils/helpers/cookies.ts:17-22`, `apps/app/proxy.ts:255`,
    `apps/web/proxy.ts`), então no mesmo host o cookie é um só. A recomendação da spec (sim, unificar se não
    gravassem o mesmo) fica atendida sem código.
13. **Destino do sign-out no `single`.** **Adotado:** a home do painel, que leva ao sign-in pelo proxy, como no
    `split`. **Descartado:** levar à landing. **Por quê:** mantém o comportamento de hoje; a relação da landing com a
    sessão é da spec `landing-session-awareness`.
14. **Fluxo E2E do `single`.** A spec lista como risco que o `single` precisa de pelo menos um fluxo E2E. **Adotado:**
    fora deste corte; o `/test` percorre o `single` com `agent-browser` e `curl`, e o `/spec --close` abre um item de
    backlog para um projeto Playwright do `single` (landing → sign-in → `/pt-br/dashboard` → entidades → `/admin`).
    **Descartado:** montar agora uma segunda stack no `apps/e2e`. **Por quê:** o `next.config` lê a flag no build, então
    o `single` exigiria um segundo conjunto de servidores no `playwright.config.ts` e dobraria o tempo do job `e2e`; o
    comportamento novo é roteamento, que os testes T1 a T4 e T10 cobrem barato.
15. **Fechar os achados vizinhos do `AUDIT.md`.** **Adotado:** corrigir os comentários de `product-mode.ts`/`keys.ts`
    (`:3738`) e declarar `NEXT_PUBLIC_PRODUCT_MODE` no `.env.example` da API (`:3737`) nesta entrega. **Por quê:** são
    os mesmos arquivos e a mesma raiz do A1; o próprio registro sugere fechar junto.
16. **Dependência `@repo/auth` → `@repo/next-config`.** **Adotado:** acrescentar. **Descartado:** reler
    `process.env.NEXT_PUBLIC_APP_LAYOUT` dentro do `session.ts`. **Por quê:** uma regra de leitura da flag só, no
    pacote que já é a fonte dela; é dependência de workspace.
17. **Modo degradado da web sem `APP_ZONE_URL`.** **Adotado:** build passa, sem rewrites, com aviso. **Descartado:**
    falhar o build ou o start. **Por quê:** a política pede que a ausência de env não derrube o app, e a landing
    segue útil.
