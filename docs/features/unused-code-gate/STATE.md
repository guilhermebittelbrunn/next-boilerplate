---
slug: unused-code-gate
title: Código e dependências sem uso reprovados no CI
task: -
spec: unused-code-gate
branch: feat/unused-code-gate
epic: -
updated: 2026-12-31 00:14
---

# Pipeline: código e dependências sem uso reprovados no CI

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-30 23:05 | analyze/plan.md | `pnpm unused` com Knip 6.59.0 em três passes (o normal não vê `@repo/*` sem declarar), como dependência do `//#lint`; 20 dependências a tirar, 8 a declarar, ciclo `auth` ↔ `design-system` desfeito por injeção; tudo provado numa cópia |
| develop | done    | 2026-12-30 23:33 | develop/handoff.md | Gate implementado com o blueprint inteiro; `turbo run lint typecheck test` 37/37, três builds com exit 0, sinais de pronto provados; `e2e`, `test:emulator`, `crud:check` e o login no navegador ficam para o `/test` |
| review  | done    | 2026-12-30 23:40 | review/review.md | Sem bloqueante; o gate passa a dizer por que não rodou e o que fazer com `devDependencies` usada em produção; três limites do Knip documentados; `lint typecheck` 18/18 |
| test    | done    | 2026-12-31 00:15 | test/report.md  | Aprovado sem defeito da tarefa: `test:changed`, emulador, `crud:check` e `e2e` (47/47) verdes; sinais de pronto medidos; toasts de login conferidos em `app` e `web`; falta só o tempo do gate no CI |
| observe | done    | 2026-12-31 00:14 | observacao.md | Verificação de código e dependências sem uso no CI; nada muda para o usuário final, e forks precisam ser avisados ao receberem o núcleo |

## Notas

- Pré-requisito de infra: nenhum.
- Falta medir: o tempo do gate no job `verify`, que só aparece na PR.
- Comportamentos anteriores à tarefa vistos no `/test`: o toast de sucesso do login no painel some na navegação, e o
  `email export` grava `TypeError` no HTML dos templates.
- O `pnpm test:changed` desta branch escolhe todas as suítes, porque o lockfile e o `package.json` da raiz mudam juntos.
