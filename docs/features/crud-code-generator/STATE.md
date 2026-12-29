---
slug: crud-code-generator
title: Gerador de CRUD por comando
task: -
spec: crud-code-generator
branch: feat/crud-code-generator
epic: -
updated: 2026-12-23 19:56
---

# Pipeline: Gerador de CRUD por comando

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-23 02:07 | analyze/plan.md | `pnpm crud` (gerador `crud` no `turbo/generators`), respostas no terminal ou em JSON; inserção por AST do TypeScript em 14 arquivos, tudo ou nada; registro `organization-records.ts` na `api` para exclusão e exportação de conta; job `generator` no CI; nenhuma dependência, env ou regra nova |
| develop | done    | 2026-12-23 17:15   | develop/handoff.md | `pnpm crud` gera o recurso; `crud:check` saiu 0 (32/32 tarefas); `test:emulator` e telas no navegador por medir |
| review  | done    | 2026-12-23 17:41 | review/review.md | nenhum bloqueante; dez defeitos corrigidos; `crud:check` saiu 0 com as correções; três decisões seguiram a recomendação |
| test    | done    | 2026-12-23 19:07 | test/report.md  | gates 32/32 e `test:emulator` 413/413; telas, exportação e exclusão de conta verificadas numa cópia; nenhum defeito do gerador; `impeccable` não rodou |
| observe | done    | 2026-12-23 19:56 | observacao.md   | texto para o card: gerador `pnpm crud` com registro de recursos na exclusão e exportação de conta; índice do Firestore por recurso gerado |

## Notas

- Plano feito em modo board, dentro de um ciclo. As decisões D1 a D14, tomadas sem confirmação, estão na seção 15 do
  `analyze/plan.md`.
- O plano desvia da spec num ponto: ela previa nenhum impacto em `apps/api` no core, e o registro dos recursos de
  organização (D3) muda dois arquivos e acrescenta um.
- Nenhuma pendência de infra no core. No fork, cada recurso gerado traz um índice do Firestore a publicar.
