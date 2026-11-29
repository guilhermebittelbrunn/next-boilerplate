---
slug: international-billing
title: Cobrança internacional opcional (pagamento assíncrono, moeda por região, Stripe Tax)
task: -
spec: international-billing
branch: feat/cycle-remaining-specs
epic: -
updated: 2026-11-29 02:14
---

# Pipeline: cobrança internacional opcional

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-11-29 01:01 | analyze/plan.md | Três fatias na ordem 3 → 2 → 1: pagamento assíncrono sem chave, moeda por região e Stripe Tax opt-in na `apps/api`, com checkout idêntico ao de hoje sem env |
| develop | done    | 2026-11-29 01:40 | develop/handoff.md | Três fatias implementadas (3 → 2 → 1) com modo degradado idêntico ao de hoje coberto por `toEqual`; alerta de falha limitado a 7 dias e referências de linha dos docs remedidas |
| review  | done    | 2026-11-29 01:50 | review/review.md | Sem bloqueante; receita com piso 0 para fatura paga pelo saldo, referência de linha do `SUBPROCESSORS.md` corrigida, copy do card pendente neutra quanto ao método (TTL de 7 dias mantido, SEPA/ACH para a sandbox) |
| test    | done    | 2026-11-29 02:14 | test/report.md | 22 critérios: 19 aprovados, 0 reprovados, 3 só com sandbox da Stripe; 2 testes novos (`GET /account` com `checkoutPayment`, `useListPlans`); `pnpm test` 15/15; e2e no emulador com webhook assinado, 3 idiomas, claro/escuro/390 px |
| observe | pending | -                | -               | - (opcional)     |

## Notas
- Rodada autônoma do `/cycle`: as decisões tomadas sem perguntar estão em "Perguntas em aberto" do plano.
- A branch já carrega `observability-logging`, `social-sign-in-providers` e `account-security-mfa`. Em
  `apps/api/env.ts`, `.env.example`, `docs/PRE-PRODUCTION.md`, `account-erasure.ts` e no webhook de
  pagamentos, esta feature só acrescenta.
- `one-time-purchase` vem depois e reaproveita `checkout-payment-state.ts` (`mode: "payment"`).
