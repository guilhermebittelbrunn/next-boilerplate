# Handoff: blog da landing em MDX

O blueprint do plano foi implementado sem SDK, API, Firestore, variável de ambiente ou `error.code` novo.

## Blueprint e arquivos

| Item | Arquivos |
|------|----------|
| Dados estruturados | `packages/seo/schema.ts` (`blogPostingSchema`) |
| Textos | `translations/apps/web/pages/blog/index.ts`, `apps/web/pages/index.ts`, `components/header/index.ts` |
| Compilação MDX | `apps/web/package.json` (4 devDependencies), `pnpm-lock.yaml`, `next.config.ts`, `mdx-components.tsx`, `shared/lib/externalLink.ts` |
| Catálogo | `shared/lib/blog/{source,catalog,formatArticleDate}.ts`, `content/blog/hello-world/{pt-br,en,es}.mdx` |
| SEO | `shared/lib/seo.ts` (`availableLocales`, `feedPath`, `article`, `blogFeedTitle`), `shared/lib/openGraphImage.tsx`, `app/[locale]/opengraph-image.tsx` |
| Rotas | `app/[locale]/blog/{page.tsx,[slug]/page.tsx,[slug]/opengraph-image.tsx,rss.xml/route.ts}`, `shared/lib/blog/feed.ts`, `proxy.ts` (`CATEGORY:FEEDFETCHER`) |
| Sitemap | `app/sitemap.ts` |
| Navegação | `app/[locale]/{layout.tsx,paths.ts}`, `components/footer.tsx`, `components/header/{index,language-switcher}.tsx` |
| E2E e docs | `apps/e2e/tests/landing.spec.ts`, `README.md`, `docs/FORKING.md` §3.5, `docs/delivery/03-product-quality.md`, `apps/web/CLAUDE.md` |

Contrato: nenhum DTO ou action mudou. `buildLocaleMetadata` ganhou três parâmetros opcionais; as páginas que já
o chamavam não passam nenhum.

## Desvios e decisões novas

| Decisão | Regra | Tipo |
|---------|-------|------|
| `x-default` compara com `resolveLocale(getDefaultLocale())`, porque `getDefaultLocale()` devolve `string`. Com a env válida o resultado é o mesmo de antes; com env inválida passa a apontar para o primeiro idioma. | `least_impact` | técnica |
| As páginas do blog usam `getTranslations(locale)`, e não `getDictionary()`, que lê `headers()` e tiraria as rotas do build estático. | `repo_pattern` (rodapé) | técnica |
| `pressable`, `hover:no-underline` no link "Todos os artigos" e `text-balance` no `h1` do artigo, além das classes do plano. | `repo_pattern` | técnica |
| O RSS responde 404 com `new Response`, sem `notFound()`. | `least_impact` | técnica |

## Atalhos deliberados

- O catálogo revalida todos os arquivos a cada chamada. Serve para dezenas de artigos; com centenas, guardar o
  resultado por processo.

## Telas novas (`hallmark`)

- Forma: listagem em linhas com `divide-y` e artigo em coluna única de `65ch`, as duas à esquerda em
  `pageContainer`, com `py-16 md:py-24`, como o `LegalDocument`.
- Sistema: `docs/DESIGN.md` travado. Sem sorteio de tema, scaffold, `tokens.css`, carimbo ou log.
- Assinatura e movimento: o título do artigo vence a tela; nada anima.
- `sloplint --scope app` em `blog/page.tsx`, `blog/[slug]/page.tsx` e `mdx-components.tsx`: 0 FAIL, 0 REFLEX,
  0 WARN.
- Com header e rodapé na lista: 1 FAIL (27, `animate-in` do painel móvel), 2 REFLEX (26b) e 1 WARN (29,
  `backdrop-blur`), todos em `header/index.tsx`. Dispensados: as classes já estavam no `HEAD`, e o
  `globals.css:294` zera o deslocamento sob `prefers-reduced-motion`.

## Skills de design

- `hallmark`: confirmou a forma acima; o lint não pediu mudança nas telas novas.
- `web-design-guidelines`: regras lidas em `references/command.md`; saíram `text-balance` e o `hover` do link de
  volta.
- `anti-ui-slop`, `emil-design-eng`, `break-ui`, `thinkui-anti-slop`: não carregadas, pelo prazo. O pior caso
  (título longo, palavra sem espaço) e o foco ficam para o `/test`.
- `frontend-design`, `ui-ux-pro-max`, `design-taste-frontend-v1`, `thinkui`: não usadas; o plano já fixava o
  desenho e não há chave do ThinkUI.
- Skills de movimento, `ask-sonner`, `pick-ui-library`: não há animação, toast nem biblioteca de UI nova.
- `mobile-native`: não carregada; não há gesto nem campo de formulário.

Gate do `DESIGN.md` §5: (1) a estrutura serve a qualquer produto, e o conteúdo é o que a torna do fork; (2)
referência externa pulada, sem chave; (3) vazio é 404 (teste), carregando e erro não se aplicam a página
estática, excesso a verificar no `/test`; (4) só o exemplo em rascunho, sem número inventado; (5) o `h1`, a
confirmar no `/test`; (6) nada foi visto em navegador.

## Validação

| Comando | Resultado |
|---------|-----------|
| `pnpm --filter web typecheck` e `pnpm turbo run typecheck` | sem erro; 15/15 tasks |
| `pnpm check` | 1534 arquivos, sem erro |
| `pnpm --filter web test` | 61 arquivos, 542 testes |
| `pnpm --filter @repo/internationalization test` | 8 arquivos, 74 testes |
| `pnpm turbo run test` | 14/14 tasks, sem cache |
| `pnpm --filter web build` | passou; listagem, artigo, imagem e RSS saem como `●` |
| `pnpm audit --prod --audit-level=high` | 3 altos (1 ignorado), o número que o plano mediu antes |
| `git diff pnpm-lock.yaml` | a única linha removida é `optional: true` |

O build, o smoke e os gates do monorepo rodaram antes de entrarem as classes `pressable`; `pnpm check`, o
typecheck, os testes e o `sloplint` da web rodaram de novo depois. Não rodaram `test:emulator` nem `pnpm e2e`.

Smoke em `next dev` na porta 3001, com `curl` (servidor encerrado, porta livre):

- `/pt-br/blog`, `/pt-br/blog/hello-world` e `/es/blog/hello-world` responderam 200; `/pt-br/blog/nope`, 404;
- a imagem do artigo respondeu 200 `image/png`, e o feed, 200 `application/rss+xml`;
- o HTML do artigo tem um `<h1`, uma `<table`, `<pre tabindex="0">`, `BlogPosting`, hreflang dos três idiomas
  com `x-default`, o `link` do RSS, `og:type=article` e a `og:image` do artigo.

## A verificar no `/test`

- Seletor de idioma nas cinco linhas da §5.7, em navegador, com clique e teclado. O Vitest cobre só o `href`.
- Cabeçalho nas quatro combinações de docs e blog em 1024, 1280 e 1440 px, visitante e logado.
- Listagem e artigo em 320, 390 e 1440 px, claro e escuro, três idiomas; contraste; foco por Tab na tabela e no
  bloco de código.
- Redirect 307 e 404 de rascunho em `next start`, com artigos temporários publicados. Teste unitário cobre a
  decisão, não o status HTTP.
- Imagem importada num artigo servida por `/_next/image`, e `![]()` parando o build.
- Metadado inválido parando o `next build` (o teste cobre a mensagem do catálogo).
- Texto do rascunho ausente de `.next/static`; build sem a pasta `content/`.
- O teste E2E novo (`pnpm e2e`), que não foi executado.

## Lacunas de teste

O Vitest não compila MDX, então o caminho real de `source.ts` só é coberto pelo E2E e pelo build.

## Pendências

Nenhuma de infra e nenhum bloqueio.
