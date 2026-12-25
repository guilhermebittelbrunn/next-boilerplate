# Revisão: blog da landing em MDX

Leitura de `git diff origin/main...HEAD` (50 arquivos) contra `docs/review-checklist.md`, `docs/DESIGN.md` e o corte da
spec, em 2026-12-23. Nenhum achado bloqueante. Dois defeitos corrigidos no working tree.

## Branch

`feat/landing-blog-content`, nomeada pelo board e reutilizada, com base em `main`. O nome passou no regex do `/review`.
O `project` fica de fora porque o diff toca a `web`, a `e2e` e dois pacotes.

## Achados

| Severidade | Onde | Problema | Ação |
|------------|------|----------|------|
| 🟡 | `apps/web/mdx-components.tsx:12` | O link do artigo usava `next/link` para qualquer caminho interno. Com `NEXT_PUBLIC_APP_LAYOUT=single`, um link para `/pt-br/sign-up` tentaria uma transição no cliente para uma página que outro app Next serve. O resto da landing usa `ZoneLink` nesses caminhos (checklist §3). | corrigido |
| 🟡 | `apps/web/app/[locale]/blog/page.tsx:80` | O link do título é `inline-block`. O `break-words` não reduz a largura mínima do conteúdo, então uma palavra mais larga que a coluna alargaria o link e a página em 320 px. | corrigido, a medir no `/test` |
| 🟡 | `develop/handoff.md` | `anti-ui-slop`, `emil-design-eng`, `break-ui` e `thinkui-anti-slop` não rodaram no `/develop`, "pelo prazo". O contrato as pede em toda mudança de UI. | sem edição; pior caso e foco estão na lista do `/test` |
| 🟢 | `apps/web/shared/lib/blog/source.ts:4` | O padrão `/content/blog/*/*.mdx` ignora sem aviso um arquivo no nível errado (`content/blog/artigo.mdx`) ou com extensão `.md`. O autor não vê a página nem um erro. | sugestão |
| 🟢 | `apps/web/app/[locale]/blog/[slug]/page.tsx:44` | Ao trocar de idioma num artigo sem tradução, o seletor envia a query, mas o redirect do servidor leva à listagem sem ela. Ler a query na página a tiraria da geração estática. | aceito |
| 🟢 | `apps/web/app/[locale]/components/header/index.tsx:101` | Dentro de um artigo, "Blog" não fica marcado no menu, porque a comparação é exata. | sugestão |
| 🟢 | `apps/web/next.config.ts:1` | O `next.config.ts` importa `@next/mdx`, que está em `devDependencies`. A Vercel instala as duas listas no build. Um fork que hospede por conta própria e rode `next start` depois de `pnpm install --prod` não acharia o pacote. | aceito; o plano mediu 9 avisos altos a mais no `audit` com o pacote em `dependencies` |
| 🟢 | `apps/web/mdx-components.tsx:15`, `:22` | Tabela e bloco de código recebem foco por teclado, mas não têm nome acessível. | sugestão |

## Conferido por leitura

- **Rascunho em produção:** listagem, artigo, imagem, RSS, sitemap, cabeçalho e rodapé leem `publishedArticles()`
  (`catalog.ts:49`), que filtra por `NODE_ENV`. O `generateStaticParams` também passa por ela. Os metadados são validados
  antes do filtro.
- **Slug e idioma:** o slug da URL só é comparado com o catálogo e nunca monta caminho nem destino de redirect. O destino
  sai de `blogHref(locale)`, com idioma validado por `ensureSupportedLocale`.
- **SEO:** canônico aponta para a própria página, e hreflang só inclui idiomas existentes. O `x-default` sai quando falta a versão no idioma padrão.
  As páginas fixas não passam os parâmetros novos e mantêm os três idiomas.
- **Escape:** o RSS escapa os cinco caracteres do XML em todo texto e no `href`. O JSON-LD usa o `JsonLd` existente, que
  escapa `<`, `>` e `&`.
- **Datas:** `publishedAt` é data ISO sem hora, exibida e publicada no RSS em UTC. A ordenação compara o texto ISO e
  desempata pelo slug.
- **Proxy:** RSS e imagem do artigo passam pelo matcher como as páginas. Nenhum segmento novo colide com
  `APP_ZONE_LOCALE_SEGMENTS`.
- **RSS vazio:** o exportador do Next 16.4.6 aceita 404 em rota estática (`dist/export/routes/app-route.js:94`).
- **404 localizado:** `not-found.tsx` é componente de cliente e não lê `headers()`, então não torna as rotas do blog
  dinâmicas.
- **`import.meta.glob`:** documentado para Turbopack no Next instalado, com caminho a partir da raiz. Não existe no webpack.
- **Lockfile:** as três variantes do `next@16.4.6` são as mesmas de `origin/main`. A única linha removida é
  `optional: true`.

### Corte da spec

| Item | Código |
|------|--------|
| Um arquivo por idioma publica a página | `source.ts`, `catalog.ts` |
| Listagem com título, resumo e data, do mais novo para o mais antigo | `blog/page.tsx`, `catalog.ts:55` |
| Título, descrição, imagem, dados estruturados e canônico próprios | `blog/[slug]/page.tsx`, `opengraph-image.tsx` |
| Sitemap e RSS por idioma | `sitemap.ts:49`, `rss.xml/route.ts` |
| Artigo sem tradução sem duplicata, hreflang falso ou 404 na troca | `blog/[slug]/page.tsx:43`, `language-switcher.tsx:53` |
| Rascunho fora da produção | `catalog.ts:50` |
| Idioma sem artigos: sem link e com 404 | `header/index.tsx:94`, `footer.tsx:30`, `blog/page.tsx:22`, `rss.xml/route.ts:20` |

O código cobre os sete itens. Dos sinais de pronto, a leitura em 320 px e o HTML do build dependem do `/test`. Em
`next dev`, o exemplo em rascunho faz o link "Blog" aparecer; em produção, um fork sem artigos mantém a navegação de hoje.

## Correções aplicadas

- `apps/web/mdx-components.tsx`: `Link` trocado por `ZoneLink`. Fora do arranjo `single`, o HTML é o mesmo.
- `apps/web/app/[locale]/blog/page.tsx`: `max-w-full` no link do título.

Nenhum teste existente precisou mudar.

## Raio de impacto

- `buildLocaleMetadata`: três parâmetros opcionais. O `x-default` passa por `resolveLocale`, e o resultado só muda se
  `NEXT_PUBLIC_DEFAULT_LOCALE` for inválida.
- `Header`, `Footer` e `LanguageSwitcher`: `blogLocales` é opcional e vazio por padrão. O layout lê o catálogo, então um
  metadado inválido derruba todas as páginas em desenvolvimento e interrompe o build.
- `externalLinkProps`: uma cópia só. No rodapé, link interno recebe `rel` e `target` indefinidos, que não vão para o HTML.
- `opengraph-image.tsx` da home: o JSX foi para `openGraphImage.tsx` sem mudança de conteúdo.
- `packages/seo` e `packages/internationalization`: só acréscimos. Só a `web` lê a função e as chaves novas.
- `CATEGORY:FEEDFETCHER` libera leitores de feed em toda a landing, e não só no RSS.

## Verificar no `/test`

Itens 1 a 5 em `next build` + `next start`, com `NEXT_PUBLIC_WEB_URL` definida e artigos temporários: um nos três
idiomas, um só em pt-br, um rascunho e um com `&` e `<` no título. Apague-os no fim.

1. **Status HTTP e rascunho (maior risco; o smoke do `/develop` só usou `next dev`).** `curl -sI` em
   `/en/blog/<so-pt>` espera 307 para `/en/blog`, ou para `/en` se não houver artigo em inglês. Slug inexistente,
   rascunho, imagem do rascunho, listagem e RSS de idioma vazio esperam 404. Repita cada chamada, para ler também a
   resposta em cache.
2. **Vazamento do rascunho.** `grep -r` do título em `.next/static`, no sitemap, no RSS e no HTML da home: zero.
3. **Fork sem artigos.** Build sem `content/`. Sitemap, cabeçalho e rodapé iguais aos de `main`.
4. **Metadado inválido.** `publishedAt: "23/12/2026"` e depois `draf: true`: o build para e cita o arquivo.
5. **RSS e imagens.** `xmllint --noout` no feed. A `og:image` responde PNG de 1200 × 630. Uma imagem importada no artigo sai por
   `/_next/image`, e `![]()` para o build.
6. **Link de artigo no arranjo `single`.** Com `NEXT_PUBLIC_APP_LAYOUT=single` e `APP_ZONE_URL`, clique num link do artigo
   para `/pt-br/sign-up`: o navegador carrega um documento novo. `/pt-br/blog` continua na landing.
7. **320 px.** Título com uma palavra de 40 letras na listagem e no artigo, tabela larga e linha de código longa:
   `document.documentElement.scrollWidth` igual a 320, em claro e escuro.
8. **Troca de idioma.** Por clique e teclado, na barra e no menu móvel: listagem e artigo, para idioma com tradução, sem
   tradução e sem blog. Com `?utm_source=x`, a query chega à tradução.
9. **Cabeçalho.** Quatro combinações de docs e blog em 1024, 1280 e 1440 px, visitante e logado, nos três idiomas.
10. **Leitura.** Contraste nos dois temas e foco por Tab na tabela e no bloco de código.
11. **E2E.** O teste novo de `landing.spec.ts` ainda não foi executado.

## Lacunas de teste

| Lacuna | Veredito |
|--------|----------|
| O Vitest não compila MDX, e só o E2E e o build exercitam `source.ts` (do handoff) | continua aberta, aceita; coberta pelos itens 1, 3 e 11 |
| `mdxComponents.test.tsx` não prova o link para o painel no arranjo `single` | aberta. `vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", "single")` com `next/link` simulado basta |
| A query na troca de idioma dentro do blog não é testada; o teste novo lê só o `href` | aberta |
| O redirect de `generateMetadata` não é testado; só o da página | aberta |
| `ensureSupportedLocale` nas rotas novas com idioma inválido | fora de escopo; o proxy não deixa esse caso chegar |

## Decisões

| Decisão | Regra | Tipo |
|---------|-------|------|
| `ZoneLink` nos links do artigo | `repo_pattern` | técnica |
| `max-w-full` no título em vez de tirar o `inline-block`, que o `pressable` exige | `least_impact` | técnica |
| Perder a query no redirect de artigo sem tradução | `least_impact` | técnica |
| Manter `@next/mdx` em `devDependencies` | `repo_pattern` | técnica |
| Não marcar "Blog" no menu dentro de um artigo | `least_impact` | produto |

Nenhuma decisão em aberto.

## Gates

| Comando | Resultado |
|---------|-----------|
| `pnpm --filter web typecheck` | sem erro, repetido depois das correções |
| typecheck de `@repo/seo`, `@repo/internationalization` e `e2e` | sem erro |
| `pnpm check` | 1534 arquivos, sem erro |
| `pnpm --filter @repo/internationalization test` | 8 arquivos, 74 testes |
| `sloplint --scope app` nas telas novas | 0 FAIL, 0 REFLEX, 0 WARN |

A suíte da `web` não rodou depois das correções. A `/code-review` (nível baixo) apontou só o caso do `ZoneLink`.
As regras de `security-audit` e `web-design-guidelines` foram lidas e aplicadas ao diff. `seo-audit`, `ai-seo`,
`copywriting` e `vercel-react-best-practices` não foram carregadas.

## Fora do escopo

`specs/reference/AUDIT.md:109` ainda diz que blog foi descartado como decisão de fork, e `specs/BACKLOG.md` não cita a
spec. Os dois ficam para o fechamento.

## Plano de commits

1. `fix(web): load panel links in articles as full documents`: `apps/web/mdx-components.tsx`
2. `fix(web): keep long article titles inside the listing column`: `apps/web/app/[locale]/blog/page.tsx`
3. `docs(features): landing-blog-content`: `docs/features/landing-blog-content/review/review.md`,
   `docs/features/landing-blog-content/STATE.md`

Commits realizados:

- `dcbf7e31` fix(web): load panel links in articles as full documents
- `9b8ef67a` fix(web): keep long article titles inside the listing column
- `docs(features): landing-blog-content`, com esta revisão e o `STATE.md`

Os três foram para `origin/feat/landing-blog-content`.
