---
slug: organization-event-notifications
title: Notificações dos eventos da organização
task: -
spec: organization-event-notifications
branch: -
epic: -
updated: 2026-11-30 00:45
---

# Pipeline: Notificações dos eventos da organização

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-11-29 23:51 | analyze/plan.md | Quatro tipos novos no SDK (`organizationMemberJoined`, `organizationMemberRemoved`, `organizationOwnershipReceived`, `organizationMemberLeft`) com só `actorUserId` gravado; emissão por `emitNotificationQuietly` nas rotas de aceite, remoção, transferência e saída; `GET /notifications` resolve `actorName` na leitura (`displayName ?? email`, "Um membro" quando falta); link para `/organization`; nenhum índice, env ou regra nova |
| develop | done    | 2026-11-30 00:01 | develop/handoff.md | Quatro produtores com `emitNotificationQuietly`, `withActorNames` no `GET /notifications`, `NotificationListItemDTO` no SDK, copy nos três idiomas e `FORKING.md` corrigido; api 2510 e app 1641 testes passando |
| review  | done    | 2026-11-30 09:10 | review/review.md | Leitura sem bloqueante nem correção; gates estáticos verdes (check 1313, typecheck 4/4, i18n 67); 8 itens em "Verificar no `/test`"; branch atual fora do padrão, proposta `feat/organization-event-notifications`; rodada 2: `[overflow-wrap:anywhere]` no corpo do `NotificationItem` (critério 13 reprovado pelo `/test`); commits feitos na branch `feat/cycle-backlog-2026-11-30` |
| test    | done    | 2026-11-30 00:45 | test/report.md  | 16 critérios aprovados depois da rodada 2: o corpo com e-mail longo agora quebra (`scrollWidth` igual a `clientWidth`, 3 linhas com reticências, 390 px e desktop, claro e escuro); api 2510, app 1641, i18n 67, `pnpm test` 15/15 com emulador 343; lacuna do `invitedByUserId` fechada com teste de emulador |
| observe | pending | -                | -               | - (opcional)     |

## Notas

- Plano feito em rodada autônoma do `/cycle`. As oito decisões tomadas sem confirmação (D1 a D8) estão no
  fim do `analyze/plan.md`, cada uma com a opção adotada, a descartada e o motivo.
- Nenhum pré-requisito manual de infra novo. Os herdados de `in-app-notifications` (índices de
  `notification` e TTL de `expiresAt` no projeto real) seguem em `docs/PRE-PRODUCTION.md` e não reprovam
  esta entrega.
- `docs/FORKING.md` diz que o core traz quatro tipos de notificação; são seis hoje e serão dez. A correção
  entra no escopo desta feature (seção 10.6 do plano).
