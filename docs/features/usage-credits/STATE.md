---
slug: usage-credits
title: Créditos por uso
task: -
spec: usage-credits
branch: -
epic: -
updated: 2026-12-17 04:12
---

# Pipeline — Créditos por uso

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-17 03:04 | analyze/plan.md | Saldo em `creditBalance` e extrato em `creditEntry`; pacote = produto avulso com `credits` na metadata, creditado na transação de `applyTransition`; `chargeCredits` com 402 `CREDITS_INSUFFICIENT`; demo em `entity` via `ENTITY_CREDIT_COST`; seção na aba de cobrança; 6 fatias |
| develop | done    | 2026-12-17 03:30 | develop/handoff.md | 6 fatias entregues: SDK e 402, `creditRepository` com débito/devolução em transação, crédito e estorno dentro de `applyTransition`, rotas de saldo e extrato, `ENTITY_CREDIT_COST` em `entity`, seção "Créditos" na cobrança, i18n e docs; API 2829, app 1874 e emulador 337 testes passando |
| review  | done    | 2026-12-17 04:02 | review/review.md | Rodada 2: compra em qualquer seção trava as duas e os planos (`useIsPurchaseRedirecting` pelo cache de mutations) e créditos/compras montam com o catálogo de planos em erro; 5 testes novos; rodada 1: 2 correções em `lib/credits.ts`, 12 commits propostos, branch e entrelaçamento com `plan-usage-limits` em aberto |
| test    | done    | 2026-12-17 04:12 | test/report.md  | Rodada 2: duplo checkout (1 `POST`, botões travados, recusa destrava) e créditos com `/payments/plans` em 503 medidos no app, sem ❌; app 1885 testes; rodada 1: `turbo run test` 14/14, emulador 413, 12 testes novos; 🔒 só fluxos com Stripe real |
| observe | pending | -                | -               | - (opcional)     |

## Notas
- Rodada autônoma (`/cycle`): 11 decisões tomadas por padrão, registradas em "Perguntas em aberto" do plano.
