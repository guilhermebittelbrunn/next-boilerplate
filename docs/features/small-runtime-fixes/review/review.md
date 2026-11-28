# Revisão: small-runtime-fixes

Escopo: os nove arquivos de código listados no handoff mais `docs/features/small-runtime-fixes/`. O working
tree tem outras tarefas da rodada sem commit (`auth-session-hygiene`, `docs-truth-sweep`, auditoria de
`specs/`); nada delas foi lido como parte desta revisão nem editado.

## Branch

- Atual: `guilhermebittelbrunn/claude-feat-cycle-backlog`. **Não passa** no regex de
  `.claude/rules/git-commits.md` (o prefixo `guilhermebittelbrunn/` não é projeto e `claude-feat-...` não
  é `type/title`). Sem upstream e sem commit à frente de `origin/main`.
- Proposta para esta tarefa: **`fix/small-runtime-fixes`**, a partir de `main` em `48c4995` (o HEAD atual).
  O diff atravessa `design-system`, `api`, `web` e `internationalization`, por isso fica sem prefixo de
  projeto. Regex conferido: passa.
- Não criei a branch. A rodada do `/cycle` acumula várias tarefas no mesmo working tree, e a separação em
  PRs depende da aprovação do usuário. Quem criar a branch roda `git switch -c fix/small-runtime-fixes` e
  executa o plano de commits abaixo.

## Achados

| severidade | onde | problema | ação |
|------------|------|----------|------|
| ✅ | `packages/design-system/components/ui/table.tsx:213-221`, `:480-485` | O paginador escreve a fala só em `goToPage`/`changePageSize`; `updateSearch` (`:192-197`) zera a região. O texto visível perdeu o `aria-live` e ganhou `data-slot`. Bate com a seção 5.1 do plano | nenhuma |
| ✅ | `table.tsx:483` | A região `sr-only` é filha de um `flex gap-2`. `sr-only` é `position: absolute`, e filho absoluto sai do fluxo do flex, então não entra no cálculo de `gap`. A dúvida do item 6 do gate de design se resolve lendo o CSS | nenhuma; o `/test` mede a posição mesmo assim |
| 🟢 | `table.tsx:213-216` | Se a fala nova tiver o mesmo texto da anterior, o DOM não muda e o leitor de tela não fala. Só acontece com uma troca de tamanho que produza o mesmo "Página 1 de N" já anunciado, o que a lista de tamanhos atual não gera | registrado, sem mudança |
| 🟢 | `table.tsx:483` | Com `hideOnSinglePage`, a região desmonta e volta a montar com o texto antigo. Região que nasce com conteúdo não costuma ser lida, então fica em silêncio, que é o comportamento pedido | registrado, sem mudança |
| ✅ | `apps/api/(shared)/lib/method-not-allowed.ts:1-21` | Helper com `HttpMethod` fechado; `HEAD` só entra quando `GET` está na lista. O comentário explica uma restrição externa (Next e proxy) sem citar o fluxo. `HTTP_STATUS.METHOD_NOT_ALLOWED` já existia (`packages/shared/utils/helpers/httpStatus.ts:8`) | nenhuma |
| ✅ | `apps/api/app/(routes)/health/route.ts:9-15`, `health/ready/route.ts:24-29` | Exports `const`, sem guard, como as rotas já eram (públicas de propósito). O `GET` não mudou | nenhuma |
| 🟡 | `apps/api/proxy.ts:199-209` | Um `PUT`/`POST` com cookie de sessão e sem `Origin` para em `isUnprovenCookieWrite` e responde 403 `AUTH_FORBIDDEN_ORIGIN` antes de chegar à rota. Não é defeito desta tarefa, mas o repro do `/test` precisa ser sem cookie, senão mede o proxy e não o 405 | vai para "Verificar no `/test`" |
| ✅ | `apps/api/proxy.ts:211-218` | O proxy responde todo `OPTIONS` com 204, então anunciar `OPTIONS` no `Allow` está correto | nenhuma |
| ✅ | `apps/web/app/[locale]/(home)/page.tsx:15-29` | `generateMetadata` chama `ensureSupportedLocale` antes de `getDictionary`, com o tipo de `params` igual ao de `pricing/page.tsx` | nenhuma |
| 🟢 fora do corte | `apps/web/app/[locale]/(home)/page.tsx:31` | O componente `Home` continua renderizando dentro do payload do 404 de `/favicon.ico` e `/api` (o handoff contou o marcador `hero-title` 2 vezes e 50726 bytes de corpo). O usuário não vê, e a correção do título não depende disso | backlog, ver abaixo |
| ✅ | `packages/internationalization/translations/packages/shared/utils.ts:119`, `:305`, `:497` | `METHOD_NOT_ALLOWED` nos 3 idiomas, ao lado de `ROUTE_NOT_FOUND`, mesmo precedente do plano | nenhuma |
| ✅ | testes | `tablePagination.test.tsx` troca `getByText` por leitura exata do `data-slot` (mais estrito) e o `afterEach` (`:129-131`) restaura os timers reais. `methodNotAllowed.test.ts` cobre as 8 combinações e o caso sem `GET`. `localeSegment.test.ts` prova que `getDictionary` não é chamado com segmento inválido | nenhuma |

`/code-review` (nível `low`) nos cinco arquivos de produção: nenhum achado.

Nenhum consumidor quebra: em `apps/app` só `UsersListClient.tsx:229` monta o paginador; as outras sete
tabelas usam `pagination={false}`. Nenhum teste E2E procura o texto "Página X de N" (`grep` em
`apps/e2e/tests`), então o texto duplicado entre o visível e a região não gera violação de modo estrito do
Playwright.

## Correções aplicadas

Nenhuma. O diff não pediu mudança de código.

## Raio de impacto

- `Table` do `@repo/design-system`: a API pública não mudou (nenhuma prop nova). Muda o DOM do paginador
  (`data-slot` novo e uma região `sr-only`). Consumidor com paginação: `/admin/users`.
- `apps/api`: `/health` e `/health/ready` passam a responder 405 com corpo JSON e `Allow` para
  `POST/PUT/PATCH/DELETE`. Esses métodos continuam passando pelo orçamento `standard` de rate limit
  (`proxy.ts:117`), como antes. O SDK não chama `/health`.
- `apps/web`: só o metadata da home. As outras páginas sob `[locale]` não recebem segmento inválido,
  porque o proxy da web redireciona (seção 5.2 do plano).
- `apiErrors`: uma chave nova. Nenhum código do app lê essa chave.

## Verificar no `/test`

1. **Item C: o instrumento do plano não serve.** O `grep '<title'` no corpo do `curl` (seção 8.C do plano)
   não distingue antes de depois: segundo o handoff, o 404 sai como `<html id="__next_error__">` e o Next
   monta os títulos no cliente a partir do payload RSC, então o `curl` conta 0 nos dois estados. Não dá
   para confirmar isso lendo código; o que a leitura confirma é que o guarda fica no `generateMetadata`,
   e é ali que o título duplicado nascia. Meça com:
   - no navegador, depois de `open` e de esperar a hidratação:
     `JSON.stringify([...document.querySelectorAll('title')].map(t => t.textContent))`, esperando um único
     `404: This page could not be found.` em `/favicon.ico` e `/api`, e o título da home em `/pt-br`,
     `/en` e `/es`;
   - no corpo do `curl`, o título da home dentro do payload RSC, com o `grep` do handoff: esperado 0 no
     404 e 1 nas três home.
   - **Controle negativo**: o instrumento só vale se mostrar 2 títulos antes da correção. O worktree
     destacado em `48c4995` que o item D já monta tem o código antigo: meça `/favicon.ico` lá com o mesmo
     comando antes de removê-lo.
   - Build de produção (`pnpm --filter web build` + `start`), nunca `dev`. `apps/e2e/tests/landing.spec.ts`
     continua verde.
2. **Item B atravessando o proxy.** O teste chama o handler direto. Repro: o bloco de `curl` da seção 8.B do
   plano, **sem cookie** (ver o 🟡 acima). Esperado: `405`, `allow: GET, HEAD, OPTIONS`,
   `content-type: application/json`, corpo `{"error":{"code":"METHOD_NOT_ALLOWED"}}`, e os cabeçalhos de
   segurança e `x-request-id` que o proxy acrescenta. Contraste: `PUT /entities` continua com o 405 vazio
   do Next. `GET /health` continua 200.
3. **Item A, uma fala por ação.** Em `/pt-br/admin/users` com 21 contas ou mais, `MutationObserver` nas
   regiões `[aria-live]` e `[role=status]`: "Próxima" e "Anterior" geram uma mutação com texto na região
   de página por clique; digitar um termo que reduz as páginas gera zero mutações nela e uma na região da
   busca, uns 500 ms depois da última tecla; trocar linhas por página gera uma.
4. **Item A, layout e árvore de acessibilidade.** Posição dos botões do paginador igual antes e depois de
   navegar (medida, não print), em light, dark e 390 px. "Página X de N" visível no snapshot do
   `agent-browser`.
5. **Item D.** Inteiro do `/test`, pela seção 10.5 do plano. Limpeza dos worktrees obrigatória.

## Lacunas de teste

| lacuna (do handoff) | veredito |
|---------------------|----------|
| Nenhum teste prova a fala real num leitor de tela; os testes medem o DOM | continua aberta. O `/test` mede por `MutationObserver`; leitor real fica 🔒 se não rodar |
| Nenhum teste automatizado conta os `<title>` do 404 em build | continua aberta. Cobrir no E2E custaria um caso em `landing.spec.ts`; fica como sugestão ao `/test`, sem obrigação nesta tarefa |

Nenhuma lacuna nova.

## Backlog: achado fora do corte

`Home` renderiza dentro do payload do 404 de `/favicon.ico` e `/api` na landing
(`apps/web/app/[locale]/(home)/page.tsx:31`). Chamar `ensureSupportedLocale` também no componente evitaria
os ~50 KB de HTML da home no 404. Fica fora deste corte porque o título único não depende disso e o
achado de origem (`specs/reference/AUDIT.md:1922`) fala só do título. Entra como achado 🟢 novo na próxima
auditoria do backlog (`/spec --close` ou `/spec --sync`), ao lado da linha 1922. Não editei `specs/`: o
arquivo está aberto por outra tarefa desta rodada.

## Decisões em aberto

1. **Branch.** Criar `fix/small-runtime-fixes` a partir de `main` (`48c4995`) e fazer PR só com esta
   tarefa. Recomendação: sim, separada das outras tarefas da rodada; o diff não depende de nenhuma delas.

## Gates estáticos

| gate | comando | resultado |
|------|---------|-----------|
| typecheck | `pnpm turbo run typecheck --filter=@repo/design-system --filter=api --filter=web --filter=@repo/internationalization --filter=app` | 5 de 5 verdes (cache) |
| lint | `pnpm check` | `Checked 1184 files`, nenhum erro. Uma execução intermediária acusou 2 erros que sumiram na seguinte sem mudança minha; eram arquivos de outra tarefa sendo editados ao mesmo tempo. Os 8 arquivos desta tarefa passaram isolados (`biome check`, 8 arquivos, nenhum erro) |
| paridade i18n | `pnpm --filter @repo/internationalization test` | 67 de 67 |

`table.tsx` fica fora do Biome (`biome.jsonc:48`). Suíte de testes não rodada aqui; o handoff registrou
design-system 238, api 1993, web 339, app 1427, sem falha. Isso é do `/test`.

Varredura de segredo em `docs/features/small-runtime-fixes/`: nenhuma senha, token, chave ou e-mail.

## Plano de commits

Branch: `fix/small-runtime-fixes`. Antes do primeiro commit, `git diff --cached --stat` tem de sair vazio.

| # | mensagem | arquivos |
|---|----------|----------|
| 1 | `fix(design-system): announce table page only on pager navigation` | `packages/design-system/components/ui/table.tsx`, `packages/design-system/__tests__/tablePagination.test.tsx` |
| 2 | `fix(api): answer unsupported methods on health routes with an error code` | `apps/api/(shared)/lib/method-not-allowed.ts`, `apps/api/app/(routes)/health/route.ts`, `apps/api/app/(routes)/health/ready/route.ts`, `apps/api/__tests__/methodNotAllowed.test.ts` |
| 3 | `fix(web): reject a non-locale first segment in the home metadata` | `apps/web/app/[locale]/(home)/page.tsx`, `apps/web/__tests__/localeSegment.test.ts` |
| 4 | `feat(internationalization): add METHOD_NOT_ALLOWED api error` | `packages/internationalization/translations/packages/shared/utils.ts` |
| 5 | `docs(features): small-runtime-fixes` | `docs/features/small-runtime-fixes/STATE.md`, `docs/features/small-runtime-fixes/analyze/plan.md`, `docs/features/small-runtime-fixes/develop/handoff.md`, `docs/features/small-runtime-fixes/review/review.md` |

O `utils.ts` do commit 4 é compartilhado com o resto do dicionário. Hoje o diff dele tem só as três linhas
de `METHOD_NOT_ALLOWED`; se outra tarefa da rodada acrescentar chaves antes do commit, use `git add -p` e
leve só essas três.

Título de PR sugerido: `fix: table pager announcement, health 405 and landing 404 title`.

Commits realizados: (preenchido pelo orquestrador)
