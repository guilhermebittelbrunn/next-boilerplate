---
slug: firestore-data-migrations
title: Migrações de dados versionadas para o Firestore
task: -
spec: firestore-data-migrations
branch: feat/firestore-data-migrations
epic: -
updated: 2027-01-01 15:25
---

# Pipeline — Migrações de dados versionadas para o Firestore

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2027-01-01 14:49 | analyze/plan.md | Comando `migrate` na `apps/api` com simulação por padrão, registro em `dataMigration` e confirmação pelo id do projeto; os três backfills viram migrações e os scripts saem; blueprint provado no emulador |
| develop | done    | 2027-01-01 15:01 | develop/handoff.md | Comando `migrate`, três migrações, scripts `backfill-*` removidos e roteiros atualizados; gates verdes, CLI com dados na forma antiga fica para o `/test` |
| review  | done    | 2027-01-01 15:08 | review/review.md | Sem bloqueante no comando; roteiro de restauração corrigido, porque o import deixava dado antigo sem migração pendente, e três trechos de documentação acertados |
| test    | done    | 2027-01-01 15:22 | test/report.md  | Sem defeito; `migrate` executado no emulador (falha, SIGINT, concorrência, restauração), 4 testes novos; projeto real não verificado |
| observe | done    | 2027-01-01 15:25 | observacao.md   | Observação final gravada; um comando lista e aplica as mudanças de dados pendentes com registro; aviso ao CTO para rodar as pendentes em produção após o deploy |

## Notas

- A spec foi aprovada no board; o arquivo ainda diz `proposed`.
- A spec fala em dois backfills. O código tem três, e os três entram.
- 15 decisões tomadas sem perguntar, na seção 13 do plano, com a regra usada e a alternativa descartada.
- O código da seção 10 rodou contra o emulador e foi apagado. Nada foi medido num projeto real.
