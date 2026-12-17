---
slug: kickoff-market-fields
title: Mercado e monetização no kickoff.json, com o formato versionado como contrato
task: -
spec: kickoff-market-fields
branch: -
epic: -
updated: 2026-12-16 23:15
---

# Pipeline: mercado e monetização no kickoff.json

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-16 22:43 | analyze/plan.md | `kickoff.json` v2 com `market`, `monetization` e `validation`; contrato em `scripts/kickoff/kickoff.schema.json` lido por um validador sem dependência (`validate.mjs`); servidor e `kickoff:render` recusam arquivo inválido com o caminho do campo; etapa "Mercado e preço" no formulário; 8 decisões tomadas sem perguntar. |
| develop | done    | 2026-12-16 22:58 | develop/handoff.md | Schema v2 + `validate.mjs` sem dependência; servidor e `kickoff:render` recusam com o caminho do campo; etapa "Mercado e preço" no formulário; `pnpm kickoff:test` 36/36 e `pnpm check` limpos; idioma padrão travado na lista (desvio). |
| review  | done    | 2026-12-16 23:20 | review/review.md | Rodada 2: foco restaurado por `data-path`, `data-money-path`, `data-list-path` e `data-choice-path` no `rerenderKeepingFocus`, `kickoff:test` 39/39. Rodada 1: nada bloqueante; 3 correções em `scripts/kickoff` (`currencyDigits` com fallback, `monetization` normalizado em array, `Object.hasOwn` no validador); `pnpm check` limpo; branch atual fora do padrão, renomear para `feat/passive-income-systems` antes de commitar. |
| test    | blocked | 2026-12-16 23:15 | test/report.md  | Rodada 2: foco corrigido (cenários 1 a 4 ✅), mas o foco devolvido por código não seleciona o campo, e num plano novo nome + Tab + `19` grava R$ 190,00; `pnpm kickoff:test` 39/39; volta para o `/review`. |
| observe | pending | -                | -               | - (opcional)     |

## Notas

- Rodada do `/cycle`: as decisões em aberto estão no fim do plano, com a alternativa descartada.
- Nenhum pré-requisito de infra e nenhuma dependência nova.
