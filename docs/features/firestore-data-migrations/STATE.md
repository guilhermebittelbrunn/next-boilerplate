---
slug: firestore-data-migrations
title: Migrações de dados versionadas para o Firestore
task: -
spec: firestore-data-migrations
branch: feat/firestore-data-migrations
epic: -
updated: 2027-01-01 14:49
---

# Pipeline — Migrações de dados versionadas para o Firestore

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2027-01-01 14:49 | analyze/plan.md | Comando `migrate` na `apps/api` com simulação por padrão, registro em `dataMigration` e confirmação pelo id do projeto; os três backfills viram migrações e os scripts saem; blueprint provado no emulador |
| develop | pending | -                | -               | -                |
| review  | pending | -                | -               | -                |
| test    | pending | -                | -               | -                |
| observe | pending | -                | -               | - (opcional)     |

## Notas

- A spec foi aprovada no board; o arquivo ainda diz `proposed`.
- A spec fala em dois backfills. O código tem três, e os três entram.
- 15 decisões tomadas sem perguntar, na seção 13 do plano, com a regra usada e a alternativa descartada.
- O código da seção 10 rodou contra o emulador e foi apagado. Nada foi medido num projeto real.
