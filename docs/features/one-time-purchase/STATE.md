---
slug: one-time-purchase
title: Compra avulsa com acesso vitalício
task: -
spec: one-time-purchase
branch: feat/cycle-remaining-specs
epic: -
updated: 2026-11-29 03:40
---

# Pipeline: compra avulsa com acesso vitalício

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-11-29 02:18 | analyze/plan.md | Checkout `mode: "payment"` em rota nova, coleção `purchase` + `user.purchaseAccess` numa transação pelo webhook, recurso comprado aceito por `planAccessDenial`, estorno total retira o acesso; reaproveita o `checkoutPayment` para Boleto/Pix |
| develop | done    | 2026-11-29 02:48 | develop/handoff.md | SDK, API (rotas `products`/`purchases`, webhook com `charge.refunded`, gate, exportação, expurgo), seção na aba e i18n; plano corrigido no estorno fora de ordem e no modo degradado sem mudança de forma |
| review  | done    | 2026-11-29 03:40 | review/review.md | Sem bloqueante; `custom_unit_amount` recusado; rodada 1 do `/test` corrigida: card pendente com texto neutro (D1), falhas da seção com chaves próprias (D2), "Atualizar" do histórico também relê a conta |
| test    | done    | 2026-11-29 03:40 | test/report.md  | 24 ✅, 0 ❌, 1 🔒 (sandbox). D1, D2 e o refresh corrigidos pelo revisor e confirmados no reteste com webhook real; gate final da branch (lint, typecheck, test, test:emulator) 31/31 |
| observe | pending | -                | -               | - (opcional)     |

## Notas
- Rodada autônoma do `/cycle`: as 14 decisões tomadas sem perguntar estão em "Perguntas em aberto" do plano.
- A spec estava `deferred`; o pedido de levar todas as specs restantes pelo pipeline a tirou do adiamento nesta rodada, sem mudar o status. A E22 (estorno retira o acesso) entrou pela recomendação: sim.
- A branch já carrega `observability-logging`, `social-sign-in-providers`, `account-security-mfa` e `international-billing`. Nos arquivos que elas tocaram (webhook, `billing.ts`, `billing-state.ts`, `account-export.ts`, `account-erasure.ts`, docs), esta feature só acrescenta.
