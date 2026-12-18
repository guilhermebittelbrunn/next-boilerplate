---
slug: kickoff-market-fields
title: Mercado e monetização no kickoff.json, com o formato versionado como contrato
task: -
spec: kickoff-market-fields
branch: feat/app-layout-single-domain
epic: -
updated: 2026-12-17 20:57
---

# Pipeline: mercado e monetização no kickoff.json

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-16 22:43 | analyze/plan.md | `kickoff.json` v2 com `market`, `monetization` e `validation`; contrato em `scripts/kickoff/kickoff.schema.json` lido por um validador sem dependência (`validate.mjs`); servidor e `kickoff:render` recusam arquivo inválido com o caminho do campo; etapa "Mercado e preço" no formulário; 8 decisões tomadas sem perguntar. |
| develop | done    | 2026-12-16 22:58 | develop/handoff.md | Schema v2 + `validate.mjs` sem dependência; servidor e `kickoff:render` recusam com o caminho do campo; etapa "Mercado e preço" no formulário; `pnpm kickoff:test` 36/36 e `pnpm check` limpos; idioma padrão travado na lista (desvio). |
| review  | done    | 2026-12-17 20:46 | review/review.md | Rodada 3: `caretToRestore` copia a seleção do campo focado e `rerenderKeepingFocus` a reaplica, com `select()` no preço quando o foco veio de outro campo; `kickoff:test` 44/44 e `pnpm check` limpos; aguarda commit. Rodada 2: foco restaurado por `data-path`, `data-money-path`, `data-list-path` e `data-choice-path`. Rodada 1: 3 correções em `scripts/kickoff`. O código das rodadas 1 e 2 entrou em `main` pela PR #96. |
| test    | done    | 2026-12-17 20:57 | test/report.md  | Rodada 3: nome "Basic", Tab e `19` grava `unitAmount: 1900` (rascunho e disco); regressão dos cenários de foco, cursor com Enter e clique em "O que libera" passam; clique no preço depois de renomear seleciona tudo (sugestão 🟢); `kickoff:test` 44/44 e `pnpm check` limpos. Rodada 2 tinha ficado `blocked` com R$ 190,00. |
| observe | pending | -                | -               | - (opcional)     |

## Notas

- Rodada do `/cycle`: as decisões em aberto estão no fim do plano, com a alternativa descartada.
- Nenhum pré-requisito de infra e nenhuma dependência nova.
- Rodada 3 na branch `feat/app-layout-single-domain`, escolhida pelo usuário porque a spec `kickoff-app-layout-decision` mexe no mesmo `app.js`. A pendência de renomear a branch antiga para `feat/passive-income-systems` ficou obsoleta: as rodadas 1 e 2 entraram em `main` pela PR #96.
