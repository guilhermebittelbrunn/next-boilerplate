# Relatório de teste: blog da landing em MDX

Rodada de 2026-12-23 na branch `feat/landing-blog-content`. Nenhum defeito que exija voltar ao `/develop`. Ficaram quatro
achados de polimento (P3) e três verificações que dependem de ambiente que não havia aqui.

## Cobertura e gates

| Comando | Resultado |
|---------|-----------|
| `pnpm turbo run lint typecheck test` | 30 de 30 tasks, repetido depois dos testes novos |
| `pnpm check` | 1534 arquivos, sem erro |
| `pnpm --filter web test` | 61 arquivos, 544 testes |
| `pnpm --filter @repo/internationalization test` | 8 arquivos, 74 testes |
| `pnpm --filter web typecheck` | sem erro |
| Testes dos demais workspaces (no turbo) | api 2836, app 2004, design-system 311, auth 282, email 260, shared 128, next-config 78, security 65, analytics 58, e2e 41, sdk 41, payments 19 |
| `next build` da web | passou em todos os cenários válidos e falhou nos quatro inválidos |
| `playwright test` com config temporária (blog e 404 de `landing.spec.ts`) | 4 de 4, em desktop e 390 px |
| `pnpm audit --prod --audit-level=high` | 3 altos (1 ignorado), o mesmo número que o plano mediu antes |
| `sloplint --scope app` nas telas | 0 FAIL, 0 REFLEX, 0 WARN; a camada renderizada não rodou (sem `puppeteer-core`) |
| `pnpm turbo run test:emulator` e `pnpm e2e` completo | não rodaram: porta 8080 ocupada |

Na primeira passada do turbo, `headerSession.test.tsx` ("logado no split") falhou uma vez, com a máquina em carga 63. O
teste passou isolado, na suíte inteira e nas duas passadas seguintes. Trato como instabilidade por carga, não como
regressão, mas o arquivo testa o cabeçalho que este diff altera, então vale observar no CI.

## Testes criados

| Arquivo | O que prova | Nível |
|---------|-------------|-------|
| `apps/web/__tests__/mdxComponents.test.tsx` | link do artigo para o painel vira âncora comum no arranjo `single` | unit |
| `apps/web/__tests__/languageSwitcherBlog.test.tsx` | a troca de idioma leva a query para a tradução | componente, jsdom |
| `apps/web/__tests__/blogPages.test.tsx` | `generateMetadata` também redireciona artigo sem tradução | rota com fonte simulada |

Nenhum teste da faixa cara. O que só o empacotador mostra (MDX compilado, status HTTP, geração estática) já tem o E2E
novo do `/develop`, e medi o resto no build sem persistir. Para catálogo, feed, sitemap, SEO, proxy e navegação, os
testes do `/develop` já cobriam o comportamento.

Lacunas herdadas:

| Lacuna | Veredito |
|--------|----------|
| Vitest não compila MDX; `source.ts` só é exercitado por E2E e build | continua aberta, aceita; E2E executado aqui |
| Link para o painel no arranjo `single` | fechada |
| Query na troca de idioma | fechada |
| Redirect de `generateMetadata` | fechada |
| `ensureSupportedLocale` com idioma inválido nas rotas novas | fora de escopo |

## Lista "Verificar no `/test`" do review

| # | Item | Veredito e medição |
|---|------|--------------------|
| 1 | Status HTTP e rascunho | Confirmado. `/en/blog/<só-pt>` 307 para `/en/blog`; em es, 307 para `/es`. Slug inexistente, rascunho, imagem do rascunho, listagem e RSS vazios: 404. Duas rodadas, todas com `x-nextjs-cache: HIT`. |
| 2 | Vazamento do rascunho | Confirmado. Zero ocorrência em `.next/static`, sitemap, RSS e HTML. Há quatro arquivos em `.next/server` (chunks e mapas), esperado. |
| 3 | Fork sem artigos | Confirmado. Sitemap e navegação idênticos ao build de `origin/main`. |
| 4 | Metadado inválido | Confirmado. `Invalid ISO date → at publishedAt`, `Unrecognized key: "draf"` e nome de arquivo inválido param o build citando o arquivo. |
| 5 | RSS e imagens | Confirmado. `xmllint` sem erro, `&` e `<` escapados, `og:image` PNG 1200 × 630, imagem importada em `/_next/image`, `![]()` para o build. |
| 6 | Link de artigo no `single` | Confirmado. O painel de teste recebeu `GET /pt-br/sign-up` com destino `document`; o link para `/pt-br/blog` navegou sem recarregar. |
| 7 | 320 px | Confirmado. `scrollWidth` 320 em claro e escuro. Tabela 288 px com 918 px de conteúdo, código 286 px com 948 px. |
| 8 | Troca de idioma | Confirmado nos 24 casos (barra e menu, clique e teclado, seis destinos). |
| 9 | Cabeçalho | Confirmado. Sem rolagem nem quebra. Menor folga: 92 px em 1280 px, es, docs, blog e lista de espera. Logado medido com resposta de sessão simulada no navegador. |
| 10 | Leitura | Confirmado. Menor contraste 5,17:1 (selo de rascunho no claro). Tab alcança tabela e código; seta rola a tabela. |
| 11 | E2E | Confirmado para o teste novo. A suíte inteira continua sem execução local. |

Os itens "a verificar" do handoff estão dentro desses onze.

## O que vi no navegador

- Listagem em pt-br e en com título de 44 letras sem espaço: o título quebra dentro da coluna em 320 px.
- Artigo com um e-mail longo no resumo e um título com 90 letras seguidas: `scrollWidth` 320.
- Exemplo em rascunho nos três idiomas, em claro e escuro, 390 e 1280 px: selo "Rascunho", "Draft" e "Borrador",
  `scrollWidth` igual à tela, axe sem violação nem item incompleto.
- Menu móvel: "Blog" entre "Preços" e "Contato", em negrito na listagem.
- Imagem social do artigo com acentos e com `& <script> "aspas"`: texto inteiro e literal.
- Nenhuma animação em `main`. O diff não acrescenta movimento, então as skills de animação não se aplicam.
- Em 320 px o botão "Cadastrar" cobre o fim da marca no cabeçalho. O plano já registrava isso como anterior à feature.
- Em `next dev`, trocar de idioma gera o erro de console "Encountered a script tag", também em `/pt-br/pricing`, fora do
  blog.

Prints em `test/e2e/`, que o `.gitignore` descarta. Doze foram para o board: listagem e artigo em desktop e 390 px, menu
móvel e título longo em 320 px, em claro e escuro.

## Impeccable

`audit` sobre listagem e artigo, sem gravar relatório no projeto. O detector não achou nada no código. Na página
renderizada apontou só "fonte muito usada" (Geist), que é escolha do projeto e não deste diff. O projeto não tem
`PRODUCT.md`.

| Dimensão | Nota | Principal ponto |
|----------|------|-----------------|
| Acessibilidade | 3 | links do corpo, tabela e código usam o contorno padrão do navegador, não o anel do contrato |
| Performance | 3 | `sizes` da imagem menor que a coluna |
| Tema | 4 | só tokens; contraste medido nos dois temas |
| Responsivo | 3 | link "Todos os artigos" com 20 px de altura |
| Integridade | 4 | segue o desenho das páginas legais, sem enfeite |

Total 17 de 20. Sem P0, P1 ou P2.

Não rodei `/impeccable critique` como fluxo completo. Olhando as capturas: na listagem, o `h1` e depois o título do
artigo dominam; no artigo, o `h1`. Nada compete com eles.

## Sugestões de design (P3, não bloqueiam)

- `apps/web/mdx-components.tsx:7`: `sizes` diz 40rem (640 px), mas a coluna de `65ch` mede 698 px em 1440 px. O navegador
  recebeu 640 px para desenhar em 698 px, com leve ampliação. Usar a largura real da coluna.
- `apps/web/mdx-components.tsx:15` e `:22`, e os links do corpo: aplicar `focus-visible:ring-[3px]` como no resto
  (`docs/DESIGN.md`, "Foco visível sempre").
- `apps/web/app/[locale]/blog/[slug]/page.tsx:100`: o link de volta tem 20 px de altura. Passa no SC 2.5.8 pela exceção de
  espaçamento, mas é um alvo pequeno no celular.
- A margem de 28 px da tabela fica dentro da área rolável, e o contorno de foco sai mais alto que a tabela.

As sugestões 🟢 do review (arquivo fora do padrão ignorado sem aviso, "Blog" sem marca dentro do artigo, tabela e código
sem nome acessível) seguem abertas.

## SEO

Conferi o HTML servido e o `robots.txt`: canônico, hreflang, Open Graph, JSON-LD, `link` do feed e as 21 URLs do sitemap
em 200. Não carreguei as skills `seo-audit`, `ai-seo`, `mobile-native` nem `break-ui`; usei os casos delas como roteiro
de memória.

## Ambiente

- Subi e derrubei: `next start` na 3301 (várias vezes), `next dev` na 3302, um servidor HTTP de teste na 3303 no lugar do
  painel e uma sessão do `agent-browser`. As três portas ficaram livres.
- Não reutilizei nada. A 8080 (emulador de outro worktree) e dois `next dev` de API de outras sessões ficaram intocados.
- Removi os artigos temporários, a config temporária do Playwright, a cópia de `origin/main` em `/tmp` e
  `apps/web/.next`. `git status` mostra só os três testes e os artefatos desta pasta.
- Nenhuma conta, dado ou credencial criada.

## O que falta testar

- `test:emulator` e `pnpm e2e` completo: o CI roda os dois.
- Leitor de RSS com `ARCJET_KEY`: precisa da chave.
- Build e preview na Vercel: a PR mostra.

## Cross-check

`apps/app`, `apps/api` e `packages/sdk` não mudaram. Comum e admin foram medidos no cabeçalho; impersonação não altera a
landing. `split` e `single` medidos. `subscription` e `simple` não têm efeito no diff e não foram medidos.
