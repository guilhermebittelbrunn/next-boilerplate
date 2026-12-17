# QA: app-layout-single-domain

Rodada autônoma do `/cycle`, passo `/test`, em 2026-12-17. Branch `guilhermebittelbrunn/local-simple-mode` (não é
protegida; o nome definitivo continua com o `/review`). Nada foi commitado.

Resultado: **nenhum defeito de produção**. 17 critérios ✅, 0 ❌, 3 🔒 (rewrite na borda da Vercel, desafio do
segundo fator, IP que o Arcjet do app enxerga). Um teste unitário novo. Todos os processos que subi foram derrubados.

## 1. Cobertura de testes

| Comando | Resultado |
|---|---|
| `pnpm turbo run test --filter=@repo/next-config --filter=@repo/auth --filter=@repo/design-system --filter=@repo/internationalization --filter=api --filter=web --filter=app --concurrency=2` | 13 tarefas verdes (10 do cache). `@repo/next-config` 77, `@repo/auth` 273, `@repo/design-system` 311, `@repo/internationalization` 74 (paridade pt-br/en/es), `api` 2836, `web` 481, `app` 1909 |
| `pnpm --filter app exec vitest run __tests__/landingLinksByLayout.test.ts` (dentro de `apps/app`, `NODE_ENV=test`) | 4 testes passando |
| `pnpm turbo run test` (todos os workspaces, depois do teste novo) | 14 tarefas verdes (13 do cache). `app` subiu para 211 arquivos e 1913 testes; `e2e` (Vitest dos helpers) 41 |
| `pnpm --filter app typecheck` | sem erro |
| `pnpm exec biome check apps/app/__tests__/landingLinksByLayout.test.ts` | `No fixes applied` |
| `pnpm --filter app build` (`single`), `pnpm --filter web build` (`single`, degradado e `split`), `pnpm --filter app build` (`split`) | `exit=0` nos cinco |

Sem `--force`: o cache do turbo não deu motivo de suspeita. A falha `Timeout starting forks runner` do handoff não
voltou; o load average estava em 4 quando a suíte rodou.

Não executados, com o motivo:

- **`test:emulator` e, por consequência, o `pnpm test` da raiz** (que roda `test test:emulator`). O script lê as
  portas de `firebase.json` (Firestore 8080, Storage 9199). A 8080 é de um emulador de outra sessão (PID 29249) e a
  9199 era a do meu emulador: o script veria as duas de pé, escolheria "reuse" e gravaria no Firestore da outra
  sessão. O diff não toca `firestore.rules`, `storage.rules` nem repositório, então essa suíte está fora do escopo
  alterado. 🔒
- **`pnpm e2e`**. O `playwright.config.ts` fixa o Firestore em `127.0.0.1:8080` e reaproveita qualquer emulador que
  responda na 9099. Com a 8080 ocupada pela outra sessão, a suíte ou conversaria com o banco dela ou falharia ao
  subir o próprio emulador. 🔒

### Teste criado

`apps/app/__tests__/landingLinksByLayout.test.ts` (faixa barata, `vi.mock("@/env")` + `vi.stubEnv`): no `single`,
`privacyPolicyUrl` e `contactPageUrl` devolvem `/{locale}/legal/privacy` e `/{locale}/contact` com e sem
`NEXT_PUBLIC_WEB_URL`; no `split`, montam a URL absoluta, ou devolvem `null` quando a variável falta. Fecha a lacuna
que o `review.md` abriu.

### Decisões de custo de teste

Nenhum teste da faixa cara foi criado. O diff não tem consulta ao Firestore, regra de segurança nem contrato de
repositório. O que só um processo de pé prova (rewrite, `assetPrefix`, cabeçalhos, cookie, navegação completa) foi
medido uma vez na passada de navegador e por `curl`, abaixo.

| Módulo tocado | Cobertura que já existia ou foi criada |
|---|---|
| `packages/next-config/app-layout.ts` | `appLayout.test.ts` (38 testes: flag, sufixo da home, rewrites, `isAppZonePath`) |
| `packages/auth/session.ts` | `sessionOrigin.test.ts` (origem pública aceita só no `single`, `NEXT_PUBLIC_WEB_URL` vazia ou inválida recusada) |
| `packages/design-system/providers/auth.tsx` | `authProviderHomePath.test.tsx` |
| `apps/api/(shared)/lib/lifecycle-email-delivery.ts` | `lifecycleEmailDelivery.test.ts` (botão com `/dashboard` no `single`) |
| `apps/app` (home, proxy, pós-login, alias, `next.config`) | `singleLayoutHome`, `proxy`, `postLoginPreferences`, `postLoginFullPageNavigation`, `dashboardAlias`, `nextConfigImages`, `appZoneContract`, `panelTitles` |
| `apps/app/shared/lib/privacyPolicyUrl.ts`, `contactPageUrl.ts` | **novo** `landingLinksByLayout.test.ts` |
| `apps/web` (`next.config`, `proxy`, `pricingCta`) | `nextConfigRewrites`, `proxyAppZone`, `appZoneContract`, `pricingCta` |
| `apps/web/shared/components/ZoneLink.tsx` | sem teste próprio, por decisão do plano; o comportamento foi medido no navegador (seção 4) |

## 2. Critérios de aceite, item a item

Critérios completos em [`criterios-aceite.md`](criterios-aceite.md). "build" quer dizer `next build && next start`
das duas zonas.

| # | Critério | Status | Meio | O que foi observado |
|---|---|---|---|---|
| 1 | Flag nos três apps, default `split` | ✅ | unit + leitura | `appLayout.test.ts` verde; os três `.env.example` têm `NEXT_PUBLIC_APP_LAYOUT="split"`, o da web tem `APP_ZONE_URL=""` |
| 2 | `split` não muda nada | ✅ | e2e (build `split`) | rewrites `{beforeFiles:[],afterFiles:[],fallback:[]}`, zero menção a `APP_ZONE_URL` no log do build; HTML do sign-in do app com 25 `src="/_next/` e 3 `href="/_next/`, zero `/app-static`; "Entrar" da landing vai ao sign-in da web com navegação suave (o marcador `window.__qaMarker` sobreviveu); "Criar conta" aponta para `http://localhost:3000/pt-br/sign-up`; login termina em `localhost:3000/pt-br`; breadcrumb "Início" → `/pt-br`; link de privacidade `http://localhost:3001/pt-br/legal/privacy`; `POST localhost:3000/api/auth/session` com `Origin: http://localhost:3001` → 403 `AUTH_FORBIDDEN_ORIGIN`. Alias: ver observação O1 |
| 3 | Landing inteira no domínio (`single`) | ✅ | curl + e2e | 200 em `/pt-br`, `/pricing`, `/contact`, `/legal/privacy`, `/robots.txt`, `/sitemap.xml`, `/pt-br/opengraph-image`; `/pt-br/nada` 404 com CSP report-only da web e h1 "Página não encontrada" / "Page not found" / "Página no encontrada", botão para `/pt-br`, `/en`, `/es`; `/api` 404 |
| 4 | Área logada e admin no mesmo domínio | ✅ | e2e (build) | dashboard, lista, criar (validação com `aria-invalid` no Nome vazio), editar, conta, admin, usuários e auditoria em `localhost:3001`; o marcador da janela sobreviveu às navegações internas (navegação suave); zero requisição a `localhost:3000` no log de rede; `/pt-br/entities/foo/bar` → 404 do app com "Ir para o início" em `/pt-br/dashboard`. `organization` não foi aberto logado (membros desligados neste ambiente) |
| 5 | Home logada em `/{locale}/dashboard` | ✅ | e2e + unit | login comum → `/pt-br/dashboard`; logado em `/pt-br/sign-in` e `/pt-br/sign-up` → `/pt-br/dashboard`; breadcrumb "Início" → `/pt-br/dashboard` (e `/en/dashboard` em inglês); troca de ambiente do admin → `/pt-br/dashboard`; fallbacks de cadastro, confirmação de e-mail, onboarding e erro global cobertos por `singleLayoutHome.test.ts` |
| 6 | Autenticação inteira pela zona do app | ✅ | curl + e2e | sign-in com "Esqueci minha senha" e chamadas a `localhost:3002/auth/sign-in/provider`; `second-factor`, `email-link`, `forgot-password`, `reset-password`, `verify-email`, `sign-up` → 200; `invite` → 404 do app (sem report-only da web; membros desligados); `POST /api/auth/session`: `Origin` público 400 `AUTH_MISSING_TOKEN`, `evil.example` 403, `null` 403 |
| 6b | Desafio do segundo fator pelo domínio único | 🔒 | n/a | exige `AUTH_SECOND_FACTOR_KEY` na API e um usuário com autenticador inscrito; o seed não traz nenhum. A rota `second-factor` responde 200 pela zona do app |
| 7 | Links entre zonas com navegação completa | ✅ | e2e + unit | "Entrar" (cabeçalho e menu mobile) e "Cadastrar": requisição `Document` nova e marcador perdido; a landing só faz prefetch de `/pt-br`, `/pricing`, `/contact`, `/legal/*`, nunca de `sign-in`/`sign-up`; hrefs relativos nos três idiomas; links do painel `/pt-br/legal/privacy` e `/pt-br/contact` (abrem em aba nova, a página é a da landing). CTA de plano: a página de preços mostra "Planos em breve" sem Stripe local, então o `redirect` de cobrança ficou provado só por `pricingCta.test.ts` |
| 8 | Redirects ficam no domínio público | ✅ | curl + e2e | anônimo: `307` com `location: /pt-br/sign-in?redirect=%2Fpt-br%2Fentities` (idem `dashboard`, `admin`, `/en/account`), sem `localhost:3000`; sign-out do comum e do admin → `/pt-br/sign-in?redirect=%2Fpt-br%2Fdashboard` |
| 9 | Cabeçalhos sem duplicata | ✅ | curl | `/pt-br/sign-in`: 1 `x-frame-options` (`SAMEORIGIN`), 1 `content-security-policy` (o do app, `frame-ancestors 'none'`), 0 `report-only`, 1 `set-cookie` (`x-locale`), `x-robots-tag: noindex` |
| 9b | Arcjet do app enxerga o IP do cliente | 🔒 | leitura | sem `ARCJET_KEY` no ambiente; local, cliente e proxy são o mesmo loopback. Ver item 9 da seção 3 |
| 10 | Assets e imagens do app carregam | ✅ | curl + e2e | 29 assets do HTML do sign-in em `/app-static/_next/static/...`: 25 JS, 2 CSS e 2 `woff2`, todos 200; 0 `/_next/` no HTML do sign-in e do painel, 34 refs `/app-static` no painel; folhas de estilo e fonte GeistSans carregadas em claro (fundo `lab(98.25 …)`) e escuro (`lab(4.03 …)`); 390 px sem rolagem horizontal; foto de entidade enviada pelo formulário renderiza de `http://127.0.0.1:9199/...` (sem `/_next/image`, `naturalWidth` 32); `/favicon.ico`, `/icon.png`, `/apple-icon.png` 200 |
| 11 | Idioma compartilhado | ✅ | e2e | `x-locale` host-only `localhost`, `path=/`, `SameSite=Lax`; troca para English no painel → `/en/account`, depois `localhost:3001/` → `/en` com h1 em inglês; `/en/dashboard` com sidebar "Entities" |
| 12 | Personificação no domínio único | ✅ | e2e | "Painel do usuário" → `/pt-br/dashboard` atuando como `user@example.com` (gráfico 2/2/1 dos registros dele); trocar para `user2@example.com` mostra só "Other Owner Shop" e "Alex Moreira"; voltar a "Administração" → `/pt-br/admin`; zero requisição a `:3000` |
| 13 | E-mails apontam para o domínio único | ✅ | unit + curl | `lifecycleEmailDelivery.test.ts` verde; os caminhos que os links montam (`verify-email`, `reset-password`, `sign-in/email-link`, `account?tab=billing`) respondem pela zona do app em `3001`. Nenhum e-mail real foi disparado |
| 14 | Modo degradado sem `APP_ZONE_URL` | ✅ | e2e (build) | build `exit=0`, aviso impresso 1 vez, rewrites vazios; `/pt-br`, `/pricing`, `/sign-in` 200 e `/entities`, `/dashboard`, `/admin`, `/favicon.ico` 404, todos com `x-frame-options` 1 vez; nenhum 500 |
| 15 | Contrato das zonas guardado por teste | ✅ | unit | `appZoneContract.test.ts` do app (3) e da web (2) verdes. Não mutei a árvore de rotas para ver a falha |
| 16 | `pnpm dev` sobe o `single` | ✅ | e2e (`next dev`) | `next dev` das duas zonas com as variáveis da seção 8A: sign-in 200 por `3001`; a página do painel servida por `3001` registrou `[HMR] connected` e `[Fast Refresh] done in 602ms` no console. Não criei `.env.local` (os `.env` são do usuário), então a linha `pnpm dev` com arquivos locais não rodou literalmente |
| 17 | Documentação descreve o código | ✅ | leitura | os quatro documentos descrevem `split`/`single`; `product-mode.ts` e `keys.ts` tratam `NEXT_PUBLIC_PRODUCT_MODE` só como cobrança. `docs/PRE-PRODUCTION.md:1452-1490` ainda tem a pendência antiga do modo `simple`, com nota dizendo que o comportamento não existe; é a decisão 3 do `review.md`, do `/spec --close` |
| 18 | Rewrite na borda da Vercel com domínio real | 🔒 | n/a | exige os pré-requisitos da seção 12 do plano (projetos, domínio, `APP_ZONE_URL` de produção, Deployment Protection). Não reprova |

## 3. Verificar no `/test` (lista do `review.md`)

1. **Login completo no `single` em build**: **confirmado**. `localhost:3001/pt-br/sign-in` → `POST /api/auth/session`
   200 → documento `/pt-br/dashboard` 200 com a home do painel. Cookie `access-token` em `localhost`, `path=/`,
   `HttpOnly`, `Secure`, `SameSite=Lax`, lido pelo painel na mesma origem (refresh seguinte 200).
2. **`Location` relativo**: **confirmado** em build: `location: /pt-br/sign-in?redirect=%2Fpt-br%2Fentities`.
3. **400 e não 403**: **confirmado**: 400 `AUTH_MISSING_TOKEN` com `Origin: http://localhost:3001`; 403
   `AUTH_FORBIDDEN_ORIGIN` com `http://evil.example` e com `null`.
4. **Cabeçalhos únicos**: **confirmado**: `x-frame-options` 1, CSP do app 1, report-only 0.
5. **Assets em `/app-static`**: **confirmado**: 29 de 29 com 200; 0 `/_next/` no sign-in e no painel logado.
6. **CTAs com navegação completa**: **confirmado**: requisição `Document` em "Entrar" e "Cadastrar", marcador de
   janela perdido, nenhum prefetch RSC de `sign-in`/`sign-up` a partir da landing.
7. **Fluxos 1 a 12 no `single`, 1 a 3 no `split`**: **confirmado**, com três ressalvas: o fluxo 7 (segundo fator)
   ficou 🔒; o fluxo 11 (CTA de plano) não renderiza sem preços da Stripe locais e ficou com a prova unitária; o
   fluxo 12 usou a foto de uma entidade, porque nenhum usuário do seed tem avatar. A sidebar do painel não tem item
   "Início", então o fluxo 4 se resume ao breadcrumb.
8. **Modo degradado em build**: **confirmado** (critério 14).
9. **Arcjet atrás do rewrite**: **🔒 não verificável** aqui. Leitura de
   `next/dist/server/lib/router-utils/proxy-request.js`: o `httpxy` sobe sem `xfwd` e só acrescenta
   `x-forwarded-host`. O endereço de socket que o app vê é o do servidor da web; se o Arcjet do app depender dele e o
   `x-forwarded-for` não chegar, o limite agrupa todos os visitantes num IP só. Na Vercel o rewrite acontece na borda
   e o comportamento pode ser outro. Repro para quem tiver chave: subir o `single` com `ARCJET_KEY`, disparar
   requisições de dois IPs e comparar o `ip.src` nas decisões do painel do Arcjet.
10. **Links do painel para privacidade e contato**: **confirmado**: `/pt-br/legal/privacy` (aba "Privacidade") e
    `/pt-br/contact` (menu do perfil), relativos; a URL abre a página da landing ("Política de Privacidade"). Teste
    unitário novo cobre os dois ramos.
11. **Hot reload pelo `3001`**: **confirmado** quanto à conexão: `[HMR] connected` no console de uma página do
    painel servida por `3001`, com os chunks `hmr-client` vindo de `/app-static/_next/static/`. Uma recarga provocada
    por edição de arquivo não foi exercitada (o QA não edita código de produção). Um cliente `WebSocket` do Node
    direto no socket deu timeout tanto em `3000` quanto em `3001`, então não serve como prova contrária.

## 4. Evidências e2e

Screenshots em `test/e2e/` (descartados pelo `.gitignore`; o texto acima é a prova): `01-landing-single.png`,
`02-sign-in-app-zone.png`, `03-dashboard-single.png`, `04-entities-single.png`, `05-form-invalido.png`,
`06-account-privacy.png`, `07-dashboard-en.png`, `08-entities-es-dark-mobile.png`, `09-dashboard-light.png`,
`10-404-landing.png`, `11-404-app-zone.png`, `12-admin-single.png`, `13-admin-users.png`,
`14-impersonating-user2.png`, `15-entity-photo-unoptimized.png`, `16-pricing-single.png`, `17-landing-focus.png`,
`18-landing-mobile-menu.png`, `19-split-dashboard.png`. Só contas do seed apareceram nas telas.

Contrato de `docs/DESIGN.md` nas telas tocadas:

- Elemento que vence cada tela: na landing, o h1 do hero com "Criar conta"; no dashboard, o h1 "Olá" e a faixa de
  métricas; na lista de entidades, a tabela.
- Foco visível: "Entrar" do cabeçalho, alcançado por Tab, mostra `box-shadow: 0 0 0 3px` na cor primária com 70% de
  opacidade, transição de 0,14 s. Os quatro CTAs da landing têm `pressable`.
- Estados: o formulário de entidade marca o Nome vazio com `aria-invalid`; preços mostra o estado vazio "Planos em
  breve"; 404 da landing e do app com texto real nos três idiomas.
- Light/dark/mobile: claro e escuro em 1280 px, escuro em 390 px (espanhol), sem rolagem horizontal; o painel mobile
  rola a tabela na horizontal dentro do cartão, como antes.
- Alvos de toque: "Entrar" do menu mobile 343×36, "Criar conta" 135×44, "Cadastrar" do cabeçalho 90×32 (acima do
  mínimo de 24 px da WCAG 2.5.8, abaixo dos 44 px recomendados; o tamanho vem de `buttonVariants`, anterior ao diff).
- Movimento: o diff não acrescenta animação; `animation-performance` e `review-animations` não se aplicam.
- `break-ui`: o diff não renderiza dado novo; nada a alimentar.
- `seo-audit`/`ai-seo`: as páginas públicas tocadas só trocaram `<Link>` por `<a>` com o mesmo `href` e texto;
  `robots.txt` e `sitemap.xml` seguem pela web e as páginas do painel seguem com `noindex`.

## 5. Impeccable

`detect` nos seis arquivos do diff (tier de regex): 0 achados. `detect` por URL (o motor não tem sessão, então só as
páginas públicas):

| Tela | A11y | Perf | Tema | Responsivo | Integridade | Achados |
|---|---|---|---|---|---|---|
| `/pt-br` (1280 e 390) | 3 | 3 | 4 | 3 | 3 | `overused-font` (Geist), `nested-cards` 2× |
| `/pt-br/pricing` (390) | 3 | 3 | 4 | 3 | 3 | `overused-font` |
| Painel por `3001` (medido com `agent-browser`) | 3 | 3 | 4 | 3 | 4 | nenhum P0/P1 |

Nenhum P0 ou P1. O `sloplint` com `--url` não rodou o tier renderizado (falta `puppeteer-core` local). O FAIL 26a do
`ZoneLink` foi **derrubado** pela medição do anel de foco acima; o FAIL 27 (`animate-in` sem `motion-reduce` em
`header/index.tsx:268`) é anterior à feature.

### Sugestões de design (P2/P3, sem bloquear)

- P3: a Geist aparece em 83% do texto da landing; é a fonte do design system, não desta feature.
- P2: cartão dentro de cartão em duas seções da landing, fora do diff.
- P3: o "Cadastrar" do cabeçalho tem 32 px de altura; 44 px no mobile seria mais confortável.

## 6. Observações (não são defeitos desta feature)

- **O1. Alias no `split` responde 200 com redirect em streaming.** Logado, `GET localhost:3000/pt-br/dashboard` no
  build `split` devolve HTTP 200 com `<meta id="__next-page-redirect" http-equiv="refresh" content="1;url=/pt-br">`
  e `NEXT_REDIRECT;replace;/pt-br;307`; o navegador termina em `/pt-br`. O critério pedia "307, não 308": não há 308
  nem cache permanente, mas o status HTTP não é 307. Causa provável: o `loading.tsx` de `(common)/(pages)` abre um
  Suspense e o `redirect()` da página acontece depois do início do streaming. Se o 307 de verdade importar, o
  redirect do `split` sai da página e vai para o proxy do app ou para `redirects` do `next.config`. Severidade baixa.
- **O2. Troca de idioma perde a aba da conta.** Em `/pt-br/account?tab=privacy`, escolher English levou a
  `/en/account?tab=profile`. O `LanguageSwitcher` está fora do diff e não conferi o `split`.
- **O3.** Logado, a landing continua mostrando "Entrar". Esperado: a landing ciente da sessão é a spec
  `landing-session-awareness`.
- **O4.** Num estado forçado (cookies limpos com a sessão do Firebase ainda no IndexedDB, que o painel restaurou pelo
  `custom-token`), o "Sair" do admin não saiu de `/pt-br/admin` em 4 s. Repeti num estado limpo, no `single` com
  `next dev` e no `split` com build: nos dois, o admin chegou ao sign-in em menos de 1 s. Não classifiquei como defeito.

## 7. Ambiente do e2e

Portas checadas com `lsof` antes de cada subida; todas estavam livres, exceto a 8080 (emulador de outra sessão,
PID 29249, não tocado e ainda de pé no fim).

| O que subi | Porta | Como terminou |
|---|---|---|
| Emuladores Auth/Firestore/Storage (config alternativa no scratchpad, JDK 21 Zulu) + `pnpm seed` | 9099, 8085, 9199, 4001, 4401, 4501, 9151 | `SIGINT`, todas livres |
| `api` com `next dev` (`single`, depois `split`) | 3002 | derrubada pelo PID |
| `app` com `next start` (build `single`, depois build `split`) e `next dev` (`single`, duas vezes) | 3000 | derrubado pelo PID |
| `web` com `next start` (builds `single`, degradado e `split`) e `next dev` (`single`) | 3001 | derrubado pelo PID |
| Sessões `agent-browser` `qa-sld`, `qa-split`, `qa-sld2` | n/a | fechadas |

Nada foi reaproveitado do usuário. As variáveis foram passadas na linha de comando; os `apps/*/.env` não foram
editados. Os builds deixaram `apps/app/.next` e `apps/web/.next` no estado `split`, sobrescrevendo o que havia.

## 8. Lacunas herdadas

| Lacuna | Origem | Veredito |
|---|---|---|
| `ZoneLink` sem teste próprio | handoff, review | **continua aberta**, por decisão do plano; o comportamento foi medido no navegador aqui |
| E2E Playwright do `single` | plano (pergunta 14) | **fora de escopo** |
| Websocket do HMR | handoff, review | **fechada** quanto à conexão (`[HMR] connected` por `3001`) |
| Rewrite na borda da Vercel | handoff, review | **continua aberta**, 🔒 de infra |
| Ramo `single` de `privacyPolicyUrl`/`contactPageUrl` sem teste | review | **fechada** com `landingLinksByLayout.test.ts` |
| Cookie `access-token` gravado através do `3001` | handoff | **fechada** (seção 3, item 1) |
| Confirmação em `build && start` das duas zonas | handoff | **fechada** |
| Arcjet atrás do rewrite | handoff, review | **continua aberta**, 🔒 sem `ARCJET_KEY` |
| Regressão do `split` por `pnpm e2e` | handoff | **continua aberta**, 🔒 pela 8080 ocupada; o `split` foi conferido à mão nos fluxos 1 a 3 |
| `APP_ZONE_URL` divergente entre build e runtime no proxy da web | review (decisão 2) | **fora de escopo**; não medido |
| `isCommonHomePath` com query string no onboarding | review (nit) | **fora de escopo**; não medido |

## 9. Estado de dev alterado e dados de QA

Só os emuladores locais, que morreram com o processo: as contas do seed (`admin@example.com`, `user@example.com`,
`user2@example.com`; senha em `docs/SETUP.md`), uma entidade "QA Zona Unica Editada" com foto no Storage emulado.
Nenhuma conta criada em projeto Firebase real; nada a acrescentar ao `docs/PRE-PRODUCTION.md`.

## 10. Cross-check

- `apps/app` × `apps/web`: conferidos juntos no `single` (mesmo domínio) e no `split` (domínios separados).
- Comum × admin × admin personificando × anônimo: os quatro percorridos no `single`; comum e admin no `split`.
- `subscription` × `simple`: a rodada usou `subscription`; o `split`/`single` é ortogonal e os testes unitários
  cobrem os dois modos de cobrança onde se cruzam (`pricingCta`).
- Mobile × desktop, light × dark: 390 px e 1280 px, claro e escuro.
- Três idiomas: pt-br, en e es no painel e no 404 da landing.

## 11. Roteiro manual para quem for repetir

1. Subir os emuladores e rodar `pnpm seed`.
2. `pnpm --filter app build` com `NEXT_PUBLIC_APP_LAYOUT=single`, `NEXT_PUBLIC_APP_URL` e `NEXT_PUBLIC_WEB_URL` em
   `http://localhost:3001`; `next start -p 3000` com as mesmas variáveis.
3. `pnpm --filter web build` com `NEXT_PUBLIC_APP_LAYOUT=single` e `APP_ZONE_URL=http://localhost:3000`;
   `next start -p 3001` com as mesmas variáveis.
4. API em 3002 com `NEXT_PUBLIC_APP_LAYOUT=single` e `CORS_ORIGIN=http://localhost:3001`.
5. Em `localhost:3001/pt-br`, clicar "Entrar": espera-se nova requisição de documento e o sign-in com "Esqueci
   minha senha".
6. Entrar com `user@example.com`: espera-se `/pt-br/dashboard`, sem nenhuma requisição a `localhost:3000`.
7. Entidades → Novo → salvar vazio (Nome inválido) → preencher e salvar → editar: espera-se tudo em `3001`, sem
   recarregar a página.
8. Sair: espera-se `/pt-br/sign-in?redirect=%2Fpt-br%2Fdashboard`.
9. Entrar com `admin@example.com`: espera-se `/pt-br/admin`; "Ambiente" → "Painel do usuário" leva a
   `/pt-br/dashboard`; "Atuando como" troca os dados; "Administração" volta a `/pt-br/admin`.
10. `curl -sI localhost:3001/pt-br/entities`: espera-se 307 com `location` relativo.
