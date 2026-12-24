---
slug: production-smoke-check
title: Conferência do produto no ar por comando
task: -
spec: production-smoke-check
branch: feat/production-smoke-check
epic: -
updated: 2026-12-24 13:14
---

# Pipeline: conferência do produto no ar por comando

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-24 12:00 | analyze/plan.md | `pnpm --silent run production:smoke` em `scripts/production-smoke`, 21 checagens nos arranjos `split` e `single`, saída colável no relatório do `/deliver`; Firestore relido sem chave quando ela é restrita |
| develop | done    | 2026-12-24 12:18 | develop/handoff.md | comando e testes em `scripts/production-smoke` (59 passam), roteiros de entrega apontando para ele; falta medir contra os apps reais |
| review  | done    | 2026-12-24 13:02 | review/review.md | dois resultados errados corrigidos (firewall aprovava o CORS; produção em `vercel.app` saía como preview) e o job `secrets` do CI destravado; 62 testes passam |
| test    | done    | 2026-12-24 13:12 | test/report.md  | sem defeito; apps reais conferidos em `split` e `single`, 72 testes do comando passam; Arcjet, HTTPS e Firestore de produção ficam sem medir |
| observe | done    | 2026-12-24 13:14 | observacao.md   | conferência por comando substitui a lista manual; 21 pontos com aprovado, reprovado ou não verificado; QA confere com a proteção contra robôs e o banco de produção no primeiro deploy |

## Notas
- Rodada pelo board, dentro de um ciclo. As decisões tomadas sem perguntar estão no §9 do plano.
- As respostas reais da Arcjet e do Firestore são hipóteses (H1 a H6, §2 do plano). O desenho as trata como não verificado
  quando não se confirmam.
