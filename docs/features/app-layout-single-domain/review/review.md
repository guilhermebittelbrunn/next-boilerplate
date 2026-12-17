# Revisão: app-layout-single-domain

Rodada autônoma do `/cycle`. A revisão leu o diff e rodou só os gates estáticos. Nenhum app subiu, nenhuma suíte
de testes rodou e nada foi commitado.

## Branch

- Atual: `guilhermebittelbrunn/local-simple-mode`. O regex do `/review` reprova esse nome (`BRANCH INVALIDA`).
  A branch não tem upstream e não tem commit além de `origin/main`.
- Proposta: `feat/app-layout-single-domain`. O regex aprova (`branch OK`). O diff atravessa três pacotes e três
  apps, por isso o nome omite o `project`.
- A branch não foi criada nesta rodada, por instrução do `/cycle`. A recomendação é criá-la a partir da atual com
  `git switch -c feat/app-layout-single-domain` no momento em que o usuário aprovar os commits. O `git branch -m`
  também seria permitido (sem remoto, sem commit de terceiro), mas renomear mexe no nome que o workspace do Orca
  acompanha.

## Revisão: diff da feature + documentação

### 🔴 Bloqueante

Nenhum.

### 🟡 Atenção

- `docs/review-checklist.md:130`, `docs/feature-analysis-guide.md:47-49`, `README.md:176`: os três ainda diziam
  que no modo `simple` o usuário comum opera na web e o painel é só do admin. O código nunca fez isso, e o sinal
  de pronto da spec pede que nenhum documento descreva esse comportamento. A seção de `docs/AUTH-SSO.md` que o
  checklist e o guia citavam saiu nesta feature. **Corrigido**: o item do checklist passou a cobrar o
  `NEXT_PUBLIC_APP_LAYOUT` (link relativo com `ZoneLink` no `single`, segmento novo em
  `APP_ZONE_LOCALE_SEGMENTS`), o guia pergunta pela cobrança e pelo arranjo dos apps, e a linha do README descreve
  `split` e `single`.
- Divergência com o texto da spec, registrada e não corrigida: a spec diz que no `single` o
  `NEXT_PUBLIC_APP_URL` vira o endereço interno do deploy do app. A implementação mantém `NEXT_PUBLIC_APP_URL`
  como endereço público e põe o destino dos rewrites em `APP_ZONE_URL`, variável só de servidor da web. É a
  decisão 1 do plano, e ela evita que o endereço interno entre no bundle do cliente. O `/spec --close` deve
  ajustar a linha "Infra/env" da spec. A spec também pede um fluxo E2E do `single` em "Riscos"; o plano deixou
  fora do corte (pergunta 14).

### 🟢 Sugestão / nit

- `apps/web/proxy.ts:65-68`: o proxy decide sair cedo lendo `APP_ZONE_URL` em runtime, mas os rewrites ficam
  gravados no build. O handoff cobriu o caso "presente no build, ausente no runtime" (cabeçalho duplicado). O caso
  inverso não foi citado: build sem `APP_ZONE_URL` e runtime com ela. Aí o proxy sai cedo, não há rewrite, e o
  sign-in da própria web responde sem `X-Frame-Options` nem CSP. Na Vercel a variável vale para build e runtime, e
  com `next dev` também. Fica registrado como decisão em aberto, sem correção.
- `apps/app/shared/lib/onboarding.ts:80`: `isCommonHomePath(path)` recebe o caminho com query string, enquanto
  `emailVerification.ts:24` corta a query antes. Com `/pt-br/dashboard?x=1` o onboarding mantém o `redirect` em
  vez de descartá-lo. O destino final é o mesmo, então fica como nit.
- `apps/app/CLAUDE.md:99` dizia que o botão "início" do 404 vai para `/{locale}`. **Corrigido** para
  `commonHomePath(locale)` (`/{locale}/dashboard` no `single`).
- `apps/web/app/[locale]/components/header/index.tsx:268`: o `sloplint` acusa `animate-in` sem `motion-reduce`.
  A linha é anterior a esta feature (`git show HEAD` tem a mesma classe) e fica fora do escopo.
- `apps/web/shared/components/ZoneLink.tsx`: o `sloplint` acusa 26a (sem `:focus-visible`) e 26b (sem `:active`).
  A dispensa do handoff se sustenta na leitura: o componente repassa `className`, e os quatro chamadores usam
  `buttonVariants`, que já traz anel de foco e `pressable`.

### ✅ OK

- Segurança, em modo de orientação focado no diff:
  - `packages/auth/session.ts:79-108`: a origem extra aceita sai de `NEXT_PUBLIC_WEB_URL`, valor do servidor, e
    só no `single`. `Origin: null`, URL inválida e `NEXT_PUBLIC_WEB_URL` vazia ou inválida continuam recusados.
    Um site de terceiro não consegue mandar o `Origin` do domínio público. O cookie segue `SameSite=Lax` e
    host-only quando `SESSION_COOKIE_DOMAIN` está vazio.
  - `packages/next-config/app-layout.ts`: os rewrites usam a origem fixa de `APP_ZONE_URL` (só `http:`/`https:`),
    e os parâmetros entram só no caminho. Não há host vindo da requisição, então não há redirecionamento aberto
    nem SSRF por ali.
  - `apps/web/proxy.ts:124`: a saída antecipada usa a mesma regra dos rewrites (`isAppZonePath` e
    `buildAppZoneRewrites` compartilham as listas). Quem responde esses caminhos é o app, com o proxy dele
    (cabeçalhos, `noindex`, Arcjet). O app não tem `public/`, e os três arquivos de raiz dele (`favicon.ico`,
    `icon.png`, `apple-icon.png`) estão em `APP_ZONE_ROOT_FILES`.
  - `apps/app/next.config.ts:69`: o app não tem nenhuma Server Action (`grep '"use server"'` só acha
    `apps/web/proxy.ts`). O `allowedOrigins` fica para o fork que acrescentar uma. A config base não tinha
    `experimental.serverActions`, então nada foi sobrescrito.
- Sem dependência circular: `@repo/next-config` não depende de `@repo/auth`.
- Todos os literais de home comum passam por `commonHomePath`/`withLocalePath(locale, "/")`. Os restantes
  (`dashboard/page.tsx:19`, `LanguageSwitcher.tsx:50`) são intencionais. O 404 (`resolveNotFoundHomePath`), a
  sidebar e os breadcrumbs (`paths.ts`), a troca de idioma e o sign-out (`router.push(redirectPath())`, que chega
  a `homePath`) seguem o layout.
- `dashboard/page.tsx` fica sob `(authenticated)/(common)` e herda o default-deny do proxy e o guard do layout.
- O cookie de idioma é `x-locale` nos dois apps, então a troca de idioma vale nas duas zonas.
- Zero mudança em `@repo/sdk`, zero `error.code` novo, zero chave de i18n.
- Comentários de código explicam o porquê e não citam o fluxo de agents (`grep` por `plan.md`, `handoff`,
  `docs/features`, `T<n>` no diff e nos testes novos: zero).
- Os artefatos da feature e as seis specs novas não têm senha, token nem e-mail real.

### 👁 Verificar no `/test`

Nada abaixo dá para confirmar lendo o código. O primeiro item sustenta o corte da feature.

1. **Login completo no `single`, em build de produção.** O smoke do handoff foi em `next dev` para as duas zonas.
   Repro: `pnpm --filter app build && start` e `pnpm --filter web build && start` com as variáveis da seção 8A do
   plano; entrar por `localhost:3001/pt-br/sign-in` e conferir que termina em `/pt-br/dashboard`, com o cookie
   `access-token` gravado para `localhost` e lido pelo painel.
2. **`Location` relativo nos redirects do proxy do app atrás do rewrite**, em build. Repro:
   `curl -sI localhost:3001/pt-br/entities` deve voltar 307 com `location: /pt-br/sign-in?redirect=...`, sem
   `localhost:3000`.
3. **400, e não 403, no `POST /api/auth/session` com `Origin` público.** Repro:
   `curl -s -o /dev/null -w '%{http_code}' -X POST localhost:3001/api/auth/session -H 'Origin: http://localhost:3001'`
   deve dar `400`; com `Origin: http://evil.example`, `403`.
4. **Cabeçalhos únicos.** Repro: `curl -sD - localhost:3001/pt-br/sign-in | grep -ci x-frame-options` deve dar
   `1`, com o CSP do app e sem o report-only da web.
5. **Assets em `/app-static`.** Repro: pegar um `/app-static/_next/static/...` do HTML do sign-in e conferir 200;
   nenhum `src`/`href` em `/_next/` no HTML do painel.
6. **CTAs da landing fazem navegação completa.** Repro: com a aba de rede aberta, clicar em "Entrar" e "Criar
   conta" em `/pt-br`; deve haver requisição de documento e nenhum prefetch RSC contra a zona do app.
7. **Fluxos 1 a 12 da seção 8 do plano** (sidebar, breadcrumb, idioma, personificação, segundo fator, sign-out,
   404, CTA de plano, avatar sem otimizador) no `single`, e 1 a 3 no `split`.
8. **Modo degradado em build** (`single`, `APP_ZONE_URL=""`): `/pt-br/sign-in` da web com `x-frame-options`, e
   `/pt-br/entities` em 404, sem 500.
9. **Arcjet do app atrás do rewrite.** Com `ARCJET_KEY`, conferir se o IP que o app enxerga é o do cliente ou o do
   proxy da web. Se for o do proxy, o rate limit agrupa todos os visitantes.
10. **Links do painel para privacidade e contato** (`privacyPolicyUrl.ts:10`, `contactPageUrl.ts:9`) saem
    relativos no `single` e abrem a página da landing.
11. **Hot reload do painel pelo `3001`** (websocket em `/app-static/_next/webpack-hmr`). O handoff não conseguiu
    medir.

## Correções aplicadas

| Arquivo | O que mudou |
|---|---|
| `docs/review-checklist.md:130` | O item da `apps/web` cobra o `NEXT_PUBLIC_APP_LAYOUT` e o contrato das zonas, em vez do roteamento por `NEXT_PUBLIC_PRODUCT_MODE` |
| `docs/feature-analysis-guide.md:47` | A pergunta "Modo de produto" virou "Cobrança e arranjo dos apps" |
| `README.md:176` | A linha dos "dois modos de produto" descreve `split` e `single` |
| `apps/app/CLAUDE.md:99` | O destino do botão "início" do 404 é `commonHomePath(locale)` |

Nenhum arquivo de código foi editado.

## Raio de impacto

- `@repo/next-config/app-layout` (novo): `packages/auth/session.ts`, `apps/api` (e-mail de ciclo de vida),
  `apps/app` (`localePath.ts`, `next.config.ts`, `dashboard/page.tsx`, `privacyPolicyUrl.ts`, `contactPageUrl.ts`),
  `apps/web` (`next.config.ts`, `proxy.ts`, `ZoneLink.tsx`, `pricingCta.ts`).
- `isSameOriginRequest`: rotas `/api/auth/session`, `/session/refresh` e `/custom-token` dos dois apps. No `split`
  nada muda.
- `homePath` opcional em `AuthProviderWithAlerts`/`DesignSystemProvider`: só o `apps/app` passa; a web usa o
  default.
- `withLocalePath(locale, "/")`: sidebar, breadcrumbs, troca de painel, 404, pós-login, onboarding e confirmação de
  e-mail.
- `turbo.json`: `APP_ZONE_URL` entra no hash do `build`.

## Lacunas de teste

- `ZoneLink` sem teste próprio: **continua aberta**, por decisão do plano. A regra (`isAppZonePath`) tem teste.
- E2E do `single`: **fora de escopo** (pergunta 14 do plano).
- Websocket de HMR e rewrite na borda da Vercel: **continua aberta**, sem teste automatizado possível aqui.
- Nova: o ramo `single` de `privacyPolicyUrl` e `contactPageUrl` não tem teste unitário. **Aberta**; o `/test`
  confere no item 10 acima ou cobre com um teste de helper.

## Decisões em aberto

1. **Branch.** Criar `feat/app-layout-single-domain` a partir da atual com `git switch -c`. Recomendação: sim, no
   momento da aprovação dos commits.
2. **Proxy da web com `APP_ZONE_URL` divergente entre build e runtime** (`apps/web/proxy.ts:65-68`). Recomendação:
   aceitar como está e manter a nota do handoff. A alternativa (gravar no build um marcador de "rewrite ativo" e o
   proxy ler esse marcador) muda comportamento e não tem caso real na Vercel.
3. **`docs/PRE-PRODUCTION.md:1467-1490`** ainda descreve o painel `simple` como restrito a admin, com a nota de topo
   dizendo que isso não existe. O arquivo é do `/cycle`. Recomendação: o `/spec --close` ou o `/cycle` reescreve o
   item, já que a feature fecha o achado A1/E10.

## Gates estáticos

| Comando | Resultado |
|---|---|
| `pnpm check` | `Checked 1482 files in 1029ms. No fixes applied.` |
| `pnpm turbo run typecheck --filter=app --filter=web --filter=api --filter=@repo/next-config --filter=@repo/auth --filter=@repo/design-system` | `6 successful, 6 total` (5 do cache) |
| `pnpm --filter @repo/internationalization test` | 8 arquivos, 74 testes passando |
| `node .claude/skills/hallmark/scripts/sloplint.mjs <6 .tsx do diff> --scope component` | 2 FAIL, 3 REFLEX, 1 WARN; todos dispensados ou anteriores à feature (ver 🟢) |

A suíte Vitest não rodou aqui. A falha intermitente de `Timeout starting forks runner` relatada no handoff fica
para o `/test` medir com a máquina livre.

## Plano de commits

Ordem: pacotes, API, app, web, documentação, specs, fechamento da spec e artefatos. Antes do primeiro commit,
`git diff --cached --stat` tem de sair vazio.

1. `feat(next-config): add the app layout flag and the app zone contract`
   - `packages/next-config/app-layout.ts`, `packages/next-config/__tests__/appLayout.test.ts`,
     `packages/next-config/keys.ts`, `packages/next-config/product-mode.ts`
2. `feat(auth): accept the public origin on session routes in the single layout`
   - `packages/auth/session.ts`, `packages/auth/package.json`, `packages/auth/__tests__/sessionOrigin.test.ts`,
     `pnpm-lock.yaml`
3. `feat(design-system): let the auth provider take a home path`
   - `packages/design-system/providers/auth.tsx`, `packages/design-system/index.tsx`,
     `packages/design-system/__tests__/authProviderHomePath.test.tsx`
4. `feat(api): point lifecycle emails at the panel home of the current layout`
   - `apps/api/(shared)/lib/lifecycle-email-delivery.ts`, `apps/api/__tests__/lifecycleEmailDelivery.test.ts`,
     `apps/api/.env.example`
5. `feat(app): resolve the common home through commonHomePath`
   - `apps/app/shared/lib/localePath.ts`, `apps/app/proxy.ts`, `apps/app/app/page.tsx`,
     `apps/app/app/[locale]/(authenticated)/(admin)/admin/layout.tsx`, `apps/app/lib/server/requireAdmin.ts`,
     `apps/app/shared/lib/emailVerification.ts`, `apps/app/shared/lib/onboarding.ts`,
     `apps/app/__tests__/singleLayoutHome.test.ts`, `apps/app/__tests__/proxy.test.ts`
6. `feat(app): send post-login and auth links to the common home of the layout`
   - `apps/app/app/[locale]/(unauthenticated)/sign-in/components/SignInForm.tsx`,
     `apps/app/app/[locale]/(unauthenticated)/sign-up/components/SignUpFormClient.tsx`,
     `apps/app/app/[locale]/(unauthenticated)/verify-email/components/VerifyEmailResult.tsx`,
     `apps/app/app/[locale]/(unauthenticated)/verify-email/components/ConfirmEmailChangeResult.tsx`,
     `apps/app/app/global-error.tsx`, `apps/app/shared/hooks/useSignedInRedirect.ts`,
     `apps/app/shared/lib/postLoginNavigation.ts`, `apps/app/shared/providers/AppDesignProvider.tsx`,
     `apps/app/__tests__/postLoginPreferences.test.ts`, `apps/app/__tests__/postLoginFullPageNavigation.test.tsx`
7. `feat(app): serve the common home at /{locale}/dashboard`
   - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/dashboard/page.tsx`,
     `apps/app/__tests__/dashboardAlias.test.tsx`, `apps/app/__tests__/panelTitles.test.ts`
8. `feat(app): run behind the landing rewrite in the single layout`
   - `apps/app/next.config.ts`, `apps/app/__tests__/nextConfigImages.test.ts`,
     `apps/app/__tests__/appZoneContract.test.ts`, `apps/app/shared/lib/privacyPolicyUrl.ts`,
     `apps/app/shared/lib/contactPageUrl.ts`, `apps/app/.env.example`
9. `chore: hash APP_ZONE_URL in the turbo build cache`
   - `turbo.json`
10. `feat(web): rewrite the panel paths to the app zone in the single layout`
    - `apps/web/next.config.ts`, `apps/web/proxy.ts`, `apps/web/__tests__/nextConfigRewrites.test.ts`,
      `apps/web/__tests__/proxyAppZone.test.ts`, `apps/web/__tests__/appZoneContract.test.ts`, `apps/web/.env.example`
11. `feat(web): link to the panel with full-page navigation in the single layout`
    - `apps/web/shared/components/ZoneLink.tsx`, `apps/web/shared/lib/pricingCta.ts`,
      `apps/web/__tests__/pricingCta.test.ts`, `apps/web/app/[locale]/(home)/components/cta.tsx`,
      `apps/web/app/[locale]/(home)/components/hero.tsx`, `apps/web/app/[locale]/components/header/index.tsx`,
      `apps/web/app/[locale]/pricing/components/plan-card.tsx`
12. `docs: describe the split and single app layouts`
    - `docs/AUTH-SSO.md`, `docs/FORKING.md`, `docs/SETUP.md`, `docs/GLOSSARY.md`, `docs/review-checklist.md`,
      `docs/feature-analysis-guide.md`, `README.md`
13. `docs(app): point the 404 home rule at commonHomePath`
    - `apps/app/CLAUDE.md`
14. `docs(claude): list new panel segments in the app zone contract`
    - `.claude/skills/new-crud/SKILL.md`
15. `docs(specs): add six specs and audit the backlog against the code`
    - `specs/BACKLOG.md`, `specs/reference/AUDIT.md`
    - specs novas: `specs/features/admin-plan-prices.md`, `specs/features/admin-user-view-shortcut.md`,
      `specs/features/app-layout-single-domain.md`, `specs/features/kickoff-app-layout-decision.md`,
      `specs/features/landing-session-awareness.md`, `specs/features/single-layout-top-navigation.md`
    - specs vivas: `specs/features/client-error-reporting.md`, `specs/features/firebase-rules-deploy-ci.md`,
      `specs/features/firestore-data-migrations.md`, `specs/features/kickoff-market-fields.md`,
      `specs/features/list-column-sorting.md`
    - specs arquivadas: `docs/features/conversion-funnel-metrics/spec.md`,
      `docs/features/kickoff-dossier-import/spec.md`, `docs/features/last-used-sign-in-method/spec.md`,
      `docs/features/lifecycle-emails/spec.md`, `docs/features/plan-usage-limits/spec.md`,
      `docs/features/prelaunch-waitlist/spec.md`, `docs/features/ui-ux-design-review/spec.md`,
      `docs/features/usage-credits/spec.md`
    - Commit único para as specs escritas com o usuário e para a auditoria desta rodada porque as duas editam
      `specs/BACKLOG.md` e `specs/reference/AUDIT.md`. Separar exigiria `git add -p` nesses dois arquivos. O corpo
      da mensagem registra isso.
16. Depois do `/test`: `docs(specs): close app-layout-single-domain` (gerado pelo `/spec --close`).
17. `docs(features): app-layout-single-domain`
    - `docs/features/app-layout-single-domain/` inteira (`STATE.md`, `analyze/plan.md`, `develop/handoff.md`,
      `review/review.md` e o que o `/test` gravar), sempre o último.

Título de PR sugerido: `feat: single-domain app layout (split/single flag)`.

Depois do último commit aprovado, o orquestrador pergunta se deve rodar
`git push -u origin feat/app-layout-single-domain`.

## Commits realizados

(preenchido pelo orquestrador)
