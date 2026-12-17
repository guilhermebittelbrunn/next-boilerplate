---
slug: conversion-funnel-metrics
title: Funil visita, cadastro e pagamento no GA4 e no admin
task: -
spec: conversion-funnel-metrics
branch: guilhermebittelbrunn/spec-passive-income-systems
epic: -
updated: 2026-12-17 01:55
---

# Pipeline: funil visita, cadastro e pagamento

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-17 01:15 | analyze/plan.md | `begin_checkout` no sucesso da sessão e `purchase` na volta com valor da Stripe (confirmação estendida, uma vez por sessão via `localStorage`, só com consentimento); cartão de conversão no resumo de cobrança do admin com 3 contagens × 2 meses em campo único, sem índice novo; seção de métricas no `PAYMENTS.md` |
| develop | done    | 2026-12-17 01:31 | develop/handoff.md | Eventos `begin_checkout`/`purchase` com marcador por sessão e confirmação extra só com medição ligada; cartão de conversão (3 contagens × 2 meses) na home do admin; seção "Métricas do funil" no `PAYMENTS.md`. Gates verdes, sem emulador |
| review  | done    | 2026-12-17 01:40 | review/review.md | Uma correção: a sessão confirmada sem compra (teste grátis, Boleto pendente) também ganha marcador com a medição ligada, senão cada recarga da volta chamava a Stripe. Guards, UTC e ausência de dado pessoal conferidos; gates estáticos verdes; branch fora do padrão, pendente de rename |
| test    | done    | 2026-12-17 01:55 | test/report.md  | Contagens batem com o emulador nos dois meses e nas bordas, 3 idiomas, claro/escuro, 390/1440; 3 testes novos de hook; suíte verde (emulador em portas alternativas). Rodada 2: alinhamento (305/32), esqueleto (280 contra 278; 496 contra 487 a 519) e números alinhados em es remedidos e aprovados. Eventos GA4/Stripe 🔒 sem chave de teste |
| observe | pending | -                | -               | - (opcional)     |

## Notas
- Rodada autônoma do `/cycle`: 13 decisões tomadas sem perguntar estão em "Perguntas em aberto" no plano.
