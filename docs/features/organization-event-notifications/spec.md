---
id: organization-event-notifications
title: Notificações dos eventos da organização
status: done
value: médio
effort: P
audience: produto
area: [apps/api, apps/app, packages/sdk, packages/internationalization]
mode: ambos
depends_on: []
contends_on: [packages/sdk/src/types/notification/notification.ts, apps/app/shared/lib/notifications.ts]
feature: organization-event-notifications
updated: 2026-11-30
---

# Notificações dos eventos da organização

> **Resumo**
> - **O quê:** o sino passa a avisar o que acontece na organização da pessoa: o convite que ela mandou foi aceito,
>   ela foi removida, ela virou dona, alguém saiu.
> - **Por quê:** hoje o sino só fala de cobrança e boas-vindas; num fork sem assinatura ele quase nunca acende, e
>   quem convida alguém não fica sabendo quando a pessoa entrou.
> - **Status:** `done` · valor médio · esforço P · produto. Em `main` desde a PR #85 (`cd94753`, 2026-11-30).
> - **Próximo passo:** nenhum.

## Problema

O dono de uma organização convida um colega e não tem retorno: precisa voltar à tela de membros para ver se o convite
virou membro. Quem recebe a propriedade da organização ou é removido dela descobre pelo efeito, não por aviso. A
central de notificações existe e funciona, mas só seis tipos a alimentam, todos de cobrança ou boas-vindas. Num fork
em modo simples, sem assinatura, ela mostra uma única notificação na vida da conta.

## O que já existe no repo

- `packages/sdk/src/types/notification/notification.ts:1-8`: os seis tipos atuais.
- `apps/api/(shared)/lib/notifications.ts:20`, `:39`: `emitNotification` e a variante que não derruba a rota se a
  gravação falhar.
- `apps/app/shared/lib/notifications.ts:18-31`: o mapa tipo → nível e link, que a interface usa para montar o texto.
- Os quatro eventos já são registrados na trilha, no ponto exato em que a notificação seria emitida:
  `apps/api/app/(routes)/invitations/accept/route.ts:72`, `organization/members/[id]/route.ts:67`,
  `organization/members/[id]/ownership/route.ts:76`, `organization/leave/route.ts:38`.
- **Lacuna:** nenhum tipo de notificação para eventos de organização, e nenhuma dessas rotas emite notificação.

## Evidência de mercado

- Nota: [`reference/research/end-user-experience-gaps.md`](../../../specs/reference/research/end-user-experience-gaps.md)
- Prevalência: não confirmada. A Makerkit diz que as notificações in-app funcionam para conta pessoal e de equipe,
  mas não lista quais eventos as geram. O `nextjs/saas-starter` registra convite e remoção de membro na página de
  atividade, sem notificação.
- Fontes: <https://makerkit.dev/docs/tanstack-supabase/notifications> · <https://github.com/nextjs/saas-starter>

O argumento é de completude, não de prevalência: o core tem central de notificações e organizações, e hoje uma não
fala da outra. O `in-app-notifications` deixou fora do corte só preferências, e-mail, broadcast e resumo, não novos
produtores.

## Proposta — corte de MVP

- [x] Quem mandou um convite recebe "Fulano entrou na organização" quando o convite é aceito.
- [x] Quem é removido recebe aviso de que deixou de fazer parte da organização.
- [x] Quem recebe a propriedade recebe aviso de que agora é dono, com link para a tela da organização.
- [x] O dono recebe aviso quando um membro sai por conta própria.
- [x] A notificação não grava o nome de quem agiu: a interface busca o nome pelo id na hora de exibir e mostra
      "Um membro" quando não acha (conta excluída, por exemplo).
- [x] Falha ao gravar a notificação não falha a ação da organização (mesmo comportamento dos produtores de cobrança).

### Fora do corte

- Notificação por e-mail desses eventos: o convite já vai por e-mail, e preferências por canal seguem descartadas.
- Avisar todos os membros de cada entrada: com organização grande, vira ruído; só quem convidou e o dono.
- Convite revogado ou expirado.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | quatro tipos novos de notificação e seus parâmetros |
| `apps/api` | emissão nas quatro rotas, depois da escrita bem-sucedida |
| `apps/app` | apresentação dos tipos novos (nível, link para a organização) |
| `apps/web` | N/A |
| `packages/*` | i18n dos quatro textos, com nome da pessoa como parâmetro |
| Infra/env | nenhum |

## Riscos e trade-offs

- Buscar o nome na leitura custa uma consulta a mais por notificação de organização exibida. O `/analyze` decide se
  a API devolve o nome junto da lista ou se a interface busca à parte.
- Com `NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED` desligada, as rotas respondem 404 e nada é emitido; nenhum custo
  para o fork sem membros.

## Sinais de pronto

- Convidar, aceitar em outra conta e voltar: o sino de quem convidou mostra a entrada.
- Transferir a propriedade: o novo dono vê o aviso com link para a organização.
- Derrubar a gravação de notificação num teste não impede a transferência.

## Decisões da triagem (2026-11-29)

- O nome de quem agiu é buscado pelo id na hora de exibir, com "Um membro" quando não for encontrado. A notificação
  grava só o id, para não reter por 90 dias o nome de quem excluiu a conta.

## Perguntas em aberto

Nenhuma.

## Conferência da entrega

Conferida em 2026-11-30 no working tree da branch `guilhermebittelbrunn/claude-cycle-sequential-specs`. Todos os
itens do corte estão no código.

| Item do corte | Evidência |
|---------------|-----------|
| Quem convidou recebe aviso quando o convite é aceito | `apps/api/app/(routes)/invitations/accept/route.ts:29` (`notifyInviter`), `:52-56` emite `organizationMemberJoined` para `invitedByUserId`, chamado em `:119`; só emite se quem convidou ainda é membro (`:36-44`) |
| Quem é removido recebe aviso | `apps/api/app/(routes)/organization/members/[id]/route.ts:79-83`, `organizationMemberRemoved` sem parâmetros |
| Quem recebe a propriedade recebe aviso com link para a organização | `apps/api/app/(routes)/organization/members/[id]/ownership/route.ts:88-92`, `organizationOwnershipReceived`; link `/organization` em `apps/app/shared/lib/notifications.ts:17`, `:37-40` |
| O dono recebe aviso quando um membro sai | `apps/api/app/(routes)/organization/leave/route.ts:22` (`notifyOwnerOfLeave`), `:41-45`, chamado em `:77`; não emite quando quem sai é o próprio dono (`:38`) |
| A notificação guarda só o id de quem agiu e a interface mostra "Um membro" quando não acha o nome | parâmetros `{ actorUserId }` em `packages/sdk/src/types/notification/notification.ts:29-32`; `actorName` no item da lista em `:56`; nome resolvido na leitura por `withActorNames` em `apps/api/(shared)/lib/notification-actors.ts:48-76`, usado em `apps/api/app/(routes)/notifications/route.ts:23`; fallback `copy.unknownActor` em `apps/app/shared/lib/notifications.ts:64-77`, com "Um membro", "A member" e "Un miembro" em `packages/internationalization/translations/apps/app/shared/notifications.ts:14`, `:74`, `:134` |
| Falha ao gravar a notificação não derruba a ação | as quatro rotas usam `emitNotificationQuietly` (`apps/api/(shared)/lib/notifications.ts:39-51`); teste em `apps/api/__tests__/organizationOwnershipRoute.test.ts:205-214` |

Os quatro tipos estão em `packages/sdk/src/types/notification/notification.ts:8-11`, com nível e link em
`apps/app/shared/lib/notifications.ts:32-41` e texto nos três idiomas em
`packages/internationalization/translations/apps/app/shared/notifications.ts:40-55`, `:100-115` e `:160-175`.

**`/test`:** 16 critérios aprovados, nenhum reprovado, nenhum sem verificação, em duas rodadas. A primeira reprovou o
critério 13 (e-mail longo estourando o corpo do item no sino), corrigido no `NotificationItem` com
`[overflow-wrap:anywhere]`. Suítes: api 2510 testes, app 1641, `pnpm test` 15/15 com o emulador (343 testes).

**Deriva:** nenhuma no comportamento. A spec deixava ao `/analyze` decidir onde buscar o nome; o plano escolheu a API
resolver `actorName` no `GET /notifications`, pelo Firebase Auth (`displayName`, depois e-mail). A notificação
gravada continua só com o id, como a triagem decidiu.

**Fora do código:** `docs/FORKING.md` passou a citar os dez tipos de notificação do core.

**Infra:** nenhuma pendência nova. Os índices de `notification` e o TTL de `expiresAt`, herdados de
`in-app-notifications`, seguem no `docs/PRE-PRODUCTION.md`.

**Branch:** `guilhermebittelbrunn/claude-cycle-sequential-specs`. PR: PR #85 (`feat/cycle-backlog-2026-11-30` → `main`), mergeada em 2026-11-30 às 14:38 UTC como `cd94753`; CI do merge verde nos seis jobs (`gh run 46441304314`).
