---
slug: list-bulk-actions
title: Seleção múltipla e ações em lote nas listagens
task: -
spec: list-bulk-actions
branch: feat/list-bulk-actions
epic: -
updated: 2026-12-23 23:59
---

# Pipeline: Seleção múltipla e ações em lote nas listagens

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-23 22:47 | analyze/plan.md | três rotas `POST /entities/bulk/*` com teto de 100 e resposta `{ applied, changedIds }`; uma transação por lote no `EntityRepository`; `selection` opcional no `Table` e estado parcial no `Checkbox`; barra pelo `footer` do `Container`; código novo `BULK_LIMIT_EXCEEDED`; nenhuma env, índice ou regra nova |
| develop | done    | 2026-12-23 23:02 | develop/handoff.md | blueprint implementado em sdk, api, design-system, app e i18n; typecheck, `pnpm check` e testes passam; layout e foco no navegador ficam para o `/test` |
| review  | done    | 2026-12-23 23:08 | review/review.md | sem bloqueante; quatro correções em `apps/app` (estado do lote no cache, barra com erro de carga, respiro dos botões, `cleanup` repetido); `pnpm check`, typecheck e paridade de i18n passam |
| test    | done    | 2026-12-23 23:51 | test/report.md  | suítes e emulador passam; fluxo percorrido no navegador; sem critério reprovado; um P2 (aviso cobre 12 px da barra no fim da página, desktop) |
| observe | done    | 2026-12-23 23:59 | observacao.md | seleção e ações em lote na lista de entidades: marcar, ativar, desativar e excluir com desfazer de 8 s; sem pendência de infraestrutura |

## Notas

- Plano feito dentro de um ciclo do board, sem ninguém no teclado. As 18 decisões (D1 a D18) estão na seção 11 do
  `analyze/plan.md`, com a alternativa descartada, a regra usada e o tipo.
- A spec foi aprovada no board; o arquivo dela passou a `in-progress` nesta etapa.
- Nenhuma pendência de infraestrutura.
