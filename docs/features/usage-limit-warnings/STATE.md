---
slug: usage-limit-warnings
title: Aviso antes de bater no limite do plano
task: -
spec: usage-limit-warnings
branch: feat/usage-limit-warnings
epic: -
updated: 2026-12-29 05:30
---

# Pipeline — Aviso antes de bater no limite do plano

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-29 02:13 | analyze/plan.md | Aviso na listagem e no sino a partir de 80% do limite, e aviso de saldo baixo de créditos com mínimo opcional por env, em 7 fatias |
| develop | done    | 2026-12-29 03:59 | develop/handoff.md | As 7 fatias implementadas; typecheck, lint, testes e emulador passam; nada renderizado no navegador |
| review  | done    | 2026-12-29 04:07 | review/review.md | Aprovada com correções: nada bloqueante, duas passagens do PAYMENTS.md corrigidas, código sem mudança |
| test    | done    | 2026-12-29 05:25 | test/report.md  | Aprovado: 20 de 22 critérios passam e 2 não verificados; `pnpm test` da raiz não fechou verde com a máquina carregada (falhas fora do diff); `web` passa isolado |
| observe | done    | 2026-12-29 05:30 | observacao.md   | Observação para o card: aviso a partir de 80% do limite e de saldo baixo de créditos, com a variável opcional na Vercel |

## Notas

- Decisões tomadas sem consulta (execução dentro de um ciclo): seção 17 do plano.
- Infra opcional: `CREDITS_LOW_BALANCE` na `apps/api` da Vercel liga o aviso de créditos. Sem ela, só o aviso de 80% funciona.
