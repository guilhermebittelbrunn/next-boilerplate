# Critérios de Aceite (Checklist)

Status em 2026-12-24: 10 aprovados, 0 reprovados, 4 não verificados. ✅ quer dizer medido nesta etapa. 🔒 quer
dizer que só um projeto Firebase real responde. "Servidor falso" é um HTTP local que imita a API Admin, contra o qual
rodou a CLI do repositório (`firebase-tools` 15.30.1). As recusas por falta de faturamento são simuladas.

- [x] **✅ As quatro coleções têm política declarada**
  `firestore.indexes.json` tem uma entrada para `auditEvent`, `notification`, `organizationInvitation` e
  `paymentEvent`, com `fieldPath: "expiresAt"`, `ttl: true` e `indexes: []`. Os 12 índices compostos não mudaram e
  nenhuma outra coleção ganhou TTL. As quatro gravam o campo como `Timestamp`, o único tipo que a política lê (medido
  no emulador pelos repositórios reais).

- [x] **✅ O comando normal publica índices e retenção**
  No servidor falso com faturamento, `deploy --only firestore:indexes` termina com 0, cria 12 índices e envia quatro
  `PATCH` com `ttlConfig`. `firestore:indexes --pretty` mostra quatro linhas `TTL(ACTIVE)`.

- [x] **✅ Sem faturamento, regras e índices saem sem erro**
  No servidor falso que recusa `ttlConfig`, `deploy --only firestore:rules` e depois
  `pnpm firestore:indexes:free-plan --project <id>` terminam com 0. As regras ficam ativas, os 12 índices existem, os
  quatro `PATCH` levam só `updateMask=indexConfig`. Sem `--project`, o comando sai com 1 e `No currently active
  project`, sem nenhuma requisição de publicação.

- [x] **✅ Republicar não remove nada**
  Repetir cada comando, com e sem `--force`, não gera `PATCH` nem `DELETE`. A cópia do plano gratuito publicada sobre
  um projeto com as quatro políticas as preserva, e a CLI avisa `The TTL policy won't be deleted`.

- [x] **✅ Remover uma política derruba o teste**
  Retirar cada entrada, uma por vez, e rodar `pnpm turbo run test --filter=api` depois de uma execução verde dá
  `cache miss` e 6 falhas que citam a coleção. `ttl: false` e uma política em coleção que não vence (`entity`) também
  reprovam.

- [x] **✅ Coleção nova com vencimento é descoberta sozinha**
  Um `coupon.repository.ts` temporário com `expiresAt`, sem política, reprova o teste com `missing: ["coupon"]` sem que
  ninguém edite uma lista.

- [x] **✅ A ROPA lista os prazos que o código aplica**
  A tabela traz 365, 90, 7 e 30 dias com a constante de cada coleção. Trocar 90 por 60 só na ROPA reprova um caso, o
  dos prazos.

- [x] **✅ O roteiro tem um passo de retenção**
  `git grep "fields ttls update"` fora de `docs/features` não acha nada. A `PRE-PRODUCTION.md` §1.13 traz o aviso da
  exclusão em massa, o comando, a conferência do estado e o caminho sem faturamento, nessa ordem.

- [x] **✅ A restauração manda republicar**
  Os dois trechos do `docs/BACKUP.md` apontam para a §1.13 sem listar coleções.

- [x] **✅ Nenhum roteiro junta regras e índices**
  `git grep "firestore:rules,firestore:indexes"` em `docs` e `firestore.rules` não acha nada. As regras vêm primeiro em
  `PRE-PRODUCTION`, `SETUP`, `FORKING`, `SECURITY`, `delivery/02-infra-hardening` e no cabeçalho das regras. No
  servidor falso, o comando junto com recusa deixa as regras sem ativar, e é isso que a separação evita.

- [ ] **🔒 As políticas ficam ativas num projeto real com faturamento**
  Falta publicar e ver as quatro linhas `TTL(ACTIVE)`. Roteiro B.

- [ ] **🔒 O plano gratuito aceita o caminho sem TTL**
  Falta saber se o Google aceita a isenção de índice simples que a cópia publica, e se recusa a TTL com erro no comando
  ou só no estado da política. Roteiro A.

- [ ] **🔒 O documento vencido é apagado**
  O emulador não aplica TTL. Só o projeto real mostra, em geral em até 24 horas depois do vencimento. Roteiro B.

- [ ] **🔒 A CLI de `npx firebase-tools@latest` age como a 15.30.1**
  Os roteiros usam `@latest`; a medição usou a versão fixada no `package.json`. Roteiro B, passos 4 a 6.

## Roteiro de teste manual

⛔ **Publicar os índices com as políticas apaga em massa tudo o que já venceu. Não há como desfazer, e cada remoção é
cobrada.** Isso vale para qualquer publicação de índices feita a partir desta versão, inclusive a motivada por um índice
novo. Comece sempre por um projeto descartável.

### A. Projeto descartável sem faturamento

| Passo | Entrada | Resultado esperado |
|-------|---------|--------------------|
| 1 | `npx -y firebase-tools@latest deploy --project <id> --only firestore:rules` | termina com sucesso, regras ativas |
| 2 | `pnpm firestore:indexes:free-plan --project <id>` | termina com 0; os 12 índices aparecem no console. Se recusar a isenção de índice simples, anote a mensagem: é defeito |
| 3 | repetir o passo 2 | termina com 0, sem pergunta |
| 4 | `npx -y firebase-tools@latest firestore:indexes --project <id> --pretty` | nenhuma linha com `TTL` |
| 5 | `npx -y firebase-tools@latest deploy --project <id> --only firestore:indexes` | anote o que acontece: erro no comando, ou sucesso com a política fora de `ACTIVE`. As regras continuam ativas nos dois casos |

### B. Projeto com faturamento

| Passo | Entrada | Resultado esperado |
|-------|---------|--------------------|
| 1 | no console, contar em cada uma das quatro coleções os documentos com `expiresAt` no passado | número anotado; é o que vai ser apagado |
| 2 | se algum deles ainda interessa, fazer backup (`docs/BACKUP.md`) | backup concluído antes de publicar |
| 3 | num descartável, criar um documento em `notification` com `expiresAt` (tipo timestamp) de ontem e outro de daqui a um ano | os dois existem |
| 4 | `npx -y firebase-tools@latest deploy --project <id> --only firestore:rules` e depois o mesmo com `--only firestore:indexes` | os dois terminam com sucesso |
| 5 | `npx -y firebase-tools@latest firestore:indexes --project <id> --pretty` | quatro linhas `[<coleção>.expiresAt] -- (no indexes) TTL(ACTIVE)`; em `CREATING`, esperar e repetir |
| 6 | repetir o passo 4 | nenhuma pergunta e nenhuma remoção |
| 7 | voltar depois de 24 horas | o documento de ontem sumiu; o do ano que vem continua |

Antes do passo 4, quem tem política ou isenção de índice criada à mão e fora do arquivo copia a entrada para
`fieldOverrides`. Sem isso, `--force` remove.
