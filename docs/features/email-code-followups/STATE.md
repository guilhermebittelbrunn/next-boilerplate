---
slug: email-code-followups
title: Pendências do código de confirmação do e-mail
task: -
spec: -
branch: fix/cycle-backlog-2026-12-01
epic: -
updated: 2026-12-01 00:51
---

# Pipeline: pendências do código de confirmação do e-mail

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-01 00:29 | analyze/plan.md | Três itens: `DELETE /users/[id]` chama `purgeByUid` depois do arquivamento (falha só loga, segue `204`; mock novo em 5 testes da `api`); ROPA registro 4 declara `emailVerificationCode` e o e-mail do código; `onError` do envio invalida `codeStatus` em `SEND_LIMIT`/`RECENTLY_SENT`, com teste novo do hook |
| develop | done    | 2026-12-01 00:37 | develop/handoff.md | Purge no `DELETE` do admin com log em falha (`api` 2587 testes ok), ROPA registro 4 com `emailVerificationCode`, `onError` do envio invalida `codeStatus` nos dois `429` (teste novo do hook, 4 casos) |
| review  | done    | 2026-12-01 00:45 | review/review.md | Nenhum bloqueante nem correção; branch `fix/cycle-backlog-2026-12-01` criada; gates estáticos ok (`pnpm check` 1338 arquivos, typecheck `api`/`app`, i18n 67 testes); 6 itens para medir no `/test` |
| test    | done    | 2026-12-01 00:51 | test/report.md | 11/11 critérios ✅; 6 itens do review confirmados no browser com emulador (pt-br/en/es, light/dark, 390 px); teste de componente novo (`app` 1696); `pnpm test` raiz ok com `test:emulator` 348 |
| observe | pending | -                | -               | - (opcional)     |

## Notas
- Tarefa direta, sem spec: itens 1, 2 e 3 da fila autônoma em `specs/reference/AUDIT.md` (slugs `admin-delete-purges-email-code`, `ropa-email-verification-code` e `confirm-email-limit-refresh`).
- Rodada autônoma do `/cycle`: as 5 decisões tomadas sem perguntar estão em "Perguntas em aberto" do plano.
- O item da ROPA depende do purge no `DELETE` do admin; o commit da ROPA vem depois do da `api`.
