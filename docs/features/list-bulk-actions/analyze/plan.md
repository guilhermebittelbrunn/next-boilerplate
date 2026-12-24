# Plano: seleção múltipla e ações em lote nas listagens

Spec de origem: [`list-bulk-actions`](../../../../specs/features/list-bulk-actions.md), aprovada no board. O problema,
a evidência e o corte de MVP vêm dela e não são rediscutidos aqui. O plano saiu de uma rodada sem ninguém no teclado:
o que era ambíguo está na seção 11, com a alternativa descartada e a regra usada.

Tudo abaixo foi conferido por leitura do código. Nenhum app subiu e nenhum teste rodou nesta etapa. As citações
`arquivo:linha` da spec batem com o código atual, com um detalhe: a recusa da escrita durante a personificação é
descrita em `apps/api/app/(guards)/organization.ts:37-43`, mas quem a executa é o guard comum que ele compõe
(`apps/api/app/(guards)/common-panel.ts:149-155`).

# Etapa 1: análise

## 1. Contexto

**Em uma frase.** A pessoa marca linhas na lista de `entity` e exclui, ativa ou desativa todas de uma vez, com uma
confirmação só e com desfazer na exclusão.

**Entregas do corte.**

1. `Table` com seleção opcional: caixa por linha, caixa no cabeçalho para as linhas visíveis, estado parcial.
2. Barra na lista de `entity` com contagem, ativar, desativar, excluir e limpar.
3. Três operações em lote na API, com teto de 100, escopo da organização e contagem dos aplicados.
4. Desfazer da exclusão em lote por 8 segundos, respeitando o limite do plano.

**Fora do escopo.** Selecionar resultados não carregados, editar outros campos em lote, ações em lote em usuários do
admin e registro na trilha de auditoria. Também ficam fora: seleção com Shift, clique na linha para marcar e qualquer
mudança na exclusão individual.

| Item | Situação |
|------|----------|
| Apps e pacotes | `apps/api`, `apps/app`, `packages/sdk`, `packages/design-system`, `packages/internationalization` |
| Área do painel | comum (`(common)`); o admin não muda |
| Modo de produto | funciona em `subscription` e `simple`; o limite do plano só entra com a cobrança ligada |
| `NEXT_PUBLIC_APP_LAYOUT` | N/A, nenhuma rota de tela nova |
| Dependência ou env nova | nenhuma |
| Índice ou regra do Firestore | nenhum: a leitura é por id e a contagem usa a mesma consulta que a restauração simples já faz |

## 2. O que a exclusão com desfazer já resolveu

A feature `undo-delete` deixou estas peças, que o lote reaproveita:

- O aviso com ação dura 8 segundos (`packages/design-system/hooks/useAlert.ts:14`) e aceita `warningAlert` com botão,
  não só `successAlert` (`useAlert.ts:43-45`). O QA mediu 8 010 ms e viu o foco e o mouse pausarem o tempo.
- "Desfazer" continua funcionando depois que a lista é desmontada, porque os callbacks ficam nas opções do
  `useMutation` (`useEntityCrud.tsx:192-210`). O hook novo segue essa forma.
- Restaurar conta como criar no limite do plano (`docs/PAYMENTS.md`, "Restaurar conta como criar").
- `POST /entities/{id}/restore` responde 200 sem escrever quando o registro já está ativo
  (`entities/[id]/restore/route.ts:42-44`). O lote adota a mesma ideia de idempotência.

## 3. Dados (Firestore)

Nenhuma coleção, campo, índice ou backfill novo. O lote escreve `deletedAt`, `enabled` e `updatedAt`, que já existem.
`entity` não guarda quem editou ou excluiu, então não há campo de auditoria a preencher.

### 3.1 Por que não usar `deleteBulk`

`BaseRepository.deleteBulk` (`base.repository.ts:360-362`) faz um `Promise.all` de `delete(id)`. Ele não confere a
organização, e uma falha no meio deixa parte dos registros excluída sem dizer qual. Id inexistente derruba a promessa,
porque `update()` do Firestore falha com `NOT_FOUND` (`infra/firestore-errors.ts:3-4`). `updateBulk` tem a mesma forma
(`:291-297`). Nenhuma rota chama os dois. Eles ficam como estão, e o lote ganha métodos próprios no `EntityRepository`,
com `InOrganization` no nome, como os vizinhos.

### 3.2 Uma transação por lote

Cada operação roda em um `runTransaction`: lê todos os documentos com `tx.getAll`, decide em memória e escreve com
`tx.update`.

- **Posse.** O filtro compara o `organizationId` gravado no documento com o do contexto, dentro da transação. Como em
  `findInOrganization` (`entity.repository.ts:52-61`), organização vazia é recusada antes, porque um registro sem carimbo
  viraria `""`.
- **Atomicidade.** Ou todos os registros elegíveis mudam, ou nenhum. "Parte do lote" passa a ter um só sentido: algum id
  não era elegível.
- **Limites.** O repositório já registra o teto de 500 escritas por batch (`entity.repository.ts:17-18`); o lote usa no
  máximo 100. `getAll` recebe referências e não passa pela consulta `in`, então dispensa dividir o lote em pedaços. O
  repo já usa `tx.getAll` (`organization-invitation.repository.ts:239`, `organization-member.repository.ts:182`).
- **Ordem.** O SDK instalado (`@google-cloud/firestore` 7.11.6) devolve os documentos na ordem pedida
  (`build/src/document-reader.js`, `_get`). É isso que torna determinística a escolha de quem volta.
- **Leituras antes das escritas.** O SDK lança erro se uma leitura vier depois de uma escrita
  (`build/src/transaction.js:36`), então a contagem do plano vem antes do primeiro `update`.
- **Conflito.** O SDK tenta a transação até 5 vezes (`DEFAULT_MAX_TRANSACTION_ATTEMPTS`). Esgotadas, a rota responde
  500 e nada foi gravado.
- **Banda.** `fieldMask` com `organizationId`, `deletedAt` e `enabled` evita trazer 100 descrições de até 10 mil
  caracteres (`entity.schema.ts:6`).

### 3.3 Restauração e limite do plano

A checagem atual não sofre corrida: contagem e escrita ficam na mesma transação (`base.repository.ts:237-262`), e
`apps/api/__tests__/entityPlanLimit.emulator.test.ts` prova isso com criação e restauração disputando a última vaga. O
lote repete a forma. Dentro da transação ele conta os ativos, calcula `vagas = max(0, limite - ativos)` e restaura os
primeiros `vagas` registros excluídos, na ordem em que os ids chegaram. A tela manda os ids na ordem da lista, que é do
mais novo para o mais antigo (`base.repository.ts:104-106`), então voltam primeiro os que estavam no topo.

Registro que já está ativo não gasta vaga, como na restauração simples (`base.repository.ts:252-254`).

### 3.4 Custo

| Operação com 100 ids | Leituras de documento | Escritas | Observação |
|----------------------|-----------------------|----------|------------|
| Excluir | 100 | até 100 | registro já excluído não é regravado |
| Ativar ou desativar | 100 | até 100 | registro já no estado pedido não é regravado |
| Restaurar sem limite | 100 | até 100 | |
| Restaurar com limite | 100 mais uma agregação `count()` | até as vagas livres | |

O guard custa cerca de três leituras por requisição (`apps/app/shared/lib/pagination.ts`, comentário do intervalo do
sino). Hoje excluir 100 registros faz 100 requisições e, depois de cada uma, recarrega todas as páginas abertas da
lista (`useEntityCrud.tsx:217-229`). O lote recarrega uma vez.

## 4. Contrato: o que entra na contagem

A resposta é `{ applied, changedIds }`:

- `applied`: quantos registros da organização estão agora no estado pedido.
- `changedIds`: quais deles mudaram por causa desta requisição, na ordem recebida.

A tela compara `applied` com o total enviado para saber se o lote foi parcial, e usa `changedIds` para desfazer. Os dois
números são necessários. Se o desfazer mandasse os ids selecionados, ele traria de volta um registro que outra pessoa da
equipe tinha excluído antes.

| Situação do id | Excluir | Ativar ou desativar | Restaurar |
|----------------|---------|---------------------|-----------|
| Repetido no corpo | conta uma vez | conta uma vez | conta uma vez |
| Muda de estado | `applied` e `changedIds` | `applied` e `changedIds` | `applied` e `changedIds` |
| Já no estado pedido | só `applied` | só `applied` | só `applied` |
| Excluído por outro caminho | só `applied` (já é o estado pedido) | nenhum dos dois | muda de estado |
| Não cabe no plano | não se aplica | não se aplica | nenhum dos dois |
| Inexistente, malformado ou de outra organização | nenhum dos dois | nenhum dos dois | nenhum dos dois |

A última linha trata os três casos do mesmo jeito, então a resposta não confirma a existência de registro alheio.

**Falso aviso evitado.** Se um colega excluiu um dos dez registros marcados, a pessoa pediu dez exclusões e os dez estão
excluídos. A tela diz "10 entidades excluídas" e o desfazer devolve só os nove que este lote tirou.

## 5. Autorização e proteções

| Camada | Regra |
|--------|-------|
| Guard | `requireOrganizationApi` nas três rotas, igual ao `DELETE` e à restauração individuais |
| Papel e plano | sem exigência de papel nem de recurso do plano, como as rotas individuais; só a restauração confere o limite |
| Posse | dentro da transação (seção 3.2); id alheio é ignorado sem explicação |
| Personificação | `403 AUTH_REQUEST_IMPERSONATION_READ_ONLY` para todo método de escrita, antes de ler o corpo (`impersonation-read-only.ts:20-34`) |
| Rate limit | orçamento padrão, 60 por minuto por endereço e pessoa. Rota mutável nova já entra nele sem edição (`apps/api/proxy.ts:40-42`, `:143`) |
| Corpo | `parseRequestJson` recusa acima de 100 KiB (`parse-request-json.ts:4-6`) antes de o Zod olhar o array |
| CORS e origem | `POST` já é permitido; nenhum header novo |
| `firestore.rules` | sem mudança; o cliente segue sem acesso direto |

O orçamento padrão conta uma requisição de lote como uma. No pior caso, uma pessoa grava 6 000 documentos por minuto,
contra 60 hoje. A lista estrita não serve: ela conta por endereço e é dividida com o login (`proxy.ts:42-44`), e um
escritório que usasse o lote travaria a própria entrada. O risco fica registrado na seção 12 e em `docs/SECURITY.md`.

## 6. Front-end

### 6.1 `Table`

- A seleção é controlada por quem usa: `selection={{ selectedKeys, onChange, getRowName }}`. Sem a prop, o HTML gerado é
  o mesmo de hoje.
- O componente é uma tabela HTML em todas as larguras, com rolagem horizontal (`table.tsx:357`). Não existe versão em
  cartões, então há um só lugar para mexer.
- Não há clique na linha hoje (`table.tsx:430-434`), e continua sem haver.
- A caixa do cabeçalho age sobre `visibleRows` (`table.tsx:237-239`), que já desconta busca e página local.
- Esqueleto e estado vazio: a coluna continua lá, a caixa do cabeçalho fica desabilitada e os `colSpan` contam a coluna
  extra (`table.tsx:387-401`).
- Mudar a busca limpa a seleção dentro de `updateSearch` (`table.tsx:206-211`). O estado da busca é interno, e deixar
  essa regra com quem usa o componente faria cada fork esquecê-la. Trocar de página ou de tamanho de página na paginação
  local também limpa, pelo mesmo motivo: a linha marcada sai da tela.
- "Carregar mais" só acrescenta linhas à `dataSource` e não toca na seleção.

### 6.2 `Checkbox`

O `Indicator` do Radix aparece nos estados marcado e parcial, e hoje desenha o mesmo `CheckIcon` nos dois
(`checkbox.tsx:20-25`). Falta também o fundo do estado parcial, porque as classes só cobrem `data-[state=checked]`
(`:14`). A correção acrescenta um `MinusIcon` e as classes de `indeterminate`.

Quem mais usa o componente: `AccountRecoveryCodes.tsx`, o playground e o formulário de lista de espera da landing. Os
três passam booleano e não mudam de aparência. `checkbox.tsx` está na lista de arquivos que o `pnpm bump-ui` sobrescreve
(`packages/CLAUDE.md`), então a divergência nova ganha guarda em `shadcnDivergences.test.ts`.

### 6.3 Barra de ações

**Posição.** Rodapé fixo pela prop `footer` do `Container` (`Container.tsx:102-111`, `:77-85`). Ela já traz três coisas
que uma barra nova teria de refazer: a reserva de 80 px na rolagem para o foco não ficar escondido
(`apps/app/app/layout.tsx:74`), o recuo do aviso do Sonner (`globals.css:284-288`) e o visual de barra do painel. A
barra no rodapé também não empurra a tabela quando aparece, o que tiraria a próxima caixa de baixo do cursor.

**Conteúdo.** Contagem à esquerda; ativar, desativar, excluir e limpar à direita. Acima de 100, uma segunda linha
pequena sob a contagem diz "Máximo de 100 por vez".

**390 px.** A página tem 16 px de margem de cada lado (`pageLayout.ts:2`), então sobram 358 px. A barra precisa caber em
uma linha, porque a reserva de rolagem é de 80 px e ela já gasta 33 com respiro e borda. Abaixo de `sm` os botões mostram
só o ícone, com o nome acessível preservado: 4 × 36 px mais os intervalos dá cerca de 176 px, e restam cerca de 180 para
o texto. Ativar e desativar usam `ToggleRightIcon` e `ToggleLeftIcon`, que lembram o interruptor da própria coluna.

**Durante a ação.** Os botões usam `aria-disabled` e ignoram o clique, em vez de `disabled`. Um botão que se desabilita
perde o foco, e quem usa teclado voltaria para o começo da página. `pressable` já reconhece `aria-disabled`
(`globals.css:198`). O botão acionado troca o ícone por `Spinner`. Acima do teto vale o mesmo, com `aria-describedby`
apontando para o texto do limite. Limpar continua ativo acima do teto.

**Foco.**

| Momento | Destino |
|---------|---------|
| Limpar seleção | caixa do cabeçalho |
| Ação concluída, com o foco ainda na barra ou no diálogo | caixa do cabeçalho; sem linhas, o campo de busca |
| Ação concluída, mas a pessoa já saiu da barra | não mexe |
| Cancelar o diálogo ou falha ao excluir | botão "Excluir" da barra |
| Falha ao ativar ou desativar | permanece no botão acionado |

É a mesma ideia de `focusRowActionsNear` em `action-menu.tsx:65-87`, inclusive o campo de busca como último recurso.

**Anúncio.** Uma região `role="status"` fica sempre montada na página, fora da barra. Região que nasce já preenchida
costuma não ser lida. Ela diz a contagem, o limite quando estoura e "Seleção limpa" quando zera. Fica vazia até a
primeira marcação.

**Movimento.** Nenhum. Marcar uma linha é ação repetida e muitas vezes de teclado, e `docs/DESIGN.md` §4 proíbe animar
esse caso.

**Direção visual.** Superfície de operação. O título da página continua vencendo a tela; na barra, o peso fica na
contagem. "Excluir" usa `variant="outline"` com texto destrutivo, e o vermelho cheio aparece só na confirmação. Nenhuma
referência do ThinkUI ou do Uizze foi consultada, por falta de chave. Não há biblioteca nova, então `pick-ui-library`
não se aplica. A skill `brainstorming` exige aprovação de uma pessoa e não rodou; a seção 11 faz esse papel.

### 6.4 Estado da seleção

`EntitiesListClient` guarda os ids e, a cada render, deriva a seleção efetiva cruzando com a lista carregada, na ordem
da lista. Linha excluída por outro caminho, ou que saiu da janela carregada depois de um recarregamento, deixa a
contagem na hora, sem efeito nem sincronização. Se ela voltar à lista (desfazer da exclusão individual, por exemplo),
volta marcada, e a contagem mostra isso.

Por causa desse cruzamento, a busca precisa apagar os ids marcados mesmo quando a seleção efetiva está vazia. Sem isso,
a pessoa marca A, exclui A pelo menu da linha, busca outro termo e desfaz: A volta marcada e escondida pelo filtro, e a
barra agiria sobre uma linha fora da tela. O `Table` chama `onChange([])` a cada mudança de busca ou de página, sem
olhar `selectedKeys`, e a página ignora a chamada enquanto nada foi marcado.

Depois do sucesso, só os ids enviados saem da seleção, porque a pessoa pode ter marcado outras linhas enquanto a
requisição corria. Em erro, a seleção fica para tentar de novo.

### 6.5 Cache do React Query

| Ação | Cache |
|------|-------|
| Excluir e restaurar em lote | uma invalidação de `queryKeys.entities.all`, que cobre lista, resumo, uso e detalhes (`queryKeys.ts:8-9`) |
| Ativar e desativar, todos aplicados | `setQueryData` em todas as páginas da lista e nos detalhes em cache; `summary.enabled` soma ou subtrai `changedIds.length`. Sem invalidação, como manda a regra do interruptor |
| Ativar e desativar, parcial | o acima e depois a invalidação de `entities.all`: algum registro marcado não existe mais, e a lista está velha |

O lote de estado não é otimista. A reversão do interruptor individual devolve uma foto da lista inteira
(`useEntityCrud.tsx:169-187`), e a mesma técnica no lote apagaria uma mudança feita em paralelo. A barra já mostra o
andamento.

Interruptor individual em paralelo: enquanto o lote corre, o interruptor das linhas marcadas fica desabilitado; enquanto
um interruptor corre, as ações da barra ficam bloqueadas. Sem isso, a tela poderia mostrar um estado que o servidor não
tem, porque a ordem de chegada das duas escritas não é conhecida.

`cancelQueries` da lista e do resumo roda no `onSuccess`, logo antes do `setQueryData`. Um recarregamento iniciado
durante a requisição traria o estado antigo por cima.

### 6.6 Personificação

`isImpersonating` vem do servidor (`EntitiesListClient.tsx:42`). Com ele verdadeiro, a lista não passa `selection` ao
`Table` nem `footer` ao `Container`, e a região de anúncio não é montada.

## 7. Textos

O repo faz plural com duas chaves e escolha em código: `searchResultsOne` e `searchResults` (`table.tsx:272-278`),
`packCreditsOne`, `neverNoticeOne`. Não há `Intl.PluralRules`. O lote segue esse padrão, e os números passam por
`Intl.NumberFormat(locale)`, como em `EntitiesListClient.tsx:52`.

Os avisos parciais usam "rótulo: número", que dispensa plural nos três idiomas e atende ao pedido da spec de dizer
quantos ficaram de fora.

`components.table`:

| Chave | pt-br | en | es |
|-------|-------|----|----|
| `selectAll` | Selecionar todas as linhas visíveis | Select all visible rows | Seleccionar todas las filas visibles |
| `selectRow` | Selecionar {name} | Select {name} | Seleccionar {name} |

`apps.app.pages.common.entities.list.bulk`:

| Chave | pt-br | en | es |
|-------|-------|----|----|
| `label` | Ações em lote | Bulk actions | Acciones en lote |
| `selected` | {count} selecionadas | {count} selected | {count} seleccionadas |
| `selectedOne` | 1 selecionada | 1 selected | 1 seleccionada |
| `cleared` | Seleção limpa | Selection cleared | Selección borrada |
| `overLimit` | Máximo de {limit} por vez | Up to {limit} at a time | Máximo {limit} por vez |
| `enable` | Ativar | Activate | Activar |
| `disable` | Desativar | Deactivate | Desactivar |
| `delete` | Excluir | Delete | Eliminar |
| `clear` | Limpar seleção | Clear selection | Borrar selección |
| `confirmTitle` | Excluir {count} entidades? | Delete {count} entities? | ¿Eliminar {count} entidades? |
| `confirmTitleOne` | Excluir 1 entidade? | Delete 1 entity? | ¿Eliminar 1 entidad? |
| `confirmDescription` | Depois de excluir, você tem alguns segundos para desfazer. | After deleting, you have a few seconds to undo. | Después de eliminar, tienes unos segundos para deshacer. |
| `confirmCancel` | Cancelar | Cancel | Cancelar |

`apps.app.pages.common.entities.messages.bulk`:

| Chave | pt-br | en | es |
|-------|-------|----|----|
| `deleted.other` | {count} entidades excluídas. | {count} entities deleted. | {count} entidades eliminadas. |
| `deleted.one` | 1 entidade excluída. | 1 entity deleted. | 1 entidad eliminada. |
| `deleted.partial` | Entidades excluídas: {applied} de {total}. Não encontradas: {missing}. | Entities deleted: {applied} of {total}. Not found: {missing}. | Entidades eliminadas: {applied} de {total}. No encontradas: {missing}. |
| `enabled.other` | {count} entidades ativadas. | {count} entities activated. | {count} entidades activadas. |
| `enabled.one` | 1 entidade ativada. | 1 entity activated. | 1 entidad activada. |
| `enabled.partial` | Entidades ativadas: {applied} de {total}. Não encontradas: {missing}. | Entities activated: {applied} of {total}. Not found: {missing}. | Entidades activadas: {applied} de {total}. No encontradas: {missing}. |
| `disabled.other` | {count} entidades desativadas. | {count} entities deactivated. | {count} entidades desactivadas. |
| `disabled.one` | 1 entidade desativada. | 1 entity deactivated. | 1 entidad desactivada. |
| `disabled.partial` | Entidades desativadas: {applied} de {total}. Não encontradas: {missing}. | Entities deactivated: {applied} of {total}. Not found: {missing}. | Entidades desactivadas: {applied} de {total}. No encontradas: {missing}. |
| `restored.other` | {count} entidades restauradas. | {count} entities restored. | {count} entidades restauradas. |
| `restored.one` | 1 entidade restaurada. | 1 entity restored. | 1 entidad restaurada. |
| `restored.partial` | Entidades restauradas: {applied} de {total}. Não voltaram: {missing}. | Entities restored: {applied} of {total}. Not restored: {missing}. | Entidades restauradas: {applied} de {total}. No restauradas: {missing}. |

"Não encontradas" vale igual para registro inexistente, excluído e de outra organização, e não separa os casos. O rótulo
"Desfazer" reaproveita `messages.undo`.

`apiErrors`:

| Código | pt-br | en | es |
|--------|-------|----|----|
| `BULK_LIMIT_EXCEEDED` | Registros demais para uma ação só. Selecione menos e tente de novo. | Too many records for a single action. Select fewer and try again. | Demasiados registros para una sola acción. Selecciona menos e inténtalo de nuevo. |

O texto não cita o número, porque `apiErrors` é texto fixo e ficaria desatualizado se o fork mudasse o teto.

# Etapa 2: blueprint

## 8. Contrato, API e repositório

### 8.1 SDK

`packages/sdk/src/types/entity/entity.ts`:

```ts
/** How many ids one bulk request takes. The panel blocks the action above it too. */
export const ENTITY_BULK_MAX_IDS = 100;

export type BulkEntityRequest = { ids: string[] };

export type BulkEntityStatusRequest = BulkEntityRequest & { enabled: boolean };

/**
 * `applied` counts the records now in the requested state; `changedIds` are the ones this
 * request changed. An id left out of both is never explained: telling "not found" from
 * "someone else's" would confirm that the record exists.
 */
export type BulkEntityResultDTO = { applied: number; changedIds: string[] };
```

`packages/sdk/src/actions/entity/action.ts`, três métodos na forma de `restore` (`:84-91`):

```ts
deleteBulk(ids: string[]): Promise<BulkEntityResultDTO>;                     // POST /entities/bulk/delete
restoreBulk(ids: string[]): Promise<BulkEntityResultDTO>;                    // POST /entities/bulk/restore
updateStatusBulk(ids: string[], enabled: boolean): Promise<BulkEntityResultDTO>; // POST /entities/bulk/status
```

Tudo é adição; nenhum consumidor quebra. `EntityActions` já está registrada no `Client`.

### 8.2 Rotas

| Rota | Corpo | 200 |
|------|-------|-----|
| `POST /entities/bulk/delete` | `{ "ids": ["a", "b"] }` | `{ "data": { "applied": 2, "changedIds": ["a", "b"] } }` |
| `POST /entities/bulk/restore` | `{ "ids": ["a", "b"] }` | `{ "data": { "applied": 1, "changedIds": ["a"] } }` |
| `POST /entities/bulk/status` | `{ "ids": ["a", "b"], "enabled": false }` | `{ "data": { "applied": 2, "changedIds": ["b"] } }` |

`bulk` é segmento estático ao lado de `[id]`, como `summary` e `usage`, e o Next resolve o estático primeiro. `POST` em
vez de `DELETE` com corpo segue `/account/sessions/revoke` e `/notifications/read-all`.

| `error.code` | Status | Quando |
|--------------|--------|--------|
| `BULK_LIMIT_EXCEEDED` (novo) | 400 | mais de 100 ids no array, antes de tirar os repetidos; nada é lido nem gravado |
| `VALIDATION_FAILED` | 400 ou 413 | corpo inválido, `ids` ausente, vazio ou com item que não é texto, `enabled` ausente |
| `AUTH_REQUEST_IMPERSONATION_READ_ONLY` | 403 | personificação |
| `AUTH_INVALID_TOKEN` | 401 | sem sessão |
| `AUTH_RATE_LIMITED` | 429 | orçamento padrão estourado |

Lote que não aplica nada responde 200 com `applied: 0`. A restauração não devolve `PLAN_LIMIT_REACHED`, porque o caso é
parcial e a contagem já informa.

Validação em `apps/api/(shared)/validation/entity.schema.ts`:

```ts
const bulkIdsSchema = z
    .array(z.string().min(1))
    .min(1)
    .max(ENTITY_BULK_MAX_IDS)
    .transform((ids) => [...new Set(ids)]);

export const bulkEntitySchema = z.object({ ids: bulkIdsSchema });
export const bulkEntityStatusSchema = z.object({
    ids: bulkIdsSchema,
    enabled: z.boolean(),
});

const exceedsBulkLimit = (error: z.ZodError) =>
    error.issues.some(
        (issue) =>
            issue.code === "too_big" &&
            issue.path.length === 1 &&
            issue.path[0] === "ids"
    );
```

`parseBulkEntity` e `parseBulkEntityStatus` devolvem a união de sempre, e o código sai de `exceedsBulkLimit`. Escolher o
código pelo campo que falhou tem precedente em `pagination.schema.ts:39-51`. Id malformado (`a/b`, `__x__`) não é erro
de validação: o repositório o descarta com `isUsableDocumentId` (`lib/pagination.ts:18-27`), senão `doc(id)` lançaria e
a rota responderia 500.

Handler, com `restore/route.ts` como exemplo:

```ts
export const POST = requireOrganizationApi(async (req, ctx) => {
    const parsedBody = await parseRequestJson(req);
    if (!parsedBody.ok) {
        return parsedBody.response;
    }
    const parsed = parseBulkEntity(parsedBody.value);
    if (!parsed.ok) {
        return parsed.response;
    }

    const result = await entityRepository.restoreBulkInOrganization(
        parsed.value.ids,
        ctx.organization.organizationId,
        resolvePlanLimit(ctx.subjectProfile, "entity")
    );
    return Response.json({ data: result });
});
```

### 8.3 Repositório

Em `entity.repository.ts`. A lógica comum fica privada aqui e não sobe para o `BaseRepository`: só existe um recurso em
lote, e o predicado de posse já mora nesta classe.

```ts
const BULK_FIELDS = ["organizationId", "deletedAt", "enabled"];

type BulkVerdict = "change" | "settled" | "unreachable";

/**
 * One transaction, so ownership is decided on the same version of the document that is
 * written, and a failure leaves no half-applied batch. Order follows `ids`: when `limit`
 * leaves room for only some of them, the first ones win.
 */
private async writeBulk(
    ids: string[],
    organizationId: string,
    judge: (docSnap: DocumentSnapshot) => BulkVerdict,
    patch: DocumentData,
    limit: number | null = null
): Promise<BulkEntityResultDTO> {
    const refs = [...new Set(ids)]
        .filter(isUsableDocumentId)
        .map((id) => this.db.collection(this.table).doc(id));
    if (!organizationId || refs.length === 0) {
        return { applied: 0, changedIds: [] };
    }

    return await this.db.runTransaction(async (tx) => {
        const snapshots = await tx.getAll(...refs, { fieldMask: BULK_FIELDS });
        const owned = snapshots.filter(
            (docSnap) =>
                docSnap.exists &&
                docSnap.get("organizationId") === organizationId
        );
        const settled = owned.filter((docSnap) => judge(docSnap) === "settled");
        let changing = owned.filter((docSnap) => judge(docSnap) === "change");

        if (limit !== null && changing.length > 0) {
            const counted = await tx.get(
                this.activeInOrganization(organizationId).count()
            );
            changing = changing.slice(
                0,
                Math.max(0, limit - counted.data().count)
            );
        }

        for (const docSnap of changing) {
            tx.update(docSnap.ref, patch);
        }
        return {
            applied: settled.length + changing.length,
            changedIds: changing.map((docSnap) => docSnap.id),
        };
    });
}
```

| Método público | `judge` | `patch` |
|----------------|---------|---------|
| `deleteBulkInOrganization(ids, organizationId)` | ativo: `change`; excluído: `settled` | `{ deletedAt: now, updatedAt: now }` |
| `restoreBulkInOrganization(ids, organizationId, limit)` | excluído: `change`; ativo: `settled` | `{ deletedAt: null, updatedAt: now }` |
| `setEnabledBulkInOrganization(ids, organizationId, enabled)` | excluído: `unreachable`; `(enabled ?? true)` igual ao pedido: `settled`; senão `change` | `{ enabled, updatedAt: now }` |

`deletedAt` é testado com `== null` no documento cru, como em `base.repository.ts:166`. O `?? true` repete o padrão do
mapper (`entity.mapper.ts:25`). `now` é um só por lote. A escrita vai direto, sem o mapper, porque são campos que ele
não transforma, como em `restoreWithinLimit`.

## 9. Design system e app

### 9.1 `Table` e `Checkbox`

```ts
export interface TableSelection<T extends object> {
  selectedKeys: readonly string[];
  onChange: (keys: string[]) => void;
  /** Names the row's checkbox for a screen reader. */
  getRowName: (row: T) => string;
}

// TableProps<T>
selection?: TableSelection<T>;
```

```diff
+  const selectedKeys = new Set(selection?.selectedKeys);
+  const visibleKeys = selection
+    ? visibleRows.map((row, index) => String(resolveRowKey(row, index, rowKey)))
+    : [];
+  const selectedVisible = visibleKeys.filter((key) => selectedKeys.has(key)).length;
+  const allVisibleSelected = visibleKeys.length > 0 && selectedVisible === visibleKeys.length;
+  const headerChecked = allVisibleSelected || (selectedVisible > 0 ? "indeterminate" : false);
+  const columnCount = columns.length + (selection ? 1 : 0);
+  const clearSelection = () => selection?.onChange([]);

   const updateSearch = (value: string) => {
     setSearch(value);
+    clearSelection();
```

- `goToPage` e `changePageSize` também chamam `clearSelection`.
- Cabeçalho: `<th scope="col" className="w-10 pr-0 pl-4">` com `<Checkbox className="hit-area" data-slot="table-select-all"
  aria-label={tableCopy.selectAll}>`, desabilitado sem linhas visíveis. Do estado parcial, o clique marca o resto; com
  tudo marcado, desmarca as visíveis.
- Linha: célula com `Checkbox` `hit-area`, nome `tableCopy.selectRow` com `{name}`, e `data-state="selected"` no `<tr>`
  com `data-[state=selected]:bg-accent/60`. Sem `aria-selected`: a tabela não é um `grid`, e a caixa já informa.
- `hit-area` (`globals.css:207-217`) dá 24 px ou mais no toque, como o interruptor da lista.
- O esqueleto ganha uma célula com `Skeleton className="size-4"`.
- `Checkbox`: `MinusIcon` no estado parcial e as classes `data-[state=indeterminate]:border-primary`, `:bg-primary` e
  `:text-primary-foreground`, com o par `dark:`, espelhando as de `checked`.

O barrel `components/ui/index.ts` já reexporta `table` e `checkbox` por inteiro (linhas 14 e 32).

### 9.2 Arquivos do app

```
entities/
  (components)/EntitySelectionBar.tsx      novo: contagem, botões e diálogo
  (hooks)/useEntityBulkActions.tsx         novo: três mutations
  (pages)/(home)/EntitiesListClient.tsx    seleção, região de anúncio, footer
```

`useEntityBulkActions` devolve `deleteEntitiesMutation`, `restoreEntitiesMutation` e `updateEntitiesStatusMutation`. Fica
separado do `useEntityCrud`, que já tem cinco mutations e um teste com dicionário simulado.

```ts
const report = (copy: BulkCopy, total: number, applied: number, options?: AlertOptions) => {
    if (applied < total) {
        warningAlert(fill(copy.partial, { applied, total, missing: total - applied }), options);
        return;
    }
    successAlert(applied === 1 ? copy.one : fill(copy.other, { count: applied }), options);
};

const deleteEntitiesMutation = useMutation({
    mutationFn: (ids: string[]) => apiClient.entity.deleteBulk(ids),
    onSuccess: async ({ applied, changedIds }, ids) => {
        await queryClient.invalidateQueries({ queryKey: queryKeys.entities.all });
        report(messages.bulk.deleted, ids.length, applied,
            changedIds.length > 0
                ? { action: { label: messages.undo, onClick: () => restoreEntitiesMutation.mutate(changedIds) } }
                : undefined);
    },
    onError: (error) => errorAlert(formatClientError(error)),
});
```

O aviso parcial da exclusão também oferece desfazer. `changedIds` nunca passa de 100, então o desfazer cabe no teto.

`EntitiesListClient`:

```tsx
const [markedIds, setMarkedIds] = useState<string[]>();
const marked = new Set(markedIds);
const selectedIds = entities.filter((row) => marked.has(row.id)).map((row) => row.id);
const canSelect = !isImpersonating;
const overLimit = selectedIds.length > ENTITY_BULK_MAX_IDS;

<Container footer={canSelect && selectedIds.length > 0 ? <EntitySelectionBar … /> : undefined} …>
  <div ref={listRef} …>
    {canSelect ? <p aria-atomic="true" className="sr-only" role="status">{selectionStatus}</p> : null}
    <Table<EntityDTO>
        selection={canSelect ? { selectedKeys: selectedIds, onChange: changeMarked, getRowName: (row) => row.name } : undefined}
        …
```

`markedIds` começa `undefined` para a região de anúncio ficar vazia antes do primeiro uso, sem efeito extra. Como o
`Table` avisa `[]` em toda busca, `changeMarked` preserva esse `undefined`:

```tsx
const changeMarked = (keys: string[]) =>
    setMarkedIds((current) =>
        current === undefined && keys.length === 0 ? current : keys
    );
```

Pontos de atenção no diálogo de exclusão:

- `AlertDialog` com `size="sm"`, `Button variant="destructive"` com `loading` e cancelar desabilitado durante a
  requisição, como em `action-menu.tsx:227-265`. Não fecha com Escape enquanto exclui.
- No sucesso, a barra é desmontada junto com o diálogo. O Radix ainda chama `onCloseAutoFocus` depois da desmontagem, em
  um `setTimeout` de 0 ms. O handler faz `preventDefault()` e foca o botão "Excluir" se ele existir; se não, foca
  a caixa do cabeçalho (`data-slot="table-select-all"`) ou, sem linhas, o campo de busca (`data-slot="table-search"`).
- As mutations ficam na página, e não na barra. O recarregamento da lista pode tirar as linhas e desmontar a barra antes
  de os callbacks do `mutate` rodarem.
- `isPending` das três mutations e do interruptor individual compõe o bloqueio da barra.

### 9.3 Documentação

| Arquivo | Mudança |
|---------|---------|
| `apps/app/CLAUDE.md`, "Tabelas e listas" | uma linha sobre `selection` e a barra pelo `footer` do `Container` |
| `packages/CLAUDE.md`, divergências do shadcn | ícone e fundo do estado parcial na linha de `checkbox.tsx` |
| `docs/SECURITY.md:223` | uma requisição de lote conta como uma no orçamento padrão e grava até 100 documentos |
| `docs/PAYMENTS.md`, "Restaurar conta como criar" | em lote, voltam os que cabem, na ordem recebida |

### 9.4 Ordem de implementação

1. SDK: tipos, constante e ações.
2. API: schema, repositório, rotas, testes de rota, personificação e emulador.
3. i18n: chaves de `table`, `entities` e `apiErrors` (`/i18n-sync`). Escreva antes do front, porque o TypeScript cobra as
   chaves; no histórico elas entram depois, pela regra de commits.
4. Design system: `Checkbox`, `Table`, guarda e testes.
5. App: hook, barra, lista e testes. A barra é componente novo: passe-a pela `hallmark`, no escopo de componente.
6. Documentação e gates.

### 9.5 Plano de commits

| # | Mensagem | Conteúdo |
|---|----------|----------|
| 1 | `feat(sdk): add entity bulk actions` | tipos, constante, ações e teste |
| 2 | `feat(api): write entities in bulk within the organization` | métodos do repositório e teste de emulador |
| 3 | `feat(api): add bulk delete, restore and status routes for entities` | schema, três rotas, testes de rota e personificação |
| 4 | `feat(design-system): draw the indeterminate checkbox` | `checkbox.tsx`, guarda e linha em `packages/CLAUDE.md` |
| 5 | `feat(design-system): add optional row selection to Table` | `table.tsx` e teste |
| 6 | `feat(app): add bulk mutations for entities` | hook e teste |
| 7 | `feat(app): select entities and act on them in bulk` | barra, lista, testes e linha em `apps/app/CLAUDE.md` |
| 8 | `feat(internationalization): add bulk action copy and error code` | três idiomas |
| 9 | `docs: describe bulk writes in security and payments` | `SECURITY.md` e `PAYMENTS.md` |
| 10 | `docs(features): list-bulk-actions` | artefatos |

Os commits 5 a 7 usam chaves que só entram no 8, então o typecheck fecha no conjunto e não em cada commit.

## 10. Testes e roteiro do `/test`

### 10.1 Testes automatizados

| Arquivo | Nível | O que prova |
|---------|-------|-------------|
| `packages/sdk/__tests__/entityBulkAction.test.ts` (novo) | ação com `request` simulado | caminho, método e corpo das três ações |
| `apps/api/__tests__/entitiesRouteBulk.test.ts` (novo) | rota com repositório simulado e guard real, como `entitiesRouteRestore.test.ts` | 101 ids: `BULK_LIMIT_EXCEEDED` sem chamar o repositório; 100: passa; repetidos chegam uma vez; vazio, não texto e `enabled` ausente: `VALIDATION_FAILED`; organização do contexto e limite repassados; `applied: 0`: 200 |
| `apps/api/__tests__/entitiesRouteImpersonation.test.ts` | rota | 403 nas três e nenhuma escrita |
| `apps/api/__tests__/entityBulk.emulator.test.ts` (novo) | emulador | ver abaixo |
| `packages/design-system/__tests__/tableSelection.test.tsx` (novo) | componente | sem `selection`, nenhuma caixa; marcar e desmarcar; cabeçalho só nas visíveis; parcial com `aria-checked="mixed"`; busca limpa; troca de página limpa; `dataSource` maior preserva; nome acessível; esqueleto e vazio desabilitam o cabeçalho |
| `packages/design-system/__tests__/shadcnDivergences.test.ts` | leitura do arquivo | estado parcial do `checkbox.tsx` |
| `apps/app/__tests__/useEntityBulkActions.test.tsx` (novo) | hook | singular, plural e parcial; desfazer manda só `changedIds`; sem `changedIds`, sem botão; estado escreve em todas as páginas e ajusta o resumo por `changedIds.length` sem invalidar; parcial invalida; erro avisa e não toca no cache |
| `apps/app/__tests__/entitiesListSelection.test.tsx` (novo) | componente com `Table` real e hooks simulados | barra aparece e some; um diálogo com a contagem; 101 marcadas bloqueiam e avisam; linha que some sai da contagem; linha que some, busca digitada e linha de volta: não volta marcada; buscar sem nada marcado não anuncia "Seleção limpa"; seleção sai no sucesso e fica no erro; foco após limpar, excluir e cancelar; região de anúncio |
| `apps/app/__tests__/entitiesListReadOnly.test.tsx` | componente | personificando, sem `selection` e sem barra. O arquivo precisa simular o hook novo, senão falha por falta de `QueryClientProvider` |
| paridade de i18n | já existe | chaves nos três idiomas |

**Por que emulador no repositório.** O objeto do teste é a infraestrutura: `getAll` com máscara, `count()` e escrita na
mesma transação. O Firestore simulado de `baseRepository.test.ts` não tem `runTransaction` nem `getAll`, e simular os
dois provaria a simulação. O precedente é `entityPlanLimit.emulator.test.ts`. Casos:

1. Lote com registro próprio, já excluído, de outra organização, sem carimbo, inexistente e id malformado: contagem certa
   e os alheios idênticos, inclusive `updatedAt`.
2. Excluir cinco e restaurar cinco: lista e resumo voltam ao valor inicial.
3. Estado: só quem muda recebe `updatedAt` novo.
4. Limite com duas vagas e cinco excluídos: voltam os dois primeiros da ordem pedida; registro já ativo não gasta vaga.
5. Restauração em lote disputando vagas com uma criação, em rodadas: os ativos nunca passam do limite.

Sem spec nova no Playwright: os fluxos ficam cobertos por componente, hook e emulador, e pela passada do `/test`.
`entityCrud.spec.ts` procura linhas por texto e botões por nome, então a coluna nova não deve quebrá-lo. O CI confirma.

### 10.2 Roteiro do `/test`

| # | Fluxo | Como produzir | Esperado |
|---|-------|---------------|----------|
| 1 | Marcar cinco, excluir, desfazer | seed e registros de QA no emulador | uma confirmação com "5", aviso com desfazer, cinco de volta, painel inicial com o total anterior |
| 2 | Marcar uma só | idem | singular na barra, no diálogo e no aviso |
| 3 | Ativar e desativar com estados misturados | alternar algumas antes | interruptores mudam sem recarregar a lista; "Ativas" do painel confere com `GET /entities/summary` |
| 4 | Parcial na ação | com três marcadas, excluir uma pela API e desativar | aviso com 2 de 3 e a lista se atualiza |
| 5 | Excluir com uma já excluída por fora | idem | aviso cheio, sem alerta de parcial; desfazer devolve só as outras |
| 6 | Parcial no desfazer | `ENTITY_FREE_LIMIT` com as chaves da Stripe de teste, como no relatório de `plan-usage-limits`; excluir, criar até quase encher, desfazer | voltam os que cabem, do topo da lista; aviso com quantos não voltaram |
| 7 | Mais de 100 | 101 registros no emulador, carregar tudo, caixa do cabeçalho | barra avisa, ações bloqueadas, limpar funciona; desmarcar uma libera |
| 8 | API com 101 ids e com id de outra organização | `curl` | 400 `BULK_LIMIT_EXCEEDED` sem alteração; id alheio intacto e fora da contagem |
| 9 | Busca e "carregar mais" | mais de 20 registros | digitar limpa; carregar mais mantém e o cabeçalho fica parcial |
| 9b | Marca escondida pelo filtro | marcar A, excluir A pelo menu da linha, buscar outro termo e desfazer em até 8 s | A volta à lista sem marca, e a barra não aparece |
| 10 | Só teclado | Tab e espaço | marca, chega à barra, aciona, foco nos destinos da seção 6.3; registrar quantos Tabs separam a última linha marcada da barra |
| 11 | Personificação | admin vendo a conta comum | sem caixas e sem barra; `curl` nas três rotas dá 403 |
| 12 | Falha de rede | derrubar a API com itens marcados | aviso de erro, seleção mantida, foco preservado |

Matriz: claro e escuro, 390 px e 1440 px, três idiomas. Em 390 px, meça se avatar e nome ainda aparecem sem rolar, a
altura da barra (até 80 px, inclusive em espanhol acima do teto) e se o aviso não a cobre. Confira o contraste do estado
parcial e da linha marcada. Rode `/impeccable audit` na lista de entidades. A leitura por leitor de tela real fica como
não verificada se o ambiente não tiver um; nesse caso, registre o conteúdo da região `role="status"`.

Regressão: as outras telas com `Table` (membros, convites, sessões, atividade, créditos, compras, auditoria, usuários)
não mudam. Basta uma delas no navegador; o teste de componente cobre a ausência das caixas.

### 10.3 Critérios de aceite a derivar

O `/test` escreve o arquivo no formato da §9.1 do guia. Os casos que não podem faltar: os nove itens do corte, os cinco
sinais de pronto da spec, as linhas da tabela da seção 4, duplo clique na ação (uma requisição só), lista vazia depois de
excluir tudo, nome muito longo na caixa da linha e a tabela sem `selection`.

## 11. Decisões tomadas sem você

| # | Decisão | Alternativa descartada | Regra | Tipo |
|---|---------|------------------------|-------|------|
| D1 | Três rotas `POST /entities/bulk/delete`, `/restore` e `/status` | uma rota com campo `action`; `DELETE` com corpo | `repo_pattern` | técnica |
| D2 | Resposta `{ applied, changedIds }`; o desfazer usa `changedIds` | só a contagem, com o desfazer mandando os ids marcados, o que traria de volta registro excluído por outra pessoa | `spec` | técnica |
| D3 | Registro já no estado pedido conta como aplicado; registro excluído conta como não aplicado em ativar e desativar | contar só o que mudou, com aviso falso de lote parcial | `least_impact` | produto |
| D4 | `BULK_LIMIT_EXCEEDED` com 400, medido antes de tirar repetidos | `VALIDATION_FAILED`, cujo texto é só "Dados inválidos." | `spec` | técnica |
| D5 | Uma transação por lote, em método próprio do `EntityRepository`; `deleteBulk` da base fica intocado | expor ou corrigir o `deleteBulk`; método genérico na base antes do segundo recurso | `repo_pattern` | técnica |
| D6 | Quando não cabem todos no plano, voltam os do topo da lista (os mais novos) | os mais antigos primeiro; recusar o desfazer inteiro | `least_impact` | produto |
| D7 | Restauração parcial, ou de zero registros, responde 200 com a contagem | 403 `PLAN_LIMIT_REACHED` quando nenhum cabe | `spec` | técnica |
| D8 | Barra no rodapé fixo, pela prop `footer` do `Container` | barra entre a busca e a tabela, que empurra as linhas ao aparecer | `repo_pattern` | técnica |
| D9 | Abaixo de 640 px os botões da barra mostram só o ícone, com nome acessível | duas linhas de botões, que passam da reserva de 80 px | `least_impact` | produto |
| D10 | A caixa do cabeçalho marca todas as visíveis mesmo acima de 100, e a barra bloqueia | marcar só as 100 primeiras | `spec` | produto |
| D11 | Qualquer mudança na busca limpa a seleção; trocar de página na paginação local também | manter marcadas linhas fora da tela | `spec` | produto |
| D12 | Depois de qualquer ação concluída a seleção é limpa; em erro, fica | manter a seleção depois de ativar ou desativar | `least_impact` | produto |
| D13 | A seleção efetiva é o cruzamento dos ids marcados com a lista carregada | sincronizar por efeito a cada recarregamento | `least_impact` | técnica |
| D14 | Ativar e desativar em lote esperam a API e então escrevem no cache; só invalidam se o lote foi parcial | atualização otimista com reversão pela foto da lista | `repo_pattern` | técnica |
| D15 | Orçamento padrão de rate limit | lista estrita, que divide 20 por minuto com o login | `repo_pattern` | técnica |
| D16 | A confirmação diz que dá para desfazer por alguns segundos e usa "Excluir" e "Cancelar" | repetir "não poderá ser recuperado", com "Sim" e "Não", da exclusão individual | `repo_pattern` | produto |
| D17 | Aviso parcial em "rótulo: número", com quantos ficaram de fora e sem o motivo | frase com plural por idioma; citar o limite do plano | `spec` | produto |
| D18 | Repositório testado no emulador | ampliar o Firestore simulado com transação e `getAll` | `repo_pattern` | técnica |

`.claude/cycle-policy.md` não decide nenhum desses pontos diretamente. Ela pesou em três limites do plano: respeitar o
corte, não adotar dependência nova e não refatorar código vizinho.

## 12. Riscos

- **Escrita amplificada.** Uma pessoa autenticada pode gravar 6 000 documentos por minuto. O alcance é a própria
  organização, e o custo é a cota do fork. Fork sensível a isso baixa `ENTITY_BULK_MAX_IDS`.
- **Resposta perdida.** Se a rede cair depois de a transação gravar, a tela mostra erro e a exclusão aconteceu. Repetir
  é seguro, mas o segundo lote volta com `changedIds` vazio e sem desfazer. A exclusão individual tem o mesmo limite.
- **Janela de 8 segundos.** O que não couber no plano ou não for desfeito a tempo não volta pela tela. A spec aceita.
- **Teclado.** A barra vem depois da tabela na ordem de foco. Numa lista longa são muitos Tabs até ela. O roteiro mede;
  se incomodar, um atalho é outra tarefa.
- **390 px.** A coluna nova toma 40 px, e os botões viram ícones. A leitura do código não basta para aprovar.
- **Contenção com outras specs.** `server-side-list-search` e `list-column-sorting` também mexem no `Table`. Este plano
  não altera `base.repository.ts`, o que reduz a colisão prevista na spec.

## 13. Pós-entrega

Nenhuma variável, índice, regra ou webhook. Reverter é reverter o código: o formato gravado é o mesmo da ação
individual. Um fork que copiou `entity` ganha seleção na própria lista passando `selection` ao `Table` e criando as três
rotas do recurso dele.

## 14. Achados fora do escopo

- `packages/internationalization/translations/components/ui/action-menu.ts:7-8` (e os pares em en e es) diz que o
  registro excluído "não poderá ser recuperado". Para `entity` isso deixou de ser verdade com o desfazer, e a lista passa
  a ter duas confirmações com mensagens opostas.
- `apps/api/(shared)/repositories/base.repository.ts:264-270`, `:291-297` e `:360-362`: `createBulk`, `updateBulk` e
  `deleteBulk` não têm chamador em rota, não são atômicos e não conferem posse. `AuditEventRepository` já sobrescreve
  os dois últimos para lançar erro (`audit-event.repository.ts:284-292`). Remover evita que um fork os exponha.
- `useEntityCrud.tsx:169-187`: a reversão do interruptor devolve a lista inteira de antes do clique. Dois interruptores
  em paralelo, com falha do primeiro, desfazem o segundo na tela.
- `docs/GLOSSARY.md:48` ainda diz que trocar o usuário personificado exige `window.location.reload()`, e
  `apps/app/CLAUDE.md` proíbe isso em favor de `router.refresh()`.
