---
slug: web-root-locale-from-cookie
title: Caminho sem idioma respeita o cookie x-locale
task: -
spec: -
branch: fix/cycle-backlog-2026-12-02
epic: -
updated: 2026-12-02 02:13
---

# Pipeline: caminho sem idioma respeita o cookie x-locale

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-02 01:58 | analyze/plan.md | Proxies de web e app redirecionam caminho sem idioma para o `x-locale` válido (via `resolveLocale`), senão o padrão; testes unitários nos dois. |
| develop | done    | 2026-12-02 02:02 | develop/handoff.md | `route()` dos proxies de web e app usa `resolveLocale` no cookie `x-locale`; 9 casos de teste novos, suítes web/app, typecheck e `pnpm check` verdes. |
| review  | done    | 2026-12-02 02:10 | review/review.md | Sem achado bloqueante nem correção; auth da app intacta, cookie limitado a `resolveLocale`; hunks da landing separados do pacote do 404. |
| test    | done    | 2026-12-02 02:13 | test/report.md  | 8 critérios PASS; curl no build confirma os 8 itens do review (incl. app anônima `/entities` → `/en/sign-in?redirect=%2Fen%2Fentities`); `pnpm test` raiz verde. report.md devolvido ao orquestrador (Write recusado). |
| observe | pending | -                | -               | - (opcional)     |

## Notas
- Tarefa direta 9 da fila de `specs/reference/AUDIT.md`, sem spec.
- `apps/web/proxy.ts` já tem mudanças de outro pacote nesta branch; o commit desta tarefa vai em hunk separado.
