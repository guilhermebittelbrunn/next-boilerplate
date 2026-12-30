---
slug: environment-mismatch-guard
title: Impedir que o preview use a produção, e vice-versa
task: -
spec: environment-mismatch-guard
branch: feat/environment-mismatch-guard
epic: -
updated: 2026-12-30 00:40
---

# Pipeline — Impedir que o preview use a produção, e vice-versa

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-30 00:40 | analyze/plan.md | Preview e desenvolvimento da Vercel não sobem com chave real nem com o projeto Firebase de produção; produção com chave de teste sobe sem vender (`isSellingEnabled` nova, `isBillingEnabled` intacta) e ignora evento de teste com 200; duas variáveis opcionais; sem SDK, tela, i18n ou Firestore |
| develop | pending | -                | -               | -                |
| review  | pending | -                | -               | -                |
| test    | pending | -                | -               | -                |
| observe | pending | -                | -               | - (opcional)     |

## Notas

- As linhas citadas no plano são de `8b8b0616` (`origin/main`). A branch está 26 commits atrás: o `/develop` começa
  trazendo a base.
- Plano feito sem perguntas, dentro de um ciclo. As 16 decisões estão no §11; D2, D3 e D9 são de produto.
- O isolamento das variáveis em `apps/api/vitest.config.mts` (§7.1) é obrigatório: sem ele, o build da Vercel de um fork
  com chave de teste em produção falha nos testes.
- As pendências de infra (§13) são do fork e não bloqueiam as próximas etapas.
