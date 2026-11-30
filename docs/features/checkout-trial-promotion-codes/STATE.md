---
slug: checkout-trial-promotion-codes
title: Período de teste e código promocional no checkout
task: -
spec: checkout-trial-promotion-codes
branch: feat/checkout-trial-promotion-codes
epic: -
updated: 2026-11-29 22:10
---

# Pipeline: período de teste e código promocional no checkout

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-11-29 21:39 | analyze/plan.md | `trialDaysOf` lê `metadata.trial_period_days` (1 a 730) do preço; `isTrialEligible` barra quem tem snapshot de assinatura ou histórico na Stripe; `BILLING_PROMOTION_CODES_ENABLED` liga `allow_promotion_codes`; `trialEnd` no snapshot e linha "Teste grátis até" na aba; sem config, sessão idêntica à de hoje |
| develop | done    | 2026-11-29 21:49 | develop/handoff.md | `trialEnd` no SDK/snapshot/mapper, `trialDaysOf` (1 a 730, teto conferido nos tipos do `stripe@19.1.0`), `isTrialEligible`, `allow_promotion_codes` por env, linha "Teste grátis até" no card, docs; gates verdes, sem 500 no caminho degradado |
| review  | in-progress | 2026-11-29 22:05 | review/review.md | sem 🔴/🟡; JSDoc de `isTrialEligible` corrigido; branch `feat/checkout-trial-promotion-codes` criada; `pnpm check` e typecheck da api limpos; plano de 9 commits aguardando aprovação |
| test    | done    | 2026-11-29 22:10 | test/report.md  | 10 ✅, 0 ❌, 3 🔒 (sandbox Stripe); linha do card medida nas 3 variantes, 3 idiomas, light/dark/390 px; `GET /account` devolve `trialEnd` ISO; sem Stripe 503 `PAYMENTS_NOT_CONFIGURED`; `pnpm test` raiz verde (api 2495, emulator 342); +1 teste de env |
| observe | pending | -                | -               | - (opcional)     |

## Notas
- Rodada autônoma do `/cycle`: as 7 decisões tomadas sem perguntar estão em "Perguntas em aberto" do plano.
- Critérios de sessão real (teste no Checkout, não reabrir o teste, desconto) dependem da sandbox da Stripe e
  ficam 🔒 sem ela; os pré-requisitos estão na seção "Pré-requisitos manuais de infra" do plano.
- `/test` rodou com `review` ainda `in-progress`: os commits do plano não foram feitos (aguardam aprovação do usuário). A linha do `review` não foi alterada.
