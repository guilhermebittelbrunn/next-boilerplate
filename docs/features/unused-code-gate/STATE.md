---
slug: unused-code-gate
title: Código e dependências sem uso reprovados no CI
task: -
spec: unused-code-gate
branch: feat/unused-code-gate
epic: -
updated: 2026-12-30 23:05
---

# Pipeline: código e dependências sem uso reprovados no CI

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-30 23:05 | analyze/plan.md | `pnpm unused` com Knip 6.59.0 em três passes (o normal não vê `@repo/*` sem declarar), como dependência do `//#lint`; 20 dependências a tirar, 8 a declarar, ciclo `auth` ↔ `design-system` desfeito por injeção; tudo provado numa cópia |
| develop | pending | -                | -               | -                |
| review  | pending | -                | -               | -                |
| test    | pending | -                | -               | -                |
| observe | pending | -                | -               | - (opcional)     |

## Notas

- Pré-requisito de infra: nenhum.
- Não medido na análise: `test:emulator`, `pnpm e2e`, a suíte inteira verde numa execução só e o tempo do gate no CI
  (seção 10 do plano).
- O `pnpm test:changed` desta branch escolhe todas as suítes, porque o lockfile e o `package.json` da raiz mudam juntos.
