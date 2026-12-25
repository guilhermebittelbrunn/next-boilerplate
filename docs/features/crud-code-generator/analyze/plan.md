# Plano: gerador de CRUD por comando

Spec: `specs/features/crud-code-generator.md`. Branch: `feat/crud-code-generator`. Base lida: `4c017618`.

## 1. Produto

`pnpm crud` cria um recurso de organização completo (SDK, API, painel, traduções e testes) a partir de nome, plural e
campos. As respostas vêm de perguntas no terminal ou de um arquivo JSON.

- **Quem usa:** a pessoa que está começando um fork, ou o agente que roda a skill `/new-crud`.
- **Apps:** o gerador vive em `turbo/generators`. No core, `apps/api` ganha um registro dos recursos de organização
  (§4). O resto só muda no fork, quando o comando roda.
- **Fora do escopo:** relação entre recursos, foto, créditos, limite por plano, resumo e gráfico na home, regerar,
  remover recurso, recurso da pessoa e recurso de admin.
- **Modos:** vale em `simple` e `subscription`, `split` e `single`. O recurso gerado não depende de plano.
- **N/A:** `apps/web`, e-mail, pagamentos, variável de ambiente, regra do Firestore, migração de dado.

## 2. O que foi medido e o que é hipótese

Medi numa cópia do repositório fora do worktree, já apagada, com Node 22.13.0 e macOS.

| Medido | Resultado |
|---|---|
| Versão instalada | `@turbo/gen` e `turbo` 2.5.8 |
| Como o `turbo gen` roda | o binário do `turbo` chama `npx @turbo/gen@2.5.8` |
| Saída de `turbo gen` | **sempre 0**, até com `process.exit(3)` dentro do gerador |
| Saída de `gen run` (bin local do pacote) | action que lança: **0**. `process.exit(1)` na action: 1. Prompt que lança: 1 |
| Sem TTY e sem resposta | `turbo gen`: 0 sem fazer nada. `gen run`: 130 |
| `--args` | preenche os prompts **em lista**, na ordem. Com `prompts` como função, os valores não chegam às respostas |
| Config em TypeScript | `ts-node` com `transpileOnly` e `module: nodenext`: importa outro `.ts` local e não confere tipos |
| Inserção por AST do TypeScript nos 14 arquivos da §5 | funcionou nos 14, em 1,2 s com o Biome; diff de 83 linhas novas e 2 trocadas |
| `biome check --write --stdin-file-path=<caminho>` | formata, ordena imports e tira import sem uso; aceita JSON. **Sai com 0 mesmo havendo erro de lint** |
| Registro da §4 vazio e com `products` | `typecheck` da `api` passa nos dois casos; 109 testes de conta passam com ele vazio |
| Slice `product` de protótipo (24 arquivos) | `biome check .` limpo; `typecheck` de `sdk`, `api` e `app` sem erro |
| Testes de contrato com `product` | passam `panelTitles`, `appZoneContract`, `commonNavRoutes`, `topNavItems`, `parity` e `appLayout`. **Falham 2 casos de `topNavigationCommon.test.tsx`** (§4.3) |
| `turbo/generators` como workspace | o lockfile ganha só `turbo/generators: {}` |
| Suíte inteira com `product` (`pnpm turbo run lint typecheck test`) | 28 de 30 tarefas passaram em 6min04s, com a máquina sob carga alta. Na `app`, 2005 testes passaram e só os 2 de `topNavigationCommon.test.tsx` falharam. A `web` também falhou nessa rodada; repetida sozinha, com a carga menor, passou (502 testes). Não guardei o erro da `web`, então a causa não está identificada |
| CI | na execução mais recente da `main` (2026-12-23), `verify` levou 7min15s, dos quais 6min42s nos gates; `pnpm install` levou 6 s |

Hipóteses, a confirmar na implementação:

- `@clack/prompts` funciona dentro de uma action do `gen`.
- Depois de `turbo/generators` virar workspace, `gen run` continua achando o gerador da raiz.
- O job novo do CI termina em menos de 8 minutos.
- A `web` falhou na rodada completa por causa da carga, e não do recurso gerado. O passo 10 tem de confirmar com
  `pnpm crud:check` verde.
- `test:emulator` e `pnpm build` passam com o recurso gerado. Não rodei nenhum dos dois.
- As telas geradas funcionam no navegador. O protótipo só passou por lint, tipos e testes já existentes.

## 3. Comando

`package.json` da raiz:

```json
"crud": "gen run crud",
"crud:check": "node scripts/crud-check.mjs"
```

```bash
pnpm crud                          # pergunta no terminal
pnpm crud --args product.json      # respostas em arquivo
```

O gerador fica registrado em `turbo/generators/config.ts` ao lado do `init` (linha 4), então `turbo gen crud` também
funciona. A documentação cita só `pnpm crud`, porque `turbo gen` esconde a falha.

```ts
plop.setGenerator("crud", {
    description: "Generate a full organization-scoped CRUD",
    prompts: [
        {
            type: "input",
            name: "answersFile",
            message: "Answers file (leave empty to answer here):",
        },
    ],
    actions: [(answers) => runCrudAction(answers, plop.getDestBasePath())],
});
```

`runCrudAction` captura qualquer erro, imprime a mensagem em `stderr` e chama `process.exit(1)`. Não basta lançar: a
saída seria 0. Com `answersFile` vazio, as perguntas usam `@clack/prompts`, que já é dependência da raiz
(`package.json:52`). Cancelar no meio sai com 1 sem escrever.

### 3.1 Arquivo de respostas

```json
{
  "singular": "product",
  "plural": "products",
  "labels": {
    "pt-br": { "singular": "Produto", "plural": "Produtos" },
    "en": { "singular": "Product", "plural": "Products" },
    "es": { "singular": "Producto", "plural": "Productos" }
  },
  "fields": [
    {
      "name": "name", "type": "text", "required": true,
      "labels": { "pt-br": "Nome", "en": "Name", "es": "Nombre" }
    },
    {
      "name": "description", "type": "textarea",
      "labels": { "pt-br": "Descrição", "en": "Description", "es": "Descripción" }
    },
    {
      "name": "price", "type": "number", "required": true,
      "labels": { "pt-br": "Preço", "en": "Price", "es": "Precio" }
    },
    {
      "name": "releaseDate", "type": "date",
      "labels": { "pt-br": "Lançamento", "en": "Release date", "es": "Lanzamiento" }
    },
    {
      "name": "status", "type": "select", "required": true,
      "labels": { "pt-br": "Situação", "en": "Status", "es": "Estado" },
      "options": [
        { "value": "draft", "labels": { "pt-br": "Rascunho", "en": "Draft", "es": "Borrador" } },
        { "value": "onSale", "labels": { "pt-br": "À venda", "en": "On sale", "es": "En venta" } }
      ]
    },
    {
      "name": "featured", "type": "switch", "default": false,
      "labels": { "pt-br": "Destaque", "en": "Featured", "es": "Destacado" }
    }
  ]
}
```

`required` ausente vale `false`. `switch` não aceita `required`, e `default` só existe nele. Caminho relativo parte da
raiz do repositório.

### 3.2 Validações

Todas rodam antes de qualquer escrita, e o comando lista todos os problemas de uma vez.

| Item | Regra |
|---|---|
| JSON | válido e sem chave desconhecida (pega `requred`) |
| `singular`, `plural` | `^[a-z][a-zA-Z0-9]{1,39}$`, diferentes entre si. O plural é o que a pessoa informou (`category`, `categories`); no terminal, o comando sugere `singular + "s"` |
| `fields[].name` | mesmo formato, sem repetição |
| Campos | pelo menos um `text` obrigatório; o primeiro deles é o **campo principal** (coluna em destaque e nome no `aria-label`) |
| `options` | de 1 a 50, valor em camelCase, sem repetição nem depois de virar `SCREAMING_SNAKE`. O valor `__none__` não passa no formato |
| Rótulo vazio | conta como ausente |
| Rótulo do plural | diferente dos títulos de aba do painel comum no mesmo idioma: `panelTitles.test.ts` exige título único por área |

Formas derivadas de `salesOrder` / `salesOrders`:

| Forma | Onde |
|---|---|
| `salesOrder` | coleção, membro do `Client` |
| `SalesOrder` | tipos, classes, componentes |
| `salesOrders` | `queryKeys`, `paths`, dicionário, exportação |
| `sales-order` | arquivos da API e pastas do SDK (como `audit-event.repository.ts`) |
| `sales-orders` | rota da API e do painel (como `audit-events`) |
| `SALES_ORDER_NOT_FOUND`, `SALES_ORDERS_PAGE_SIZE` | código de erro e constante |

**Campo reservado:** `id`, `organizationId`, `userId`, `createdAt`, `updatedAt`, `deletedAt` e palavra reservada do
JavaScript.

**Recurso reservado, lista fixa:** palavras reservadas do JavaScript, `admin`, `api`, `index`, `config`, `constructor`,
`request`, `truncated`.

**Recurso reservado ou já usado, lido do repositório na hora:**

1. destino que já existe entre os arquivos novos da §6;
2. membro das classes `Client` e `BaseClient` (`packages/sdk/src/client/`);
3. export de `packages/sdk/src/types/**` igual a `XDTO`, `CreateXRequest`, `UpdateXRequest` ou ao enum de uma seleção;
4. pasta em `apps/api/app/(routes)`, item de `APP_ZONE_LOCALE_SEGMENTS` ou pasta em `apps/web/app/[locale]`. A última
   importa porque no arranjo `single` landing e painel dividem o endereço (`/pricing`, `/contact`);
5. chave em `queryKeys`, `COMMON_ROUTES`, `commonTranslations`, `routes.platform`, `records` da exportação ou
   `ErasureStepName`;
6. coleção usada em `super(db, "...")` de um repositório ou declarada em `firestore.indexes.json`;
7. `X_NOT_FOUND` em `apiErrors`.

Mensagem: `"product" is already in use: packages/sdk/src/client/index.ts (Client.product)`. Nenhum arquivo muda.

### 3.3 Rótulo que falta

O comando não para. Usa o identificador por extenso (`releaseDate` vira `Release date`) nos idiomas sem rótulo e lista
os caminhos no aviso final. Assim a paridade passa, e a pessoa sabe o que traduzir.

### 3.4 Aviso final

```text
Created 28 files and updated 14.

Before deploying:
  Publish the Firestore index for "product". Until then GET /products answers 503 PAGINATION_INDEX_MISSING.
    npx -y firebase-tools@latest deploy --only firestore:indexes --project <id>

Missing translations (filled with the identifier):
  es: labels.plural, fields.releaseDate

Next: pnpm turbo run lint typecheck test test:emulator
```

O bloco de traduções some quando não falta nada. O gerador não publica índice.

## 4. Mudança no core: registro dos recursos de organização

Hoje a exclusão e a exportação citam `entity` à mão (`account-erasure.ts:131,212,231`, `account-export.ts:162,184`). Se
o gerador escrevesse uma etapa em cada uma, ele também teria de editar testes: `accountErasure.test.ts` compara listas
exatas de etapas e, como `accountExportRoute.test.ts`, simula cada repositório. O registro evita isso.

### 4.1 `apps/api/(shared)/lib/organization-records.ts` (novo)

Esta forma foi compilada com zero e com um recurso.

```ts
import type { AccountDataExportDTO } from "@repo/sdk/src/types";

export type RegisteredRecords = Omit<
    AccountDataExportDTO["records"],
    "entities" | "truncated"
>;
export type RegisteredRecordKey = keyof RegisteredRecords;

type RecordSource<Items> = {
    purgeByOrganization: (organizationId: string) => Promise<number>;
    findAllByUserId: (
        userId: string,
        limit: number
    ) => Promise<{ items: Items; truncated: boolean }>;
};

/**
 * The key set follows the export contract, so a collection declared there and missing
 * here does not compile. `entity` is handled apart because it also holds records from
 * before organizations existed.
 */
const sources: {
    [Key in RegisteredRecordKey]: RecordSource<RegisteredRecords[Key]>;
} = {};

export function registeredRecordSources() {
    return Object.entries(sources).map(([key, source]) => ({
        key: key as RegisteredRecordKey,
        source: source as RecordSource<unknown[]>,
    }));
}
```

### 4.2 Exclusão e exportação

| Situação | `entity` hoje | Recurso gerado |
|---|---|---|
| Organização de que a pessoa é dona | apaga tudo, de qualquer autor, inclusive o que está em soft delete (`entity.repository.ts:151`) | igual |
| Organização de outro dono | não toca | igual |
| Registro sem `organizationId` | apaga pelo autor (`purgeUnscopedByUserId`) | não existe: o recurso nasce com organização |
| Exportação | o que a pessoa criou, em qualquer organização, inclusive excluído, até 5000 (`entity.repository.ts:160`) | igual, em `records.<plural>` |

- `account-erasure.ts`: `ErasureStepName` passa a incluir `RegisteredRecordKey`. `eraseRegisteredRecords(owned)` roda um
  `runStep` por recurso, usando `sumOver` sobre as organizações da pessoa, logo depois de `entities`. Falha em um
  recurso não impede os outros. `STEPS_AFTER_BILLING` ganha
  `...registeredRecordSources().map(({ key }) => key)` depois de `"entities"`.
- `account-export.ts`: `readRegisteredRecords(profile.id)` entra no `Promise.all`, os itens vão em `records` e
  `truncated` passa a ser verdadeiro se qualquer leitura truncou.
- O texto da tela de exportação já fala em "os seus registros"
  (`packages/internationalization/translations/apps/app/pages/common/account.ts:443`) e não muda.

### 4.3 Testes do core

- `accountErasure.test.ts`, `accountErasureStorage.emulator.test.ts` e `accountExportRoute.test.ts` recebem
  `vi.mock("@/(shared)/lib/organization-records", () => ({ registeredRecordSources: () => [] }))`. Continuam cobrindo o
  core sem depender dos recursos do fork.
- `topNavigationCommon.test.tsx:72` e `:84` comparam o menu inteiro com uma lista exata, e qualquer recurso novo os
  reprova. Troque por ordem relativa entre os itens do core: filtre `urls(routes)` pelos endereços esperados antes de
  comparar.
- **`apps/api/__tests__/organizationRecords.test.ts` (novo)** passa a cobrar o registro:
  1. todo `*.repository.ts` que declara `purgeByOrganization(` está importado em `organization-records.ts`, exceto
     `entity`, `organization-member` e `organization-invitation`, que `account-erasure.ts` chama direto;
  2. todo repositório com `listByOrganization(` tem em `firestore.indexes.json` o índice `organizationId` ASC,
     `deletedAt` ASC, `createdAt` DESC da coleção dele;
  3. com uma fonte falsa, a exclusão limpa cada organização da pessoa e não toca na de outro dono; uma fonte que falha
     não impede a próxima; cobrança recusada marca a etapa como `skipped`;
  4. com uma fonte falsa, a exportação traz a chave e propaga `truncated`.

  Os itens 3 e 4 usam `vi.mock` do registro, no mesmo molde dos testes atuais. Se dois mocks do mesmo módulo
  atrapalharem, separe em dois arquivos.

## 5. Inventário de registros

### 5.1 O gerador altera (14 arquivos)

Âncora é o nome do símbolo, nunca o item `entity`: um fork que apagou o exemplo continua podendo gerar.

| Arquivo | Onde insere | Na spec? |
|---|---|---|
| `packages/sdk/src/types/index.ts:5` | `export * from "./<recurso>"` no fim | não |
| `packages/sdk/src/client/index.ts:22,38` | import; última propriedade da classe `Client`; fim do construtor | sim |
| `packages/sdk/src/types/account/account.ts:161` | import; antes de `truncated` em `AccountDataExportDTO.records` | sim |
| `apps/api/(shared)/lib/organization-records.ts` | import; objeto `sources`. Cobre exclusão e exportação | novo |
| `firestore.indexes.json` | fim do array `indexes`, só o índice da listagem | sim |
| `apps/app/shared/lib/queryKeys.ts:50` | objeto `queryKeys`: `all`, `list`, `detail` | sim |
| `apps/app/shared/lib/pagination.ts:5` | constante de tamanho de página no fim | **não** |
| `apps/app/shared/lib/panelTitles.ts:22` | três entradas em `PANEL_PAGE_TITLES` | sim |
| `apps/app/app/[locale]/(authenticated)/(common)/paths.ts:19` | objeto devolvido por `COMMON_ROUTES` | sim |
| `apps/app/app/[locale]/(authenticated)/(common)/routes.tsx:33` | antes do último item do array em `useCommonNavRoutes` (Configurações) se ele tiver `items`, senão no fim; `FolderIcon` no import de `lucide-react`, sem repetir | sim |
| `packages/next-config/app-layout.ts:44` | array `APP_ZONE_LOCALE_SEGMENTS` | sim |
| `packages/internationalization/translations/apps/app/pages/common/index.ts:16,26,36` | import e uma chave por idioma | **não** |
| `packages/internationalization/translations/apps/app/pages/common/routes/index.ts:7,22,37` | `platform.<plural>` por idioma | **não** |
| `packages/internationalization/translations/packages/shared/utils.ts:143,381,625` | `X_NOT_FOUND` em `apiErrors` por idioma | sim |

O menu do topo e a barra lateral leem `useCommonNavRoutes`, então não precisam de registro próprio.

### 5.2 Cita `entity`, mas o recurso gerado não entra

| Onde | Por quê |
|---|---|
| `firestore.rules` | nega tudo a cliente direto; `entity` só aparece em comentário |
| `apps/api/(shared)/lib/organization-membership.ts:28` | adota registro anterior às organizações |
| `apps/api/(shared)/lib/plan-limits.ts:16`, `entity-plan.ts`, envs `ENTITY_*` | limite, plano e créditos ficam fora |
| `apps/api/(shared)/lib/entity-photo.ts`, prefixo no Storage | sem foto, não há arquivo a apagar |
| `apps/api/proxy.ts:88` | a lista estrita é de rotas sensíveis por igualdade; `entities` não está nela e vale o limite geral |
| `audit-recorder` | os handlers de `entity` não registram auditoria |
| Sair da equipe ou trocar o dono | não apaga registro; `purgeByOrganization` só é chamado na exclusão de conta |
| `apps/api/scripts/seed-emulator.mjs:16` | dado de exemplo; o fork cria o dele |
| `apps/api/scripts/backfill-instants.mjs` | migração de documento antigo, sem equivalente em coleção nova |
| Índices de `enabled` e `type`, `entities/summary`, home e gráfico | resumo próprio do exemplo |
| `entities/usage`, `useEntityUsage` | só serve ao limite por plano |
| `account.ts:432`, motivo `entityCreate` | extrato de créditos |
| `apps/api/__tests__/firestoreIndexes.test.ts` | fixa os índices do core; o novo é cobrado pela §4.3 |
| `apps/e2e/tests/entityCrud.spec.ts`, `showcase/shots.ts` | suíte do exemplo; E2E por recurso fica fora |
| Texto da landing em `web/pages/home/home.ts` | maquete de marketing |
| `docs/ROPA.md` §15, `docs/SECURITY.md:34` | documentos que o fork preenche com o domínio dele |

## 6. Arquivos gerados

Cada template é uma função TypeScript que recebe o recurso e devolve `{ path, content }`. O caso `product` prototipado
tinha 24 arquivos; com os quatro testes, são 28.

| Grupo | Arquivos |
|---|---|
| SDK (3) | `types/<r>/<r>.ts`, `types/<r>/index.ts`, `actions/<r>/action.ts` (`list`, `findById`, `create`, `update`, `restore`, `delete`) |
| API (6) | mapper, repository, schema, `<rs>/route.ts`, `<rs>/[id]/route.ts`, `<rs>/[id]/restore/route.ts` |
| Painel (14) | `XFormFields`, `useXCrud`, `useFindXById`, `useListXs`, `xFormSchema`; `(home)`: `page`, `loading`, `XsListClient`; `create`: `page`, `layout`, `loading`; `edit/[id]`: `page`, `loading`, `EditXClient` |
| i18n (1) | `pages/common/<rs>.ts` |
| Testes (4) | `apps/api/__tests__/<rs>Route.test.ts`, `<r>Schema.test.ts`; `apps/app/__tests__/<r>FormSchema.test.ts`, `useXCrud.test.tsx` |

### 6.1 O que muda em relação a `entity`

- **Rotas:** tire `withPhotoUrl*`, `normalizePhotoReference`, `isAttachablePhoto`, `ENTITY_PHOTO_INVALID`,
  `chargeCredits`, `resolvePlanLimit`, `PLAN_LIMIT_REACHED` e a opção `{ plan }` (`entities/route.ts:79-134`,
  `[id]/route.ts:65-104`). O `POST` vai direto a `repository.create`. Mantenha `PAGINATION_CURSOR_INVALID` e
  `PAGINATION_INDEX_MISSING`.
- **`restore`:** mesmo escopo; já ativo responde 200 sem escrever; senão chama `repository.restore(id)`.
- **Repositório:** ficam `inOrganization`, `findInOrganization`, `findInOrganizationIncludingDeleted`,
  `listByOrganization`, `purgeByOrganization` e `findAllByUserId`. Saem `LEGACY_CLAIM_MAX_RECORDS`, `isUnscoped`,
  `claimUnscopedByUserId`, `purgeUnscopedByUserId`, os métodos `*WithinLimit` e o resumo. Mantenha a recusa explícita de
  `organizationId` vazio (`entity.repository.ts:56`).
- **Telas:** saem `HookFormImageUpload`, `useFileUpload`, `RecordAvatar`, `PlanGate`, `useEntityUsage` e as seções fixas
  do formulário. Ficam `useUnsavedChangesGuard`, `ImpersonationReadOnlyNotice`, `Footer` dentro do `<form>` e o prefetch
  condicionado a `isImpersonating()`.
- **`useXCrud`:** sem `summary`, `usage` e `payments.credits`. A exclusão oferece "Desfazer" (`useEntityCrud.tsx:232`).
- **Comentários:** só os dois que explicam regra (escopo e soft delete no expurgo). Nada sobre o gerador.

Um teste do gerador procura nos arquivos gerados `entit`, `photo`, `genre`, `birthdate`, `credit`, `PlanGate`,
`planLimit` e `unscoped`, sem diferenciar maiúsculas. Nenhum pode aparecer.

### 6.2 API gerada

| Rota | Guard | Sucesso | Erros |
|---|---|---|---|
| `GET /products` | `requireOrganizationApi` | 200 `{ data: { items, nextCursor } }` | 400 `PAGINATION_CURSOR_INVALID`, 503 `PAGINATION_INDEX_MISSING` |
| `POST /products` | idem | 201 `{ data }` | 400 `VALIDATION_FAILED` |
| `GET /products/:id` | idem | 200 `{ data }` | 404 `PRODUCT_NOT_FOUND` |
| `PUT /products/:id` | idem | 200 `{ data: { id } }` | 400, 404 |
| `DELETE /products/:id` | idem | 204 | 404 |
| `POST /products/:id/restore` | idem | 200 `{ data: { id } }` | 404 |

Escrita sob personificação responde 403 `AUTH_REQUEST_IMPERSONATION_READ_ONLY`, pelo guard. Documento gravado:
`organizationId`, `userId`, os campos, `createdAt`, `updatedAt` e `deletedAt: null`.

```json
{ "name": "Caneca", "price": 39.9, "status": "draft", "releaseDate": null, "featured": false }
```

### 6.3 Tipos de campo

`?` marca o que muda quando o campo é opcional. Opcional vazio é gravado como `null`.

| Tipo | DTO | Zod da API | Mapper | Formulário (valor e schema) | Componente | Coluna |
|---|---|---|---|---|---|---|
| `text` | `string`, `?: string \| null` | `z.string().trim().min(1).max(255)`; `?` sem `min`, `.nullable().optional()` | `String(x ?? "")`; `? stringIfExists(x)` | string; `trim().min(1, required).max(255, textMax)` | `HookFormInput` | texto; o principal em `font-medium` |
| `textarea` | igual a `text` | igual, `max(10_000)` | igual | igual, `longTextMax` | `HookFormTextarea`, duas colunas | não vira coluna; entra na busca |
| `number` | `number`, `? \| null` | `z.number()`; `? .nullable().optional()` | `typeof x === "number" ? x : null`; obrigatório cai em `0` | string; `refine` com `Number.isFinite(Number(v))`, converte no envio | `HookFormInput type="number" step="any" inputMode="decimal"` | à direita, `Intl.NumberFormat` |
| `date` | `string` `AAAA-MM-DD`, `? \| null` | `z.iso.date()`; `? .nullable().optional()` | igual a `text` | string; vazia ou `z.iso.date()` | `HookFormDateInput` | `Intl.DateTimeFormat` com `timeZone: "UTC"`, para não trocar o dia |
| `select` | enum `XStatus`, `? \| null` | `z.enum(XStatus)`; `? .nullable().optional()` | cast, como em `entity`; `? ?? null` | enum; opcional usa a sentinela `"__none__"`, que vira `null` | `HookFormSelect searchable={false}`; o opcional ganha "Não informar" | `Badge` com o rótulo |
| `switch` | `boolean` | `z.boolean().optional()` | `Boolean(x ?? <default>)` | boolean | `HookFormSwitch` | `Switch` com atualização otimista |

- `createSchema = z.object(campos)`. `updateSchema = z.object(campos).partial()` com o `refine` que recusa corpo vazio.
- O nome do enum é recurso mais campo: `ProductStatus`. Declare com o `biome-ignore-all lint/style/noEnum` de
  `entity.ts:1`.
- Conversões ficam em `xFormSchema.ts`: `xFormDefaults`, `toXFormValues(dto)` e `toXRequest(values)`. Seleção obrigatória
  começa na primeira opção, como `entity`.
- `toggleXMutation.mutate({ id, patch })` serve a todos os campos `switch`. Usa `setQueryData` na lista e no detalhe,
  desfaz no erro e não invalida consulta. Sem campo `switch`, a mutation não é gerada.
- A tabela usa `searchFields` com os campos `text` e `textarea`. A busca filtra só o que já foi carregado, como em
  `entity`.

### 6.4 Traduções

`fields.<campo>`, `options.<campo>.<valor>`, `list.{searchPlaceholder, empty, columns.{createdAt, actions}}`,
`form.{save, createdAt, unset, validation.{required, textMax, longTextMax, numberInvalid, dateInvalid}}` e
`messages.{created, updated, deleted, restored, undo, loadError}`. Só entram as chaves que os campos usam.

As frases evitam gênero, que o comando não conhece: "Criar produto" em vez de "Novo produto", "Registro criado." em vez
de "Produto criado.". Para `X_NOT_FOUND`: "Produto: registro não encontrado." No meio da frase, a primeira letra do
rótulo vai para minúscula, exceto quando a segunda também é maiúscula (`CNPJ`).

## 7. Mecanismo de inserção

AST do TypeScript, que já é dependência da raiz (`package.json`, `typescript`), só para achar a posição. O texto é
cortado nesse ponto e o resto do arquivo fica como estava.

- Âncora por comentário poria 14 marcas no código, contra `.claude/rules/code-comments.md`, e some na primeira limpeza.
- Regex quebra com reformatação e não distingue objetos aninhados, como os três idiomas do mesmo arquivo.

Funções de `insert.ts`: `findVariable(sf, nome)`, `dig(objeto, caminho)`, `returnedValue(função)`, `appendTo(lista)`,
`addImport(sf, texto)`. O `firestore.indexes.json` passa por `ts.parseJsonText` e usa as mesmas. Antes de procurar,
remova `as const`, `satisfies` e parênteses. `returnedValue` não entra em funções aninhadas.

Âncora ausente vira erro com arquivo e símbolo:
`apps/app/shared/lib/queryKeys.ts: const queryKeys not found. Nothing was written.`

### 7.1 Tudo ou nada

1. Ler e validar as respostas (§3.2).
2. Ler os 14 arquivos e montar um `Map<caminho, conteúdo>` com alterados e novos.
3. Passar cada conteúdo por `node_modules/.bin/biome check --write --stdin-file-path=<caminho>`. Saída diferente de 0
   ou vazia é erro. Isto formata; lint é papel dos gates.
4. Analisar o resultado com o TypeScript e recusar se houver `parseDiagnostics`.
5. Só então escrever: novos com a flag `wx`, depois os alterados.
6. Se a escrita falhar, apagar os novos e as pastas criadas e devolver os alterados ao conteúdo guardado em memória.

## 8. Arquivos do gerador

```
turbo/generators/
  config.ts                 registra "crud" ao lado de "init"
  package.json              name @repo/generators, private, type commonjs, scripts test e typecheck
  tsconfig.json, vitest.config.mts   nos moldes de packages/next-config
  crud/
    runCrud.ts              orquestra: respostas, plano, escrita, aviso
    answers.ts              leitura, validação e tipos
    prompts.ts              perguntas com @clack/prompts
    names.ts                formas do nome e reservados
    usedNames.ts            nomes em uso no repositório
    insert.ts               funções da §7
    registrations.ts        as 14 inserções
    writePlan.ts            formata, confere, escreve e desfaz
    templates/{sdk,api,app,i18n,tests}.ts
    fixtures/{product,category}.json
  __tests__/*.test.ts
scripts/crud-check.mjs
```

`pnpm-workspace.yaml` ganha `"turbo/generators"`, e o lockfile, `turbo/generators: {}`. Com isso `pnpm turbo run
typecheck test` cobre o gerador, no CI e no terminal. Isso importa porque o `ts-node` não confere tipos.
`runCrud(root, answers)` recebe a raiz por parâmetro para o teste rodar numa pasta temporária.

## 9. CI

Job novo `generator` em `.github/workflows/ci.yml`, com `needs: changes`, a mesma condição do `coverage` e
`timeout-minutes: 15`. Passos: checkout, pnpm, Node, `pnpm install --frozen-lockfile`, `pnpm crud:check`. Copie os SHAs
das actions já usadas. Não precisa de Java.

`scripts/crud-check.mjs`, igual no terminal e no CI:

1. cria uma pasta com `mkdtemp` em `os.tmpdir()` e copia para ela
   `git ls-files --cached --others --exclude-standard`, pulando arquivo apagado do disco;
2. roda `pnpm install --frozen-lockfile --prefer-offline` na cópia;
3. gera `product` (todos os tipos, obrigatórios e opcionais) e `category` (só um texto, plural irregular). O segundo
   prova que um recurso entra depois do outro e que os templates não deixam sobra quando falta um tipo;
4. roda `pnpm turbo run lint typecheck test`;
5. repete `product`: tem de sair com 1 sem mudar o hash de nenhum arquivo;
6. apaga a cópia no `finally` e sai com o código do primeiro erro.

O worktree da pessoa não muda, então `git status` continua fiel. `test:emulator` fica fora porque o recurso gerado não
tem teste de emulador e o `verify` já roda a suíte do core. O `verify` não ganha passo: já usa 7 dos 15 minutos.

## 10. Skill e documentação

| Arquivo | Mudança |
|---|---|
| `.claude/skills/new-crud/SKILL.md` | passo 0 monta o JSON com a pessoa; passo 1 vira `pnpm crud --args <arquivo>` para recurso de organização. O roteiro manual fica para recurso da pessoa ou de admin e para o que vier depois. O mapa cita o registro da §4 |
| `CLAUDE.md` | `pnpm crud` e `pnpm crud:check` em "Comandos essenciais"; linha da skill |
| `AGENTS.md` | recurso de organização novo começa por `pnpm crud` e entra em `organization-records.ts` |
| `README.md:430` | seção "CRUD de referência": o comando |
| `docs/FORKING.md:697` | comando, índice a publicar e registro no ROPA |
| `docs/ARCHITECTURE.md:97` | registro dos recursos de organização |
| `docs/SETUP.md:186-201` | "sete jobs" e a linha do `generator` |
| `docs/AI-WORKFLOW.md:64` | a skill usa o gerador |
| `docs/review-checklist.md:21` | linha do job `generator`; em `apps/api`, conferir o registro |
| `docs/PRE-PRODUCTION.md` §1 | todo recurso gerado traz um índice a publicar no fork |

`CHANGELOG.md`, a spec e o `BACKLOG.md` são do fechamento da spec.

## 11. Ordem de implementação

| Passo | O que fazer | Como conferir | Corte |
|---|---|---|---|
| 1 | Registro da §4, exclusão, exportação e testes da `api` | `pnpm --filter api typecheck` e `test` | registra na exportação e na exclusão |
| 2 | Ordem relativa em `topNavigationCommon.test.tsx` | `pnpm --filter app test` | passa nos gates sem edição |
| 3 | Workspace `turbo/generators`, scripts da raiz, lockfile | `pnpm install --frozen-lockfile`; `pnpm exec gen run init` ainda abre | comando |
| 4 | `names.ts`, `answers.ts`, `usedNames.ts` com testes | `pnpm --filter @repo/generators test` | recusa reservado ou usado; tipos de campo |
| 5 | `insert.ts`, `registrations.ts` com testes contra os arquivos reais | idem | registra em SDK, rotas, listas, índices, i18n |
| 6 | Templates de SDK e API com os dois testes | gerar numa cópia; `typecheck` e `test` da `api` | contrato, rotas, validação; ligado à organização |
| 7 | Templates de i18n e painel com os dois testes | gerar numa cópia; `typecheck` e `test` da `app` e da i18n | telas; chaves nos três idiomas |
| 8 | `writePlan.ts`, `runCrud.ts`, aviso final, `config.ts` | testes de recusa, âncora ausente e falha na escrita | sem alterar arquivo |
| 9 | `prompts.ts` | `pnpm crud` num terminal, numa cópia | pergunta nome, plural e campos |
| 10 | `crud-check.mjs` e job do CI | `pnpm crud:check` sai com 0; `git status` igual antes e depois | passa nos gates sem edição |
| 11 | Skill e documentação | links e comandos conferidos | aviso do índice |
| 12 | Gates do repositório | `pnpm turbo run lint typecheck test test:emulator` | todos |

Commits por projeto: `api`, `app`, gerador e workspace, `ci`, `claude`, `docs`. A `api` vem primeiro porque o gerador
insere no arquivo dela. O SDK do core não muda.

| Sinal de pronto da spec | Passo que cumpre |
|---|---|
| Um comando cria `product` e os gates passam | 6 a 8, provado no 10 |
| Listar, criar, editar e excluir no painel, nos três idiomas | 7, medido no `/test` |
| Exclusão de conta remove o da organização própria e mantém o de outro dono | 1 e 6 |
| Exportação traz o que a pessoa criou | 1 e 6 |
| Rodar de novo não muda arquivo | 4 e 8, provado no 10 |

## 12. Testes do gerador

Todos com Vitest, em pasta temporária com cópia dos 14 arquivos e do que `usedNames.ts` lê.

- **Nomes:** `salesOrder` em todas as formas; `category`/`categories`; recusa de `Product`, `sales-order`, `2x`, `class`,
  plural igual ao singular.
- **Respostas:** exemplo da §3.1 aceito; JSON inválido, chave desconhecida, tipo inexistente, sem texto obrigatório,
  `select` sem opções, opção repetida, `required` em `switch`, campo `id`, `createdAt` e `organizationId`.
- **Nome usado:** `entity`, `user`, `file`, plural `pricing` (landing) e `organization`.
- **Inserções:** cada uma contra o arquivo real; de novo sem o slice `entity`; dois recursos seguidos sem repetir
  `FolderIcon`.
- **Âncora ausente:** renomear `queryKeys`: erro com arquivo e símbolo, nenhum hash muda.
- **Repetição:** segunda execução recusa e nenhum hash muda.
- **Falha na escrita:** erro forçado no meio: a pasta volta ao estado inicial.
- **Vazamento:** termos da §6.1 ausentes.
- **Aviso:** índice sempre; traduções só quando faltam.

Testes que o recurso recebe: a rota grava organização e autor, responde 400, lista pela organização, responde 503 sem
índice, 404 para outra organização em `GET`, `PUT`, `DELETE` e `restore`, e 403 sob personificação; o schema e o mapper
por campo; a conversão do formulário; o hook com atualização otimista, retorno no erro e "Desfazer".

## 13. O que o `/test` percorre

Numa cópia descartável, gere `product` pelo arquivo da §3.1 e suba emuladores, `api` e `app`.

- Lista vazia, criar com e sem opcionais, enviar inválido, editar, alternar na lista, excluir, desfazer, recarregar.
- Claro, escuro e celular; três idiomas; `/impeccable audit` nas três telas geradas.
- Admin personificando: leitura liberada, escrita desabilitada.
- Duas contas: abrir o registro da outra tem de dar 404.
- Exportar e excluir a conta: conferir o arquivo e a coleção no emulador, inclusive o registro criado na organização de
  outro dono.
- Data `2026-01-01` com o fuso em São Paulo: a lista mostra o mesmo dia.
- `pnpm crud` respondendo às perguntas e cancelando no meio.

Não dá para observar sem projeto real: a recusa por índice não publicado, porque o emulador atende a consulta de
qualquer forma. O teste da rota cobre a tradução para 503. As telas seguem `docs/DESIGN.md` por repetir a composição de
`entity`; nada anima além do que os componentes já fazem, e não há direção visual nova a decidir.

# Critérios de Aceite (Checklist)

- [ ] **Gerar pelo arquivo de respostas**
  `pnpm crud --args product.json` cria 28 arquivos, altera 14 e sai com 0. O aviso final cita o índice de `product` e
  `PAGINATION_INDEX_MISSING`.

- [ ] **Gerar pelas perguntas**
  `pnpm crud` pergunta nome, plural, campos e rótulos, e produz o mesmo resultado do arquivo equivalente. Cancelar em
  qualquer pergunta sai com código diferente de 0 e não altera arquivo.

- [ ] **Código gerado passa nos gates sem edição**
  Num clone limpo, `pnpm turbo run lint typecheck test test:emulator` passa depois da geração. Vale para `product`, com
  todos os tipos, e para `category`, com um só campo e plural irregular.

- [ ] **Nome reservado ou já usado é recusado**
  `entity`, `user`, `class` e plural `pricing` saem com 1 e dizem onde o nome está em uso. `git status` fica igual ao de
  antes.

- [ ] **Campo inválido é recusado**
  `id`, `createdAt`, `organizationId`, nome repetido, seleção sem opções e ausência de texto obrigatório saem com 1. A
  mensagem lista todos os problemas de uma vez, e nada é escrito.

- [ ] **Rodar de novo com o mesmo nome**
  A segunda execução sai com 1. O hash de todos os arquivos é idêntico, inclusive nos editados depois da geração.

- [ ] **Âncora ausente**
  Com um símbolo esperado renomeado, o comando sai com 1 e cita arquivo e símbolo. Nenhum arquivo novo existe e nenhum
  dos outros 13 mudou.

- [ ] **Falha durante a escrita**
  Um erro de disco no meio desfaz tudo: os novos somem e os alterados voltam ao conteúdo anterior. O código de saída é
  1.

- [ ] **Rótulo faltando**
  Sem rótulos em espanhol, a geração termina com 0 e a tela mostra o identificador por extenso. O aviso lista cada
  caminho que falta, e o teste de paridade passa.

- [ ] **CRUD no painel**
  A pessoa lista, cria, edita, alterna e exclui um `product`, com os textos nos três idiomas. O item aparece no menu
  antes de Configurações. Duplo clique em Salvar cria um registro só.

- [ ] **Validação do formulário e da API**
  Texto vazio ou só com espaços, 256 caracteres, data inválida e opção inexistente são recusados na tela com mensagem
  traduzida. A API responde 400 `VALIDATION_FAILED` aos mesmos casos e a `PUT` com corpo vazio. Opcional vazio é gravado
  como `null`, e `0` é número válido.

- [ ] **Desfazer exclusão**
  O aviso de exclusão oferece "Desfazer". Usá-lo devolve o registro à lista; `restore` de registro ativo responde 200 e
  o de outra organização responde 404.

- [ ] **Escopo da organização**
  Registro de outra organização responde 404 `PRODUCT_NOT_FOUND` em `GET`, `PUT`, `DELETE` e `restore`, inclusive com o
  id trocado na URL. Um membro edita o que outro membro criou. Sem login, 401.

- [ ] **Personificação**
  O admin personificando vê os registros da pessoa. Criar, alternar e excluir ficam desabilitados na tela, e a API
  responde 403 `AUTH_REQUEST_IMPERSONATION_READ_ONLY`.

- [ ] **Exclusão de conta do dono**
  Todos os `product` das organizações da pessoa somem do Firestore, inclusive os excluídos e os criados por outros. O
  que ela criou na organização de outro dono continua lá.

- [ ] **Exportação da conta**
  `records.products` traz o que a pessoa criou em qualquer organização, inclusive o excluído. Acima de 5000,
  `records.truncated` é verdadeiro.

- [ ] **Esquecer o registro reprova**
  Tirar `products` de `organization-records.ts` reprova o `typecheck` e o `organizationRecords.test.ts`. Tirar o índice
  de `firestore.indexes.json` reprova o mesmo teste.

- [ ] **Nada do exemplo vaza**
  Os arquivos gerados não citam `entity`, foto, créditos nem plano. Gerar num fork sem o slice `entity` também funciona.

- [ ] **CI confere o gerador**
  O job `generator` gera, roda os gates e descarta em menos de 15 minutos. `pnpm crud:check` faz o mesmo no terminal e
  deixa `git status` igual.

- [ ] **Core sem recurso gerado continua igual**
  Com o registro vazio, a exclusão relata as mesmas 11 etapas e a exportação tem o mesmo formato. Nenhum teste do core
  muda de resultado.

## 14. Riscos

| Risco | Resposta |
|---|---|
| Template envelhece quando `entity` muda | o job `generator` pega quebra de tipo, lint e teste. Melhoria nova em `entity` que não quebra nada continua pedindo cópia manual |
| Fork muda a estrutura de um dos 14 arquivos | erro claro, sem escrita |
| Alguém usa `turbo gen crud` num script | a saída é sempre 0; a documentação cita só `pnpm crud` |
| Atualização do `@turbo/gen` muda o código de saída | `crud:check` exige saída 1 na repetição |
| `crud:check` falha de vez em quando sob carga, como a `web` na medição | não aumentar tempo limite às cegas: guardar a saída completa da tarefa que falhou e achar a causa no passo 10 |
| Fork sem `entity` | o registro e as âncoras não dependem dele, mas `RegisteredRecords` exclui a chave `entities`: ao remover o exemplo, a pessoa ajusta `organization-records.ts` junto da exclusão e da exportação |
| Mais de 4 itens no menu do topo | `splitTopNavItems` já manda o excesso para "Mais" |

**Pendência de infra no core:** nenhuma.

**Pendência de infra no fork, por recurso gerado:** publicar o índice antes de subir a API.

**Fora desta spec:** o job `audit` está vermelho em `main` (execução 51245296685) por aviso de severidade alta em
`domutils`, via `apps/email`. A PR desta spec vai herdar a falha.

## 15. Decisões tomadas sem confirmação

| # | Adotado | Descartado | Motivo | Regra | Produto? |
|---|---|---|---|---|---|
| D1 | Estender o `turbo gen`, chamado por `pnpm crud` (`gen run crud`) | `turbo gen crud` como comando oficial; script próprio | `turbo gen` sai com 0 mesmo na falha, e o CI não perceberia | `spec` | sim, nome do comando |
| D2 | Inserir por AST do TypeScript | âncora em comentário; regex | já instalado, respeita a regra de comentários, não depende de `entity` | `policy` | não |
| D3 | Registro `organization-records.ts` no core | gerar etapa em `account-erasure.ts` e `account-export.ts` | sem ele o gerador teria de editar três testes. Desvia do "nenhum no core" da spec | `policy` (corrigir na raiz) | não |
| D4 | `turbo/generators` vira workspace | rodar os testes fora do Turborepo | entra em `typecheck` e `test` sem mudar a linha do CI | `repo_pattern` | não |
| D5 | Job `generator` separado, em cópia temporária | passo no `verify` | não consome o teto do `verify` nem suja o worktree | `least_impact` | não |
| D6 | Templates em funções TypeScript | Handlebars, como no `init` | os campos variam por tipo e obrigatoriedade; função é conferida pelo `tsc` | `least_impact` | não |
| D7 | Rótulo ausente usa o identificador e gera aviso | recusar | é a recomendação da spec | `spec` | sim |
| D8 | Só recurso de organização | opção de recurso da pessoa | recomendação da spec | `spec` | sim |
| D9 | Exclusão com "Desfazer" | exclusão simples | recomendação da spec | `spec` | sim |
| D10 | Textos sem gênero ("Criar produto", "Registro criado.") | perguntar o gênero do rótulo | menos uma pergunta, e a frase fica certa em pt-br e es | `least_impact` | sim |
| D11 | Pelo menos um texto obrigatório, que vira o campo principal | aceitar recurso sem texto | a lista e o `aria-label` precisam de um nome | `repo_pattern` | sim |
| D12 | Todo campo `switch` alterna na lista | só o campo `enabled` | uma regra só, sem nome especial | `least_impact` | sim |
| D13 | Item do menu com `FolderIcon`, antes de Configurações | perguntar o ícone | trocar depois é uma linha | `least_impact` | sim |
| D14 | Longo não vira coluna; os demais viram | escolher colunas nas respostas | a pessoa edita a lista depois | `least_impact` | sim |

## 16. Perguntas em aberto

Nenhuma.

Referências não lidas: as quatro páginas de mercado citadas na spec. Elas sustentam a decisão de construir, que já está
tomada.
