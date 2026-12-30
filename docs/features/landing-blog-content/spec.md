---
id: landing-blog-content
title: Blog da landing em MDX, com SEO pronto
status: done
value: alto
effort: M
audience: produto
area: [apps/web, packages/seo, packages/internationalization]
mode: ambos
depends_on: []
contends_on: [apps/web/app/sitemap.ts, apps/web/next.config.ts, apps/web/shared/lib/seo.ts, "apps/web/app/[locale]/components/header/index.tsx"]
feature: landing-blog-content
updated: 2026-12-23
---

# Blog da landing em MDX, com SEO pronto

> **Resumo**
> - **O quê:** o fork publica artigos na landing criando um arquivo, com SEO e três idiomas resolvidos.
> - **Por quê:** a landing tem poucas páginas fixas e nenhum lugar para conteúdo que atraia busca orgânica.
> - **Status:** `done` · valor alto · esforço M · produto
> - **Próximo passo:** entregue; aguarda o merge da PR

## Problema

Quem lança um MVP com pouco dinheiro para anúncio depende de busca e de conteúdo compartilhável. A landing traz início,
preços, contato e páginas legais. Para publicar um artigo, o fork precisa montar rota, metadados, sitemap e idiomas, ou
contratar um CMS.

## O que já existe no repo

- `apps/web/app/sitemap.ts:6`: lista fixa de cinco rotas. Toda entrada anuncia os três idiomas (`sitemap.ts:27`).
- `apps/web/shared/lib/seo.ts:67`: `buildLocaleMetadata` monta título, descrição, canônico, alternativas de idioma e
  imagem social de cada página. Também anuncia sempre os três idiomas.
- `apps/web/shared/lib/openGraph.ts:39`: conteúdo da imagem social, com a marca e a descrição da home. A imagem é a
  mesma em todas as páginas de um idioma.
- `packages/seo/schema.ts:6`: schemas de organização, site e FAQ. `packages/seo/json-ld.tsx` injeta com escape.
- `packages/design-system/styles/globals.css:322`: estilo de texto longo (`prose`) já ligado aos tokens do tema.
- `apps/web/app/[locale]/components/header/index.tsx:95` e `footer.tsx:28`: link de documentação que só aparece quando
  o fork preenche `NEXT_PUBLIC_DOCS_URL`. É o precedente para um link que depende de haver conteúdo.
- `apps/web/__tests__/sitemap.test.ts`: compara o sitemap com as páginas do disco, ignora rota dinâmica e exige os três
  idiomas em toda entrada.
- **Lacuna:** nenhum MDX, listagem de conteúdo, RSS ou schema de artigo.

**Tema reaberto.** O [registro de auditoria](../../../specs/reference/AUDIT.md) classificou blog e CMS como decisão de cada fork. O
texto continua sendo do fork. A spec entrega a parte igual em todos, sem painel de edição e sem serviço externo.

## Evidência de mercado

- Benchmark do repositório, coletado em 2026-08-21: blog, docs e landing em 7 de 10 starters. A linha junta os três,
  então não mede só o blog ([nota](../../../specs/reference/research/saas-starter-feature-benchmark.md)).
- Consulta feita na descoberta, em 2026-12-23: Supastarter anuncia blog em MDX, e Makerkit anuncia blog com CMS. A
  página de docs do ShipFast só mostra um componente chamado Blog.
- O Next.js documenta MDX com o pacote oficial `@next/mdx` e mostra a geração de páginas estáticas a partir dos arquivos
  (guia atualizado em 2026-11-23, relido em 2026-12-23).
- Fontes: <https://supastarter.dev/> · <https://makerkit.dev/> · <https://nextjs.org/docs/app/guides/mdx>

## Proposta — corte de MVP

- [x] Criar um arquivo de artigo por idioma publica a página, sem mexer em rota.
- [x] A listagem mostra título, resumo e data, do mais novo para o mais antigo.
- [x] Cada artigo tem título e descrição próprios, imagem social, dados estruturados e link canônico.
- [x] Artigos entram no sitemap e num feed RSS por idioma.
- [x] Artigo sem tradução não gera página duplicada nem alternativa de idioma falsa, e trocar de idioma nele não leva a
      um 404.
- [x] Rascunho aparece em desenvolvimento e fica fora do build de produção.
- [x] Sem artigo publicado naquele idioma, o link do blog não aparece e a rota responde 404.

### Fora do corte

- Editor visual, CMS externo e agendamento.
- Comentários, busca, categorias e página de autor.
- Central de ajuda: pode reaproveitar a mesma base depois.
- Geração automática de artigos.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | nenhum |
| `apps/api` | nenhum |
| `apps/app` | nenhum |
| `apps/web` | listagem, artigo, RSS, sitemap, metadados por idioma disponível, troca de idioma e links no cabeçalho e no rodapé |
| `packages/*` | schema de artigo em `seo`; textos de interface nos três idiomas |
| Infra/env | nenhuma variável; dependências de MDX na `web` |

## Riscos e trade-offs

- MDX executa componentes no build. O conteúdo precisa vir do repositório, revisado em PR, e nunca de usuário.
- O artigo é conteúdo e fica fora do dicionário. Os rótulos da página continuam no dicionário.
- Publicar exige commit e deploy. Isso atende quem desenvolve o próprio produto, mas não uma equipe editorial.
- O artigo de exemplo não pode ir ao ar por engano num fork. Ele nasce como rascunho.
- O seletor de idioma troca só o prefixo da URL (`language-switcher.tsx:44`). Num artigo sem tradução, isso leva a um
  404.
- O cabeçalho ganha mais um item. A barra completa já espera uma tela mais larga quando há o link de documentação
  (`header/index.tsx:86`), e a conta precisa incluir o blog.
- O `@next/mdx` não lê frontmatter por padrão, e com Turbopack só aceita plugins de opções serializáveis. O `/analyze`
  define onde ficam título, data e resumo sem acumular dependências.
- O teste do sitemap muda junto: a regra dos três idiomas deixa de valer para artigos e continua nas páginas fixas.

## Sinais de pronto

- Um arquivo novo aparece na listagem, no sitemap e no RSS do idioma correto.
- O HTML do servidor já traz o texto e os metadados do artigo.
- Um artigo que só existe em português não aparece na listagem, no sitemap nem no RSS em inglês e espanhol.
- Um fork sem artigos tem a mesma navegação de hoje.
- A leitura funciona em 320 px, com tema claro e escuro.

## Perguntas em aberto

Nenhuma impede o `/analyze`. O corte acima já segue estas recomendações, e a triagem pode mudar qualquer uma:

- MDX no repositório ou CMS? **Recomendação:** MDX, sem conta nem custo adicional.
- Aceitar as dependências de MDX? **Recomendação:** sim, só na `web`, pelo pacote oficial do Next.js.
- O que mostrar sem tradução? **Recomendação:** omitir o artigo naquele idioma.
- Para onde vai quem troca de idioma num artigo sem tradução? **Recomendação:** para a listagem do idioma escolhido, ou
  para a home quando esse idioma não tem nenhum artigo.

## Conferência da entrega

Feita em 2026-12-23 no código da branch `feat/landing-blog-content`. PR: pendente de merge.

| Item do corte | Evidência |
|---------------|-----------|
| Arquivo por idioma publica a página | `apps/web/shared/lib/blog/source.ts:4` acha os `.mdx`; `apps/web/app/[locale]/blog/[slug]/page.tsx:30` gera as rotas |
| Listagem com título, resumo e data, do mais novo ao mais antigo | `apps/web/shared/lib/blog/catalog.ts:55`, `apps/web/app/[locale]/blog/page.tsx:21` |
| Título, descrição, imagem social, dados estruturados e canônico | `blog/[slug]/page.tsx:56` e `:84`, `blog/[slug]/opengraph-image.tsx:18`, `packages/seo/schema.ts:62` |
| Sitemap e RSS por idioma | `apps/web/app/sitemap.ts:49`, `apps/web/app/[locale]/blog/rss.xml/route.ts:19` |
| Sem tradução não há página duplicada, alternativa falsa nem 404 na troca de idioma | `blog/[slug]/page.tsx:43` e `:66`, `apps/web/shared/lib/seo.ts:92`, `header/language-switcher.tsx:57` |
| Rascunho só em desenvolvimento | `apps/web/shared/lib/blog/catalog.ts:50` |
| Sem artigo, sem link e com 404 | `header/index.tsx:94`, `footer.tsx:30`, `blog/page.tsx:23`, `blog/rss.xml/route.ts:20` |

- **`/test`:** 17 critérios aprovados, nenhum reprovado e 3 não verificados (leitor de RSS com `ARCJET_KEY`, gates
  completos com emulador e build na Vercel). Detalhe em [`test/report.md`](test/report.md).
- **Deriva:** nenhuma no corte.
- **Pendências de infra:** nenhuma.
