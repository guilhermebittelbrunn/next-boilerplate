# Handoff do `/develop`: Notificações dos eventos da organização

Implementação do plano em `analyze/plan.md`, feita em rodada autônoma do `/cycle`. Nenhum commit, nenhuma
branch. Outras specs vão rodar no mesmo working tree depois desta, então a lista de arquivos abaixo é a
fronteira do diff desta feature.

## Arquivos tocados (lista completa)

| Camada | Arquivo | Estado |
|--------|---------|--------|
| `packages/sdk` | `packages/sdk/src/types/notification/notification.ts` | alterado |
| `packages/sdk` | `packages/sdk/src/actions/notification/action.ts` | alterado |
| `apps/api` | `apps/api/(shared)/repositories/organization-invitation.repository.ts` | alterado |
| `apps/api` | `apps/api/(shared)/lib/organization-member-profiles.ts` | alterado (só `export`) |
| `apps/api` | `apps/api/(shared)/lib/notification-actors.ts` | novo |
| `apps/api` | `apps/api/app/(routes)/notifications/route.ts` | alterado |
| `apps/api` | `apps/api/app/(routes)/invitations/accept/route.ts` | alterado |
| `apps/api` | `apps/api/app/(routes)/organization/members/[id]/route.ts` | alterado |
| `apps/api` | `apps/api/app/(routes)/organization/members/[id]/ownership/route.ts` | alterado |
| `apps/api` | `apps/api/app/(routes)/organization/leave/route.ts` | alterado |
| `apps/api` | `apps/api/__tests__/notificationActors.test.ts` | novo |
| `apps/api` | `apps/api/__tests__/notificationsRoute.test.ts` | alterado |
| `apps/api` | `apps/api/__tests__/notificationsRouteImpersonation.test.ts` | alterado (uma linha de mock) |
| `apps/api` | `apps/api/__tests__/invitationsRoutes.test.ts` | alterado |
| `apps/api` | `apps/api/__tests__/organizationMembersRoute.test.ts` | alterado |
| `apps/api` | `apps/api/__tests__/organizationOwnershipRoute.test.ts` | alterado |
| `apps/app` | `apps/app/shared/lib/notifications.ts` | alterado |
| `apps/app` | `apps/app/shared/hooks/useListNotifications.ts` | alterado (tipo) |
| `apps/app` | `apps/app/shared/hooks/useNotificationActions.ts` | alterado (tipo) |
| `apps/app` | `apps/app/shared/components/notifications/NotificationItem.tsx` | alterado (tipo) |
| `apps/app` | `apps/app/__tests__/notificationCopy.test.ts` | alterado |
| `packages/internationalization` | `packages/internationalization/translations/apps/app/shared/notifications.ts` | alterado |
| `docs` | `docs/FORKING.md` | alterado (seção "Avisar o usuário") |
| fluxo | `docs/features/organization-event-notifications/develop/handoff.md`, `STATE.md` | novo / alterado |

Não são desta feature e já estavam modificados quando o `/develop` começou: `specs/BACKLOG.md`,
`specs/reference/AUDIT.md`, `specs/features/core-versioning-fork-updates.md`,
`specs/features/organization-event-notifications.md` e
`docs/features/checkout-trial-promotion-codes/spec.md`. Pertencem à auditoria do `/cycle`.

## Blueprint → arquivos

- **10.1 Contrato.** Os quatro tipos entraram em `NOTIFICATION_TYPES` e `NotificationParamsByType`.
  `NotificationListItemDTO = NotificationDTO & { actorName: string | null }` é novo, e
  `NotificationActions.list` devolve `PageDTO<NotificationListItemDTO>`. O `NotificationDTO` não mudou.
- **10.4 Produtores.** O outcome `accepted` do repositório de convite carrega `invitedByUserId`. As quatro
  rotas chamam `emitNotificationQuietly` depois do `recordAuditEvent`, sem `dedupeKey`:
  - aceite: `notifyInviter` só avisa quem convidou se ainda for membro da organização (D3);
  - remoção: `organizationMemberRemoved` com `{}` para o removido;
  - transferência: `organizationOwnershipReceived` com `actorUserId` = dono anterior;
  - saída: `notifyOwnerOfLeave` lê `organizationRepository.findById` e avisa o dono.
  As leituras extras do aceite e da saída ficam dentro de `try/catch` com
  `logEvent("notifications", "recipient-lookup-failed", { type, reason })`, para a ação já gravada não
  virar 500.
- **4.2 Nome na lista.** `withActorNames` em `notification-actors.ts` junta os `actorUserId` distintos,
  lê os perfis por id, busca no Auth pelo `authUsersByUid` (agora exportado) e devolve
  `displayName || email`, ou `null`. Se qualquer leitura falhar, todos os itens saem com `actorName: null`
  e o log `actor-lookup-failed` registra só o nome do erro. Sem nenhum `actorUserId` na página, o helper
  não toca Firestore nem Auth.
- **10.5 Front.** `notificationPresentation` ganhou os quatro tipos com `href` `/organization`, nível
  `warning` para a remoção e `info` para os outros. `describeNotification` aceita `actorName` e interpola
  `{name}`. Hooks e `NotificationItem` usam `NotificationListItemDTO`. Nenhuma mudança visual.
- **10.5 i18n.** `unknownActor` e os quatro tipos nos três idiomas, com o texto da tabela do plano.
- **10.6 Docs.** `docs/FORKING.md` diz agora "dez tipos" e o passo 4 da receita descreve a convenção
  `actorUserId`/`{name}` e quando deixar o `dedupeKey` de fora.

## Contrato e raio de impacto

`NotificationActions.list` mudou o tipo de retorno. Consumidores: `useListNotifications.ts`,
`useNotificationActions.ts` e `NotificationItem.tsx`, todos em `apps/app/shared/`. `apps/web` não usa
notificações (`pnpm turbo run typecheck --filter=web` passou). A exportação de conta continua com
`NotificationDTO`, sem `actorName`.

`AcceptInvitationOutcome` ganhou um campo no ramo `accepted`. Só a rota de aceite e os testes usam esse
tipo.

## Códigos de erro

Nenhum `error.code` novo, nenhuma entrada nova em `apiErrors`.

## Desvios do plano

1. **Precedência de `{name}` em `describeNotification`.** O plano montava
   `{ ...params, name: actorName ?? copy.unknownActor }`, o que sobrescreveria um `params.name` gravado e
   quebraria o teste existente "interpola {param} com os parâmetros" (`Hi Ana`). A ordem adotada é:
   `unknownActor` como padrão, depois `params`, depois `actorName` quando existe. Para os quatro tipos novos
   o resultado é o mesmo do plano.
2. **`displayName || email` no lugar de `??`.** Um `displayName` vazio no Auth viraria nome vazio no texto.
   Com `||`, ele cai para o e-mail.
3. **Mock de `@repo/auth/server` em `notificationsRouteImpersonation.test.ts`.** A rota de lista agora
   importa, por transitividade, `@repo/auth/server`, que é `server-only`. Sem o mock, o arquivo falhava ao
   importar. O plano não previa a mudança nesse teste.
4. **Teste de emulador.** O plano deixava opcional uma asserção de `invitedByUserId` em
   `organizationInvitation.emulator.test.ts`. Não foi feita: os testes de rota cobrem o uso, e a leitura do
   campo dentro da transação continua sem prova contra o Firestore real.

Nenhuma decisão do plano estava errada a ponto de exigir correção.

## Validação

| Gate | Comando | Resultado |
|------|---------|-----------|
| lint | `pnpm check` | 1313 arquivos, nenhuma correção |
| typecheck | `pnpm turbo run typecheck --filter=api --filter=app` | 2/2 tasks ok |
| typecheck | `pnpm turbo run typecheck --filter=@repo/sdk --filter=@repo/internationalization --filter=web` | 3/3 tasks ok |
| testes api | `pnpm --filter api test` | 164 arquivos, 2510 testes, todos passando |
| testes app | `pnpm --filter app test` | 178 arquivos, 1641 testes, todos passando |
| paridade i18n | `pnpm --filter @repo/internationalization test` | 7 arquivos, 67 testes, todos passando |

`test:emulator` não rodou: nada desta feature mudou consulta, regra ou índice.

O que os testes provam, por arquivo:

- `invitationsRoutes.test.ts`: aceite emite `organizationMemberJoined` para quem convidou com
  `{ actorUserId }`; não emite em `already-accepted`, nas cinco recusas, com quem convidou fora da
  organização, com `invitedByUserId: null`; com a leitura de quem convidou falhando, responde 200.
- `organizationMembersRoute.test.ts`: remoção emite `organizationMemberRemoved` com `{}`; recusas não
  emitem; saída emite `organizationMemberLeft` para o dono; organização sem documento não emite; leitura do
  dono falhando ainda responde 204; `not-member` não lê a organização nem emite.
- `organizationOwnershipRoute.test.ts`: com o `emitNotificationQuietly` real e `emitOnce` mockado, a
  transferência grava `organizationOwnershipReceived` com o dono anterior em `actorUserId`; com `emitOnce`
  rejeitando, responde 200 com `ownerUserId`; recusas não emitem.
- `notificationActors.test.ts`: os casos da seção 8 do plano (sem actor, actor repetido, `displayName`
  antes do e-mail, perfil arquivado, conta excluída, id não string, Auth falhando).
- `notificationsRoute.test.ts`: `GET /notifications` devolve `actorName` em cada item, resolvido e `null`.
- `notificationCopy.test.ts`: corpo com o nome, "Um membro"/"A member"/"Un miembro" quando falta, remoção
  sem nome, `href` `/<locale>/organization` e níveis dos quatro tipos.

## Gate de design (`docs/DESIGN.md` §5)

Não há tela nova nem reformulada. Os itens novos usam o `Item` do sino já existente.

1. Específico: não se aplica, nenhuma superfície nova.
2. Evidência: passo pulado, nenhuma decisão de layout a tomar.
3. Estados: os estados do sino não mudaram; não foram vistos renderizados nesta etapa.
4. Conteúdo: nenhum texto fixo no markup; a copy vem do dicionário (teste de paridade e
   `notificationCopy.test.ts`).
5. Hierarquia: a mesma dos itens atuais (título como link, corpo, data).
6. Limites: nada foi renderizado. Smoke local não foi feito.

## A verificar no `/test`

Nada abaixo foi medido nesta etapa.

- Os quatro fluxos da seção 9 do plano com `NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED="true"` e emulador:
  aceite, transferência, saída e remoção, cada um conferindo o aviso no sino de quem recebe e o link para
  `/organization`.
- `invitedByUserId` sai do documento real dentro da transação. Repro: aceitar um convite pelo link e
  conferir que o dono recebe "Novo membro na organização".
- Nome ausente: arquivar a conta de quem agiu e reabrir o sino do destinatário; o corpo deve começar com
  "Um membro".
- Membros desligados (chave vazia): `GET /notifications` responde 200 e o sino lista os tipos antigos.
- Corpo com e-mail longo sem espaço dentro do `line-clamp-3` em 390 px: o título tem
  `[overflow-wrap:anywhere]`, o corpo não. Conferir se estoura a largura.
- O texto da remoção ("Você voltou para a sua própria organização") depende de o guard resolver a
  organização de origem do removido na próxima requisição. Conferir na tela `/organization` do removido.
- Três idiomas, claro e escuro, mobile, e admin personificando o dono (avisos visíveis, botões de marcar
  desabilitados).

## Lacunas de teste conhecidas

- Nenhum teste contra o emulador lê `invitedByUserId` do outcome do aceite.
- Nenhum teste de componente renderiza `NotificationItem` com `actorName`; a interpolação é coberta só na
  função `describeNotification`.

## Decisões em aberto

Nenhuma nova. As decisões D1 a D8 do plano foram seguidas como estão.
