---
slug: account-erasure-purge-followups
title: Pendências de expurgo na exclusão e na confirmação do e-mail
task: -
spec: -
branch: fix/cycle-backlog-2026-12-02
epic: -
updated: 2026-12-02 00:40
---

# Pipeline: pendências de expurgo na exclusão e na confirmação do e-mail

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-02 00:26 | analyze/plan.md | Dois itens só na `api`: `DELETE /users/[id]` chama `userSecondFactorRepository.purgeByUid` depois do purge do código (falha só loga, segue `204`; mock novo em 4 testes além do de arquivamento); a confirmação pelo link apaga `emailVerificationCode/{uid}` depois da trilha (falha só loga, segue `200`); ROPA registros 1 e 4 |
| develop | done    | 2026-12-02 00:30 | develop/handoff.md | Os dois purges implementados sem desvio (admin apaga `userSecondFactor`, link apaga `emailVerificationCode`; falha só loga), 8 casos novos de rota, ROPA registros 1 e 4; api 2595/2595 testes, typecheck e `pnpm check` limpos |
| review  | done    | 2026-12-02 00:45 | review/review.md | Sem bloqueante nem correção; ROPA conferida contra o código; typecheck e `pnpm check` limpos; branch `fix/cycle-backlog-2026-12-02` criada e validada; 3 itens para medir no `/test` |
| test    | done    | 2026-12-02 00:40 | test/report.md | 9/9 critérios aprovados; api 2595/2595, raiz 15/15 tasks (`test:emulator` 348/348); os 2 purges medidos no emulador com sonda descartada; sem UI, sem browser |
| observe | pending | -                | -               | - (opcional)     |

## Notas
- Tarefa direta, sem spec: itens 1 e 2 da fila autônoma em `specs/reference/AUDIT.md` (slugs `admin-delete-purges-second-factor` e `email-link-confirm-purges-code`).
- Nenhum pré-requisito de infra.
- Rodada autônoma do `/cycle`: as 5 decisões tomadas sem perguntar estão em "Perguntas em aberto" do plano.
- Os dois itens mexem no `docs/ROPA.md`; o commit da ROPA vem depois dos dois da `api`.
