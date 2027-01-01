---
slug: concurrent-edit-protection
title: Aviso quando outra pessoa já alterou o registro
task: -
spec: concurrent-edit-protection
branch: feat/concurrent-edit-protection
epic: -
updated: 2026-12-31 00:01
---

# Pipeline: Aviso quando outra pessoa já alterou o registro

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-28 19:46 | analyze/plan.md | `expectedUpdatedAt` opcional no `PUT` de `entity`; `updateIfUnchanged` em transação no `BaseRepository`; 409 `RECORD_CHANGED`; diálogo compartilhado com três botões; detalhe removido do cache depois do interruptor e do lote; gerador incluído; nenhuma env, índice ou regra nova |
| develop | done    | 2026-12-30 03:18 | develop/handoff.md | versão conferida em transação na API, diálogo na edição, gerador e textos; gates e `crud:check` passam; tela não aberta em navegador |
| review  | done    | 2026-12-30 22:46 | review/review.md | sem bloqueante; campo de foto travado durante o salvamento; gates estáticos passam; 12 itens para medir no `/test` |
| test    | done    | 2026-12-30 23:58 | test/report.md  | sem defeito; 12 itens da revisão confirmados, 16 critérios aprovados, 3 testes novos; suíte completa, e2e e `crud:check` com o CI |
| observe | done    | 2026-12-31 00:01 | observacao.md   | aviso de edição concorrente explicado em dois parágrafos; sem pendência de infraestrutura |

## Notas

- Plano feito dentro de um ciclo do board, sem ninguém no teclado. As 13 decisões (D1 a D13) estão na seção 13 do
  `analyze/plan.md`, com a alternativa descartada, o motivo, a regra e o tipo.
- As citações `arquivo:linha` do plano valem para `origin/main` em `8b8b0616`. O `/develop` precisa trazer essa base
  para a branch antes de começar.
- Nenhuma pendência de infraestrutura.
