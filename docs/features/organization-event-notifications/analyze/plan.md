# Plano: Notificações dos eventos da organização

- **Spec de origem:** `specs/features/organization-event-notifications.md` (status `approved` na entrada)
- **Rodada:** `/cycle` autônomo, sem perguntas ao usuário. As decisões tomadas sem confirmação estão na
  seção "Perguntas em aberto", cada uma com a opção adotada, a descartada e o motivo.
- **Precedente:** `docs/features/in-app-notifications/` entregou a central (coleção, rotas, sino,
  `emitNotificationQuietly`). Esta tarefa só acrescenta produtores e tipos; não mexe em coleção, índice
  nem rota de escrita.

---

## Etapa 1: Análise

### 1. Contexto

**Resumo.** As quatro mudanças de composição da organização (convite aceito, membro removido,
propriedade transferida, membro saiu) passam a gerar uma notificação no sino de quem é afetado.

**Problema** (da spec, não re-litigado): quem convida não sabe quando o convite virou membro, quem é
removido ou recebe a propriedade descobre pelo efeito, e num fork sem assinatura o sino quase nunca
acende. Os seis tipos atuais são todos de cobrança ou boas-vindas
(`packages/sdk/src/types/notification/notification.ts:1-8`).

**Corte de MVP** (da spec):

| # | Evento | Quem recebe | Rota que emite |
|---|--------|-------------|----------------|
| 1 | Convite aceito | quem enviou o convite (`invitedByUserId`) | `POST /invitations/accept` |
| 2 | Membro removido | a pessoa removida | `DELETE /organization/members/[id]` |
| 3 | Propriedade transferida | o novo dono | `POST /organization/members/[id]/ownership` |
| 4 | Membro saiu por conta própria | o dono da organização | `POST /organization/leave` |

Regras transversais da spec:

- A notificação grava só o id de quem agiu (`actorUserId`), nunca o nome. O nome é resolvido na hora de
  exibir, e "Um membro" substitui o nome quando ele não é encontrado (conta excluída, perfil arquivado).
- Falhar ao gravar a notificação não falha a ação da organização. É o contrato do
  `emitNotificationQuietly` (`apps/api/(shared)/lib/notifications.ts:39-53`).

**Fora do corte** (da spec, respeitado): e-mail desses eventos, aviso a todos os membros a cada entrada,
convite revogado ou expirado. Este plano também não cria preferência por tipo nem muda o sino.

**Apps impactados:** `packages/sdk`, `apps/api`, `apps/app`, `packages/internationalization`, mais
`docs/FORKING.md`. `apps/web`: N/A.

**Área do painel:** comum. O sino vive no layout comum; as quatro rotas usam `requireCommonPanelApi`
direta ou indiretamente (`requireOrganizationApi`, `apps/api/app/(guards)/organization.ts:44-75`).

**Modo de produto:** sem diferença entre `subscription` e `simple`. O que liga ou desliga a feature é
`NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED`: com a chave diferente de `"true"`, as quatro rotas respondem
`404 ORGANIZATION_MEMBERS_DISABLED` antes de autenticar
(`apps/api/(shared)/lib/organization-members.ts:20-28`), então nada é emitido e a lista de notificações
não faz consulta a mais (só itens com `actorUserId` disparam a resolução de nome).

**Plano/assinatura:** não depende.

**Dependências externas:** Firebase Admin Auth (`getUsers`), já usado em
`apps/api/(shared)/lib/organization-member-profiles.ts:9-30`. Nenhuma env nova, nenhuma dependência nova.

**Genérico × específico:** genérico. Organização e central de notificações são do core.

#### 1.1 Fontes

Só a spec e o código. A spec cita `specs/reference/research/end-user-experience-gaps.md`, Makerkit e
`nextjs/saas-starter` como evidência; não há link de produto a seguir. Referências não lidas: nenhuma.

### 2. Dados (Firestore)

**Coleção:** `notification`, existente. Nenhum campo novo no documento; só tipos novos e um parâmetro.

| Tipo | `params` gravado | Justificativa |
|------|------------------|---------------|
| `organizationMemberJoined` | `{ actorUserId: string }` | id do perfil de quem aceitou |
| `organizationMemberRemoved` | `{}` | quem remove é sempre o dono (`members/[id]/route.ts:81`, `role: "owner"`); o texto não precisa nomear |
| `organizationOwnershipReceived` | `{ actorUserId: string }` | id do dono anterior |
| `organizationMemberLeft` | `{ actorUserId: string }` | id de quem saiu |

O nome do parâmetro é `actorUserId`, e não `memberUserId` ou `byUserId`, porque descreve o papel no
evento independentemente do tipo, e é o nome que a resolução de nome na API procura (seção 4).

**Ownership:** da pessoa (`userId` = perfil destinatário), como toda notificação. Nada muda em
`listByUserId`, na contagem nem nas marcações.

**Consultas:**

- `GET /notifications` continua com a mesma consulta (`userId` + `createdAt` desc, índice já declarado).
- Resolução de nome: até `PAGE_SIZE_MAX = 100` leituras por id em `user` por página
  (`apps/api/(shared)/validation/pagination.schema.ts:6`), na prática no máximo 20 (o padrão), e só para
  itens com `actorUserId`. Mais uma chamada `getUsers` ao Auth por lote de 100. Leitura por id não exige
  índice.
- Rota de saída: uma leitura por id em `organization` para achar o `ownerUserId`.
- Rota de aceite: uma leitura por id em `organizationMember` para confirmar que quem convidou ainda é
  membro (decisão D3).

**Dados existentes:** nenhum documento antigo tem esses tipos. O mapper já descarta parâmetro aninhado
e aceita string (`apps/api/(shared)/mappers/notification.mapper.ts:26-40`), então `actorUserId` passa sem
mudança. Backfill: não há.

**Privacidade:** o documento guarda só o id opaco de quem agiu. Se essa pessoa excluir a conta, o id
fica na notificação de terceiros até o TTL de 90 dias
(`apps/api/(shared)/lib/notifications.ts:8`), mas não resolve para nome nenhum e a interface mostra "Um
membro". Foi exatamente o que a triagem decidiu (spec, "Decisões da triagem"). A exportação de dados do
destinatário passa a incluir esse id dentro de `params`
(`packages/sdk/src/types/account/account.ts:137`), o que é coerente com o passo 5 da receita em
`docs/FORKING.md:589-590`.

### 3. Contrato `@repo/sdk`

Arquivo: `packages/sdk/src/types/notification/notification.ts`.

- `NOTIFICATION_TYPES` ganha os quatro tipos; `NotificationParamsByType` ganha os parâmetros.
- Tipo novo `NotificationListItemDTO = NotificationDTO & { actorName: string | null }`, devolvido só pela
  lista. O `NotificationDTO` fica intacto para não mudar a exportação de conta
  (`account.ts:137`) nem o mapper (decisão D7).
- `NotificationActions.list` passa a devolver `PageDTO<NotificationListItemDTO>`
  (`packages/sdk/src/actions/notification/action.ts:18`). Contexto `common`, sem mudança de registro.

Quem consome e precisa trocar o tipo: `apps/app/shared/hooks/useListNotifications.ts:1,11,45`,
`apps/app/shared/hooks/useNotificationActions.ts:4,23,32`,
`apps/app/shared/components/notifications/NotificationItem.tsx:13,43`. Como o tipo novo estende o
antigo, as atualizações otimistas (`{ ...item, readAt }`) continuam válidas.

### 4. API

Nenhuma rota nova, nenhum `error.code` novo, nenhuma entrada nova em `apiErrors`.

#### 4.1 Produtores

Todos chamam `emitNotificationQuietly` depois da escrita bem-sucedida e depois do `recordAuditEvent`,
no ramo em que a auditoria já é gravada. Nenhum usa `dedupeKey` (decisão D4).

| Rota | Onde | Destinatário | Condição extra |
|------|------|--------------|----------------|
| `invitations/accept/route.ts` | ramo `outcome.status === "accepted"` (`:71-82`) | `outcome.invitedByUserId` | `invitedByUserId` presente e ainda membro de `outcome.organizationId` (D3) |
| `organization/members/[id]/route.ts` | depois do `recordAuditEvent` (`:67-78`) | `userId` removido | nenhuma |
| `organization/members/[id]/ownership/route.ts` | depois do `recordAuditEvent` (`:76-87`) | `targetUserId` | nenhuma |
| `organization/leave/route.ts` | dentro do `if (outcome === "removed")` (`:37-48`) | `ownerUserId` da organização | dono encontrado e diferente de quem saiu |

A rota de aceite precisa saber quem convidou. O repositório já grava `invitedByUserId` no convite
(`apps/api/(shared)/repositories/organization-invitation.repository.ts:152`) e lê o documento dentro da
transação (`:293-302`). Basta o ramo `accepted` de `AcceptInvitationOutcome` (`:51-58`) carregar o valor:

```ts
| { status: "accepted"; organizationId: string; invitedByUserId: string | null }
```

A rota de saída lê o dono com `organizationRepository.findById(ctx.organization.organizationId)`, o mesmo
uso de `apps/api/app/(routes)/organization/route.ts:10`. A ordem em relação ao
`resolveOrganizationMembership` da linha 35 não importa: o `organizationId` vem do contexto que o guard
resolveu antes da remoção, e o documento da organização não muda quando um membro sai.

#### 4.2 Resolução do nome na lista

`GET /notifications` (`apps/api/app/(routes)/notifications/route.ts:15-27`) passa a devolver
`items: await withActorNames(page.items)`.

Helper novo `apps/api/(shared)/lib/notification-actors.ts`:

1. Junta os `params.actorUserId` que são string, sem repetição. Lista sem nenhum: devolve os itens com
   `actorName: null` sem tocar em Firestore nem Auth.
2. Para cada id, `userRepository.findById` (o `findById` da base já devolve `null` para perfil com
   `deletedAt` e para id inutilizável, `apps/api/(shared)/repositories/base.repository.ts:146-157`).
3. Com os `reference_id` encontrados, busca no Auth em lotes de 100. O lote reaproveita `authUsersByUid`
   de `organization-member-profiles.ts:9-30`, que passa a ser exportado (mudança de uma palavra).
4. Rótulo = `displayName ?? email ?? null`, o mesmo critério da tela de membros
   (`apps/app/app/[locale]/(authenticated)/(common)/(pages)/organization/(hooks)/useOrganizationActions.tsx:71`).
5. Falha em qualquer leitura de nome não derruba a lista: o helper captura, registra
   `logEvent("notifications", "actor-lookup-failed", { reason: error.name })` e devolve `actorName: null`
   em todos os itens. A lista é a central inteira; perder o nome é melhor que perder os avisos.

O `GET /notifications` não é embrulhado por `whenOrganizationMembersEnabled`, e não precisa: com membros
desligados não existe notificação com `actorUserId`, e o passo 1 sai cedo.

**Por que o nome pode aparecer sem checar se o destinatário ainda divide organização com quem agiu:** a
notificação foi gravada pelo servidor para aquele destinatário a partir de um evento em que os dois eram
da mesma organização. O nome exibido é o atual da conta, que o destinatário já via na tela de membros.

#### 4.3 Erros

Nenhum código novo. Os produtores não alteram nenhum status de resposta; o caminho de falha de gravação
fica dentro do `emitNotificationQuietly`.

### 5. Front (`apps/app`)

Sem rota nova, sem prefetch novo, sem `queryKey` nova.

- `apps/app/shared/lib/notifications.ts`
  - `notificationPresentation` (`:18-31`) ganha os quatro tipos, todos com
    `href: () => ORGANIZATION_PATH` (`"/organization"`, a mesma página de
    `apps/app/app/[locale]/(authenticated)/(common)/paths.ts:36-39`). Níveis na decisão D6.
  - `describeNotification` (`:49-61`) passa a aceitar `actorName` opcional e interpola com
    `{ ...params, name: actorName ?? copy.unknownActor }`. Tipos sem `{name}` no texto não mudam.
- `NotificationItem.tsx`, `useListNotifications.ts`, `useNotificationActions.ts`: trocam
  `NotificationDTO` por `NotificationListItemDTO`. Sem mudança visual.

Estados (vazio, carregando, erro, somente leitura sob personificação) já existem no sino e não mudam.

**Direção visual:** nenhuma superfície nova. Os itens novos usam o mesmo `Item` com ícone de nível e
título como link. Não há decisão de design a tomar, então `brainstorming` não se aplica.

### 6. i18n

Arquivo: `packages/internationalization/translations/apps/app/shared/notifications.ts`. Chave nova
`unknownActor` no nível de `title`, e quatro entradas em `types`. `{name}` sempre abre a frase, para que
"Um membro" funcione sem ajuste de maiúscula. Texto completo no blueprint (seção 10.5). Nenhum
`apiErrors` novo.

### 7. Autorização e segurança

- **Destinatário vem do servidor:** quem convidou sai do documento do convite lido na transação; o
  removido e o novo dono são o id da URL depois de a escrita ter dado certo (o repositório já confirmou
  que eram membros); o dono vem do documento da organização. Nenhum id de destinatário vem do corpo.
- **Personificação:** as quatro rotas são de escrita, e o guard comum recusa escrita personificada com
  `AUTH_REQUEST_IMPERSONATION_READ_ONLY` antes do handler
  (`apps/api/(shared)/lib/impersonation-read-only.ts:19-28`, chamado em
  `apps/api/app/(guards)/common-panel.ts:13`). Logo, nada é emitido em nome de um admin personificando.
  Na leitura, o admin personificando vê as notificações do sujeito com os nomes resolvidos, o mesmo que
  já vê na tela de membros dele.
- **Vazamento para quem saiu da organização:** sem a D3, quem convidou e depois foi removido receberia
  "Fulano entrou na organização" de uma organização da qual não faz mais parte. A D3 fecha isso com uma
  leitura.
- **Log:** o helper e o `emitNotificationQuietly` registram só o nome do erro, nunca mensagem do
  Firestore nem id de pessoa.
- **Regras do Firestore, rate limit:** sem mudança. A coleção `notification` continua só acessível pela
  API.

### 8. Testes

Todos no nível unitário, com `vi.mock` de repositório e guard, salvo onde dito.

| Arquivo | Nível | O que prova |
|---------|-------|-------------|
| `apps/api/__tests__/invitationsRoutes.test.ts` (estender) | rota | aceite emite `organizationMemberJoined` para `invitedByUserId` com `{ actorUserId }`; `already-accepted` e recusas não emitem; quem convidou fora da organização não recebe; `invitedByUserId: null` não emite |
| `apps/api/__tests__/organizationMembersRoute.test.ts` (estender) | rota | remoção emite `organizationMemberRemoved` com `{}` para o removido; recusas (`not-member`, `owner`) não emitem; saída emite `organizationMemberLeft` para o dono; organização sem documento não emite; `outcome !== "removed"` não emite |
| `apps/api/__tests__/organizationOwnershipRoute.test.ts` (estender) | rota | transferência emite `organizationOwnershipReceived` para o novo dono com o dono anterior em `actorUserId`; recusas não emitem; com `notificationRepository.emitOnce` rejeitando e o `emitNotificationQuietly` real, a rota ainda responde 200 com `ownerUserId` (o "sinal de pronto" da spec) |
| `apps/api/__tests__/notificationActors.test.ts` (novo) | helper | sem `actorUserId` não chama repositório nem Auth; ids repetidos viram uma leitura; perfil ausente ou arquivado dá `null`; `displayName` vence `email`; só `email` serve; Auth falhando dá `null` em todos sem lançar |
| `apps/api/__tests__/notificationsRoute.test.ts` (estender) | rota | a resposta de `GET /notifications` traz `actorName` em cada item |
| `apps/app/__tests__/notificationCopy.test.ts` (ajustar e estender) | unit | o laço existente (`:15-30`) compara o corpo cru com o resultado; para os tipos com `{name}` ele passa a esperar o texto com `unknownActor` interpolado. Casos novos: `actorName` interpolado; `null` cai em "Um membro"/"A member"/"Un miembro"; `notificationHref` dos quatro tipos é `/<locale>/organization`; níveis |
| `packages/internationalization` parity (existente) | unit | paridade das chaves novas nos três idiomas, sem mudança no teste |

Sem teste de emulador novo. O único ponto que só o Firestore real provaria é a leitura de
`invitedByUserId` dentro da transação; `organizationInvitation.emulator.test.ts` já exercita o aceite e
compara só `status` (`:129`, `:188`, `:206`), então continua passando. Se o desenvolvedor quiser a prova,
basta uma asserção a mais nesse arquivo existente, que já sobe o emulador. Não é obrigatório.

### 9. O que o `/test` vai percorrer

Pré-condição: `NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED="true"` no `.env.local` da api e do app, e
emulador com seed. Contas de QA identificáveis (`qa-org-notif-owner@example.com`,
`qa-org-notif-member@example.com`), listadas no relatório para limpeza; senha fora do artefato.

Fluxos:

1. **Convite aceito.** Dono convida o membro; o membro aceita pelo link; o dono abre o sino e vê "Novo
   membro na organização" com o nome (ou e-mail) do membro no corpo; o título leva a `/organization`.
2. **Propriedade transferida.** Dono transfere para o membro; o novo dono vê "Propriedade da organização
   transferida para você" com o nome do dono anterior.
3. **Membro saiu.** O membro (agora não dono) sai; o dono atual vê "Um membro saiu da organização" com o
   nome de quem saiu (prova que o nome resolve mesmo fora da lista de membros).
4. **Membro removido.** Dono remove um membro; o removido vê "Acesso à organização encerrado".
5. **Nome ausente.** Arquivar ou excluir a conta de quem agiu e reabrir o sino de quem recebeu: o corpo
   mostra "Um membro".
6. **Membros desligados.** Com a chave vazia, o sino de uma conta comum continua listando os tipos
   antigos, e `GET /notifications` responde 200.

Combinações: os três idiomas para os quatro textos, light e dark, mobile (corpo longo com e-mail sem
espaço quebra dentro do item: `[overflow-wrap:anywhere]` só está no título, `NotificationItem.tsx:96-110`;
o corpo usa `line-clamp-3`, conferir que não estoura a largura). Admin personificando o dono: vê os
avisos, botões de marcar desabilitados, como já é hoje.

Não verificável sem infra externa: nada específico desta feature. Índices e TTL de `notification` já são
pendência registrada da feature anterior (`docs/PRE-PRODUCTION.md:284-286`).

---

## Etapa 2: Blueprint técnico

### 10.1 Contrato

```ts
// packages/sdk/src/types/notification/notification.ts
export const NOTIFICATION_TYPES = [
    "welcome",
    "subscriptionPaymentPending",
    "subscriptionCanceled",
    "subscriptionReactivated",
    "checkoutPaymentConfirmed",
    "checkoutPaymentFailed",
    "organizationMemberJoined",
    "organizationMemberRemoved",
    "organizationOwnershipReceived",
    "organizationMemberLeft",
] as const;

export type NotificationParamsByType = {
    // ...seis tipos atuais
    organizationMemberJoined: { actorUserId: string };
    organizationMemberRemoved: Record<string, never>;
    organizationOwnershipReceived: { actorUserId: string };
    organizationMemberLeft: { actorUserId: string };
};

/** A list item also carries the current name of whoever caused it, resolved on read and never stored. */
export type NotificationListItemDTO = NotificationDTO & {
    actorName: string | null;
};
```

```ts
// packages/sdk/src/actions/notification/action.ts
async list(query?: PageQuery): Promise<PageDTO<NotificationListItemDTO>>
```

### 10.2 Resposta de exemplo

`GET /notifications?limit=20`

```json
{
  "data": {
    "items": [
      {
        "id": "Yb3k...",
        "userId": "owner-profile-id",
        "type": "organizationMemberLeft",
        "params": { "actorUserId": "member-profile-id" },
        "actorName": "Ana Souza",
        "readAt": null,
        "expiresAt": "2027-02-27T03:00:00.000Z",
        "createdAt": "2026-11-29T03:00:00.000Z",
        "updatedAt": "2026-11-29T03:00:00.000Z",
        "deletedAt": null
      },
      {
        "id": "welcome_owner-profile-id",
        "type": "welcome",
        "params": {},
        "actorName": null
      }
    ],
    "nextCursor": null
  }
}
```

Tabela `error.code` → status: sem códigos novos. As quatro rotas mantêm os códigos e status atuais.

### 10.3 Documento gravado

```json
{
  "userId": "owner-profile-id",
  "type": "organizationMemberLeft",
  "params": { "actorUserId": "member-profile-id" },
  "readAt": null,
  "createdAt": "<Timestamp>",
  "updatedAt": "<Timestamp>",
  "expiresAt": "<Timestamp + 90 dias>",
  "deletedAt": null
}
```

### 10.4 Pseudo-diffs da API

```diff
// apps/api/(shared)/repositories/organization-invitation.repository.ts
 export type AcceptInvitationOutcome =
-    | { status: "accepted"; organizationId: string }
+    | { status: "accepted"; organizationId: string; invitedByUserId: string | null }
 ...
-            return { status: "accepted", organizationId };
+            return {
+                status: "accepted",
+                organizationId,
+                invitedByUserId: stringOrNull(invitation.get("invitedByUserId")),
+            };
```

(`stringOrNull` existe, privado, em `organization-member.repository.ts:43`. Um
`typeof value === "string" ? value : null` local no repositório de convite basta; não vale exportar.)

```diff
// apps/api/app/(routes)/invitations/accept/route.ts
         if (outcome.status === "accepted") {
             await recordAuditEvent({ ... });
+            await notifyInviter(outcome, ctx.subjectProfile.id);
         }

+async function notifyInviter(
+    outcome: { organizationId: string; invitedByUserId: string | null },
+    joinedUserId: string
+) {
+    if (!outcome.invitedByUserId) return;
+    const inviterStillMember = await organizationMemberRepository.findInOrganization(
+        outcome.invitedByUserId,
+        outcome.organizationId
+    );
+    if (!inviterStillMember) return;
+    await emitNotificationQuietly({
+        userId: outcome.invitedByUserId,
+        type: "organizationMemberJoined",
+        params: { actorUserId: joinedUserId },
+    });
+}
```

A leitura de `findInOrganization` pode lançar; ela fica dentro de um `try` no helper (ou o helper inteiro
num `try/catch` com o mesmo `logEvent` do `emitNotificationQuietly`), porque o aceite já foi gravado e a
resposta não pode virar 500 por causa do aviso.

```diff
// apps/api/app/(routes)/organization/members/[id]/route.ts
             await recordAuditEvent({ ... });
+            await emitNotificationQuietly({
+                userId,
+                type: "organizationMemberRemoved",
+                params: {},
+            });
             return new Response(null, { status: STATUS_NO_CONTENT });
```

```diff
// apps/api/app/(routes)/organization/members/[id]/ownership/route.ts
             await recordAuditEvent({ ... });
+            await emitNotificationQuietly({
+                userId: targetUserId,
+                type: "organizationOwnershipReceived",
+                params: { actorUserId: ctx.subjectProfile.id },
+            });
             return Response.json({ data: { ownerUserId: targetUserId } });
```

```diff
// apps/api/app/(routes)/organization/leave/route.ts
         if (outcome === "removed") {
             await recordAuditEvent({ ... });
+            await notifyOwnerOfLeave(
+                ctx.organization.organizationId,
+                ctx.subjectProfile.id
+            );
         }

+async function notifyOwnerOfLeave(organizationId: string, leaverId: string) {
+    const organization = await organizationRepository.findById(organizationId);
+    if (!organization || organization.ownerUserId === leaverId) return;
+    await emitNotificationQuietly({
+        userId: organization.ownerUserId,
+        type: "organizationMemberLeft",
+        params: { actorUserId: leaverId },
+    });
+}
```

Mesma ressalva: a leitura da organização vai protegida, para a saída já gravada não responder 500.

```diff
// apps/api/(shared)/lib/organization-member-profiles.ts
-async function authUsersByUid(
+export async function authUsersByUid(
```

```ts
// apps/api/(shared)/lib/notification-actors.ts (novo)
export async function withActorNames(
    items: NotificationDTO[]
): Promise<NotificationListItemDTO[]> {
    const actorIds = distinct(items.map(actorUserIdOf).filter(isString));
    if (actorIds.length === 0) {
        return items.map((item) => ({ ...item, actorName: null }));
    }
    const names = await resolveActorNames(actorIds); // Map<profileId, string>, vazio em falha
    return items.map((item) => {
        const actorId = actorUserIdOf(item);
        return { ...item, actorName: actorId ? (names.get(actorId) ?? null) : null };
    });
}
```

```diff
// apps/api/app/(routes)/notifications/route.ts
-                items: page.items,
+                items: await withActorNames(page.items),
```

### 10.5 Front e i18n

```diff
// apps/app/shared/lib/notifications.ts
 const BILLING_TAB_PATH = "/account?tab=billing";
+const ORGANIZATION_PATH = "/organization";
 ...
     checkoutPaymentFailed: { level: "error", href: () => BILLING_TAB_PATH },
+    organizationMemberJoined: { level: "info", href: () => ORGANIZATION_PATH },
+    organizationMemberRemoved: { level: "warning", href: () => ORGANIZATION_PATH },
+    organizationOwnershipReceived: { level: "info", href: () => ORGANIZATION_PATH },
+    organizationMemberLeft: { level: "info", href: () => ORGANIZATION_PATH },
 ...
 export function describeNotification(
     copy: NotificationsCopy,
-    notification: Pick<NotificationDTO, "type" | "params">
+    notification: Pick<NotificationDTO, "type" | "params"> & { actorName?: string | null }
 ) {
+    const params = {
+        ...notification.params,
+        name: notification.actorName ?? copy.unknownActor,
+    };
```

Chaves novas em `translations/apps/app/shared/notifications.ts` (mesma estrutura nos três idiomas):

| Chave | pt-br | en | es |
|-------|-------|----|----|
| `unknownActor` | Um membro | A member | Un miembro |
| `types.organizationMemberJoined.title` | Novo membro na organização | New member in the organization | Nuevo miembro en la organización |
| `types.organizationMemberJoined.body` | {name} aceitou o seu convite e entrou na organização. | {name} accepted your invitation and joined the organization. | {name} aceptó tu invitación y entró en la organización. |
| `types.organizationMemberRemoved.title` | Acesso à organização encerrado | Organization access ended | Acceso a la organización finalizado |
| `types.organizationMemberRemoved.body` | O dono da organização removeu você da equipe. Você voltou para a sua própria organização. | The organization owner removed you from the team. You are back in your own organization. | El propietario de la organización te quitó del equipo. Volviste a tu propia organización. |
| `types.organizationOwnershipReceived.title` | Propriedade da organização transferida para você | Organization ownership transferred to you | Propiedad de la organización transferida a ti |
| `types.organizationOwnershipReceived.body` | {name} passou a propriedade da organização para você. Agora você gerencia membros e convites. | {name} handed the organization over to you. You now manage its members and invitations. | {name} te transfirió la propiedad de la organización. Ahora gestionas sus miembros e invitaciones. |
| `types.organizationMemberLeft.title` | Um membro saiu da organização | A member left the organization | Un miembro salió de la organización |
| `types.organizationMemberLeft.body` | {name} saiu da organização. | {name} left the organization. | {name} salió de la organización. |

"Você voltou para a sua própria organização" confere com o comportamento: o guard resolve a organização
de origem na próxima requisição (comentário em `organization/members/[id]/route.ts:30-31`). "Gerencia
membros e convites" confere com `role: "owner"` em `organization/invitations/route.ts:180` e
`members/[id]/route.ts:81`.

### 10.6 Documentação

`docs/FORKING.md:572-573` diz que o core traz "quatro tipos (boas-vindas e três mudanças de
assinatura)". Já está errado hoje (são seis) e fica mais errado com dez. Corrigir para "dez tipos
(boas-vindas, cinco de cobrança e quatro da organização)" e acrescentar ao passo 4 da receita a convenção
`actorUserId`: um tipo cujo texto nomeia quem agiu grava o id nesse parâmetro, usa `{name}` no texto, e a
lista resolve o nome na leitura.

### 10.7 Arquivos por camada

| Camada | Arquivo | Mudança |
|--------|---------|---------|
| `packages/sdk` | `src/types/notification/notification.ts` | 4 tipos, parâmetros, `NotificationListItemDTO` |
| `packages/sdk` | `src/actions/notification/action.ts` | tipo de retorno do `list` |
| `apps/api` | `(shared)/repositories/organization-invitation.repository.ts` | `invitedByUserId` no outcome `accepted` |
| `apps/api` | `(shared)/lib/organization-member-profiles.ts` | exportar `authUsersByUid` |
| `apps/api` | `(shared)/lib/notification-actors.ts` | novo |
| `apps/api` | `app/(routes)/notifications/route.ts` | `withActorNames` |
| `apps/api` | `app/(routes)/invitations/accept/route.ts` | emissão para quem convidou |
| `apps/api` | `app/(routes)/organization/members/[id]/route.ts` | emissão para o removido |
| `apps/api` | `app/(routes)/organization/members/[id]/ownership/route.ts` | emissão para o novo dono |
| `apps/api` | `app/(routes)/organization/leave/route.ts` | emissão para o dono |
| `apps/api` | `__tests__/` (5 arquivos, 1 novo) | seção 8 |
| `apps/app` | `shared/lib/notifications.ts` | apresentação e interpolação de `name` |
| `apps/app` | `shared/hooks/useListNotifications.ts`, `shared/hooks/useNotificationActions.ts`, `shared/components/notifications/NotificationItem.tsx` | tipo `NotificationListItemDTO` |
| `apps/app` | `__tests__/notificationCopy.test.ts` | ajuste e casos novos |
| `packages/internationalization` | `translations/apps/app/shared/notifications.ts` | `unknownActor` + 4 tipos × 3 idiomas |
| `docs` | `FORKING.md` | contagem de tipos e convenção `actorUserId` |

### 10.8 Ordem de implementação e commits

1. `feat(sdk): add organization notification types and list item actor name`
2. `feat(api): resolve actor names on the notification list` (helper, export, rota, testes do helper e da lista)
3. `feat(api): notify organization membership events` (repositório de convite, quatro rotas, testes das rotas)
4. `feat(app): present organization notifications` (lib, tipos nos hooks/componente, teste de copy)
5. `feat(internationalization): add organization notification copy`
6. `docs: update notification recipe in forking guide`
7. `docs(features): organization-event-notifications` (último)

O commit 4 depende do 5 para o teste de copy passar; o desenvolvedor implementa os dois juntos e o
revisor separa na hora de commitar, como manda a ordem do repo.

### 10.9 Env e infra

Nenhuma env nova. Nenhum índice novo: a lista continua usando `userId` + `createdAt`, já declarado e
já pendente de publicação desde `in-app-notifications`. Nenhuma regra do Firestore muda.

**Pré-requisitos manuais de infra:** nenhum novo. Os herdados (índices de `notification` e TTL de
`expiresAt` no projeto real, `docs/PRE-PRODUCTION.md:284-286`) continuam valendo e não reprovam esta
entrega.

---

## Perguntas em aberto

Nenhuma bloqueia o `/develop`. Todas foram decididas pela ordem spec, padrão do repo e menor raio de
impacto.

**D1. Onde o nome de quem agiu é resolvido?**
Opções: (a) a API resolve no `GET /notifications` e devolve `actorName`; (b) a interface busca à parte,
cruzando com `GET /organization/members`.
Adotada: (a). Na (b), o evento "membro saiu" mostraria sempre "Um membro", porque quem saiu já não está
na lista de membros; seria uma segunda requisição a cada abertura do sino; e a rota de membros responde
404 com a feature desligada. A spec deixou essa escolha para o `/analyze` ("Riscos e trade-offs"). O nome
continua não gravado, que é a decisão da triagem.

**D2. Que rótulo representa a pessoa?**
Opções: `displayName ?? email`, ou só `displayName`.
Adotada: `displayName ?? email`, o critério da tela de membros (`useOrganizationActions.tsx:71`). Conta
criada por e-mail e senha costuma não ter `displayName`, e só com ele quase todo aviso diria "Um membro".
O destinatário já vê esse e-mail na tela de membros.

**D3. Quem convidou e já não é da organização recebe o aviso de entrada?**
Opções: avisar sempre; avisar só se ainda for membro; avisar o dono atual no lugar.
Adotada: só se ainda for membro, ao custo de uma leitura por aceite. Avisar sempre conta a uma pessoa de
fora o que acontece na organização. Avisar o dono no lugar muda o destinatário que a spec definiu.

**D4. Usar `dedupeKey`?**
Adotada: não. O aceite só devolve `accepted` uma vez por convite, dentro de transação, e o id do convite
é reaproveitado num segundo convite para o mesmo e-mail (`organization-invitation.repository.ts:24`):
uma chave por convite bloquearia o aviso de quem sai e é convidado de novo. Transferência, remoção e
saída podem se repetir legitimamente entre as mesmas pessoas. A receita do `FORKING.md` recomenda
`dedupeKey`; aqui não há id de evento estável que sirva.

**D5. Link de cada aviso.**
Adotada: `/organization` para os quatro. Para quem foi removido, a página mostra a organização de
origem, que é para onde a pessoa voltou. Alternativa descartada: sem link para o removido, que deixaria o
aviso sem ação nenhuma.

**D6. Nível de cada aviso.**
Adotada: `warning` para a remoção (perda de acesso que a pessoa não pediu) e `info` para os outros três.
`error` foi descartado porque o sino reserva esse nível para falha de cobrança.

**D7. Onde fica `actorName` no contrato?**
Opções: campo opcional em `NotificationDTO`, ou tipo novo só da lista.
Adotada: `NotificationListItemDTO`. O `NotificationDTO` também é a forma da exportação de conta
(`account.ts:137`) e do mapper; um campo derivado ali apareceria como `undefined` no arquivo exportado
ou exigiria resolver nomes na exportação, que está fora do corte.

**D8. Falha ao resolver nomes.**
Adotada: a lista responde 200 com `actorName: null` em todos os itens e um `logEvent` só com o nome do
erro. Alternativa descartada: deixar a exceção subir, o que derrubaria a central inteira por causa de um
nome.

**Discordância de corte:** nenhuma.
