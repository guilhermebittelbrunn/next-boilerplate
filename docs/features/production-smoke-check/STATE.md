---
slug: production-smoke-check
title: Conferência do produto no ar por comando
task: -
spec: production-smoke-check
branch: feat/production-smoke-check
epic: -
updated: 2026-12-24 12:00
---

# Pipeline: conferência do produto no ar por comando

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-24 12:00 | analyze/plan.md | `pnpm --silent run production:smoke` em `scripts/production-smoke`, 21 checagens nos arranjos `split` e `single`, saída colável no relatório do `/deliver`; Firestore relido sem chave quando ela é restrita |
| develop | pending | -                | -               | -                |
| review  | pending | -                | -               | -                |
| test    | pending | -                | -               | -                |
| observe | pending | -                | -               | - (opcional)     |

## Notas
- Rodada pelo board, dentro de um ciclo. As decisões tomadas sem perguntar estão no §9 do plano.
- As respostas reais da Arcjet e do Firestore são hipóteses (H1 a H6, §2 do plano). O desenho as trata como não verificado
  quando não se confirmam.
