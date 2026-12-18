# Handoff do `/develop`: app-layout-single-domain

Rodada autônoma do `/cycle`. Nada foi commitado e nenhuma branch foi criada. Plano: `analyze/plan.md`.

## Desvios do plano

1. **O proxy da web só sai cedo quando o rewrite existe de fato (correção de defeito do plano).** O blueprint
   (§10.7) fazia o proxy da web devolver `NextResponse.next()` para todo caminho da zona do app sempre que o modo
   fosse `single`. No modo degradado (sem `APP_ZONE_URL`) não há rewrite, e quem responde esses caminhos é a
   própria web, incluindo o sign-in dela. Medi isso num build de produção (`single`, `APP_ZONE_URL=""`,
   `next build && next start`): `curl -sD - localhost:3001/pt-br/sign-in` voltou `200` **sem**
   `X-Frame-Options`, sem CSP e sem cookie de idioma. A condição passou a ser `isSingleLayout()`,
   `isAppZonePath()` e `buildAppZoneRewrites(process.env.APP_ZONE_URL).length > 0`, avaliada por requisição.
   Depois da correção, o mesmo build devolve `x-frame-options` 1 vez em `/pt-br`, `/pt-br/pricing`,
   `/pt-br/entities` (404), `/pt-br/dashboard` (404) e `/pt-br/sign-in` (200). Limite: se `APP_ZONE_URL` existir
   no build e faltar no runtime, o rewrite fica ativo e o proxy da web volta a carimbar os cabeçalhos dele (a
   duplicata que o plano queria evitar, sem quebrar a página). Na Vercel a variável vale para os dois.
2. **`/favicon.ico` entrou em `APP_ZONE_ROOT_FILES`.** O inventário §5.1 dizia que `apps/app` não tem
   `favicon.ico`, mas `apps/app/app/favicon.ico` existe e as páginas do painel apontam para ele. Sem o rewrite,
   o painel pediria o ícone e levaria o 404 localizado da landing. No smoke, `curl localhost:3001/favicon.ico`
   devolveu `200 image/x-icon`. Efeito colateral: no `single` a landing também passa a servir esse favicon em vez
   do 404 de hoje.
3. **`turbo.json`: `build` ganhou `"env": ["APP_ZONE_URL"]`.** Os rewrites ficam gravados no
   `routes-manifest.json` no build, e `APP_ZONE_URL` não é `NEXT_PUBLIC_*` (que a inferência de framework do
   turbo já põe no hash). Sem isso, um cache do turbo podia devolver um build da web com o destino antigo.
4. **`NEXT_PUBLIC_APP_LAYOUT` no `runtimeEnv` de `keys.ts` usa `|| undefined`.** O schema é
   `z.enum(["split","single"]).optional()` com `skipValidation: true`; o `||` garante que o `""` do
   `.env.example` vire ausência se a validação for ligada um dia (regra da política do ciclo).
5. **T8 virou um arquivo novo**, `apps/app/__tests__/singleLayoutHome.test.ts`, em vez de três extensões
   espalhadas; só `postLoginPreferences.test.ts` ganhou um caso. O plano aceitava "novo ou no teste existente".
6. **Teste a mais, fora da tabela do plano:** `apps/app/__tests__/dashboardAlias.test.tsx` cobre o
   redirect do `split` e a renderização no `single` da rota alias, que nenhum T cobria.
7. **`panelTitles.test.ts`:** `/dashboard` entrou em `AREA_HOME_ROUTES`. A rota alias é a home da área e usa o
   título padrão do layout, como `/`; sem isso o teste exigia um registro em `PANEL_PAGE_TITLES`.

Nenhuma decisão consolidada do plano foi reaberta.

## Blueprint → arquivos

| Item | Arquivos |
|---|---|
| 10.1 `app-layout.ts` | `packages/next-config/app-layout.ts` (novo): `getAppLayout`, `isSingleLayout`, `commonHomeSuffix`, `APP_ZONE_ASSET_PREFIX`, `APP_ZONE_LOCALE_SEGMENTS`, `APP_ZONE_PATH_PREFIXES`, `APP_ZONE_ROOT_FILES`, `isAppZonePath`, `buildAppZoneRewrites` (tipo local `{ source, destination }`, sem importar de `next/dist`) |
| 10.2 `keys.ts` e `product-mode.ts` | `packages/next-config/keys.ts`, `packages/next-config/product-mode.ts` (comentários só de cobrança) |
| 10.3 origem das rotas de sessão | `packages/auth/session.ts` (`publicOriginHost`), `packages/auth/package.json` (`@repo/next-config: workspace:*`), `pnpm-lock.yaml` (+3 linhas) |
| 10.4 `homePath` no provider | `packages/design-system/providers/auth.tsx`, `packages/design-system/index.tsx` |
| 10.5 API | `apps/api/(shared)/lib/lifecycle-email-delivery.ts`, `apps/api/.env.example` (`NEXT_PUBLIC_APP_LAYOUT`, `NEXT_PUBLIC_PRODUCT_MODE`, nota no `CORS_ORIGIN`) |
| 10.6 app: home por um helper | `apps/app/shared/lib/localePath.ts` (`withLocalePath("/")` com o sufixo, `commonHomePath`, `isCommonHomePath`) e os 13 literais: `proxy.ts`, `app/page.tsx`, `admin/layout.tsx`, `lib/server/requireAdmin.ts`, `app/global-error.tsx`, `SignInForm.tsx`, `SignUpFormClient.tsx`, `useSignedInRedirect.ts`, `VerifyEmailResult.tsx`, `ConfirmEmailChangeResult.tsx`, `postLoginNavigation.ts`, `emailVerification.ts`, `onboarding.ts` (os dois últimos também com `isCommonHomePath` no `isLocaleHome`); `shared/providers/AppDesignProvider.tsx` (`homePath={commonHomePath}`) |
| 10.6 app: zona | `apps/app/next.config.ts` (`assetPrefix`, `images.unoptimized`, `serverActions.allowedOrigins` no `single`), `app/[locale]/(authenticated)/(common)/(pages)/dashboard/page.tsx` (novo), `shared/lib/privacyPolicyUrl.ts`, `shared/lib/contactPageUrl.ts`, `apps/app/.env.example` |
| 10.7 web | `apps/web/next.config.ts` (rewrites `beforeFiles`, aviso, `redirects` espalhado em vez de mutar o `config` compartilhado), `apps/web/proxy.ts`, `apps/web/shared/components/ZoneLink.tsx` (novo), `apps/web/shared/lib/pricingCta.ts`, `header/index.tsx`, `(home)/components/hero.tsx`, `(home)/components/cta.tsx`, `pricing/components/plan-card.tsx`, `apps/web/.env.example` (`NEXT_PUBLIC_APP_LAYOUT`, `APP_ZONE_URL`) |
| 10.10 docs | `docs/AUTH-SSO.md` (seção "Modo de produto" e a nota de medição saíram; entrou "Arranjo dos apps"; linha do `single` em "Cookie: dev vs prod"), `docs/FORKING.md` (subseção "Um domínio só" na seção 5, linhas de env, aviso do e-mail de ciclo de vida reescrito), `docs/SETUP.md`, `docs/GLOSSARY.md`, `.claude/skills/new-crud/SKILL.md` |
| Fora do blueprint | `turbo.json` (desvio 3) |

`specs/reference/AUDIT.md` e `docs/PRE-PRODUCTION.md` não foram tocados: são do `/spec --close` e do `/cycle`.

## Contrato

Sem mudança em `@repo/sdk`. Contratos internos novos ou alterados:

- `@repo/next-config/app-layout` (novo). Consumidores: `packages/auth/session.ts`, `apps/api` (e-mail de ciclo de
  vida), `apps/app` (`localePath.ts`, `next.config.ts`, `dashboard/page.tsx`, `privacyPolicyUrl.ts`,
  `contactPageUrl.ts`), `apps/web` (`next.config.ts`, `proxy.ts`, `ZoneLink.tsx`, `pricingCta.ts`).
- `AuthProviderWithAlerts`/`DesignSystemProvider` ganharam a prop opcional `homePath`. Só o `apps/app` passa; a
  web segue com o default `/${locale}`.
- `isSameOriginRequest` aceita também o host de `NEXT_PUBLIC_WEB_URL` quando o modo é `single`. Afeta as rotas de
  sessão das duas apps (`/api/auth/session`, `/session/refresh`, `/custom-token`).
- `withLocalePath(locale, "/")` devolve `/{locale}/dashboard` no `single`. Raio: sidebar, breadcrumbs, troca de
  painel, 404, e todo fallback de pós-login.

## Códigos de erro e i18n

Nenhum `error.code` novo, nenhuma chave de tradução nova. Paridade: `pnpm --filter @repo/internationalization test`
→ 8 arquivos passando.

## Atalhos deliberados

- `ZoneLink` aceita `ComponentProps<"a"> & { href: string }`, não as props exclusivas do `next/link`
  (`prefetch`, `replace`, `scroll`). Nenhum dos quatro chamadores usa essas props. Se um chamador novo precisar,
  o tipo e o repasse ao `<Link>` crescem juntos.
- O `isAppZonePath` aceita qualquer primeiro segmento como locale (`/xx/entities` conta como zona do app), igual
  ao `:locale` sem restrição dos rewrites. O proxy do app redireciona locale inválido. Atualizar se a web passar
  a ter páginas com dois segmentos que colidam com os do app.

## Smoke (para desbloquear, não é evidência do `/test`)

Processos que subi, cada um com a porta checada antes (`lsof -iTCP:<porta> -sTCP:LISTEN` vazio em 3000 e 3001) e
derrubado pelo PID no fim (`lsof` vazio depois). O emulador da 8080 é de outra sessão e não foi tocado; não subi
emulador.

**A. Degradado, build de produção.** `cd apps/web && NEXT_PUBLIC_APP_LAYOUT=single APP_ZONE_URL="" next build`
→ `exit=0`, o aviso `NEXT_PUBLIC_APP_LAYOUT=single without a valid APP_ZONE_URL…` aparece 1 vez no log, e
`.next/routes-manifest.json` traz `rewrites = {beforeFiles: [], afterFiles: [], fallback: []}`. Com `next start -p
3001`: `/pt-br` 200, `/pt-br/pricing` 200, `/pt-br/entities` 404, `/pt-br/dashboard` 404, `/pt-br/sign-in` 200,
`GET /api/auth/session` 405 (rota da própria web, só POST/DELETE). Nenhum 500. Cabeçalhos: ver desvio 1.

**B. `split`, build de produção.** `NEXT_PUBLIC_APP_LAYOUT=split next build` na web → `exit=0`, zero ocorrência
de `APP_ZONE_URL` no log, rewrites vazios no manifest. Esse build ficou em `apps/web/.next` (substituiu o que
havia lá antes da rodada).

**C. `single` com as duas zonas, `next dev`.** App: `NEXT_PUBLIC_APP_LAYOUT=single
NEXT_PUBLIC_WEB_URL=http://localhost:3001 NEXT_PUBLIC_APP_URL=http://localhost:3001 next dev -p 3000`. Web:
`NEXT_PUBLIC_APP_LAYOUT=single APP_ZONE_URL=http://localhost:3000 next dev -p 3001`. Variáveis só na linha de
comando; os `.env` dos apps não foram editados.

| Medição | Resultado |
|---|---|
| `curl -sD - localhost:3001/pt-br/entities` | `307`, `location: /pt-br/sign-in?redirect=%2Fpt-br%2Fentities` (relativo), `x-frame-options` 1x, `x-robots-tag: noindex` |
| `curl -sD - localhost:3001/pt-br/sign-in` | `200`, um `content-security-policy` (o do app, sem o report-only da web), um `x-frame-options`, `x-robots-tag: noindex`, `link` com preload em `/app-static/_next/static/...` |
| `curl -X POST localhost:3001/api/auth/session -H 'Origin: http://localhost:3001'` | `400 {"error":{"code":"AUTH_MISSING_TOKEN"}}` (não 403) |
| idem com `Origin: http://evil.example` | `403 {"error":{"code":"AUTH_FORBIDDEN_ORIGIN"}}` |
| JS, CSS e fonte `/app-static/_next/static/...` tirados do HTML do sign-in | `200` nos três |
| `src=`/`href=` apontando para `/_next/` no HTML do sign-in | 0 |
| `/icon.png`, `/favicon.ico` | `200 image/png`, `200 image/x-icon` |
| `/pt-br/dashboard`, `/pt-br/admin` (anônimo) | `307` para `/pt-br/sign-in?redirect=…`, mesmo host |
| `/pt-br/sign-in/second-factor` | `200` |
| `/pt-br` | `200`, cabeçalhos da web (`x-frame-options` e CSP report-only) |
| `/pt-br/nada` | `404` |
| hrefs de auth no HTML da landing | `href="/pt-br/sign-in"` 1x, `href="/pt-br/sign-up"` 3x, relativos |

As três premissas do §11 se confirmaram: `Location` relativo, 400 em vez de 403, asset sob `/app-static` com 200
sem mexer no matcher do proxy do app.

Ficou sem medida: o websocket de HMR do painel através do `3001`. Um `curl` com `Upgrade: websocket` em
`/app-static/_next/webpack-hmr` não respondeu em 5 s, nem direto no `3000`, então o teste não serve como prova.

## Testes criados ou estendidos

| # | Arquivo | Resultado |
|---|---|---|
| T1 | `packages/next-config/__tests__/appLayout.test.ts` (novo) | 38 testes |
| T2 | `apps/app/__tests__/appZoneContract.test.ts` (novo) | 3 testes |
| T3 | `apps/web/__tests__/appZoneContract.test.ts` (novo) | 2 testes |
| T4 | `apps/web/__tests__/nextConfigRewrites.test.ts` (novo) | 8 testes, incluindo `split`, `single` sem `APP_ZONE_URL` (ausente, vazio, inválido) e o `config` compartilhado sem mutação |
| T5 | `apps/app/__tests__/nextConfigImages.test.ts` (estendido) | +5 testes |
| T6 | `packages/auth/__tests__/sessionOrigin.test.ts` (estendido) | +7 testes |
| T7/T8 | `apps/app/__tests__/singleLayoutHome.test.ts` (novo), `postLoginPreferences.test.ts` (+1) | 10 + 1 |
| T9 | `apps/app/__tests__/proxy.test.ts` (+1) | logado em `/pt-br/sign-in` vai a `/pt-br/dashboard` no `single` |
| T10 | `apps/web/__tests__/proxyAppZone.test.ts` (novo) | 10 testes, inclusive o modo degradado do desvio 1 |
| T11 | `apps/web/__tests__/pricingCta.test.ts` (+4) | |
| T12 | `apps/api/__tests__/lifecycleEmailDelivery.test.ts` (+1) | |
| T13 | `packages/design-system/__tests__/authProviderHomePath.test.tsx` (novo, 2) e `apps/app/__tests__/postLoginFullPageNavigation.test.tsx` (+1) | |
| extra | `apps/app/__tests__/dashboardAlias.test.tsx` (novo) | 3 testes |

Nenhum teste exige emulador ou app de pé.

## Validação

- `pnpm check` → `Checked 1482 files … No fixes applied.`
- `pnpm turbo run typecheck --filter=app --filter=web --filter=api --filter=@repo/next-config --filter=@repo/auth
  --filter=@repo/design-system` → `6 successful, 6 total`.
- `pnpm --filter web test -- --maxWorkers=3` → 53 arquivos, 481 testes passando.
- `pnpm --filter app test -- --maxWorkers=3` → 209 arquivos, 1906 testes passando (antes do `dashboardAlias`,
  que roda sozinho com 3 testes passando: `npx vitest run __tests__/dashboardAlias.test.tsx`).
- `pnpm --filter api test` → 184 arquivos, 2836 testes passando.
- `pnpm turbo run test` dos pacotes: `@repo/next-config` 3 arquivos, `@repo/auth` 19, `@repo/design-system` 23,
  `@repo/internationalization` 8, todos passando.
- A primeira rodada paralela (`pnpm turbo run test` com os 3 apps juntos) falhou com `[vitest-pool]: Timeout
  starting forks runner` na web e no app, com load average 67 em 8 núcleos. Na mesma carga,
  `accountSignInMethodsPanel.test.tsx` falhou uma vez e passou sozinho. As reexecuções acima, com
  `--maxWorkers=3`, passaram inteiras. O `/review` deve rodar os gates de novo com a máquina livre.

## Skills de design

A mudança de UI é a troca de `<Link>` por `<a>` em quatro CTAs da landing (mesmas classes, mesmo texto) e uma
rota alias que renderiza a home existente. Não há tela nova, estado novo, movimento nem copy nova.

- `hallmark`: não rodou como fluxo de criação, porque não há tela nem componente visual novo (o `ZoneLink` só
  decide o elemento). Rodei o lint estático: `node .claude/skills/hallmark/scripts/sloplint.mjs
  apps/web/shared/components/ZoneLink.tsx ".../dashboard/page.tsx" --scope component` → 1 FAIL (26a, sem
  `:focus-visible`) e 1 REFLEX (26b, sem `:active`), ambos no `ZoneLink`. Dispensados: o componente repassa o
  `className` do chamador, e os quatro chamadores usam `buttonVariants`, que já traz anel de foco e `pressable`.
- `anti-ui-slop`, `emil-design-eng`, `break-ui`, `thinkui-anti-slop`, `frontend-design`, `ui-ux-pro-max`,
  `design-taste-frontend-v1`: pulados, sem superfície visual nova.
- `web-design-guidelines`: conferência manual nos quatro arquivos dos CTAs; o `<a>` mantém `href`, texto e as
  classes de foco do `<Link>` anterior.
- Movimento (`find-animation-opportunities`, `animate`, `review-animations` etc.), `ask-sonner`,
  `pick-ui-library`: pulados, nada disso no diff.
- `mobile-native`: pulado, nenhuma mudança de alvo de toque ou layout.

## A verificar no `/test`

- Navegação completa nos CTAs da landing no `single`: clicar em "Entrar" deve gerar nova requisição de documento
  para `/pt-br/sign-in` (aba de rede), sem prefetch RSC contra a zona do app. No HTML estático `<Link>` e `<a>`
  saem iguais.
- Fluxos 1 a 12 da seção 8 do plano no `single` (login, sidebar, breadcrumb, troca de idioma, personificação,
  segundo fator, sign-out, 404, CTA de plano, avatar sem otimizador) e 1 a 3 no `split`. Nada disso foi percorrido
  em navegador aqui.
- Cookie `access-token` gravado para `localhost` através do `3001` e lido pelo painel na mesma origem.
- Hot reload do painel pelo `3001` (websocket em `/app-static/_next/webpack-hmr`).
- Confirmação em `build && start` das duas zonas no `single` (o smoke C foi em `next dev`; só a web foi para
  build, e só nos modos degradado e `split`).
- Arcjet do app atrás do rewrite: com `ARCJET_KEY`, o IP que o app enxerga é o do proxy da web ou o do cliente?
  Não medi.
- Regressão do `split`: `pnpm e2e` como está.

## Lacunas de teste conhecidas

- O `ZoneLink` não tem teste próprio (decisão do plano: o comportamento só se mede no navegador; a regra é
  `isAppZonePath`, coberta pelo T1).
- Nenhum E2E do `single` (pergunta 14 do plano, fora do corte).
- O websocket de HMR e o rewrite na borda da Vercel ficam sem teste automatizado.
