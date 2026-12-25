---
slug: cancellation-reasons-insight
title: Por que as pessoas cancelam, no painel do admin
task: -
spec: cancellation-reasons-insight
branch: feat/cancellation-reasons-insight
epic: -
updated: 2026-12-25 13:45
---

# Pipeline: motivos de cancelamento no painel do admin

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-25 11:12 | analyze/plan.md | Coleção `subscriptionCancellation` com chave por hash e sem vínculo com a pessoa, gravada pelo webhook com e sem perfil; marca na Stripe para cancelamento feito pelo produto; cartão com duas listas e contagem em 90 dias; correção de `cancel_at` (modo `flexible`) em `billing-state.ts`, só para término até o fim do período corrente |
| develop | done    | 2026-12-25 12:36 | develop/handoff.md | Registro por hash gravado pelo webhook, marca do cancelamento feito pelo produto, correção de `cancel_at`, resumo de 90 dias e cartão com duas listas nos 3 idiomas; gates e testes passando, nada visto em navegador |
| review  | done    | 2026-12-25 13:02 | review/review.md | Um bloqueante corrigido: quem desistia e cancelava de novo não voltava à conta (data nula relida como 1970); sem vulnerabilidade no diff; 10 itens a medir no `/test` |
| test    | done    | 2026-12-25 13:31 | test/report.md  | Itens do review medidos com emuladores e navegador, 18 critérios aprovados e 1 não verificável (portal real da Stripe); um teste de regressão novo; com a base nova mesclada, 3245 testes na API, 523 no emulador e 2185 no app |
| observe | done    | 2026-12-25 13:45 | observacao.md   | Observação para o card: o painel passa a mostrar por que as pessoas cancelam (90 dias, duas listas); pendência com o CTO para ligar a pergunta de motivo no portal da Stripe |

## Notas
- Análise sem ninguém para responder: 11 decisões estão em "Perguntas em aberto" no plano, 6 delas de produto.
- O comportamento real do portal da Stripe não foi confirmado, por falta de conta de teste. O roteiro está na seção 8 do plano.
