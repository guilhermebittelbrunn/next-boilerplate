# Handoff: papel de administrador dentro da organização

Implementado em 2026-12-29 sobre `feat/organization-admin-role`, sem commit.

## Blueprint → arquivos

| Item | Arquivos |
|---|---|
| 10.1 Contrato | `packages/sdk/src/types/{organization/organization.ts, organization/members.ts, audit/audit.ts, notification/notification.ts}`, `actions/organization/action.ts` (`changeMemberRole`) |
| 10.2 Guard | `apps/api/app/(guards)/organization.ts` (`ROLE_REQUIREMENTS`) |
| 10.3 Persistência | `organization-member.mapper.ts` (`organizationRoleOf`), `organization-member.repository.ts` (`removeAsManager`, `changeRole`), `organization-invitation.repository.ts` (`clearInviterEmail`), `account-erasure.ts`, `organization-member-profiles.ts`, `audit-level.ts` |
| 10.4 Rotas | nova `organization/members/[id]/role/route.ts`; `members/[id]/route.ts` usa `removeAsManager`; três rotas de convite com `role: "admin"`; `organization.schema.ts` (`parseChangeMemberRole`) |
| 10.5 Front | `OrganizationClient.tsx`, `OrganizationMembersTable.tsx`, `OrganizationInvitationsTable.tsx`, `useOrganizationActions.tsx` (`changeMemberRoleMutation`, `refreshTeam`), `useListOrganizationInvitations.tsx`, `shared/lib/notifications.ts` |
| 10.6 i18n | `pages/common/organization.ts`, `pages/common/account.ts`, `pages/admin/auditTrail.ts`, `shared/notifications.ts`, `packages/shared/utils.ts` |
| 10.7 Docs | `ARCHITECTURE.md`, `SECURITY.md`, `ROPA.md`, `FORKING.md`, `PRE-PRODUCTION.md`, `README.md` |

## Contrato

- `OrganizationRole` passa a ser `owner | admin | member`; novos `ORGANIZATION_ASSIGNABLE_ROLES` e
  `AssignableOrganizationRole`.
- `apiClient.organization.changeMemberRole(userId, { role })` chama `PUT /organization/members/:id/role`. Só o painel
  consome.
- Novas ações de trilha `organization.admin.grant` e `.revoke`; novos avisos `organizationAdminGranted` e
  `organizationAdminRevoked`.

## Códigos de erro

`ORGANIZATION_ADMIN_REQUIRED` (403), `ORGANIZATION_ADMIN_REMOVAL_FORBIDDEN` (403), `ORGANIZATION_ROLE_TARGET_OWNER`
(409) e `ORGANIZATION_ROLE_TARGET_ARCHIVED` (409) estão em `apiErrors` nos três idiomas.
`ORGANIZATION_OWNER_CANNOT_LEAVE` ganhou texto novo. A paridade passou (`pnpm --filter @repo/internationalization test`,
108 testes).

## Desvios do plano

- `SECURITY.md`: além de `×7` para `×8`, o total de rotas de negócio foi de "setenta e quatro" para "setenta e cinco".
- A matriz rota × papel importa as rotas por um mapa fixo, porque o Vite recusa import dinâmico com mais de um nível.
- Dois comentários que falavam só do dono foram ajustados (`members.ts` no SDK e `issue` no repositório de convites).

## Atalhos deliberados

- Convidar e revogar não releem o papel na gravação. Limite: um pedido aprovado pelo guard logo antes do rebaixamento
  ainda passa. Rever se o convite passar a conceder mais que acesso de membro.
- `clearInviterEmail` lê de uma vez todos os convites enviados pelo titular. Limite: volume pequeno por pessoa. Paginar
  se um fork permitir convite em massa.
- O convite enviado recarrega papel, membros e convites, e o botão só libera depois das três consultas.

## UI: hallmark e skills de design

Nenhuma tela ou componente novo, então a `hallmark` não foi invocada. `sloplint --scope app` nos três `.tsx` tocados:
0 `FAIL`, 0 `REFLEX`, 0 `WARN`.

| Skill | Efeito |
|---|---|
| `anti-ui-slop` | nenhuma mudança; a tela segue o sistema existente |
| `emil-design-eng` | nenhuma mudança; menu, press e foco vêm do `ActionsMenu`, e nada anima de novo |
| `break-ui` | só leitura do código, sem o alternador de dados; o risco do selo longo está na lista do `/test` |
| `web-design-guidelines` | conferidas acessibilidade, foco e conteúdo longo (a primeira parte das regras); ícones novos com `aria-hidden` |
| `thinkui-anti-slop` | sem chave do ThinkUI, então sem evidência externa |

Puladas: `frontend-design`, `ui-ux-pro-max` e `design-taste-frontend-v1` (não há tela nova), as de movimento (o diff não
tem animação), `ask-sonner` (usa o `useAlert` existente), `pick-ui-library` (sem dependência) e `mobile-native` (os
alvos de toque não mudaram).

Gate de 6 perguntas:

1. Específico: os menus e textos dependem dos três papéis deste produto (`organizationTeamPage.test.tsx`).
2. Evidência: não houve (sem chave).
3. Estados: vazio, carregando e erro continuam no `Table` e no `LoadErrorState`; não foram vistos renderizados.
4. Conteúdo: todo texto novo vem do dicionário (`sloplint` limpo, paridade verde).
5. Hierarquia: a tabela de membros continua sendo o elemento principal; a verificar no `/test`.
6. Limites: a tela não foi renderizada.

## Validação

| Comando | Resultado |
|---|---|
| `pnpm check` | 1967 arquivos, sem erro |
| `typecheck` de `sdk`, `api`, `app`, `internationalization` | sem erro |
| `apps/api`: `vitest run` | 249 arquivos, 3574 testes |
| `packages/sdk` e `packages/internationalization`: `test` | 67 e 108 testes |
| `pnpm --filter app test` | 2273 passaram e 1 falhou, por um seletor do teste novo; corrigido |
| depois da correção: `organizationTeamPage`, `useOrganization`, `organizationTransferKeyboard`, `notificationCopy`, `accountActivityCopy` | 62 testes |
| emulador: `organizationMemberRole`, `organizationOwnershipTransfer`, `organizationInvitation` | 21 testes |

A suíte completa da `app` não rodou de novo depois da correção. A porta 8080 estava com o emulador de Firestore de outro
worktree, sem Storage, e nesse estado o `pnpm test:emulator` recusa rodar. Os três arquivos acima rodaram num emulador
temporário na porta 8285, encerrado ao final. `test:scripts`, `build` e `pnpm e2e` não rodaram. Não houve smoke: nenhum
app subiu.

## A verificar no `/test`

Nada abaixo foi visto rodando.

1. Dono promove e rebaixa: selo, toast, menu trocado e foco de volta ao botão da linha.
2. Administrador sem menu nas linhas do dono e dos outros administradores; revoga convite do dono; sai da equipe.
3. Rebaixar em outra sessão e tentar remover na tela antiga: toast com o motivo e controles somem. No Network, conferir
   se sai algum `GET /organization/invitations` com 403 durante o recarregamento.
4. 390 px em es: o selo "Administrador de la organización" não quebra linha, e a coluna de nome usa `break-all`. Medir se
   o e-mail continua legível. Se não, `whitespace-normal` no selo.
5. Contraste do selo `outline` nos dois temas; `impeccable audit` na tela.
6. Falha do `GET /organization` ao usar o botão de atualizar: pelo código, o `Container` troca a página pelo estado de
   erro. Confirmar se é aceitável.
7. Chamadas diretas à API com token de administrador, sino, trilha do admin, "Atividade da conta", `/admin` barrado,
   personificação.
8. `pnpm turbo run lint typecheck test test:emulator` com a porta 8080 livre.

## Lacunas de teste

- O `PUT` de papel com corpo grande demais não tem teste próprio (usa `parseRequestJson`).
- `clearInviterEmail` com mais de 500 convites não foi exercitado.

## Pendências e bloqueios

Nenhuma de infraestrutura: sem variável, índice, regra ou dependência nova. Na entrega, publicar a `api` antes da `app`.
Nenhuma decisão de produto em aberto.
