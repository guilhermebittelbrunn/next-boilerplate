---
slug: last-used-sign-in-method
title: Indicação do último método de login usado
task: -
spec: last-used-sign-in-method
branch: fix/cycle-backlog-2026-12-02
epic: -
updated: 2026-12-02 10:22
---

# Pipeline: Indicação do último método de login usado

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-02 09:02 | analyze/plan.md | Cookie `bp:last-sign-in-method` gravado no `AuthProvider` e no login social da app; selo no login da app e da landing |
| develop | done    | 2026-12-02 09:22 | develop/handoff.md | Módulo `@repo/auth/last-sign-in-method`, gravação no provider e no login social, selo no login da app e da landing; `x-timezone` também entrou na política e no inventário |
| review  | done    | 2026-12-02 10:20 | review/review.md | Sem bloqueante; corrigidos o inventário de cookies, o seletor do login no E2E e, na rodada 2, a asserção do onboarding no `signUp.spec.ts` que pegava a cópia escondida do streaming |
| test    | done    | 2026-12-02 10:22 | test/report.md + test/criterios-aceite.md | 15/15 critérios ✅ no build de produção (3 idiomas, light/dark, 320–1280 px; senha, link, GitHub e Google pelo emulador); social real 🔒; teste novo da página da landing; `pnpm test` 15/15. Rodada 2: `signUp.spec.ts` com seletor em `main` passou 10/10 chromium e 5/5 mobile; `pnpm e2e` 45/45 |
| observe | pending | -                | -               | - (opcional)     |

## Notas
- Triagem resolvida por pedido direto do usuário em 2026-12-02, sem passar por `approved`; a spec foi para `in-progress`.
