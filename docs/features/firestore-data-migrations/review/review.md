# Migrações de dados versionadas para o Firestore: revisão

Aprovada com correções. Nenhum achado bloqueante em `migrate.mjs` nem nas migrações. As correções são todas de
documentação; a mais séria evitava que uma restauração deixasse dado na forma antiga sem aviso.

## Branch

`feat/firestore-data-migrations`, nomeada pelo board e reutilizada. Passou no regex de nome. Base `origin/main`,
já sincronizada.

## Achados

| Sev. | Onde | Problema | Ação |
|---|---|---|---|
| 🟡 | `docs/BACKUP.md:143` | O passo 5 dizia que o registro volta à data do backup. Isso só vale na restauração no lugar. No export e import, que não apaga documento, o registro de uma migração aplicada depois do backup continua lá e os documentos voltam à forma antiga. `migrate` responderia "No pending migrations." | corrigido |
| 🟡 | `docs/PRE-PRODUCTION.md:168` | Dizia que quem rodou os `backfill-*` veria 0 documentos mudados. O roteiro antigo só rodava `--collection=entity`; a migração cobre `user` também, então a contagem pode ser maior que 0 | corrigido |
| 🟢 | `docs/PRE-PRODUCTION.md:180` | Dizia que cada coleção é lida uma vez por execução. `entity` está em duas migrações e é lida duas vezes | corrigido |
| 🟢 | `CHANGELOG.md:133` | O item `server-side-list-search` mandava rodar só `pnpm --filter api migrate`, que simula e não grava | corrigido |
| 🟢 | `apps/api/scripts/migrate.mjs:154-159` | Se o `patch` ou a conversão lança, a mensagem cita o último documento da página anterior, e o culpado é um entre até 100. Atende ao corte ("diz onde parou"), mas um documento malformado custa a ser achado | registrado |
| 🟢 | `apps/api/scripts/migrate.mjs:227-229` | Um `--rerun` que falha mantém o registro anterior. Quem repetir sem `--rerun` verá "No pending migrations.". A mensagem manda repetir o comando, o que resolve | registrado |
| 🟢 | `develop/handoff.md`, "Comportamento medido" | Atribui a simulação ao teste de emulador, mas `dataMigrations.emulator.test.ts` só chama com `apply: true`. A simulação está coberta pelo Firestore falso e pela CLI com o banco vazio | vai para o `/test` |

## Conferido no código

- **Simulação.** Há dois pontos de escrita, `batch.commit()` (`migrate.mjs:126-128`) e o `set` do registro
  (`:178-183`), os dois sob `if (apply)`. O `batch.update` da simulação só enfileira em memória.
- **Confirmação.** `parseArgs` é estrito: `--apply=false`, argumento solto e flag desconhecida são recusados. Num
  projeto real, `--apply` sem `--project` igual ao do ambiente termina antes de `initializeApp`.
- **Projeto exibido é o gravado.** O SDK usa o `projectId` da credencial, que é o mesmo valor do cabeçalho, antes de
  olhar `GOOGLE_CLOUD_PROJECT`. Com `FIRESTORE_EMULATOR_HOST`, o host do emulador vence qualquer configuração. Só o
  host do Auth preenchido é recusado.
- **Falha e retomada.** O erro sai da fila com código 1 antes do `set`. A repetição relê do início, e o `patch` devolve
  `null` para o que já foi convertido.
- **Lotes.** Até 100 escritas por commit, com ordenação por id e cursor.
- **Equivalência.** As três conversões produzem os mesmos campos que os scripts removidos. Diferenças: `user` entrou
  na de instantes, a leitura agora é paginada e cada escrita tem precondição `lastUpdateTime`.
- **Execuções simultâneas.** As duas podem começar. A precondição derruba a que gravar sobre uma leitura velha; na
  pior hipótese, `changed` fica com a contagem da segunda.
- **Registro.** `dataMigration` cai no `deny-all` de `firestore.rules`, não guarda dado de pessoa e não precisa entrar
  na exportação nem no expurgo de conta.
- **Segurança.** A revisão focada não achou caminho de um usuário do produto até o comando, que exige a service
  account. A saída traz id do projeto, nomes, contagens e id de documento; chave e e-mail da conta não são impressos.

## Raio de impacto

Nenhum contrato de `packages/*`, rota ou DTO mudou. Saem os comandos `backfill-instants`, `backfill-audit-levels` e
`backfill-search-terms`. Não sobrou referência de código a eles. Ficaram de propósito a entrada da 1.0.0 no
`CHANGELOG.md:332-333`, com o aviso de substituição em "Não lançado", e o histórico em `specs/reference/AUDIT.md`.

O corte da spec está coberto. Ela fala em dois backfills; o terceiro entrou por decisão do plano.

## Verificar no `/test`

Tudo no emulador.

1. Simulação com dado real não grava. Semeie `entity`, `user` e `auditEvent` na forma antiga, guarde o `updateTime` de
   cada documento, rode `pnpm --filter api migrate` e compare. `dataMigration` tem de continuar vazia.
2. `--apply` converte e registra. Confira campos, `updatedAt` com o mesmo instante e três registros com `appliedAt`,
   `scanned` e `changed`. A segunda vez responde "No pending migrations.".
3. Recusa na CLI com credencial inventada e hosts de emulador vazios: `--apply` sem `--project` e com `--project`
   errado. Espere exit 1 e nenhuma conexão. Não use `--apply` com o id igual.
4. Ctrl-C no meio de alguns milhares de documentos e repetição: mesmo total, todos convertidos.
5. Duas execuções de `--apply` ao mesmo tempo: nenhum documento fica na forma antiga depois de repetir a que falhar.
6. `--rerun` da migração de termos depois de apagar `searchTerms` de um registro: 1 alterado.
7. Cenário do import: aplique, devolva um documento à forma antiga sem apagar o registro e rode `migrate`. Ele não
   aparece como pendente, e `--rerun` o corrige.

## Lacunas de teste

| Lacuna | Situação |
|---|---|
| Bloco `main` de `migrate.mjs` sem teste automatizado (herdada) | aberta; o item 3 acima cobre à mão |
| Projeto real: permissão, cota e tempo (herdada) | fora do escopo do `/test`; é pendência de infra |
| Simulação contra o emulador com documentos | aberta |
| Falha ao gravar o registro depois de converter tudo | aberta; o Firestore falso resolve |
| `--rerun` que falha no meio | aberta; o Firestore falso resolve |

## Decisões

| Decisão | Regra | Produto |
|---|---|---|
| Corrigir o roteiro de restauração pela documentação, com `--rerun`, sem mudar o comando | `least_impact` | não |
| Deixar como estão as mensagens de erro de `patch` e de `--rerun` | `least_impact` | não |
| Manter a entrada da 1.0.0 no changelog | `repo_pattern` | não |

Nenhuma decisão em aberto.

## Fora do escopo

`create-dev-admin` com um só host de emulador preenchido (`apps/api/scripts/create-dev-admin.mjs:120`,
`emulatorTarget.mjs:51-52`) conta como emulador e pula `--allow-real-project`. O serviço sem host vai para o projeto
real se a máquina tiver credencial padrão do Google.

## Gates

| Comando | Resultado |
|---|---|
| `pnpm --filter api typecheck` | exit 0 |
| `pnpm check` | exit 0, 2173 arquivos |
| `pnpm unused` | exit 0; só avisos, nenhum cita `migrat` |

Repetidos depois das correções, com o mesmo resultado. A paridade de i18n não se aplica. Nenhum teste foi rodado e o
`migrate` não foi executado.

## Plano de commits

1. `docs: fix the data migration steps after a restore`: `docs/BACKUP.md`, `docs/PRE-PRODUCTION.md`, `CHANGELOG.md`
2. `docs(features): firestore-data-migrations`: `docs/features/firestore-data-migrations/STATE.md`,
   `docs/features/firestore-data-migrations/review/review.md`

Commits realizados:

- `26b94301` docs: fix the data migration steps after a restore
- `docs(features): firestore-data-migrations`, o commit que traz este arquivo

Os dois vão para `origin/feat/firestore-data-migrations` no fim desta etapa.
