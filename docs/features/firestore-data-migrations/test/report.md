# Migrações de dados versionadas para o Firestore: relatório de teste

Aprovado. Não achei defeito da tarefa. O comando foi executado de verdade contra o emulador do Firestore; a execução num
projeto real continua sem medição.

## Gates

Node 22.13.0, JDK 21.

| Comando | Resultado |
|---|---|
| `pnpm --filter api typecheck` | exit 0 |
| `pnpm test:changed` (uma vez, com os testes novos) | exit 0 |
| `pnpm check` | exit 0, 2173 arquivos |

O plano do `test:changed` foi "22 arquivos alterados desde origin/main (48cfc7c1)":

| Etapa | Resultado |
|---|---|
| `apps/api`, suíte inteira | 290 arquivos, 4141 testes |
| pacotes de `scripts/` | 169 testes (48, 72 e 49), 0 falhas |
| emulador, relacionados | 36 arquivos, 163 testes |

O comando não imprimiu a linha "Ficou para o CI". `pnpm test`, `coverage` e `e2e` não foram rodados.

Antes dele, rodei só `migrateCommand.test.ts` e `dataMigrationPatches.test.ts`: 34 de 34.

## Testes criados

Quatro casos em `apps/api/__tests__/migrateCommand.test.ts`, todos sem emulador.

| Caso | O que prova |
|---|---|
| registro que falha depois de converter | a migração continua pendente e a repetição registra com 0 alterados |
| `--rerun` que falha | o registro anterior fica |
| CLI com `--apply` num projeto real sem `--project` | o bloco `main` sai com 1 |
| CLI só com o host do Auth | o bloco `main` sai com 1 |

Os dois casos de CLI abrem um processo `node` com ambiente montado do zero e credencial falsa, e custam cerca de 0,5 s
cada. Não criei teste de emulador: `dataMigrations.emulator.test.ts` já prova a precondição e o `deletedAt == null`, que
são o comportamento que um Firestore falso não mostra.

Os patches já estavam cobertos por `dataMigrationPatches.test.ts` (11 casos).

## Execução no emulador

Subi um emulador só de Firestore na porta 8187 (hub 4487, logging 4587, websocket 9187), com um id de projeto `demo-*`
por cenário. Os dados e os scripts de apoio ficaram numa pasta temporária, já apagada.

| Cenário | Observado |
|---|---|
| Simulação com 250 `entity`, 30 `user` e 40 `auditEvent` | "255 would change", "32" e "250"; no fim, 570 leituras e 537 escritas; documentos e `updateTime` idênticos; registro vazio |
| `--apply` | 255, 32 e 250 alterados; 0 instantes em texto, 0 sem `deletedAt`, 0 sem nível, 8 `critical` intactos |
| Instantes | todo `createdAt`, `updatedAt` e `deletedAt` que era texto virou o mesmo instante; os que já eram timestamp não mudaram |
| Segundo `--apply` | "No pending migrations.", exit 0, banco idêntico |
| Banco vazio | três registradas com 0 lidos |
| `patch` lança na segunda página (data fora do intervalo) | exit 1, "after document e00099 (100 read, 90 changed)", registro vazio |
| Firestore recusa o lote na terceira migração (documento perto de 1 MiB) | exit 1, "maximum entity size is 1048576 bytes"; duas registradas; repetição altera os 150 que faltavam |
| SIGINT no grupo do `pnpm`, base de 5000 `entity` | parou na primeira migração, registro vazio; repetição converteu os 5000, mesmo total |
| Dois `--apply` ao mesmo tempo, 3000 `entity` | um saiu com 0, o outro com 1 e `FAILED_PRECONDITION`; 0 documentos na forma antiga |
| `--rerun` depois de apagar `searchTerms` de um registro | "1 would change", "1 changed", `appliedAt` atualizado |
| Scripts `backfill-*` de `origin/main` e depois `migrate` | 30 alterados (os `user`), 0 nas outras duas |
| Scripts antigos contra migrações, mesma semente | `entity` e `auditEvent` idênticos; `user` difere porque o roteiro antigo só rodava `entity` |
| Arquivo de duas linhas do fork, coleção `client` | "1 changed"; depois de removido, aviso de 1 registro sem arquivo |
| Arquivo `0004-fork.mjs` | "is not named ...", exit 1 |

### Recusas pela linha de comando

Rodei com credencial inventada, hosts de emulador vazios e a rede bloqueada por `sandbox-exec`. Todas saíram com 1:
`--apply`, `--apply --project=other`, `--project=other`, `--apply --project=`, `--apply=false`, `--aply` e um argumento
solto. Também saíram com 1: só o host do Auth, nenhum host e nenhuma credencial, emulador sem id de projeto, `--project`
errado no emulador, `--rerun=nope` e `--rerun=`. Não usei `--apply` com o id igual ao da credencial.

### Restauração

Usei o export e o import do próprio emulador, que não são o serviço gerenciado do `gcloud`.

| Cenário | Observado |
|---|---|
| Export na forma antiga, `--apply`, documento novo na forma antiga, import | 109 `entity` e 10 `user` voltaram a ter instante em texto; o documento criado depois continuou lá; registro intacto |
| `migrate` em seguida | "No pending migrations." |
| `--rerun` das três em ordem de nome | 119, 8 e 121 alterados; nada na forma antiga |
| Apagar tudo e importar o export | as três voltam como pendentes (118, 8 e 120) |

Os dois comportamentos batem com o passo 5 de "Restaurar" no `docs/BACKUP.md`.

## Itens do "Verificar no `/test`"

| Item | Veredito |
|---|---|
| 1. Simulação com dado real não grava | confirmado |
| 2. `--apply` converte, registra e não repete | confirmado |
| 3. Recusas da CLI sem conexão | confirmado |
| 4. Ctrl-C e repetição | confirmado, com SIGINT enviado ao grupo de processos |
| 5. Duas execuções simultâneas | confirmado |
| 6. `--rerun` da migração de termos | confirmado |
| 7. Cenário do import | confirmado no emulador |

Os quatro itens do "A verificar" do handoff são os de número 2, 3, 4 e 6, todos confirmados. A observação do review sobre
o handoff procede: o teste de emulador só chama com `apply: true`. A simulação foi medida à mão nesta etapa.

## Lacunas de teste herdadas

| Lacuna | Situação |
|---|---|
| Bloco `main` de `migrate.mjs` sem teste | fechada em parte: as duas recusas têm teste; inicialização do Admin SDK e cabeçalho foram medidos à mão |
| Projeto real: permissão, cota e tempo | fora do escopo; impossível sem infra externa |
| Simulação contra o emulador com documentos | fechada por medição manual, sem teste novo, porque o Firestore falso já cobre a ausência de `commit` |
| Falha ao gravar o registro | fechada com teste |
| `--rerun` que falha no meio | fechada com teste |

## Navegador, idiomas e temas

Não usei navegador: o diff não tem tela, rota, DTO nem chave de tradução. Impeccable, prints e a passada em três idiomas
não se aplicam.

## Observações sem bloqueio

- A saída do comando traz o aviso `DEP0040` (`punycode`) do Node, que vem das dependências.
- A mensagem de falha repassa o texto do SDK em inglês, como "3 INVALID_ARGUMENT: ...". Como o review já registrou, ela
  aponta a página, e o documento culpado é um entre até 100.
- A spec fala em duas migrações; são três, por decisão do plano.

## Decisões tomadas

| Decisão | Motivo |
|---|---|
| Emulador próprio na porta 8187 | não dividir a 8080 com outros cards |
| Copiar os scripts antigos de `origin/main` para `apps/api/scripts/` e apagar em seguida | medir a equivalência em vez de aceitá-la pela leitura |
| Criar e apagar em `apps/api/migrations/` o arquivo do fork e o de nome inválido | a CLI só lê a pasta real |
| Testar o bloco `main` com um processo `node` | é o nível mais barato que executa esse bloco |

## Ambiente

Subi e derrubei o emulador da porta 8187; as portas 8187, 4487, 4587 e 9187 ficaram livres. O `test:changed` subiu e
derrubou o próprio emulador nas portas 8080 e 9199, que estavam livres antes e depois. Não subi `api`, `app` nem `web` e
não toquei em projeto Firebase real. No working tree ficou só a mudança em `migrateCommand.test.ts`, além dos artefatos
desta etapa.

## Pendências de infra

No projeto de referência e em cada fork em produção, depois do deploy: `pnpm --filter api migrate`, conferir o projeto e
as contagens e repetir com `--apply --project=<id>`.
