---
slug: docs-and-manifest-hygiene
title: Higiene de documentação e manifestos
task: -
spec: -
branch: fix/cycle-backlog-2026-12-01
epic: -
updated: 2026-12-01 01:33
---

# Pipeline: higiene de documentação e manifestos

Tarefa direta, sem spec. Junta os itens 6, 7, 8 e 14 da fila de tarefas diretas do `specs/BACKLOG.md`.

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-01 00:30 | analyze/plan.md | SECURITY.md e api/CLAUDE.md com o guard de direitos do titular (69/48/21); manifestos de shared, auth e web; app sem env de e-mail e FORKING.md com o destino certo do contato; `--sync` escreve no CHANGELOG |
| develop | done    | 2026-12-01 01:24 | develop/handoff.md | Guard novo e contagens no SECURITY.md e api/CLAUDE.md; manifestos de shared, auth e web com lock de 9 linhas; app sem env de e-mail (teste novo 3/3, build ok); FORKING.md e skill corrigidos |
| review  | done    | 2026-12-01 01:35 | review/review.md | Nenhum bloqueante; contagens do SECURITY.md remedidas (69/48/21, guards 20/9/12/6/0/2); lock de 9 linhas sem pacote novo, em commit único com shared e web; tirado `restoreAllMocks` sem uso do teste novo; gates estáticos ok; 4 itens para o `/test` |
| test    | done    | 2026-12-01 01:33 | test/report.md | 13/13 critérios ✅; build da app sem RESEND e com RESEND malformado ok; `--frozen-lockfile` ok; âncora `#31-marca` conferida no render do GitHub; sem browser (diff sem UI); `pnpm test` raiz ok |
| observe | pending | -                | -               | - (opcional)     |

## Notas

- O item 11 da fila (`app-api-url-required`) mexe depois no mesmo `apps/app/env.ts`. Esta tarefa só tira o
  `email()` do `extends`.
