---
slug: checkout-return-sync
title: Confirmar a assinatura na volta do checkout
task: -
spec: checkout-return-sync
branch: feat/checkout-return-sync
epic: -
updated: 2026-11-29 20:13
---

# Pipeline: confirmar a assinatura na volta do checkout

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-11-29 19:18 | analyze/plan.md | `success_url` com `session_id`, rota `POST /payments/checkout/confirm` que confere o customer e sincroniza pela função comum `billing-sync.ts` extraída do webhook; `applySubscriptionState` devolve o anterior lido na transação (uma ativação na trilha); compra avulsa incluída; pendente continua pendente; 404 `PAYMENTS_CHECKOUT_SESSION_NOT_FOUND` |
| develop | done    | 2026-11-29 19:34 | develop/handoff.md | Rota `POST /payments/checkout/confirm` + `billing-sync.ts` extraído do webhook (chaves e logs iguais), `previous` lido na transação, hook `useConfirmCheckoutSession` na aba e nas compras; api 2452 e app 1627 testes passando |
| review  | done    | 2026-11-29 19:55 | review/review.md | Branch `feat/checkout-return-sync` criada; refactor do webhook fiel, rota segura; a aba não confirma mais antes de a conta carregar; check, typecheck e paridade passando; 10 itens para medir no `/test`; rodada 1: confirmação passa a esperar `sdkAuthorized` (🔴 do `/test`), 12 itens para medir |
| test    | done    | 2026-11-29 20:13 | test/report.md  | Reteste após a correção do `sdkAuthorized`: 46 cargas, 28 `POST` de confirmação todos com token e 0 com 401 (aba e compras), 0 com compra já gravada, plano ativo ou personificação; F1-F3 🔒 sem sandbox; `pnpm test` raiz verde (api 2454, app 1629) |
| observe | pending | -                | -               | - (opcional)     |

## Notas
- Rodada autônoma do `/cycle`: as 9 decisões tomadas sem perguntar estão em "Perguntas em aberto" do plano.
- A pergunta em aberto da spec (confirmar também a compra avulsa) entrou pela recomendação: sim.
- O sinal de pronto "uma notificação chega ao sino" diverge do código atual, que não avisa a primeira ativação; o plano manteve zero avisos (pergunta 5).
- O `/review` criou `feat/checkout-return-sync` a partir de `guilhermebittelbrunn/spec-backlog-discovery`, que não seguia o padrão. Nada commitado.
- A primeira rodada do `/test` ficou `blocked`: a confirmação saía sem token em parte das cargas. O `/review` corrigiu e o reteste passou; registro das duas rodadas em `test/report.md`.
