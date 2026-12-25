# Critérios de Aceite (Checklist)

Status medido em 2026-12-23: ✅ passou, ❌ falhou, 🔒 não verificado. `prod` é `next build` + `next start` com artigos
temporários; `dev` é `next dev`.

- [x] **Criar um arquivo publica a página** ✅ (dev, prod)
  Um `content/blog/<slug>/<idioma>.mdx` novo, sem `draft`, aparece na listagem, na rota do artigo, no sitemap e no RSS
  daquele idioma, sem outra alteração. Em `next dev` isso acontece sem reiniciar o servidor, e apagar o arquivo faz a
  rota voltar a 404.

- [x] **Listagem em ordem** ✅ (unit, prod)
  Cada item mostra data por extenso no idioma da página, título e resumo. A ordem é da data mais nova para a mais antiga,
  com empate pelo slug, e a data não muda com o fuso do servidor.

- [x] **HTML do servidor completo** ✅ (prod, curl)
  A resposta do artigo traz o corpo, um único `h1`, `<title>` e descrição próprios. Um `# título` escrito no markdown vira
  `h2`.

- [x] **SEO do artigo** ✅ (rota, prod)
  O canônico aponta para o próprio endereço, `og:type` é `article` com a data e a `og:image` é a do artigo, em PNG
  1200 × 630. O JSON-LD `BlogPosting` traz título, descrição, data, idioma, URL e imagem, inclusive com `&`, `<` e aspas
  no título.

- [x] **hreflang só do que existe** ✅ (unit, prod)
  Artigo em pt-br e en anuncia os dois e nunca es, no HTML e no sitemap. `x-default` aponta para o idioma padrão quando
  há versão nele. As páginas fixas seguem com os três idiomas.

- [x] **RSS por idioma** ✅ (unit, prod)
  `/{idioma}/blog/rss.xml` responde 200 com `application/rss+xml`, passa no `xmllint` e lista só os artigos daquele
  idioma com URL absoluta. Idioma sem artigo responde 404. Listagem e artigo trazem o `link rel="alternate"` do feed.

- [ ] **Leitor de feed com bloqueio de bot ligado** 🔒
  Com `ARCJET_KEY`, um leitor de RSS precisa receber o feed, e não 403. A categoria está na lista do proxy e o teste
  unitário a confere, mas não há chave para exercitar o Arcjet.

- [x] **Artigo sem tradução** ✅ (unit, prod)
  Ele fica fora da listagem, do sitemap e do RSS dos outros idiomas. Abrir a URL em outro idioma responde 307 para a
  listagem daquele idioma, ou para a home quando o idioma não tem artigos. A query se perde nesse redirect do servidor,
  o que a revisão aceitou.

- [x] **Troca de idioma sem 404** ✅ (hook, e2e manual)
  Na barra e no menu móvel, por clique e por teclado, listagem e artigo chegam ao destino esperado e o cookie `x-locale`
  guarda o idioma. Com `?utm_source=x`, a query chega à tradução. Fora do blog o seletor mantém a mesma página.

- [x] **Rascunho** ✅ (unit, dev, prod)
  Em `next dev` ele aparece com o selo "Rascunho", "Draft" ou "Borrador". No build de produção a página e a imagem
  respondem 404, e o título não aparece em `.next/static`, no sitemap, no RSS nem no HTML da home. O texto continua no
  pacote do servidor, sem rota que o sirva.

- [x] **Idioma sem artigos** ✅ (unit, prod)
  Listagem e RSS respondem 404 e "Blog" some do cabeçalho e do rodapé daquele idioma. O menu móvel usa a mesma lista do
  cabeçalho, conferida por teste unitário.

- [x] **Fork sem artigos** ✅ (prod, comparação com `origin/main`)
  Sem a pasta `content/`, o build passa. O sitemap e os links e classes de ponto de quebra do cabeçalho e do rodapé, nos
  três idiomas, saíram idênticos aos do build de `origin/main`.

- [x] **Navegação com docs e blog** ✅ (dev)
  Em 1024, 1280 e 1440 px, nos três idiomas, a barra não gera rolagem lateral nem quebra linha nas quatro combinações. Sem
  docs ela aparece a partir de 1024 px e com docs a partir de 1280 px. "Blog" fica marcado na listagem.

- [x] **Slug inexistente** ✅ (unit, prod)
  Responde 404 com a página traduzida e, em pt-br, o título "Página não encontrada". Vale também para
  `/{idioma}/blog/{rascunho}`.

- [x] **Metadado inválido para o build** ✅ (unit, prod)
  Data `23/12/2026`, chave `draf` e arquivo `pt-BR-x.mdx` interrompem o `next build` com o caminho do arquivo. A data e a
  chave errada aparecem na mensagem.

- [x] **Imagem no artigo** ✅ (prod)
  Imagem importada sai por `/_next/image` com `width` e `height` no HTML. `![]()` para o build com
  `Import the image and use <Image>: ./foto.png` e o caminho da página.

- [x] **Link para o painel no arranjo `single`** ✅ (unit, prod com servidor de teste como painel)
  Um link do artigo para `/pt-br/sign-up` carrega um documento novo, e o painel recebe o pedido. `/pt-br/blog` continua na
  landing.

- [x] **Leitura em 320, 390 e 1440 px, claro e escuro** ✅ (prod, dev)
  `scrollWidth` igual à largura da tela com título de palavra longa, tabela larga, linha de código e e-mail sem quebra.
  Tabela e código rolam na própria área e recebem foco por Tab. axe sem violação e contraste mínimo medido de 5,17:1.

- [ ] **Gates completos** 🔒
  `lint`, `typecheck` e `test` passaram (30 de 30 tasks) e os testes E2E do blog e do 404 passaram. Não rodaram
  `test:emulator` nem a suíte inteira do `pnpm e2e`: a porta 8080 estava ocupada pelo emulador de outro worktree.

- [ ] **Preview e build na Vercel** 🔒
  O build da Vercel precisa instalar as `devDependencies` do MDX e não mostrar rascunho no preview. Só a PR mostra isso.

Autorização, ownership, `error.code`, formulários e duplo clique não se aplicam: o blog é público, estático e sem API.
`subscription` e `simple` não mudam nada no diff e não foram medidos.

## Roteiro de teste manual

1. Rode `pnpm --filter web dev` e abra `http://localhost:3001/pt-br/blog`. Esperado: o exemplo "Seu primeiro artigo" com
   o selo "Rascunho" e "Blog" no cabeçalho e no rodapé.
2. Abra o artigo. Esperado: um título, tabela, bloco de código e o link "Todos os artigos".
3. Aperte Tab até a tabela e o código. Esperado: contorno visível; com a tela estreita, as setas rolam a área.
4. Crie `apps/web/content/blog/teste/pt-br.mdx` com `export const metadata = { title: "Teste", description: "Resumo",
   publishedAt: "2026-12-23" };` e um parágrafo. Esperado: aparece na listagem sem reiniciar.
5. Nesse artigo, troque o idioma para English. Esperado: `/en/blog`, a listagem em inglês.
6. Troque `publishedAt` para `23/12/2026`. Esperado: erro citando o arquivo e o campo. Desfaça.
7. Rode `pnpm --filter web build && pnpm --filter web start`. Esperado: `/pt-br/blog/teste` em 200 e
   `/pt-br/blog/hello-world` em 404.
8. Confira `/sitemap.xml` e `/pt-br/blog/rss.xml`. Esperado: o artigo `teste` nos dois e nenhum rascunho.
9. Abra `/es/blog`. Esperado: 404 traduzido e nenhum link "Blog" em espanhol.
10. Apague a pasta `teste`. Depois do novo build, `/pt-br/blog` responde 404 e "Blog" some da navegação.
11. Repita os passos 1 e 2 em tema escuro e com 390 px de largura, nos três idiomas.
