# Plano: blog da landing em MDX, com SEO pronto

Spec de origem: `specs/features/landing-blog-content.md`, aprovada. O corte de MVP e as recomendações dela valem
como decisão. Plano feito dentro de um ciclo, sem ninguém para responder: as ambiguidades estão decididas na §12.

As âncoras foram conferidas neste checkout em 2026-12-23. "Provado" quer dizer medido num protótipo montado numa
cópia do repositório fora dele, já apagada. O que não foi medido está marcado como suposição (§13).

| Abreviação | Caminho |
|------------|---------|
| `<web>` | `apps/web` |
| `<loc>` | `apps/web/app/[locale]` |
| `<header>` | `apps/web/app/[locale]/components/header/index.tsx` |
| `<switcher>` | `apps/web/app/[locale]/components/header/language-switcher.tsx` |
| `<footer>` | `apps/web/app/[locale]/components/footer.tsx` |
| `<i18n>` | `packages/internationalization/translations` |

## 0. Sumário do desenho

- Um artigo é o arquivo `<web>/content/blog/<slug>/<locale>.mdx`. A pasta é o artigo; cada idioma é um arquivo
  dentro dela, com o mesmo slug. Criar o arquivo publica a página.
- Título, resumo, data e rascunho ficam em `export const metadata = { … }` no topo do MDX. É o formato que o
  `@next/mdx` já aceita, sem plugin de frontmatter. Um schema Zod confere o objeto, e o build para com o caminho do
  arquivo quando algo está errado.
- A descoberta usa `import.meta.glob`, que o Turbopack resolve no build. Não há leitura de disco em produção.
- Quatro dependências, todas de build, em `devDependencies` da `web`: `@next/mdx`, `@mdx-js/loader`, `remark-gfm` e
  `@types/mdx`.
- Rotas novas: `/{locale}/blog`, `/{locale}/blog/{slug}`, a imagem social do artigo e `/{locale}/blog/rss.xml`. Todas
  saem estáticas do build.
- `buildLocaleMetadata` passa a receber os idiomas que existem. Páginas fixas seguem anunciando os três.
- Artigo sem tradução naquele idioma redireciona, no servidor, para a listagem ou para a home. O seletor de idioma
  resolve o caso da listagem.
- O link "Blog" entra no cabeçalho e no rodapé só nos idiomas com artigo publicado. A largura da barra não muda de
  regra (medido, §5.6).
- Sem SDK, API, Firestore, variável de ambiente ou infraestrutura.

## 1. Contexto

### 1.1 Problema

A landing tem cinco rotas públicas fixas (`<web>/app/sitemap.ts:6-16`) e nenhum lugar para conteúdo que atraia busca.
Publicar um artigo hoje exige montar rota, metadados, sitemap e idiomas à mão.

### 1.2 Objetivo e corte de MVP

O fork publica um artigo criando um arquivo por idioma. Dentro do corte:

1. arquivo novo publica a página sem mexer em rota;
2. listagem com título, resumo e data, do mais novo para o mais antigo;
3. título, descrição, imagem social, dados estruturados e canônico por artigo;
4. artigos no sitemap e num RSS por idioma;
5. artigo sem tradução sem página duplicada, sem hreflang falso e sem 404 na troca de idioma;
6. rascunho visível em desenvolvimento e fora do build de produção;
7. idioma sem artigo publicado: sem link e com 404 na rota.

Fora do corte, pela spec: editor visual, CMS, agendamento, comentários, busca, categorias, página de autor, central de
ajuda e geração de artigos. Fora por decisão deste plano: paginação da listagem, slug traduzido, destaque de sintaxe,
data de atualização e link visível para o RSS (§12).

### 1.3 Conferência das citações da spec

| Citação | Resultado |
|---------|-----------|
| `sitemap.ts:6` e `:27` | Corretas. |
| `seo.ts:67` | Correta. O laço que anuncia os três idiomas está em `:80-83`. |
| `openGraph.ts:39` | Correta. |
| `packages/seo/schema.ts:6`, `json-ld.tsx` | Corretas. Não há schema de artigo. |
| `globals.css:322` (`prose` ligado aos tokens) | Correta, mas nenhum componente usa `prose` hoje. Sem ajuste, a página rola para o lado em 320 px (§5.5). |
| `header/index.tsx:95`, `footer.tsx:28` | Corretas. |
| `language-switcher.tsx:44` | Incompleta: `:44` tira o prefixo; o endereço do outro idioma é montado em `:96` e seguido em `:61`. |
| `header/index.tsx:86`, "a conta precisa incluir o blog" | A linha está certa. A medição mostra que o ponto de quebra não precisa mudar (§5.6). |
| `contends_on` da spec | Incompleto. A entrega também toca `proxy.ts`, `layout.tsx`, `<switcher>`, `<footer>`, `opengraph-image.tsx`, `packages/seo/schema.ts`, `package.json` da web e `pnpm-lock.yaml`. |

### 1.4 O que a spec não viu

- O bloqueio de bot derrubaria os leitores de RSS. Com `ARCJET_KEY`, o proxy só libera quatro categorias
  (`<web>/proxy.ts:113-120`), e leitor de feed é a categoria `CATEGORY:FEEDFETCHER` do `@arcjet/protocol` 1.16.0.
- Imagem em `<web>/public/` não funciona num artigo. O matcher do proxy só exclui `showcase/` (`proxy.ts:82`), então
  `/foto.png` recebe 307 para `/pt-br/foto.png` e termina em 404 (provado).
- A própria listagem leva a 404 na troca de idioma: de `/pt-br/blog` para um idioma sem artigos (provado). A spec só
  cita o artigo.
- O teste do sitemap descobre páginas pelo disco e falha com `/blog` novo (`sitemap.test.ts:54-68`, `:91-100`).

### 1.5 Apps impactados

| Área | Impacto |
|------|---------|
| `apps/web` | Conteúdo, rotas, SEO, proxy, cabeçalho, rodapé, seletor de idioma, testes, dependências |
| `packages/seo` | `blogPostingSchema` |
| `packages/internationalization` | Textos do blog e o item do cabeçalho |
| `apps/e2e` | Um teste |
| `docs/`, `README.md`, `apps/web/CLAUDE.md` | Como publicar um artigo |
| `apps/app`, `apps/api`, `packages/sdk` | Nenhum |

Área do painel, assinatura, guard e impersonação: N/A. Modo de produto: indiferente. No arranjo `single`, `blog` não está
em `APP_ZONE_LOCALE_SEGMENTS` (`packages/next-config/app-layout.ts`), então a landing responde a rota nos dois arranjos;
`appZoneContract.test.ts` continua valendo sem mudança.

### 1.6 Fontes

- Spec, `.claude/cycle-policy.md`, `docs/DESIGN.md`, `docs/review-checklist.md`.
- Guia de MDX do Next.js, <https://nextjs.org/docs/app/guides/mdx> (`lastUpdated: 2026-11-23`, lido em 2026-12-23).
- Documentação do Turbopack que vem no pacote instalado: `node_modules/next/dist/docs/01-app/03-api-reference/08-turbopack.md:170`.
- Referências não lidas: nenhuma.

## 2. Dados, SDK e API

N/A. O conteúdo é arquivo do repositório. Nenhum `error.code` novo.

## 3. Conteúdo: onde ficam os metadados e como o artigo é achado

### 3.1 Versão e empacotador

Next `16.4.6` (`<web>/package.json`). `next dev -p 3001` e `next build` não passam `--webpack`, então os dois usam
Turbopack, o padrão da versão. O E2E também roda `next dev` (`apps/e2e/playwright.config.ts:107`).

### 3.2 Metadados

| Opção | Pacotes além do básico | Prós e contras |
|-------|------------------------|----------------|
| **`export const metadata` no MDX (adotada)** | nenhum | Formato oficial do guia do Next. O autor escreve um objeto JavaScript em vez de YAML. O tipo não é conferido pelo `tsc`; o Zod cobre. |
| `remark-frontmatter` + `remark-mdx-frontmatter` | 2 | YAML familiar, e os nomes em texto funcionam no Turbopack. Dois pacotes para trocar a sintaxe de quatro campos. |
| `gray-matter` + `fs` | 1 | Exige ler o disco e compilar o MDX por outro caminho. Em página dinâmica, a leitura ocorreria na função da Vercel e dependeria de `outputFileTracingIncludes`. |
| Arquivo `.ts` ao lado do MDX | nenhum | Tipado, mas dois arquivos por idioma contrariam "criar um arquivo". |

### 3.3 Descoberta

| Opção | Por que sim ou não |
|-------|--------------------|
| **`import.meta.glob` (adotada)** | O Turbopack suporta e o Next traz os tipos (`next/types/global.d.ts`). O build embute a lista e os módulos. |
| `fs.readdir` + `import()` com template | O layout também roda em páginas dinâmicas (`/pricing` lê `headers()`), e aí o disco da função precisaria conter a pasta. |
| Índice escrito à mão | Contraria o corte. |

Provado no protótipo, com o build de produção e a pasta `content/` removida do disco antes de subir o servidor:
`/pt-br/pricing` (dinâmica) recebeu a lista de idiomas com blog, e o artigo e os redirecionamentos responderam certo. Em
`next dev`, arquivo criado aparece e arquivo apagado some sem reiniciar. O build também passa sem a pasta `content/` e
com todos os artigos em rascunho.

`import.meta.glob` não existe no webpack. Quem rodar `next build --webpack` perde o blog; nenhum script do repositório
faz isso.

### 3.4 Pacotes

Em `devDependencies` de `<web>/package.json`:

| Pacote | Versão | Para quê |
|--------|--------|----------|
| `@next/mdx` | `16.4.6` (igual ao `next`) | Pacote oficial |
| `@mdx-js/loader` | `^3.1.1` | Compilador que o `@next/mdx` chama |
| `remark-gfm` | `^4.0.1` | Tabela em Markdown. Passado como texto, `"remark-gfm"`, por causa do Turbopack |
| `@types/mdx` | `^2.0.14` | Tipo `MDXComponents` |

`@mdx-js/react` fica de fora: o guia o lista, mas é peer opcional do `@next/mdx` e o build passou sem ele, usando o
`mdx-components.tsx`.

Por que `devDependencies`: o `@mdx-js/loader` tem `webpack` como peer opcional, e o pnpm liga esse peer ao webpack que já
está no lockfile. Em `dependencies`, `pnpm audit --prod --audit-level=high` (job `audit` do CI) passa de 3 para 12
avisos altos. Em `devDependencies` continua em 3 (medido). São ferramentas de build, como `tailwindcss` e `typescript`,
que já estão lá.

⚠️ Instalação: edite o `package.json` à mão e rode `pnpm install` na raiz. Não use `pnpm --filter web add`: ele
reescreveu a variante do `next` no lockfile e deixou a `web` e o `@repo/internationalization` com cópias diferentes do
`next`. Com isso os mocks de `next/navigation` pararam de valer e 56 testes falharam sem relação com o blog. Pelo
caminho recomendado o lockfile só ganha linhas (e perde uma, `optional: true`).

### 3.5 Contratos

`<web>/shared/lib/blog/source.ts` é a única parte que depende do empacotador, separada para o teste trocar por dados
fixos:

```ts
import "server-only";
import type { MDXContent } from "mdx/types";

export const articleMetadata: Record<string, unknown> = import.meta.glob(
    "/content/blog/*/*.mdx",
    { eager: true, import: "metadata" }
);

export const articleBodies = import.meta.glob<{ default: MDXContent }>(
    "/content/blog/*/*.mdx"
);
```

As chaves saem como `/content/blog/<slug>/<locale>.mdx`. Os metadados entram no carregamento; o corpo só é importado pela
página do artigo.

`<web>/shared/lib/blog/catalog.ts`:

```ts
const articleMetadataSchema = z.strictObject({
    title: z.string().trim().min(1),
    description: z.string().trim().min(1),
    publishedAt: z.iso.date(),
    draft: z.boolean().default(false),
});

export type Article = z.infer<typeof articleMetadataSchema> & {
    slug: string;
    locale: Locale;
};

export function listArticles(locale: Locale): Article[];
export function findArticle(locale: Locale, slug: string): Article | undefined;
export function listArticleSlugs(): string[];
export function listArticleLocales(slug: string): Locale[];
export function listBlogLocales(): Locale[];
export function listArticleParams(): { locale: Locale; slug: string }[];
export function loadArticleBody(article: Article): Promise<MDXContent>;
```

Regras do catálogo:

- Slug: `^[a-z0-9]+(?:-[a-z0-9]+)*$`. O nome do arquivo tem de ser um dos `locales`. Fora disso, erro com o caminho.
- `strictObject` pega chave digitada errada (`draf: true` publicaria o rascunho sem aviso).
- Mensagem: `` `Invalid metadata in ${path}: ${z.prettifyError(error)}` ``. Provado: data `23/12/2026` e arquivo sem
  `metadata` param o build e, em desenvolvimento, respondem 500 com essa mensagem.
- Validação roda em todos os arquivos, inclusive rascunhos, antes do filtro.
- Ordem: `publishedAt` decrescente; empate pelo slug.
- Rascunho entra quando `process.env.NODE_ENV !== "production"`, lido na chamada e não no carregamento do módulo.
- Data futura publica na hora. Agendamento está fora do corte; o guia do autor avisa.

O mesmo slug liga as traduções: `content/blog/hello-world/en.mdx` é a tradução de `…/hello-world/pt-br.mdx`. Não há campo
para preencher nem para errar.

## 4. Rotas

### 4.1 Mapa

| URL | Arquivo | Resposta |
|-----|---------|----------|
| `/{locale}/blog` | `<loc>/blog/page.tsx` | 200 com artigos; 404 localizado sem artigos naquele idioma |
| `/{locale}/blog/{slug}` | `<loc>/blog/[slug]/page.tsx` | 200 se existe; 307 se só existe em outro idioma; 404 se não existe em nenhum |
| `/{locale}/blog/{slug}/opengraph-image` | `<loc>/blog/[slug]/opengraph-image.tsx` | PNG 1200 × 630; 404 se o artigo não existe |
| `/{locale}/blog/rss.xml` | `<loc>/blog/rss.xml/route.ts` | XML; 404 sem artigos naquele idioma |

O segmento `rss.xml` não conflita com `[slug]`: segmento fixo tem prioridade e o slug não aceita ponto.

### 4.2 Geração estática

`generateStaticParams` de `[slug]` e da imagem devolve `listArticleParams()`. O RSS usa `dynamic = "force-static"` e os
três idiomas. O build do protótipo marcou todas como `●` (SSG).

`dynamicParams` fica no padrão (`true`). Com `false`, a resposta seria o 404 sem idioma do Next, o mesmo motivo do
rewrite em `proxy.ts:86-89`. Assim, slug desconhecido chega ao `notFound()` e mostra a página traduzida.

### 4.3 Resolução do artigo

```ts
async function resolveArticle(params: ArticleParams): Promise<Article> {
    const { locale: segment, slug } = await params;
    const locale = ensureSupportedLocale(segment);
    const article = findArticle(locale, slug);
    if (article) {
        return article;
    }
    if (listArticleLocales(slug).length > 0) {
        redirect(blogHref(locale));
    }
    notFound();
}
```

`blogHref(locale)` devolve `/{locale}/blog` se `listBlogLocales()` inclui o idioma, ou `/{locale}`. `generateMetadata` e a
página chamam a mesma função. A listagem também chama `notFound()` nos dois lugares, senão o título "Blog" entra no
404.

O redirecionamento é 307, porque a tradução pode ser publicada depois. O rascunho em produção não existe para o
catálogo: responde 404 em todos os idiomas.

Medido em `next start`: `/es/blog/hello-world` sem artigos em espanhol → 307 para `/es`; `/en/blog/so-pt` com blog em
inglês → 307 para `/en/blog`; slug inexistente, rascunho, listagem vazia, RSS vazio e imagem de rascunho → 404.

### 4.4 Proxy, CSP e rewrites

- As rotas passam pelo proxy como qualquer página. `/blog/x` sem idioma recebe 307 para o idioma do cookie, e daí a §4.3
  resolve. `/pt-br/blog/rss.xml` responde 200 com `application/rss+xml` e os cabeçalhos de segurança; a CSP não afeta
  XML lido por leitor de feed.
- Acrescentar `"CATEGORY:FEEDFETCHER"` à lista de `arcjetMiddleware` (`proxy.ts:113-120`), com comentário no estilo das
  linhas vizinhas. O tipo de `secure` já aceita (`ArcjetBotCategory`).
- O 307 de `/blog` para um idioma sem artigos termina em 404. É o que o corte pede para a rota (§12, D11).
- `next.config.ts`: `createMDX({ options: { remarkPlugins: ["remark-gfm"] } })(nextConfig)` depois do bloco `single` e
  antes do analyzer. Rewrites e redirects passam intactos; `nextConfigRewrites.test.ts` continuou verde.
- Não acrescentar `mdx` a `pageExtensions`: os artigos são importados, não são rotas.

### 4.5 Preview da Vercel

O preview roda `next build`, com `NODE_ENV=production`, então o rascunho também não aparece lá. Para revisar um artigo no
preview, a PR já vem com `draft: false`; o merge publica.

## 5. SEO e interface

### 5.1 `buildLocaleMetadata`

Parâmetros novos, todos opcionais (`<web>/shared/lib/seo.ts:67`):

```ts
availableLocales?: readonly Locale[]; // padrão: locales
feedPath?: string;                    // vira alternates.types["application/rss+xml"]
article?: { publishedAt: string };    // openGraph.type "article" + publishedTime
```

- `languages` percorre `availableLocales`.
- `x-default` sai só quando o idioma padrão está em `availableLocales`. Nas páginas fixas nada muda.
- A imagem do artigo usa `meta.image`, que já existe: `createMetadata` troca a imagem da home pela informada, com o título
  como texto alternativo (`packages/seo/metadata.ts:80-89`). Medido: `og:image`, dimensões e `twitter:image` corretos.
- Listagem: `availableLocales: listBlogLocales()`. Artigo: `listArticleLocales(slug)`. As duas passam
  `feedPath: "/blog/rss.xml"`; o título do feed é o mesmo do canal (§5.3).

### 5.2 Imagem social

Extrair o JSX de `<loc>/opengraph-image.tsx` (`Monogram`, cores e cartão) para
`<web>/shared/lib/openGraphImage.tsx`, com `renderOpenGraphImage(card: Pick<OpenGraphCard, "brandName" | "logoUrl" | "tagline">): Promise<ImageResponse>`.
A imagem da home chama com o cartão atual; a do artigo, com `tagline: truncateTagline(article.title)`. O
`biome-ignore` do `<img>` vai junto. Os exports `size`, `contentType` e `generateStaticParams` continuam em cada
arquivo de rota, porque o Next os lê ali e `openGraph.test.ts` os importa.

### 5.3 RSS

`<web>/shared/lib/blog/feed.ts`, sem dependência: `buildArticleFeed({ locale, title, description, articles }): string`.
RSS 2.0 com `atom:link rel="self"`, `language` pelo `toBcp47Locale`, e por item `title`, `link`, `guid`
(`isPermaLink="true"`), `pubDate` (`new Date(publishedAt).toUTCString()`) e `description`. Escapar `& < > " '` em todo
texto. URLs absolutas por `getWebBaseUrl()`. Sem `lastBuildDate`: o resultado não depende da hora do build, como o
sitemap. Título do canal: `{blog.title} | {marca}`.

### 5.4 Dados estruturados e sitemap

`packages/seo/schema.ts`:

```ts
export function blogPostingSchema(input: {
    headline: string;
    description: string;
    url: string;
    image: string;
    datePublished: string;
    inLanguage: string;
    organization: { name: string; url: string };
}): WithContext<BlogPosting>;
```

`mainEntityOfPage` recebe `url`; `author` e `publisher` recebem a organização, porque não há página de autor. A página
injeta com `JsonLd`, que já escapa.

Sitemap (`<web>/app/sitemap.ts`): extrair a montagem da entrada para um helper que recebe os idiomas. As cinco rotas
fixas passam `locales`. Depois delas, a listagem (`/blog`, `weekly`, 0.6, `listBlogLocales()`) e cada slug
(`/blog/<slug>`, `monthly`, 0.6, `listArticleLocales(slug)`). Sem `lastModified`, como hoje.

### 5.5 Páginas

Superfície de leitura. Seguem o `LegalDocument` (`<loc>/legal/components/legal-document.tsx`): `pageContainer`,
`py-16 md:py-24`, coluna estreita à esquerda. Server Components, sem JavaScript próprio.

**Listagem.** `h1` com o título do blog e a descrição, como em `/pricing`. Abaixo, `<ul className="divide-y">`: em cada
item, a data (`<time dateTime>`, texto de apoio), o título num `h2` com link e o resumo. Lista com linhas, sem cartões. O
título vence; nada concorre com ele. Coluna máxima de `65ch`, `break-words`.

**Artigo.** Link "Todos os artigos" para a listagem, `h1`, resumo e data no `<header>`; o corpo num `div`:

```
prose max-w-none break-words prose-code:before:content-none prose-code:after:content-none
prose-pre:border prose-pre:bg-muted
```

O limite de `65ch` fica no `<article>`. Sem `break-words`, um trecho de código em linha sem espaços levou a página a
562 px numa tela de 320 px; com ele, 320 px nos dois temas. Os `prose-code` tiram a crase que o plugin de tipografia
escreve em volta do código. `prose-pre` dá contorno ao bloco, cujo fundo no token atual é igual ao da página.

**Rascunho.** Em desenvolvimento, `Badge` com "Rascunho" ao lado da data, na listagem e no artigo.

**Data.** `Intl.DateTimeFormat(toBcp47Locale(locale), { dateStyle: "long", timeZone: "UTC" })`. O `formatPeriodEnd` de
`@repo/shared` não serve: não fixa fuso, e `2026-12-23` viraria dia 22 num servidor a oeste de Greenwich.

**Movimento.** Nenhum. É uma tela de leitura, e o contrato proíbe entrada no scroll e stagger em lista.

**Estados.** Vazio é 404 (corte). Carregando e erro não se aplicam: a página é estática. Excesso: título longo e palavra
sem espaço, cobertos por `break-words`.

**Componentes MDX** (`<web>/mdx-components.tsx`, obrigatório no App Router):

| Elemento | Comportamento |
|----------|---------------|
| `h1` | Vira `h2`. O `h1` da página é o título dos metadados. |
| `a` | `Link` com `externalLinkProps(href)`: endereço `http` abre em aba nova com `noopener noreferrer`. |
| `table` | Dentro de `<div className="overflow-x-auto" tabIndex={0}>`. |
| `pre` | `tabIndex={0}`. |
| `img` (sintaxe `![]()`) | Lança `Import the image and use <Image>: <src>`. O Markdown não resolve caminho relativo e `public/` não funciona (§1.4); melhor parar o build que publicar imagem quebrada. |
| `Image` | `next/image` com `sizes` da coluna. O autor importa a imagem da pasta do artigo, e a largura e a altura vêm do import. |

O `tabIndex` é necessário: sem ele o axe acusa `scrollable-region-focusable` (grave) nos dois elementos. O Biome reprova
com `lint/a11y/noNoninteractiveTabindex`, então cada um leva um `biome-ignore` com o motivo (área que rola precisa ser
alcançável pelo teclado).

`externalLinkProps` existe duplicada em `<header>:46-49` e `<footer>:13-16`. Este seria o terceiro uso: extrair para
`<web>/shared/lib/externalLink.ts` (`isExternal`, `externalLinkProps`) e usar nos três.

### 5.6 Cabeçalho, rodapé e largura

`<loc>/layout.tsx` calcula `const blogLocales = listBlogLocales()` e passa a `Header` e `Footer`. Nos dois a prop é
`blogLocales?: readonly Locale[]`, padrão `[]`, então os testes que montam `<Header />` sem props seguem válidos. São no
máximo três strings enviadas ao cliente, e não a lista de artigos.

Ordem dos itens: Início, Preços, Blog, Contato, Documentação. O painel móvel usa a mesma lista (`<header>:88-96`), sem
mudança própria. No rodapé, "Blog" entra na coluna Produto. `WEB_PATHS` ganha `blog: "/blog"` (`<loc>/paths.ts`).

Medido com a marca padrão, visitante, folga entre a navegação e o grupo da direita já descontado o `gap-6`:

| Itens | Largura | pt-br | en | es | es com lista de espera |
|-------|---------|-------|----|----|------------------------|
| Blog, sem docs | 1024 | 231 | 239 | 164 | 134 |
| Blog e docs | 1024 | 103 | 110 | 32 | 2 |
| Blog e docs | 1280 | 177 | 204 | 122 | 92 |

Só blog cabe em `lg`; com docs, com ou sem blog, a barra completa continua a partir de `xl`. A linha
`FULL_BAR_FROM[docsUrl ? "xl" : "lg"]` (`<header>:86`) fica como está. O comentário de `:37-38` diz "fourth item" e passa a
dizer que o link de documentação, o rótulo mais longo, é o que só cabe a partir de 1280 px.

### 5.7 Seletor de idioma

`LanguageSwitcher` ganha `blogLocales?: readonly Locale[]`, padrão `[]`, passada nas duas chamadas (`<header>:236`,
`:337`):

```ts
const isBlogPath =
    pathWithoutLocale === WEB_PATHS.blog ||
    pathWithoutLocale.startsWith(`${WEB_PATHS.blog}/`);
const hrefFor = (target: Locale) =>
    isBlogPath && !blogLocales.includes(target)
        ? `/${target}`
        : `/${target}${pathWithoutLocale}`;
```

| Página atual | Idioma escolhido | Destino |
|--------------|------------------|---------|
| Listagem | tem artigos | listagem |
| Listagem | sem artigos | home |
| Artigo | tem a tradução | tradução |
| Artigo | tem artigos, sem esta tradução | listagem, pelo 307 do servidor |
| Artigo | sem artigos | home |

O redirecionamento do servidor cobre também o link compartilhado, a URL editada à mão e o prefixo posto pelo proxy. No
navegador, o clique em Español e em English chegou aos destinos certos com `router.push`.

## 6. i18n

Arquivo novo `<i18n>/apps/web/pages/blog/index.ts`, registrado em `<i18n>/apps/web/pages/index.ts` nos três idiomas:

| Chave (`apps.web.pages.blog`) | pt-br | en | es |
|-------------------------------|-------|----|----|
| `title` | Blog | Blog | Blog |
| `description` | Artigos sobre o produto e o que aprendemos ao construí-lo. | Articles about the product and what we learn while building it. | Artículos sobre el producto y lo que aprendemos al construirlo. |
| `allArticles` | Todos os artigos | All articles | Todos los artículos |
| `draft` | Rascunho | Draft | Borrador |

Em `<i18n>/components/header/index.ts`: `blog: "Blog"` nos três. O texto do artigo é conteúdo e fica fora do dicionário.

## 7. Artigo de exemplo

`<web>/content/blog/hello-world/{pt-br,en,es}.mdx`, os três com `draft: true` e `publishedAt: "2026-12-23"`. Título em
pt-br: "Seu primeiro artigo". O texto explica em poucas linhas que aquele é um exemplo em rascunho e mostra um subtítulo,
uma lista, um link interno, um externo, uma tabela e um bloco de código. Sem depoimento, número ou marca inventada. Sem
imagem, para não versionar binário de exemplo; o uso de imagem fica no guia.

Efeito colateral aceito: em `next dev` o link "Blog" aparece por causa do rascunho, inclusive no E2E e nas capturas do
`pnpm --filter e2e showcase`.

## 8. Segurança

- MDX executa código no build e no servidor. O conteúdo vem só do repositório, revisado em PR. O guia do autor diz isso.
- `source.ts` importa `server-only`: o catálogo não vai para o navegador. Medido: o texto do rascunho não aparece em
  `.next/static`. Ele continua no pacote do servidor, sem rota que o sirva.
- `slug` da URL nunca monta caminho de arquivo; só é comparado com o catálogo.
- XML e JSON-LD escapados. Links externos com `noopener noreferrer`.

## 9. Testes

O `/develop` escreve; o `/test` roda. Todos em `<web>/__tests__`, ambiente `node`, salvo indicação. Quem importa
`layout.tsx`, `sitemap.ts` ou o catálogo precisa de `vi.mock("@/shared/lib/blog/source", …)`: o Vite entende
`import.meta.glob`, mas não compila MDX (provado nos dois sentidos).

| Arquivo | Prova |
|---------|-------|
| `blogCatalog.test.ts` (novo) | Ordem e empate; rascunho entra fora de produção e sai com `NODE_ENV=production`; idiomas por slug; idiomas do blog; erro com o caminho para slug, idioma, data, chave extra e metadados ausentes |
| `blogFeed.test.ts` (novo) | XML com escape, URLs absolutas, `pubDate`, ordem; `GET` 404 sem artigos; mesmo resultado em dias diferentes |
| `blogPages.test.tsx` (novo) | HTML da listagem e do artigo com `renderToStaticMarkup`; JSON-LD; `notFound` e os dois destinos do `redirect`; metadados com canônico, hreflang, imagem e feed; `generateStaticParams` sem rascunho em produção |
| `mdxComponents.test.tsx` (novo) | `h1` vira `h2`; link interno e externo; `img` lança erro |
| `blogNavigation.test.tsx` (novo) | Link em `Header` e `Footer` só nos idiomas de `blogLocales`; as quatro combinações com docs, com `lg:hidden` ou `xl:hidden` esperado |
| `languageSwitcherBlog.test.tsx` (novo, jsdom) | As linhas da tabela da §5.7 que o cliente decide; páginas fora do blog seguem iguais |
| `seo.test.ts` | `availableLocales` limita hreflang; `x-default` some sem o idioma padrão; feed; Open Graph de artigo; padrão antigo intacto |
| `openGraph.test.ts` | Parâmetros estáticos da imagem do artigo |
| `rootLayoutAuthProvider.test.tsx` | Só o mock da fonte |
| `proxyBotProtection.test.ts` | `ALLOWED_BOTS` (`:20-25`) com `CATEGORY:FEEDFETCHER` |

`sitemap.test.ts` muda assim:

- Mock da fonte com três artigos: um nos três idiomas, um só em pt-br e um rascunho.
- "lists exactly the indexable pages" (`:91`): `/blog` é esperado só nos idiomas de `listBlogLocales()`; as entradas
  `/blog/*` são conferidas à parte. As páginas fixas mantêm a igualdade exata.
- "alternate in each locale" (`:129`): três idiomas nas páginas fixas; nos artigos, só os que existem.
- Novo: com a fonte vazia, o sitemap é igual ao de hoje, sem `/blog`.
- Novo: rascunho fora com `NODE_ENV=production`.

E2E: um teste em `apps/e2e/tests/landing.spec.ts`. Abre `/pt-br/blog`; se vier 404, `test.skip` (o fork apagou o
exemplo); senão segue o primeiro artigo, confere o `h1` e roda `expectAccessible` nas duas telas. Prova o que o Vitest não
alcança: o MDX compilado pelo Turbopack. Esse arquivo já roda também no projeto de celular (`CRITICAL_FLOWS`).

O Biome não processa `.mdx`. Não há knip nem ferramenta parecida. Um artigo novo dispara o E2E do CI, porque o filtro só
ignora `\.md$`. O CI não roda `next build`; metadado inválido aparece no E2E (500) e no build da Vercel.

## 10. Implementação

### 10.1 Arquivos

Criar:

```
apps/web/
  mdx-components.tsx
  content/blog/hello-world/{pt-br,en,es}.mdx
  shared/lib/externalLink.ts
  shared/lib/openGraphImage.tsx
  shared/lib/blog/{source,catalog,feed,formatArticleDate}.ts
  app/[locale]/blog/page.tsx
  app/[locale]/blog/[slug]/{page,opengraph-image}.tsx
  app/[locale]/blog/rss.xml/route.ts
  __tests__/{blogCatalog,blogFeed}.test.ts
  __tests__/{blogPages,mdxComponents,blogNavigation,languageSwitcherBlog}.test.tsx
packages/internationalization/translations/apps/web/pages/blog/index.ts
```

Alterar:

```
apps/web/{package.json,next.config.ts,proxy.ts,CLAUDE.md}
apps/web/app/sitemap.ts
apps/web/app/[locale]/{layout.tsx,paths.ts,opengraph-image.tsx}
apps/web/app/[locale]/components/footer.tsx
apps/web/app/[locale]/components/header/{index,language-switcher}.tsx
apps/web/shared/lib/seo.ts
apps/web/__tests__/{sitemap,seo,openGraph,proxyBotProtection}.test.ts
apps/web/__tests__/rootLayoutAuthProvider.test.tsx
apps/e2e/tests/landing.spec.ts
packages/seo/schema.ts
packages/internationalization/translations/{components/header,apps/web/pages}/index.ts
pnpm-lock.yaml
README.md, docs/FORKING.md, docs/delivery/03-product-quality.md
```

`blogHref` fica em `catalog.ts`.

### 10.2 Ordem

1. `packages/seo`: `blogPostingSchema`.
2. `packages/internationalization`: chaves (`/i18n-sync`). Vem antes da `web` porque ela não passa no typecheck sem as
   chaves.
3. `web`, dependências e compilação: `package.json`, `pnpm install` na raiz, `next.config.ts`, `mdx-components.tsx`,
   `externalLink.ts`. Rode `pnpm --filter web test`: tem de continuar em 502.
4. `web`, catálogo e artigo de exemplo, com `blogCatalog.test.ts`.
5. `web`, SEO: `seo.ts`, `openGraphImage.tsx`, com testes.
6. `web`, páginas, imagem e RSS, com testes; `CATEGORY:FEEDFETCHER` no proxy.
7. `web`, sitemap.
8. `web`, layout, cabeçalho, rodapé e seletor.
9. E2E e documentação.

Cada item dá um commit, com seus testes.

### 10.3 Documentação

- `docs/FORKING.md`, seção nova `3.5 Blog da landing`, depois de `3.4 Idioma padrão`: onde criar o arquivo, o bloco
  `metadata` comentado campo a campo, tradução pelo mesmo slug, rascunho e preview, imagem importada da pasta do artigo,
  data futura publica na hora, o que acontece sem artigos, como tirar o exemplo, endereço do RSS e o aviso de que MDX é
  código.
- `docs/delivery/03-product-quality.md:206-208`: "cada página pública aparece nos três idiomas" passa a excetuar artigos,
  que aparecem nos idiomas em que existem.
- `README.md:129`: linha do blog na lista da landing.
- `apps/web/CLAUDE.md`: seção curta com o caminho do conteúdo, a regra de mockar `source.ts` e a proibição de ler
  `content/` com `fs`.

`CHANGELOG.md` e `BACKLOG.md` são do fechamento da spec.

### 10.4 Skills

- `docs/DESIGN.md` decidiu a direção visual. Referência externa (ThinkUI/Uizze): não consultada, sem chave.
- `find-animation-opportunities`: nenhum candidato passa no filtro de frequência e propósito. Nada anima.
- `pick-ui-library` e `ask-sonner`: não se aplicam; não há componente de biblioteca nem toast novo.
- Telas novas para a `hallmark` no `/develop`: listagem e artigo. Para `/impeccable audit` no `/test`: as mesmas duas.

## 11. Critérios de aceite

- [ ] **Criar um arquivo publica a página**
  Com `draft: false`, um `content/blog/<slug>/pt-br.mdx` novo aparece em `/pt-br/blog`, em `/pt-br/blog/<slug>`, no
  sitemap e em `/pt-br/blog/rss.xml` depois do build, sem outra alteração. Em `next dev` aparece sem reiniciar, e some
  quando o arquivo é apagado.

- [ ] **Listagem em ordem**
  Cada item mostra título, resumo e data por extenso no idioma da página. A ordem é da data mais nova para a mais antiga,
  com empate pelo slug. A data exibida é a do arquivo em qualquer fuso do servidor.

- [ ] **HTML do servidor completo**
  `curl` da página do artigo traz o texto do corpo, um único `h1`, `<title>` e descrição próprios. Não depende de
  JavaScript.

- [ ] **SEO do artigo**
  Canônico aponta para o próprio endereço. `og:image` é a imagem do artigo, responde 200 em PNG 1200 × 630 e mostra o
  título. `og:type` é `article`, com a data. O JSON-LD é um `BlogPosting` válido com título, descrição, data, idioma,
  URL e imagem.

- [ ] **hreflang só do que existe**
  Artigo em pt-br e en anuncia esses dois e nunca es, no HTML e no sitemap. `x-default` só aparece se houver versão no
  idioma padrão. As cinco páginas fixas seguem com os três idiomas e `x-default`.

- [ ] **RSS por idioma**
  `/{locale}/blog/rss.xml` responde 200 com `application/rss+xml`, é XML válido e lista só os artigos daquele idioma, com
  URL absoluta. Título com `&` e `<` sai escapado. A listagem e o artigo trazem o
  `<link rel="alternate" type="application/rss+xml">`. Com `ARCJET_KEY`, a categoria de leitores de feed está liberada.

- [ ] **Artigo só em português**
  Ele não aparece na listagem, no sitemap nem no RSS de en e es. Abrir `/en/blog/<slug>` responde 307 para `/en/blog`, ou
  para `/en` se não houver artigo em inglês. Nenhuma resposta 200 repete o conteúdo em outro idioma.

- [ ] **Troca de idioma sem 404**
  Pelo seletor, na barra e no menu móvel, as cinco linhas da tabela da §5.7 chegam ao destino indicado. O cookie
  `x-locale` guarda o idioma escolhido. Fora do blog, o seletor continua levando à mesma página.

- [ ] **Rascunho**
  Em `next dev` aparece na listagem, abre e mostra o selo "Rascunho", "Draft" ou "Borrador". No build de produção a
  página e a imagem respondem 404 e o artigo fica fora da listagem, do sitemap e do RSS. O texto dele não está em
  `.next/static`.

- [ ] **Idioma sem artigos**
  A listagem e o RSS respondem 404 e "Blog" não aparece no cabeçalho, no menu móvel nem no rodapé daquele idioma. Nos
  idiomas com artigo, aparece nos três lugares.

- [ ] **Fork sem artigos**
  Com o exemplo em rascunho, ou com a pasta `content/` apagada, o build passa. Navegação, sitemap e larguras ficam iguais
  aos de hoje.

- [ ] **Navegação com docs e blog**
  Nas quatro combinações, em 1024, 1280 e 1440 px, três idiomas, visitante e logado: sem rolagem lateral e sem item
  sobreposto. A barra completa começa em 1024 px sem docs e em 1280 px com docs. O item da página atual tem
  `aria-current="page"` na listagem.

- [ ] **Slug inexistente**
  `/{locale}/blog/nao-existe` responde 404 com a página traduzida e o título de "não encontrada".

- [ ] **Metadado inválido para o build**
  Data fora de `AAAA-MM-DD`, campo faltando, chave desconhecida ou nome de arquivo que não é idioma interrompem o build
  com uma mensagem que cita o arquivo e o campo.

- [ ] **Leitura em 320 px, claro e escuro**
  Sem rolagem lateral da página com tabela larga, linha de código longa e palavra sem espaço. Tabela e bloco de código
  rolam dentro da própria área e recebem foco por Tab. axe sem violação `critical` ou `serious` nos dois temas.

- [ ] **Gates**
  `pnpm turbo run lint typecheck test test:emulator` e `pnpm e2e` verdes. `pnpm audit --prod --audit-level=high` não
  ganha aviso novo.

## 12. Decisões tomadas sem perguntar

| # | Decisão | Regra | Descartado | Tipo |
|---|---------|-------|------------|------|
| D1 | MDX no repositório, só na `web`, pelo pacote oficial | `spec` | CMS | produto |
| D2 | Metadados em `export const metadata`, validados com Zod | `spec` (não acumular dependências) | plugins de frontmatter; `gray-matter`; arquivo `.ts` ao lado | técnica |
| D3 | Descoberta por `import.meta.glob` | `least_impact` | `fs` em tempo de execução; índice manual | técnica |
| D4 | `remark-gfm` incluído; `@mdx-js/react` não | `least_impact` | sem tabelas em Markdown; compilador em Rust, experimental | técnica |
| D5 | Pacotes em `devDependencies` | `repo_pattern` | `dependencies`, que soma 9 avisos altos ao job `audit` | técnica |
| D6 | `content/blog/<slug>/<locale>.mdx`: slug igual nos idiomas | `least_impact` | slug traduzido com campo de ligação | produto |
| D7 | Artigo sem tradução: 307 para a listagem do idioma, ou para a home | `spec` | 404; aviso na página; enviar o mapa de artigos ao cliente | produto |
| D8 | Listagem com troca para idioma sem artigos vai para a home | `spec` (estendida à listagem) | deixar o 404 | produto |
| D9 | `x-default` some quando não há versão no idioma padrão | `spec` (sem alternativa falsa) | apontar para outro idioma | técnica |
| D10 | Preview da Vercel não mostra rascunho | `spec` | liberar por `VERCEL_ENV` | produto |
| D11 | `/blog` sem prefixo segue o cookie e pode dar 404 no idioma sem artigos | `spec` (a rota responde 404) | redirecionar para outro idioma | produto |
| D12 | "Blog" entre Preços e Contato; na coluna Produto do rodapé | `repo_pattern` | fim da lista; coluna própria | produto |
| D13 | Ponto de quebra do cabeçalho inalterado | `least_impact`, com medição | subir para `xl` quando houver blog | técnica |
| D14 | Selo "Rascunho" em desenvolvimento | `least_impact` | sem marca, com o autor achando que publicou | produto |
| D15 | Autor do JSON-LD é a marca | `spec` (sem página de autor) | campo de autor no artigo | produto |
| D16 | Imagem social com o cartão atual e o título no lugar da frase da home | `repo_pattern` | imagem própria por artigo; layout novo | produto |
| D17 | Sem link visível para o RSS, só a descoberta automática | `least_impact` | link na listagem ou no rodapé | produto |
| D18 | Sem data de atualização e sem `lastmod` | `repo_pattern` | campo `updatedAt` | técnica |
| D19 | `![]()` para o build; imagem por import e `<Image>` | `least_impact` | `<img>` sem dimensões; liberar uma pasta de `public/` no proxy | técnica |
| D20 | Exemplo nos três idiomas, em rascunho, slug `hello-world` | `spec` | só pt-br | produto |
| D21 | `CATEGORY:FEEDFETCHER` liberada em toda a landing | `repo_pattern` | pular a checagem só no RSS | técnica |

**Perguntas em aberto:** nenhuma.

## 13. Riscos e suposições

| Item | Situação |
|------|----------|
| `import.meta.glob` prende a `web` ao Turbopack | Aceito. É o empacotador padrão, e só `source.ts` depende dele. |
| Instalar com `--filter web add` quebra 56 testes | Provado. Siga a §3.4. |
| Resposta 307 e 404 de slug ficam em cache até o próximo deploy | Certo por construção: o conteúdo só muda com deploy. |
| Build da Vercel com as `devDependencies` | Suposição. É o padrão da Vercel, e `tailwindcss` já depende disso. |
| Leitor de RSS com `ARCJET_KEY` ligada | Suposição pela lista do `@arcjet/protocol`; não há chave para medir. |
| Cabeçalho logado com blog e docs | Não medido. A menor folga de visitante em 1280 px é 92 px. Fica para o `/test`. |
| Marca do fork com nome longo | A barra já dependia disso, e o item novo reduz a folga (tabela da §5.6). |

Rollback: reverter os commits. Não há dado gravado. Infraestrutura: nada a configurar. Depois do primeiro artigo
publicado, o fork reenvia o sitemap no Search Console, se quiser antecipar a leitura.

## 14. Verificar no `/test`

Dois ambientes: `next dev` com o exemplo em rascunho, e build de produção com `NEXT_PUBLIC_WEB_URL` definida. Para o
build, crie artigos temporários (um nos três idiomas, um só em pt-br, um rascunho, um título longo com `&`) e apague no
fim.

1. Seletor de idioma nas cinco linhas da §5.7, na barra e no menu móvel, com clique e com teclado.
2. Quatro combinações de docs e blog em 1024, 1280 e 1440 px, visitante e logado (admin em espanhol tem o rótulo mais
   longo), e com a lista de espera ligada.
3. Artigo e listagem em 320, 390 e 1440 px, claro e escuro, três idiomas; foco por Tab na tabela e no código.
4. Contraste de link, código, cabeçalho de tabela e selo de rascunho nos dois temas.
5. Título da aba no 404 da listagem e no de slug inexistente, sem "Blog" ou título de rascunho.
6. RSS em validador de XML; sitemap com cada URL respondendo 200 sem redirecionar.
7. Imagem social do artigo com título longo e com acentos.
8. Fork sem artigos: build sem `content/` e comparação do sitemap e da navegação com a base.
9. Texto do rascunho ausente de `.next/static`.
10. Artigo com imagem importada: sem salto de layout e servida por `/_next/image`.
11. Artigo no arranjo `single` com `APP_ZONE_URL` preenchida: `/pt-br/blog` responde pela landing.

## 15. Achados fora do escopo

- Em 320 px, o botão "Cadastrar" cobre o fim da marca `next-boilerplate` no cabeçalho (a marca termina em 167 px e o botão
  começa por volta de 154 px). Já acontece hoje.
- `pnpm audit --prod --audit-level=high` sai com erro no estado atual: dois avisos altos de `domutils`, via
  `apps/email`. O job `audit` do CI deve estar vermelho.
- Arquivo em `<web>/public/` fora de `showcase/` recebe prefixo de idioma do proxy e termina em 404.
- `apps/web` importa `@repo/seo` sem declarar a dependência no `package.json`.
