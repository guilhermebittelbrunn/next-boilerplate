# Handoff do develop: small-runtime-fixes

Plano: `analyze/plan.md`. Nada commitado, sem branch nova. Sem SDK, sem DTO, sem rota nova. Um `error.code`
novo (`METHOD_NOT_ALLOWED`). Os itens A, B e C estão implementados; o D é medição do `/test` e não tem código.

## Correção ao plano que o `/test` precisa ler primeiro

**O instrumento do item C na seção 8 do plano não mede o defeito.** O plano manda contar `<title>` no
corpo do `curl` e espera 1. Medi antes e depois da correção, em build de produção, e o `curl` devolve
**0** `<title>` em `/favicon.ico` e `/api` nos dois casos. O 404 dessas URLs sai como
`<html id="__next_error__">` e o Next monta os títulos no cliente, a partir do payload RSC. Por isso o
`grep '<title'` não vê nada e passaria com ou sem a correção.

O que mede, e foi o que usei:

- no navegador, `document.querySelectorAll('title')` depois de carregar a página;
- no corpo do `curl`, a entrada de metadata da home dentro do payload RSC:
  `grep -o 'title\\",\\"0\\",{\\"children\\":\\"[^\\]*next-boilerplate'`.

Números na seção "Validação".

## Desvios do plano

1. **`Allow` só anuncia `HEAD` quando a rota aceita `GET`.** O helper do plano somava `HEAD, OPTIONS` a
   qualquer lista. O Next deriva `HEAD` do handler `GET`, então uma rota sem `GET` que usasse o helper
   anunciaria um método que não atende. O helper aceita só `GET/POST/PUT/PATCH/DELETE` (tipo
   `HttpMethod`) e acrescenta `HEAD` quando `GET` está na lista. Para as duas rotas de saúde a saída é a
   do plano, `GET, HEAD, OPTIONS`. Teste próprio cobre o caso sem `GET` (`POST, OPTIONS`).
2. **Teste da rota com import nomeado por método.** O Biome recusa `import * as` (`noNamespaceImport`),
   então o teste importa `POST/PUT/PATCH/DELETE` de cada rota com alias e monta a tabela do `it.each` à
   mão. Cobertura igual à do plano: 8 combinações.
3. **Item A: um teste a mais.** Além dos seis do plano, "fica em silêncio quando os dados mudam o total
   sem ação no paginador" fixa o item 5 da seção 5.1 (o anúncio é uma foto do clique: o total visível
   muda e a região mantém o texto antigo).
4. **Item A: nomes.** `goToPage(targetPage, total = pageCount)` serve aos botões e ao seletor;
   `changePageSize(nextSize)` chama `goToPage(1, <total recalculado>)`. Nenhum comentário no código.

## Blueprint para arquivos

| item | arquivos |
|------|----------|
| A, paginador | `packages/design-system/components/ui/table.tsx`, `packages/design-system/__tests__/tablePagination.test.tsx` |
| B, 405 na saúde | `apps/api/(shared)/lib/method-not-allowed.ts` (novo), `apps/api/app/(routes)/health/route.ts`, `apps/api/app/(routes)/health/ready/route.ts`, `apps/api/__tests__/methodNotAllowed.test.ts` (novo) |
| B, i18n | `packages/internationalization/translations/packages/shared/utils.ts` (`apiErrors.METHOD_NOT_ALLOWED` em pt-br, en, es) |
| C, título do 404 | `apps/web/app/[locale]/(home)/page.tsx`, `apps/web/__tests__/localeSegment.test.ts` |
| D, LCP | nenhum arquivo; procedimento na seção 10.5 do plano |

No `tablePagination.test.tsx`, as 14 asserções `screen.getByText(pageStatus(...))` viraram
`expect(visiblePageStatus()).toBe(pageStatus(...))`, e as 3 `queryByText(...)).toBeNull()` viraram
`expect(visiblePageStatus()).toBeNull()`. O helper lê `[data-slot="table-page-status"]`. A asserção nova
compara o texto exato do elemento visível, o que é mais estrito que achar o texto em qualquer lugar da
tela.

## Contrato

Nenhum DTO nem action do SDK mudou. A `Table` não ganhou prop; ganhou `data-slot="table-page-status"` no
texto visível e uma região `sr-only` com `aria-live="polite"` e `aria-atomic="true"`, sem `role`. Quem
consome a `Table` com paginação em `apps/app`: `/admin/users` (`UsersListClient.tsx`). As demais tabelas
usam `pagination={false}` e não montam o paginador.

## Códigos de erro novos

| `error.code` | status | `apiErrors` |
|--------------|--------|-------------|
| `METHOD_NOT_ALLOWED` | 405, com `Allow: GET, HEAD, OPTIONS` | pt-br `:119`, en `:305`, es `:497` de `translations/packages/shared/utils.ts`; paridade verde |

## Validação (o que medi e com quê)

| gate | comando | resultado |
|------|---------|-----------|
| typecheck | `pnpm turbo run typecheck test --filter=@repo/design-system --filter=api --filter=web --filter=@repo/internationalization --filter=app` | 18 de 18 tarefas verdes |
| testes | o mesmo comando | design-system 238, api 1993, web 339, app 1427, internationalization 67; nenhuma falha |
| lint | `pnpm check` | `Checked 1184 files`, nenhum erro |
| paridade i18n | `pnpm --filter @repo/internationalization test` | 67 de 67 |

`table.tsx` fica fora do Biome (`biome.jsonc:48` ignora `packages/design-system/components/ui`), então o
`pnpm check` não lê esse arquivo.

**Prova de que o teste do item C pega o defeito:** troquei temporariamente a linha
`ensureSupportedLocale((await params).locale);` por `await params;` e rodei
`pnpm --filter web exec vitest run __tests__/localeSegment.test.ts`: 2 falhas
("answers 404 for "favicon.ico"…" e "…"api"…"). Restaurei o arquivo.

**Smoke do item C em build de produção** (`pnpm --filter web build` + `PORT=3021 pnpm start`, porta
livre conferida com `lsof`, processo derrubado pelo PID no fim, sem listener na 3021 depois):

| URL | antes: títulos no navegador | depois: títulos no navegador | antes / depois: título da home no payload RSC |
|-----|-----------------------------|------------------------------|-----------------------------------------------|
| `/favicon.ico` (404) | 2: `404: This page could not be found.` e o título da home | 1: `404: This page could not be found.` | 1 / 0 |
| `/api` (404) | 2, os mesmos | 1: `404: This page could not be found.` | 1 / 0 |
| `/pt-br` (200) | não medido antes | 1, título da home em pt-br | 1 depois |
| `/en` (200) | não medido antes | 1, título da home em en | 1 depois |
| `/es` (200) | não medido antes | 1, título da home em es | 1 depois |

Títulos no navegador: `agent-browser eval "JSON.stringify([...document.querySelectorAll('title')].map(t=>t.textContent))"`
depois de `open` e `wait 2000`. Payload: o `grep` citado na primeira seção. Sem screenshot. A correção
funcionou no Next 16.4.6, então o plano B de reverter não foi usado.

Os itens A e B não passaram por smoke em runtime. A evidência deles é o teste em jsdom (A) e o teste do
handler em `node` (B).

## Gate de design (`docs/DESIGN.md` seção 5), item A

O diff não muda nada visível; as respostas valem para o paginador da `Table`.

1. Específico: não se aplica, nenhuma tela nova.
2. Evidência: passo pulado, sem referência externa; o padrão de região sem `role` já existe em
   `AuthPending.tsx:13`.
3. Estados: vazio, carregando e página única não mudaram; o paginador some com `hideOnSinglePage` e a
   região some junto. Medido só em jsdom.
4. Conteúdo: nenhuma string nova; reaproveita `components.table.pageStatus`.
5. Hierarquia: inalterada.
6. Limites: não renderizei o paginador. A região `sr-only` é `position: absolute`, então não deveria
   ocupar espaço no `flex gap-2`, mas isso fica para o `/test` confirmar.

## A verificar no `/test`

- **Item A, uma fala por mudança.** Em `/pt-br/admin/users` com 21 contas ou mais: `MutationObserver` nas
  regiões `[aria-live]` e `[role=status]` da tabela. "Próxima" e "Anterior" produzem uma mutação com texto
  na região de página por clique; digitar um termo que reduz o número de páginas produz zero mutações na
  região de página e uma na da busca, uns 500 ms depois da última tecla; trocar linhas por página produz
  uma.
- **Item A, layout.** O paginador não deve mudar de posição nem de espaçamento por causa da região
  `sr-only`, em light, dark e 390 px. Medir a posição dos botões antes e depois, não olhar o print.
- **Item A, texto visível na árvore de acessibilidade.** "Página X de N" continua presente no snapshot do
  `agent-browser`.
- **Item B através do proxy.** O teste chama o handler direto; o 405 com `Allow` e o corpo
  `{"error":{"code":"METHOD_NOT_ALLOWED"}}` atravessando o `proxy.ts` (rate limit de mutação, cabeçalhos
  de segurança) não foi medido. Repro: o bloco de `curl` da seção 8.B do plano. Contraste: `PUT /entities`
  continua com o 405 vazio do Next.
- **Item C.** Repetir a tabela acima no build do `/test` com o instrumento corrigido (navegador ou payload),
  não com `grep '<title'` no HTML. Conferir que `apps/e2e/tests/landing.spec.ts` continua verde.
- **Item D.** Inteiro do `/test`, como manda a seção 10.5 do plano.

## Achado no caminho (não corrigido, fora do corte)

O componente `Home` (`apps/web/app/[locale]/(home)/page.tsx:31`) ainda renderiza dentro do payload do
404 de `/favicon.ico` e `/api`: o marcador `hero-title` aparece 2 vezes no corpo antes e depois da
correção. O Next resolve a página em paralelo ao layout, e só o `generateMetadata` recebeu o guarda. O
usuário não vê esse conteúdo, mas o 404 carrega cerca de 50 KB de HTML da home no payload
(`wc -c` do corpo: 50726 bytes antes da correção). Chamar `ensureSupportedLocale` também no `Home`
resolveria; fica como achado para o backlog, ao lado de `AUDIT.md:1922`.

## Lacunas de teste conhecidas

- Nenhum teste prova a fala real num leitor de tela; o que existe mede o DOM.
- Nenhum teste automatizado conta os `<title>` do 404 em build; a contagem acima é smoke manual.

## Resíduos

- `apps/web/.next` ficou com o build desta branch (ignorado pelo git). O item D mede em worktrees
  separados e não depende dele.
- Logs do build e do `start` ficaram no scratchpad da sessão, fora do repo.
