---
slug: list-csv-import-export
title: Importar e exportar listagens em CSV
task: -
spec: list-csv-import-export
branch: feat/list-csv-import-export
epic: -
updated: 2026-12-23 11:33
---

# Pipeline — Importar e exportar listagens em CSV

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-23 10:34 | analyze/plan.md | tela `/entities/import` em quatro etapas com leitor de CSV próprio; `POST /entities/import` em pedaços de 100 linhas (teto de 1 MiB), uma transação por pedaço com limite, débito e ids derivados do `importId`; `GET /entities/export` paginado, teto de 5.000 e recusado personificando; `creditCost` em `/entities/usage`; zero dependência, env ou infra |
| develop | done    | 2026-12-23 10:55 | develop/handoff.md | importação e exportação CSV implementadas em SDK, API, app, i18n e docs; `lint typecheck test` 30/30; sem smoke no browser |
| review  | done    | 2026-12-23 11:04 | review/review.md | sem bloqueante; corrigidos o aviso de linha com resposta perdida, a espera pelos refetches e o nome acessível dos selects; `lint typecheck` 16/16 |
| test    | done    | 2026-12-23 11:30 | test/report.md  | 18 de 19 critérios ✅ e 1 🔒 (interface); app 2075, api 2858, i18n 74, emulador verde; 3 achados P2 abertos (foco após Continuar, contagem de "ficaram de fora", tabela em 390 px) |
| observe | done    | 2026-12-23 11:33 | observacao.md   | observação para o card em 3 parágrafos: importação e exportação em linguagem de negócio, com um aviso de texto para o PO sobre "ficaram de fora" |

## Notas

- Plano feito em rodada autônoma, dentro de um ciclo do board. As 20 decisões estão na seção 13 do plano, com a regra
  usada e a marca de produto.
- A spec foi aprovada no board. As três perguntas dela ficaram com a recomendação.
- Nenhum pré-requisito manual de infra.
