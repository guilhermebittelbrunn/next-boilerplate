---
slug: list-bulk-actions
title: Seleção múltipla e ações em lote nas listagens
task: -
spec: list-bulk-actions
branch: feat/list-bulk-actions
epic: -
updated: 2026-12-23 22:47
---

# Pipeline: Seleção múltipla e ações em lote nas listagens

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-23 22:47 | analyze/plan.md | três rotas `POST /entities/bulk/*` com teto de 100 e resposta `{ applied, changedIds }`; uma transação por lote no `EntityRepository`; `selection` opcional no `Table` e estado parcial no `Checkbox`; barra pelo `footer` do `Container`; código novo `BULK_LIMIT_EXCEEDED`; nenhuma env, índice ou regra nova |
| develop | pending | -                | -               | -                |
| review  | pending | -                | -               | -                |
| test    | pending | -                | -               | -                |
| observe | pending | -                | -               | - (opcional)     |

## Notas

- Plano feito dentro de um ciclo do board, sem ninguém no teclado. As 18 decisões (D1 a D18) estão na seção 11 do
  `analyze/plan.md`, com a alternativa descartada, a regra usada e o tipo.
- A spec foi aprovada no board; o arquivo dela passou a `in-progress` nesta etapa.
- Nenhuma pendência de infraestrutura.
