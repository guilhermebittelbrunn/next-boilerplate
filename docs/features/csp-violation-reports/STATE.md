---
slug: csp-violation-reports
title: Receber os relatos da política de segurança do navegador
task: -
spec: csp-violation-reports
branch: feat/csp-violation-reports
epic: -
updated: 2026-12-30 22:43
---

# Pipeline — Receber os relatos da política de segurança do navegador

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-30 22:43 | analyze/plan.md | `POST /csp-reports` na API aceita os dois formatos e grava uma linha sem query, id nem trecho de código, com teto por instância; `reportUrl` em `applySecurityHeaders`; landing bloqueia com `CSP_ENFORCEMENT_ENABLED="true"`; origens do GA saem de `@repo/analytics` para os dois proxies |
| develop | pending | -                | -               | -                |
| review  | pending | -                | -               | -                |
| test    | pending | -                | -               | -                |
| observe | pending | -                | -               | - (opcional)     |

## Notas

- Próximo passo: `/develop`. A ordem é `packages/security`, `packages/analytics`, `apps/api`, `apps/app`, `apps/web`,
  `scripts/` e `docs/`.
- Plano feito no modo board, sem perguntas. As 16 decisões estão no fim do `analyze/plan.md`, com a alternativa descartada.
- A spec cita `docs/PRE-PRODUCTION.md:1258-1264`; o trecho hoje é o item 10, em `:1460-1466`. A tabela no começo do plano
  traz as outras linhas que andaram.
- Hipóteses que só o navegador prova: `Origin: null` no formato antigo, destino aceito em `http://localhost` e medição do
  Google Analytics com o bloqueio ligado. Estão em "Verificar no /test".
- W3C, WHATWG e a página do Google sobre CSP não abriram nesta sessão; só a MDN foi consultada.
