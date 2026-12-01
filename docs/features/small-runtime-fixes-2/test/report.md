# Relatório de QA: correções pequenas de runtime (2)

Branch `fix/cycle-backlog-2026-12-01` (não protegida). Escopo: `apps/web/app/[locale]/(home)/page.tsx`,
`apps/web/proxy.ts`, `packages/design-system/components/ui/table.tsx`, `apps/app/shared/lib/client.ts`,
`apps/app/package.json` (e as linhas dele no lock), `packages/auth/client.ts`, `docs/SETUP.md` e os testes da
tarefa.

Veredito: bloqueado na rodada 2. 9 critérios ✅ e 1 ❌ (C3, o laço de navegação sem `NEXT_PUBLIC_API_URL`). O
servidor parou de redirecionar em laço, mas o navegador continua: a tela de login manda a pessoa de volta para o
painel sem parar. O item E se reproduz em `e0932a1` e fica. Detalhe em "Rodada 2".

## Cobertura

| comando | resultado |
|---------|-----------|
| `npx vitest run __tests__/proxyLocale.test.ts __tests__/localeSegment.test.ts` (na `apps/web`) | 2 arquivos / 39 testes (24 + 15) |
| `pnpm turbo run test typecheck --filter=web --filter=app --filter=@repo/auth --filter=@repo/design-system` | 14/14 tasks; `web` 39 arquivos / 365 testes; `app` 191 / 1723; `@repo/auth` 17 / 248; `@repo/design-system` 16 / 255; typecheck ok nos quatro |
| `pnpm --filter web build` (branch) e o mesmo em `e0932a1` | os dois saíram com 0; os dois listam `/-/icon.png` e `/-/apple-icon.png` como estáticos |
| `pnpm e2e` (com `JAVA_HOME=/opt/homebrew/opt/openjdk@21`) | 45 passaram em 3,1 min |
| `pnpm test` (raiz) | 15/15 tasks, 13 do cache; `api` 2587, `api:test:emulator` 348, `app` 1723, `web` 365, `e2e` 41, pacotes todos verdes |

Sem `--force`: o cache não deu motivo de suspeita. O `pnpm check` foi medido no `/review` (1342 arquivos) e esta
etapa não mexeu em código nem em teste. Nenhum teste novo: cada item já tem teste que falha sem a correção, e o
que faltava (ícone real, árvore de acessibilidade, console e rede no navegador) só se mede com o produto rodando.

## Critérios de aceite

| # | critério | status | meio |
|---|----------|--------|------|
| A1 | Segmento que não é idioma responde 404 sem a home | ✅ | build da branch e de `e0932a1` |
| A2 | A home continua nos três idiomas | ✅ | build |
| B1 | A região `aria-live` do paginador se esvazia depois do anúncio | ✅ | componente + e2e |
| B2 | Os testes de anúncio de página e de busca seguem verdes | ✅ | suíte do design-system |
| C1 | Sem `NEXT_PUBLIC_API_URL`, nenhuma chamada do `apiClient` sai | ✅ | teste + e2e em dev |
| C2 | Com a variável, nada muda | ✅ | `pnpm e2e` + `pnpm test` + build |
| D1 | Sem Firebase e sem emulador, o login avisa e não vai à rede | ✅ | teste + e2e em dev |
| D2 | Com o emulador, o login funciona como antes | ✅ | e2e + `pnpm e2e` |
| E1 | Os ícones de `[locale]` respondem sem redirect | ✅ | build da branch e de `e0932a1` |
| C3 | Sem `NEXT_PUBLIC_API_URL`, a pessoa logada não entra em laço de navegação | ❌ | `curl` + e2e (rodada 2) |

O texto completo, no formato §9.1, está em `criterios-aceite.md`.

## Decisões de custo de teste

- `proxy.ts` e `(home)/page.tsx`: `proxyLocale.test.ts` e `localeSegment.test.ts` cobrem a regra; o
  comportamento real do Next (nome do arquivo do ícone, query no `<link>`, 404 sem a home) foi medido no build.
- `table.tsx`: `tablePagination.test.tsx` cobre o prazo; a árvore de acessibilidade foi medida no navegador.
- `client.ts` e `packages/auth/client.ts`: `apiClientUrl.test.ts` e `firebaseClient.test.ts` cobrem a recusa e o
  modo sem configuração; console, rede e toast foram medidos em dev.
- Nenhum teste da faixa cara criado. O `pnpm e2e` já existente rodou como rede de regressão.

## Verificar no `/test`

1. **Reexecutar `proxyLocale.test.ts`: confirmado.** 24/24 com a regra estreitada e os três casos novos, e a
   suíte da `web` inteira (365) verde.
2. **E no build da landing: confirmado, e o 307 se reproduz em `e0932a1`.** Montei uma worktree temporária de
   `e0932a1` no scratchpad, fora do repositório, buildei a `web` nas duas versões e servi lado a lado (branch na
   3001, `e0932a1` na 3101).
   - `e0932a1`: `/-/icon.png` e `/-/apple-icon.png` dão 307 para `/pt-br/-/icon.png` e `/pt-br/-/apple-icon.png`,
     e o destino dá 404 `text/html`. Com a query do `<link>`, o mesmo 307.
   - Branch: os dois dão 200 `image/png` (96 e 216 bytes), também com a query.
   - Nas duas versões o HTML da home traz `<link rel="icon" href="/-/icon.png?icon.1g6ewjg9yffx0.png">` e
     `<link rel="apple-touch-icon" href="/-/apple-icon.png?apple-icon.0jplds9yx-__u.png">`, então a regra casa
     com o nome que o Next gera.
   - `/-/opengraph-image`, `/-/pricing` e `/-/icon.png/extra` continuam 307 para `/pt-br/...` na branch, como em
     `e0932a1`.
   - O critério da fila mandaria reverter E se o 307 não se reproduzisse; ele se reproduz, então E fica.
3. **A no build da landing: confirmado.** Em `e0932a1`, `/favicon.ico` e `/api` respondem 404 com 48090 e 48042
   bytes e o `hero-title` ("Monorepo Next.js para quem lança MVPs em série") no HTML. Na branch, 404 com 9517 e
   9469 bytes, sem o hero. `/pt-br`, `/en` e `/es` dão 200 com o `h1` de cada idioma. No navegador, o
   `/favicon.ico` mostra a página 404 padrão do Next ("404: This page could not be found."), sem `lang`, porque o
   layout de `[locale]` recusa o segmento antes do `not-found.tsx` localizado. Um segmento com idioma válido, como
   `/pt-br/zzz`, segue com a página 404 localizada (15794 bytes).
4. **B em `/admin/users`: confirmado.** Com 17 usuários no emulador (o seed mais 12 contas
   `qa-small-runtime-fixes-2+NN@example.com`), em páginas de 10. 183 ms depois de "Página anterior", a árvore de
   acessibilidade tinha "Página 1 de 2" duas vezes (o texto visível e a região `aria-live`); 6257 ms depois, uma
   vez, com a região vazia. Em en ("Page 2 of 2") e em es a 390 px dark ("Página 2 de 2"), as mesmas duas
   ocorrências logo depois do clique e uma depois de 6 s. O texto visível do paginador ficou o tempo todo.
5. **C em dev com `NEXT_PUBLIC_API_URL=""`: confirmado, com uma ressalva de ambiente.** O console mostrou "NEXT_PUBLIC_API_URL is not set, so the app cannot
   reach the API. Set it in apps/app/.env.local." uma vez. No cadastro, o envio mostrou o toast "Um erro
   inesperado aconteceu" (em en, "An unexpected error occurred"), nenhuma conta foi criada no Auth e o painel de
   rede não registrou nenhuma chamada XHR para a API nem relativa à porta 3000. As únicas requisições à 3000 foram
   rotas da própria app (`/api/auth/custom-token`, `/api/auth/session`). Nada respondeu 500. Uma tela com lista
   não deu para abrir: ver "Observações fora do diff". Com a variável, a lista de `/admin/users` carregou e o
   `pnpm e2e` passou inteiro (45).
6. **D em dev sem Firebase e sem emulador: confirmado.** Subi `app` e `web` com as `NEXT_PUBLIC_FIREBASE_*` e os
   hosts de emulador vazios, sem emulador de pé. O console mostrou "Firebase client not configured, sign-in is
   unavailable. Missing: NEXT_PUBLIC_FIREBASE_API_KEY, NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
   NEXT_PUBLIC_FIREBASE_PROJECT_ID, NEXT_PUBLIC_FIREBASE_APP_ID". O botão de entrar mostrou "O login não está
   disponível neste ambiente." na `app` em pt-br (390 px light), "Sign-in is not available in this
   environment." na landing em en e "El inicio de sesión no está disponible en este entorno." na landing e na
   `app` em es (390 px dark). Nenhuma requisição a `googleapis.com`. Com o emulador, `admin@example.com` entrou e
   chegou a `/pt-br/admin`.

## Observações fora do diff

- **Laço de redirecionamento sem `NEXT_PUBLIC_API_URL` com sessão no navegador**: achado na primeira rodada,
  corrigido em parte pelo revisor e medido de novo na rodada 2, abaixo.
- **404 sem idioma usa a página padrão do Next.** `/favicon.ico` e `/api` respondem com a página 404 em inglês do
  Next, sem `lang`, e não com o `not-found.tsx` localizado. Antes respondiam com a home inteira, o que era pior;
  o plano pedia só o 404 sem a home.
- O Lighthouse da home não foi rodado. O `curl` no build cobre o que o critério E1 pede dele (nenhum 404 de ícone).

## Rodada 2: laço de navegação sem `NEXT_PUBLIC_API_URL`

O revisor mudou `apps/app/proxy.ts`: sem a URL, o proxy deixa de mandar para casa a pessoa logada que abre uma
rota pública, e `apps/app/__tests__/proxy.test.ts` ganhou três casos. Medi o item 7 da lista com o emulador, a
`api` no ar e a conta `user@example.com` do seed.

| medição | resultado |
|---------|-----------|
| `pnpm turbo run test typecheck --filter=app` | `app` 191 arquivos / 1726 testes; typecheck ok |
| `pnpm e2e` | 45 passaram em 2,8 min |
| `pnpm test` (raiz) | 15/15 tasks, 14 do cache; `api` 2587, `api:test:emulator` 348, `app` 1726, `web` 365, `e2e` 41 |

**(c) Com a variável preenchida: confirmado.** Logado, abrir `/pt-br/sign-in` no navegador terminou em `/pt-br`.
O `curl -sI` com o cookie `access-token` em `/pt-br/sign-in` respondeu 307 com `location: /pt-br`.

**(a) Servidor sem a variável: confirmado.** Com a `app` reiniciada com `NEXT_PUBLIC_API_URL=""` e o mesmo cookie:
`curl -sI /pt-br` deu 307 com `location: /pt-br/sign-in`; `curl -sI /pt-br/sign-in` deu 200 sem `location`; e
`curl -L /pt-br` parou em `/pt-br/sign-in` com um redirect só. O laço de 307 do servidor acabou.

**(b) Navegador sem a variável: reprovado.** No navegador que já estava logado, abrir `/pt-br` levou ao login,
mas a página não parou. A cada volta, a rede registrou `accounts:lookup` no emulador do Auth,
`POST /api/auth/session/refresh` 200, `POST /api/auth/session` 200, `GET /pt-br` (Document, 307) e
`GET /pt-br/sign-in` (Document, 200). Foram mais de 60 voltas em 12 s, e o log da `app` registrou 230
`GET /pt-br 307` na sessão. O Chrome não mostra `ERR_TOO_MANY_REDIRECTS`, porque cada volta é uma navegação nova,
então o laço não para sozinho. Na prática, a tela de login pisca sem parar e não dá para usar.

- **Causa (por leitura):** o `useSignedInRedirect` (`apps/app/shared/hooks/useSignedInRedirect.ts`), montado
  pelo `SignInForm` e pelo `SignUpFormClient`, vê o usuário do Firebase ainda em memória, grava o cookie por
  `POST /api/auth/session` (200) e navega para o painel. O layout autenticado não confirma a sessão sem a URL da
  API e manda de volta para o login, onde o hook roda de novo. A correção do proxy fechou o lado do servidor; o
  hook continua fazendo o caminho de volta pelo navegador.
- **Repro:** subir emulador, `api` e `app` com a variável preenchida; entrar com `user@example.com`; parar a
  `app` e subir de novo com `NEXT_PUBLIC_API_URL=""`; no mesmo navegador, abrir `http://localhost:3000/pt-br` e
  observar a aba de rede por 10 s.
- **Correção sugerida (hipótese, não aplicada):** dar ao cliente o mesmo critério do proxy. Ou o
  `useSignedInRedirect` não navega (e desloga o cliente, como já faz quando o cookie não pode ser gravado)
  quando `NEXT_PUBLIC_API_URL` está vazia; ou o `POST /api/auth/session` da `app` recusa gravar o cookie sem a
  URL, o que leva o hook ao ramo `failed` que já desloga e mostra o formulário. Em qualquer dos dois, um teste
  do hook com a URL vazia, provando que nada navega, fecha o caso.

O revisor registrou, fora do escopo, que o mesmo laço existe com a URL preenchida e a API fora do ar. Não medi
esse caso; ele continua como achado da revisão.

Ambiente da rodada 2: todas as portas livres no início; subi emulador, `api` (3002) e `app` (3000, primeiro com a
variável e depois sem), matei pelos PIDs guardados e conferi 3000, 3001, 3002, 9099, 8080, 4001, 9199 e 4400
sem processo escutando, também depois do `pnpm e2e` e do `pnpm test`. O cookie de sessão usado no `curl` ficou
num arquivo temporário do scratchpad, apagado no fim, e não foi gravado em nenhum arquivo do repositório. Print
de apoio: `06-rodada2-sem-url-login.png`.

## Evidências e2e

A prova é o texto acima. Os prints em `test/e2e/` são descartados pelo `.gitignore`:
`01-favicon-404-dark-390.png`, `02-paginador-en.png`, `02-paginador-es.png`, `03-sem-api-url-signup.png`,
`03-sem-api-url-toast.png`, `04-sem-firebase-app-ptbr-390.png`, `05-sem-firebase-3001-en.png`,
`05-sem-firebase-3001-es.png`, `05-sem-firebase-3000-es.png`.

## Ambiente

Todas as portas estavam livres no início (3000, 3001, 3002, 3101, 9099, 8080, 4001). Subi, em sequência e
sempre derrubando pelo PID guardado antes da etapa seguinte:

- `web` em build (`next start`) na 3001 e a mesma `web` de `e0932a1` na 3101;
- emulador, `api` (3002) e `app` (3000) com o ambiente de emulador de `apps/e2e/support/stackEnv.ts`, depois a
  `app` de novo com `NEXT_PUBLIC_API_URL=""`;
- `app` e `web` em dev sem Firebase e sem emulador.

O `pnpm e2e` e o `pnpm test` subiram e derrubaram o próprio ambiente. No fim conferi 3000, 3001, 3002, 3101,
9099, 8080, 4001, 9199 e 4400 sem processo escutando.

A worktree temporária de `e0932a1` foi removida com `git worktree remove --force` e `git worktree prune`; ela não
aparece mais em `git worktree list`. Nenhuma rota ou página de debug foi criada.

## Lacunas

- `<link rel="icon">` real da landing sem teste: fechada por medição no build (item 2); continua sem teste
  automatizado.
- Toast de D sem teste de componente: fechada por medição no navegador nos três idiomas; continua sem teste de
  componente, coberta em `@repo/shared` e `@repo/auth` pelo caminho até o dicionário.

## Estado de dev alterado

Nada em projeto Firebase real. A conta `qa-small-runtime-fixes-2@example.com` não chegou a ser criada (o cadastro
foi recusado de propósito), e as 12 contas `qa-small-runtime-fixes-2+NN@example.com` e as do seed existiram só no
emulador e morreram com ele. Nenhuma senha foi gravada. Nada vai para `docs/PRE-PRODUCTION.md`.
