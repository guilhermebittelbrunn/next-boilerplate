---
slug: email-code-daily-cap
title: Teto diário de envios do código de confirmação
task: -
spec: -
branch: -
epic: -
updated: 2026-11-30 17:07
---

# Pipeline: teto diário de envios do código de confirmação

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-11-30 16:24 | analyze/plan.md | Segunda janela fixa no documento `emailVerificationCode/{uid}` (`dailyWindowStartedAt`, `sendsInDailyWindow`), 20 envios em 24 h na mesma transação, reaproveitando `429 EMAIL_VERIFICATION_CODE_SEND_LIMIT` com texto neutro; prazo e intervalo movidos para `@repo/shared`; rótulo "Reenviar em N h"; SECURITY e PRE-PRODUCTION corrigidos; sem índice nem env |
| develop | done    | 2026-11-30 16:33 | develop/handoff.md | Duas janelas fixas em `evaluateIssue` (5/h e 20/24 h, mesmo `429 EMAIL_VERIFICATION_CODE_SEND_LIMIT`), campos novos no mapper e no repositório, prazo e intervalo em `@repo/shared`, "Reenviar em N h" na tela, texto neutro do limite nos 3 idiomas, SECURITY e PRE-PRODUCTION atualizados; testes de api/app/shared/i18n verdes, emulador fica para o `/test` |
| review  | done    | 2026-11-30 16:40 | review/review.md | Sem bloqueante; 1 🟡 corrigido no `docs/SECURITY.md` (rajada na virada das janelas fixas e `Retry-After` só de janela cheia); gates estáticos e paridade verdes; branch decidida `feat/email-code-daily-cap`; plano de 9 commits para a branch inteira, i18n antes da app |
| test    | done    | 2026-11-30 17:07 | test/report.md  | 13/14 critérios ✅, 1 🔒 (personificação, fora do diff); `429` diário com `Retry-After: 71999`, documento antigo grava `Timestamp` + 1, borda exata e rajada de 39 envios em 7 h 03 min com 4 testes unitários novos; api 2585, app 1690, shared 125, i18n 67, `test:emulator` 348; browser 36 cenários sem quebra de botão; follow-up de aba desatualizada fora do escopo |
| observe | pending | -                | -               | - (opcional)     |

## Notas
- Tarefa direta, sem spec: item 3 de "Tarefas diretas" em `specs/BACKLOG.md`.
- Rodada autônoma do `/cycle`: as 7 decisões tomadas sem perguntar estão em "Perguntas em aberto" do plano.
- `apps/app/__tests__/confirmEmailClient.test.tsx` também foi alterado pela tarefa `second-factor-test-timer`, ainda não commitada na mesma branch; o `/develop` parte do working tree atual.
- `docs/ROPA.md` fica com a tarefa direta 2. Se a linha de `emailVerificationCode` listar os campos, ela precisa citar `dailyWindowStartedAt` e `sendsInDailyWindow`; quem entrar por último no `main` confere.
- Branch decidida no review: `feat/email-code-daily-cap` (substitui o `app/test/second-factor-test-timer`), criada com `git switch -c` na aprovação dos commits.
