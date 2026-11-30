---
slug: account-activity-history
title: Atividade da conta visível para a própria pessoa
task: -
spec: account-activity-history
branch: -
epic: -
updated: 2026-11-30 03:19
---

# Pipeline — Atividade da conta visível para a própria pessoa

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-11-30 02:40 | analyze/plan.md | `GET /account/activity` no painel comum com projeção sem rótulos (ação, papel, data), id e cursor opacos para não vazar o uid do admin, e bloco no fim da aba Segurança; índice já declarado |
| develop | done    | 2026-11-30 02:53 | develop/handoff.md | `GET /account/activity` com id e cursor opacos (sha256), `listPageForInvolvedUser`, painel no fim da aba Segurança com vazio/carregando/erro, i18n nos 3 idiomas, ROPA e PRE-PRODUCTION §1.2 atualizados; `parseListParams` extraído sem mudar `parseListQuery` |
| review  | done    | 2026-11-30 09:10 | review/review.md | sem 🔴/🟡; projeção, ref sha256, cursor e âncora conferidos por leitura; `tabular-nums` na data; branch atual reprovada no regex, proposta `feat/account-activity-history`; rodada 2: data e hora quebram em duas linhas no mobile em vez de rolar a tabela; commits feitos na branch `feat/cycle-backlog-2026-11-30` |
| test    | done    | 2026-11-30 03:19 | test/report.md | rodada 2: data/hora em dois spans; 375 px sem rolagem (303/303) e hora visível nos 3 idiomas, light/dark; desktop numa linha; `app` 1684 verdes; 503 sem índice 🔒 |
| observe | pending | -                | -               | - (opcional)     |

## Notas

- Rodada autônoma do `/cycle`. As sete decisões (D1 a D7) estão em "Perguntas em aberto" no plano, cada uma com
  a alternativa descartada.
- Dois desvios da spec, ambos para cumprir a própria spec: o DTO não reaproveita `AuditEventDTO`, que carrega
  `actorLabel` e `actorUid` (D5); e o id e o cursor da resposta são opacos, porque o id do evento de
  personificação contém o uid do admin (`apps/api/(shared)/lib/audit-recorder.ts:65`) (D4).
- `accountTabRouting.ts` e `AccountTabs.tsx`, citados no `contends_on` da spec, não são tocados.
- Pré-requisito de infra já existente, não novo: o índice `auditEvent` `involvedUserIds` + `createdAt`
  (`firestore.indexes.json:55-61`), não publicado segundo `docs/PRE-PRODUCTION.md` §1.2. Sem ele o bloco mostra o
  estado de erro com `503 PAGINATION_INDEX_MISSING`.
- `/test`: o gate `review` continua `in-progress`, mas nenhum commit da feature existe ainda (working tree), então não há gate mentindo; o fechamento cabe ao orquestrador do `/review`.
