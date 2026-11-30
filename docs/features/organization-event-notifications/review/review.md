# Revisão: Notificações dos eventos da organização

Revisão feita em rodada autônoma do `/cycle`, por leitura do diff e gates estáticos. Nenhum app subiu,
nenhuma suíte de teste rodou nesta etapa. O escopo é a lista de arquivos do `develop/handoff.md`; a
auditoria do backlog que está no mesmo working tree ficou de fora da revisão e aparece só no plano de
commits.

## Branch

- Atual: `guilhermebittelbrunn/claude-cycle-sequential-specs`, sem upstream e sem commit à frente de
  `origin/main`. Não é protegida.
- Regex de validação do nome: **inválida**. O nome não segue `<project>/<type>/<title>`.
- O que foi feito: nada. A rodada processa várias specs em sequência no mesmo working tree, e o
  orquestrador pediu para não criar nem trocar de branch agora.
- Nome proposto: `feat/organization-event-notifications`. O diff atravessa `packages/sdk`, `apps/api`,
  `apps/app` e `packages/internationalization`, então o projeto é omitido. Passou no regex.
- A decisão de branch fica para quando o usuário aprovar os commits (ver "Decisões em aberto").

## Achados

### 🔴 Bloqueante

Nenhum.

### 🟡 Atenção

Nenhum.

### 🟢 Sugestão / nit

- `apps/api/(shared)/lib/notification-actors.ts:16`: `resolveActorNames` faz um `findById` por ator
  distinto. A página é limitada por `parseListQuery`, então são no máximo tantas leituras quanto o
  tamanho da página, em paralelo. Um `db.getAll` reduziria a uma ida ao Firestore, mas o mesmo padrão já
  existe em `describeOrganizationMembers`. Fica como está.
- `apps/api/(shared)/lib/notification-actors.ts:62`: o nome é resolvido na leitura, sem conferir se quem
  recebe ainda está na organização do ator. Uma pessoa removida continua vendo, por até 90 dias (TTL da
  notificação), o `displayName` ou e-mail **atual** de quem entrou ou saiu enquanto ela era membro. O
  dado já era conhecido dela na época (ela convidou pelo e-mail, ou via a lista de membros), e o corte da
  spec pede exatamente a resolução na leitura. Registrado, sem ação.
- O `params.actorUserId` é id de outra pessoa e entra na exportação de conta de quem recebeu
  (`NotificationDTO` com os parâmetros). É um id interno, sem nome nem e-mail. Sem ação.

### ✅ OK

- Contrato: `NOTIFICATION_TYPES` e `NotificationParamsByType` com os quatro tipos;
  `NotificationListItemDTO` só na lista, `NotificationDTO` intacto, exportação de conta sem `actorName`.
  Consumidores de `NotificationActions.list` são os três arquivos de `apps/app/shared/` já ajustados;
  `apps/web` não usa notificações.
- Produtores: os quatro emitem depois da escrita e do `recordAuditEvent`, por `emitNotificationQuietly`,
  e só no ramo de sucesso (`accepted`, remoção concluída, `transferred`, `removed`). Recusas e
  `already-accepted` não emitem.
- `invitations/accept/route.ts:29`: `notifyInviter` só avisa quem convidou se ainda for membro, e a
  leitura extra tem `try/catch` com `logEvent` sem mensagem do Firestore. A ação já gravada não vira 500.
- `organization/leave/route.ts:22`: lê o dono por `organizationRepository.findById`, ignora documento
  ausente e o caso `ownerUserId === leaverId`.
- `organization-invitation.repository.ts:341`: `invitedByUserId` sai do documento lido dentro da
  transação, com `typeof` antes de confiar no valor.
- `notification-actors.ts`: sem nenhum `actorUserId` na página, não toca Firestore nem Auth. Perfil
  arquivado volta `null` porque `BaseRepository.findById` ignora `deletedAt`. Falha em qualquer leitura
  vira `actorName: null` em todos os itens, com log só do nome do erro.
- `apps/app/shared/lib/notifications.ts:74`: `unknownActor` como padrão, depois `params`, depois
  `actorName`. Não sobrescreve `params.name` de tipos existentes; nenhum tipo antigo usa `{name}`.
- Autorização: rotas continuam atrás de `requireOrganizationApi` com `role: "owner"` onde já estava e de
  `requireCommonPanelApi` na lista; o destinatário sempre vem de um id resolvido no servidor.
- i18n: `unknownActor` e os quatro tipos nos três idiomas, mesma estrutura. Nenhum `error.code` novo.
- Comentários explicam regra (quem convidou só ouve enquanto for membro; falha na busca só custa o
  aviso) e não citam artefato do fluxo.
- Corte de MVP da spec: os seis itens têm produtor ou apresentação correspondente. O nome é resolvido
  pela API, não pela interface; a spec deixava essa escolha para o `/analyze`, que decidiu assim.
- `docs/FORKING.md`: "dez tipos" confere com os dez itens de `NOTIFICATION_TYPES`.

## Correções aplicadas

Na primeira passada, nenhuma: a leitura não encontrou defeito que justificasse edição. Na rodada 2,
`[overflow-wrap:anywhere]` no `ItemDescription` de `NotificationItem.tsx`, depois do defeito medido
pelo `/test` (seção "Rodada 2").

## Raio de impacto

- `NotificationActions.list` passou a devolver `PageDTO<NotificationListItemDTO>`. Como o tipo novo
  estende `NotificationDTO`, é compatível para quem só lê. Consumidores: `useListNotifications.ts`,
  `useNotificationActions.ts`, `NotificationItem.tsx`.
- `AcceptInvitationOutcome` ganhou `invitedByUserId` no ramo `accepted`. Usado só pela rota de aceite e
  pelos testes.
- `authUsersByUid` passou a ser exportado; o comportamento não mudou.

## Verificar no `/test`

Nada abaixo foi medido nesta etapa nem no `/develop`.

1. **`invitedByUserId` lido do documento real dentro da transação** (sustenta o principal aviso da
   feature). Repro: com emulador e `NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED="true"`, o dono convida
   `qa-org-notif-member@example.com`, o convidado aceita pelo link, e o sino do dono mostra "Novo membro
   na organização" com o nome do convidado.
2. **Os outros três fluxos** com o aviso no sino de quem recebe e o link para `/<locale>/organization`:
   transferência (novo dono vê o nome do anterior), saída (dono vê quem saiu) e remoção (removido vê
   "Acesso à organização encerrado").
3. **Texto da remoção** ("Você voltou para a sua própria organização"): conferir na tela `/organization`
   do removido que ele de fato está na organização de origem na requisição seguinte.
4. **Nome ausente**: arquivar a conta de quem agiu e reabrir o sino do destinatário; o corpo começa com
   "Um membro" / "A member" / "Un miembro".
5. **Conta sem `displayName`**: o corpo traz o e-mail, não texto vazio.
6. **Membros desligados** (variável vazia): `GET /notifications` responde 200 e o sino lista os tipos
   antigos.
7. **E-mail longo sem espaço no corpo**, em 390 px: o título tem `[overflow-wrap:anywhere]`, o corpo
   não. Conferir se estoura a largura do item.
8. **Admin personificando o dono**: avisos novos visíveis, botões de marcar desabilitados. Três idiomas,
   claro, escuro e mobile.
9. **Remedir o critério 13 depois da correção da rodada 2.** Repro: no mobile (390 px), um aviso cujo
   corpo traz um e-mail longo sem espaço. No `ItemDescription`, `scrollWidth` deve ser igual a
   `clientWidth` (antes: 499 contra 249), o e-mail deve quebrar dentro da largura e o corpo continuar
   limitado a três linhas, com reticências quando passar disso.

## Lacunas de teste

| Lacuna (do handoff) | Veredito |
|---------------------|----------|
| Nenhum teste contra o emulador lê `invitedByUserId` do outcome do aceite | Continua aberta. Coberta pelo item 1 da lista acima; se o `/test` quiser fechar em código, a asserção cabe em `organizationInvitation.emulator.test.ts`. |
| Nenhum teste de componente renderiza `NotificationItem` com `actorName` | Continua aberta, baixa prioridade: `NotificationItem` repassa o objeto inteiro para `describeNotification`, que já tem teste. |

## Decisões em aberto

1. **Branch.** A atual não passa no regex. Recomendação: no momento de commitar, criar
   `feat/organization-event-notifications` a partir da branch atual e commitar lá. Se as outras specs da
   rodada forem para a mesma PR, o nome precisa ser outro, decidido pelo usuário.

## Gates estáticos

| Gate | Comando | Resultado |
|------|---------|-----------|
| lint | `pnpm check` | 1313 arquivos, nenhuma correção |
| typecheck | `pnpm turbo run typecheck --filter=api --filter=app --filter=@repo/sdk --filter=@repo/internationalization` | 4/4 tasks ok (cache) |
| paridade i18n | `pnpm --filter @repo/internationalization test` | 7 arquivos, 67 testes passando |

Suítes de `api` e `app` não rodaram aqui; o número do handoff (api 2510, app 1641) é dele e fica para o
`/test` remedir.

## Rodada 2: defeito achado pelo `/test`

O `/test` (rodada 1 de 2) reprovou o critério 13. Esta revisão não pegou o defeito: ele estava listado
como item 7 de "Verificar no `/test`", herdado do handoff, e foi o QA quem mediu.

- **Defeito** (🟡): `apps/app/shared/components/notifications/NotificationItem.tsx:108`. O
  `ItemDescription` tinha `line-clamp-3 text-pretty` sem `[overflow-wrap:anywhere]`, que o título (linha
  96) já tem. Com um e-mail longo sem espaço no corpo, o QA mediu `scrollWidth` 499 px contra
  `clientWidth` 249 px no mobile, e o texto era cortado sem reticências.
- **Correção aplicada**: `[overflow-wrap:anywhere]` no `className` do `ItemDescription`.
- **Por que não briga com o resto**, conferido por leitura: `overflow-wrap` decide onde a linha pode
  quebrar, e a quebra acontece antes de o `line-clamp` contar as linhas. O e-mail passa a ocupar várias
  linhas dentro da largura, e o clamp corta na terceira com reticências, como já faz com texto comum.
  `text-pretty` (`text-wrap: pretty`) só escolhe entre pontos de quebra já permitidos. O padrão
  `line-clamp-2 text-balance` do `ItemDescription` em `packages/design-system/components/ui/item.tsx:133`
  é sobrescrito pelas classes do app via `cn`, e nada nele mexe em `overflow-wrap`.
- **Gates depois da correção**: `pnpm check` com 1313 arquivos e nenhuma correção;
  `pnpm turbo run typecheck --filter=app` com 1/1 task ok (sem cache, porque o arquivo mudou).
- **Medição pendente**: item 9 de "Verificar no `/test`".
- **Plano de commits**: o arquivo já está no commit 6, nada muda na ordem.

## Plano de commits

Ordem proposta, um bloco por vez. Mensagens em inglês.

1. `docs(specs): audit backlog`
   - `specs/BACKLOG.md`
   - `specs/reference/AUDIT.md`
   - `specs/features/core-versioning-fork-updates.md`
   - `specs/features/organization-event-notifications.md`
   - `docs/features/checkout-trial-promotion-codes/spec.md`
2. `feat(sdk): add organization notification types and list item actor name`
   - `packages/sdk/src/types/notification/notification.ts`
   - `packages/sdk/src/actions/notification/action.ts`
3. `feat(api): resolve notification actor names on list`
   - `apps/api/(shared)/lib/notification-actors.ts`
   - `apps/api/(shared)/lib/organization-member-profiles.ts`
   - `apps/api/app/(routes)/notifications/route.ts`
   - `apps/api/__tests__/notificationActors.test.ts`
   - `apps/api/__tests__/notificationsRoute.test.ts`
   - `apps/api/__tests__/notificationsRouteImpersonation.test.ts`
4. `feat(api): notify inviter when an invitation is accepted`
   - `apps/api/(shared)/repositories/organization-invitation.repository.ts`
   - `apps/api/app/(routes)/invitations/accept/route.ts`
   - `apps/api/__tests__/invitationsRoutes.test.ts`
5. `feat(api): notify on member removal, member leave and ownership transfer`
   - `apps/api/app/(routes)/organization/members/[id]/route.ts`
   - `apps/api/app/(routes)/organization/leave/route.ts`
   - `apps/api/app/(routes)/organization/members/[id]/ownership/route.ts`
   - `apps/api/__tests__/organizationMembersRoute.test.ts`
   - `apps/api/__tests__/organizationOwnershipRoute.test.ts`
6. `feat(app): present organization notifications with actor name`
   - `apps/app/shared/lib/notifications.ts`
   - `apps/app/shared/hooks/useListNotifications.ts`
   - `apps/app/shared/hooks/useNotificationActions.ts`
   - `apps/app/shared/components/notifications/NotificationItem.tsx`
   - `apps/app/__tests__/notificationCopy.test.ts`
7. `feat(internationalization): add organization notification copy`
   - `packages/internationalization/translations/apps/app/shared/notifications.ts`
8. `docs: document organization notification types in forking guide`
   - `docs/FORKING.md`
9. `docs(specs): close organization-event-notifications` (placeholder; os arquivos vêm do `/spec --close`)
10. `docs(features): organization-event-notifications`
    - `docs/features/organization-event-notifications/`

Os commits 2 a 7 deixam o typecheck quebrado entre si (o SDK novo exige o `Record` completo em
`notificationPresentation` e as chaves no dicionário), o que é normal para a ordem de dependência do repo
e se resolve no 7.

Varredura de segredo em `docs/features/organization-event-notifications/`: nenhuma senha, token ou e-mail
real. O único e-mail citado é `qa-org-notif-member@example.com`.

Título de PR sugerido: `feat: organization event notifications`.

### Commits realizados

(preenchido pelo orquestrador)
