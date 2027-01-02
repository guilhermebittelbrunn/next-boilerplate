# Migrações de dados versionadas para o Firestore: handoff

`pnpm --filter api migrate` existe, os três backfills viraram migrações e os scripts antigos saíram. Nada foi commitado.

## Blueprint para arquivos

| Item | Arquivos |
|---|---|
| Comando | `apps/api/scripts/migrate.mjs` (novo), `apps/api/package.json` |
| Migrações | `apps/api/migrations/202609162335-normalize-instants.mjs`, `202611271636-fill-audit-levels.mjs`, `202612251339-fill-search-terms.mjs` |
| Removidos | `apps/api/scripts/backfill-{instants,audit-levels,search-terms}.mjs`, `auditLevelPatch.mjs`, `searchTermsPatch.mjs` |
| Testes | novos `apps/api/__tests__/migrateCommand.test.ts`, `dataMigrationPatches.test.ts`, `dataMigrations.emulator.test.ts`; removidos `auditLevelBackfill.test.ts`, `searchTermsBackfill.test.ts`, `searchTermsBackfillScript.test.ts` |
| Regras e comentários | `apps/api/CLAUDE.md`, `apps/api/(shared)/lib/searchable-fields.mjs` |
| Knip | `knip.jsonc` |
| Documentação | `docs/FORKING.md`, `docs/PRE-PRODUCTION.md` (§1.4, §1.12, §1.13), `docs/BACKUP.md`, `docs/feature-analysis-guide.md`, `CHANGELOG.md`, `.claude/skills/spec-audit/SKILL.md` |

## Contrato

Nada em `packages/*`. Sem rota, DTO, código de erro, chave de i18n, variável de ambiente, índice ou regra. A coleção nova é `dataMigration`, e a API não a lê.

Quebra para o fork: os três comandos `backfill-*` saíram. O item em "O que o fork precisa fazer" do `CHANGELOG.md` diz o que rodar no lugar.

## Desvios do plano

- `migrate.mjs` e as migrações são o código da seção 10, menos o comentário `/** Returns the exit code. */`, que só repetia a função.
- No `docs/BACKUP.md`, o passo de rodar as migrações entrou como item 5 de "Restaurar", e apagar o banco temporário passou a ser o 6.
- Em `docs/PRE-PRODUCTION.md` §1.4 há dois itens de checklist (projeto de referência e fork), no formato das seções vizinhas.
- `apps/api/CLAUDE.md` também diz que a migração só atualiza documento existente.

## Atalhos deliberados

Os três vêm do plano (seções 3.6 a 3.10):

- Sem retomada de ponto salvo. Cada execução relê as coleções desde o início; base maior que a cota diária de leitura não termina no plano Spark.
- Sem trava contra duas execuções simultâneas. A precondição `lastUpdateTime` impede sobrescrever, mas `changed` no registro pode ficar com a contagem da segunda.
- A migração não cria documento nem move dado entre coleções. Ampliar o contrato quando aparecer o primeiro caso.

## Skills de design

Nenhuma: o diff não tem UI.

## Validação

`JAVA_HOME` apontando para o JDK 21 nos comandos com emulador.

| Comando | Resultado |
|---|---|
| `pnpm --filter api typecheck` | exit 0 |
| `pnpm check` | 2173 arquivos, nenhum erro |
| `pnpm unused` | exit 0, nenhuma linha citando `migrat` |
| `pnpm test:changed` | exit 0: `apps/api` 290 arquivos e 4137 testes; emulador (relacionados) 36 arquivos e 163 testes; `scripts/` passou |
| `pnpm --filter api test:emulator __tests__/dataMigrations.emulator.test.ts` | 2 de 2 |
| `vitest run` dos dois arquivos unitários novos | 30 de 30 (11 de patch, 19 do comando), antes do ajuste de lint; depois rodaram dentro do `test:changed` |

Paridade de i18n não se aplica.

## Comportamento medido

- Simulação, edição concorrente, `deletedAt == null` e ordenação por `createdAt`: `dataMigrations.emulator.test.ts`. O documento editado entre a leitura e a escrita fica como está, a saída traz `FAILED_PRECONDITION`, nada é registrado, e a repetição calcula o patch sobre o valor novo.
- Páginas de 100, 100 e 50, falha na segunda página e repetição, `--rerun`, registro sem arquivo, alvo e argumentos: `migrateCommand.test.ts`, com Firestore falso.
- CLI de verdade contra o emulador (`firebase emulators:exec --only firestore`), com o banco **vazio**: `migrate` lista as três e simula; `--apply` termina com exit 0; a segunda vez responde "No pending migrations."; `--rerun` da migração de termos simula; `--project=other` e só o host do Auth terminam com exit 1.

## A verificar no `/test`

- CLI com documentos na forma antiga em `entity`, `user` e `auditEvent`: contagens da simulação, documentos convertidos e três registros em `dataMigration` com `appliedAt`, `scanned` e `changed`. No smoke, as duas gravações de semente por REST voltaram 404, então a CLI só rodou com o banco vazio.
- Ctrl-C no meio de uma base de alguns milhares e repetição: mesmo número de documentos, todos convertidos.
- `--apply` com credencial inventada e sem `--project`, e com `--project` errado, pela CLI: recusa sem rede. Hoje só há o teste unitário de `resolveTarget` e `readArgs`.
- `--rerun` depois de apagar `searchTerms` de um registro: 1 alterado.

## Lacunas de teste

- O bloco `main` de `migrate.mjs` (inicialização do Admin SDK e cabeçalho da saída) não tem teste automatizado.
- Projeto real: permissão da service account, cota e tempo em base grande não foram medidos.

## Pendências

- Infra: no projeto de referência e em cada fork em produção, depois do deploy, rodar `pnpm --filter api migrate`, conferir projeto e contagens e repetir com `--apply --project=<id>`.
- Decisões em aberto: nenhuma nova. As 15 da seção 13 do plano valem como estão.
