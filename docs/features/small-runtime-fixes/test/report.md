# Relatório do `/test`: small-runtime-fixes

Rodada de 2026-11-28, entre 07:33 e 08:02, na branch `guilhermebittelbrunn/claude-feat-cycle-backlog`
(HEAD `48c4995`, nada commitado). O working tree tem outras tarefas da rodada sem commit
(`auth-session-hygiene`, `docs-truth-sweep`); este relatório mede só os arquivos de `small-runtime-fixes`.
Nenhum defeito de produção encontrado nesta tarefa. Critérios item a item em `criterios-aceite.md`.

## Verificar no `/test` (lista do `review.md`)

| # | item | veredito |
|---|------|----------|
| 1 | Item C com o instrumento corrigido e controle negativo | **Confirmado.** Controle em `48c4995`: 2 títulos no navegador em `/favicon.ico` e `/api`. Com a correção: 1. Payload RSC: título da home 1 → 0. Detalhe na seção C |
| 2 | Item B atravessando o proxy, sem cookie | **Confirmado.** 8 de 8 combinações com `405`, `allow: GET, HEAD, OPTIONS`, JSON com `METHOD_NOT_ALLOWED` e os cabeçalhos do proxy. `PUT /entities` segue com o 405 vazio do Next |
| 3 | Item A, uma fala por ação | **Confirmado.** Uma mutação com texto por clique e por troca de tamanho; zero mutações com texto no paginador durante a busca; uma na região da busca |
| 4 | Item A, layout e árvore de acessibilidade | **Confirmado.** Posições horizontais iguais antes e depois de navegar em 1280 px e 390 px, light e dark; "Página X de N" presente no snapshot |
| 5 | Item D, LCP antes e depois da PR #79 | **Medido, com ressalva de carga.** Mediana da home 4,01 s antes e 3,95 s depois. Worktrees removidos |

## Ambiente

| serviço | origem | porta | encerramento |
|---------|--------|-------|--------------|
| `next start` da `web` em worktree de `48c4995` (sem e com a correção do item C) | subi | 3021 | morto pelo PID, sem listener depois |
| `pnpm lighthouse` (sobe e derruba o próprio `next start`) | runner do repo | 3011 | sem listener depois |
| Emuladores (auth, firestore, storage), JDK 21 via `JAVA_HOME` | subi | 9099, 8080, 9199, 4001 | SIGINT no `firebase.js`, todas as portas livres depois |
| `api` em `next dev` | subi | 3002 | morto pelo PID, porta livre |
| `app` em `next dev` | subi | 3000 | morto pelo PID, porta livre |

Todas as portas estavam livres antes; nada do usuário foi reutilizado nem derrubado. O env da `api` e da
`app` veio de `buildStackEnv` (`apps/e2e/support/stackEnv.ts`), o mesmo que a suíte E2E usa: `.env.example`
com as credenciais de Firebase forçadas a vazio e os hosts do emulador. Node `v22.13.0` (o `.nvmrc` pede
`22.12.0`; nos dois commits do item D a versão é a mesma).

O item B rodou em `next dev`. A `cycle-policy` pede build só antes de tratar algo como defeito; nada falhou,
e o handler é o mesmo em dev e em produção.

## A. Paginador (`/pt-br/admin/users`)

Estado: seed do emulador (`admin@example.com`, `user@example.com`, `user2@example.com`) mais 21 contas
`qa-small-runtime-fixes-1..21@example.com`, 24 no total, 3 páginas de 10. Login com o admin do seed.

Instrumento: `MutationObserver` em todos os `[aria-live]` e `[role=status]` da página, registrando o
`textContent` da região depois de cada lote de mutações. São três regiões: a da busca
(`p[role=status]`), a do paginador (`span.sr-only[aria-live=polite]`) e a do Sonner, que não mudou.

| ação | região do paginador | região da busca | texto visível |
|------|---------------------|-----------------|---------------|
| abrir a tela | vazia, sem mutação | vazia | Página 1 de 3 |
| Próxima | 1 mutação: "Página 2 de 3" | nenhuma | Página 2 de 3 |
| Próxima | 1 mutação: "Página 3 de 3" | nenhuma | Página 3 de 3 |
| Anterior | 1 mutação: "Página 2 de 3" | nenhuma | Página 2 de 3 |
| Anterior | 1 mutação: "Página 1 de 3" | nenhuma | Página 1 de 3 |
| na página 2, digitar `qa-small-runtime-fixes-1` (24 teclas, de t=3925 a t=4566 ms) | 1 mutação para vazio em t=4141 | 1 mutação: "11 resultados" em t=4926 | Página 1 de 2 |
| linhas por página 10 → 20, com a busca ativa | 1 mutação: "Página 1 de 1" | nenhuma | Página 1 de 1 |
| apagar um caractere da busca (21 resultados, 20 por página) | 1 mutação para vazio | vazio, depois "21 resultados" ~700 ms depois | Página 1 de 2 |
| botão "Limpar busca" | nenhuma | 1 mutação para vazio | Página 1 de 2 |
| linhas por página 20 → 10, sem busca | 1 mutação: "Página 1 de 3" | nenhuma | Página 1 de 3 |
| `/en`, Next page | 1 mutação: "Page 2 of 3" | nenhuma | Page 2 of 3 |
| `/es`, Página siguiente | 1 mutação: "Página 2 de 3" | nenhuma | Página 2 de 3 |

A mutação para vazio não produz fala. O t=4926 da busca é medido a partir do retorno do comando de
digitação; o efeito do componente espera 500 ms depois da última tecla, e uma única fala chegou para as 24
teclas.

Geometria (`getBoundingClientRect`), sempre com a região `sr-only` em `position: absolute`, 1×1 px:

| viewport e tema | texto "Página X de N" (x, largura) | "Página anterior" x | "Próxima página" x | depois de navegar |
|-----------------|------------------------------------|---------------------|--------------------|-------------------|
| 1280 px, light | 1072,8 · 87,2 | 1168 | 1208 | igual em 1/3, 2/3, 3/3 |
| 1280 px, dark | 1072,8 · 87,2 | 1168 | 1208 | igual |
| 390 px, light | 16 · 87,2 | 111,2 | 151,2 | igual em 1/3 e 2/3 |

`1072,8 + 87,2 + 8 = 1168`: o espaço entre o texto e o primeiro botão é só o `gap-2`, então a região não
entra no cálculo do flex. Em 390 px o paginador quebra em duas linhas (tamanho acima, página e botões
abaixo), sem rolagem horizontal (`scrollWidth` 390). No dark o fundo é `lab(4.0 …)` e o texto do paginador
`lab(67.5 …)`, `muted-foreground` como antes. O elemento que vence a tela é a tabela; o paginador continua
secundário, no canto inferior direito no desktop.

## B. 405 pelo proxy (`curl` sem cookie, `localhost:3002`)

```
PUT|POST|PATCH|DELETE /health        -> 405, allow: GET, HEAD, OPTIONS, content-type: application/json,
                                        {"error":{"code":"METHOD_NOT_ALLOWED"}}, x-request-id, CSP,
                                        HSTS, nosniff, x-frame-options, referrer-policy
PUT|POST|PATCH|DELETE /health/ready  -> 405, allow: GET, HEAD, OPTIONS, application/json, mesmo corpo
GET /health                          -> 200 {"message":"OK"}
GET /health/ready                    -> 200 {"data":{"ready":true}}
HEAD /health                         -> 200
OPTIONS /health                      -> 204
PUT /entities (contraste)            -> 405, sem allow, corpo de 0 bytes
```

## C. Título do 404 na landing (build de produção)

Os dois estados vieram do mesmo worktree destacado em `48c4995`: primeiro o build do commit, depois o mesmo
worktree com só o diff de `apps/web/app/[locale]/(home)/page.tsx` aplicado e um build novo. Isso isola a
correção das outras tarefas do working tree. Instrumentos: no navegador,
`JSON.stringify([...document.querySelectorAll('title')].map(t => t.textContent))` depois de 2,5 s; no corpo
do `curl`, `grep -o 'title\\",\\"0\\",{\\"children\\":\\"[^\\]*'`.

| URL | status | títulos no navegador, antes | títulos no navegador, depois | título da home no payload, antes / depois | `<title` no HTML, antes / depois |
|-----|--------|-----------------------------|------------------------------|-------------------------------------------|----------------------------------|
| `/favicon.ico` | 404 | 2: "404: This page could not be found." e "Monorepo Next.js para quem lança MVPs em série \| next-boilerplate" | 1: "404: This page could not be found." | 1 / 0 | 0 / 0 |
| `/api` | 404 | 2, os mesmos | 1: "404: This page could not be found." | 1 / 0 | 0 / 0 |
| `/pt-br` | 200 | 1, título pt-br | 1, título pt-br | 1 / 1 | 1 / 1 |
| `/en` | 200 | 1, título en | 1, título en | 1 / 1 | 1 / 1 |
| `/es` | 200 | 1, título es | 1, título es | 1 / 1 | 1 / 1 |

O controle negativo mostra 2 títulos antes, então o instrumento distingue os dois estados. A coluna do
`grep '<title'` confirma o que o handoff disse: o instrumento original do plano dá 0 com e sem a correção.

O achado do backlog também se confirma: o marcador `hero-title` aparece 2 vezes no corpo do 404 antes e
depois. O corpo de `/favicon.ico` caiu de 50 726 para 48 090 bytes (o metadata da home saiu; o componente
`Home` continua no payload).

Passada visual: o 404 dessas URLs é a página padrão do Next ("404 / This page could not be found."), em
inglês, nos dois estados. Em dark (`prefers-color-scheme`) o fundo fica preto e o texto branco; em 390 px não
há rolagem horizontal.

`apps/e2e/tests/landing.spec.ts` não rodou aqui (a suíte sobe a pilha inteira em `next dev`). A asserção dele
sobre essas URLs é o status 404, medido acima em build; o job `e2e` do CI roda o arquivo.

## D. LCP da landing antes e depois da PR #79

Procedimento da seção 10.5 do plano, com uma mudança: as rodadas dos dois commits foram intercaladas
(`6943ce9`, `48c4995`, `6943ce9`, …) em vez de cinco seguidas de cada, para que a variação de carga da
máquina caísse nos dois igualmente. Sempre em série, porta 3011, Lighthouse 12.8.2 com throttling
`simulate` de mobile (`cpuSlowdownMultiplier: 4`, RTT 150 ms). Foram 7 rodadas por commit para obter 5
válidas da home em cada um.

Home (`/pt-br`), por rodada, com o load average de 1 minuto no início de cada execução:

| commit | rodada | load (1 min) | Performance | LCP | TBT | elemento de LCP | válida |
|--------|--------|--------------|-------------|-----|-----|-----------------|--------|
| `6943ce9` | 1 | 22,16 | n/a | n/a | n/a | n/a | não: `NO_NAVSTART` |
| `6943ce9` | 2 | 11,95 | n/a | n/a | n/a | n/a | não: `NO_NAVSTART` |
| `6943ce9` | 3 | 8,02 | 87 | 4,02 s | 100 ms | `p.max-w-2xl` (subtítulo do hero) | sim |
| `6943ce9` | 4 | 6,77 | 90 | 3,21 s | 193 ms | `p.max-w-2xl` | sim |
| `6943ce9` | 5 | 4,12 | 83 | 4,06 s | 232 ms | `p.max-w-2xl` | sim |
| `6943ce9` | 6 | 4,63 | 87 | 4,00 s | 108 ms | `p.max-w-2xl` | sim |
| `6943ce9` | 7 | 8,33 | 87 | 4,01 s | 109 ms | `p.max-w-2xl` | sim |
| `48c4995` | 1 | 20,76 | 74 | 4,39 s | 424 ms | `h1` "Ops, algo deu errado" | não: tela de erro |
| `48c4995` | 2 | 8,37 | 86 | 3,95 s | 143 ms | `p.max-w-[52ch]` (subtítulo do hero) | sim |
| `48c4995` | 3 | 8,22 | 87 | 3,95 s | 95 ms | `p.max-w-[52ch]` | sim |
| `48c4995` | 4 | 5,64 | 87 | 3,96 s | 121 ms | `p.max-w-[52ch]` | sim |
| `48c4995` | 5 | 5,33 | 89 | 3,37 s | 181 ms | `p.max-w-[52ch]` | sim |
| `48c4995` | 6 | 6,98 | 84 | 4,38 s | 108 ms | `p.max-w-[52ch]` | sim |
| `48c4995` | 7 | 8,20 | 86 | 3,95 s | 141 ms | `p.max-w-[52ch]` | extra, fora da mediana |

| commit | mediana LCP | mediana Performance | mediana TBT | faixa de LCP das válidas |
|--------|-------------|---------------------|-------------|--------------------------|
| `6943ce9` (antes da PR #79) | 4,01 s | 87 | 109 ms | 3,21 s a 4,06 s |
| `48c4995` (depois) | 3,95 s | 87 | 121 ms | 3,37 s a 4,38 s |

Nas duas versões o LCP é texto: TTFB de cerca de 0,46 s, nenhum tempo de carga de recurso e 2,7 s a 3,9 s de
render delay. A diferença de medianas (0,06 s) fica dentro da faixa de cada commit e muito dentro da
dispersão já registrada (2,3 s a 7,6 s em dez execuções, `AUDIT.md:1954`). Leitura: os cerca de 4 s de LCP da
home já existiam antes da PR #79, e ela não os piorou.

Comparabilidade: as 10 rodadas válidas rodaram com load entre 4,1 e 8,4, intercaladas, nos dois commits. A
máquina tinha outros agents rodando testes. As duas rodadas iniciais, com load acima de 11, falharam ou
renderizaram a tela de erro, e ficaram fora. Como o throttling é simulado, a carga pesa menos que no modo
`devtools`, mas o número continua sendo uma medição de máquina compartilhada, não de laboratório. Serve para
comparar os dois commits entre si; o valor absoluto deve ser lido com essa ressalva.

Preços e contato, mesmo runner (todas as rodadas que mediram):

| página | `6943ce9` mediana LCP (n) | `48c4995` mediana LCP (n) |
|--------|---------------------------|---------------------------|
| `/pt-br/pricing` | 4,02 s (6) | 4,09 s (6, sem a rodada 2, que terminou na tela de erro) |
| `/pt-br/contact` | 4,08 s (7) | 3,13 s (7) |

O contato é bimodal nos dois commits (rodadas perto de 3,0 s e perto de 4,5 s); a mediana diferente reflete
em que modo caíram mais rodadas, não uma mudança de código.

Ressalva sobre o build medido: o worktree não tem `.env.local`, então a landing roda sem
`NEXT_PUBLIC_FIREBASE_*`. Em todas as cargas dos dois commits o console registra
`Error: Missing Firebase client configuration`, e em 2 de 21 cargas de `48c4995` a página terminou no error
boundary ("Ops, algo deu errado"), que virou o elemento de LCP. Em `6943ce9` isso não apareceu nas 18 cargas
medidas. Ver observação 2.

Limpeza: `git worktree remove --force` nos dois, `git worktree prune`, e `git worktree list` voltou às
mesmas 5 entradas de antes, sem `lcp-*`. Os JSON ficaram no scratchpad da sessão.

## Cobertura

| comando | resultado |
|---------|-----------|
| `pnpm turbo run test --filter=@repo/design-system --filter=api --filter=web --filter=@repo/internationalization` | design-system 238/238, api 1992/1992, internationalization 67/67; web 341/343 nessa hora, ver abaixo |
| `pnpm --filter @repo/design-system exec vitest run __tests__/tablePagination.test.tsx` | 38/38 |
| `pnpm --filter api exec vitest run __tests__/methodNotAllowed.test.ts` | 9/9 |
| `pnpm --filter web exec vitest run __tests__/localeSegment.test.ts` | 12/12 |
| `pnpm turbo run typecheck --filter=@repo/design-system --filter=api --filter=web --filter=@repo/internationalization` | 4/4, cache |
| `pnpm test` (raiz, `turbo test test:emulator`, com cache, JDK 21) | 15/15 tarefas, 12 do cache. 5 085 testes, nenhuma falha (inclui `api:test:emulator` 284, app 1 435, web 343) |

Às 07:36 dois testes de `apps/web/__tests__/signUpAnalytics.test.tsx` falhavam: esperavam
`apiClient.setAuthorizationHeader`, que a tarefa `auth-session-hygiene` tinha acabado de tirar de
`sign-in-form-client.tsx`. Não é desta tarefa. No `pnpm test` da raiz, às 08:00, o mesmo arquivo já passava
(web 343/343), porque a outra tarefa atualizou o teste nesse meio tempo. A api conta 1992 testes, um a menos
que o handoff, pela mesma razão (outra tarefa mexe em `userMergeArchivedProfile.test.ts`).

Paridade de i18n: 67/67, coberta pela linha do `turbo run test` acima.

## Decisões de custo de teste

Nenhum teste novo. O que cobre cada módulo tocado:

| módulo | cobertura existente | por que não criar mais |
|--------|---------------------|------------------------|
| `table.tsx` | `tablePagination.test.tsx`, 38 casos em jsdom, incluindo o silêncio na busca e na mudança de dados | o navegador confirmou o comportamento; um teste no emulador não acrescentaria nada |
| `method-not-allowed.ts` e as duas rotas de saúde | `methodNotAllowed.test.ts`, 8 combinações e o caso sem `GET` | a passagem pelo proxy foi medida por `curl`; o proxy tem testes próprios |
| `(home)/page.tsx` | `localeSegment.test.ts` prova que `generateMetadata` recusa o segmento antes de ler o dicionário | contar `<title>` em build exige `next build` + navegador; o E2E roda em `next dev`, e não há medição de que o defeito apareça em dev |
| `apiErrors` | teste de paridade | nada a acrescentar |

## Critérios de aceite

| critério | status | meio |
|----------|--------|------|
| Anterior e Próxima: uma fala por clique, com a página de destino | ✅ | e2e (`MutationObserver`), unit |
| Busca não faz o paginador falar; a busca fala uma vez | ✅ | e2e, unit |
| Troca de linhas por página: uma fala | ✅ | e2e, unit |
| "Página X de N" no DOM e na árvore de acessibilidade | ✅ | snapshot, unit |
| Região de anúncio sem efeito no layout (light, dark, 390 px) | ✅ | geometria no navegador |
| Uma fala por mudança num leitor de tela real | 🔒 | sem leitor de tela |
| 405 com `METHOD_NOT_ALLOWED` e `Allow` nas rotas de saúde | ✅ | `curl` pelo proxy, unit |
| `GET`, `HEAD`, `OPTIONS` inalterados | ✅ | `curl` |
| Escopo só nas rotas de saúde (`PUT /entities` segue vazio) | ✅ | `curl` |
| `apiErrors.METHOD_NOT_ALLOWED` nos 3 idiomas | ✅ | paridade |
| `/favicon.ico` e `/api`: 404 com um título | ✅ | navegador e payload, build, controle negativo |
| Home em pt-br, en, es com o próprio título | ✅ | navegador e payload, build |
| 404 legível em light, dark, 390 px | ✅ | navegador |
| LCP da home em `6943ce9` e `48c4995`, 5 válidas cada, mediana | ✅ com ressalva de carga | `pnpm lighthouse` |

## Defeitos e observações

Nenhum defeito de produção nesta tarefa. Três observações, nenhuma bloqueia:

1. 🟢 **Texto duplicado na árvore de acessibilidade depois de navegar.** A região `sr-only` guarda o último
   anúncio, e o snapshot lista "Página 1 de 3" duas vezes seguidas (o texto visível e a região). No modo de
   navegação um leitor de tela pode ler o par. Repro: `/pt-br/admin/users`, clicar "Próxima" e voltar,
   `agent-browser snapshot | grep Página`. Hipótese de correção para o revisor: esvaziar `pageAnnouncement`
   alguns segundos depois de escrever, ou marcar o texto visível com `aria-hidden` só enquanto a região tem
   conteúdo. Custo baixo, valor baixo; candidato a backlog, não a esta entrega.
2. 🟡 **A landing sem `NEXT_PUBLIC_FIREBASE_*` lança erro no cliente.** Em build sem essas variáveis (o
   estado do `.env.example`), toda carga registra `Missing Firebase client configuration` no console, nos dois
   commits, e em 2 de 21 cargas de `48c4995` a página terminou no error boundary "Ops, algo deu errado". Isso
   contamina a medição do `pnpm lighthouse` e contraria a regra de modo degradado da `cycle-policy` §3 para
   quem sobe a landing sem Firebase. Fora do corte; vai para o backlog. Repro: `pnpm --filter web build`
   sem `.env.local`, `pnpm lighthouse --port 3011`, olhar `errors-in-console` e o elemento de LCP nos JSON.
3. 🟢 **O 404 de segmento que não é idioma é o padrão do Next, em inglês.** `/favicon.ico` e `/api` mostram
   "404 / This page could not be found." em qualquer idioma, sem a marca. Comportamento anterior à tarefa,
   igual no controle negativo. Backlog, ao lado de `AUDIT.md:1922`.

Uma nota de ferramenta, sem efeito no produto: o `agent-browser` 0.27.0 aceitou `click` num botão abaixo da
dobra e devolveu sucesso sem clicar. Rolar o botão para a vista antes resolveu.

## Lacunas herdadas

| lacuna | veredito |
|--------|----------|
| Nenhum teste prova a fala real num leitor de tela (handoff, review) | **Continua aberta.** Medida por `MutationObserver`; leitor real fica 🔒 |
| Nenhum teste automatizado conta os `<title>` do 404 em build (handoff, review) | **Continua aberta.** Medida à mão nesta rodada com controle negativo. Automatizar exige build de produção no E2E; fica como sugestão, sem obrigação nesta tarefa |
| Itens A e B sem smoke em runtime (handoff) | **Fechada aqui.** A no navegador, B por `curl` através do proxy |
| `landing.spec.ts` continua verde (review) | **Fora desta rodada.** Não rodei a suíte Playwright; a asserção dela (404 nas duas URLs) foi medida em build, e o job `e2e` do CI roda o arquivo |
| `Home` renderiza no payload do 404 (achado do review) | **Continua aberta, confirmada.** `hero-title` 2 vezes antes e depois; segue para o backlog |

## Estado de dev

- Projeto Firebase real: nada criado, nada apagado.
- Emulador: o seed padrão mais 21 contas `qa-small-runtime-fixes-1..21@example.com`, todas com senha
  aleatória que não foi guardada. Morreram com o processo do emulador; não há o que limpar.
- Worktrees: `lcp-6943ce9` e `lcp-48c4995` no scratchpad, removidos e podados.
- Screenshots em `test/e2e/` (descartados pelo `.gitignore`): `01-web-404-favicon-light.png`,
  `02-web-404-api-dark-390.png`, `03-app-users-pager-light.png`, `04-app-users-pager-dark.png`,
  `05-app-users-pager-light-390.png`, `06-app-users-pager-dark-390.png`. Nenhum mostra pessoa real; a lista de
  usuários só tem contas do seed e de QA.
- Sem senha, token ou chave neste arquivo. A senha do seed do emulador é pública e está em `docs/SETUP.md`.
