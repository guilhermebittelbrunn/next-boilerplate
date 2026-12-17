---
id: app-layout-single-domain
title: Modo de uso com um domínio só (flag split/single)
status: done
value: alto
effort: M
audience: produto
area: [packages/next-config, apps/web, apps/app, apps/api, docs]
mode: ambos
depends_on: []
contends_on: [packages/next-config/keys.ts, apps/web/next.config.ts, apps/app/next.config.ts]
feature: app-layout-single-domain
updated: 2026-12-17
---

# Modo de uso com um domínio só (flag split/single)

> **Resumo**
> - **O quê:** uma flag `NEXT_PUBLIC_APP_LAYOUT` (`split` | `single`). Em `split` tudo funciona como hoje, com a
>   landing e o painel em endereços diferentes. Em `single` a landing, a área logada e o admin respondem no mesmo
>   domínio, com os dois apps atuais servindo cada um os seus caminhos (multi-zones do Next).
> - **Por quê:** produtos pequenos do portfólio não querem um segundo endereço só para o painel. Hoje o único
>   interruptor que existe (`NEXT_PUBLIC_PRODUCT_MODE=simple`) só esconde a cobrança, e a documentação promete um
>   comportamento de navegação que o código não tem.
> - **Status:** `done` · valor alto · esforço M · produto (fechada na branch em 2026-12-17, PR pendente de merge)
> - **Próximo passo:** nenhum nesta spec. O que foi entregue está na seção "Conferência da entrega", no fim do arquivo;
>   o plano está em [`analyze/plan.md`](analyze/plan.md). Destravou `landing-session-awareness`,
>   `single-layout-top-navigation` e `kickoff-app-layout-decision`

## Problema

Todo fork nasce com dois sites: `exemplo.com` (landing, `apps/web`) e `app.exemplo.com` (painel, `apps/app`). Para um
produto com uma ou duas telas de cadastro e a página de configurações, isso é um domínio a mais para configurar, um
segundo endereço que o usuário estranha e um salto entre sites a cada login. Quem quis evitar isso procurou o modo
`simple`, mas ele não muda a navegação: só tira a cobrança. A tabela de `docs/AUTH-SSO.md` descreve um redirecionamento
que nunca existiu, e o achado está estacionado no registro de auditoria desde 2026-09-25.

## O que já existe no repo

- `packages/next-config/product-mode.ts:12-25`: `getProductMode()` e `isSubscriptionMode()`. É o modelo para a flag
  nova (lida no servidor e no cliente, inlined no build, com default seguro).
- `packages/next-config/keys.ts:28-35` e `:67`: validação de `NEXT_PUBLIC_PRODUCT_MODE`. A flag nova entra no mesmo
  lugar. O comentário em `:28-32`, como o de `product-mode.ts:1-11`, ainda descreve o desenho antigo de navegação.
- `apps/web/next.config.ts` e `apps/app/next.config.ts`: nenhum dos dois tem `rewrites` nem `assetPrefix` hoje.
- `apps/app/app/[locale]/(authenticated)/(common)/paths.ts:12-13`: a home do painel comum é a raiz `/{locale}`, o
  mesmo caminho da landing.
- `apps/app/app/api/auth/` e `apps/web/app/api/auth/`: os dois apps têm `session` e `custom-token`. Os dois também têm
  as páginas `sign-in` e `sign-up` (`apps/app/app/[locale]/(unauthenticated)/` e `apps/web/app/[locale]/`); só o
  `apps/app` tem `second-factor` e trata o segundo fator (`docs/AUTH-SSO.md`, seção "Sessão pendente do
  segundo fator").
- `apps/web/shared/lib/pricingCta.ts:49` (`resolvePanelHomeHref`) e `apps/web/app/[locale]/clientLayout.tsx:35-43`:
  a landing manda para o painel usando `NEXT_PUBLIC_APP_URL`.
- `docs/AUTH-SSO.md:96-119`: tabela do modo `simple` com a nota de que ela descreve um desenho, não o código.
  `specs/reference/AUDIT.md:1283` (E10) e `:1865` (A1) registram o mesmo achado.
- **Lacuna:** não existe forma de servir landing e painel no mesmo domínio, nem flag que diga qual dos dois arranjos
  o fork usa.

## Evidência de mercado

- O Next documenta esse arranjo como multi-zones: vários apps Next servindo partes de um mesmo domínio, cada um com
  deploy próprio. O app principal usa `rewrites` para mandar os caminhos de outra zona ao domínio dela, a outra zona
  configura `assetPrefix`, e link entre zonas é `<a>`, com navegação completa. A mesma página avisa que cada caminho
  precisa pertencer a uma zona só. Fonte: https://nextjs.org/docs/app/guides/multi-zones
- A escolha entre multi-zones e fundir os dois apps foi do usuário em 2026-12-17: multi-zones reaproveita o código
  atual inteiro, com esforço M; fundir os apps exigiria mover a landing ou o painel para pacotes, com esforço G.
- Não há pesquisa de prevalência entre starters. A justificativa é o portfólio de apps pequenos descrito em
  [`portfolio-validation-and-monetization.md`](../../../specs/reference/research/portfolio-validation-and-monetization.md).

## Proposta — corte de MVP

- [x] `NEXT_PUBLIC_APP_LAYOUT` existe nos três apps, validada como `split` ou `single`, com `split` como default. Um
      helper no `@repo/next-config` expõe o valor, no molde de `getProductMode()`.
- [x] Com `split`, nada muda: mesmos endereços, mesmos redirecionamentos, mesmos testes.
- [x] Com `single`, o `apps/web` é o app principal do domínio e reescreve para o `apps/app` os caminhos da área
      logada e do admin. A home logada responde em `/{locale}/dashboard`, porque `/{locale}` continua sendo a landing.
- [x] Com `single`, login, cadastro, recuperação de senha, segundo fator e as rotas `/api/auth/*` usam as do `apps/app`,
      que já tratam o segundo fator. A landing não perde nenhuma página pública: preços, contato, waitlist, legal,
      `sitemap.xml` e `robots.txt` continuam no `apps/web`.
- [x] Os links que atravessam de um app para o outro fazem navegação completa (`<a>`) e usam caminho relativo ao
      domínio quando o modo é `single`, em vez de `NEXT_PUBLIC_APP_URL`.
- [x] O usuário comum entra, usa os CRUDs e as configurações da conta, e o admin usa o `/admin` e a impersonação de
      hoje, tudo sem sair de `exemplo.com`.
- [x] `docs/AUTH-SSO.md`, `docs/FORKING.md`, `docs/SETUP.md` e `docs/GLOSSARY.md` descrevem os dois arranjos como o
      código faz. A tabela do modo `simple` sai, e `NEXT_PUBLIC_PRODUCT_MODE` passa a ser descrito só como o
      interruptor da cobrança. O achado A1/E10 do `AUDIT.md` fecha.
- [x] O `pnpm dev` sobe o modo `single` localmente, com a landing em `localhost:3001` servindo também a área logada.

### Fora do corte

- Cabeçalho da área logada no lugar da barra lateral em `single`: é
  [`single-layout-top-navigation`](../../../specs/features/single-layout-top-navigation.md).
- Landing que mostra a sessão e os links de volta ao site: é
  [`landing-session-awareness`](../../../specs/features/landing-session-awareness.md).
- Um deploy só. Cada zona continua com o próprio projeto na Vercel; fundir os apps foi descartado nesta decisão.
- Renomear ou remover `NEXT_PUBLIC_PRODUCT_MODE`. O valor `simple` continua aceito e continua escondendo a cobrança.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | nenhum |
| `apps/api` | `CORS_ORIGIN` passa a ter uma origem só em `single`; o link dos e-mails (confirmação, ciclo de vida) aponta para o domínio único |
| `apps/app` | `assetPrefix` em `single`; a home comum atende também em `/{locale}/dashboard`; links para a landing viram relativos |
| `apps/web` | `rewrites` em `single`; os CTAs de login e cadastro apontam para as rotas do `apps/app` no mesmo domínio |
| `packages/*` | `@repo/next-config` ganha a flag e o helper |
| Infra/env | `NEXT_PUBLIC_APP_LAYOUT` nos três apps. Em `single`, `NEXT_PUBLIC_APP_URL` continua sendo o endereço público (o domínio único), e o destino dos rewrites vai em `APP_ZONE_URL`, variável nova só de servidor da `apps/web`, lida no build. Nota de 2026-12-17: a primeira versão desta linha dizia que `NEXT_PUBLIC_APP_URL` virava o endereço interno; a implementação seguiu outro caminho, explicado na "Conferência da entrega" |

## Riscos e trade-offs

- Os dois apps usam os mesmos caminhos para `/{locale}`, `sign-in`, `sign-up` e `/api/auth/*`. O multi-zones exige
  que cada caminho pertença a uma zona só, então a lista de rewrites é o contrato do modo `single` e precisa de teste.
- Navegação entre zonas recarrega a página. Entrar na área logada a partir da landing não vai ser uma transição suave.
- Server Actions em `single` exigem `experimental.serverActions.allowedOrigins` com o domínio público, segundo a
  documentação do Next.
- O cookie de sessão fica num host só, o que simplifica a SSO. Em compensação, o `custom-token` entre apps deixa de ser
  necessário em `single`, e o fluxo de SSO precisa continuar funcionando em `split`.
- `NEXT_PUBLIC_APP_URL` muda de significado entre os modos. Um fork que trocar de modo sem atualizar a variável
  quebra os rewrites.
- A suíte E2E roda hoje no arranjo `split`. O modo `single` precisa de pelo menos um fluxo E2E próprio.

## Sinais de pronto

- Com `single`, `exemplo.com/pt-br` mostra a landing, o login leva a `exemplo.com/pt-br/dashboard`, e Entidades,
  Configurações e `/admin` abrem sem trocar de domínio.
- Com `split`, os fluxos e a suíte E2E de hoje passam sem mudança.
- Um usuário com segundo fator ligado entra pelo domínio único.
- A documentação não cita nenhum comportamento do modo `simple` que o código não tenha.

## Perguntas em aberto

- No `split`, a flag é necessária também na `apps/api`? — **recomendação:** sim, para o link dos e-mails e para o
  `CORS_ORIGIN` terem default coerente com o modo.
- Em `single`, trocar o idioma na landing deve valer também na área logada, e o contrário? — **recomendação:** sim.
  O `/analyze` confere se os dois apps gravam o mesmo cookie de idioma; se não gravam, unificar entra no corte.

## Conferência da entrega

Conferido em 2026-12-17 pelo `/spec --close`, no working tree da branch `guilhermebittelbrunn/local-simple-mode`. O
`/review` propôs `feat/app-layout-single-domain` e ainda não criou a branch; os commits esperam a aprovação do usuário.
PR: pendente de merge.

### Corte de MVP, item a item

| # | Item do corte | Evidência no código |
|---|---------------|---------------------|
| 1 | Flag nos três apps, `split` como default, helper no molde de `getProductMode()` | `packages/next-config/app-layout.ts:13-25` (`getAppLayout`, `isSingleLayout`; qualquer valor diferente de `single` vale `split`); validação em `packages/next-config/keys.ts:34` e `:74-75`; `NEXT_PUBLIC_APP_LAYOUT="split"` em `apps/api/.env.example:135`, `apps/app/.env.example:102` e `apps/web/.env.example:83` |
| 2 | `split` não muda nada | `apps/web/next.config.ts:23` e `apps/app/next.config.ts:59` só alteram a configuração dentro de `if (isSingleLayout())`; `commonHomeSuffix()` devolve `""` no `split` (`app-layout.ts:30-32`); a rota alias `dashboard` redireciona para `/{locale}` no `split` (`apps/app/app/[locale]/(authenticated)/(common)/(pages)/dashboard/page.tsx:17-20`) |
| 3 | No `single`, a web reescreve para o app a área logada e o admin; home logada em `/{locale}/dashboard` | contrato das zonas em `app-layout.ts:42-68` e rewrites 1:1 em `:114-132`; aplicados em `beforeFiles` por `apps/web/next.config.ts:23-38`; `assetPrefix` `/app-static` e imagens sem otimizador em `apps/app/next.config.ts:59-72`; home por `commonHomePath` em `apps/app/shared/lib/localePath.ts:17-22`, `apps/app/app/page.tsx:7` e `apps/app/proxy.ts:294` |
| 4 | Login, cadastro, recuperação, segundo fator e `/api/auth/*` pela zona do app; a landing mantém as páginas públicas | `sign-in`, `sign-up`, `forgot-password`, `reset-password`, `verify-email`, `invite` e `confirm-email` em `APP_ZONE_LOCALE_SEGMENTS` (`app-layout.ts:42-57`), `/api/auth` em `APP_ZONE_PATH_PREFIXES` (`:59-62`); `second-factor` e `email-link` ficam sob `sign-in/`; a origem pública é aceita nas rotas de sessão só no `single` (`packages/auth/session.ts:79-92` e `:100-108`); preços, contato, legal, `robots.txt` e `sitemap.xml` não estão na lista e seguem na web |
| 5 | Links entre apps com navegação completa e caminho relativo no `single` | `apps/web/shared/components/ZoneLink.tsx:14-20` (`<a>` para caminho da zona do app no `single`, `next/link` no resto), usado em `apps/web/app/[locale]/components/header/index.tsx:221-242` e `:295-308`, `(home)/components/hero.tsx:42`, `(home)/components/cta.tsx:36` e `pricing/components/plan-card.tsx:72`; hrefs relativos em `apps/web/shared/lib/pricingCta.ts:28-31`, `:58-60` e `:70-72`; na volta, `apps/app/shared/lib/privacyPolicyUrl.ts:10-11` e `contactPageUrl.ts:9` |
| 6 | Comum e admin usam CRUDs, conta, `/admin` e impersonação sem sair do domínio | `entities`, `account`, `organization`, `admin` e `onboarding` na lista de segmentos (`app-layout.ts:42-57`); `apps/app/__tests__/appZoneContract.test.ts` e `apps/web/__tests__/appZoneContract.test.ts` reprovam se uma rota do app ficar fora da lista; percorrido no `/test` (critérios 4 e 12) |
| 7 | Documentação descreve os dois arranjos; a tabela do modo `simple` sai; `NEXT_PUBLIC_PRODUCT_MODE` só como cobrança | `docs/AUTH-SSO.md:97-136` (seção "Arranjo dos apps", sem a tabela antiga; `:135-136` trata o modo de produto só como cobrança); `docs/FORKING.md:397-447` e `:610-613`; `docs/SETUP.md:70-81` e `:168-170`; `docs/GLOSSARY.md:63-70`; comentários do código em `packages/next-config/product-mode.ts:1-11` e `keys.ts:28-39` |
| 8 | `pnpm dev` sobe o `single` com a landing em `localhost:3001` servindo a área logada | variáveis locais descritas em `docs/FORKING.md:433-439` e `docs/SETUP.md:168-170`; `turbo.json:21` põe `APP_ZONE_URL` no hash do `build`; o `/test` subiu as duas zonas com `next dev` e viu o painel servido pela 3001 com HMR conectado (critério 16) |

Corte completo. A `apps/api` ganhou só o sufixo da home no link dos e-mails de ciclo de vida
(`apps/api/(shared)/lib/lifecycle-email-delivery.ts:23`); `CORS_ORIGIN` não mudou no código, e o comentário de
`apps/api/.env.example:45` explica que no `single` a lista de produção tem só a origem pública.

### Resultado do `/test`

17 critérios aprovados, 0 reprovados e 3 não verificáveis neste ambiente: o rewrite na borda da Vercel com domínio
real, o desafio do segundo fator (o seed não tem usuário com autenticador) e o IP que o Arcjet do app enxerga atrás do
rewrite. O login no `single` foi medido em build das duas zonas. Vitest verde em todos os workspaces (`app` 1913, `web`
481, `api` 2836, mais os pacotes), com um teste novo, `apps/app/__tests__/landingLinksByLayout.test.ts`. O
`test:emulator` e o `pnpm e2e` não rodaram porque a porta 8080 estava com o emulador de outra sessão; o diff não toca
regra do Firestore nem repositório. Detalhe em [`test/report.md`](test/report.md).

### Divergência da spec

A spec dizia que, no `single`, `NEXT_PUBLIC_APP_URL` virava o endereço interno do deploy do `apps/app`, destino dos
rewrites. A implementação manteve `NEXT_PUBLIC_APP_URL` como endereço público e criou `APP_ZONE_URL`, variável só de
servidor da `apps/web` (`apps/web/next.config.ts:24`, `apps/web/.env.example:85-88`). Dois motivos: a API monta os links
públicos dos e-mails e da Stripe com `NEXT_PUBLIC_APP_URL`, e uma variável `NEXT_PUBLIC_` com o endereço interno iria
parar no bundle do cliente. A spec estava errada nesse ponto, e a linha "Infra/env" da tabela de impacto foi
corrigida. Não é falha do corte.

### Fora do corte e observações

- **E2E do modo `single`.** A seção de riscos pedia pelo menos um fluxo E2E próprio; o plano deixou isso fora do corte
  (pergunta 14). Fica como tarefa direta no `BACKLOG.md`: um fluxo Playwright no `single` que percorra landing,
  sign-in, dashboard, entidades e admin no mesmo domínio.
- **O1.** No `split`, `GET /pt-br/dashboard` logado responde HTTP 200 com `meta refresh` para `/pt-br`, em vez de um
  307. A causa provável é o `loading.tsx` de `(common)/(pages)`, que abre o streaming antes do `redirect()` da página.
  O navegador chega a `/pt-br` e não há redirect permanente em cache. Se o 307 de verdade importar, o redirect do
  `split` sai da página e vai para o proxy do app ou para `redirects` do `next.config`. Severidade baixa.
- **Arcjet atrás do rewrite.** Não medido, sem `ARCJET_KEY`. O proxy de rewrite do Next acrescenta só
  `x-forwarded-host`; se o Arcjet do app usar o endereço de socket, todos os visitantes podem cair no IP da zona web e
  dividir o mesmo limite. Na Vercel o rewrite acontece na borda e o comportamento pode ser outro. Reprodução no
  `test/report.md`, seção 3, item 9.
- O `apps/web/proxy.ts:63-68` decide em runtime, por `APP_ZONE_URL`, se deixa o caminho passar sem os cabeçalhos da
  web, enquanto os rewrites ficam gravados no build. Com a variável presente no build e ausente no runtime, ou o
  contrário, os cabeçalhos saem duplicados ou faltam. Na Vercel a variável vale para os dois; decisão 2 do
  `review/review.md`, aceita como está.

### Pendências de infra

Nenhum item do corte depende de infra externa: o `split` é o default e não pede nada novo. Quem adotar o `single` em
produção segue os pré-requisitos da seção 12 do [`analyze/plan.md`](analyze/plan.md) e o passo a passo de
`docs/FORKING.md`, seção "Um domínio só": dois projetos na Vercel, domínio público só no projeto da web,
`APP_ZONE_URL` com a URL estável do projeto do app, Deployment Protection desligada no app (ou com bypass para o
rewrite), a flag nos três projetos, `CORS_ORIGIN` com a origem pública e o domínio na lista de domínios autorizados do
Firebase Auth. Esses passos ainda não estão no `docs/PRE-PRODUCTION.md`.
