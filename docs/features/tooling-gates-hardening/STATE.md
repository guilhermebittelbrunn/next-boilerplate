---
slug: tooling-gates-hardening
title: Endurecimento de gates e tooling (typecheck do shared, radix-ui, imagem do CI, env da landing, pasta founder)
task: -
spec: none (tarefa direta)
branch: - (proposta: chore/tooling-gates-hardening, a criar na aprovação dos commits)
epic: -
updated: 2026-11-28 08:53
---

# Pipeline: endurecimento de gates e tooling

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-11-28 07:28 | analyze/plan.md | Cinco itens de tooling sem SDK, API nem i18n: `typecheck` no `@repo/shared` (passa hoje, sonda negativa reprova) com transit node no `turbo.json`; `radix-ui` em `^1.8.1`; CI em `ubuntu-26.04`, a imagem das 38 últimas execuções (não 24.04); a landing para de ler `RESEND_*`; `/founder/` no `.gitignore`. Três hunks no lockfile, sem infra |
| develop | done    | 2026-11-28 08:10 | develop/handoff.md | Cinco itens aplicados sem desvio de decisão: `@repo/shared#typecheck` passa e a sonda reprova com `TS2322`; transit muda o hash de quem importa shared e não o de `payments`; lockfile com três hunks só em `importers`; web builda com `RESEND_*` malformado; teste novo com 3 casos. Imagem do CI só se prova na PR |
| review  | done    | 2026-11-28 08:40 | review/review.md | Sem achado bloqueante e sem correção: transit confere com a documentação do Turborepo e não toca `lint`/`test`/`build`; tsconfig do shared no padrão; web sem `RESEND_*`; lockfile com três hunks só em `importers`. `pnpm check` e typecheck 15/15 verdes. Branch proposta `chore/tooling-gates-hardening`; commits aguardam aprovação |
| test    | done    | 2026-11-28 08:53 | test/report.md  | 7 de 8 critérios ✅, 1 🔒 (imagem do CI só na PR; `ubuntu-latest` resolve `ubuntu-26.04` nos seis jobs de hoje). Build da web com `RESEND_*` malformado: exit 1 em `48c4995`, exit 0 depois; sonda `TS2322`; hash muda em quem importa shared e não em `payments`; `--frozen-lockfile` ok; `typecheck test` 29/29. Sem defeito, sem browser |
| observe | pending | -                | -               | - (opcional)     |

## Notas

- Tarefa direta, sem spec. Junta os itens 1, 2, 3, 8 e 10 da fila autônoma de `specs/reference/AUDIT.md` (linhas
  411-420).
- Pré-requisito de infra: nenhum.
- O `pnpm-lock.yaml` muda em três importers (`apps/web`, `packages/design-system`, `packages/shared`); o plano de
  commits separa os hunks com `git add -p` (seção 12.3 do plano).
- O `/test` não abre browser: o diff não tem superfície visível. O critério da imagem do CI só fecha no primeiro CI
  da PR.
