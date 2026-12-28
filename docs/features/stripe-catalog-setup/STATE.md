---
slug: stripe-catalog-setup
title: Catálogo da Stripe criado a partir do kickoff
task: -
spec: stripe-catalog-setup
branch: feat/stripe-catalog-setup
epic: -
updated: 2026-12-24 15:00
---

# Pipeline: catálogo da Stripe criado a partir do kickoff

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-24 14:27 | analyze/plan.md | Comando `pnpm --filter api stripe-setup` (simulação por padrão) cria produtos, preços, webhook e portal a partir do `kickoff.json`; `lookupKey` por plano no formato v4; lista única dos 11 eventos em `@repo/payments`, garantida por tipo; portal achado por metadado |
| develop | done    | 2026-12-24 14:40 | develop/handoff.md | Comando, lista de eventos, `lookupKey` v4, portal e docs implementados; typecheck e `pnpm check` limpos, 2903 testes na API, 81 no kickoff; nada medido contra conta Stripe |
| review  | done    | 2026-12-24 14:46 | review/review.md | Sem bloqueante; comando passa a recusar dois preços do mesmo produto e intervalo antes de escrever e avisa quando falta gravar a chave do plano; typecheck e `pnpm check` limpos |
| test    | done    | 2026-12-24 14:57 | test/report.md  | Sem defeito de produção; `pnpm test` 15/15, kickoff 93/93 (12 novos); 22 critérios ok, 4 dependem de conta Stripe de teste |
| observe | done    | 2026-12-24 15:00 | observacao.md | Observação pronta: o comando de catálogo substitui o cadastro manual na Stripe; falta medir numa conta de teste e copiar o segredo do webhook na Vercel |

## Notas
- Rodada autônoma, sem perguntas: as 14 decisões estão na seção 11 do plano.
- O plano inclui duas correções fora do texto da spec: a API passa a aceitar chave restrita `rk_` e o kickoff fixa as casas decimais das moedas (COP).
- `pnpm kickoff:test` não roda no CI: rode à mão em cada etapa.
