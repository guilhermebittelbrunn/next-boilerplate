# Plano: small-runtime-fixes

Tarefa direta, sem spec. Junta três correções pequenas e uma medição da fila autônoma de
`specs/reference/AUDIT.md` (itens 9, 11, 12 e 14, `AUDIT.md:419-424`), com os achados de origem em
`AUDIT.md:1920`, `:1922` e `:2270`. Branch: definida pelo `/review`. Infra: nenhuma.

| item | slug da fila | app | tamanho |
|------|--------------|-----|---------|
| A | `table-paginator-live-region` | `packages/design-system` | P |
| B | `health-405-error-code` | `apps/api` + `apiErrors` | P |
| C | `favicon-404-title` | `apps/web` | P |
| D | `landing-lcp-baseline` | nenhum (medição no `/test`) | P |

Os quatro não disputam arquivo entre si e cada um vira um commit próprio.

---

## Etapa 1: análise

### 1. Contexto, objetivo e corte

**A. O paginador da `Table` fala junto com o anúncio da busca.** O texto visível "Página X de N" fica
num `span` com `aria-live="polite"` (`packages/design-system/components/ui/table.tsx:464`). A busca tem
uma região própria, `p[role=status][aria-atomic=true]` (`table.tsx:435-437`), que só fala 500 ms depois
da última tecla (`SEARCH_ANNOUNCE_DELAY_MS`, `table.tsx:79`; efeito em `:180-189`). Quando a busca muda o
número de páginas, o paginador anuncia "Página 1 de 2" no meio da digitação e depois a busca anuncia
"9 resultados": duas falas para uma mudança.

Correção de premissa: o achado diz que o texto "muda a cada tecla". O `/test` de `table-search-feedback`
mediu outra coisa (`docs/features/table-search-feedback/test/report.md:38`): o paginador muda quando o
número de páginas muda (e quando a busca devolve à página 1, `updateSearch` em `table.tsx:191-195`), não
a cada tecla. O conflito continua real, só que menos frequente.

Objetivo: uma fala por mudança relevante. A busca fala pela região dela; a navegação de página
(anterior, próxima, linhas por página) fala "Página X de N"; mudança de dado sem ação de paginação não
fala nada pelo paginador. O texto visível continua no DOM, legível no modo de navegação do leitor de tela.

**B. `PUT /health` responde 405 sem `error.code`.** `apps/api/app/(routes)/health/route.ts:5` exporta só
`GET`, e o Next responde 405 com corpo vazio a qualquer outro método. A rota coringa
`apps/api/app/[[...path]]/route.ts:6-16` cobre só caminho inexistente. O contrato da API é
`{ error: { code } }` (regra de ouro 3). O efeito é em cliente externo: o SDK nunca manda método errado
(`AUDIT.md:1920`).

**C. O 404 de `/favicon.ico` na landing sai com dois `<title>`.** O matcher do proxy da web exclui
`favicon.ico` (`apps/web/proxy.ts:60-62`), então o pedido chega a `[locale]` com
`locale = "favicon.ico"` e casa com a home `(home)/page.tsx`. O layout recusa o segmento com
`ensureSupportedLocale` (`apps/web/app/[locale]/layout.tsx:27`, helper em
`apps/web/shared/lib/localeSegment.ts:9-14`), mas o Next resolve o `generateMetadata` da página em
paralelo ao layout, e o da home (`(home)/page.tsx:14-21`) não olha o segmento: monta o título da home.
O `/api` (que o proxy deixa passar sem idioma, `isApiPath`) percorre o mesmo caminho. Valor quase nulo,
como diz o achado (`AUDIT.md:1922`): ninguém lê esse título.

**D. Linha de base do LCP da landing.** A E17 (`AUDIT.md:601`) está parada porque o LCP de 4,0 s da home
foi medido só na branch de design, nunca em `main` antes dela. O `/test` mede `6943ce9` (antes da PR #79)
e `48c4995` (depois) com o mesmo instrumento e grava os números. Não muda código.

**Fora de escopo**

- Um 405 com `error.code` em todas as 57 rotas da API. A conta está na seção 4.
- O foco que se perde quando "Próxima" fica desabilitado na última página (comportamento anterior, sem
  relação com o anúncio).
- O 405 da landing em `GET /api/auth/session` (`docs/features/delivery-product-quality/test/report.md:90`):
  é outra app e outra rota.
- Abrir ou fechar a E17. O item D só produz o número; a decisão continua sua.
- Mudar `pnpm lighthouse` para rodar cinco vezes sozinho (E18 (c) já decidiu "sem mudar o comando").

### 1.1 Fontes

`specs/reference/AUDIT.md:419-424` (fila), `:518-519` (lotes), `:601` (E17), `:1920`, `:1922`, `:2270`
(achados); `docs/features/table-search-feedback/review/review.md:36-38` e `test/report.md:38`;
`docs/features/delivery-product-quality/test/report.md:41`, `:76`, `:88`, `:156`. Nenhuma referência
inacessível.

### 1.2 Apps, área e modo de produto

| item | app | área | modo `subscription`/`simple` |
|------|-----|------|------------------------------|
| A | `@repo/design-system` (usado em `apps/app`: `/admin/users` pagina; `/admin/audit`, membros e convites da organização usam `pagination={false}`) | comum e admin | indiferente |
| B | `apps/api` + `apiErrors` em `@repo/internationalization` | pública, sem guard | indiferente |
| C | `apps/web` | pública | indiferente |
| D | nenhum | n/a | n/a |

## 2. Dados (Firestore)

N/A. Nenhum item lê ou grava documento.

## 3. Contrato `@repo/sdk`

N/A. Nenhum DTO, action ou tipo muda. O SDK não chama `/health`.

## 4. API (`apps/api`), item B

### 4.1 Escopo: só a saúde, com helper reutilizável

Medido nesta análise: `apps/api/app` tem **57** arquivos `route.ts`, e somando os métodos que cada um não
exporta dentre `GET/POST/PUT/PATCH/DELETE` dá cerca de **215** combinações que hoje respondem o 405 vazio
do Next (contagem por `grep` de `export const|function <MÉTODO>`; é aproximada).

Opções avaliadas:

| opção | custo | problema |
|-------|-------|----------|
| exportar os métodos faltantes em cada rota | ~215 exports em 57 arquivos | raio enorme para um defeito que só cliente externo vê |
| decidir no `apps/api/proxy.ts` | o proxy não sabe que métodos cada rota exporta; exigiria um manifesto gerado por script | segunda fonte de verdade que apodrece a cada rota nova |
| helper `methodNotAllowed` + aplicar em `/health` e `/health/ready` | 1 arquivo novo + 2 rotas | resolve as duas rotas que monitor externo (load balancer, uptime) chama, e deixa o helper pronto para quem quiser estender |

Adotada a terceira (menor raio). As duas rotas de saúde são as únicas que um cliente fora do SDK chama
por desenho (comentário em `apps/api/app/(routes)/health/ready/route.ts:6-9`). O resto continua como
achado aberto no backlog, com a contagem nova.

### 4.2 Rota e guard

Sem guard: as duas rotas são públicas de propósito (`AUDIT.md:1029` lista os dois `health` entre os 18
arquivos sem guard, cada um com motivo). `PUT/POST/PATCH/DELETE` continuam passando pelo orçamento de
rate limit padrão no proxy (`MUTATING_METHODS`, `apps/api/proxy.ts:117`), o que não muda.

`HEAD` e `OPTIONS` ficam fora do helper: o Next deriva `HEAD` do `GET`, e o proxy responde o preflight
`OPTIONS` antes da rota (`apps/api/proxy.ts:161`, `:211`).

### 4.3 Validação e persistência

N/A.

### 4.4 Erros

| `error.code` | status | quando |
|--------------|--------|--------|
| `METHOD_NOT_ALLOWED` | 405 (`HTTP_STATUS.METHOD_NOT_ALLOWED`, já existe em `packages/shared/utils/helpers/httpStatus.ts:8`) | método não exportado por `/health` ou `/health/ready` |

A resposta leva `Allow: GET, HEAD, OPTIONS`, que a RFC 9110 exige num 405.

**Entra em `apiErrors` nos três idiomas.** O app nunca recebe esse código, mas o precedente do repo é
registrar todo código que a API emite: `ROUTE_NOT_FOUND` (`translations/packages/shared/utils.ts:118`,
`:303`, `:494`) e `HEALTH_DEPENDENCY_UNAVAILABLE` (`:150`, `:335`, `:529`) também não chegam ao app e
estão lá. O teste de paridade (`packages/internationalization/__tests__/parity.test.ts:55`) confere as
três chaves.

## 5. Front-end

### 5.1 Item A: `Table` (`packages/design-system/components/ui/table.tsx`)

Desenho:

1. Tirar `aria-live="polite"` do `span` visível (`:464`). Ele ganha `data-slot="table-page-status"`, no
   mesmo padrão de `data-slot="table-row"` (`:401`), para o teste achar o texto visível sem ambiguidade.
2. Estado novo `pageAnnouncement` (string, começa `""`). Dentro do bloco do paginador, ao lado do texto
   visível, uma região `sr-only` com `aria-live="polite"` e `aria-atomic="true"` mostra esse estado.
3. Quem escreve no estado: "Anterior", "Próxima" e o seletor de linhas por página, com o texto da página
   de destino (`formatPageStatus(page, total)`, a mesma interpolação de `:465-467` extraída para uma
   função local). No seletor, o total é recalculado com o tamanho novo:
   `Math.max(1, Math.ceil(filteredRows.length / newSize))`.
4. Quem limpa: `updateSearch` (`:191-195`) zera `pageAnnouncement`. Digitar não faz o paginador falar; a
   busca fala pela região dela.
5. O texto anunciado é uma foto do momento do clique. Se os dados mudarem depois (refresh, linha
   excluída), o total visível muda e a região fica em silêncio, porque o texto dela não mudou.

Por que sem `role="status"`: a região da busca e a de carregamento usam `role="status"` (`:429`,
`:435`), mas o teste "não monta a região de anúncio numa tabela sem busca"
(`packages/design-system/__tests__/tablePagination.test.tsx:632-636`) procura `role="status"` numa tabela
paginada sem busca e quebraria. `aria-live="polite"` + `aria-atomic="true"` é o mesmo comportamento que o
`role="status"` implica, e o padrão já existe no repo sem `role` (`apps/app/app/[locale]/(unauthenticated)/components/AuthPending.tsx:13`).

Alternativas descartadas:

- Só tirar o `aria-live`: navegar de página deixa de falar a página nova, e o objetivo pede para não
  perder essa informação.
- Alternar `aria-live` entre `off` e `polite` no mesmo `span`: a mudança de atributo e de texto chegam no
  mesmo commit do React, e os leitores de tela não tratam isso de forma consistente.
- Juntar a página ao anúncio da busca ("9 resultados, página 1 de 1"): exige chave nova nos três
  idiomas e mexe num anúncio já medido e aprovado.

Estados: sem mudança visual. O paginador continua sumindo com `hideOnSinglePage`; se sumir logo depois de
uma troca de tamanho, a região desmonta junto e não fala, o que está certo (não há mais página para
anunciar).

### 5.2 Item C: `apps/web/app/[locale]/(home)/page.tsx`

O `generateMetadata` da home passa a receber `params` e chamar `ensureSupportedLocale` antes de ler o
dicionário. Segmento inválido lança `notFound()` dentro da resolução do metadata, e o título da home não
é montado. É o mesmo helper do layout, sem estrutura nova.

Risco: a correção depende de como o Next 16.4.6 (`apps/web/package.json:29`) trata `notFound()` no
`generateMetadata` quando o layout também lança. Por isso o `/develop` faz um smoke em build
(`pnpm --filter web build && start` + `curl`, seção 8) antes de seguir. Se continuarem saindo dois
`<title>`, a correção é revertida e o item fecha como "medido, não corrigido", com a medição registrada
no handoff e o achado mantido no backlog (`AUDIT.md:1922`), como o pedido permite.

As outras páginas sob `[locale]` não precisam do mesmo guarda: o proxy redireciona todo primeiro segmento
que não é idioma (`apps/web/proxy.ts:105`, função `route`), menos `favicon.ico`, `robots.txt`, `sitemap.xml`,
`showcase/` (excluídos do matcher) e `/api`. Só `/favicon.ico` e `/api` caem na home; `/showcase/<x>`
inexistente cai em `[...rest]`, que não tem metadata.

### 5.3 i18n e a11y

i18n: só `apiErrors.METHOD_NOT_ALLOWED` nos três idiomas (item B). O item A reaproveita
`components.table.pageStatus` (`packages/internationalization/translations/components/ui/table.ts:15`,
`:32`, `:49`). Nenhuma string solta nova.

## 6. Autorização e segurança

- B: as rotas continuam públicas e sem guard. A resposta 405 não expõe nada além da lista de métodos,
  que é pública por definição. Impersonação: N/A.
- A e C: sem efeito em autorização.

## 7. Testes (Vitest, nível mais barato)

| item | arquivo | nível | o que fixa |
|------|---------|-------|------------|
| A | `packages/design-system/__tests__/tablePagination.test.tsx` (existente, jsdom) | componente | `describe` novo "anúncio da página da Table": (1) região vazia ao montar; (2) "Próxima" põe `pageStatus(2, 3)` na região; (3) "Anterior" põe `pageStatus(1, 3)`; (4) trocar para 5 por página põe `pageStatus(1, 5)`; (5) digitar na busca depois de navegar zera a região, e ela continua vazia depois dos 500 ms; (6) o `span[data-slot=table-page-status]` não tem `aria-live`, e dentro do paginador só a região de anúncio tem |
| A | mesmo arquivo | ajuste mecânico | os ~17 `screen.getByText(pageStatus(...))` / `queryByText` passam a ler o texto visível por um helper `visiblePageStatus()` (`[data-slot=table-page-status]`), porque depois de navegar o mesmo texto aparece duas vezes (visível e região). A asserção fica igual ou mais estrita; nenhum teste é afrouxado |
| B | `apps/api/__tests__/methodNotAllowed.test.ts` (novo, `node`) | unidade do helper + rota | `it.each` de `POST/PUT/PATCH/DELETE` em `/health` e `/health/ready`: status 405, `content-type` JSON, corpo `{ error: { code: "METHOD_NOT_ALLOWED" } }`, `Allow: GET, HEAD, OPTIONS`. Mesmo formato de `routeNotFound.test.ts` |
| B | `packages/internationalization/__tests__/parity.test.ts` (existente) | paridade | cobre a chave nova sem mudança |
| C | `apps/web/__tests__/localeSegment.test.ts` (existente, já mocka `next/navigation`) | unidade | `describe` novo: `generateMetadata` da home com `locale = "favicon.ico"` e `"api"` rejeita com `NEXT_NOT_FOUND` e não chama `getDictionary`; com `"pt-br"` devolve metadata. Mock de `@repo/internationalization/server` como em `pricingPage.test.tsx:12-14` |

Nenhum teste com emulador ou app de pé. O que só o servidor real prova (a contagem de `<title>` no HTML,
o 405 atravessando o proxy) fica para o `/test`, seção 8.

## 8. O que o `/test` vai percorrer

**A. Paginador** (`apps/app`, `/pt-br/admin/users`, a única tela com busca e paginação:
`UsersListClient.tsx:229-232`, `pageSize: 10`, `showSizeChanger`, `hideOnSinglePage`)

- Estado necessário: 21 ou mais contas no emulador para ter três páginas. O `/test` de
  `table-search-feedback` usou contas `qa-table-bulk-*`; reaproveite se ainda existirem, senão crie com o
  prefixo `qa-small-runtime-fixes-*` e liste no relatório para limpeza.
- Instrumento: `MutationObserver` nas regiões `[aria-live]` e `[role=status]` da tabela, o mesmo método do
  `test/report.md:38` daquela feature. Árvore de acessibilidade do `agent-browser` para conferir que o
  texto visível "Página X de N" continua presente.
- Fluxos: (1) clicar "Próxima" e "Anterior": exatamente uma mutação com texto na região de página por
  clique; (2) digitar um termo que reduz o número de páginas: zero mutações na região de página e uma na
  região da busca, cerca de 500 ms depois da última tecla; (3) trocar linhas por página: uma mutação.
- Leitor de tela real (VoiceOver) não é obrigatório: o `analista-qa` não tem como dirigi-lo. Se não rodar,
  o critério "uma fala por mudança no leitor de tela" fica 🔒, apoiado na medição do DOM.
- Light, dark e mobile: o diff não muda nada visual. Um print do paginador em light e um em dark
  basta para confirmar que a região `sr-only` não aparece.

**B. 405** (sem browser; `pnpm --filter api build && start`, ou `dev` com a ressalva da
`cycle-policy` §4)

```bash
for m in PUT POST PATCH DELETE; do
  curl -s -i -X "$m" http://localhost:3002/health | sed -n '1p;/^allow/Ip;/^content-type/Ip;$p'
done
curl -s -i -X PUT http://localhost:3002/health/ready | sed -n '1p;/^allow/Ip;$p'
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:3002/health   # GET continua 200
```

Esperado: `405`, `allow: GET, HEAD, OPTIONS`, `content-type: application/json`, corpo
`{"error":{"code":"METHOD_NOT_ALLOWED"}}`. Contraste: `PUT /entities` (a rota exporta só `GET` e `POST`,
`apps/api/app/(routes)/entities/route.ts:19`, `:56`) continua com o 405 vazio do Next, o que confirma o
escopo.

**C. `<title>` no 404** (`pnpm --filter web build && start`, nunca `dev`)

```bash
for p in /favicon.ico /api; do
  printf '%s ' "$p"; curl -s -o /tmp/body -w '%{http_code} ' "http://localhost:3001$p"
  grep -o '<title[^>]*>' /tmp/body | wc -l
done
```

Esperado: `404` e **1** `<title>` em cada. No navegador, `document.querySelectorAll('title').length === 1`
nas duas URLs. Contraste: `/pt-br` continua com o título da home, e o E2E existente
(`apps/e2e/tests/landing.spec.ts:69-78`) continua verde.

**D. LCP** (ver seção 10.5 para o procedimento completo)

- Cinco execuções de `pnpm lighthouse` por commit, `6943ce9` e `48c4995`, na mesma máquina, em série.
- Registrar no `test/report.md` a tabela das cinco rodadas da home (Performance, LCP, TBT) e a mediana de
  cada commit. Preços e contato entram na mesma tabela, porque o runner já mede as três páginas.

## 9. Critérios de aceite (rascunho para o `/test`)

- O paginador não fala durante a digitação da busca, e a região da busca fala uma vez depois da pausa.
- "Anterior", "Próxima" e a troca de linhas por página produzem uma fala cada, com a página de destino.
- O texto visível "Página X de N" continua no DOM e na árvore de acessibilidade.
- `POST/PUT/PATCH/DELETE` em `/health` e `/health/ready` respondem 405 com
  `{ error: { code: "METHOD_NOT_ALLOWED" } }` e `Allow`; `GET` não muda.
- `apiErrors.METHOD_NOT_ALLOWED` existe em pt-br, en e es.
- `/favicon.ico` e `/api` na landing respondem 404 com um único `<title>`; a home em `/pt-br`, `/en` e `/es`
  mantém o título dela.
- O `test/report.md` tem o LCP da home em `6943ce9` e em `48c4995`, cinco rodadas cada, com mediana.

---

## Etapa 2: blueprint técnico

### 10.1 Item A: pseudo-diff de `table.tsx`

```tsx
// estado, perto de `page` (:153)
const [pageAnnouncement, setPageAnnouncement] = useState("");

const formatPageStatus = (targetPage: number, total: number) =>
  tableCopy.pageStatus
    .replace("{page}", String(targetPage))
    .replace("{total}", String(total));

const goToPage = (targetPage: number) => {
  setPage(targetPage);
  setPageAnnouncement(formatPageStatus(targetPage, pageCount));
};

// updateSearch (:191)
const updateSearch = (value: string) => {
  setSearch(value);
  setSettledSearch("");
  setPage(1);
+ setPageAnnouncement("");
};

// seletor de tamanho (:446-449)
onChange={(event) => {
  const nextSize = Number(event.target.value);
  setPageSize(nextSize);
- setPage(1);
+ goToPageAfterResize(nextSize);   // setPage(1) + anúncio com Math.max(1, ceil(filteredRows.length / nextSize))
}}

// texto visível (:464)
- <span aria-live="polite" className="tabular-nums">
-   {tableCopy.pageStatus.replace(...).replace(...)}
+ <span className="tabular-nums" data-slot="table-page-status">
+   {formatPageStatus(currentPage, pageCount)}
  </span>
+ <span aria-atomic="true" aria-live="polite" className="sr-only">
+   {pageAnnouncement}
+ </span>

// botões (:472, :482)
- onClick={() => setPage(currentPage - 1)}
+ onClick={() => goToPage(currentPage - 1)}
- onClick={() => setPage(currentPage + 1)}
+ onClick={() => goToPage(currentPage + 1)}
```

Nomes indicativos; o `desenvolvedor` pode juntar `goToPage` e a variante do seletor numa função só. O
`setPage(1)` do bloco de `configuredPageSize` (`:158-162`) não anuncia: é mudança de prop, não ação da
pessoa. Sem comentário no código, salvo se o porquê da foto do texto (5.1, item 5) não ficar evidente
pelo nome.

### 10.2 Item B: helper e rotas

Arquivo novo `apps/api/(shared)/lib/method-not-allowed.ts` (kebab-case, como os vizinhos da pasta):

```ts
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";

export const methodNotAllowed =
    (allowed: readonly string[]) => (): Response =>
        Response.json(
            { error: { code: "METHOD_NOT_ALLOWED" } },
            {
                status: HTTP_STATUS.METHOD_NOT_ALLOWED,
                headers: { Allow: [...allowed, "HEAD", "OPTIONS"].join(", ") },
            }
        );
```

`apps/api/app/(routes)/health/route.ts` e `health/ready/route.ts`:

```ts
+ import { methodNotAllowed } from "@/(shared)/lib/method-not-allowed";
  ...
+ const rejectMethod = methodNotAllowed(["GET"]);
+ export const POST = rejectMethod;
+ export const PUT = rejectMethod;
+ export const PATCH = rejectMethod;
+ export const DELETE = rejectMethod;
```

Resposta de exemplo:

```http
HTTP/1.1 405 Method Not Allowed
allow: GET, HEAD, OPTIONS
content-type: application/json

{"error":{"code":"METHOD_NOT_ALLOWED"}}
```

O `health.test.ts` existente continua valendo sem mudança.

### 10.3 Item C: pseudo-diff de `(home)/page.tsx`

```tsx
+ import { ensureSupportedLocale } from "@/shared/lib/localeSegment";

+ type HomeProps = {
+     readonly params: Promise<{ locale: string }>;
+ };

- export const generateMetadata = async (): Promise<Metadata> => {
+ export const generateMetadata = async ({
+     params,
+ }: HomeProps): Promise<Metadata> => {
+     ensureSupportedLocale((await params).locale);
      const { dictionary, locale } = await getDictionary();
```

O tipo `params` segue `pricing/page.tsx:27-29`. O componente `Home` não muda.

### 10.4 i18n

```ts
// packages/internationalization/translations/packages/shared/utils.ts, ao lado de ROUTE_NOT_FOUND
METHOD_NOT_ALLOWED: "Este endereço da API não aceita esse método.",      // pt-br
METHOD_NOT_ALLOWED: "This API route does not accept that method.",       // en
METHOD_NOT_ALLOWED: "Esta ruta de la API no acepta ese método.",         // es
```

Via skill `i18n-sync`, que roda a paridade.

### 10.5 Item D: procedimento de medição (para o `/test`)

O runner é o mesmo nos dois commits (`git diff --stat 6943ce9 48c4995 -- apps/e2e/lighthouse` sai vazio),
então os números são comparáveis. Ele mede um build já feito (`apps/e2e/lighthouse/run.mjs:124-128` falha
sem `apps/web/.next/BUILD_ID`), sobe `next start` na porta pedida, roda uma vez por página
(`summary.mjs:3`: home, preços, contato) e derruba o servidor.

Medir os dois commits em worktrees destacados, nunca no working tree desta branch: o working tree acumula
outras tarefas da rodada sem commit, e `48c4995` "limpo" só existe num checkout separado. `--detach` não
cria branch, o que respeita `.claude/rules/git-commits.md`.

```bash
SCRATCH=<scratchpad da sessão do /test>
REPO=/Users/guilhermebittelbrunn/orca/workspaces/next-boilerplate/scallop

for sha in 6943ce9 48c4995; do
  git -C "$REPO" worktree add --detach "$SCRATCH/lcp-$sha" "$sha"
  (cd "$SCRATCH/lcp-$sha" && pnpm install --frozen-lockfile && pnpm --filter web build)
done

# em série, nunca em paralelo: duas medições ao mesmo tempo disputam CPU e invalidam o LCP
for sha in 6943ce9 48c4995; do
  for run in 1 2 3 4 5; do
    (cd "$SCRATCH/lcp-$sha" && pnpm lighthouse --port 3011 --out "$SCRATCH/lh-$sha/run-$run")
  done
done
```

- Porta 3011 para não colidir com uma `web` de pé na 3001 (o runner recusa porta ocupada,
  `run.mjs:132-135`).
- `apps/web` não tem `.env.local` neste checkout (só `.env.example`), então não há env a copiar. Se o
  `/test` encontrar um, copie para o worktree e apague junto.
- O Chromium vem de `chromium.executablePath()` do Playwright (`run.mjs:84`), em cache global; se faltar,
  `pnpm --filter e2e exec playwright install chromium` dentro do worktree.
- Node do `.nvmrc` (22.12.0) nos dois, o mesmo das medições anteriores.

Limpeza, obrigatória antes de encerrar o `/test`:

```bash
for sha in 6943ce9 48c4995; do
  git -C "$REPO" worktree remove --force "$SCRATCH/lcp-$sha"
done
git -C "$REPO" worktree prune
git -C "$REPO" worktree list    # tem de voltar à lista de antes, sem lcp-*
```

`--force` é necessário porque `node_modules` e `.next` deixam o worktree "sujo"; o comando apaga só a
pasta do worktree e o registro dele em `.git/worktrees`, sem tocar na branch atual nem no working tree.
Os JSON em `$SCRATCH/lh-*` ficam no scratchpad e não entram no repo.

Saída esperada no `test/report.md`: tabela com as cinco rodadas da home por commit (Performance, LCP, TBT,
elemento de LCP), a mediana de cada um e uma frase dizendo se a diferença passa da dispersão já conhecida
(LCP de 2,3 s a 7,6 s em dez execuções, `AUDIT.md:1954`). A decisão sobre a E17 continua sua.

### 10.6 Ordem de implementação e commits

| # | commit | arquivos |
|---|--------|----------|
| 1 | `fix(design-system): announce table page only on pager navigation` | `table.tsx`, `__tests__/tablePagination.test.tsx` |
| 2 | `fix(api): answer unsupported methods on health routes with an error code` | `(shared)/lib/method-not-allowed.ts`, `health/route.ts`, `health/ready/route.ts`, `__tests__/methodNotAllowed.test.ts` |
| 3 | `fix(web): reject a non-locale first segment in the home metadata` | `(home)/page.tsx`, `__tests__/localeSegment.test.ts` (ou sai do plano se o smoke derrubar a correção) |
| 4 | `feat(internationalization): add METHOD_NOT_ALLOWED api error` | `translations/packages/shared/utils.ts` |
| 5 | `docs(features): small-runtime-fixes` | `docs/features/small-runtime-fixes/` |

Não há SDK. A ordem segue `.claude/rules/git-commits.md`: API antes das apps, i18n por último. O commit 4
pode vir antes do 2 sem quebrar nada, porque a paridade não depende da rota.

### 10.7 Env e config

Nenhuma variável nova. Nada a configurar nos forks.

### 10.8 Backlog depois da entrega

Para o `/spec --close` ou a próxima auditoria: os itens 9 e 12 saem da fila; o 11 sai da fila e o achado
de `AUDIT.md:1920` fica aberto com escopo reduzido ("as demais 55 rotas", com a contagem da seção 4.1); o
14 sai da fila com os números do `/test`, e a E17 ganha a medição.

---

## Perguntas em aberto

Nenhuma bloqueia o `/develop`. Todas foram decididas pela escada da `cycle-policy`.

1. **Escopo do 405: só a saúde ou todas as rotas?**
   Opções: (a) helper + `/health` e `/health/ready`; (b) exports explícitos nas 57 rotas (~215); (c)
   manifesto de métodos lido pelo proxy.
   Adotada: (a). Menor raio, e são as únicas rotas que cliente fora do SDK chama por desenho. (b) é
   barulho em 57 arquivos para um efeito que o SDK nunca produz; (c) cria uma segunda fonte de verdade.
2. **`METHOD_NOT_ALLOWED` entra em `apiErrors` mesmo sem o app receber?**
   Opções: entra; não entra.
   Adotada: entra, pelo precedente de `ROUTE_NOT_FOUND` e `HEALTH_DEPENDENCY_UNAVAILABLE`. Custa três
   linhas.
3. **Região de anúncio do paginador: `role="status"` ou só `aria-live`?**
   Opções: `role="status"` (padrão das outras duas regiões da `Table`) e ajustar o teste de
   `tablePagination.test.tsx:632`; `aria-live="polite"` + `aria-atomic="true"` sem `role`.
   Adotada: sem `role`. Mesmo comportamento para o leitor de tela, e não reescreve um teste que fala de
   outra região.
4. **Item C se o smoke mostrar que a correção não funciona no Next 16.4.6.**
   Opções: procurar outra correção (por exemplo, servir um `favicon.ico` real em `apps/web/app/`, que é
   ativo de marca e cada fork teria de trocar); reverter e registrar.
   Adotada: reverter e registrar a medição. O achado tem valor quase nulo e a alternativa espalha custo
   para os forks.
5. **Medir `48c4995` no worktree ou no working tree da branch?**
   Adotada: worktree destacado. O working tree tem mudanças de outras tarefas da rodada, e a comparação
   que a E17 pede é commit contra commit.
