# Plano: índice que falta no Firestore quebra o teste, não a produção

- **Spec:** `specs/features/firestore-index-coverage.md`
- **Branch:** `feat/firestore-index-coverage`
- **Escrito contra:** `origin/main` em `8b8b0616`, 26 commits à frente da base da branch. Todas as linhas citadas são
  de lá. O `/develop` começa pelo merge de `origin/main`.
- **Camadas:** só `apps/api/__tests__` e documentação. SDK, rotas, app, web, i18n, env e autorização: N/A.

## 1. Resumo

Um teste da suíte sem Java usa o cliente real do `firebase-admin` com o transporte trocado por um dublê. Ele chama
todos os métodos públicos de todos os repositórios, lê a consulta que iria para o servidor, deduz o índice e compara com
`firestore.indexes.json`. Ninguém cadastra repositório nem método. Só entram à mão as combinações de filtro opcional.

O protótipo, montado fora do repositório, mediu:

- 82 de 82 pontos de consulta exercitados, em 1 a 3 s com a máquina livre;
- 15 de 15 índices declarados em uso;
- remover cada um dos 15 faz o teste falhar com o nome do método;
- duas consultas sem índice próprio, as duas só de igualdades (§3).

## 2. Escopo

Dentro: os sete itens do corte da spec.

Fora:

- publicar índices ou comparar com um projeto real;
- mudar consulta ou código de produção;
- declarar índice novo em `firestore.indexes.json`;
- os scripts `apps/api/scripts/*.mjs`. As consultas deles usam ordem por id ou uma igualdade só
  (`backfill-audit-levels.mjs:72`, `backfill-search-terms.mjs:94`, `create-dev-admin.mjs:91`), atendidas pelo índice
  automático;
- o caso de `organizationRecords.test.ts` que exige o índice da listagem por organização. Fica redundante, mas protege
  outra coisa (o registro de recursos) e não é a lista manual que a spec manda tirar.

## 3. Consulta x índice em `origin/main`

As 82 chamadas de `where` e `orderBy` da API estão todas em `apps/api/(shared)/repositories/`. Nenhuma rota, guard ou
lib monta consulta; `readiness.ts:22` lê um documento por id. Não há `collectionGroup`, `Filter.or` nem busca vetorial.

A varredura encontrou 17 formas que pedem índice composto:

| Coleção | Campos exigidos | Quem consulta | Índice declarado |
|---------|-----------------|---------------|------------------|
| `job` | `status`, `createdAt` desc | `listFailedPage` | sim |
| `creditEntry` | `userId`, `createdAt` desc | `listPageByUserId` | sim (fora da lista manual) |
| `entity` | `organizationId`, `deletedAt`, `createdAt` desc | `listByOrganization` | sim |
| `entity` | `organizationId`, `deletedAt`, `searchTerms` contains, `createdAt` desc | `searchInOrganization` | sim |
| `entity` | `organizationId`, `deletedAt`, `enabled` | `summaryByOrganization` | sim |
| `entity` | `organizationId`, `deletedAt`, `type` | `summaryByOrganization` | sim |
| `entity` | `organizationId`, `deletedAt` | contagem de ativos: `countActiveInOrganization`, limite do plano em criar, importar e restaurar, total do resumo | **não: exceção 1** |
| `user` | `reference_id`, `deletedAt` | `findByReferenceId` | sim |
| `user` | `deletedAt`, `type` | `summary` | sim |
| `user` | `deletedAt`, `lastAccessAt` | `activitySummary`, `listReengagementCandidates` | sim |
| `auditEvent` | `involvedUserIds` contains, `createdAt` desc | `listPage` com pessoa, com ou sem período | sim |
| `auditEvent` | `level`, `createdAt` desc | `listPage` com nível, com ou sem período | sim |
| `auditEvent` | `involvedUserIds` contains, `level`, `createdAt` desc | `listPage` com pessoa e nível | sim |
| `auditEvent` | `involvedUserIds` contains, `createdAt` (igualdade) | `listPageForInvolvedUser`, busca da âncora (`audit-event.repository.ts:265-269`) | **não: exceção 2** |
| `notification` | `userId`, `createdAt` desc | `listByUserId` | sim |
| `notification` | `userId`, `readAt` | `countUnreadByUserId`, `markAllReadByUserId` | sim |
| `feedback` | `status`, `createdAt` desc | `listPage` com situação | sim |

O resto usa índice automático de campo único. As quatro coleções com `expiresAt` sem índice simples não são consultadas
por esse campo; `job.expiresAt` é, e não está na lista de exceções do arquivo.

### Achado: a segunda página da atividade da conta

A spec previa só a exceção de `entity`. A segunda apareceu agora. Ao pedir a próxima página, `listPageForInvolvedUser`
procura a âncora por `involvedUserIds array-contains` + `createdAt ==`, sem ordenação. A ordem implícita é `__name__`
crescente. O índice declarado termina em `createdAt` desc, portanto em `__name__` desc, e a regra estrita não o aceita.

Não dá para dizer, sem um projeto real, se o Firestore atende essa consulta. O plano da entrega que a criou afirmou que
o índice existente serviria, sem medição, e o emulador aceita qualquer consulta. Se o Firestore recusar, a rota responde
503 `PAGINATION_INDEX_MISSING` na segunda página (`account/activity/route.ts:61`).

O plano declara a exceção com esse motivo por escrito e deixa a conferência como pendência de infraestrutura. Declarar
um índice novo mudaria o que todo fork publica e está fora do impacto previsto na spec.

## 4. Como registrar as consultas

### 4.1 Alternativas medidas

| | Pontos exercitados | Índices exercitados | Tempo | Java |
|---|---|---|---|---|
| (a) gravador na suíte unitária | 0 de 82 (244 arquivos, 3.481 testes) | 0 de 15 | suíte inteira | não |
| (a) gravador na suíte do emulador | 48 de 82 (29 arquivos, 566 testes) | 10 de 15 | 4 min | 21 |
| (b) cliente real sem rede, só varredura automática | 74 de 82 | - | cerca de 1 s | não |
| (b) varredura e casos com filtro opcional | **82 de 82** | **15 de 15** | 1 a 3 s | não |

**Escolha: (b), com varredura automática.** A suíte unitária não gera nenhuma consulta pelo cliente real, porque cada
arquivo tem o seu dublê. O gravador global só veria o emulador, que deixa de fora `user (deletedAt, type)`,
`auditEvent` por `level` (dois), `notification (userId, createdAt)` e `feedback`. Ele também exigiria um artefato em
disco escrito por uma task com cache (`test`) e lido por outra sem cache (`test:emulator`).

(c) Um guard no `setupFiles` do emulador, que recusasse a consulta sem índice na hora, foi descartado nesta entrega. Ele
não daria relatório completo e repetiria a cobertura da varredura. Serve como complemento futuro.

### 4.2 Funcionamento

1. `vi.mock("@repo/auth/server")` devolve um `Firestore` real apontado para `127.0.0.1:1`. O `@/(shared)/infra/database`
   continua o de produção. `getAuthInstance` lança erro.
2. A sonda troca `requestStream` e `request` da instância. Leitura e consulta recebem resposta pronta; gravação recebe
   um commit vazio. A consulta é lida do pedido `runQuery` ou `runAggregationQuery`, no formato `StructuredQuery` do
   protocolo. `get`, `count().get()` e `tx.get` passam todos por ali.
3. O TypeScript (já é `devDependency` da API) lê os fontes de `(shared)/` e `app/` e lista cada chamada de `where` e
   `orderBy` com arquivo, linha e coluna, e cada método público com os tipos dos parâmetros.
4. A varredura importa todos os arquivos da pasta `repositories`, pega as instâncias que herdam de `BaseRepository` e
   chama cada método duas vezes: com o banco vazio e com documentos presentes. Os argumentos saem do tipo escrito:
   `string`, `number`, `Date`, `PageRequest`, objeto literal, lista. Tipo desconhecido vira `{}`; o valor não muda a
   forma da consulta.
5. Erro lançado pelo método é ignorado de propósito. Quem mede é o ponto de consulta: só conta como exercitado se uma
   consulta com aquele campo saiu na mesma chamada. Método que falha antes de consultar aparece no relatório.
6. Os casos explícitos cobrem o que a varredura não alcança (§6.3).

O que falta aparece sozinho, porque a lista esperada vem do código-fonte. **Limite conhecido:** a medida é por ponto, não
por combinação. Dois filtros opcionais novos, cada um exercitado sozinho, não denunciam que faltou testá-los juntos. O
aviso de índice sem uso cobre parte disso. O comentário da lista de casos deve dizer que filtro opcional entra em todas
as combinações.

### 4.3 Provas do protótipo

| Prova | Resultado |
|-------|-----------|
| Rede de saída bloqueada pelo sistema (`sandbox-exec`) | passa, 82 de 82 |
| Remover cada um dos 15 índices, um por vez | 15 falhas, cada uma com o método certo |
| `pnpm crud` com `product.json`, sem tocar no teste | 85 de 85 pontos; recurso coberto |
| Mesmo recurso sem o índice | falha com `productRepository.listByOrganization` |
| Método novo com filtro e paginação, sem índice e sem cadastro | falha com o método e o índice |
| Método que recebe função e quebra antes de consultar | aparece como não exercitado, com `arquivo:linha` |
| Cliente sem `requestStream` | falha na hora, dizendo o motivo |
| Cliente que deixa de usar `requestStream` | a consulta canário não chega e o teste falha em segundos |
| Turbo com cache | o segundo `turbo run test` repete os avisos do log |
| Mudar `firestore.indexes.json` | o hash de `api#test` muda, porque o arquivo já está nos `inputs` de `apps/api/turbo.json` |

Com a máquina muito carregada (load acima de 60) o teste levou até 16 s. Ele precisa de limite próprio de 60 s, acima
dos 20 s da suíte.

### 4.4 Dependência de internos do SDK

São duas funções marcadas `@private` em `@google-cloud/firestore` 7.11.6 (`index.js`): `requestStream` e `request`. O
formato lido é público (protocolo do Firestore). Ler `_queryOptions` ou `toProto()` prenderia o teste a mais estrutura
interna. A sonda verifica se as duas funções existem e roda uma consulta canário antes de tudo; se o SDK mudar, o teste
fica vermelho e nunca passa com zero consulta.

`Query.prototype.where` e `orderBy`, usados para saber o ponto de origem, são públicos. Se o formato da pilha mudar,
todos os pontos aparecem como não exercitados; um teste exige que haja pelo menos um exercitado.

## 5. Regra de dedução

### 5.1 Fontes

| Regra | Fonte | Situação em 2026-12-28 |
|-------|-------|------------------------|
| Ordem implícita: campo com desigualdade entra no `order_by` em ordem lexicográfica; `__name__` entra no fim, com a direção da última ordem | comentários oficiais de `google/firestore/v1/query.proto`, instalados com `@google-cloud/firestore` 7.11.6 | lido |
| `__name__` no fim do índice composto segue a direção do último campo | `google/firestore/admin/v1/index.proto`, mesmo pacote; `firebase-tools` 15.30.1, `lib/firestore/api.js` (`processIndex`) | lido |
| Índice simples é automático; igualdade + intervalo, igualdade + ordem e `array-contains` + igualdade pedem composto; várias igualdades podem combinar índices simples | referência da Firebase distribuída no plugin oficial, `firebase-firestore/references/standard/indexes.md`, versão 1.1.0 | lido |
| `array-contains` + ordem por id não pede composto | medição do repositório contra projeto real, `docs/PRE-PRODUCTION.md` §1.8, 2026-09-23 | lido |
| <https://firebase.google.com/docs/firestore/query-data/index-overview> e <https://firebase.google.com/docs/firestore/query-data/indexing> | páginas oficiais | **não abertas**: a sessão não tinha permissão de acesso à web, nem à busca de documentação do Google |

O `/develop` deve abrir as duas páginas, se tiver acesso, e conferir a tabela abaixo. Sem acesso, registre no handoff.

### 5.2 Quando exige composto

| Consulta | Exigência |
|----------|-----------|
| Sem filtro nem ordem | nada |
| Um campo só, com igualdade, `in`, intervalo ou ordem | índice automático |
| `array-contains` só, ou com `__name__` crescente | índice automático |
| Um campo, com `__name__` na direção contrária à do campo | composto com `__name__` escrito |
| Dois ou mais campos distintos | composto, **inclusive só igualdades** |
| Um campo com índice simples desligado em `fieldOverrides` | falha própria: composto não resolve; a mensagem manda rever o `fieldOverrides` |
| Collection group com um campo | exige `fieldOverrides` com escopo `COLLECTION_GROUP`; com vários, composto nesse escopo |
| `Filter.or`, busca vetorial, operador desconhecido | falha dizendo que a regra não sabe ler; sai por exceção nomeada |

Detalhes:

- `== null` chega como `IS_NULL` e conta como igualdade. `in` conta como igualdade; se o mesmo campo também ordena, conta
  como ordem. `!=` e `not-in` contam como desigualdade.
- Contagem segue a mesma regra da leitura. `limit`, cursor e projeção não mudam a exigência. `limitToLast` já chega com a
  ordem invertida no pedido.
- `fieldOverrides[].indexes` é a lista completa do campo: vazio desliga tudo, preenchido liga só o que estiver ali.

### 5.3 Quando o declarado atende

Mesma coleção, mesmo escopo e mesmo número de campos, sem contar `__name__`. Os primeiros campos do índice são o conjunto
de igualdades e `array-contains`, em qualquer ordem e com qualquer direção nas igualdades. Os seguintes são as ordens, na
mesma sequência e direção. A direção final de `__name__` bate com a da consulta.

Índice com campo a mais não atende, e a inversão completa das direções também não. A regra é conservadora: pode pedir um
índice que o Firestore dispensaria, e a exceção existe para isso.

## 6. Blueprint

### 6.1 Arquivos

| Arquivo | Ação |
|---------|------|
| `apps/api/__tests__/firestoreIndexRules.ts` | criar: tipos, `needOf`, `serves`, `verdictOf`, puros |
| `apps/api/__tests__/firestoreIndexRules.test.ts` | criar: tabela da §5.2 e da §5.3 |
| `apps/api/__tests__/firestoreQueryProbe.ts` | criar: transporte, leitura dos fontes, valores de amostra |
| `apps/api/__tests__/firestoreIndexExemptions.ts` | criar: as duas exceções |
| `apps/api/__tests__/firestoreIndexes.test.ts` | reescrever: sai a lista manual, entra a varredura |
| `docs/FORKING.md`, `docs/PRE-PRODUCTION.md`, `docs/SETUP.md`, `docs/feature-analysis-guide.md`, `apps/api/CLAUDE.md` | editar (§6.6) |
| `.claude/skills/new-crud/SKILL.md` | editar (§6.6) |

Não mudam: `turbo.json`, `vitest.config.mts`, `firestore.indexes.json`, o gerador de CRUD e qualquer arquivo de produção.

### 6.2 Regra e sonda

```ts
// firestoreIndexRules.ts
export type Need = { index: CompositeIndex; prefix: number; nameDirection: Direction };
export type Verdict =
    | { kind: "automatic" }
    | { kind: "composite"; index: CompositeIndex }            // o declarado que atende
    | { kind: "missing-composite"; index: CompositeIndex }    // o bloco a colar
    | { kind: "missing-single-field"; index: CompositeIndex };

export function needOf(query: StructuredQuery): Need;         // lança em OR, vetor e operador desconhecido
export function serves(index: CompositeIndex, need: Need): boolean;
export function verdictOf(need: Need, declared: DeclaredIndexes): Verdict;
```

`needOf` separa os filtros em prefixo (`EQUAL`, `IN`, `IS_NULL`, `IS_NAN`, `ARRAY_CONTAINS`, `ARRAY_CONTAINS_ANY`) e
desigualdades, acrescenta ao fim das ordens os campos com desigualdade que faltam e calcula a direção de `__name__`. O
bloco sugerido mantém as igualdades na ordem em que o código as escreve, como o arquivo já faz.

```ts
// firestoreQueryProbe.ts (núcleo)
transport.requestStream = async (method, _bidirectional, request) => {
    const stream = new PassThrough({ objectMode: true });
    for (const answer of answers[method](request)) {   // batchGetDocuments, runQuery, runAggregationQuery
        stream.write(answer);
    }
    stream.end();
    return stream;
};
transport.request = async (method, request) =>
    method === "rollback" ? {} : { commitTime: INSTANT, writeResults: request.writes.map(() => ({ updateTime: INSTANT })) };
```

Cuidados que o protótipo revelou:

- `import.meta.glob` não encontra nada em `../(shared)/`, porque os parênteses são sintaxe de glob. Use `readdirSync` e
  `import()` do caminho absoluto; assim o `tsc` também aceita sem tipos do Vite.
- `globSync` do Node 22 é experimental. Use `readdirSync(raiz, { recursive: true })`.
- O `tsc` da API não aceita `findLast`. Use `filter(...).at(-1)`.
- Faça `vi.mock("@/env", () => ({ env: {} }))`: um repositório importa o env e ele recusa subir sem as variáveis.
- O ponto de origem é a segunda linha da pilha dentro do `where` trocado. Linha e coluna batem com as do TypeScript nos
  82 pontos. A consulta canário nasce no próprio teste e fica fora da contagem.
- As respostas presentes precisam de `createdAt`. Os documentos são escolhidos por coleção e id, porque o aceite de
  convite lê dois membros diferentes.

### 6.3 Casos explícitos

| Caso | Por quê |
|------|---------|
| `auditEventRepository.listPage`, 8 combinações de pessoa, nível e período | filtros opcionais |
| `auditEventRepository.listPageForInvolvedUser` com âncora | a âncora é um objeto nomeado |
| `feedbackRepository.listPage` com situação | filtro opcional |
| `organizationInvitationRepository.acceptByTokenHash` de quem é dono de outra organização | a consulta de `organization-invitation.repository.ts:271` só roda com convite válido, organização aberta e papel `owner` |

`userRepository.listReengagementCandidates` dispensa caso, porque o gerador de amostras lê o objeto literal do parâmetro.

### 6.4 Exceções

```ts
export type IndexExemption = { index: CompositeIndex; reason: string } | { query: string; reason: string };

export const INDEX_EXEMPTIONS: IndexExemption[] = [
    {
        index: {
            collectionGroup: "entity",
            queryScope: "COLLECTION",
            fields: [
                { fieldPath: "organizationId", order: "ASCENDING" },
                { fieldPath: "deletedAt", order: "ASCENDING" },
            ],
        },
        reason: "Count with two equalities, which Firestore can serve by merging the automatic indexes. Not measured against a real project.",
    },
    {
        index: {
            collectionGroup: "auditEvent",
            queryScope: "COLLECTION",
            fields: [
                { fieldPath: "involvedUserIds", arrayConfig: "CONTAINS" },
                { fieldPath: "createdAt", order: "ASCENDING" },
            ],
        },
        reason: "Looks up the page anchor by exact instant: an array-contains and an equality, with no ordering. Not measured against a real project; if Firestore refuses it, declare this index.",
    },
];
```

A exceção tem o mesmo formato do bloco impresso, então quem a declara copia e acrescenta o motivo. Vale para toda
consulta que aquele índice atenderia (`serves(exemption.index, need)`). A forma `{ query }`, com o nome
`repositorio.metodo`, serve só para a consulta que a regra não sabe ler. Motivo vazio reprova. Exceção que nenhuma
consulta usa gera aviso, porque esconderia uma falta futura.

### 6.5 O teste e o que ele imprime

```
describe("firestore.indexes.json")
  beforeAll: canário (até 10 s), varredura e casos (limite de 60 s)
  it("declares an index for every query the repositories run")
  it("gives a reason for every exempted query")
  it("fails when any index in use is removed")      // em memória, um índice por vez
  it("reports unused indexes, idle exemptions and queries no test ran")   // só avisa
```

Falha, medida no terminal com o Vitest 4:

```
AssertionError:
productRepository.listByCreator needs an index that firestore.indexes.json does not declare. Add to "indexes":

{ "collectionGroup": "product", "queryScope": "COLLECTION", "fields": [ ... ] }

If Firestore serves this query without it, add the block to firestoreIndexExemptions.ts with the reason.
```

Cada índice ausente aparece uma vez, com todos os métodos que o pedem. Todos saem na mesma execução.

Aviso, em `console.warn` (o Biome permite; `console.log` não):

```
stderr | __tests__/firestoreIndexes.test.ts > firestore.indexes.json > reports unused indexes, ...

Indexes in firestore.indexes.json that no query uses:
  entity: userId ASCENDING, createdAt DESCENDING

Queries no test ran, so nothing checked their index:
  (shared)/repositories/product.repository.ts:61  where(pick(), "==", 1)
```

Sem nada a avisar, imprime uma linha: `82 of 82 query sites checked`. No CI o texto sai no log do passo
`pnpm turbo run lint typecheck test test:emulator`, com o prefixo `api:test:`, e se repete quando a task vem do cache.
Não há anotação na PR: o prefixo do turbo tiraria o `::warning` do começo da linha.

### 6.6 Documentação

| Lugar em `origin/main` | Mudança |
|------------------------|---------|
| `docs/FORKING.md:967-968` | A instrução manual vira: rode `pnpm --filter api test`; `firestoreIndexes.test.ts` diz qual índice falta e imprime o bloco. Publicar continua manual |
| `docs/PRE-PRODUCTION.md:88-91` e `:189-191` | O teste agora confere cada consulta contra o arquivo. Continua sem provar a publicação |
| `docs/PRE-PRODUCTION.md:246-250` | O arquivo declara 15 índices, não 14: falta `job` na conta e na tabela, e `creditEntry` aparece duas vezes |
| `docs/PRE-PRODUCTION.md`, seção nova `1.16`, ou a próxima livre | As duas exceções a conferir num projeto real (§9) |
| `docs/PRE-PRODUCTION.md:317-319` | Sai "também falha se alguma entrada de `entity` voltar a usar `userId`"; agora avisa |
| `docs/PRE-PRODUCTION.md:1199-1202` | "nenhum teste local pega a falta" passa a valer só para o índice não publicado |
| `docs/SETUP.md:520` | Antes do `FAILED_PRECONDITION`, o teste já imprime a entrada |
| `docs/feature-analysis-guide.md:94-95` | Apontar para o teste |
| `apps/api/CLAUDE.md`, "Mappers e repositórios Firestore" | Uma linha: consulta nova é conferida pelo teste; filtro opcional entra nos casos em todas as combinações |
| `.claude/skills/new-crud/SKILL.md:35` | Na busca, o teste cobra o índice com `searchTerms` |

`AGENTS.md`, `/new-api-route`, `/write-tests` e a mensagem do gerador (`runCrud.ts:23`, que trata de publicar) não têm a
instrução manual. O comentário de `searchable-fields.mjs` continua verdadeiro e é código de produção; não mexa.

## 7. Passos do `/develop`

1. `git merge --no-edit origin/main`. Confira se `firestore.indexes.json` ainda tem 15 índices.
2. Escreva `firestoreIndexRules.ts` e o teste dele.
3. Escreva a sonda e as exceções. Reescreva `firestoreIndexes.test.ts`.
4. Confira 82 de 82 pontos, 15 índices em uso e duas exceções. Se a `main` andou, atualize os números no handoff.
5. Edite a documentação.
6. Rode `pnpm check`, `pnpm --filter api typecheck` e `pnpm --filter api test`.

### Commits

1. `test(api): deduce the index each firestore query needs`: regra e teste
2. `test(api): fail when a repository query has no declared index`: sonda, exceções e o teste reescrito
3. `docs(api): point new queries at the index coverage test`: `apps/api/CLAUDE.md`
4. `docs: explain how index coverage is checked`: `docs/*.md`
5. `docs(claude): mention index coverage in the crud skill`
6. `docs(features): firestore-index-coverage`

## 8. Testes e o que o `/test` mede

Nível: tudo unitário, na suíte sem Java. Nenhum teste novo de emulador, porque ele aceita consulta sem índice e não
provaria nada aqui.

**Não há passada de browser.** O diff não tem UI nem superfície de execução.

⚠️ Esta entrega não precisa do emulador. `pnpm test` e `test:emulator` reaproveitam qualquer emulador que já esteja nas
portas configuradas, mesmo o de outro worktree, e alguns testes apagam dados dele: o da fila de jobs expurga sem filtrar
por dono. Antes de rodar a suíte do emulador, confira com `lsof` de quem é o processo na porta. Se for de outra sessão,
fique em `pnpm --filter api test` e deixe o emulador para o CI.

O `/test` mede, com número:

1. Os 14 índices da lista manual e o de `creditEntry` continuam cobertos: remover cada um de `firestore.indexes.json`,
   um por vez, falha com o nome do método. Restaurar o arquivo no fim.
2. Um método temporário com filtro e paginação, sem índice, falha e imprime o bloco. Colar o bloco faz passar.
3. Trocar a direção de um campo de ordem num índice falha; trocar a ordem dos campos de igualdade passa.
4. Um índice a mais gera aviso e a suíte passa, inclusive um de `entity` por `userId`.
5. Ligar `expiresAt` de `job` em `fieldOverrides` com `indexes: []` falha com a mensagem de campo único.
6. Exceção sem motivo reprova. Exceção sem uso avisa.
7. Um método inalcançável aparece no relatório com `arquivo:linha`.
8. `pnpm crud` numa cópia do repositório: o recurso novo fica coberto sem editar teste.
9. Segunda execução pelo turbo vem do cache e repete o aviso; mudar o arquivo de índices invalida o cache.
10. `git diff origin/main --stat` sem arquivo de produção.

## 9. Pendências de infraestrutura

Num projeto Firebase real, com os índices publicados:

- `GET /entities/usage` e a criação de `entity` com limite de plano respondem sem `FAILED_PRECONDITION`. Essas rotas não
  traduzem a falta de índice, então a recusa sairia como erro genérico;
- a segunda página de `GET /account/activity` responde 200.

Se alguma for recusada, troque a exceção pelo índice, com o mesmo bloco, e publique. ⛔ Publicar índices também liga a
retenção; leia antes a §1.15 do `docs/PRE-PRODUCTION.md`.

## 10. Riscos

| Risco | Tratamento |
|-------|-----------|
| Atualização do `firebase-admin` muda o transporte | canário e checagem das funções; falha explícita |
| A varredura chama métodos destrutivos | o cliente não tem rede, o endereço é local e o projeto é `demo-` |
| Repositório de fork chama serviço externo no método | `vi.stubGlobal("fetch", ...)` recusando a chamada; o Auth já é dublê |
| Repositório sem instância exportada, ou que não herda de `BaseRepository` | os pontos aparecem como não exercitados |
| Fork remove `feedback` ou outro recurso do core | apagar o caso explícito; o import quebrado aponta a linha |
| Regra pede índice dispensável | exceção com motivo |
| Teste lento em máquina carregada | limite de 60 s |

## 11. Decisões tomadas sem perguntar

### Produto e escopo

| # | Decisão | Regra | Alternativa descartada |
|---|---------|-------|------------------------|
| P1 | A âncora de `auditEvent` vira exceção com motivo e pendência de conferência | spec: impacto só em testes, infra nenhuma | declarar o índice agora: custo de escrita e publicação em todo fork, sem prova de que falta |
| P2 | Consulta não exercitada avisa, não reprova | spec: "o relatório diz" | reprovar: mais rígido, obrigaria o fork a escrever caso para todo método novo |
| P3 | O caso "nenhum índice de `entity` por autor" sai; um índice assim passa a gerar aviso | spec: índice sem uso avisa | manter a reprovação só para `entity`: contradiz a decisão aprovada |

### Técnicas

| # | Decisão | Regra | Alternativa descartada |
|---|---------|-------|------------------------|
| T1 | Teste com cliente real sem rede e varredura automática | medição (§4.1) | gravador nas duas suítes; guard no emulador |
| T2 | Ler a consulta no transporte | menor dependência de internos | `_queryOptions` ou `toProto()` |
| T3 | Regra estrita na direção de `__name__`, também em consulta só de igualdades | spec: cobrar e tratar a dispensa como exceção | ignorar a direção nesse caso, o que esconderia o achado da §3 |
| T4 | Exceção por índice, em arquivo TypeScript ao lado do teste | padrão do repositório: `firestoreRetention.test.ts:28` guarda a exceção com motivo | por método, que repetiria a mesma linha para os cinco métodos de `entity`; ou em `firestore.indexes.json`, que é lido pela CLI |
| T5 | Exceção sem uso avisa | menor impacto | reprovar |
| T6 | `organizationRecords.test.ts` e `firestoreRetention.test.ts` ficam como estão | política: mudanças mínimas | retirar o que ficou redundante |
| T7 | Código em inglês, inclusive mensagens e motivos | padrão dos testes vizinhos | português |

## 12. Critérios de aceite

- [ ] **Índice ausente reprova e ensina a corrigir**
  Remover de `firestore.indexes.json` um índice em uso faz `pnpm --filter api test` falhar. A mensagem traz o
  `repositorio.metodo` e um JSON válido que, colado em `indexes`, faz o teste passar. Vale para os 15 índices.

- [ ] **Consulta nova é vista sem cadastro**
  Um método público novo num repositório, com filtro e paginação e sem índice, falha sem que alguém edite o teste. O
  mesmo vale para o recurso criado por `pnpm crud`, que passa enquanto o índice gerado estiver no arquivo.

- [ ] **Só igualdades também é cobrado**
  Os índices `entity` por `enabled` e `type`, `user` por `reference_id` e `type` e `notification` por `readAt` continuam
  protegidos. A dispensa só acontece por exceção escrita.

- [ ] **Exceção exige motivo**
  As duas exceções de hoje trazem motivo. Motivo vazio ou só com espaços reprova. Exceção que nenhuma consulta usa gera
  aviso.

- [ ] **Índice sem uso avisa**
  Um índice que nenhuma consulta usa aparece no log com coleção e campos, e a suíte passa.

- [ ] **Campo sem índice simples é detectado**
  Consultar um campo com `indexes: []` em `fieldOverrides` reprova com mensagem própria, sem sugerir índice composto de
  um campo.

- [ ] **O relatório vem do código**
  Todo `where` e `orderBy` da API que nenhuma chamada exercitou aparece com arquivo e linha. No estado entregue a lista
  está vazia.

- [ ] **Sem Java, sem rede e com cache**
  O teste roda em `turbo run test`, com a rede bloqueada. A segunda execução vem do cache e repete os avisos.

- [ ] **Mudança do SDK não passa em silêncio**
  Se o cliente deixar de usar o transporte observado, o teste falha com uma mensagem que diz isso.

- [ ] **Documentação e produção**
  O roteiro do fork aponta para o teste. Nenhum arquivo fora de `apps/api/__tests__`, documentação e skill muda.

## 13. Perguntas em aberto

Nenhuma que impeça o desenvolvimento. P1 a P3 ficam para revisão no board.
