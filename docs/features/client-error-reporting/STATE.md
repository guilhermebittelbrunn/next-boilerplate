---
slug: client-error-reporting
title: Erros do navegador no mesmo coletor dos erros do servidor
task: -
spec: client-error-reporting
branch: feat/client-error-reporting
epic: -
updated: 2027-01-01 14:40
---

# Pipeline — Erros do navegador no mesmo coletor dos erros do servidor

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2027-01-01 13:58 | analyze/plan.md | `POST /client-errors` na API repassa ao coletor tipo, frames e página mascarada; `global-error` das duas front-ends e `PageRenderError` enviam só quando o build viu uma `SENTRY_DSN` válida; uma vez por falha a cada 10 minutos por instância |
| develop | done    | 2027-01-01 14:06 | develop/handoff.md | rota, envio pelos dois fronts e docs entregues; typecheck, `pnpm check` e `pnpm test:changed` passam; nada rodado em navegador |
| review  | done    | 2027-01-01 14:15 | review/review.md | sem bloqueante; guarda no `stack` que não é texto, documentos de log e teto corrigidos; typecheck e `pnpm check` passam; 11 itens para medir no `/test` |
| test    | done    | 2027-01-01 14:36 | test/report.md  | nenhum critério reprovado; envio visto num coletor falso local; Arcjet, Firefox e Safari não verificados |
| observe | done    | 2027-01-01 14:40 | observacao.md   | erro de tela no navegador chega ao coletor com app e página; CTO/QA com DSN na Vercel, Arcjet e Firefox/Safari |

## Notas

- Plano feito dentro de um ciclo, sem perguntas. As 13 decisões estão no fim do `analyze/plan.md`; D2 e D7 são de produto.
- Sonda usada na análise: um `next.config.ts` temporário em `apps/app`, já removido.
