# Pente fino de performance do front-end

Frente de performance da ampliação de escopo de `ui-ux-design-review` (spec, seção "Ampliação de escopo"). Cobre
`apps/app`, `apps/web`, `packages/design-system` e o que `packages/sdk`, `packages/internationalization`,
`packages/analytics` e `packages/auth` colocam no bundle do navegador. Os achados de UI/UX ficam com as outras três
frentes. Quando um achado coincide com um do `plan.md`, cito o ID de lá em vez de repetir.

## 1. Método

Leitura de código com as regras da `vercel-react-best-practices` (oito categorias) e da `animation-performance`, mais
um build de produção dos dois apps para medir o JavaScript de cada rota.

```bash
pnpm install --frozen-lockfile --prefer-offline   # o worktree não tinha node_modules
pnpm --filter web build                           # exit 0, sem .env (só .env.example)
pnpm --filter app build                           # exit 0, sem .env
```

Os dois builds passaram sem segredo nenhum. Nenhum `.env` foi criado nem alterado e nenhum processo ficou rodando.

O Next 16.4.6 com Turbopack não imprime mais a coluna "First Load JS". Calculei com um script que lê o
`page_client-reference-manifest.js` de cada rota em `.next/server/app`, soma os `entryJSFiles` com os
`rootMainFiles` do `build-manifest.json` e comprime cada chunk com gzip. O polyfill (`nomodule`) ficou de fora. É uma
aproximação: o gzip por chunk não é o que a Vercel serve (Brotli), mas a comparação entre rotas vale.

### 1.1 `apps/web` (landing)

Todas as páginas saíram **dinâmicas** (`ƒ`). Só `robots.txt`, `sitemap.xml`, os ícones e a `opengraph-image` são
estáticos.

| Rota | Tipo | JS inicial (raw) | JS inicial (gzip) |
|------|------|------------------|-------------------|
| compartilhado (`rootMainFiles`) | | 434 KB | 129 KB |
| `/[locale]` (home) | ƒ | 1281 KB | 387 KB |
| `/[locale]/pricing` | ƒ | 1273 KB | 384 KB |
| `/[locale]/legal/privacy`, `/legal/terms` | ƒ | 1273 KB | 384 KB |
| `/[locale]/contact` | ƒ | 1462 KB | 443 KB |
| `/[locale]/sign-in` | ƒ | 1467 KB | 445 KB |
| `/[locale]/sign-up` | ƒ | 1466 KB | 445 KB |

A página da home em si adiciona 2 KB gzip. Quase tudo vem do `app/[locale]/layout.tsx`:

| Chunk | gzip | Conteúdo identificado |
|-------|------|-----------------------|
| `1ox07y3gkrexf.js` | 112 KB | `firebase/auth`, React Query, Zod, axios, Radix |
| `35hq-pdz6mkd_.js` | 67 KB | dicionário inteiro (3 idiomas, inclusive as strings do painel, como "Nenhuma entidade cadastrada"), lucide |
| `2idymlre-hs0l.js` | 32 KB | React Query, Radix |
| outros do layout | 25 KB | header, navigation menu, sonner |

### 1.2 `apps/app` (painel)

Todas as rotas são dinâmicas, o que é esperado: dependem de sessão.

| Rota | JS inicial (gzip) |
|------|-------------------|
| compartilhado (`rootMainFiles`) | 130 KB |
| páginas do painel comum (`/`, `/entities`, `/entities/create`, `/entities/edit/[id]`, `/organization`, `/account`) | 654 a 671 KB |
| páginas do admin (`/admin`, `/admin/users`, `/admin/audit`, `/admin/account`) | 649 a 667 KB |
| `/sign-in`, `/sign-up`, `/forgot-password`, `/reset-password` | 441 a 453 KB |
| `/onboarding`, `/confirm-email` | 436 a 442 KB |
| `/verify-email`, `/invite` | 350 a 354 KB |

Os maiores chunks e quem os puxa:

| Chunk | gzip | Conteúdo | Entra por |
|-------|------|----------|-----------|
| `1u-no1x77-dxl.js` | 100 KB | `recharts` | layout `(common)` e layout do admin (barrel, P01) |
| `3uuk2jmqtbuek.js` | 86 KB | `cmdk`, `vaul` | idem |
| `39shylb9w14b6.js` | 59 KB | `react-day-picker`, `input-otp`, `date-fns` | idem |
| `2-81i1pkujzho.js` | 59 KB | dicionário inteiro, 3 idiomas | root layout |
| `3e9t7md8etiiv.js` | 34 KB | `firebase/auth` | root layout |
| `1pok5_6g96891.js` | 26 KB | axios (SDK) | root layout |

CSS: 23 KB gzip nos dois apps (144 a 148 KB raw), um arquivo só.

## 2. Achados

Severidade: 🔴 custo alto em toda visita ou em toda rota; 🟡 custo real e localizado; 🟢 ajuste barato ou só a medir.

| ID | Arquivo:linha | Regra | Sev. | Problema | Correção sugerida | Efeito esperado |
|----|---------------|-------|------|----------|-------------------|-----------------|
| P01 | `apps/app/shared/components/ui/PanelNavbarControls.tsx:4`; também `EntitiesListClient.tsx:7`, `UsersListClient.tsx:8`, `AuditListClient.tsx:3`, `AccountSessionsPanel.tsx:3`, `AccountActivityPanel.tsx:3`, `OrganizationMembersTable.tsx:3`, `OrganizationInvitationsTable.tsx:3`; barrel em `packages/design-system/components/ui/index.ts` | `bundle-barrel-imports` | 🔴 | O `PanelNavbarControls` importa `Select` do barrel `@repo/design-system/components/ui`, que reexporta 63 módulos (`chart`, `category-bar-chart`, `command`, `drawer`, `calendar`, `input-otp`, `carousel`…). O `package.json` do design system não declara `sideEffects: false` e o barrel não está em `optimizePackageImports`, então o build mantém tudo. Como o navbar está nos layouts `(common)` e admin, `recharts`, `cmdk`, `vaul` e `react-day-picker` entram em toda página do painel. Isso também anula o `next/dynamic` que `CommonHomeClient.tsx:21`, `UserActivitySection.tsx:7` e `BillingPlansCard.tsx:12` já fazem para os gráficos | Trocar os 8 imports pelo caminho do arquivo (`@repo/design-system/components/ui/select` etc.), como o resto do app já faz. Para não voltar: regra `noRestrictedImports` no `biome.jsonc` proibindo o barrel em `apps/*`, ou `experimental.optimizePackageImports: ["@repo/design-system/components/ui"]` no `@repo/next-config` | cerca de 245 KB gzip a menos em toda rota do painel (100 recharts + 86 cmdk/vaul + 59 day-picker/otp), de ~655 KB para ~410 KB. Medir de novo depois, porque parte de `react-day-picker` volta nas telas com `DateInput` |
| P02 | `apps/web/app/[locale]/layout.tsx:43`; `packages/design-system/index.tsx:32,51-62`; `packages/auth/provider.tsx:269-290,416-436`; `apps/web/app/[locale]/clientLayout.tsx:12`; `apps/web/app/[locale]/components/header/index.tsx:57,210` | `bundle-conditional`, `bundle-defer-third-party`, `async-defer-await` | 🔴 | A landing inteira passa pelo `DesignSystemProvider`, que monta o `AuthProvider`. Todo visitante anônimo baixa `firebase/auth`, axios e React Query (chunk de 112 KB gzip) e, na montagem, o `adoptSharedSession` faz `POST /api/auth/custom-token`, uma requisição por visita que quase sempre volta vazia. O header só mostra "Entrar" e "Criar conta" quando `loading` vira `false`, então o CTA principal do topo depende do Firebase inicializar e desse POST responder, e o bloco aparece empurrando o seletor de idioma e o tema (layout shift) | Tirar o `AuthProvider` do layout da landing e montá-lo só nos segmentos que precisam dele (`sign-in`, `sign-up`, `contact` se usar sessão). No header, decidir "logado ou não" por um sinal barato (cookie de sessão lido no cliente, sem validar, só para escolher qual botão mostrar) e carregar o `signOut` sob demanda. Renderizar os links de visitante por padrão, sem esperar `loading` | ~110 KB gzip a menos nas páginas de marketing; 1 requisição a menos por visita; CTA do header no primeiro paint, sem shift |
| P03 | `apps/web/app/[locale]/layout.tsx:29-32`; `packages/internationalization/server.ts:24-37`; `packages/analytics/server.ts:15-30`; `apps/web/app/[locale]/pricing/page.tsx:37` | `server-*` (rendering estático), `async-cheap-condition-before-await` | 🔴 | O layout da landing chama `getDictionary()`, que lê `headers()` e `cookies()`, e `resolveConsentBootstrap()`, que lê `cookies()`. Isso torna toda página da landing dinâmica: cada visita roda o servidor, sem HTML em CDN. O idioma já está no segmento `[locale]` e o consentimento pode ser lido no navegador | Usar `getTranslations(locale)` com o `locale` dos `params` (o próprio `opengraph-image.tsx:24` já tem `generateStaticParams`); declarar `generateStaticParams` com os três idiomas no layout; mover a leitura do cookie de consentimento para o cliente (o script de consent mode pode ler `document.cookie` antes de carregar o gtag). Pricing: o país por IP impede o estático; aceitar `ƒ` só nela ou buscar o catálogo por país no cliente | home, legal e `[...rest]` passam a `●` (SSG). TTFB cai para o de CDN; o Lighthouse do `/test` mede o efeito no LCP |
| P04 | `packages/internationalization/client.ts:5,21-29`; `packages/internationalization/translations/global.ts:5-21` | `bundle-conditional`, `server-serialization` | 🟡 | O `client.ts` importa `globalTranslations`, com os três idiomas de todos os apps. A landing leva as strings do painel e o painel leva as da landing; cada visitante usa um idioma só. Na fonte: 183 KB do `apps/app`, 54 KB do `apps/web`, 67 KB de `packages`, 18 KB de `components` | Servir só o idioma ativo: o layout do servidor passa a fatia do dicionário ao `LocaleProvider` (só o idioma da rota), ou o cliente importa `translations/<locale>` por `import()`. Separar `apps.web` de `apps.app` nos entry points. É mudança estrutural no pacote e mexe em 130+ chamadores de `getDictionary()`: candidato a spec própria, não a lote desta feature | estimado: ~45 KB gzip a menos na landing e ~40 KB no painel (a medir no build depois) |
| P05 | `apps/app/app/[locale]/(authenticated)/(common)/(pages)/entities/(pages)/(home)/page.tsx:20-29`; o mesmo em `(common)/(pages)/page.tsx:17`, `entities/(pages)/edit/[id]/page.tsx:23`, `account/(pages)/(home)/page.tsx:19`, `organization/page.tsx:24`, `admin/(pages)/page.tsx:15`, `users/(pages)/(home)/page.tsx:21`, `audit/(pages)/(home)/page.tsx:20`; `apps/app/lib/server/panelSnapshot.ts:23-47` | `async-cheap-condition-before-await`, `server-parallel-fetching` | 🟡 | Cada página espera `isImpersonating()`, que espera `getAppSessionUser()` (`authApi.me`, uma ida à API), e só então dispara o prefetch. São duas idas em série à API antes do HTML. `isImpersonatingSnapshot` (`shared/lib/panelState.ts:99-104`) só pode ser verdadeiro com o cookie de impersonação presente | Ler o cookie primeiro: sem cookie de impersonação, disparar o prefetch em paralelo com o `/auth/me` do layout. Um helper `mayBeImpersonating()` que só olha o cookie resolve as oito páginas | 1 ida à API a menos no caminho crítico de toda página do painel (TTFB) |
| P06 | `apps/app/app/[locale]/(authenticated)/(admin)/admin/(pages)/users/(pages)/edit/[id]/page.tsx:1,35` | `async-suspense-boundaries`, prefetch + `HydrationBoundary` | 🟡 | A edição de usuário é a única tela de detalhe sem prefetch: a página inteira é `"use client"` e busca o usuário depois de hidratar (JS, hidratação, depois a requisição). A edição de entidade já faz certo (`entities/(pages)/edit/[id]/page.tsx:18-37`) | Repetir o padrão de `entities`: `page.tsx` no servidor com `prefetchQuery(queryKeys.users.detail(id))` e o formulário num `EditUserClient` | 1 requisição a menos no cliente; formulário preenchido no primeiro paint |
| P07 | `packages/design-system/components/ui/responsive-image.tsx:83`; `apps/app/shared/components/ui/RecordAvatar.tsx:42-48`; `apps/app/app/[locale]/(authenticated)/(common)/(pages)/entities/(pages)/(home)/EntitiesListClient.tsx:68` | `next/image` (`sizes`) | 🟡 | O `ResponsiveImage` usa `sizes` fixo de `100vw` no mobile mesmo com `width` de 36 px. Na lista de entidades, o avatar ainda vai com `unoptimized`, então cada linha baixa a foto original | Quando `width` vier, passar `sizes` igual à largura em px (ex.: `"36px"`). Tirar o `unoptimized` da lista se o motivo for só o emulador (o `next.config` do app já libera o bucket em `remotePatterns`); se for URL assinada que expira, registrar o motivo e gerar miniatura no upload | KB por linha: da foto original para ~2 a 5 KB por avatar |
| P08 | `packages/auth/provider.tsx:561-571` | `rerender-*` (valor de contexto instável) | 🟡 | O `AuthContext.Provider` recebe um objeto novo a cada render, com os resultados de quatro `useMutation`, que mudam a cada transição de estado. Os 60 arquivos do `apps/app` que chamam `useAuth()` re-renderizam a cada renovação de token, a cada `setUser` e a cada mudança de estado de qualquer mutation de login | Separar estado (`user`, `loading`, `accessToken`) das ações, e memoizar cada valor com `useMemo`. Expor as mutations em contexto próprio ou como funções estáveis | render a menos em toda árvore autenticada a cada renovação de token (~1 por hora) e durante o login |
| P09 | `apps/web/app/[locale]/components/header/index.tsx:56,207`; `packages/design-system/hooks/useMediaQuery.ts:41` | `rendering-hydration-no-flicker` | 🟢 | `useIsLargeDesktop()` devolve `false` no servidor; acima de 1280 px o rótulo do seletor de idioma aparece só depois da hidratação e empurra o resto do header | Mostrar o rótulo com CSS (`hidden xl:inline`) em vez de JS | CLS a menos no header da landing em desktop largo |
| P10 | `apps/app/next.config.ts:21-38`; `packages/next-config/index.ts:7-9` | `next/image` (formato) | 🟢 | O app sobrescreve `images` inteiro e perde `formats: ["image/avif", "image/webp"]` do config compartilhado; o otimizador do app serve só WebP | `images: { ...config.images, remotePatterns: [...] }` | ~20% a menos por imagem otimizada no painel |
| P11 | `packages/design-system/lib/fonts.ts:2-8` | `next/font` (preload) | 🟢 | `GeistSans` e `GeistMono` vêm pré-carregadas em toda página (57 KB cada, `.p.` no nome do arquivo em `.next/static/media`). A mono só aparece em detalhes (`steps.tsx:38,53`, `product-preview.tsx:92`) e disputa banda com a sans, que é a fonte do h1 (o LCP da home) | Carregar a mono com `next/font/local` e `preload: false` (o pacote `geist` não expõe a opção) | 57 KB a menos no caminho crítico do LCP |
| P12 | `apps/web/shared/lib/planCatalog.ts:37-55`; `apps/web/app/[locale]/pricing/page.tsx:38-41` | `server-cache-lru` | 🟢 | Cada visita ao pricing faz uma chamada HTTP à API. A API já guarda o catálogo por 60 min (`apps/api/(shared)/lib/plan-catalog-cache.ts:6`), mas a ida e volta continua | Cache no front por `(locale, country)` com `unstable_cache` ou `"use cache"` e `revalidate` de alguns minutos | 1 requisição a menos por visita ao pricing |
| P13 | `packages/analytics/provider.tsx:4,133-143`; `apps/app/shared/components/notifications/NotificationsBell.tsx:15` | `bundle-dynamic-imports` | 🟢 | O `CookieConsent` (banner e diálogo de preferências) entra no bundle de toda página, inclusive para quem já decidiu. A `NotificationsList` entra em toda página do painel e só aparece com o popover aberto | `next/dynamic` nos dois, com o banner carregado só quando `!snapshot.decided` ou quando as preferências abrem | alguns KB por rota; medir depois do P01 |
| P14 | `apps/app/app/[locale]/(authenticated)/(common)/layout.tsx:40-41,50`; `(admin)/admin/layout.tsx:37-42` | `async-parallel` | 🟢 | Com `ARCJET_KEY` definido, o layout espera o `secure()` antes de começar o snapshot e o `requireAdmin` | Iniciar `resolvePanelSnapshot()` antes de esperar o `secure()` e juntar com `Promise.all` | 1 ida em série a menos quando o Arcjet está ligado |
| P15 | `packages/design-system/styles/globals.css:3` | bundle de CSS | 🟢 | `@source "../**/*.{ts,tsx}"` gera as classes de todos os componentes do design system em toda página (23 KB gzip, bloqueia a renderização) | Só medir no `/test`: se o Lighthouse apontar CSS bloqueante, limitar o `@source` da landing aos componentes usados | a medir |
| P16 | `apps/app/shared/components/ui/Navbar.tsx:23`, `Footer.tsx:52`, `Container.tsx:102`, `PageFormFooter.tsx:30`; `apps/web/app/[locale]/components/header/index.tsx:135` | `animation-performance` (blur) | 🟢 | `backdrop-blur-md` nas barras fixas: o navegador refaz o blur do que passa por baixo a cada quadro de rolagem. Em celular intermediário pode derrubar quadros. Verificado só por leitura | Gravar a rolagem num celular no `/test`; se cair quadro, trocar por fundo opaco `bg-background/95` sem blur | a medir |

Sem achado de performance novo nos itens de movimento: as transições de `width`, `left`, `margin` e `padding` da
sidebar são as G9 a G12 do `plan.md`, e o keyframe de `height` do accordion é a G8. Do ponto de vista de custo, as
correções já planejadas lá (trocar por `transform` e `opacity`) também resolvem o problema de layout a cada quadro.

### Fora da minha frente, anotados de passagem

- `packages/internationalization/server.ts:1` tem `"use server"`. Isso transforma `getDictionary` e `getTranslations`
  em Server Actions, endpoints públicos chamáveis por POST. A intenção parece ser `server-only`. Vale passar para a
  frente de segurança.
- `apps/web/app/[locale]/layout.tsx:14` importa o `QueryProvider` de `apps/app/shared/providers/` por caminho
  relativo entre apps. Funciona, mas quebra a fronteira entre apps; se o P02 tirar o React Query da landing, o import
  some junto.

## 3. Por categoria da skill

**1. Waterfalls.** P05 (duas idas em série à API antes de cada página do painel), P06 (busca no cliente depois da
hidratação) e P14. O root layout do app já faz certo: `Promise.all` de seis leituras (`apps/app/app/layout.tsx:44-58`),
e `resolvePanelSnapshot` e `getAppSessionUser` usam `cache()`. A home do admin e a organização paralelizam os prefetches
com `Promise.all`.

**2. Bundle.** P01 (barrel, o maior ganho do painel), P02 (Firebase na landing), P04 (dicionário inteiro), P13.
`lucide-react`, `date-fns` e `react-icons` já estão na lista padrão de `optimizePackageImports` do Next e não
apareceram como problema. Os gráficos já usam `next/dynamic`, mas o P01 anula isso.

**3. Server-side.** P03 (landing toda dinâmica), P12. `React.cache` já cobre sessão e snapshot. Não achei estado
mutável de requisição em módulo: o `client.ts` do i18n guarda `lastRenderedBrowserLocale`, mas só no navegador, e o
comentário em `client.ts:35-39` explica por quê. O "use server" do i18n está na seção acima.

**4. Data fetching no cliente.** Nada grave. `QueryProvider` com `staleTime` de 60 s, `gcTime` de 5 min, `retry: 1` e
`refetchOnWindowFocus: false` (`apps/app/shared/providers/QueryProvider.tsx:6-25`). Os dados hidratados pelo prefetch
não refazem a busca na montagem. O polling de notificações não roda em segundo plano
(`useUnreadNotificationsCount.ts:42-44`).

**5. Re-render.** P08 (contexto de auth). O `SidebarProvider` e o `UnsavedChangesProvider` memoizam o valor. `key={index}`
só aparece em listas estáticas (`slider.tsx:55`, `field.tsx:215`, `hookformInputOtp.tsx:81`), sem problema.

**6. Rendering.** P09, P11, P16. A home da landing é toda Server Component (a página adiciona 2 KB de JS) e não tem
imagem: o LCP é o h1 do hero, o que deixa a fonte (P11) e o TTFB (P03) como alavancas.

**7. JavaScript.** Nada relevante no escopo.

**8. Avançado.** Nada. O `AuthProvider` já guarda o handler em ref para não recriar a assinatura do token
(`provider.tsx:352-358`).

**`animation-performance`.** Nada novo além de G8 a G12 e do P16. Os demais `transition-[…]` do design system animam
`color`, `border-color`, `background-color` e `box-shadow` em elementos pequenos (anel de foco), sem `transition-all` e
sem `will-change`.

## 4. Ordem sugerida

1. P01: mudança pequena (8 imports e uma regra de lint) e o maior ganho medido. Cabe num lote desta feature.
2. P10, P09, P06 e P07: mudanças locais, de um ou dois arquivos cada.
3. P05: um helper e oito páginas.
4. P02 e P03: mexem na arquitetura da landing (provedores e leitura de cookie). Melhor como spec própria ou lote
   separado, com o `/test` medindo antes e depois.
5. P04: spec própria. Mexe no pacote de i18n e em mais de 130 chamadores.
6. P08, P11 a P16: depois das medições do `/test`.

## 5. O que o `/test` mede

Nada aqui foi medido renderizado. A lista abaixo é o que só o navegador confirma.

- **Lighthouse mobile da landing** (`pnpm lighthouse`, build de produção): `/pt-br`, `/pt-br/pricing`,
  `/pt-br/sign-in`. Registrar Performance, LCP, CLS, TBT e o elemento de LCP. Rodar antes e depois do P01 a P03 quando
  forem implementados.
- **LCP**: confirmar que o elemento é o h1 do hero e quanto tempo ele espera pela `Geist` (P11).
- **CLS**: o header da landing em 390 px e em 1440 px, recarregando como visitante. O bloco "Entrar / Criar conta"
  aparece depois do carregamento (P02) e o rótulo do idioma em ≥1280 px (P09).
- **INP**: abrir e fechar a sidebar do painel e o menu mobile da landing, com CPU 4x mais lenta. Confirma o custo das
  transições G9 a G12.
- **Rede da landing como visitante**: contar as requisições depois do carregamento. Hoje deve aparecer
  `POST /api/auth/custom-token` em toda página (P02).
- **Rede do painel**: em `/admin/users/edit/<id>`, a busca do usuário sai do cliente depois da hidratação (P06); em
  `/entities`, a lista vem hidratada e não há requisição da lista no carregamento.
- **Imagens**: na lista de entidades com foto, o tamanho transferido de cada avatar (P07).
- **Rolagem com `backdrop-blur`**: gravar a rolagem de uma lista longa no painel em 390 px com CPU 4x mais lenta e
  conferir quadros perdidos (P16).
- **Rotas estáticas**: repetir o build e o script da seção 1 depois de qualquer lote que mexa em P01, P02, P03 ou P04, e
  comparar a tabela.
