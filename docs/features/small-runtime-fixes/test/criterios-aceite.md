# Critérios de Aceite (Checklist)

Tarefa `small-runtime-fixes`. Status medido no `/test` de 2026-11-28: ✅ medido e correto, ❌ falhou,
🔒 não verificável sem infra externa. O meio de cada medição aparece entre parênteses; números, comandos e
ambiente estão no `report.md`.

## A. Paginador da `Table`

- [x] **"Anterior" e "Próxima" produzem uma fala por clique, com a página de destino** ✅ (e2e com `MutationObserver`, unit)
  Em `/pt-br/admin/users` com 24 contas e 10 linhas por página, cada clique gerou exatamente uma mutação na
  região `sr-only` do paginador, com o texto da página de destino: "Página 2 de 3", "Página 3 de 3",
  "Página 2 de 3", "Página 1 de 3". Em `/en` a região disse "Page 2 of 3" e em `/es` "Página 2 de 3", uma
  vez cada. A região nasce vazia ao abrir a tela, então nada é anunciado antes da primeira ação. Clicar no
  botão desabilitado não foi medido no navegador; o teste unitário prova que "Anterior" fica desabilitado
  na primeira página e "Próxima" na última.

- [x] **A busca não faz o paginador falar; a região da busca fala uma vez depois da pausa** ✅ (e2e com `MutationObserver`, unit)
  Na página 2 de 3, digitar `qa-small-runtime-fixes-1` (24 teclas) reduziu a lista a 11 resultados e o
  paginador visível para "Página 1 de 2". A região do paginador teve uma única mutação, para texto vazio, que
  o leitor de tela não lê; a região da busca teve uma única mutação com texto, "11 resultados", depois da
  última tecla. Apagar um caractere com 20 linhas por página levou o total de 1 para 2 páginas sem nenhuma
  mutação com texto na região do paginador. Limpar a busca pelo botão "Limpar busca" esvazia a região da
  busca e não faz o paginador falar.

- [x] **Trocar linhas por página produz uma fala** ✅ (e2e com `MutationObserver`, unit)
  Com a busca ativa (11 resultados), passar de 10 para 20 linhas gerou uma mutação, "Página 1 de 1". Sem
  busca, voltar de 20 para 10 gerou uma mutação, "Página 1 de 3". O texto anunciado usa o total recalculado
  com o tamanho novo, não o total anterior.

- [x] **O texto visível "Página X de N" continua no DOM e na árvore de acessibilidade** ✅ (snapshot do `agent-browser`, unit)
  O elemento `[data-slot="table-page-status"]` mostra "Página 1 de 3" e aparece como `StaticText` no
  snapshot completo. Depois de uma navegação, a região `sr-only` guarda o último anúncio, então o snapshot
  lista o texto duas vezes seguidas (o visível e o da região). No modo de navegação do leitor de tela isso
  pode soar como "Página 1 de 3, Página 1 de 3"; fica registrado como observação 🟢 no `report.md`.

- [x] **A região de anúncio não ocupa espaço nem desloca os botões** ✅ (geometria medida no navegador)
  A região tem `position: absolute` e 1×1 px. O botão "Página anterior" começa exatamente em
  `x(texto) + largura(texto) + 8 px`, que é o `gap-2` do flex, e as posições horizontais não mudam antes e
  depois de navegar: em 1280 px, texto em x=1072,8, botões em x=1168 e x=1208; em 390 px, texto em x=16,
  botões em x=111,2 e x=151,2. Medido em light e dark; nenhuma rolagem horizontal (`scrollWidth` igual à
  largura da janela).

- [ ] **Uma fala por mudança num leitor de tela real** 🔒 (sem VoiceOver/NVDA)
  O `analista-qa` não dirige leitor de tela. A medição acima prova o que muda no DOM das regiões
  `aria-live`; a fala em si depende de como cada leitor trata região `polite` com `aria-atomic`. Fica
  apoiado na medição do DOM.

## B. 405 nas rotas de saúde da API

- [x] **`POST/PUT/PATCH/DELETE` em `/health` e `/health/ready` respondem 405 com `error.code`** ✅ (`curl` pelo proxy, sem cookie; unit da rota)
  As oito combinações responderam `405 Method Not Allowed`, `allow: GET, HEAD, OPTIONS`,
  `content-type: application/json` e o corpo `{"error":{"code":"METHOD_NOT_ALLOWED"}}`. As respostas de
  `/health` passaram pelo `proxy.ts` e saíram com `x-request-id`, `content-security-policy`,
  `strict-transport-security`, `x-content-type-options`, `x-frame-options` e `referrer-policy`. Com cookie de
  sessão e sem `Origin`, o proxy barra antes com 403 `AUTH_FORBIDDEN_ORIGIN`; esse caso não foi medido aqui
  porque mede o proxy, não a rota.

- [x] **`GET`, `HEAD` e `OPTIONS` continuam como antes** ✅ (`curl`)
  `GET /health` devolve 200 `{"message":"OK"}`, `GET /health/ready` devolve 200 `{"data":{"ready":true}}`
  com o emulador de pé, `HEAD /health` devolve 200 e `OPTIONS /health` devolve 204 do proxy. O `Allow`
  anuncia só métodos que a rota atende.

- [x] **O escopo fica nas rotas de saúde** ✅ (`curl`)
  `PUT /entities` continua com o 405 do Next: corpo de 0 bytes e sem `allow`. As outras rotas da API não
  ganharam o helper, como o plano decidiu.

- [x] **`apiErrors.METHOD_NOT_ALLOWED` existe em pt-br, en e es** ✅ (teste de paridade)
  As três frases estão em `translations/packages/shared/utils.ts`, ao lado de `ROUTE_NOT_FOUND`, e a
  paridade de `@repo/internationalization` passa com 67 de 67. Nenhuma tela do app recebe esse código hoje,
  porque o SDK não chama `/health`.

## C. Título do 404 na landing

- [x] **`/favicon.ico` e `/api` na landing respondem 404 com um único `<title>`** ✅ (navegador e payload RSC, build de produção, com controle negativo)
  No build de `48c4995` sem a correção, `document.querySelectorAll('title')` devolveu dois títulos nas duas
  URLs: "404: This page could not be found." e o título da home em pt-br. No mesmo commit com só a mudança
  de `(home)/page.tsx` aplicada, devolveu um: "404: This page could not be found.". O título da home dentro
  do payload RSC caiu de 1 para 0 nas duas URLs, e o status continuou 404. O `grep '<title'` no HTML conta 0
  nos dois estados, então não serve de instrumento.

- [x] **A home em `/pt-br`, `/en` e `/es` mantém o próprio título** ✅ (navegador e payload RSC, build de produção)
  Depois da correção, cada home tem um título, no idioma certo: "Monorepo Next.js para quem lança MVPs em
  série | next-boilerplate", "Next.js monorepo for teams that ship MVP after MVP | next-boilerplate" e
  "Monorepo Next.js para quien lanza MVPs en serie | next-boilerplate". Status 200 nas três.

- [x] **O 404 de segmento que não é idioma segue legível em light, dark e 390 px** ✅ (navegador)
  A página é o 404 padrão do Next, igual antes da correção: "404 / This page could not be found.", fundo
  preto e texto branco no dark, sem rolagem horizontal em 390 px. O texto em inglês em qualquer idioma é
  comportamento anterior, fora do corte, e virou observação no `report.md`.

## D. Linha de base do LCP da landing

- [x] **O `report.md` tem o LCP da home em `6943ce9` e `48c4995`, cinco rodadas válidas cada, com mediana** ✅ (`pnpm lighthouse` em worktrees destacados, com ressalva de carga)
  Mediana do LCP da home: 4,01 s em `6943ce9` (antes da PR #79) e 3,95 s em `48c4995` (depois), com
  Performance 87 nos dois. A diferença de 0,06 s fica dentro da dispersão das próprias rodadas, então a PR
  #79 não mudou o LCP da home; os cerca de 4 s já existiam antes dela. As rodadas válidas rodaram com load
  average de 1 minuto entre 4,1 e 8,4 nos dois commits, intercaladas; as três rodadas inválidas
  (`NO_NAVSTART` e uma carga que terminou na tela de erro) estão listadas no relatório e ficaram fora da
  mediana. A decisão sobre a E17 continua com o usuário.
