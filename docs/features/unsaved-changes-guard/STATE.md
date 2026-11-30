---
slug: unsaved-changes-guard
title: Aviso de alterações não salvas nos formulários
task: -
spec: unsaved-changes-guard
branch: -
epic: -
updated: 2026-11-30 02:35
---

# Pipeline: aviso de alterações não salvas

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-11-30 01:51 | analyze/plan.md | Provider + hook em `apps/app`, `Link onNavigate` no menu/perfil/notificação, `beforeunload` enquanto alterado, 4 formulários ligados, i18n do diálogo |
| develop | done    | 2026-11-30 02:01 | develop/handoff.md | Provider, hook e diálogo em `apps/app`, `onNavigate` em menu/perfil/notificação, 4 formulários ligados, i18n nos 3 idiomas; 14 testes novos, sem desvio de decisão |
| review  | done    | 2026-11-30 09:10 | review/review.md | Sem bloqueante; cleanup duplicado removido de 2 testes; troca de idioma sem aviso fica fora (D4); link da própria página mantém o diálogo; branch proposta `app/feat/unsaved-changes-guard`; commits feitos na branch `feat/cycle-backlog-2026-11-30` |
| test    | done    | 2026-11-30 02:35 | test/report.md | 11 de 12 itens confirmados no navegador, 1 com a caixa nativa do `beforeunload` não observável (mecanismo medido); 6 testes novos nos formulários de conta; `pnpm test` 15/15; nenhum defeito desta feature |
| observe | pending | -                | -               | - (opcional)     |

## Notas

- Plano feito dentro de um `/cycle` autônomo. As decisões D1 a D7 e as perguntas em aberto estão no fim do
  `analyze/plan.md`.
- `NotificationItem.tsx` também foi alterado por `organization-event-notifications`, ainda não commitada. O
  commit desta feature que toca o arquivo precisa vir depois daquele, ou usar `git add -p`.
- No `/test`, o `review` ainda estava `in-progress`. Sem commit da feature (o `/cycle` não commita); quem commitar fecha essa linha.
