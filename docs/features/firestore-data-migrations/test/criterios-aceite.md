# Critérios de Aceite (Checklist)

Legenda: ✅ medido e aprovado, ❌ reprovado, 🔒 não verificado. Os itens marcados com ✅ foram medidos no emulador do
Firestore.

- [x] **O comando lista e simula as pendentes do projeto apontado** ✅
  Contra um emulador sem registro, `pnpm --filter api migrate` lista as três migrações em ordem de data, mostra o tamanho
  de cada coleção e quantos documentos mudariam. Nenhum documento muda, nem o `updateTime`, e `dataMigration` continua
  vazia.

- [x] **Só grava com confirmação explícita** ✅
  No emulador basta `--apply`. Num projeto real, `--apply` sem `--project` sai com 1, e um `--project` vazio ou diferente
  do id do ambiente também, na simulação inclusive. A recusa acontece antes de qualquer conexão.

- [x] **Emulador configurado pela metade é recusado** ✅
  Só `FIREBASE_AUTH_EMULATOR_HOST` preenchido sai com 1 e diz qual variável falta. Emulador sem id de projeto e ambiente
  sem nenhuma credencial também saem com 1.

- [x] **Argumento desconhecido não vira aplicação** ✅
  `--aply`, `--apply=false` e um argumento solto saem com 1 e mostram o uso. `--rerun=` vazio, pendente ou inexistente
  sai com 1 sem rodar nada.

- [x] **Migração aplicada fica registrada e não roda de novo** ✅
  Cada uma vira um documento em `dataMigration` com `appliedAt`, `scanned` e `changed`. A segunda execução com `--apply`
  responde "No pending migrations.", sai com 0 e não altera documento.

- [x] **Os três backfills viraram migrações com o mesmo efeito** ✅
  Instante em texto vira `Timestamp` com o mesmo instante e `deletedAt` ausente vira `null` em `entity` e `user`. Evento
  sem nível recebe `"sensitive"` e o que já tinha `"critical"` fica como está. Registro de `entity`, inclusive excluído,
  recebe os termos de busca.

- [x] **Falha no meio para a fila e diz onde parou** ✅
  Quando um documento faz a migração lançar ou o Firestore recusa o lote, as seguintes não começam e a saída é 1. A
  mensagem traz a migração, a coleção, o último documento da página concluída e as contagens. As anteriores ficam
  registradas e a que falhou não.

- [x] **Repetir depois de uma interrupção termina sem duplicar** ✅
  Depois de uma falha ou de SIGINT, a repetição altera o que faltava e registra, com o mesmo número de documentos. Se só a
  gravação do registro falhou, a repetição altera 0 e registra.

- [x] **Execução simultânea e edição concorrente não sobrescrevem** ✅
  O documento editado entre a leitura e a escrita faz a página falhar com `FAILED_PRECONDITION`. Com duas pessoas
  aplicando ao mesmo tempo, uma termina, a outra sai com 1, e nenhum documento fica na forma antiga.

- [x] **Dá para repetir uma migração registrada** ✅
  `--rerun=<migração>` simula e, com `--apply`, grava e atualiza o registro. Um `--rerun` que falha mantém o registro
  anterior, então repetir o comando sem `--rerun` responde que não há pendentes.

- [x] **Banco já convertido pelos scripts antigos e banco vazio** ✅
  Depois dos `backfill-*` antigos, as três aparecem como pendentes e só `user` muda, porque o roteiro antigo não o cobria.
  Num banco vazio as três são registradas com 0 lidos.

- [x] **Migração do fork convive com as do core** ✅
  O arquivo de duas linhas da §1.4 do `PRE-PRODUCTION.md` roda e converte a coleção do fork, mesmo com data anterior às já
  aplicadas. Arquivo removido depois de aplicado gera aviso, e nome fora do padrão faz o comando recusar tudo.

- [x] **O roteiro de restauração deixa os dados na forma atual** ✅
  Depois de importar um export antigo sobre o banco já migrado, `migrate` não mostra pendentes e o `--rerun` das três, em
  ordem de nome, corrige tudo. Depois de apagar o banco e importar, as três voltam a ficar pendentes. Vale para o
  emulador, e a restauração gerenciada do `gcloud` não foi executada.

- [x] **O roteiro de atualização manda rodar as pendentes** ✅
  `docs/FORKING.md` tem o passo depois da publicação. Fora de `docs/features/` e `specs/`, o único `backfill-*` citado
  como comando está na entrada da 1.0.0 do `CHANGELOG.md`, e "Não lançado" avisa que ele foi substituído.

- [ ] **O comando aplica num projeto Firebase real** 🔒
  Permissão da service account, cota diária, índices e tempo em base grande só aparecem num projeto de verdade. É
  pendência de infra: simular, conferir o projeto e as contagens e repetir com `--apply --project=<id>`.

## Roteiro de teste manual

Tudo no emulador, com JDK 21 no `PATH` e um id de projeto `demo-*`.

1. Suba `pnpm emulators` e preencha `apps/api/.env` a partir do `.env.example`.
2. Pela UI do emulador (porta 4001), crie em `entity` um documento com `name: "João Árvore"`,
   `createdAt: "2026-03-01T12:00:00.000Z"` do tipo string e sem `deletedAt`. Crie um em `user` com o mesmo `createdAt` e
   um em `auditEvent` sem `level`.
3. Rode `pnpm --filter api migrate`. Esperado: três migrações listadas, "would change" em cada uma, "Nothing was written"
   e nenhum documento alterado.
4. Rode `pnpm --filter api migrate --apply`. Esperado: `createdAt` vira timestamp, `deletedAt` vira `null`,
   `searchTerms` aparece em `entity`, `level: "sensitive"` aparece no evento e surgem três documentos em `dataMigration`.
5. Repita o passo 4. Esperado: "No pending migrations.".
6. Apague `searchTerms` do documento de `entity` e rode
   `pnpm --filter api migrate --rerun=202612251339-fill-search-terms --apply`. Esperado: "1 changed".
7. Pare o emulador, suba de novo, esvazie `FIRESTORE_EMULATOR_HOST` mantendo o host do Auth e rode o comando. Esperado:
   recusa citando `FIRESTORE_EMULATOR_HOST`, saída 1. Volte o `.env` ao normal.
8. Rode `pnpm --filter api migrate --project=outro`. Esperado: "Nothing was read.", saída 1.
