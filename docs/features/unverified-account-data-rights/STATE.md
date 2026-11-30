---
slug: unverified-account-data-rights
title: Exportar e excluir a conta sem ter confirmado o e-mail
task: -
spec: -
branch: feat/unverified-account-data-rights
epic: -
updated: 2026-11-30 13:02
---

# Pipeline: exportar e excluir a conta sem ter confirmado o e-mail

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-11-30 12:35 | analyze/plan.md | Guard `requireAccountDataRightsApi` nas rotas de exportar e excluir, sem a varredura de convites para conta não confirmada, e seção recolhida em `/confirm-email` com o `AccountPrivacyPanel` |
| develop | done    | 2026-11-30 12:47 | develop/handoff.md | Guard `requireAccountDataRightsApi` nas duas rotas, `email: null` na exclusão de conta não confirmada, seção `ConfirmEmailDataRights` em `/confirm-email` e duas chaves nos 3 idiomas, com testes de guard, rota e componente |
| review  | done    | 2026-11-30 12:55 | review/review.md | Sem bloqueante nem correção: guard novo só desliga a checagem de e-mail confirmado, exclusão segue com senha, `email: null` pula a varredura de convites; 5 itens para o `/test` medir |
| test    | done    | 2026-11-30 13:02 | test/report.md  | Aprovado: suítes verdes (`pnpm test` 15/15), e2e no emulador com gate ligado por placeholder: exportar, excluir (senha errada e certa), convite preservado na exclusão da conta não confirmada e apagado no controle confirmado, 403 no resto do painel, light/dark/375 px nos 3 idiomas |
| observe | pending | -                | -               | - (opcional)     |

## Notas
- Tarefa direta, sem spec: item 1 de "Tarefas diretas" em `specs/BACKLOG.md`.
