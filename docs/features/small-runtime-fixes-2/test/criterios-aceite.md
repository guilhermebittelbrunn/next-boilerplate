# Critérios de Aceite (Checklist)

Legenda: ✅ aprovado (medido nesta etapa) · ❌ reprovado · 🔒 não verificado.
Resultado: 9 ✅ e 1 ❌ de 10 (o C3 entrou na rodada 2 e reprova). O meio de cada medição está entre parênteses no fim do item; o detalhe fica em `report.md`.

- [x] ✅ **A1. Segmento que não é idioma responde 404 sem a home**
  `GET /favicon.ico` e `GET /api` na landing em build respondem 404 sem o HTML da home, e a resposta encolhe em
  relação a `e0932a1`, medida com o mesmo comando.
  (build de produção da branch e de `e0932a1` lado a lado: em `e0932a1`, 404 com 48090 e 48042 bytes e o
  `hero-title` no HTML; na branch, 404 com 9517 e 9469 bytes e sem o texto do hero)

- [x] ✅ **A2. A home continua nos três idiomas**
  `/pt-br`, `/en` e `/es` continuam renderizando a home.
  (build de produção: 200 nos três, com o `h1` traduzido em cada um)

- [x] ✅ **B1. A região `aria-live` do paginador se esvazia depois do anúncio**
  A região fica vazia `PAGE_ANNOUNCE_CLEAR_MS` depois do último anúncio, e o texto visível "Página X de N"
  continua.
  (e2e em `/admin/users` com 17 usuários: 183 ms depois do clique, "Página 1 de 2" aparece 2 vezes na árvore de
  acessibilidade; 6257 ms depois, 1 vez, e a região está vazia; o mesmo em en e em es a 390 px)

- [x] ✅ **B2. Os testes de anúncio de página e de busca seguem verdes**
  Os testes existentes de anúncio de página e de busca continuam passando sem mudar a expectativa.
  (`@repo/design-system` 16 arquivos / 255 testes)

- [x] ✅ **C1. Sem `NEXT_PUBLIC_API_URL`, nenhuma chamada do `apiClient` sai**
  Sem a variável, nenhuma chamada do `apiClient` sai, o console mostra uma mensagem que nomeia a variável e a UI
  mostra a cópia traduzida de erro.
  (e2e em `next dev` com a variável vazia: console com "NEXT_PUBLIC_API_URL is not set…", cadastro sem nenhuma
  requisição XHR para a API nem relativa à porta 3000, toast "Um erro inesperado aconteceu" e, em en, "An
  unexpected error occurred")

- [x] ✅ **C2. Com a variável, nada muda**
  Com a variável, o comportamento é o de hoje, e `pnpm build`, `pnpm turbo run test` e `pnpm e2e` continuam
  passando.
  (`pnpm e2e` 45 passaram; `pnpm test` raiz 15/15 tasks; build de produção da `web` ok; login e paginação do
  admin com a variável funcionaram no e2e manual)

- [ ] ❌ **C3. Sem `NEXT_PUBLIC_API_URL`, a pessoa logada não entra em laço de navegação**
  Com sessão no navegador e a `app` reiniciada com `NEXT_PUBLIC_API_URL=""`, abrir `/pt-br` leva uma vez para
  `/pt-br/sign-in`, a tela de login fica parada e o navegador não volta sozinho para `/pt-br`. Com a variável
  preenchida, abrir `/pt-br/sign-in` logado continua levando para `/pt-br`.
  (rodada 2. O servidor passou: `curl` com o cookie dá um 307 de `/pt-br` para `/pt-br/sign-in` e 200 sem
  `location` em `/pt-br/sign-in`, e com a variável o `/pt-br/sign-in` dá 307 para `/pt-br`. O navegador
  reprovou: com o usuário do Firebase em memória, a tela de login grava o cookie e navega para `/pt-br`, que
  volta para o login; foram mais de 60 voltas em 12 s, sem `ERR_TOO_MANY_REDIRECTS` e sem parar)

- [x] ✅ **D1. Sem Firebase e sem emulador, o login avisa e não vai à rede**
  Em `next dev` sem as variáveis do Firebase e sem emulador, o login mostra a mensagem traduzida de "login não
  disponível" nos três idiomas e não vai à rede.
  (e2e na `app` e na landing: "O login não está disponível neste ambiente.", "Sign-in is not available in this
  environment." e "El inicio de sesión no está disponible en este entorno."; console com o aviso das quatro
  variáveis; zero requisições a `googleapis.com`)

- [x] ✅ **D2. Com o emulador, o login funciona como antes**
  Com o emulador, o login funciona como hoje.
  (e2e: `admin@example.com` do seed entrou e chegou a `/pt-br/admin`; `pnpm e2e` com os fluxos de login e
  cadastro verdes)

- [x] ✅ **E1. Os ícones de `[locale]` respondem sem redirect**
  `/-/icon.png` e `/-/apple-icon.png` respondem 200 com `image/png` e sem redirect. Se o 307 não se reproduzisse
  em `main`, E fecharia sem código.
  (build de produção: em `e0932a1`, 307 para `/pt-br/-/icon.png`, que dá 404; na branch, 200 `image/png`,
  inclusive com a query que o `<link rel="icon">` usa; `/-/opengraph-image` continua 307. O Lighthouse não foi
  rodado; a medição por `curl` cobre o mesmo pedido)
