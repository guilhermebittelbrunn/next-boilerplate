---
slug: second-factor-test-timer
title: Temporizador do input-otp nos testes da app
task: -
spec: -
branch: -
epic: -
updated: 2026-11-30 16:20
---

# Pipeline: temporizador do input-otp nos testes da app

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-11-30 15:12 | analyze/plan.md | Causa confirmada (`input-otp` 1.4.2 não cancela os `setTimeout` 0/10/50 ms; `react-dom` 19.2 lê `window.event` no `setState` pós-teardown); `afterAll` de 100 ms no `vitest.setup.ts` da `app`, só quando existe o `<style id="input-otp-style">`, teste de guarda da marca e remoção da espera própria do `confirmEmailClient.test.tsx` |
| develop | done    | 2026-11-30 15:23 | develop/handoff.md | `afterAll` condicional no setup (com guarda de `typeof document` para o arquivo em ambiente node, desvio do blueprint), teste de guarda da marca, espera do `confirmEmailClient` removida; suíte da app 186/186 |
| review  | done    | 2026-11-30 15:27 | review/review.md | Sem bloqueante nem atenção, nenhuma correção; `pnpm check` e typecheck da app verdes; branch decidida `app/test/second-factor-test-timer` (a criar na aprovação dos commits); 4 itens para medir no `/test` |
| test    | done    | 2026-11-30 16:20 | test/report.md  | 7/7 critérios PASS; sob load 36 a 203, setup antigo 2 `window is not defined` em 50 execuções e corrigido 0 em 70 (ressalva: ~6% de chance de acaso); `turbo run test --filter=app --force` 186/186 sem `Errors`; sem browser (diff sem runtime) |
| observe | pending | -                | -               | - (opcional)     |

## Notas
- Tarefa direta, sem spec: item 1 de "Tarefas diretas" em `specs/BACKLOG.md`.
- Rodada autônoma do `/cycle`: as 5 decisões tomadas sem perguntar estão em "Perguntas em aberto" do plano.
- Branch atual `guilhermebittelbrunn/claude-cycle-remaining-backlog-2` reprova no padrão. Nome decidido no review: `app/test/second-factor-test-timer`, criado com `git switch -c` quando os commits forem aprovados.
- A feature `email-code-daily-cap` entrou na mesma branch antes dos commits. O nome passou a ser `feat/email-code-daily-cap`, e o plano de commits da branch inteira está em `docs/features/email-code-daily-cap/review/review.md`.
