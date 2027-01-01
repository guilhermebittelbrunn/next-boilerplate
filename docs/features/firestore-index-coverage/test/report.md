# QA: índice que falta no Firestore quebra o teste

Branch `feat/firestore-index-coverage`, sobre `origin/main` em `914bb6d5`, sem commit atrás. Status por item: ✅
aprovado · ❌ reprovado · 🔒 não verificado.

A entrega passa. Os quatro sinais de pronto da spec se confirmaram com medição própria, já com as correções do review.
Ficou um achado de severidade baixa (índice redundante reprova em vez de avisar) e a conferência em projeto real, que
não dá para fazer daqui.

## Execuções

| Comando | Resultado |
|---------|-----------|
| `npx vitest run __tests__/firestoreIndex` (antes dos testes novos) | 2 arquivos, 32 testes, todos passam, `82 of 82` |
| `pnpm test:changed --dry-run` | 17 arquivos desde `origin/main`; alvos `api` e pacotes de `scripts/` |
| `pnpm test:changed` (uma vez, com os testes novos) | `api`: 3 arquivos, 47 testes, 0 falhas; `scripts/`: passou |
| `pnpm --filter api typecheck` | sem erro |
| `pnpm check` | 1972 arquivos, sem erro |

O emulador não foi pedido pelo `test:changed` e não subiu. Ficaram para o CI o restante da suíte da `apps/api` e dos
outros workspaces, o `test:emulator`, o e2e e o job `generator` (`crud:check` completo).

## Testes criados

- `apps/api/__tests__/firestoreQueryProbe.test.ts` (novo, 8 casos): os argumentos que a varredura monta, com e sem o
  que é opcional.
- `apps/api/__tests__/firestoreIndexRules.test.ts` (de 28 para 35 casos): `isOrdered` e a recusa de `sum`/`avg`, busca
  vetorial e filtro de tipo desconhecido.

Todos são unitários e rodam sem Java. Não criei teste de emulador, porque o emulador aceita consulta sem índice e não
provaria nada. `installProbe` e a varredura não ganharam teste próprio: a consulta canário e o `firestoreIndexes.test.ts`
já os exercitam, e a sabotagem abaixo confirmou.

## Verificar no `/test`

Cada sabotagem alterou o arquivo, rodou `firestoreIndexes.test.ts` e restaurou o conteúdo original. O `git status` ao
final mostra só os dois arquivos de teste novos ou editados e os artefatos desta etapa.

| # | Item | Veredito | O que medi |
|---|------|----------|------------|
| 1 | Suíte com as correções do review | ✅ confirmado para os testes que a branch alcança | `82 of 82`, sem aviso de índice sem uso nem de exceção ociosa. A suíte inteira da API fica com o CI |
| 2 | Exceção restrita | ✅ confirmado | `deletedAt != null` e `orderBy("deletedAt")` em `entity` falham pedindo `ordered: true`; `createdAt` asc em `auditEvent` também |
| 3 | Opcional desligado | ✅ confirmado | com só `userId` + `status` + `createdAt` declarado, falha pedindo `userId` + `createdAt` desc |
| 4 | `sum` | ✅ confirmado | `feedbackRepository.totalOf`: "the rule cannot read a sum or an average" |
| 5 | Remover cada um dos 15 índices | ✅ confirmado | 15 de 15 falham, cada um com 1 caso vermelho e 3 verdes (tabela abaixo) |
| 6 | `pnpm crud` numa cópia | ✅ confirmado | cópia em `/tmp`, recurso `trialProduct`: `85 of 85` e 4 testes passam; sem o índice gerado, falha com `trialProductRepository.listByOrganization`. A cópia foi apagada |
| 7 | Tempo contra o limite de 60 s | ✅ confirmado | arquivo inteiro em 0,7 a 2,1 s no Vitest, inclusive com load 73 antes da rodada |
| 8 | SDK alterado | ✅ confirmado | desviando `requestStream`: falha do canário, 15 s por execução; sem a função: falha em 2 s. Os 4 casos ficam como não executados |
| 9 | Prefixo `api:test:` e log repetido no cache | ✅ confirmado localmente | `turbo run test --filter=api --only -- __tests__/firestoreIndexes.test`: `cache miss`, depois `cache hit, replaying logs`, com `api:test: 82 of 82 query sites checked`. O log do job no GitHub é 🔒 não verificado |

Itens que o handoff marcou como a verificar: o `pnpm crud` é o item 6, o tempo sob carga é o 7 e o prefixo no log é
o 9.

### Índices removidos um a um

| Índice | Consulta nomeada na falha |
|--------|---------------------------|
| `job` status, createdAt desc | `jobRepository.listFailedPage` |
| `creditEntry` userId, createdAt desc | `creditRepository.listPageByUserId` |
| `entity` organizationId, deletedAt, createdAt desc | `entityRepository.listByOrganization` |
| `entity` com searchTerms | `entityRepository.searchInOrganization` |
| `entity` enabled | `entityRepository.summaryByOrganization` |
| `entity` type | `entityRepository.summaryByOrganization` |
| `user` reference_id, deletedAt | `userRepository.findByReferenceId` |
| `user` deletedAt, type | `userRepository.summary` |
| `user` deletedAt, lastAccessAt | `userRepository.listReengagementCandidates`, `activitySummary` |
| `auditEvent` involvedUserIds, createdAt desc | `auditEventRepository.listPageForInvolvedUser`, `listPage` |
| `auditEvent` level, createdAt desc | `auditEventRepository.listPage` |
| `auditEvent` involvedUserIds, level, createdAt desc | `auditEventRepository.listPage` |
| `notification` userId, createdAt desc | `notificationRepository.listByUserId` |
| `notification` userId, readAt | `notificationRepository.countUnreadByUserId`, `markAllReadByUserId` |
| `feedback` status, createdAt desc | `feedbackRepository.listPage` |

### Outras medições

| Cenário | Resultado |
|---------|-----------|
| Método novo com filtro e paginação, sem índice | falha com `feedbackRepository.listByCreator`; colado o bloco, 4 de 4 |
| Direção invertida no índice de `job` | falha |
| Sequência das igualdades invertida em `entity` | passa |
| Índice a mais, `entity` por `userId` | passa, com aviso |
| `job.expiresAt` com `indexes: []` | falha em `jobRepository.purgeExpired`, mensagem de campo único |
| Exceção com motivo em branco | falha |
| Exceção que ninguém usa | passa, com aviso |
| Sem nenhuma exceção | falha nas duas consultas sem índice próprio |
| Método inalcançável, `where(pick(), ...)` | passa e lista `feedback.repository.ts:78` |
| Rede bloqueada (`sandbox-exec`) | 4 de 4, `82 of 82` |
| Mudança em `firestore.indexes.json` | hash de `api#test` passa de `8aa2e50c` para `5c420356` e volta ao restaurar |

## Critérios de aceite

O checklist está em [`criterios-aceite.md`](criterios-aceite.md).

| Critério | Status | Meio |
|----------|--------|------|
| Remover índice em uso reprova e nomeia a consulta | ✅ | sabotagem, 15 de 15 |
| Consulta nova falha sem cadastro | ✅ | sabotagem |
| `creditEntry` coberto | ✅ | sabotagem |
| Lista manual sem perda | ✅ | comparação com o arquivo de `origin/main` e as 15 remoções |
| Recurso do `pnpm crud` coberto | ✅ | cópia do repositório |
| Filtro opcional desligado | ✅ | sabotagem e unit |
| Exceção só de igualdades | ✅ | sabotagem e unit |
| Motivo obrigatório e exceção ociosa | ✅ | sabotagem |
| Índice sem uso avisa | ✅ | sabotagem |
| Índice redundante só avisa | ❌ | sabotagem |
| Soma, média e formas ilegíveis reprovam | ✅ | unit e sabotagem |
| Campo sem índice simples | ✅ | unit e sabotagem |
| Direção de ordem e sequência de igualdades | ✅ | unit e sabotagem |
| Consulta não alcançada no relatório | ✅ | sabotagem |
| Sem Java, sem rede e com cache | ✅ | `sandbox-exec` e turbo |
| Transporte do SDK | ✅ | sabotagem |
| Documentação e produção intocada | ✅ | diff e busca nos documentos |
| Exceções num projeto real | 🔒 | precisa de projeto Firebase publicado |

Sinais de pronto da spec: os três primeiros correspondem às três primeiras linhas. O quarto fala em 12 índices e o
arquivo tem 15; com os 15 a suíte passa e as duas exceções trazem motivo.

## Achados

| Severidade | Onde | Problema |
|------------|------|----------|
| baixa | `apps/api/__tests__/firestoreIndexes.test.ts`, caso "fails when any index in use is removed" | Um índice equivalente a outro (igualdades em outra sequência) reprova com `expected [ Array(1) ] to deeply equal []`. A spec pede aviso para índice sem uso. O review já tinha apontado e não corrigiu; reproduzi. O aviso aparece no log, mas a mensagem da falha não explica a causa |

## Limites medidos, sem defeito

- Um método com dois filtros opcionais é chamado com os dois e sem nenhum. Criei `listY(status?, kind?)`, declarei só
  esses dois índices e o teste passou sem aviso: a combinação só com `status` não é conferida.
- Um filtro opcional dentro de um tipo nomeado (`query: FeedbackListQuery`) nunca é ligado pela varredura. O teste
  passa e só o aviso de consulta não exercitada mostra a lacuna.

Os dois casos estão escritos em `apps/api/CLAUDE.md`, que manda pôr essas formas nos casos explícitos. Um fork que
ignorar a instrução ainda publica a consulta sem índice.

## Lacunas herdadas

| Lacuna | Veredito |
|--------|----------|
| `isOrdered` e recusa de `sum`/`avg` sem caso | fechada |
| `argumentSets` sem teste próprio | fechada |
| `array-contains` e ordem no mesmo campo | aberta; depende de medir num projeto real, sem uso hoje |
| Consulta fora de `(shared)/` e `app/` | aberta; a busca achou só os três scripts de `apps/api/scripts` e nada em `packages/` nem `scripts/` |
| Comparação com os índices publicados | fora do escopo da spec |

## Sem passada de browser

O diff só tem testes, documentação e uma skill. Não há tela nem serviço para exercitar, então não subi app, não usei
`agent-browser` nem `impeccable`, e não há prints.

## Ambiente

Nenhum servidor nem emulador subiu, e nenhuma porta foi ocupada. Os temporários foram a cópia do `pnpm crud`, apagada,
e os scripts de sabotagem em `/tmp/fic-qa`, fora do repositório. Nenhum dado de dev mudou.

## Pendências de infraestrutura

Num projeto Firebase real com os índices publicados (`docs/PRE-PRODUCTION.md` §1.16):

- `GET /entities/usage` e a criação de `entity` com limite de plano sem `FAILED_PRECONDITION`;
- segunda página de `GET /account/activity` com 200.
