# API (`apps/api`)

Regras de escopo para a API Next — rotas, validação, auth na borda. O Claude carrega este arquivo automaticamente ao trabalhar em `apps/api`. Veja também o [`CLAUDE.md`](../../CLAUDE.md) raiz (regras de ouro) e o [`AGENTS.md`](../../AGENTS.md) (padrões detalhados). Recurso de referência: `entity` (`app/(routes)/entities/`).

## Rotas

- Handlers em `app/(routes)/...`. Um arquivo por responsabilidade HTTP clara (REST-ish).
- Validar input na borda (Zod); responder com códigos HTTP corretos e corpos consistentes.

## Camadas

- **Guards** (`app/(guards)`): auth/session antes da lógica (`requireOrganizationApi` para dado da organização, `requireCommonPanelApi`, `requireOwnAccountApi` para a conta e os avisos da própria pessoa — aceita também o admin sem personificação —, `requireAccountDataRightsApi` para exportar e excluir a conta sem exigir e-mail confirmado, `requireAdminApi`). Para rota `[id]`, parametrize com `RouteIdParamsContext`.
- **Repositórios / adapters** (`(shared)/repositories`): isolam persistência; contratos alinhados ao `@repo/sdk` na borda. Entrada/saída "crua" do Firestore ainda pode exigir normalização mínima (ex.: `Timestamp` → ISO); evite camadas DTO redundantes (`findDtoById`) quando a rota já valida posse.
- **Mappers** (`(shared)/mappers`): use quando DTO de API ≠ modelo interno; para recursos simples prefira um helper pequeno no repositório em vez de ficheiros só para isso.

## Helpers HTTP compartilhados (`(shared)/lib`)

- `parseRequestJson(req)` — body JSON com `VALIDATION_FAILED` padronizado: 400 em falha de parse, 413 acima de 100 KiB (`REQUEST_JSON_MAX_BYTES`).
- `omitUndefined(partial)` — PATCH que não sobrescreve campos omitidos pelo cliente (remove entradas `undefined` antes do `update`).
- `resolveIdFromContext` + tipo `RouteIdParamsContext` (`resolve-route-id.ts`) — rotas dinâmicas `[id]` com `params` síncrono ou `Promise`.

## Mappers e repositórios Firestore

- Mappers em `(shared)/mappers/`: interface `MapperInterface<Entity, DTO>`, classe base `Mapper<Entity, DTO>` (sem camada domain), `AllOptional` via `@repo/shared/utils`. Reutilize `stringIfExists` e `normalizeFirestoreInstant`.
- Repositório por recurso: classe `<Recurso>Mapper` + instância exportada; repositório estende `BaseRepository<DTO>` passando o mapper no `super` (3.º arg). Repositórios sem normalização (ex.: `organization`) mantêm só `super(db, tabela)`.
- Busca em listagem: os campos vão em `(shared)/lib/searchable-fields.mjs` e o repositório expõe um método sobre `paginateSearch`. Os termos são gravados pelo `BaseRepository`; gravação que não passa por ele deixa o registro fora da busca.
- Consulta nova é conferida contra `firestore.indexes.json` por `__tests__/firestoreIndexes.test.ts`. A varredura chama cada método com tudo que é opcional e sem nada. Método com dois ou mais filtros opcionais, ou com filtros num tipo nomeado, entra nos casos explícitos do teste em todas as combinações.
- `PUT` que recebe `expectedUpdatedAt` grava por `updateIfUnchanged(patch, versão, alcança)` do `BaseRepository`, que confere posse e versão na transação da escrita. Sem a versão (interruptor, lote, cliente antigo), `update`. Método próprio que já abre transação usa `isSameVersion` e `editOver`.
- `POST` após `create`: pode devolver diretamente o DTO retornado pelo repositório.
- `PUT` opcional: resposta mínima `{ data: { id } }` quando não for necessário devolver o registo completo.

## Migrações de dados

- Mudou a forma de documento já gravado: crie `migrations/<AAAAMMDDHHmm>-<descricao-em-kebab>.mjs` com `collections` (coleções a percorrer) e `patch(data, collection)`, que devolve os campos a gravar ou `null`. O `pnpm --filter api migrate` pagina, simula, grava e registra (`docs/PRE-PRODUCTION.md` §1.4).
- O `patch` precisa ser idempotente: uma falha no meio é resolvida repetindo o comando.
- A migração roda depois do deploy, então o código novo lê a forma antiga. Não toque em `updatedAt`.
- Cubra o `patch` em `__tests__/dataMigrationPatches.test.ts`. Não renomeie arquivo já aplicado.
- A migração só atualiza documento existente. Criar documento ou mover dado entre coleções não cabe no contrato.

## Segurança e i18n

- Repetir checagens de permissão mesmo que o front já restrinja rotas. Cheque o escopo em todo handler que recebe id. Recurso da organização (dado de negócio, como `entity`): `requireOrganizationApi` + predicado no repositório (`findInOrganization(id, ctx.organization.organizationId)` → `null` → 404). Recurso da pessoa (como `notification`): `row.userId !== ctx.subjectProfile.id` → 404. Ver "Escopo de dados: organização" em `docs/ARCHITECTURE.md`.
- Respostas de erro para o cliente expõem um **`error.code`** estável (ex.: `ENTITY_NOT_FOUND`, `VALIDATION_FAILED`), nunca stack trace nem mensagens internas como copy principal.
- Ao adicionar um código de erro novo, adicione a mesma chave nos três idiomas em `translations/packages/shared/utils.ts` (`apiErrors`) — use a skill `/i18n-sync`.

## Compartilhamento

- Código usado só pela API fica em `(shared)/...` ou em pacote `@repo/*` se for útil a outros apps.
- **Não importar componentes React de `apps/app` na API.**
