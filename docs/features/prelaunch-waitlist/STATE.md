---
slug: prelaunch-waitlist
title: Lista de espera na landing
task: -
spec: prelaunch-waitlist
branch: guilhermebittelbrunn/spec-passive-income-systems
epic: -
updated: 2026-12-17 00:11
---

# Pipeline: lista de espera na landing

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-16 23:19 | analyze/plan.md | Modo de pré-lançamento por env (api + web), coleção `waitlistEntry` com id por hash do e-mail, saída por token com POST, contagem e CSV no admin, sem índice composto |
| develop | done    | 2026-12-16 23:52 | develop/handoff.md | SDK `waitlist`, 4 rotas na API (503 `WAITLIST_UNAVAILABLE` sem env), formulário e saída na web, seção com CSV no admin, template de e-mail, i18n nos 3 idiomas; gates verdes |
| review  | done    | 2026-12-16 23:58 | review/review.md | Nada bloqueante; 2 correções pequenas (`spellCheck` no e-mail, copy do e-mail em inglês); gates estáticos verdes; 10 itens para o `/test` medir |
| test    | done    | 2026-12-17 00:11 | test/report.md  | 23 critérios aprovados, 0 reprovados, 4 não verificáveis (Excel/Numbers, personificação, Resend, Arcjet); suítes verdes; `api#test:emulator` do `pnpm test` só falha pelo emulador alheio na 8080 e passou (364) contra emuladores próprios |
| observe | pending | -                | -               | - (opcional)     |

## Notas
- Rodada autônoma do `/cycle`: 15 decisões tomadas sem perguntar estão em "Perguntas em aberto" no plano.
- Review: a branch atual não passa no regex de nome; a renomeação para `feat/passive-income-systems` segue pendente, por decisão da rodada.
