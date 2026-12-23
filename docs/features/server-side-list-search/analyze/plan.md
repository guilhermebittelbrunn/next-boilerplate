# Plano: Busca que enxerga a listagem inteira

> Spec de origem: [`specs/features/server-side-list-search.md`](../../../../specs/features/server-side-list-search.md)
> (aprovada no board). Plano feito sem interlocutor: cada ambiguidade está em "Decisões tomadas", com a regra usada.
>
> Convenção: "medido" quer dizer que rodei o código fora do repo antes de escrever; "lido" quer dizer conferido no
> arquivo citado; "não confirmado" quer dizer que depende de fato externo que esta etapa não verificou.

## Resumo do desenho

1. Cada `entity` passa a gravar `searchTerms: string[]`, com os prefixos normalizados de cada palavra do nome.
2. `GET /entities?search=joao silva` consulta `array-contains` pela palavra mais longa e confere as demais em memória,
   lendo no máximo 300 documentos por requisição. O cursor continua opaco e no mesmo formato.
3. Um arquivo só (`searchable-fields.mjs`) declara os campos por coleção. Repositório, seed e backfill leem dele.
4. O `Table` ganha uma prop `search` (busca controlada) e uma prop `errorContent`. Quem usa `searchFields` não muda.
5. Deploy em três passos: índice, código, backfill.

# Etapa 1: Análise

## 1. Contexto e escopo

A listagem de `entity` carrega 20 registros por vez e o `Table` filtra só o que já chegou
(`packages/design-system/components/ui/table.tsx:166-179`). Um registro antigo só aparece depois de vários "Carregar
mais".

**Corte de MVP** (da spec, sem alteração):

1. Em `entity`, a busca encontra qualquer registro ativo da organização pelo começo de qualquer palavra do nome.
2. Ignora maiúsculas e acentos.
3. Respeita a organização e a paginação existentes.
4. Mostra carregando, vazio e erro, e espera a pessoa parar de digitar.
5. Registro antigo passa a ser encontrado depois de um preenchimento repetível.
6. Outro recurso declara quais campos entram na busca.

**Fora:** busca global, tolerância a erro de digitação, relevância, meio da palavra, descrição, usuários e auditoria no
admin, termo na URL da página, ordenação por coluna.

**Impacto:** `packages/sdk`, `apps/api`, `packages/internationalization`, `packages/design-system`, `apps/app`, docs e a
skill `/new-crud`. `apps/web`: N/A. Área comum, dentro da organização. Igual em `subscription` e `simple`; a listagem
não tem gate de plano (`apps/api/app/(routes)/entities/route.ts:33`).

**Referências não lidas:** as duas páginas do Firestore citadas na spec e a página de limites. O `WebFetch` não tem
permissão nesta sessão. Os números de limite abaixo são de conhecimento geral, marcados como não confirmados, e o
desenho fica muito abaixo deles.

## 2. Quem grava e quem lê `entity` (lido)

| ponto | arquivo | efeito nesta tarefa |
|-------|---------|---------------------|
| criar | `BaseRepository.create` e `createWithinLimit`, os dois via `stampNew` (`base.repository.ts:182`, `:203`, `:219`) | `stampNew` grava os termos |
| criar em lote | `createBulk` (`base.repository.ts:264`) chama `create` | coberto; a importação CSV futura também, se usar o repositório |
| editar | `BaseRepository.update` (`:277`), chamado em `entities/[id]/route.ts:85` | recalcula só quando o patch traz campo de busca |
| toggle `enabled` | mesmo `update`, patch sem `name` | não toca nos termos |
| excluir | `delete` chama `update({ deletedAt })` | não toca nos termos |
| desfazer | `restore` (`:308`) e `restoreWithinLimit` gravam só `deletedAt`/`updatedAt` | termos preservados, o registro volta à busca |
| carimbo de organização | `claimUnscopedByUserId` grava só `organizationId` | não toca nos termos |
| seed do emulador | `apps/api/scripts/seed-emulator.mjs`, `createEntities`, grava direto na coleção | precisa gravar os termos |
| testes que gravam direto | `organizationScope.emulator.test.ts` (`writeLegacyEntity`) | nada a mudar: ausência é estado válido |
| expurgo | `purgeByOrganization`, `purgeUnscopedByUserId` apagam o documento | os termos saem junto |
| export LGPD | `account-export.ts:162` usa `findAllByUserId`, que passa por `toDTO` | o mapper lista campo a campo e já descarta o que não conhece |
| leitura | `entity.mapper.ts` monta o DTO por lista fechada | ausência de `searchTerms` não quebra nada |

`apps/e2e` só lê `entity` pela tela.

## 3. Dados

Campo novo em `entity`: `searchTerms: string[]`. Derivado, nunca no DTO. Pode faltar (registro antigo): o registro
segue na listagem e só não sai na busca até o backfill ou a próxima edição do nome.

### 3.1 Normalização

Função `toSearchWords(texto)`, nesta ordem:

1. `normalize("NFKD")`: decompõe acentos e formas de compatibilidade (`º` vira `o`, `ﬁ` vira `fi`, largura cheia vira
   comum).
2. `toLowerCase()`, sem locale, para o resultado não depender do servidor.
3. Remove `[\u0300-\u036f]` (acentos latinos, gregos e cirílicos). Marcas de outras escritas ficam: apagar vogal de
   devanágari ou dakuten japonês muda a palavra.
4. `normalize("NFC")`: recompõe hangul e kana.
5. Extrai `/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*/gu` e remove repetidas. Qualquer outra coisa separa palavras: espaço, hífen,
   apóstrofo, ponto, `_`, `@`, emoji.

Medido:

| entrada | palavras |
|---------|----------|
| `João da Silva` | `joao`, `da`, `silva` |
| `D'Ávila & Cia.` | `d`, `avila`, `cia` |
| `1º Andar` | `1o`, `andar` |
| `İstanbul` | `istanbul` |
| `123.456.789-00` | `123`, `456`, `789`, `00` |
| `한국어 회사` | `한국어`, `회사` |
| `❤️ 👍` e `...` | nenhuma |

Limites aceitos: `ł`, `ø` e `ß` não decompõem ("lukasz" não acha "Łukasz"); chinês, japonês e tailandês não separam
palavras por espaço, então só o começo da sequência é encontrado; CPF digitado sem pontuação não acha o pontuado.

### 3.2 Prefixos e tetos

- Prefixos de 1 a 20 caracteres (code points, via `Array.from`, para não partir par substituto). Não existe "termo
  curto demais": uma letra já é o começo de uma palavra.
- Teto de **300 termos** por documento, na ordem dos campos declarados e das palavras. Ao estourar, para de acrescentar:
  as últimas palavras deixam de ser encontradas sozinhas, sem erro na gravação.
- `name` tem no máximo 255 unidades (`entity.schema.ts`, `NAME_MAX`). Cada caractere de palavra gera no máximo um
  prefixo, então o nome não chega ao teto. Pior caso medido: **243 termos** (palavras de 20 caracteres), 2,8 KB em
  latino e 7,8 KB em chinês. "Joana Ribeiro" gera 12; "Maria Aparecida dos Santos Oliveira", 31.
- Exceção teórica: ligaturas de compatibilidade que expandem para várias letras. O teto existe para elas e para recurso
  que declare mais de um campo.
- Limites do Firestore (não confirmados nesta etapa): 1 MiB por documento e 40.000 entradas de índice por documento. No
  teto são 24 KB e cerca de 600 entradas (uma do índice automático do array e uma do composto por termo).

**Termo digitado mais longo que 20.** A consulta usa os 20 primeiros caracteres da palavra e a conferência em memória
usa a palavra inteira contra o nome do documento. O resultado é exato.

### 3.3 Consulta com várias palavras

Cada palavra digitada precisa ser prefixo de alguma palavra dos campos de busca, em qualquer ordem ("silva joao" acha
"João da Silva").

1. Âncora: a palavra mais longa em code points; no empate, a primeira.
2. `where("searchTerms", "array-contains", âncora cortada em 20)` sobre a consulta da organização, com a ordenação atual
   (`createdAt desc, __name__ desc`).
3. Para cada documento lido, `matchesSearch(raw, campos, palavras)` recalcula as palavras do próprio documento e confere
   todas. Rodar também com uma palavra só cobre termo longo e termo gravado defasado.

**Laço de varredura.** Lê em blocos de `limit + 1`, dobrando a cada volta, até uma destas condições:

| condição | itens | `nextCursorId` |
|----------|-------|----------------|
| achou `limit + 1` compatíveis | os `limit` primeiros | id do último devolvido |
| o bloco veio menor que o pedido (acabou) | todos os achados | `null` |
| leu 300 documentos | todos os achados (0 a `limit`) | id do último **lido** |

Nos dois casos com cursor, nada compatível fica entre o cursor e o fim do que foi devolvido, então não há pulo nem
repetição. Medido por simulação: 5.000 coleções aleatórias de até 1.200 documentos, `limit` de 1, 2, 20 e 100, com
resultado igual ao filtro completo. Com `limit=20` são no máximo 4 idas ao banco (21, 42, 84, 153).

Com uma palavra, a primeira leitura já resolve e o custo é o da listagem atual (`limit + 1`).

**Ao atingir o limite.** Dentro de 300 leituras a resposta nunca vem vazia tendo resultado. Além disso, ela pode vir com
`items: []` e `nextCursor` preenchido: "ainda não achei, há mais para olhar". A tela já tem esse estado:
`searchPendingPages` ("Nada encontrado no que já foi carregado. Carregue mais para continuar a busca.") com o botão
"Carregar mais". Não há campo novo na resposta.

**O cursor não guarda o termo.** Ele é uma posição em `createdAt`. Reusado com outro termo, continua válido a partir
daquela posição. Se a âncora foi editada e não combina mais, também vale, porque `startAfter` usa só os campos de
ordenação.

**Alternativas descartadas:**

- Dois `array-contains` com `Filter.and`: o Firestore aceita um por consulta (a spec já registra).
- Campo-mapa `{ joao: true }` com uma igualdade por palavra: com `orderBy createdAt` exigiria um índice composto por
  palavra do vocabulário.
- `array-contains-any`: semântica de OU; a maior parte do que volta seria descartada.
- Gravar combinações de palavras: o número de termos cresce com o quadrado das palavras.

### 3.4 Índice

A consulta tem duas igualdades (`organizationId`, `deletedAt`), um `array-contains` e a ordenação por `createdAt`.
Entrada nova em `firestore.indexes.json`, junto das de `entity`:

```json
{
  "collectionGroup": "entity",
  "queryScope": "COLLECTION",
  "fields": [
    { "fieldPath": "organizationId", "order": "ASCENDING" },
    { "fieldPath": "deletedAt", "order": "ASCENDING" },
    { "fieldPath": "searchTerms", "arrayConfig": "CONTAINS" },
    { "fieldPath": "createdAt", "order": "DESCENDING" }
  ]
}
```

O `__name__ DESC` é implícito, como no índice da listagem. Não existe filtro por `enabled` nem por tipo na listagem; se
um fork somar um, precisa de outro índice. O emulador serve a consulta sem índice, então o teste é sobre o arquivo.

## 4. Contrato `@repo/sdk`

`PageQuery` é compartilhada com auditoria, créditos e notificações, que não têm busca. Tipo novo, aditivo.

```ts
// packages/sdk/src/types/pagination/pagination.ts
/** Longest search the API accepts; a longer one is refused as invalid input. */
export const LIST_SEARCH_MAX_LENGTH = 255;

export type SearchablePageQuery = PageQuery & {
    /** Matches the start of any word of the searchable fields, ignoring case and accents. */
    search?: string;
};

// packages/sdk/src/actions/entity/action.ts
async list(query?: SearchablePageQuery): Promise<PageDTO<EntityDTO>>
// params: ...(query?.search ? { search: query.search } : {})
```

Ninguém quebra: `EntityDTO` e `PageDTO` ficam iguais.

## 5. API

### 5.1 Validação do termo

| `search` recebido | comportamento |
|-------------------|---------------|
| ausente, vazio ou só espaços | listagem normal |
| até 255 caracteres depois do `trim` | busca |
| mais de 255 | `400 VALIDATION_FAILED`, sem consultar o banco |
| só pontuação ou emoji (normaliza para vazio) | `200 { items: [], nextCursor: null }`, sem consultar o banco |

O último caso não devolve a lista inteira porque a tela estaria dizendo que aquilo é resultado de "@@".

### 5.2 Erros

| situação | `error.code` | status |
|----------|--------------|--------|
| termo acima de 255 | `VALIDATION_FAILED` | 400 |
| cursor forjado ou âncora apagada | `PAGINATION_CURSOR_INVALID` | 400 |
| índice composto não publicado ou em construção | `PAGINATION_INDEX_MISSING` | 503 |

Nenhum código novo; os três já estão em `apiErrors` nos três idiomas (`translations/packages/shared/utils.ts:130`, `:205`,
`:207` e pares). Sem o índice, só a busca responde 503; a listagem usa outro índice.

### 5.3 Segurança

- Guard `requireOrganizationApi` sem mudança. A busca parte de `activeInOrganization(organizationId)`, o mesmo predicado
  da contagem, com o id vindo do contexto e nunca da query.
- Personificação: a busca é leitura e funciona no escopo do usuário visto. O switch segue desabilitado.
- O termo vai na query string. O log de bloqueio da API grava só `pathname` (`apps/api/proxy.ts:156`) e o relator de erro
  tira a query (`requestErrorReporter.ts:71`). O log de acesso da plataforma pode guardar a URL com o termo; entra como
  observação na ROPA.
- `searchTerms` é dado pessoal derivado do nome. Sai com o documento e não vai ao export porque repete o nome.
- Custo: no máximo 300 leituras por requisição, com debounce no cliente.

## 6. App

- **Debounce de 300 ms** (`useDebouncedValue`; o repo não tem utilitário de debounce). Limpar o campo não espera.
- **Chave do React Query**: `queryKeys.entities.list(search)`. Sem termo, a chave fica idêntica à de hoje, e o prefetch
  do RSC continua casando. Com termo, `["entities","list","joao"]`, que tem a chave da lista como prefixo, então todo
  `invalidateQueries(list())` existente alcança as buscas.
- **Corrida entre respostas**: cada termo tem a própria chave. Resposta atrasada de "jo" vai para o cache de "jo".
- **`placeholderData: keepPreviousData`**: sem ele, cada termo novo daria `isLoading`, o `Container` trocaria a tela pelo
  esqueleto (`Container.tsx`, `renderBody`) e o campo perderia o foco. Com ele, as linhas anteriores ficam esmaecidas
  (`opacity-60`, já existente no `Table`); sem linhas anteriores, aparece o esqueleto.
- **Troca de conta ou de organização**: `keepPreviousData` não pode mostrar linhas do escopo anterior. Quem troca chama
  `queryClient.resetQueries()` (`AuthRequestPanelContext.tsx:194`, `useOrganizationActions.tsx:103`), que zera o estado
  das queries em cache. O observer lê as linhas anteriores desse mesmo estado (`queryObserver.js:272` do query-core
  5.90.20), então elas somem junto. Não troque por `clear()` nem `removeQueries()`: a query sai do cache e o observer
  continua segurando os dados. Há um teste para isso na seção 9.
- **Erro durante a busca** aparece no lugar das linhas, com o campo montado. O precedente é o `AuditListClient.tsx`, que
  mantém os filtros fora do erro. Falha da lista sem busca continua no `Container`.
- **"Carregar mais"** funciona igual e soma páginas do termo atual. Enquanto a busca nova carrega ele some, porque o
  `hasNextPage` da query nova é falso (lido em `infiniteQueryObserver.ts:171`).
- **Criar, editar, excluir, desfazer**: as invalidações existentes cobrem a busca ativa por prefixo. Excluir tira a
  linha, desfazer a devolve, editar o nome para algo que não combina a remove.
- **Toggle**: hoje lê e grava só a chave exata `list()` (`useEntityCrud.tsx:129-152`). Precisa passar a
  `getQueriesData`/`setQueriesData` por prefixo, senão o switch não muda durante a busca. O `cancelQueries` já é por
  prefixo e cancelaria uma busca em voo ainda sem dados, que ficaria pendurada; por isso o switch fica desabilitado
  enquanto a busca carrega.
- **`staleTime` de 60 s** (`QueryProvider.tsx`): repetir o termo dentro de um minuto usa o cache. "Atualizar" refaz a
  consulta do termo atual.
- Sair para a edição e voltar limpa o campo, como hoje.

### 6.1 Contrato novo do `Table`

```ts
/** Search resolved by the caller, usually on the server. The table shows `dataSource` as it is; wins over `searchFields`. */
search?: {
  value: string;
  onChange: (value: string) => void;
  maxLength?: number;
};
/** Takes the place of the rows when they could not be loaded; the toolbar stays mounted. */
errorContent?: ReactNode;
```

| estado, com `search.value` preenchido | o que o `Table` mostra |
|---------------------------------------|------------------------|
| `loading`, com linhas | linhas esmaecidas, `aria-busy`, "Carregando…" em `role="status"` |
| `loading`, sem linhas | esqueleto |
| 0 linhas, `hasMore` | `searchPendingPages`, "Limpar busca" e "Carregar mais" |
| 0 linhas, sem `hasMore` | `searchNoResults` com o termo e "Limpar busca", mesmo com a organização sem registros |
| linhas | linhas; anúncio de resultados |
| `errorContent` | toolbar e o conteúdo de erro, sem linhas, sem anúncio e sem "Carregar mais" |

**Acessibilidade.** Reaproveita a região `role="status"` existente, com o atraso de 500 ms, e não anuncia nada enquanto
`loading`. Com páginas pendentes, "20 resultados" seria falso, então entra a frase nova `searchResultsMore`. O modo
`searchFields` mantém os textos atuais.

**Visual.** Nenhum componente nem animação nova: mesmo campo, mesmos tokens, `LoadErrorState` já existente. As skills de
direção visual não foram acionadas porque a tela não muda de layout. O elemento que vence a tela continua sendo a lista.

## 7. Textos

| chave | pt-br | en | es |
|-------|-------|----|----|
| `entities.list.searchPlaceholder` (alterada) | Buscar por nome | Search by name | Buscar por nombre |
| `components.table.searchResultsMore` (nova) | Resultados carregados: {count}. Há mais para carregar. | Results loaded: {count}. There are more to load. | Resultados cargados: {count}. Hay más por cargar. |

"Resultados carregados: {count}" evita o plural errado quando `count` é 1.

# Etapa 2: Blueprint

## 8. Arquivos

```
packages/sdk/src/types/pagination/pagination.ts                 editar
packages/sdk/src/actions/entity/action.ts                       editar
packages/sdk/__tests__/entityListAction.test.ts                 novo

apps/api/(shared)/lib/search-terms.mjs                          novo  algoritmo
apps/api/(shared)/lib/searchable-fields.mjs                     novo  declaração por coleção
apps/api/(shared)/repositories/base.repository.ts               editar
apps/api/(shared)/repositories/entity.repository.ts             editar
apps/api/(shared)/validation/search.schema.ts                   novo
apps/api/app/(routes)/entities/route.ts                         editar  só o GET
apps/api/scripts/searchTermsPatch.mjs                           novo
apps/api/scripts/backfill-search-terms.mjs                      novo
apps/api/scripts/seed-emulator.mjs                              editar
apps/api/package.json                                           editar  script backfill-search-terms
firestore.indexes.json                                          editar
apps/api/__tests__/{searchTerms,searchQuery,searchTermsBackfill}.test.ts        novos
apps/api/__tests__/entitySearch.emulator.test.ts                novo
apps/api/__tests__/{baseRepository,entitiesRouteList,firestoreIndexes}.test.ts  editar

packages/internationalization/translations/components/ui/table.ts               editar
packages/internationalization/translations/apps/app/pages/common/entities.ts    editar

packages/design-system/components/ui/table.tsx                  editar
packages/design-system/__tests__/tableControlledSearch.test.tsx novo

apps/app/shared/hooks/useDebouncedValue.ts                      novo
apps/app/shared/lib/pagination.ts                               editar  LIST_SEARCH_DEBOUNCE_MS = 300
apps/app/shared/lib/queryKeys.ts                                editar
apps/app/.../entities/(hooks)/useListEntities.tsx               editar
apps/app/.../entities/(hooks)/useEntityCrud.tsx                 editar  só o toggle
apps/app/.../entities/(pages)/(home)/EntitiesListClient.tsx     editar
apps/app/__tests__/{useDebouncedValue,entitiesListSearch}.test.tsx              novos
apps/app/__tests__/{useListEntities,useEntityCrud}.test.tsx     editar

docs e skills: ver seção 11
```

**Por que `.mjs` dentro de `(shared)/lib`.** O algoritmo precisa ser o mesmo na API (TypeScript), no seed e no backfill
(Node puro). O Node do `.nvmrc` (22.12) só importa `.ts` com flag, e o E2E chama
`node scripts/seed-emulator.mjs` direto, sem flag (`apps/e2e/tests/global.setup.ts:32`). A API já importa `.mjs` em
teste (`auditLevelBackfill.test.ts`), e `allowJs` está ligado. Medido: com JSDoc nos parâmetros, o `tsc` tipa o import
sob `strict`. Não medido: o `next build` da API com esse import, a conferir no `/develop`.

### 8.1 `search-terms.mjs`

```js
export const SEARCH_TERMS_FIELD = "searchTerms";
export const SEARCH_PREFIX_MAX = 20;
export const SEARCH_TERMS_MAX = 300;

// Only the Latin, Greek and Cyrillic accents: marks of other scripts are part of the word.
const ACCENTS_RE = /[\u0300-\u036f]/g;
const WORD_RE = /[\p{L}\p{N}][\p{L}\p{M}\p{N}]*/gu;

/** @param {string} text @returns {string[]} */
export function toSearchWords(text) {
    const folded = text
        .normalize("NFKD").toLowerCase().replace(ACCENTS_RE, "").normalize("NFC");
    return [...new Set(folded.match(WORD_RE) ?? [])];
}

/** @param {string} word @returns {string} */
export function toSearchPrefix(word) {
    return Array.from(word).slice(0, SEARCH_PREFIX_MAX).join("");
}

/** @param {Record<string, unknown>} data @param {readonly string[]} fields @returns {string[]} */
export function buildSearchTerms(data, fields) { /* prefixos acumulados; retorna ao chegar em SEARCH_TERMS_MAX */ }

/** @param {readonly string[]} words @returns {string}  a mais longa em code points; empate: a primeira */
export function pickAnchorWord(words) { /* ... */ }

/** @param {Record<string, unknown>} data @param {readonly string[]} fields @param {readonly string[]} words @returns {boolean} */
export function matchesSearch(data, fields, words) {
    const stored = fields.flatMap((f) => (typeof data[f] === "string" ? toSearchWords(data[f]) : []));
    return words.every((word) => stored.some((candidate) => candidate.startsWith(word)));
}
```

Valor que não é string é ignorado.

### 8.2 `searchable-fields.mjs`

```js
/** @type {Readonly<Record<string, readonly string[]>>} */
export const SEARCHABLE_FIELDS = { entity: ["name"] };
```

É o ponto de extensão: um recurso novo acrescenta uma linha, uma entrada em `firestore.indexes.json` e um método no
repositório. Fica em `apps/api`; nada de domínio vai para `packages`.

### 8.3 `BaseRepository`

```ts
constructor(
    protected readonly db: Firestore,
    protected readonly table: string,
    protected readonly rowMapper?: Mapper<FirestoreDocumentRow, DTO>,
    protected readonly searchFields: readonly string[] = SEARCHABLE_FIELDS[table] ?? []
) {}
```

- **Não vazar.** Helper de módulo `withoutSearchTerms(raw)`, aplicado em `toEntity`, no caminho sem mapper de `toDTO` e
  em `toCreatedDTO`. O `entityMapper` já descarta; isto protege repositório sem mapper e mapper que espalha o documento.
- **Criar.** `stampNew` acrescenta `...this.searchPatch(data)` por último. `searchPatch` devolve `{}` quando não há
  campos declarados, senão `{ searchTerms: buildSearchTerms(data, this.searchFields) }`.
- **Editar.** Em `update`, conte os campos de busca presentes no patch (`fields[f] !== undefined`):

  | presentes | ação |
  |-----------|------|
  | nenhum | grava como hoje; termos intactos |
  | todos | grava com os termos calculados do patch, sem leitura extra (caso do `entity`) |
  | parte deles | transação: lê o documento, junta com o patch, calcula e grava |

  A transação só ocorre em recurso com dois ou mais campos. Sem ela, editar um campo apagaria os termos do outro.
  Documento inexistente continua rejeitando com `NOT_FOUND`.
- **Buscar.** Extraia de `paginate` o trecho de ordenação e cursor para `private orderedFrom(query, cursorId)` e o de
  mapeamento para `private toPageItems(docs)`. `paginate` mantém comportamento e assinatura (auditoria, créditos e
  notificações dependem dele).

```ts
/** Ceiling of documents one search request reads while looking for a page of matches. */
const SEARCH_SCAN_MAX = 300;

protected async paginateSearch(
    scope: Query, words: readonly string[], { limit, cursorId }: PageRequest
): Promise<RepositoryPage<DTO>> {
    if (words.length === 0) {
        return { items: [], nextCursorId: null };
    }

    const narrowed = scope.where(
        SEARCH_TERMS_FIELD, "array-contains", toSearchPrefix(pickAnchorWord(words))
    );
    let query = await this.orderedFrom(narrowed, cursorId);
    const found: QueryDocumentSnapshot[] = [];
    let lastReadId: string | null = null;
    let budget = SEARCH_SCAN_MAX;
    let chunk = limit + 1;

    while (budget > 0) {
        const size = Math.min(chunk, budget);
        const { docs } = await query.limit(size).get();
        found.push(...docs.filter((d) => matchesSearch(d.data(), this.searchFields, words)));

        if (found.length > limit) {
            const pageDocs = found.slice(0, limit);
            return { items: this.toPageItems(pageDocs), nextCursorId: pageDocs.at(-1)?.id ?? null };
        }
        const lastRead = docs.at(-1);
        if (!lastRead || docs.length < size) {
            return { items: this.toPageItems(found), nextCursorId: null };
        }
        lastReadId = lastRead.id;
        budget -= docs.length;
        chunk *= 2;
        query = query.startAfter(lastRead);
    }

    return { items: this.toPageItems(found), nextCursorId: lastReadId };
}
```

`startAfter` repetido substitui o cursor anterior em vez de somar (lido no `reference/query.js` do SDK do Firestore
instalado). O laço é sequencial de propósito (`noAwaitInLoops` do Biome: siga a forma
já usada em `purgeAll`).

### 8.4 `EntityRepository`

```ts
searchInOrganization(
    organizationId: string, words: readonly string[], page: PageRequest
): Promise<RepositoryPage<EntityDTO>> {
    return this.paginateSearch(this.activeInOrganization(organizationId), words, page);
}
```

### 8.5 `search.schema.ts` e rota

```ts
const searchSchema = z.string().trim().max(LIST_SEARCH_MAX_LENGTH);

/** `null` when there is no search; an empty list when nothing in it can be searched. */
export function parseSearchWords(req: Request):
    | { ok: true; value: string[] | null } | { ok: false; response: Response }
```

```ts
// GET /entities, depois de parseListQuery
const parsedSearch = parseSearchWords(req);
if (!parsedSearch.ok) return parsedSearch.response;

// dentro do try existente
const { organizationId } = ctx.organization;
const words = parsedSearch.value;
const page = words
    ? await entityRepository.searchInOrganization(organizationId, words, parsedQuery.value)
    : await entityRepository.listByOrganization(organizationId, parsedQuery.value);
```

`[]` é verdadeiro em JavaScript, então o termo sem palavras cai na busca e volta vazio, como pede 5.1.

```
GET /entities?limit=20&search=joao%20silva
200 { "data": { "items": [ { "id": "…", "name": "João da Silva", … } ], "nextCursor": null } }
```

### 8.6 Seed e backfill

Seed: em `createEntities`, acrescente `[SEARCH_TERMS_FIELD]: buildSearchTerms(entity, SEARCHABLE_FIELDS.entity)`.

`backfill-search-terms.mjs` segue `backfill-audit-levels.mjs`: mesma leitura de alvo, credencial, cabeçalho
"REAL project" ou "emulated project", dry-run por padrão e `--apply`. Diferenças:

- `--collection=<nome>` opcional e repetível; sem ele, percorre todas as chaves de `SEARCHABLE_FIELDS`. Coleção fora da
  declaração é erro de uso.
- Lote de **100** (o modelo usa 400): cada documento carrega dezenas de entradas de índice, e a gravação em lote tem
  teto de tamanho.
- Projeta com `.select(...campos, "searchTerms")` e inclui registros com `deletedAt`, que podem ser restaurados.
- `buildSearchTermsPatch(data, fields)` compara o gravado com o esperado e devolve `null` quando são iguais. Por isso
  serve também para reprocessar depois de declarar um campo novo ou mudar o algoritmo. Não mexe em `updatedAt`.

Se alguém renomear um registro entre a leitura e a gravação do lote, o termo antigo pode sobrescrever o novo. O roteiro
manda repetir o dry-run até dar 0, o que detecta e corrige.

### 8.7 `Table`

```tsx
const isControlledSearch = searchControl !== undefined;      // prop `search`, renomeada na desestruturação
const search = searchControl?.value ?? localSearch;
// filteredRows: se controlada, devolve as linhas sem filtrar
const hasSearchField = isControlledSearch || Boolean(searchFields?.length);
// updateSearch: chama searchControl.onChange(value) ou setLocalSearch(value); o resto igual
// searchFoundNothing: isSearching && 0 linhas && (isControlledSearch || (dataSource?.length ?? 0) > 0)
// resultAnnouncement: devolve "" também quando isControlledSearch && loading, ou quando há errorContent
//   com linhas, isControlledSearch e hasMore: searchResultsMore
// <input maxLength={searchControl?.maxLength}>
// classe da toolbar (linha 300): use hasSearchField no lugar de searchFields?.length
// {errorContent ?? <div data-slot="table-container">…</div>}; sem pager nem "Carregar mais" com errorContent
```

### 8.8 App

```ts
// queryKeys.ts
list: (search?: string) =>
    search
        ? ([...queryKeys.entities.all, "list", search] as const)
        : ([...queryKeys.entities.all, "list"] as const),

// useListEntities.tsx
export const useListEntities = (search = "") => {
    const query = useAuthorizedInfiniteQuery({
        queryKey: queryKeys.entities.list(search),
        queryFn: ({ pageParam }: { pageParam: string | null }) =>
            fetchEntitiesList({
                limit: ENTITIES_PAGE_SIZE, cursor: pageParam, ...(search ? { search } : {}),
            }),
        placeholderData: keepPreviousData,
        // initialPageParam e getNextPageParam iguais
    });
    // devolve também isPlaceholderData
};
```

```tsx
// EntitiesListClient.tsx
const [searchInput, setSearchInput] = useState("");
const typedSearch = searchInput.trim();
const debouncedSearch = useDebouncedValue(typedSearch, LIST_SEARCH_DEBOUNCE_MS);
const search = typedSearch ? debouncedSearch : "";
const { /* … */ isPlaceholderData } = useListEntities(search);

const isSearchActive = typedSearch !== "";
const isSearchPending = typedSearch !== search || isPlaceholderData;

<Container
    loadError={isSearchActive ? null : listLoadError}
    loading={isLoading && !isSearchActive}
    …
>
<Table
    errorContent={
        isSearchActive && listLoadError && !isSearchPending ? (
            <LoadErrorState message={listLoadError} onRetry={() => refetch()} retrying={isFetching} />
        ) : undefined
    }
    loading={isSearchPending}
    search={{ value: searchInput, onChange: setSearchInput, maxLength: LIST_SEARCH_MAX_LENGTH }}
    searchPlaceholder={entitiesList.searchPlaceholder}
    /* remove searchFields; o resto igual */
/>
// Switch: disabled={isImpersonating || isSearchPending || (…condição atual…)}
```

```ts
// useEntityCrud.tsx, toggle
const previousLists = queryClient.getQueriesData<EntityListPages>({ queryKey: queryKeys.entities.list() });
queryClient.setQueriesData<EntityListPages>({ queryKey: queryKeys.entities.list() }, /* mesmo updater */);
// onError
for (const [key, data] of context?.previousLists ?? []) queryClient.setQueryData(key, data);
```

Continua sem `invalidateQueries` no toggle. `(home)/page.tsx` (prefetch) não muda.

## 9. Testes

| nível | arquivo | prova |
|-------|---------|-------|
| unit | `searchTerms` | tabela de 3.1; prefixo cortado em 20 sem partir par substituto; teto de 300; nome de 255 fica abaixo do teto; âncora; `matchesSearch` com ordem trocada, palavra longa e campo ausente |
| unit | `searchQuery` | os quatro casos de 5.1; 255 aceito, 256 recusado |
| unit | `searchTermsBackfill` | patch em registro sem termos; `null` na segunda execução; termos defasados são refeitos; não toca em `updatedAt`; ignora campo que não é string |
| unit com fake | `baseRepository` | criar grava termos e o DTO não os traz (com e sem mapper); update sem `name`, delete e restore não mexem neles; update com `name` refaz; update parcial com dois campos preserva o outro; laço: página cheia, fim, teto de 300 com cursor no último lido, nada pulado nem repetido; repositório sem declaração não grava o campo |
| rota | `entitiesRouteList` | chama `searchInOrganization` com a organização do contexto e as palavras; sem termo segue em `listByOrganization`; 400 no longo; 503 sem índice na busca |
| arquivo | `firestoreIndexes` | a entrada de 3.4 existe |
| emulador | `entitySearch.emulator` | 60 registros, o mais antigo achado na primeira página; escopo de organização; excluído fora e restaurado de volta; duas palavras com mais de um bloco; paginação sem repetir com `createdAt` igual |
| SDK | `entityListAction` | `search` só vai quando preenchido |
| componente | `tableControlledSearch` | tabela de estados de 6.1; `onChange` a cada tecla; limpar devolve `""` e o foco; não filtra o `dataSource`. `tablePagination` e `tableLoadMore` passam sem edição |
| hook | `useDebouncedValue`, `useListEntities`, `useEntityCrud` | espera; chave por termo; linhas anteriores durante a troca; resposta atrasada não vaza; `resetQueries()` com busca ativa não deixa linhas do escopo anterior; toggle altera e desfaz também a lista de busca |
| tela | `entitiesListSearch` | uma consulta por pausa; limpar volta sem esperar; erro da busca mantém o campo na tela; switch desabilitado durante a busca |

**Por que um teste de emulador:** a semântica de `array-contains` com igualdade a `null`, ordenação composta e
`startAfter` por snapshot é da infra; o fake só repetiria a suposição de quem o escreveu. Ele não prova o índice.

O fake de `baseRepository.test.ts` só aceita `==`: some `array-contains` e um `runTransaction` mínimo.

Sem E2E novo: os níveis acima cobrem o comportamento e o `/test` percorre a tela.

## 10. O que o `/test` percorre

Preparar: `pnpm emulators`, `pnpm seed`, criar "João da Silva" e completar 60 registros por script descartável que grave
pelo repositório ou com `searchTerms`, com `createdAt` escalonado e o mais antigo com nome próprio.

1. `/entities`: buscar o mais antigo com 20 carregados; "joao"; "silva joao"; termo inexistente; "@@"; limpar pelo X, pelo
   botão do vazio e apagando.
2. "Carregar mais" dentro da busca com mais de 20 resultados.
3. Excluir pela busca, desfazer, editar o nome e voltar; toggle dentro da busca e conferir depois de limpar.
4. Erro: derrubar a API ou forçar 503 na rota com `search`; "Tentar de novo".
5. Backfill: apagar `searchTerms` de um registro, ver que some da busca e não da lista, rodar dry-run, `--apply` e de
   novo.
6. Admin personificando: busca funciona, switch bloqueado.
7. Claro, escuro, 390 px e 1440 px, três idiomas (placeholder e anúncios). Auditar `/entities` com `/impeccable audit`.
8. `next build` da API com o import `.mjs`.

Não dá para observar sem projeto real: o índice publicado e o 503 legítimo do Firestore.

## 11. Documentação

| arquivo | mudança |
|---------|---------|
| `docs/PRE-PRODUCTION.md` | §1.13 nova: índice e backfill da busca, com checklist, ordem, como conferir e o que acontece sem cada um. §1.8: linha da entrada nova e contagem corrigida (o arquivo tem 12 entradas hoje e a seção diz 11; faltou `creditEntry`), passando a 13 |
| `CHANGELOG.md`, "O que o fork precisa fazer" | índice, código e backfill, nesta ordem; a busca de `entity` deixa de achar por descrição e pelo meio da palavra. A linha em "Adicionado" é do fechamento da spec |
| `docs/FORKING.md` §10 | uma linha: listagem com busca no servidor declara os campos em `searchable-fields.mjs` |
| `docs/ROPA.md`, registro 15 | os termos de busca derivam do nome e saem com o registro; o termo digitado vai na URL |
| `docs/GLOSSARY.md`, `apps/app/CLAUDE.md` (Tabelas e listas), `docs/review-checklist.md` | `search` para listagem paginada pelo servidor; `searchFields` para lista inteira em memória |
| `apps/api/CLAUDE.md` | uma linha em repositórios sobre a declaração e o `paginateSearch` |
| `.claude/skills/new-crud/SKILL.md` | passo opcional: declarar campos, índice, `parseSearchWords`, método no repositório, `search` no hook e no `Table` |

## 12. Deploy e rollback

1. Publicar o índice (`npx -y firebase-tools@latest deploy --only firestore:indexes`) e esperar ficar pronto.
2. Subir API e app. A API primeiro: app nova contra API antiga ignora `search` e mostra a lista inteira como resultado.
3. `pnpm --filter api backfill-search-terms`, conferir o alvo no cabeçalho, repetir com `--apply` e repetir sem ele até
   dar 0.

O backfill vem depois do código porque registros criados pela API antiga nasceriam sem termos. Entre 2 e 3, registro
antigo aparece na lista e não na busca.

Rollback: reverter o código. O campo e o índice ficam sem uso e não atrapalham. Edições feitas pela versão antiga
deixam termos defasados; rode o backfill ao subir de novo.

Variável de ambiente nova: nenhuma. Dependência nova: nenhuma.

## 13. Ordem e commits

1. `feat(sdk): accept a search term when listing entities`
2. `feat(api): derive search terms from declared fields` (algoritmo, declaração, base repository e testes)
3. `feat(api): search entities by name across the whole listing` (schema, repositório, rota, índice, testes)
4. `feat(api): add the search terms backfill` (script, patch, seed, `package.json`, teste)
5. `feat(internationalization): add copy for server-side list search`
6. `feat(design-system): support caller-controlled search in Table`
7. `feat(app): search entities on the server` (debounce, chave, hooks, tela, testes)
8. `docs: document server-side list search` (docs, CHANGELOG e `CLAUDE.md` dos apps)
9. `docs(claude): teach new-crud about server-side search`
10. `docs(features): server-side-list-search`

O i18n vem antes do `Table` porque o componente lê a chave nova. `firestore.indexes.json` está na raiz e vai com o
commit da consulta que o usa.

Antes de fechar: `pnpm turbo run lint typecheck test test:emulator` (o emulador pede JDK 21) e `pnpm --filter api build`,
se houver credencial de build.

## 14. Riscos

| risco | tratamento |
|-------|-----------|
| índice não publicado | 503 traduzido só na busca; §1.13 e CHANGELOG |
| backfill esquecido | registro antigo some da busca em silêncio; §1.13 e CHANGELOG |
| perda da busca por descrição e meio da palavra | aceita pela spec; placeholder diz "por nome"; CHANGELOG avisa |
| recurso novo grava fora do repositório | termos ausentes; a regra vai para o `CLAUDE.md` da API e o `/new-crud` |
| palavras muito comuns em organização grande | teto de 300 leituras e "Carregar mais" para continuar |
| cota gratuita de leitura | uma palavra custa o mesmo que listar; debounce e cache de 60 s |
| `list-column-sorting` toca os mesmos arquivos | não rodar em paralelo (já declarado na spec) |

# Decisões tomadas

| # | decisão | regra | descartado | produto |
|---|---------|-------|------------|---------|
| D1 | Busca a partir de 1 letra, sem mínimo | `spec` | mínimo de 2 ou 3, que exigiria mais uma mensagem na tela | sim |
| D2 | Todas as palavras têm de combinar, em qualquer ordem, sempre por começo de palavra | `spec` | OU entre palavras; exigir a ordem digitada | sim |
| D3 | Só pontuação ou emoji devolve "Nenhum resultado" | `least_impact` | devolver a lista inteira; erro 400 | sim |
| D4 | Placeholder "Buscar por nome" nos três idiomas | `spec` | "Buscar pelo começo do nome" | sim |
| D5 | Depois de 300 leituras sem completar a página, a tela diz que há mais e oferece "Carregar mais" | `repo_pattern` | varrer sem limite; o cliente insistir sozinho | sim |
| D6 | Linhas anteriores esmaecidas enquanto a busca nova carrega | `repo_pattern` | esqueleto a cada termo | sim |
| D7 | Termo fora da URL da página; voltar da edição limpa a busca | `least_impact` | `?search=` na rota do app | sim |
| D8 | Prefixo até 20, teto de 300 termos, excedente ignorado | `spec` | recusar a gravação; prefixo sem limite | não |
| D9 | Conferência em memória sobre a âncora `array-contains` | `spec` | campo-mapa, `array-contains-any`, combinações | não |
| D10 | `search` de até 255; acima, `VALIDATION_FAILED` | `repo_pattern` | código de erro novo; cortar em silêncio | não |
| D11 | Declaração dos campos num mapa por coleção em `apps/api` | `spec` | argumento solto em cada repositório e lista repetida no script | não |
| D12 | Algoritmo em `.mjs` com JSDoc | `repo_pattern` | duplicar em TS e JS; flag de tipos do Node | não |
| D13 | Termos removidos na leitura pelo repositório base | `least_impact` | depender só de cada mapper | não |
| D14 | `SearchablePageQuery` à parte de `PageQuery` | `least_impact` | `search` em toda listagem paginada | não |
| D15 | Debounce de 300 ms num hook próprio | `least_impact` | dependência nova; debounce dentro do `Table` | não |
| D16 | Sem exceção de índice de campo único para `searchTerms` | `least_impact` | `fieldOverrides`, que economiza armazenamento e pode ser somado depois | não |

# Critérios de aceite (checklist)

- [ ] **Registro antigo aparece na primeira resposta**
  Com 60 registros e 20 carregados, digitar o nome do mais antigo traz o registro sem clicar em "Carregar mais". A
  requisição leva `search` e a linha vem do servidor, não do que já estava na tela.

- [ ] **Começo de qualquer palavra**
  "sil" e "jo" encontram "João da Silva". "ilva" não encontra, porque o meio da palavra está fora do corte. Uma letra só
  também busca.

- [ ] **Maiúsculas e acentos não importam**
  "joao", "JOÃO" e "João" devolvem o mesmo resultado. O inverso vale: "joão" encontra um registro gravado como "Joao".

- [ ] **Várias palavras em qualquer ordem**
  "silva joao" encontra "João da Silva" e não encontra "João Pereira" nem "Ana Silva". Se os 20 "Silva" mais recentes não
  forem João, o João mais antigo ainda vem na primeira resposta, dentro de 300 documentos lidos.

- [ ] **Palavra com mais de 20 letras**
  Buscar uma palavra de 25 letras encontra o registro que a tem inteira. Um registro com as mesmas 20 primeiras letras e
  final diferente não aparece.

- [ ] **Descrição fora da busca**
  Um termo que só existe na descrição mostra "Nenhum resultado para “termo”." O campo diz "Buscar por nome", "Search by
  name" e "Buscar por nombre".

- [ ] **Organização respeitada**
  O registro de outra organização não aparece, nem com o nome exato nem trocando o `cursor` ou o termo na URL da API.
  Sem sessão, a rota responde o mesmo erro de autenticação da listagem.

- [ ] **Paginação dentro da busca**
  Com 45 resultados, a tela mostra 20 e "Carregar mais" traz 20 e depois 5, sem repetir nem pular, mesmo com `createdAt`
  igual. O botão some na última página.

- [ ] **Limite de varredura**
  Com mais de 300 registros da palavra mais longa e nenhum combinando com a segunda, a resposta é `items: []` com
  `nextCursor`. A tela diz "Nada encontrado no que já foi carregado. Carregue mais para continuar a busca." e o botão
  continua de onde parou.

- [ ] **Espera antes de consultar**
  Digitar "joao" sem pausa dispara uma requisição, cerca de 300 ms depois da última tecla. Durante a espera e a consulta
  as linhas ficam esmaecidas e o campo mantém foco e texto.

- [ ] **Resposta atrasada não troca o resultado**
  Se "jo" responder depois de "joao", a tela continua com o resultado de "joao". Repetir um termo em menos de um minuto
  usa o cache.

- [ ] **Limpar devolve a lista**
  O X do campo, o botão do estado vazio e apagar o texto devolvem a listagem normal sem esperar, com o foco no campo nos
  dois primeiros casos. Só espaços equivale a campo vazio.

- [ ] **Sem resultado e termo sem letras**
  Termo inexistente mostra "Nenhum resultado para “termo”." e "Limpar busca". "@@" ou um emoji mostram o mesmo, com
  resposta 200 e lista vazia. Numa organização sem registros, a mensagem também é a da busca.

- [ ] **Termo longo demais**
  O campo não aceita mais de 255 caracteres. Pela API, 256 respondem `400 VALIDATION_FAILED` sem consultar o banco.

- [ ] **Erro durante a busca**
  Com a API fora ou `503 PAGINATION_INDEX_MISSING`, a mensagem traduzida e "Tentar de novo" ocupam o lugar das linhas e o
  campo continua na tela. Limpar o campo volta à listagem. Nenhuma resposta é 500.

- [ ] **Criar e editar mantêm a busca em dia**
  Um registro novo é encontrado logo depois de salvo. Trocar o nome faz o novo ser encontrado e o antigo deixar de ser;
  editar só a descrição, o tipo ou o switch não tira o registro da busca.

- [ ] **Excluir e desfazer pela busca**
  Excluir tira a linha do resultado e a busca não a encontra mais. "Desfazer" devolve o registro ao resultado, sem
  backfill.

- [ ] **Switch durante a busca**
  Alternar "Ativo" numa linha do resultado muda na hora e continua mudado depois de limpar. Se a API recusar, volta ao
  valor anterior nas duas listas. Enquanto a busca carrega, o switch fica desabilitado.

- [ ] **Termos não vazam**
  `searchTerms` não aparece em `GET /entities`, `GET /entities/{id}`, `POST /entities` nem no arquivo de exportação da
  conta. Mandar `searchTerms` no corpo do `PUT` não altera o gravado.

- [ ] **Registro sem termos**
  Um documento antigo aparece na listagem, abre, edita e exporta. Só fica fora da busca até o backfill ou até alguém
  salvar o nome.

- [ ] **Backfill repetível**
  Sem `--apply` o script só conta e diz se o alvo é real ou emulado. Com `--apply`, grava os termos também nos excluídos,
  sem mexer em `updatedAt`. A execução seguinte informa 0. Coleção não declarada é recusada.

- [ ] **Quem usa `searchFields` não muda**
  Usuários, auditoria, membros e convites continuam filtrando em memória, com os mesmos textos e anúncios.

- [ ] **Leitor de tela**
  O fim da busca anuncia "1 resultado", "{n} resultados" ou, com páginas pendentes, "Resultados carregados: {n}. Há mais
  para carregar." Nada é anunciado a cada tecla.

- [ ] **Personificação**
  O admin vendo um usuário busca nos registros dele. O switch e a exclusão continuam bloqueados. Ao entrar ou sair da
  personificação com uma busca ativa, nenhuma linha do escopo anterior fica na tela enquanto a nova carrega.

- [ ] **Tema, tela e idioma**
  Campo, linhas esmaecidas, vazio e erro ficam legíveis em claro, escuro, 390 px e 1440 px, em pt-br, en e es. Um nome de
  255 caracteres não estoura a tabela.
