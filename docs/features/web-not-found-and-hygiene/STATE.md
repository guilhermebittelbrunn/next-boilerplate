---
slug: web-not-found-and-hygiene
title: 404 localizado na raiz da landing, seletor do menu lateral, import do shared e guard no AUTH-PANEL
task: -
spec: -
branch: fix/cycle-backlog-2026-12-02
epic: -
updated: 2026-12-02 01:55
---

# Pipeline: 404 da landing e higiene

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-02 01:33 | analyze/plan.md | Proxy da landing reescreve `/favicon.ico` e `/api` para `/pt-br/...` (404 localizado, sem redirect); `SIDEBAR_TRIGGER_SELECTOR` exportado do design system; import por pacote em `formattedError.ts`; `AUTH-PANEL.md` cita `requireAccountDataRightsApi`, as 2 rotas e `AUTH_EMAIL_VERIFICATION_REQUIRED`; sem copy nova, sem infra |
| develop | done    | 2026-12-02 01:41 | develop/handoff.md | Proxy reescreve `/favicon.ico` e `/api` para `/pt-br/...` (curl: 404 sem redirect, copy pt-br, cookie intacto); `SIDEBAR_TRIGGER_SELECTOR` no design system e no provider; import por pacote no shared; AUTH-PANEL com o guard de direitos do titular; gates verdes |
| review  | done    | 2026-12-02 01:55 | review/review.md | Nenhum bloqueante; `/api/*` real e Arcjet sem mudança; 1 nit corrigido (comentário fora de lugar no proxy); check e typecheck verdes; 6 commits propostos |
| test    | done    | 2026-12-02 01:53 | test/report.md + test/criterios-aceite.md | 13/13 critérios aprovados; 404 de `/favicon.ico` e `/api` medido no build de produção (pt-br, light/dark, 1280/390); `/api/auth/*` intacto; foco do menu móvel medido no navegador; `pnpm test` 15/15; nenhum defeito |
| observe | pending | -                | -               | - (opcional)     |

## Notas

- Tarefa direta, sem spec. Fecha as linhas 4 a 7 da fila autônoma de `specs/reference/AUDIT.md` (`:919-922`).
- `global-not-found` continua descartado, como na Q7 de `delivery-product-quality`: experimental no Next 16.4.6.
- Pré-requisito de infra: nenhum.
