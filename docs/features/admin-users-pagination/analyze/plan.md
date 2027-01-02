# Lista de usuários do admin que aguenta crescer

- **Spec:** `specs/features/admin-users-pagination.md`
- **Branch:** `feat/admin-users-pagination`
- **Apps:** `packages/sdk`, `apps/api`, `apps/app`, `packages/internationalization`. `apps/web`: N/A.
- **Painel:** admin, mais o seletor do topo na área comum quando o admin personifica alguém.
- **Modo de produto e assinatura:** indiferente. A tela funciona igual em `subscription` e `simple`.

`(pages)` abaixo abrevia `apps/app/app/[locale]/(authenticated)/(admin)/admin/(pages)`.

## 1. Contexto

`GET /users` lê a coleção `user` inteira e faz uma chamada ao Firebase Auth por pessoa
(`apps/api/(shared)/repositories/user.repository.ts:376-387` e `:607-618`). O seletor do topo monta em todas as
telas do painel e pede essa lista ao carregar (`PanelNavbarControls.tsx:72-75`), então o custo aparece também em quem
só abriu a auditoria.

**Objetivo.** Nenhuma tela do admin lê mais do que uma página de usuários por vez, e o admin continua achando e
personificando qualquer conta.

**Fora do corte.** Busca parcial no servidor, nome ou e-mail copiados para o Firestore, ordenação por coluna, total de
resultados e filtro de tipo visível na tela da lista.

### 1.1 O que mudou desde a spec

- A spec conta três consumidores da lista. São **quatro telas**: `FeatureFlagAccountsField.tsx:30` também usa
  `useListUsers`, para liberar uma flag a uma conta. Sem a mesma troca, só as 20 contas mais novas seriam escolhíveis.
- `GET /users` agora junta o aviso de entrega de e-mail (`users/route.ts:51-56`). Ele continua, calculado por página.
- A lista ganhou convites pendentes no topo (`userListRows.ts:26-55`), o link para a ficha e o último acesso.
- A auditoria aceita a pessoa pela URL (`initialUserId`, `AuditFilters.tsx:71-77`), vinda da ficha do usuário.
- `server-side-list-search` já foi entregue, mas só para `entity` (`SEARCHABLE_FIELDS`). Não cobre `user`.
- `apps/api/__tests__/firestoreIndexes.test.ts` confere cada consulta contra `firestore.indexes.json`. Índice esquecido
  quebra o teste.
- Escolha salva ao sair do admin não existe mais: `panelState.ts:66-97` apaga o alvo sempre que o painel volta para
  Administração. "Sem escolha salva" é, portanto, o caso de **toda** ida do admin ao painel comum.
- As linhas que a spec cita em `user.repository.ts`, `users/route.ts` e nas telas andaram. Valem as deste plano.

## 2. Dados (Firestore)

Nenhum campo novo e nenhuma mudança em `firestore.rules`.

### 2.1 Consultas e índices

| Consulta | Índice em `user` |
|---|---|
| lista completa: `deletedAt == null`, `createdAt desc` | **novo:** `deletedAt ASC, createdAt DESC` |
| lista por tipo: `deletedAt == null`, `type ==`, `createdAt desc` | **novo:** `deletedAt ASC, type ASC, createdAt DESC` |
| busca por e-mail: `reference_id ==`, `deletedAt == null` | já existe |

O `paginate` acrescenta `__name__ desc` como desempate. Ele não entra no arquivo: o Firestore aplica a direção do último
campo, como nos outros índices paginados do repo. Os dois índices de `user` que já existem com `deletedAt` servem aos
resumos e ficam.

Sem os índices, a API responde `503 PAGINATION_INDEX_MISSING` (código e textos já existem). O emulador aceita a consulta
sem índice, então quem protege é o teste estático.

### 2.2 Dados existentes

- Todo perfil criado pela API passa por `create()`, que grava `createdAt` como `Date` e `deletedAt: null`. As seeds
  (`seed-emulator.mjs:171-175`, `seedScenarios.mjs`) e o `create-dev-admin.mjs:96-103` fazem o mesmo.
- Perfil **sem `createdAt`**, importado por fora da API, some da lista. A busca por e-mail ainda o encontra, porque não
  ordena por esse campo. O `backfill-instants` não cria `createdAt` ausente: isso vira conferência manual no
  `PRE-PRODUCTION.md`.
- Perfil com `createdAt` em **string** aparece no topo, porque o Firestore ordena por tipo antes do valor.
  `pnpm --filter api backfill-instants --collection=user` converte. O mesmo script preenche `deletedAt: null` ausente.

## 3. Contrato: `@repo/sdk`

```ts
// packages/sdk/src/types/user/user.ts
export type UserListQuery = PageQuery & {
    type?: UserType;
    /** The whole address, ignoring case. Answers a page with that person or with nobody. */
    email?: string;
};

// packages/sdk/src/actions/user/user/action.ts (hoje :28-42)
async list(query?: UserListQuery): Promise<PageDTO<UserWithAuthDTO>>
```

Monte `params` como `packages/sdk/src/actions/entity/action.ts` faz em `list`, sem mandar chave vazia. Atualize o
comentário de `emailDeliveryIssue` em `user.ts:146-149` só se o texto deixar de ser verdade.

A resposta muda de `UserWithAuthDTO[]` para `{ items, nextCursor }`. Isso quebra o typecheck de quem lê a lista até os
commits do app entrarem.

## 4. API

### 4.1 Rota

`GET /users?limit=&cursor=&type=&email=`, com `requireAdminApi`. A busca fica em `GET` porque o guard recusa `POST`
durante a personificação (`admin.ts`, `assertReadOnlyWhileImpersonating`).

| Parâmetro | Regra |
|---|---|
| `limit`, `cursor` | `parseListQuery`: padrão 20, teto 100 |
| `type` | como hoje (`route.ts:32-45`): no painel comum é sempre `common`, seja qual for o pedido; valor desconhecido é ignorado |
| `email` | `trim`, minúsculas, até 320 caracteres, formato de e-mail. Ausente ou vazio: lista normal. Malformado: `400 VALIDATION_FAILED` |

`type` e `email` se combinam. Com `email`, a resposta tem zero ou uma pessoa e `nextCursor: null`; `limit` e `cursor` são
validados e não têm efeito. Endereço sem conta, conta arquivada, conta sem perfil e conta fora do tipo permitido
respondem **a mesma coisa**: `200` com `items: []`. Assim o painel comum não revela que o endereço é de um admin.

### 4.2 Repositório

Em `user.repository.ts`, remova `list()` e `mergeWithAuthUser` e acrescente:

```ts
/**
 * Profiles whose Auth account is gone are dropped after the page is read, so a page may
 * come back short, or even empty, and still carry a cursor.
 */
async listPage(
    filter: { type?: UserType },
    page: PageRequest
): Promise<RepositoryPage<UserWithAuthDTO>> {
    let query = this.db.collection(this.table).where("deletedAt", "==", null);
    if (filter.type) {
        query = query.where("type", "==", filter.type);
    }
    const { items, nextCursorId } = await this.paginate(query, page);
    return { items: await this.withAuthUsers(items), nextCursorId };
}

async findByEmail(email: string, type?: UserType): Promise<UserWithAuthDTO | null>
```

`PageRequest` e `RepositoryPage` já são exportados por `base.repository.ts:62-64`.

`withAuthUsers(profiles)` é privado:

1. junta os `reference_id` com `stringOrNull`, sem repetir; lista vazia retorna `[]` sem chamar o Auth;
2. faz **um** `getAuthInstance().getUsers(...)`. O teto de página é 100, igual ao do `getUsers`, então não há lote a
   dividir;
3. monta um `Map` por `uid` e percorre os perfis **na ordem da página**, porque o `getUsers` não garante ordem;
4. descarta quem não veio (`notFound`) e mescla os outros com `mergeAuthAndFirestore(authUser, serializeFirestoreData(profile))`.

Falha transitória do Admin SDK propaga, como hoje. O modelo é `identifyByStripeCustomerIds` (`:581-584`) no próprio
arquivo. Não reaproveite `organization-member-profiles.ts`: ele importa este repositório (ciclo) e devolve só nome e
e-mail.

`findByEmail`: `getUserByEmail`; `auth/user-not-found` vira `null` e qualquer outro erro propaga (precedente em
`users/invitations/route.ts:33-43`); depois `findByReferenceId(uid)`; sem perfil ou com tipo diferente, `null`.
**Não use `getMergedUserByUid`**: ele pode criar perfil ou revogar o acesso de uma conta arquivada, e isto é leitura.

Mantenha os tipos dos parâmetros **escritos inline**. A varredura do teste de índices não entende tipo nomeado e, com um
opcional só, cobre os dois casos sozinha. Ajuste os comentários que citam `list()` em `summary()` (`:389-395`) e
`mergeWithAuthUser` em `:541`.

### 4.3 Handler

```ts
export const GET = requireAdminApi(async (req, ctx) => {
    const scopedToCommon = ...;            // unchanged
    const type = ...;                      // unchanged
    const parsedQuery = parseListQuery(req);
    if (!parsedQuery.ok) return parsedQuery.response;
    const parsedEmail = parseUserEmailFilter(req);
    if (!parsedEmail.ok) return parsedEmail.response;

    try {
        const page = parsedEmail.value
            ? await findPageByEmail(parsedEmail.value, type)
            : await userRepository.listPage(type ? { type } : {}, parsedQuery.value);
        const issues = await readEmailDeliveryIssues(page.items.map((u) => u.email));
        return Response.json({
            data: {
                items: page.items.map(/* emailDeliveryIssue, as today */),
                nextCursor: page.nextCursorId ? encodeCursor(page.nextCursorId) : null,
            },
        });
    } catch (error) { /* same two branches as entities/route.ts:76-90 */ }
});
```

`parseUserEmailFilter(req)` vai em `user-admin.schema.ts`, no formato de `parseSearchWords` (`search.schema.ts`), com o
`EMAIL_MAX` que já está lá. `findPageByEmail` é um helper local que embrulha `findByEmail` em página.

Exemplo de resposta:

```json
{ "data": { "items": [{ "id": "p1", "reference_id": "uid-1", "type": "common", "email": "ana@example.com" }], "nextCursor": "..." } }
```

### 4.4 Erros

| `error.code` | Status | Quando |
|---|---|---|
| `VALIDATION_FAILED` | 400 | `email` malformado ou longo demais, `limit` inválido |
| `PAGINATION_CURSOR_INVALID` | 400 | cursor ilegível ou registro âncora apagado |
| `PAGINATION_INDEX_MISSING` | 503 | índice não publicado |
| `AUTH_REQUEST_IMPERSONATION_TARGET_INVALID` | 403 | a pessoa personificada foi arquivada (`auth-request-context.ts:56-78`) |

Nenhum código novo.

## 5. Front: `apps/app`

### 5.1 Consumidores

| Consumidor | O que muda |
|---|---|
| `(pages)/users/(pages)/(home)/page.tsx:25-28` | `prefetchInfiniteQuery` com a mesma chave e o mesmo tamanho |
| `(pages)/users/(pages)/(home)/UsersListClient.tsx:34-39` | carregar mais, busca controlada, busca por e-mail |
| `(pages)/users/(hooks)/useUserCrud.tsx:96-176` | o cache da lista passa a ser `InfiniteData` |
| `(pages)/audit/(components)/AuditFilters.tsx:44` | `UserPicker`; rótulo da pessoa da URL por busca de uma pessoa |
| `(pages)/feature-flags/(components)/FeatureFlagAccountsField.tsx:30` | `UserPicker` |
| `shared/components/ui/PanelNavbarControls.tsx:72` | `UserPicker`; primeiro usuário sob demanda |

Exportação CSV, resumos da home, ficha, edição, convites e crons não leem essa lista.

### 5.2 Hook, chaves e cache

```ts
// shared/lib/queryKeys.ts
lists: () => [...queryKeys.users.all, "list"] as const,
list: (filter: { type?: string; email?: string } = {}) =>
    [...queryKeys.users.lists(), filter.type ?? "all", filter.email ?? ""] as const,

// shared/lib/pagination.ts
export const USERS_PAGE_SIZE = 20;

// shared/hooks/useListUsers.ts
export function fetchUsersList(query?: UserListQuery): Promise<PageDTO<UserWithAuthDTO>>
export async function findFirstCommonUser(): Promise<UserWithAuthDTO | null>
export function useListUsers(params?: { enabled?: boolean; type?: UserType; email?: string })
```

- `useListUsers` copia `useListEntities.tsx`: `useAuthorizedInfiniteQuery`, `keepPreviousData`, `flatMap` das páginas e o
  mesmo retorno, mais `isFetchNextPageError`. Mantenha o `effectiveType` de hoje, que força `common` no painel comum.
- `findFirstCommonUser` pede páginas com `type: COMMON` e segue o `nextCursor` até achar alguém ou acabar. Uma página só
  de contas sem Auth vem vazia e ainda tem próxima.
- No toggle de status, troque `getQueryData`/`setQueryData` por `getQueriesData`/`setQueriesData` no prefixo
  `users.lists()`, com rollback de todas as listas guardadas. O modelo é `useEntityCrud.tsx`. O caminho
  `SESSIONS_NOT_REVOKED`, que não desfaz, fica como está.

### 5.3 Busca: uma regra para a tabela e o seletor

Novo `shared/lib/userSearch.ts`, puro:

- As duas funções aparam os espaços em volta do termo antes de comparar.
- `completeEmailOf(term): string | undefined` devolve o termo em minúsculas quando ele tem forma de e-mail completo
  (`/^[\w'+.-]+@(?:[a-z\d-]+\.)+[a-z]{2,}$/i`). Não importe `zod`: o seletor está em toda tela do painel e hoje a barra
  não carrega essa biblioteca. Quem valida de verdade é a API.
- `matchesUserSearch(row, term)` compara sem diferenciar maiúsculas em `displayName` e `email`, como o `Table` faz hoje.

O comportamento é o mesmo nos dois lugares. O texto passa por `useDebouncedValue` (`LIST_SEARCH_DEBOUNCE_MS`) antes de
virar `email` no hook. O filtro local se aplica **sempre** ao que está em `data`, inclusive ao resultado do servidor e às
linhas anteriores enquanto a busca corre. Texto que não é e-mail completo não gera request.

### 5.4 Lista de usuários

Siga `EntitiesListClient.tsx:107-129` e `:338-380`: estado do termo, `isSearchPending`, `loadError` só fora da busca,
`errorContent` na busca, `hasMore`, `onLoadMore`, `pagination={false}`. Saem `searchFields` e a paginação de 10.

Diferenças em relação a `entities`:

- O filtro local roda sobre `buildUserListRows(...)`, para que o convite também seja achado por nome ou e-mail.
- `UserStatusSwitch` recebe `pending` também durante `isSearchPending`. O toggle cancela as listas em voo e deixaria a
  busca sem resposta; é o mesmo motivo escrito em `EntitiesListClient`.
- Acima da tabela, enquanto `hasNextPage` e fora da busca por e-mail, mostre o texto `list.searchHint`.
- Página vazia com próxima usa `list.emptyPage` no lugar de `list.empty`.
- Use `LIST_SEARCH_MAX_LENGTH` no campo.

Um convite cujo e-mail já virou conta é escondido quando a conta está carregada (`userListRows.ts:30-34`). Com páginas,
se a conta estiver fora do que foi carregado, o convite aparece como pendente até vencer, em 7 dias. Só acontece com quem
criou a conta sozinho, sem usar o link. Reenviar responde `409`. Fica assim (D9).

### 5.5 `UserPicker` (componente novo)

`shared/components/ui/UserPicker.tsx`, com `Popover` + `Command` do design system (`cmdk` já é dependência). O `Select`
compartilhado filtra só o que tem em memória e não serve para busca remota nem para carregar mais.

```ts
type UserPickerProps = {
    label: string;                         // accessible name of the trigger
    selectedLabel: string | null;          // what the trigger shows; placeholder when null
    placeholder: string;
    onSelect: (user: UserWithAuthDTO) => void;
    isSelected?: (user: UserWithAuthDTO) => boolean;
    type?: UserType;
    excludedIds?: string[];
    clearOption?: { label: string; onSelect: () => void };  // "all users" in the audit trail
    triggerClassName?: string;
} & Pick<ComponentProps<"button">, "id" | "aria-describedby" | "aria-invalid">;
```

O componente não decide se o valor é `id` ou `reference_id`; isso é de quem chama.

- **Gatilho:** `Button variant="outline"` com `role="combobox"`, `aria-expanded`, seta e rótulo truncado. As props de
  formulário chegam pelo `FormControl`.
- **Busca:** `useListUsers({ enabled: open, type, email })`. Fechar limpa o texto.
- **Lista:** `Command` com `shouldFilter={false}`, `value` do item = `user.id`. Nome em cima e e-mail embaixo; sem nome,
  só o e-mail. Textos longos truncam. A altura do alvo no toque é de pelo menos 44 px.
- **Carregar mais:** último item da lista, alcançável pelas setas. Não fecha o popover e fica desabilitado enquanto busca.
- **Campo:** `text-base md:text-sm`. O `CommandInput` é `text-sm` e o iOS dá zoom em campo menor que 16 px.
- **Largura:** `w-[min(92vw,24rem)]`.
- **Movimento:** só a entrada que o `Popover` já tem. Nada anima ao navegar pelas setas.

| Estado | O que aparece |
|---|---|
| carregando a primeira página | linhas de esqueleto, com texto para leitor de tela |
| erro sem linhas | mensagem de `handleClientError` e "Tentar de novo" (`refetch`) |
| erro ao carregar mais | as linhas continuam; erro e "Tentar de novo" (`fetchNextPage`) embaixo |
| página vazia, com próxima | `userPicker.emptyPage` e "Carregar mais" |
| ninguém cadastrado | `userPicker.empty` |
| busca sem resultado, com próxima | `components.table.searchPendingPages` e "Carregar mais" |
| busca sem resultado, sem próxima | `components.table.searchNoResults` |

Renderize esses estados à mão com `role="status"` ou `role="alert"`. O `CommandEmpty` conta "Carregar mais" como item e
não aparece. O texto `userPicker.hint` fica fixo sob o campo enquanto houver próxima página.

### 5.6 Seletor do topo

Arquivo: `PanelNavbarControls.tsx`, nos dois layouts (barra e popover compacto).

1. **Nada carrega ao montar.** Sai o `useListUsers` de `:72-75`.
2. **A escolha salva nunca é trocada sozinha.** Apague o efeito de `:154-173`. Ele escolhe o primeiro usuário quando o
   salvo não está na lista e, com páginas, levaria o admin para a conta de outra pessoa.
3. **Rótulo.** Use `impersonatedLabel`. Se faltar (localStorage limpo, cookie vivo), use
   `impersonationTargetOf(account)` de `useMyAccount`, que durante a personificação responde a pessoa personificada. A
   chave é a mesma que o `ProfileDropdown` já busca, então não há request nova. Sem nenhum dos dois, mostre o começo do
   uid, que `impersonationTargetOf` já produz.
4. **Escolher outra pessoa:** `setImpersonatedUser(uid, label)` com `impersonationTargetOf(user)`.
5. **Ir do admin para o painel comum:** no clique, `findFirstCommonUser()`; achou, `setPanelEnvironment(COMMON, alvo)`.
   O seletor de ambiente fica desabilitado só durante essa busca e até o SDK ter o token (`sdkAuthorized`). Falha mostra
   `errorAlert`; base sem usuário comum mostra `navbar.noCommonUsers`. Nos dois casos o painel não muda.
6. **Voltar para Administração está sempre disponível**, mesmo com a lista em erro.

**Pessoa personificada que foi arquivada.** A API responde 403 `AUTH_REQUEST_IMPERSONATION_TARGET_INVALID` em toda
request, inclusive na do seletor. O rótulo salvo continua, o seletor aberto mostra o erro e a saída é voltar para
Administração. Troque o texto desse código nos 3 idiomas para dizer isso (§6). Erro de rede mostra a mensagem comum com
"Tentar de novo" e também mantém a escolha.

### 5.7 Filtro da auditoria

- `FormField` com `UserPicker`, `clearOption` = `auditFilters.userAll` com valor `auditUserAll`. Sem `type`.
- Guarde `{ id, label }` da última escolha em estado local. Rótulo do gatilho, em ordem: "todos"; a escolha local, se o
  `id` bater; a pessoa da URL; o próprio `id`.
- A pessoa da URL vem de `useFindUserById(initialUserId)`, que busca uma pessoa e não a lista. Passe `undefined` quando o
  valor for `auditUserAll`, para não consultar uma pessoa inexistente. Em 404 ou erro, mostra o
  `id`, como hoje. O filtro nunca pode parecer "todos" com uma pessoa aplicada (comentário em `:71-72`).
- Rótulo de pessoa: `email ?? displayName ?? id`. "Limpar" volta ao texto de "todos".

### 5.8 Contas de uma feature flag

- `UserPicker` com `type={UserType.COMMON}` e `excludedIds` das contas já adicionadas.
- `picked` passa a ser estado local `{ id, label }`, válido enquanto `id === pickedUserId`. `pickedUserId` continua no
  formulário, porque o schema recusa salvar com escolha pendente.
- Mantenha o foco: `pickerRef` e `field.ref` procuram o primeiro `button` do bloco, que passa a ser o gatilho.
- O erro de carga aparece dentro do seletor. Remova o parágrafo de `:158-162` e a chave `accounts.loadError`.

### 5.9 Direção visual

Superfície de operação. Na lista vence a tabela; no seletor, o campo de busca. Componente novo: só o `UserPicker`, que o
`/develop` passa pela `hallmark` no escopo de componente. Não há animação nova, biblioteca nova nem cor nova.

## 6. i18n

Árvore nova em `packages/internationalization/translations/apps/app/`, com os mesmos nomes nos 3 idiomas. O dicionário do
cliente leva `apps.app` inteiro, então o texto chega também ao painel comum.

| Chave | pt-br | en | es |
|---|---|---|---|
| `shared.userPicker.searchPlaceholder` | Nome ou e-mail completo | Name or full email | Nombre o correo completo |
| `shared.userPicker.hint` e `pages.admin.users.list.searchHint` | Parte do nome ou do e-mail busca só entre as pessoas já carregadas. O e-mail completo encontra qualquer pessoa. | Part of a name or email only searches the people already loaded. A full email finds anyone. | Una parte del nombre o del correo busca solo entre las personas ya cargadas. El correo completo encuentra a cualquier persona. |
| `shared.userPicker.empty` | Nenhuma pessoa cadastrada. | No people yet. | No hay personas registradas. |
| `shared.userPicker.emptyPage` e `pages.admin.users.list.emptyPage` | Ninguém para mostrar nesta página. Carregue mais para continuar. | No one to show on this page. Load more to continue. | No hay nadie que mostrar en esta página. Carga más para continuar. |
| `pages.navbar.noCommonUsers` | Ainda não há usuário comum para acompanhar. Crie ou convide um primeiro. | There is no regular user to act as yet. Create or invite one first. | Aún no hay un usuario común para acompañar. Crea o invita a uno primero. |
| `apiErrors.AUTH_REQUEST_IMPERSONATION_TARGET_INVALID` (texto trocado) | Esta conta não está mais disponível. Volte para Administração e escolha outra pessoa. | This account is no longer available. Go back to Administration and choose someone else. | Esta cuenta ya no está disponible. Vuelve a Administración y elige a otra persona. |

- `userPicker` vai em `shared/userPicker.ts`, ligado em `shared/index.ts`.
- `users.list.searchPlaceholder` passa a "Buscar por nome ou e-mail completo" / "Search by name or full email" / "Buscar
  por nombre o correo completo".
- Reaproveite `dictionary.components.table` para `loadMore`, `loading`, `searchPendingPages`,
  `searchNoResults` e `clearSearch`, e `dictionary.components.button.retry` para tentar de novo.
- Remova `featureFlags.accounts.loadError` nos 3 idiomas.

## 7. Autorização e segurança

- A lista e a busca continuam em `requireAdminApi`. O escopo do painel comum vem do contexto da request e vale também
  para a busca por e-mail.
- O e-mail digitado vai na URL, como já acontece com o termo da busca de `entity`. O log de acesso da plataforma pode
  guardá-lo. Os logs da própria API registram o caminho sem a query. Registre no `docs/ROPA.md` (§9).
- Personificar segue somente leitura. Nenhuma escrita nova.

## 8. Testes

| Arquivo | Nível | Prova |
|---|---|---|
| `apps/api/__tests__/userRepositoryList.test.ts` (reescrever) | unitário | página na ordem do banco, um `getUsers` por página, órfão omitido com `nextCursorId` mantido, página só de órfãos, `reference_id` vazio, página vazia sem chamar o Auth, falha transitória propaga; `findByEmail`: achou, sem conta, sem perfil, arquivada, tipo diferente, nunca cria perfil |
| `apps/api/__tests__/baseRepository.test.ts:1213` em diante (adaptar) | unitário, driver falso | com **300 perfis**, a página lê `limit + 1` documentos e o `getUsers` recebe 20 identificadores |
| `apps/api/__tests__/usersRoute.test.ts` (adaptar) | rota com mocks | formato da página, `type` e `email` combinados, escopo comum na busca, e-mail em maiúsculas e com espaços, malformado 400, cursor inválido 400, índice ausente 503, aviso de entrega por página |
| `apps/api/__tests__/firestoreIndexes.test.ts` | estático | roda sem mudança; confere que `listPage` foi coberto com e sem `type` |
| `apps/api/__tests__/userListPage.emulator.test.ts` (novo) | emulador do Firestore | ordem por `Timestamp` com empate resolvido pelo id, continuação pelo cursor sem repetir nem pular, e filtro por tipo. O driver falso não prova a ordenação real. O Auth é dublado. Use `createdAt` em 2099, para não misturar com perfis de outras suítes |
| `packages/sdk/__tests__/userListAction.test.ts` (novo) | unitário | params enviados e omitidos; modelo em `entityListAction.test.ts` |
| `apps/app/__tests__/useListUsers.test.tsx` (adaptar) | hook | páginas, `type` forçado, `email` na chave, `enabled: false` não busca, `findFirstCommonUser` atravessa página vazia |
| `apps/app/__tests__/userSearch.test.ts` (novo) | unitário | o que conta como e-mail completo |
| `apps/app/__tests__/userPicker.test.tsx` (novo) | componente | fechado não busca; abrir busca; cada estado da tabela da §5.5; carregar mais não fecha; seleção por teclado |
| `apps/app/__tests__/panelNavbarControls.test.tsx` (adaptar) | componente | montar não chama a lista; pessoa fora da página mantida; ida ao painel comum sem escolha; base sem comuns; falha de rede; rótulo ausente; voltar ao admin com a lista em erro |
| `auditFilters`, `auditFiltersDateInput`, `auditUserParam`, `featureFlagsClient` (adaptar) | componente | montar não chama a lista; rótulo da pessoa da URL; escolha aplicada |
| `usersList*.test.tsx`, `useUserCrud*.test.tsx` (adaptar) | componente e hook | formato de página; rollback do toggle em todas as listas |

Os casos de `panelNavbarControls` que esperam a troca para o primeiro usuário quando o salvo não está listado **mudam de
resultado de propósito**: afirmam o defeito que a spec pede para tirar. O `cmdk` pede `ResizeObserver` e
`scrollIntoView` no jsdom; veja o `ResizeObserver ??=` em `accountPreferencesForm.test.tsx:84`.

Sem E2E novo. `apps/e2e/tests/panelSwitch.spec.ts` já cobre a ida ao painel comum sem escolha salva, e `a11yDark.spec.ts`
abre `/admin/users`. Confira que os seletores `getByRole("combobox")` deles ainda acham o campo certo.

## 9. Documentação e publicação

Estes textos fazem parte do `/develop`:

- **`docs/PRE-PRODUCTION.md`**, novo item `#### 1.17 Índices da lista de usuários do admin`, depois do 1.16 e no formato
  do 1.13. Conteúdo: caixas para os dois índices no projeto de referência e no do fork, **antes do deploy**;
  `npx -y firebase-tools@latest deploy --only firestore:indexes` com o aviso de ler a §1.15; sem eles a lista, o seletor
  do topo e a ida ao painel comum falham com `503 PAGINATION_INDEX_MISSING`; API e app sobem juntos, porque o formato da
  resposta mudou; conferência de perfis sem `createdAt` e o comando `backfill-instants --collection=user`.
- Na tabela da **§1.8**, duas linhas de `user` como "não medido (entrada posterior, §1.17)" e o total de 15 para 17.
- **`docs/AUTH-PANEL.md`**: §5 regra 2 (sem alvo salvo, a conta comum mais nova é buscada no clique; escolha salva nunca é
  trocada), §5 regra 7 (o ambiente só trava durante essa busca) e §8 (resposta em páginas, `email`, chave nova).
- **`docs/ROPA.md:297-300`**: a frase sobre o termo na URL passa a citar também o e-mail buscado pelo admin.

**`CHANGELOG.md`**: não edite no `/develop`. Quem escreve é o `/spec --close`, no fechamento. Texto proposto:

- Em "Adicionado": `Lista de usuários do admin e seletor de personificação por página, com busca por e-mail completo ([admin-users-pagination](docs/features/admin-users-pagination/spec.md))`.
- Em "O que o fork precisa fazer": `GET /users` e `apiClient.user.list` respondem `{ items, nextCursor }` no lugar da
  lista; `useListUsers` devolve só as páginas carregadas; publicar os dois índices de `user` antes do deploy
  (`PRE-PRODUCTION.md` §1.17); subir API e app juntos. Pela regra do arquivo, mudar o retorno de uma ação do SDK pede
  versão **major**.

## 10. Ordem de implementação e commits

1. `feat(sdk)`: contrato em páginas e teste da ação.
2. `feat(api)`: índices, `listPage`, `findByEmail` e testes do repositório.
3. `feat(api)`: rota, validação do e-mail e testes.
4. `feat(internationalization)`: textos. Vem antes do app porque as telas leem as chaves. Deixe a remoção de
   `accounts.loadError` para depois do item 8.
5. `feat(app)`: hook, chaves, prefetch, lista e toggle.
6. `feat(app)`: `userSearch` e `UserPicker`. Se a lista usar `userSearch`, leve esse arquivo para o commit anterior.
7. `feat(app)`: seletor do topo.
8. `feat(app)`: auditoria e, em commit próprio, feature flags.
9. `docs`: `PRE-PRODUCTION`, `AUTH-PANEL`, `ROPA`.
10. `docs(features)`: artefatos.

Entre os itens 1 e 8 o typecheck do app fica vermelho. Rode os gates no fim: `pnpm check` e
`pnpm turbo run lint typecheck test test:emulator`.

Variáveis de ambiente novas: nenhuma.

## 11. O que o `/test` percorre

Massa: emulador com a seed, mais contas suficientes para passar de 20 (o ideal são 300, criadas por script temporário fora
do repo, com o Admin SDK apontado para o emulador). Inclua uma conta antiga, uma conta apagada só no Auth e uma
arquivada.

1. `/admin/users`: primeira página, carregar mais até o fim, busca parcial, e-mail completo de conta fora da página,
   e-mail inexistente, ativar e desativar conta da segunda página.
2. Seletor do topo: do admin ao painel comum sem escolha; abrir, buscar a conta antiga por e-mail, escolher, recarregar
   e continuar nela; voltar ao admin. Repetir em `NEXT_PUBLIC_APP_LAYOUT=single`, onde só há o popover compacto.
3. Arquivar a pessoa personificada em outra sessão e conferir mensagem e saída.
4. `/admin/audit`: aba de rede sem `GET /users` ao abrir; escolher pessoa; abrir pela ficha com a pessoa na URL.
5. `/admin/feature-flags`: liberar uma flag a uma conta fora da primeira página.
6. API parada ou bloqueada na rede: erro e "Tentar de novo" na lista, no seletor e em "Carregar mais".

Temas claro e escuro, 390 px e 1440 px, 3 idiomas. Teclado no `UserPicker`: abrir, setas, Enter, Escape e foco de volta ao
gatilho, inclusive dentro do popover do celular, em que Escape deve fechar só o seletor de dentro. Auditar com
`/impeccable audit`: `/admin/users`, `/admin/audit`, o formulário de feature flags e o seletor do topo.

Não dá para provar localmente que os índices estão publicados: o emulador não os exige.

## 12. Critérios de aceite

# Critérios de Aceite (Checklist)

- [ ] **A lista abre com uma página, da conta mais nova para a mais antiga**
  Com 300 contas, abrir `/admin/users` faz um `GET /users` e mostra 20 contas, sem ler os 300 perfis. Contas criadas no
  mesmo instante mantêm a mesma ordem ao recarregar.

- [ ] **"Carregar mais" traz a página seguinte sem repetir nem pular**
  Cada clique acrescenta contas ao fim da lista, e o botão some na última página. Cliques repetidos durante a carga não
  duplicam linhas. Se a carga falhar, aparece o erro com "Tentar de novo".

- [ ] **Cada página faz uma chamada ao Firebase Auth**
  O servidor resolve nome, e-mail e situação das contas da página com um único `getUsers`. Uma página vazia não chama o
  Auth. O aviso de problema na entrega de e-mail continua aparecendo nas contas afetadas.

- [ ] **Perfil sem conta no Auth fica fora e não encerra a lista**
  A página pode vir com menos de 20 contas, ou vazia, e ainda oferecer "Carregar mais". Nesse caso a tela diz que não há
  ninguém nesta página, e não que não existem usuários.

- [ ] **O filtro por tipo acontece na consulta**
  `GET /users?type=common` e `?type=admin` devolvem páginas cheias do tipo pedido, sem ler os perfis do outro tipo. Com o
  admin no painel comum, `?type=admin` responde só contas comuns.

- [ ] **O e-mail completo encontra qualquer pessoa**
  Digitar o e-mail de uma conta que não está carregada mostra essa conta, com maiúsculas ou espaços em volta. Endereço
  sem conta ou de conta arquivada mostra "nenhum resultado". Na API, endereço malformado responde
  `400 VALIDATION_FAILED`.

- [ ] **No painel comum, a busca só devolve usuário comum**
  Ao personificar alguém, buscar o e-mail de um admin responde `200` com lista vazia. A resposta é igual à de um endereço
  que não existe, então não revela a conta.

- [ ] **A tela avisa o alcance da busca parcial**
  Enquanto houver página por carregar, um texto diz que parte do nome ou do e-mail procura só entre as pessoas já
  carregadas e que o e-mail completo encontra qualquer uma. Com tudo carregado, o texto some. Vale na lista e no seletor,
  nos 3 idiomas.

- [ ] **Nenhuma tela busca usuários antes de o seletor ser aberto**
  Abrir `/admin`, `/admin/audit`, o formulário de feature flags ou a área comum personificada não gera `GET /users`. A
  primeira página sai ao abrir o seletor. A tela `/admin/users` é a exceção, porque a lista é o conteúdo dela.

- [ ] **A personificação salva sobrevive à pessoa estar fora da primeira página**
  Depois de escolher uma conta antiga pelo e-mail, recarregar a página mantém a mesma pessoa e o nome dela no topo. Abrir
  o seletor e fechar sem escolher não troca ninguém.

- [ ] **O nome aparece mesmo com o armazenamento local limpo**
  Com os cookies de personificação vivos e o localStorage apagado, o topo mostra o nome ou o e-mail da pessoa
  personificada. Em nenhum momento mostra outra pessoa ou o texto de "selecione".

- [ ] **Ir ao painel comum sem escolha salva continua funcionando**
  Do admin, escolher o painel do usuário entra na conta comum mais nova. Durante a busca o seletor de ambiente fica
  desabilitado, e cliques repetidos não disparam duas trocas. Sem nenhum usuário comum, ou com falha de rede, o admin
  continua onde estava e vê uma mensagem.

- [ ] **Pessoa personificada arquivada não prende o admin nem troca a conta**
  A API responde `403 AUTH_REQUEST_IMPERSONATION_TARGET_INVALID`, e o seletor mostra que a conta não está mais disponível.
  Voltar para Administração funciona. Erro de rede mostra outra mensagem, com "Tentar de novo", e mantém a escolha.

- [ ] **O filtro da auditoria mostra quem está filtrado**
  Escolher uma pessoa fora da primeira página filtra os eventos dela, e o campo mostra o e-mail. Abrir pela ficha, com a
  pessoa na URL, mostra o e-mail sem buscar a lista; se a pessoa não for encontrada, mostra o id e nunca "todos". "Limpar"
  volta a "todos".

- [ ] **Uma feature flag pode ser liberada a qualquer conta comum**
  O campo encontra pelo e-mail completo uma conta fora da primeira página. Contas já adicionadas não aparecem nas opções.
  Salvar com uma escolha não adicionada continua sendo recusado.

- [ ] **Ativar ou desativar uma conta funciona em qualquer página carregada**
  O interruptor muda na hora, sem recarregar a lista nem voltar à primeira página. Se a API recusar, a linha volta ao
  estado anterior. Com `USERS_SESSIONS_NOT_REVOKED`, a conta fica desativada e a mensagem aparece, como hoje.

- [ ] **Convites pendentes continuam no topo**
  Os convites aparecem antes das contas e são achados por nome ou e-mail. Um convite cuja conta já está carregada não
  aparece.

- [ ] **Índice ausente responde um erro tratado**
  Sem os índices publicados, `GET /users` responde `503 PAGINATION_INDEX_MISSING` e a tela mostra o texto traduzido com
  "Tentar de novo". O teste estático falha se um dos dois índices sair do arquivo. Os índices não podem ser medidos no
  emulador.

- [ ] **O seletor funciona por teclado, leitor de tela e toque**
  Dá para abrir, buscar, carregar mais, escolher e fechar sem mouse, e o foco volta ao gatilho. Os estados de carga, vazio
  e erro são anunciados. Em 390 px o seletor cabe na tela, não há zoom ao focar o campo, e nomes e e-mails longos
  truncam.

## 13. Decisões tomadas sem você

| # | Decisão | Alternativa descartada | Regra | Tipo |
|---|---|---|---|---|
| D1 | Busca só por e-mail exato, no Firebase Auth | copiar nome e e-mail para o Firestore | `spec` | produto |
| D2 | O campo de contas das feature flags entra na entrega, com o mesmo seletor | deixar só as 20 contas mais novas escolhíveis ali | `least_impact` | produto |
| D3 | Ir do admin ao painel comum entra na conta comum **mais nova**, buscada no clique | pedir que o admin escolha a pessoa antes de trocar | `spec` | produto |
| D4 | Escolha salva nunca é trocada sozinha; conta arquivada mostra erro e a saída é voltar para Administração | voltar ao admin automaticamente | `spec` | produto |
| D5 | Endereço sem conta, arquivado ou fora do escopo responde lista vazia | `404` ou mensagem por caso | `least_impact` | produto |
| D6 | Aviso fixo do alcance da busca enquanto houver páginas por carregar | avisar só quando não achar nada | `spec` | produto |
| D7 | Sem filtro por tipo na tela; ele existe na API e é usado pelos seletores | acrescentar um filtro admin/comum à lista | `least_impact` | produto |
| D8 | Página de 20, igual às outras listas | manter 10 linhas por página | `repo_pattern` | produto |
| D9 | Convite de quem criou a conta sozinho pode aparecer como pendente até a conta ser carregada ou o convite vencer | consultar o Auth para cada convite | `least_impact` | produto |
| D10 | `GET /users` com `email`, na mesma rota e no mesmo formato | rota nova de busca | `least_impact` | técnica |
| D11 | A API devolve a página curta com cursor | completar a página lendo mais perfis | `repo_pattern` | técnica |
| D12 | `UserPicker` com `Popover` + `Command` já instalados | estender o `Select` ou adotar biblioteca nova | `policy` | técnica |
| D13 | Rótulo ausente resolvido por `useMyAccount` | rota ou campo novo para o nome | `least_impact` | técnica |
| D14 | `list()` sai do repositório | manter as duas leituras | `repo_pattern` | técnica |

## 14. Riscos

- Entre o deploy da API e o do app, o app antigo recebe um formato que não conhece e a lista quebra. Suba os dois juntos.
- Fork que usa `useListUsers` em tela própria perde em silêncio quem está fora da primeira página. Por isso o aviso no
  `CHANGELOG.md` cita o hook.
- `PanelNavbarControls` é usado em todas as telas. Se algo der errado ali, o sintoma aparece no painel inteiro; rode a
  suíte do app completa.
