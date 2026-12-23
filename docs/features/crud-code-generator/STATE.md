---
slug: crud-code-generator
title: Gerador de CRUD por comando
task: -
spec: crud-code-generator
branch: feat/crud-code-generator
epic: -
updated: 2026-12-23 17:05
---

# Pipeline: Gerador de CRUD por comando

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-23 02:07 | analyze/plan.md | `pnpm crud` (gerador `crud` no `turbo/generators`), respostas no terminal ou em JSON; inserção por AST do TypeScript em 14 arquivos, tudo ou nada; registro `organization-records.ts` na `api` para exclusão e exportação de conta; job `generator` no CI; nenhuma dependência, env ou regra nova |
| develop | pending | 2026-12-23 17:05   | develop/handoff.md | passos 1 a 11 escritos; falta `pnpm crud:check` sair com 0 e rodar os gates na raiz |
| review  | pending | -                | -               | -                |
| test    | pending | -                | -               | -                |
| observe | pending | -                | -               | - (opcional)     |

## Notas

- Plano feito em modo board, dentro de um ciclo. As decisões D1 a D14, tomadas sem confirmação, estão na seção 15 do
  `analyze/plan.md`.
- O plano desvia da spec num ponto: ela previa nenhum impacto em `apps/api` no core, e o registro dos recursos de
  organização (D3) muda dois arquivos e acrescenta um.
- Nenhuma pendência de infra no core. No fork, cada recurso gerado traz um índice do Firestore a publicar.
