# Web Next (`apps/web`)

Regras de escopo para a landing/CTA pública — marketing, SEO, performance e captação. O Claude carrega este arquivo automaticamente ao trabalhar em `apps/web`. Veja também o [`CLAUDE.md`](../../CLAUDE.md) raiz e o [`AGENTS.md`](../../AGENTS.md).

## Foco

- **Performance e SEO** são requisitos de primeira classe: Server Components por padrão, imagens otimizadas, metadata correta (`@repo/seo`), e o mínimo de JS no cliente. `"use client"` só com estado/eventos/browser API.
- **Acessibilidade e responsividade** mobile-first; breakpoints consistentes com o design system.
- **Tema** light/dark/system via `next-themes` + tokens CSS do design system.

## Dados e API

- Quando precisar de dados da API, use **apenas** `@repo/sdk` (sem `fetch`/axios cru nem URL hardcoded).

## i18n e a11y

- **Não** use strings literais em JSX para textos de interface, placeholders, `aria-label`, confirmações ou toasts. Centralize em `@repo/internationalization` (mesmo padrão de chave em `pt-br`, `en`, `es`) — use a skill `/i18n-sync`.
- Ao guardar uma fatia do dictionary em variável, use **nome descritivo** (`heroSection`, `pricingCopy`, …), nunca `t`/`d`.
- Traduções de marketing da web vivem em `packages/internationalization/translations/apps/web/...`.

## UI

- Preferir componentes de `@repo/design-system` antes de duplicar primitives. O contrato visual é [`docs/DESIGN.md`](../../docs/DESIGN.md) (mostradores da landing: variação 6, movimento 4, densidade 3).
- Ordem das skills numa landing: `founder-brand`/`founder-marketing` (posicionamento, promessa, voz) → `copywriting` (h1, CTA, fatos) → `anti-ui-slop` (roteiro `new-work`) → `design-taste-frontend-v1` (corrigir o viés genérico) → `emil-design-eng`/`choreograph` (uma entrada do hero, nada no scroll) → `web-design-guidelines` e `seo-audit` na revisão.
- Nada inventado com cara de real: depoimento, logo de cliente, número de uso. Se o fork ainda não tem, a seção sai da home até ter.

## Testes

- A suíte fica em `apps/web/__tests__/`, roda com `pnpm --filter web test` e usa `environment: "node"`
  (`vitest.config.mts`) — **sem jsdom por padrão e sem plugin do React**. É suíte de lógica pura: helpers de SEO,
  metadata, sitemap. Componente renderizado é validado com `agent-browser`, não aqui.
  - Exceção estreita: conferir **o que um Server Component escreve no HTML** (um `href`, qual locale ele
    usou) com `renderToStaticMarkup`, como em `pricingPage.test.tsx`. O `esbuild.jsx: "automatic"` do
    config existe para isso. Layout, tema e interação continuam com `agent-browser`.
  - Exceção estreita: interação de Client Component cujo estado só muda por evento (abrir/fechar um
    painel, clique num link) pode usar jsdom **no próprio arquivo**, com `// @vitest-environment jsdom` na
    primeira linha e `@testing-library/react`, como em `headerMobileMenu.test.tsx`. O ambiente global
    continua `node`. Layout, tema e largura seguem com `agent-browser`.
- Os aliases `@` e `@repo` estão declarados no `vitest.config.mts`; um import novo que fuja desses dois
  prefixos precisa de alias próprio.
- ⚠️ `turbo build` depende de `test`, então teste quebrado **bloqueia o build da web**. Mantenha a suíte
  determinística e sem rede.
- Não congele em teste as strings pt-br literais de `app/[locale]/sign-{in,up}/validations/`: elas são um
  bug de i18n em aberto, e testá-las travaria o defeito em vez de expô-lo. O padrão do repo é a factory
  `buildXFormSchema(dictionary)`.

## Validação visual

- Toda mudança de UI/fluxo deve ser validada com a skill **`agent-browser`** antes de concluir (ver regra de ouro 11 no `CLAUDE.md` raiz), checando responsivo, tema e estados.

## Blog

- Artigo é `content/blog/<slug>/<idioma>.mdx` com `export const metadata`. Guia do autor em
  [`docs/FORKING.md`](../../docs/FORKING.md) §3.5.
- O catálogo (`shared/lib/blog/catalog.ts`) lê os arquivos por `import.meta.glob`, resolvido no build. Não
  leia `content/` com `fs`: em produção o disco da função não tem a pasta.
- O Vitest não compila MDX. Teste que importa o layout, o sitemap ou o catálogo precisa de
  `vi.mock("@/shared/lib/blog/source", …)`.
