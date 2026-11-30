# Plano: atividade da conta visível para a própria pessoa

- Spec: `specs/features/account-activity-history.md` (approved, valor médio, esforço P)
- Rodada: `/cycle` autônomo, 2026-11-30. Ninguém foi consultado; as decisões seguem a escada spec, padrão do
  repo, menor raio de impacto, e estão listadas em "Perguntas em aberto" com a alternativa descartada.
- Construído sobre o disco atual, que já traz `organization-event-notifications`, `undo-delete` e
  `unsaved-changes-guard` sem commit. Nenhuma das três toca `AccountSecurityForm.tsx`, `audit-event.repository.ts`
  nem `audit.ts` (conferido com `git status -s`).

---

## Etapa 1: análise

### 1. Contexto

A trilha `auditEvent` registra 30 ações (`packages/sdk/src/types/audit/audit.ts:2-33`), mas a única rota que a lê
é admin (`apps/api/app/(routes)/audit-events/route.ts:10`). A pessoa só vê os próprios eventos baixando a
exportação LGPD, que já os inclui numa projeção mínima (`apps/api/(shared)/lib/account-export.ts:101-111`:
ação, `actorRole` `self`/`operator`, data e `requestId`, sem rótulo de ninguém).

**Objetivo**: um bloco na conta que lista os eventos em que a pessoa aparece, do mais recente ao mais antigo,
com uma frase traduzida por ação, data e "carregar mais".

**Corte de MVP** (o da spec, sem alteração):

1. Lista dos eventos em que a pessoa está envolvida, mais recente primeiro, com data e frase traduzida.
2. Carregar mais por cursor, igual às outras listagens.
3. A API restringe ao próprio perfil; a interface não decide nada disso.
4. Personificação por admin aparece como "acesso de administrador para suporte", sem identificar o admin.
5. Estados vazio, carregando e erro.

**Fora de escopo** (da spec): IP, dispositivo e localização (o evento nem guarda esses dados, veja o DTO em
`audit.ts:48-73`); filtro por tipo ou período; exportar a lista; aviso por e-mail. Também fica fora,
por decisão deste plano: atividade do admin na própria conta (a área admin já tem `/admin/audit`) e
rótulo de terceiros na frase (D3).

### 1.1 Fontes

Só a spec e o código. A nota de mercado citada pela spec
(`specs/reference/research/end-user-experience-gaps.md`) não foi relida: a decisão de produto já está tomada.
Nenhuma referência externa ficou sem leitura.

### Apps e área

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | tipo `AccountActivityItemDTO` e `apiClient.account.listActivity()` |
| `apps/api` | `GET /account/activity` com `requireCommonPanelApi`, projeção sem rótulos e cursor opaco |
| `apps/app` | `AccountActivityPanel` no fim da aba Segurança, só na área comum |
| `packages/internationalization` | bloco `security.activity` nos 3 idiomas; nenhum `apiErrors` novo |
| `apps/web` | N/A |
| docs | `docs/ROPA.md` §7 e `docs/PRE-PRODUCTION.md` §1.2 deixam de dizer "só admin lê" |

- **Área**: painel comum. O guard é `requireCommonPanelApi` (`apps/api/app/(guards)/common-panel.ts:186-190`),
  o mesmo de `GET /account/sessions` (`apps/api/app/(routes)/account/sessions/route.ts:11`), porque o bloco
  mora ao lado do painel de sessões. Admin sem personificação recebe `403 COMMON_PANEL_FORBIDDEN`, e a aba
  Segurança do admin já esconde esses painéis com `passwordOnly` (`AccountSecurityForm.tsx`, ramo
  `passwordOnly ? null : (...)` que renderiza `AccountSessionsPanel`).
- **Modo de produto**: igual nos dois. Em `simple` os eventos `subscription.*` simplesmente não existem.
- **Plano/assinatura**: não depende.
- **Arquivos do `contends_on` da spec** (`accountTabRouting.ts`, `AccountTabs.tsx`): **não são tocados**. O bloco
  entra dentro de `AccountSecurityForm.tsx`, então não há aba nova (D1).

### 2. Dados (Firestore)

Nenhuma coleção, campo ou escrita nova. Lê `auditEvent`, que é somente adição
(`audit-event.repository.ts:226-240` recusa update e delete).

**Consulta**: `involvedUserIds array-contains <profileId>` ordenada por `createdAt desc, __name__ desc`, que é
exatamente o que `auditEventRepository.listPage({ userId }, page)` já faz (`audit-event.repository.ts:198-224`
sobre `BaseRepository.paginate`, `base.repository.ts:100-135`). O índice composto `involvedUserIds` (CONTAINS)
+ `createdAt` (DESC) está declarado em `firestore.indexes.json:55-61`. O `__name__ desc` final é implícito no
índice, porque segue a direção do último campo.

**Volume**: por pessoa, dezenas a poucas centenas de eventos. Os `info` vencem em 12 meses quando a TTL está
ligada (`docs/ROPA.md:138`). Paginação de verdade, sem filtro em memória.

**Dado existente**: eventos anteriores a `audit-log-levels` leem como `sensitive` (`audit-event.mapper.ts`,
campo `level`). A lista não filtra por nível, então não muda nada.

### 3. Contrato `@repo/sdk`

Tipo novo de leitura, sem `Create/UpdateRequest`. Contexto `common`. Ninguém quebra: é adição.

O DTO **não** reaproveita `AuditEventDTO`, ao contrário do que a spec sugeria ("reaproveitando o DTO de
evento"). O `AuditEventDTO` carrega `actorLabel`, `actorUid`, `targetLabel` e `involvedUserIds`, e a spec
proíbe que o rótulo do admin vaze. A forma segue `AccountDataExportRecord`
(`packages/sdk/src/types/account/account.ts:114-120`), que já resolveu o mesmo problema para a exportação.

### 4. API

**Rota**: `GET /account/activity`, `requireCommonPanelApi`, query `limit` (via `parseListLimit`, extraído de
`parseListQuery` em `apps/api/(shared)/validation/pagination.schema.ts`) e `cursor` decodificado pela rota.

**Ownership**: o handler usa `ctx.subjectProfile.id` e nenhum parâmetro de usuário vindo do cliente. Não existe
`userId` na query; se alguém mandar um, é ignorado. Sob personificação, `subjectProfile` é o personificado,
então o admin vê a mesma lista que a pessoa veria.

**Projeção** (`apps/api/(shared)/lib/account-activity.ts`, novo):

```ts
{ id: <ref opaca>, action, actorRole: actorUserId === profileId ? "self" : "operator", createdAt }
```

Rótulos, uids, `involvedUserIds`, `changedFields`, `requestId`, `level` e `windowEndsAt` ficam fora.

**Por que o id e o cursor precisam ser opacos**: o evento de personificação é gravado com id determinístico
`imp_<actorUid>_<subjectUid>_<início da janela>` (`apps/api/(shared)/lib/audit-recorder.ts:57-67`). Devolver o
id do documento, ou o cursor de `encodeCursor` (que é só o id em base64url, `apps/api/(shared)/lib/pagination.ts`),
entrega à pessoa o uid Firebase do admin que acessou a conta. Isso contradiz a decisão da triagem ("sem
identificar o admin"). Então:

- `id` do item = os primeiros 32 hex do `sha256` do id do documento. Não precisa de segredo: o id contém uids
  Firebase aleatórios (ou é um id automático do Firestore), e ninguém de fora consegue enumerar candidatos.
- `nextCursor` = base64url de `{ v: 1, at: <createdAt ISO>, ref: <id opaco> }`. O `PageDTO` já declara o cursor
  como opaco (`packages/sdk/src/types/pagination/pagination.ts:3`).
- Para continuar, o repositório resolve a âncora com
  `involvedUserIds array-contains <profileId>` + `createdAt == at` (servida pelo mesmo índice), acha entre os
  poucos documentos daquele instante o que tem o `sha256` igual a `ref` e passa o id real para `listPage`.
  Âncora não encontrada vira `PaginationCursorError`, que a rota já traduz em `400 PAGINATION_CURSOR_INVALID`.

Isso também fecha o oráculo de existência que `paginate` tem hoje: a âncora precisa envolver a própria
pessoa, então um cursor forjado com id de outro documento não diz se ele existe. O custo é uma consulta de
poucos documentos por página seguinte, mais a leitura da âncora que `paginate` já faz.

`createdAt` é gravado com `new Date()` (`base.repository.ts:181`, `audit-event.repository.ts:101`), com
precisão de milissegundo, e volta em ISO com milissegundo. A igualdade fecha.

**Erros**: só códigos que já existem em `apiErrors` (`translations/packages/shared/utils.ts:137,191,193`):

| `error.code` | status | quando |
|--------------|--------|--------|
| `AUTH_INVALID_TOKEN` | 401 | sem sessão (guard) |
| `COMMON_PANEL_FORBIDDEN` | 403 | admin sem personificação, perfil ausente (guard) |
| `AUTH_EMAIL_VERIFICATION_REQUIRED` | 403 | e-mail não confirmado (guard) |
| `VALIDATION_FAILED` | 400 | `limit` inválido (`parseListLimit`) |
| `PAGINATION_CURSOR_INVALID` | 400 | cursor ilegível, de outra versão ou âncora que não envolve a pessoa |
| `PAGINATION_INDEX_MISSING` | 503 | índice composto não publicado |

### 5. Front

- **Rota**: nenhuma nova. `/account?tab=security`.
- **Prefetch RSC**: não. O painel de sessões também não faz (`useListAccountSessions` é só cliente) e a lista
  fica abaixo da dobra.
- **queryKeys**: `account.activity: () => [...queryKeys.account.all, "activity"]`
  (`apps/app/shared/lib/queryKeys.ts:12-17`).
- **Hook**: `useListAccountActivity` + `fetchAccountActivityList` em
  `account/(hooks)/useListAccountActivity.tsx`, sobre `useAuthorizedInfiniteQuery`, copiando
  `useListAuditEvents.tsx` (mesma forma de retorno).
- **Page size**: `ACCOUNT_ACTIVITY_PAGE_SIZE = 20` em `apps/app/shared/lib/pagination.ts`.
- **Componente**: `account/(components)/AccountActivityPanel.tsx`, dentro de `SettingsSection`, com `Table`
  (`hasMore`/`onLoadMore`/`loadMoreLoading`, `pagination={false}`, `locale.emptyText`, `onRefresh`), duas
  colunas (o que aconteceu, quando) e `LoadErrorState` no erro, como em `AuditListClient.tsx`. Sem
  `searchFields`: buscar em frases traduzidas não é pedido e a spec tira filtro do corte.
- **Frase**: helper puro `account/(components)/accountActivityCopy.ts`, `activityPhrase(copy, item)`:
  `actorRole === "operator"` lê `copy.byOthers[action]` e cai em `copy.byOthersFallback`; senão
  `copy.actions[action]`.
- **Invalidação**: nenhuma mutação da aba precisa invalidar a lista. Troca de senha e "sair de todos" derrubam
  a sessão; revogar uma sessão pode invalidar `queryKeys.account.activity()` em
  `useAccountSessionMutations`, mas isso é opcional e fica fora do corte (o "atualizar" da `Table` resolve).
- **Personificação**: a lista aparece normalmente (é leitura). Sem botão de ação, nada a desabilitar.

### 5.1 Direção visual

Superfície de **leitura**, secundária dentro da aba Segurança. Quem vence a tela continua sendo a senha e o
segundo fator; o histórico fica por último, depois de "Sair de todos os dispositivos", com o mesmo peso
visual do painel de sessões. Sem badge de nível (a pessoa não precisa do vocabulário `sensitive`/`info`). O
evento de personificação ganha o único destaque: ícone `ShieldIcon` (lucide) em `text-muted-foreground` ao
lado da frase, porque é o que a pessoa mais quer achar. Data com `useFormatDisplayDateTime`, em
`text-muted-foreground`, `whitespace-nowrap`. Tokens do `docs/DESIGN.md`, nada de cor solta.

### 5.2 i18n

Bloco novo `apps.app.pages.common.account.security.activity` em
`packages/internationalization/translations/apps/app/pages/common/account.ts`, nos três idiomas (árvore na
Etapa 2). `actions` cobre as 30 ações; `byOthers` cobre as cinco que um terceiro pode fazer na conta de alguém
do painel comum. Nenhum `apiErrors` novo.

### 6. Autorização e segurança

- **Ownership só no servidor**: `ctx.subjectProfile.id`; a query não aceita `userId`.
- **Nenhum rótulo, uid ou id real** na resposta, em nenhuma ação (D3, D4). O teste de rota afirma isso
  serializando a resposta e procurando o uid e o e-mail do admin.
- **Personificação**: admin personificando vê a lista do personificado, como em `/account/sessions`. O próprio
  `GET` grava a janela de personificação no guard (`common-panel.ts:168-177`), então o acesso aparece na lista
  da pessoa, que é o que a triagem decidiu.
- **Admin na própria conta**: 403. Não há vazamento de "você acessou a conta de X" porque o admin nunca chega
  nesta rota como sujeito.
- **LGPD**: a pessoa vê dado dela que já recebe na exportação, na mesma projeção. `docs/ROPA.md:137` diz "Só
  admin lê (`GET /audit-events`)"; passa a dizer que a pessoa lê os próprios eventos por `GET /account/activity`,
  sem rótulo de terceiros. Nenhuma finalidade nova.

### 7. Testes

| Nível | Arquivo | O que prova |
|-------|---------|-------------|
| unit | `apps/api/__tests__/accountActivity.test.ts` | `toAccountActivityItem` com `self` e `operator`; nenhum campo além de `id/action/actorRole/createdAt`; `id` opaco e estável; `encode/decodeActivityCursor` ida e volta, versão errada, base64 lixo, `at` inválido |
| unit (repo mockado) | `apps/api/__tests__/auditEventRepository.test.ts` (acrescentar) | `listPageForInvolvedUser`: sem cursor chama `listPage`; com cursor resolve a âncora por `ref`; âncora inexistente lança `PaginationCursorError`; dois eventos no mesmo instante escolhem o certo |
| rota | `apps/api/__tests__/accountActivityRoute.test.ts` | guard passthrough com `subjectProfile`; usa o id do sujeito e ignora `?userId=`; resposta sem `actorLabel`/`actorUid`/`targetLabel`/id `imp_...`; 400 cursor; 503 índice; 400 `limit` |
| rota | `apps/api/__tests__/accountActivityRouteImpersonation.test.ts` | sob personificação lista o personificado, o evento `impersonation.session` sai como `operator` e o uid do admin não aparece em lugar nenhum do JSON, nem no `nextCursor` decodificado |
| unit | teste existente de `parseListQuery` (localizar com `grep -l parseListQuery apps/api/__tests__`) | continua verde depois da extração; casos novos de `parseListLimit` (default, clamp, inválido) |
| hook | `apps/app/__tests__/useListAccountActivity.test.tsx` | chama `apiClient.account.listActivity` com `limit` e cursor; junta páginas |
| unit | `apps/app/__tests__/accountActivityCopy.test.ts` | toda `AuditAction` tem frase em `actions` nos 3 idiomas; `operator` usa `byOthers` ou o fallback |
| componente | `apps/app/__tests__/accountActivityPanel.test.tsx` | vazio, carregando, erro com retry, linha de personificação com ícone, carregar mais |
| ajuste | `apps/app/__tests__/accountSecurityForm*.test.tsx` | mockar o novo painel/hook se o render quebrar |

Sem teste de emulador: o emulador não exige índice composto (`docs/PRE-PRODUCTION.md:80-83`), então não provaria
o pré-requisito, e a consulta é a mesma de `listPage`, já coberta. `firestoreIndexes.test.ts` já protege a
entrada do índice.

### 8. O que o `/test` vai percorrer

1. **Evento novo no topo**: entrar como usuário comum, trocar a senha (a sessão cai), entrar de novo, abrir
   `/account?tab=security` e ver "Você trocou sua senha" no topo com a data. Se trocar senha for caro, revogar
   uma sessão em outra aba gera `account.session.revoke`.
2. **Estado vazio ou só cadastro**: conta nova (`qa-account-activity@example.com`) mostra o cadastro e, se
   houver, e-mail confirmado e onboarding concluído.
3. **Personificação**: admin personifica a conta de QA, abre a aba Segurança e vê a lista; depois, como a
   pessoa, ver "Um administrador acessou sua conta para dar suporte" sem nome nem e-mail do admin. Conferir no
   DevTools que a resposta de `/account/activity` não tem e-mail nem uid do admin.
4. **Outra pessoa**: chamar `GET /account/activity?userId=<outro>` com a sessão do usuário de QA e ver a lista
   do próprio usuário (o parâmetro é ignorado).
5. **Carregar mais**: precisa de mais de 20 eventos; gerar revogando sessões repetidamente ou semear eventos no
   emulador.
6. **Erro**: cursor adulterado na URL da requisição devolve 400 `PAGINATION_CURSOR_INVALID`; o estado de erro do
   painel aparece com "tentar de novo" (forçar com bloqueio da requisição no `agent-browser`).
7. Light, dark, mobile (a `Table` dentro de `SettingsSection` em 375 px), pt-br, en, es. Admin em
   `/admin/account?tab=security` **não** mostra o bloco.
8. Gate de 6 perguntas do `docs/DESIGN.md` §5.

🔒 Sem projeto Firebase real com o índice publicado, o 503 `PAGINATION_INDEX_MISSING` real não é observável
(o emulador serve a consulta sem índice). Eventos `subscription.*` dependem da Stripe em modo teste.

### 9. Critérios de aceite (resumo; o `/test` escreve no formato §9.1)

- Lista do próprio usuário, mais recente primeiro, frase no idioma da pessoa.
- `?userId` de outra pessoa é ignorado; cursor de evento alheio devolve 400.
- Nenhum rótulo, uid ou id `imp_` na resposta, nem dentro do cursor decodificado.
- Personificação aparece como acesso de suporte, sem identificar o admin.
- Admin sem personificação: 403 na API e bloco ausente na tela.
- Vazio, carregando e erro com retry nos três idiomas, light/dark/mobile.

---

## Etapa 2: blueprint

### 10.1 Contrato (`packages/sdk/src/types/account/account.ts`)

```ts
import type { AuditAction } from "../audit/audit";

/**
 * One event of the caller's own account trail. Who acted is reduced to a role, so no
 * label, uid or document id of anyone else reaches the account holder.
 */
export type AccountActivityItemDTO = {
    /** Opaque and stable per event; not a document id. */
    id: string;
    action: AuditAction;
    actorRole: "self" | "operator";
    createdAt: string;
};
```

`packages/sdk/src/actions/account/action.ts`:

```ts
async listActivity(query?: PageQuery): Promise<PageDTO<AccountActivityItemDTO>> {
    const { data } = await this.client.request<Response<PageDTO<AccountActivityItemDTO>>>({
        url: "/account/activity",
        method: "GET",
        params: {
            ...(query?.limit ? { limit: query.limit } : {}),
            ...(query?.cursor ? { cursor: query.cursor } : {}),
        },
    });
    return data.data;
}
```

### 10.2 API

`apps/api/(shared)/lib/account-activity.ts` (novo):

```ts
const ACTIVITY_CURSOR_VERSION = 1;
const REF_HEX_LENGTH = 32;

export function activityRefOf(documentId: string): string  // sha256 hex, 32 chars
export function toAccountActivityItem(event: AuditEventDTO, profileId: string): AccountActivityItemDTO
export function encodeActivityCursor(item: AccountActivityItemDTO): string  // base64url {v, at, ref}
export function decodeActivityCursor(raw: string): { at: Date; ref: string } | null
```

`apps/api/(shared)/repositories/audit-event.repository.ts` (acréscimo):

```ts
/**
 * The caller's own trail. The cursor names its anchor by an opaque ref instead of the
 * document id, because impersonation ids carry the operator's uid; resolving it inside
 * the user's own events also keeps a forged cursor from probing other documents.
 */
async listPageForInvolvedUser(
    userId: string,
    { limit, anchor }: { limit: number; anchor: { at: Date; ref: string } | null }
): Promise<RepositoryPage<AuditEventDTO>> {
    if (!anchor) return this.listPage({ userId }, { limit, cursorId: null });

    const sameInstant = await this.db.collection(this.table)
        .where("involvedUserIds", "array-contains", userId)
        .where("createdAt", "==", anchor.at)
        .get();
    const match = sameInstant.docs.find((d) => activityRefOf(d.id) === anchor.ref);
    if (!match) throw new PaginationCursorError(anchor.ref);

    return this.listPage({ userId }, { limit, cursorId: match.id });
}
```

`activityRefOf` mora em `lib/account-activity.ts` e o repositório importa de lá (o repositório não importa
nada de `lib` hoje; se o revisor preferir, a função vai para o próprio repositório e a lib a reexporta).

`apps/api/app/(routes)/account/activity/route.ts` (novo):

```ts
export const GET = requireCommonPanelApi(async (req, ctx) => {
    const parsedLimit = parseListLimit(req);
    if (!parsedLimit.ok) return parsedLimit.response;

    const rawCursor = new URL(req.url).searchParams.get("cursor");
    const anchor = rawCursor ? decodeActivityCursor(rawCursor) : null;
    if (rawCursor && !anchor) return cursorInvalid();

    try {
        const page = await auditEventRepository.listPageForInvolvedUser(
            ctx.subjectProfile.id,
            { limit: parsedLimit.value, anchor }
        );
        const items = page.items.map((e) => toAccountActivityItem(e, ctx.subjectProfile.id));
        const last = items.at(-1);
        return Response.json({
            data: { items, nextCursor: page.nextCursorId && last ? encodeActivityCursor(last) : null },
        });
    } catch (error) {
        if (error instanceof PaginationCursorError) return cursorInvalid();
        if (isMissingIndexError(error)) return indexMissing(); // 503 PAGINATION_INDEX_MISSING
        throw error;
    }
});
```

Ponto de atenção, conferido: `parseListQuery` decodifica o `cursor` com `decodeCursor`
(`apps/api/(shared)/validation/pagination.schema.ts:57-63`), que exige `{ v: 1, id }` e recusaria o cursor
`{ v, at, ref }` com `PAGINATION_CURSOR_INVALID` antes do handler. Saída: extrair a parte do `limit` para uma
função exportada `parseListLimit(req)` no mesmo arquivo (o default 20, o teto de 100 com clamp e o
`VALIDATION_FAILED`), que o próprio `parseListQuery` passa a chamar sem mudar comportamento. A rota nova usa
`parseListLimit` e decodifica o cursor dela à parte, com o mesmo teto de 512 caracteres. O esqueleto acima
troca `parseListQuery` por `parseListLimit`.

Exemplo de resposta:

```json
{
  "data": {
    "items": [
      { "id": "3f1c9a0e5b7d4c2a8e6f1b0d9c7a5e3f", "action": "impersonation.session", "actorRole": "operator", "createdAt": "2026-11-30T13:00:00.000Z" },
      { "id": "a81b2c3d4e5f60718293a4b5c6d7e8f9", "action": "account.password.change", "actorRole": "self", "createdAt": "2026-11-29T18:42:11.204Z" }
    ],
    "nextCursor": "eyJ2IjoxLCJhdCI6IjIwMjYtMTEtMjlUMTg6NDI6MTEuMjA0WiIsInJlZiI6ImE4MWIuLi4ifQ"
  }
}
```

Documento: inalterado (`auditEvent`, forma em `audit.ts:48-73`).

### 10.3 Front

```
apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/
  (components)/AccountActivityPanel.tsx      novo
  (components)/accountActivityCopy.ts        novo (helper puro da frase)
  (components)/AccountSecurityForm.tsx       + <AccountActivityPanel /> no fim do ramo !passwordOnly
  (hooks)/useListAccountActivity.tsx         novo
apps/app/shared/lib/queryKeys.ts             + account.activity
apps/app/shared/lib/pagination.ts            + ACCOUNT_ACTIVITY_PAGE_SIZE = 20
```

Pseudo-diff de `AccountSecurityForm.tsx`:

```diff
             {passwordOnly ? null : (
                 <>
                     <AccountSecondFactorPanel />
                     <AccountSessionsPanel />
                     <SettingsSection ... signOutEverywhere ...>
                         ...
                     </SettingsSection>
+                    <AccountActivityPanel />
                 </>
             )}
```

### 10.4 i18n (`translations/apps/app/pages/common/account.ts`, dentro de `security`)

```ts
activity: {
    title: "Atividade da conta",
    description: "O que aconteceu na sua conta, do mais recente ao mais antigo.",
    columns: { event: "O que aconteceu", createdAt: "Quando" },
    empty: "Nenhuma atividade registrada ainda.",
    actions: {
        "impersonation.session": "Um administrador acessou sua conta para dar suporte",
        "user.update": "Seu perfil foi alterado",
        "user.delete": "Sua conta foi excluída",
        "account.sessions.revoke": "Você encerrou todas as sessões",
        "account.session.revoke": "Você encerrou uma sessão",
        "account.sessions.revokeOthers": "Você encerrou as outras sessões",
        "account.password.change": "Você trocou sua senha",
        "account.password.set": "Você definiu uma senha",
        "account.signInMethod.link": "Você vinculou um método de login",
        "account.signInMethod.unlink": "Você removeu um método de login",
        "account.secondFactor.enable": "Você ativou a verificação em duas etapas",
        "account.secondFactor.disable": "Você desativou a verificação em duas etapas",
        "account.secondFactor.recoveryRegenerate": "Você gerou novos códigos de recuperação",
        "account.secondFactor.recoveryUsed": "Você entrou com um código de recuperação",
        "account.email.change": "Você trocou o e-mail da conta",
        "account.data.export": "Você baixou uma cópia dos seus dados",
        "account.delete": "Você excluiu a conta",
        "organization.ownership.transfer": "Você transferiu a propriedade da equipe",
        "organization.invitation.send": "Você convidou alguém para a equipe",
        "organization.invitation.accept": "Você aceitou o convite para a equipe",
        "organization.member.remove": "Você removeu um membro da equipe",
        "organization.member.leave": "Você saiu da equipe",
        "user.create": "Sua conta foi criada",
        "account.signUp": "Você criou a conta",
        "account.email.verify": "Você confirmou o e-mail",
        "account.onboarding.complete": "Você concluiu a configuração inicial",
        "subscription.activate": "Sua assinatura foi ativada",
        "subscription.plan.change": "Seu plano mudou",
        "subscription.cancellation.schedule": "O cancelamento da assinatura foi agendado",
        "subscription.end": "Sua assinatura terminou",
    },
    byOthers: {
        "impersonation.session": "Um administrador acessou sua conta para dar suporte",
        "user.update": "Um administrador alterou seu perfil",
        "user.create": "Um administrador criou sua conta",
        "organization.member.remove": "Você foi removido da equipe",
        "organization.ownership.transfer": "A propriedade da equipe foi transferida para você",
    },
    byOthersFallback: "Outra pessoa fez uma alteração na sua conta",
},
```

Mesmas chaves em `en` e `es`. `actions` tipado contra `AuditAction` (`satisfies Record<AuditAction, string>` no
helper ou no teste de cobertura), para que ação nova sem frase quebre o teste e não a tela. O `/develop`
confere com a skill `/i18n-sync`.

### 10.5 Docs

- `docs/ROPA.md:137`: "Só admin lê (`GET /audit-events`)" passa a "O admin lê a trilha inteira
  (`GET /audit-events`); o titular lê só os eventos em que aparece (`GET /account/activity`), reduzidos a ação,
  data e papel de quem agiu, sem rótulo, uid ou id de terceiros."
- `docs/PRE-PRODUCTION.md` §1.2 (linhas 85-101): o título e o "Sem o índice, só o filtro por usuário falha"
  passam a citar também o bloco "Atividade da conta", que mostra o estado de erro com
  `503 PAGINATION_INDEX_MISSING` sem o índice.

### 10.6 Ordem de implementação e commit

1. `feat(sdk): add account activity list action` (tipo + action)
2. `feat(api): list own account activity with opaque cursor` (lib, repositório, rota e os testes da API)
3. `feat(app): show account activity in the security tab` (queryKeys, page size, hook, painel, helper, testes)
4. `feat(internationalization): add account activity copy` (3 idiomas)
5. `docs: account activity in ROPA and pre-production index note`
6. `docs(features): account-activity-history` (último)

### 10.7 Env e infra

Nenhuma env nova. Pré-requisito de infra **já existente, não novo**: o índice `auditEvent`
`involvedUserIds` (CONTAINS) + `createdAt` (DESC), declarado em `firestore.indexes.json:55-61` e marcado como **não
publicado** no projeto de referência (`docs/PRE-PRODUCTION.md:264`, §1.2). Sem ele, o bloco mostra o estado de
erro; nada responde 500. A consulta de âncora (`array-contains` + `createdAt ==`) usa o mesmo índice. Nenhuma
entrada nova em `firestore.indexes.json`.

---

## Perguntas em aberto

Todas foram decididas pela escada do `/cycle`; ficam aqui para revisão.

- **D1. Aba própria ou bloco na aba Segurança?** Adotado: bloco no fim da aba Segurança (recomendação da spec).
  Descartado: sexta aba, que tocaria `accountTabRouting.ts` e `AccountTabs.tsx` (o `contends_on` da spec) e
  os testes `accountTabRouting.test.ts`/`accountTabs.test.tsx`.
- **D2. Guard.** Adotado: `requireCommonPanelApi`, como `/account/sessions`. Descartado: `requireOwnAccountApi`,
  que deixaria o admin ver o próprio histórico, incluindo "você acessou a conta de alguém" com rótulo de
  terceiro, e a área admin já tem `/admin/audit`.
- **D3. Rótulo de quem agiu quando a pessoa é alvo** (a spec deixou para o `/analyze`). Adotado: nenhum rótulo,
  em nenhuma ação; a frase diz o papel ("Você foi removido da equipe"). Motivo: é a mesma projeção da
  exportação LGPD (`account-export.ts:101-111`), o rótulo pode já ter sido apagado pela anonimização
  (`anonymizeUserLabels`) e um rótulo congelado no tempo do evento mostra e-mail antigo de terceiro.
  Descartado: mostrar `actorLabel` fora da personificação. Se o produto quiser "removido por Fulano",
  é um acréscimo depois.
- **D4. Id e cursor opacos.** Adotado: `sha256` do id do documento e cursor `{at, ref}` resolvido dentro dos
  eventos da própria pessoa. Motivo: o id da janela de personificação traz o uid do admin
  (`audit-recorder.ts:65`). Descartados: (a) devolver o id real como em `/notifications`, que vaza o uid; (b)
  trocar o formato do id no `recordImpersonationSession`, que não cobre os documentos já gravados e mexe no
  contrato de deduplicação testado em `auditRecorder.test.ts:338-380`; (c) cursor cifrado com segredo, que
  exigiria env nova e modo degradado.
- **D5. DTO próprio em vez de `AuditEventDTO`.** A spec sugeria reaproveitar o DTO de evento; ele carrega
  `actorLabel` e `actorUid`, que a própria spec proíbe vazar. Desvio registrado.
- **D6. Campos fora da projeção**: `requestId` (está na exportação e serviria para suporte), `changedFields` de
  `user.update` e `windowEndsAt` da personificação. Recomendação: fora do MVP; entram sem mudar contrato se o
  suporte pedir.
- **D7. Invalidação após revogar sessão.** Fora do corte; o botão de atualizar da `Table` cobre.
