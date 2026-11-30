# Plano: Desfazer exclusão no recurso de referência

> Spec de origem: [`specs/features/undo-delete.md`](../spec.md) (`approved`,
> valor médio, esforço P). Plano feito em rodada autônoma do `/cycle`: as decisões tomadas sem confirmação
> estão em "Perguntas em aberto" (D1 a D7), cada uma com a opção adotada, a descartada e o motivo.
>
> Construído sobre o working tree atual, que já traz `organization-event-notifications` implementada e não
> commitada. Nenhum arquivo desta feature cruza com os daquela (lista em
> `docs/features/organization-event-notifications/develop/handoff.md`).

## Etapa 1: Análise

### 1. Contexto

**Problema.** Excluir uma `entity` pede confirmação (`ActionsMenu`, `action-menu.tsx:91-120`) e termina num
aviso "Entidade removida com sucesso." sem ação (`useEntityCrud.tsx:186-201`). O registro continua no banco,
porque `BaseRepository.delete()` só grava `deletedAt` (`base.repository.ts:231-233`), mas nenhuma rota o
devolve. Quem clicou no item errado precisa recriar o registro. Como todo fork copia o `entity`, a falta se
repete em cada CRUD.

**Objetivo.** Depois de excluir, o aviso mostra "Desfazer" por 8 segundos. Um clique chama a API, o registro
volta à lista e ao contador do dashboard com os mesmos dados.

**Corte de MVP (da spec, sem alteração).**

1. Aviso de exclusão da `entity` com "Desfazer" por 8 s; o clique restaura o registro.
2. Restauração pela API com a mesma regra de acesso da exclusão (organização da pessoa).
3. Registro apagado de vez, de outra organização ou inexistente: erro por código, traduzido.
4. `useAlert` do design system aceita ação opcional, disponível a qualquer recurso do fork.

**Fora de escopo.** Tela de lixeira e restauração depois que o aviso some; desfazer edição; remover o diálogo
de confirmação (o corte mantém o diálogo, ver D7). Também fica fora qualquer mudança no formulário da
`entity`: a próxima spec da rodada (`unsaved-changes-guard`) mexe nele, e este plano não toca em
`EntityFormFields.tsx`, `entityFormSchema.ts`, `EditEntityClient.tsx` nem nas páginas de criar/editar.

**Apps impactados.** `packages/sdk`, `apps/api`, `apps/app`, `packages/design-system`,
`packages/internationalization`. `apps/web`: N/A.

**Área do painel.** Comum, dentro da organização (`requireOrganizationApi`). Admin: N/A.

**Modo de produto.** Igual em `subscription` e `simple`. A exclusão (`DELETE`) não tem gate de plano, só a
criação (`entities/route.ts:100`); a restauração segue a exclusão (D4).

#### 1.1 Fontes

- Spec `undo-delete` (lida por completo). Nota de pesquisa citada por ela:
  `specs/reference/research/end-user-experience-gaps.md`. Nenhum link externo precisou ser seguido além do que
  a spec já resume (NN/g sobre confirmação).
- Referências não lidas: nenhuma.

### 2. Dados (Firestore)

**Coleção `entity`, sem campo novo.** A restauração grava `deletedAt: null` e `updatedAt: new Date()`.

O valor tem de ser `null` literal, não `FieldValue.delete()`. Todas as leituras filtram por igualdade com
`null` (`base.repository.ts:86`, `entity.repository.ts:67` e `:76`), e um campo ausente não casa com
`== null` no Firestore (o próprio repositório já registra isso em `entity.repository.ts:24-28`). Um
`deletedAt` removido faria o registro "voltar" sem aparecer na lista nem no contador.

**Foto.** A exclusão não apaga o arquivo: o `DELETE` (`entities/[id]/route.ts:110-126`) só chama
`entityRepository.delete(id)`, e `deleteObjectQuietly` só roda no `PUT` quando a foto é trocada
(`:90-104`). Não há rotina que limpe foto de registro excluído logicamente (busca por `deleteObjectQuietly`
e `orphan` em `apps/api`). Restaurar devolve o registro com a mesma foto, e o risco levantado pela spec não
se aplica hoje.

**Contagens.** `summaryByOrganization` conta com `deletedAt == null` (`entity.repository.ts:72-98`); o
registro restaurado volta a contar sem mudança no repositório. O front só precisa invalidar
`queryKeys.entities.summary()`.

**Consultas novas.** Nenhuma. A restauração lê um documento por id e escreve nele. Nenhum índice novo.

**Dados existentes.** Todo registro já excluído logicamente passa a ser restaurável pela API enquanto
existir (D2). Registros apagados por `purge`/`purgeAll` (exclusão de conta ou de organização) não existem mais
e respondem 404.

### 3. Contrato `@repo/sdk`

- Ação nova `EntityActions.restore(id: string): Promise<{ id: string }>`, `POST /entities/{id}/restore`, sem
  corpo. Mesmo formato de retorno do `update` (`action.ts:61-72`).
- Nenhum tipo novo. `EntityDTO` já tem `deletedAt: string | null` (`types/entity/entity.ts:30`).
- Ninguém quebra: é adição.

### 4. API

#### 4.1 Rota e guard

`POST /entities/[id]/restore`, arquivo novo `apps/api/app/(routes)/entities/[id]/restore/route.ts`. O
precedente de "ação sobre um id" com `POST` em subrota é `notifications/[id]/read/route.ts`.

- Guard: `requireOrganizationApi<RouteIdParamsContext>`, o mesmo do `DELETE`. Sem `plan` e sem `role` (D4).
- Escopo: `entityRepository.findInOrganizationIncludingDeleted(id, organizationId)`; `null` vira 404.
- Já ativo (`deletedAt == null`): responde 200 sem escrever (D3).
- Excluído: `entityRepository.restore(id)`. Se o documento sumiu entre a leitura e a escrita (purga
  concorrente), `restore` devolve `false` e a rota responde 404.
- Sucesso: `200 { data: { id } }`.

#### 4.2 Validação

Sem corpo, então sem schema Zod. O id passa por `resolveIdFromContext`. Id inutilizável (`/` codificado, id
reservado) já é tratado: `findByIdIncludingDeleted` reaproveita o `isUsableDocumentId` de `findById`
(`base.repository.ts:147`) e devolve `null`.

#### 4.3 Persistência

`BaseRepository` (a spec pede a restauração no repositório base):

- `findByIdIncludingDeleted(id): Promise<DTO | null>`: igual a `findById`, sem o filtro de `deletedAt`. Os
  dois passam a dividir um `private readDocument(id)` (id utilizável, leitura, existência); `findById`
  continua filtrando `deletedAt` no documento cru, antes do mapper (ver 10.4).
- `restore(id): Promise<boolean>`: `update({ deletedAt: null, updatedAt: new Date() })` direto no documento,
  `false` em `isNotFoundError` (`infra/firestore-errors.ts:10`), mesmo desenho de
  `notificationRepository.markRead` (`notification.repository.ts:69-82`). Não usa `this.update()` porque
  `UpdateRequest.deletedAt` é `Date` (`base.repository.ts:22`), e abrir o tipo para `null` deixaria qualquer
  `PUT` mal escrito restaurar registro.

`EntityRepository`:

- `findInOrganizationIncludingDeleted(id, organizationId)`: mesma regra de `findInOrganization`
  (`entity.repository.ts:51-60`, inclusive a recusa do `organizationId` vazio), sobre
  `findByIdIncludingDeleted`.

#### 4.4 Erros

| situação | `error.code` | status |
|----------|--------------|--------|
| id inexistente, inutilizável, de outra organização ou apagado de vez | `ENTITY_NOT_FOUND` | 404 |
| documento purgado entre a leitura e a escrita | `ENTITY_NOT_FOUND` | 404 |
| admin personificando | `AUTH_REQUEST_IMPERSONATION_READ_ONLY` | 403 |
| sem sessão / fora do painel comum | os códigos que o guard já devolve | 401/403 |

Nenhum código novo. `ENTITY_NOT_FOUND` já está traduzido nos três idiomas
(`translations/packages/shared/utils.ts:139`, `:363`, `:593`). Ver D5.

### 5. Front (`apps/app`)

- Sem rota nova. A exclusão só acontece na lista (`EntitiesListClient.tsx:146-150`), que já usa
  `useEntityCrud`.
- `useEntityCrud.tsx`:
  - `restoreEntityMutation` nova: `apiClient.entity.restore(id)`; no sucesso invalida `list()`, `detail(id)` e
    `summary()` (mesmo trio do delete) e mostra `messages.restored`; no erro, `errorAlert(formatClientError)`.
  - `deleteEntityMutation.onSuccess` passa a chamar
    `successAlert(messages.deleted, { action: { label: messages.undo, onClick: () => restoreEntityMutation.mutate(id) } })`.
  - Os callbacks ficam nas opções do `useMutation`, não no `mutate(id, {...})`. O toast vive no `Toaster`
    global (`packages/design-system/index.tsx:60`) e sobrevive à navegação; callbacks de `mutate` não rodam
    se o componente desmontou, os das opções rodam.
- Sob personificação, o item "Excluir" já some (`EntitiesListClient.tsx:146-148`), então o aviso com ação nem
  aparece. A API recusa a restauração de qualquer forma.
- Duplo clique: o Sonner fecha o toast no clique da ação, e a rota é idempotente (D3).

**Direção visual.** Nenhuma tela nova. O botão de ação herda o estilo do Sonner já tematizado em
`components/ui/sonner.tsx` (tokens `--popover`, `--border`). Superfície de operar; o elemento que vence é a
própria mensagem com a ação. Nada de cor ou animação nova.

### 6. i18n

`translations/apps/app/pages/common/entities.ts`, em `messages`, nos três idiomas:

| chave | pt-br | en | es |
|-------|-------|----|----|
| `undo` | Desfazer | Undo | Deshacer |
| `restored` | Entidade restaurada. | Entity restored. | Entidad restaurada. |

Nada em `apiErrors`. O design system não ganha texto: o rótulo do botão vem de quem chama (D6).

### 7. Autorização e segurança

- Guard no servidor (`requireOrganizationApi`) e escopo por `organizationId` no repositório, iguais ao
  `DELETE`. Qualquer membro da organização que pode excluir pode restaurar.
- Registro de outra organização responde 404, sem revelar que existe.
- Personificação: `POST` é método de escrita, e `assertReadOnlyWhileImpersonating`
  (`lib/impersonation-read-only.ts:19-31`) recusa com 403 antes do handler.
- Sem prazo no servidor: a API restaura qualquer registro excluído da organização, a qualquer momento (D2).
  Não abre dado novo: quem chama já poderia ler e editar aquele registro antes da exclusão.

### 8. Testes

| nível | arquivo | o que prova |
|-------|---------|-------------|
| unit (repositório, `db` fake) | `apps/api/__tests__/baseRepository.test.ts` (estender) | `findByIdIncludingDeleted` devolve registro excluído e respeita `isUsableDocumentId`; `findById` continua devolvendo `null` para excluído; `restore` grava `deletedAt: null` e `updatedAt`, devolve `true`; devolve `false` em erro de código 5 e repassa outros erros |
| rota (`vi.mock` de repo + guard) | `apps/api/__tests__/entitiesRouteRestore.test.ts` (novo, molde de `entitiesRouteOrganizationScope.test.ts`) | 200 e `restore` chamado para excluído da organização; 200 sem escrita para registro ativo; 404 para outra organização e inexistente, sem escrita; 404 quando `restore` devolve `false` |
| rota sob personificação | `apps/api/__tests__/entitiesRouteImpersonation.test.ts` (novo caso) | 403 `AUTH_REQUEST_IMPERSONATION_READ_ONLY` e nada escrito |
| hook | `apps/app/__tests__/useEntityCrud.test.tsx` (estender) | delete chama `successAlert` com `{ action: { label } }`; `action.onClick` chama `apiClient.entity.restore(id)`; sucesso da restauração invalida `list`, `detail` e `summary` e mostra `restored`; erro chama `errorAlert` |
| hook do design system | `packages/design-system/__tests__/useAlert.test.tsx` (novo, `sonner` mockado como em `sonnerTheme.test.tsx`) | sem opções, `toast.success(message)` como hoje; com ação, `toast.success(message, { action, duration: 8000 })`; `duration` explícita vence o padrão |
| emulador | `apps/api/__tests__/organizationScope.emulator.test.ts` (novo caso) | excluir e restaurar um registro real: ele volta em `listByOrganization` e em `summaryByOrganization`. É a única prova de que o `null` gravado casa com o filtro `deletedAt == null` das consultas reais; o unitário com `db` fake não exercita a semântica de igualdade do Firestore |

Paridade de i18n: o teste determinístico existente cobre as duas chaves novas.

### 9. O que o `/test` vai percorrer

Fluxo único, na lista de entidades (`/{locale}/entities`), com conta comum dona de uma organização e pelo
menos dois registros (`qa-undo-delete@example.com`, criada pelo `/test` e listada para limpeza):

1. Excluir um registro pelo menu, confirmar, ver o aviso com "Desfazer". Clicar: o registro volta à lista com
   nome, tipo, foto e status iguais; aviso "Entidade restaurada.". Abrir o dashboard: total e ativos iguais
   ao de antes da exclusão.
2. Excluir e não clicar: medir quanto tempo o aviso fica (alvo 8 s). Com o mouse sobre o aviso, o tempo
   pausa (comportamento do Sonner).
3. Teclado: excluir e alcançar "Desfazer" sem mouse (Tab ou o atalho de região do Sonner, Alt+T) antes de o
   aviso sumir; acionar com Enter. Registrar se o foco dentro do aviso pausa o tempo; se não pausar e 8 s não
   bastarem, é achado contra o critério WCAG 2.2.1 citado pela spec.
4. Excluir, navegar para o dashboard com o aviso aberto e clicar "Desfazer" lá: o registro volta e o contador
   atualiza.
5. Erro: com o aviso aberto, apagar o documento direto no emulador e clicar "Desfazer": aviso de erro
   "Entidade não encontrada." no idioma da página.
6. Personificação: admin personificando a conta não vê "Excluir"; um `POST /entities/{id}/restore` forçado
   responde 403.
7. Outra organização: `POST /entities/{id}/restore` com id de outra organização responde 404
   `ENTITY_NOT_FOUND`.

Combinações: light e dark, desktop e 390 px (o aviso com botão não pode estourar a largura), pt-br/en/es para
"Desfazer", "Entidade restaurada." e o erro. Gate de 6 perguntas do `DESIGN.md` sobre o aviso. Nada depende de
infra externa: tudo roda com o emulador.

## Etapa 2: Blueprint técnico

### 10.1 Contrato

```ts
// packages/sdk/src/actions/entity/action.ts
async restore(id: string): Promise<{ id: string }> {
    const { data } = await this.client.request<Response<{ id: string }>>({
        url: `/entities/${id}/restore`,
        method: "POST",
    });

    return data.data;
}
```

```ts
// packages/design-system/hooks/useAlert.ts
export type AlertOptions = {
    action?: { label: string; onClick: () => void };
    duration?: number;
};
```

### 10.2 Requisição e resposta

```http
POST /entities/aB3dE5/restore
→ 200 { "data": { "id": "aB3dE5" } }

POST /entities/deOutraOrg/restore
→ 404 { "error": { "code": "ENTITY_NOT_FOUND" } }

POST /entities/aB3dE5/restore   (admin personificando)
→ 403 { "error": { "code": "AUTH_REQUEST_IMPERSONATION_READ_ONLY" } }
```

### 10.3 Documento

```jsonc
// antes (excluído)
{ "organizationId": "org1", "userId": "u1", "name": "...", "deletedAt": Timestamp(2026-11-30T03:00Z), "updatedAt": Timestamp(2026-11-30T03:00Z), ... }
// depois de restaurar
{ "organizationId": "org1", "userId": "u1", "name": "...", "deletedAt": null, "updatedAt": Timestamp(2026-11-30T03:00:05Z), ... }
```

### 10.4 Pseudo-diffs da API

```ts
// apps/api/(shared)/repositories/base.repository.ts
+import { isNotFoundError } from "@/(shared)/infra/firestore-errors";

+    private async readDocument(id: string): Promise<{ id: string; raw: Record<string, unknown> } | null> {
+        if (!isUsableDocumentId(id)) { return null; }
+        const snap = await this.db.collection(this.table).doc(id).get();
+        if (!snap.exists) { return null; }
+        return { id: snap.id, raw: snap.data() as Record<string, unknown> };
+    }

-    async findById(id: string): Promise<DTO | null> {
-        if (!isUsableDocumentId(id)) { return null; }
-        const snap = ...get();
-        if (!snap.exists) { return null; }
-        const raw = ...;
-        if (raw.deletedAt != null) { return null; }
-        ...
-    }
+    async findById(id: string): Promise<DTO | null> {
+        const doc = await this.readDocument(id);
+        if (!doc || doc.raw.deletedAt != null) { return null; }
+        return this.toDTO(doc.id, doc.raw);
+    }
+
+    async findByIdIncludingDeleted(id: string): Promise<DTO | null> {
+        const doc = await this.readDocument(id);
+        return doc ? this.toDTO(doc.id, doc.raw) : null;
+    }

+    async restore(id: string): Promise<boolean> {
+        try {
+            await this.db.collection(this.table).doc(id).update({ deletedAt: null, updatedAt: new Date() });
+        } catch (error) {
+            if (isNotFoundError(error)) { return false; }
+            throw error;
+        }
+        return true;
+    }
```

Ponto de atenção no `findById`: a checagem de `deletedAt` continua no documento cru, antes do mapper, como
hoje (`base.repository.ts:154-157`). Não dá para mover para o DTO: `subscription-activation.mapper.ts` não
mapeia `deletedAt`, e um registro excluído daquela coleção passaria a ser lido como ativo. O resultado de
`findById` não muda para nenhum dos 16 repositórios que estendem `BaseRepository`; os testes existentes de
`BaseRepository.findById` (`baseRepository.test.ts:421-505`) são a rede. O `findById` atual monta o DTO por
um caminho próprio (`:158-166`) que é equivalente ao `toDTO` (`:75-80`); a troca não muda a saída.

Pela mesma razão, a rota da `entity` decide "excluído ou não" pelo `deletedAt` do `EntityDTO`, que o mapper
da `entity` preenche (`entity.mapper.ts:28-31`). Recurso de fork cujo mapper omita o campo precisa mapeá-lo
antes de copiar a rota de restauração.

```ts
// apps/api/(shared)/repositories/entity.repository.ts
+    async findInOrganizationIncludingDeleted(id: string, organizationId: string): Promise<EntityDTO | null> {
+        if (!organizationId) { return null; }
+        const row = await this.findByIdIncludingDeleted(id);
+        return row && row.organizationId === organizationId ? row : null;
+    }
```

```ts
// apps/api/app/(routes)/entities/[id]/restore/route.ts (novo)
const notFound = () =>
    Response.json({ error: { code: "ENTITY_NOT_FOUND" } }, { status: HTTP_STATUS.NOT_FOUND });

export const POST = requireOrganizationApi<RouteIdParamsContext>(async (_req, ctx) => {
    const id = await resolveIdFromContext(ctx);
    const existing = await entityRepository.findInOrganizationIncludingDeleted(
        id,
        ctx.organization.organizationId
    );

    if (!existing) {
        return notFound();
    }

    if (existing.deletedAt !== null && !(await entityRepository.restore(id))) {
        return notFound();
    }

    return Response.json({ data: { id } });
});
```

### 10.5 Design system

```ts
// packages/design-system/hooks/useAlert.ts
+// An alert that carries an action has to stay long enough for a keyboard user to reach the
+// button before it closes (WCAG 2.2.1); Sonner's own default is 4 s.
+const ACTION_ALERT_DURATION_MS = 8000;

-const openNotification = (type: NotificationType, message: string) => {
-    toast[type](message);
-};
+const openNotification = (type: NotificationType, message: string, options?: AlertOptions) => {
+    if (!options) {
+        toast[type](message);
+        return;
+    }
+    toast[type](message, {
+        action: options.action,
+        duration: options.duration ?? (options.action ? ACTION_ALERT_DURATION_MS : undefined),
+    });
+};

-    const successAlert = (message: string) => { openNotification("success", message); };
+    const successAlert = (message: string, options?: AlertOptions) => { openNotification("success", message, options); };
     // idem para info, warning e error
```

A assinatura continua compatível: os 35 chamadores de `successAlert` em `apps/app` não mudam. O número 4 s
do Sonner fica no comentário só se o `/develop` confirmar o padrão na versão instalada (`sonner@^2.0.7`);
caso contrário, o comentário cita só o critério WCAG.

### 10.6 Front e i18n

```ts
// apps/app/app/[locale]/(authenticated)/(common)/(pages)/entities/(hooks)/useEntityCrud.tsx
+    const restoreEntityMutation = useMutation({
+        mutationFn: (id: string) => apiClient.entity.restore(id),
+        onSuccess: async (_data, id) => {
+            await queryClient.invalidateQueries({ queryKey: queryKeys.entities.list() });
+            await queryClient.invalidateQueries({ queryKey: queryKeys.entities.detail(id) });
+            await queryClient.invalidateQueries({ queryKey: queryKeys.entities.summary() });
+            successAlert(messages.restored);
+        },
+        onError: (error) => errorAlert(formatClientError(error)),
+    });

     const deleteEntityMutation = useMutation({
         ...
         onSuccess: async (id: string) => {
             ...invalidações atuais...
-            successAlert(messages.deleted);
+            successAlert(messages.deleted, {
+                action: {
+                    label: messages.undo,
+                    onClick: () => restoreEntityMutation.mutate(id),
+                },
+            });
         },
     });

     return {
         createEntityMutation,
         updateEntityMutation,
         toggleEntityStatusMutation,
         deleteEntityMutation,
+        restoreEntityMutation,
     };
```

`EntitiesListClient.tsx` não muda.

```ts
// packages/internationalization/translations/apps/app/pages/common/entities.ts (messages, 3 idiomas)
 messages: {
     created: "...",
     updated: "...",
     deleted: "...",
+    restored: "Entidade restaurada." | "Entity restored." | "Entidad restaurada.",
+    undo: "Desfazer" | "Undo" | "Deshacer",
     loadError: "...",
 },
```

### 10.7 Arquivos por camada

| camada | arquivo | mudança |
|--------|---------|---------|
| `packages/sdk` | `src/actions/entity/action.ts` | `restore(id)` |
| `apps/api` | `(shared)/repositories/base.repository.ts` | `findByIdIncludingDeleted`, `restore`; `findById` sobre o primeiro |
| `apps/api` | `(shared)/repositories/entity.repository.ts` | `findInOrganizationIncludingDeleted` |
| `apps/api` | `app/(routes)/entities/[id]/restore/route.ts` | novo |
| `apps/api` | `__tests__/baseRepository.test.ts`, `__tests__/entitiesRouteRestore.test.ts` (novo), `__tests__/entitiesRouteImpersonation.test.ts`, `__tests__/organizationScope.emulator.test.ts` | testes |
| `packages/design-system` | `hooks/useAlert.ts` | `AlertOptions` e duração de 8 s com ação |
| `packages/design-system` | `__tests__/useAlert.test.tsx` | novo |
| `apps/app` | `entities/(hooks)/useEntityCrud.tsx` | `restoreEntityMutation` e ação no aviso de exclusão |
| `apps/app` | `__tests__/useEntityCrud.test.tsx` | casos novos; o mock do dicionário ganha `undo` e `restored`, o do client ganha `restore` |
| `packages/internationalization` | `translations/apps/app/pages/common/entities.ts` | `messages.undo`, `messages.restored` |

### 10.8 Ordem de implementação e commits

1. `feat(sdk): add entity restore action`
2. `feat(api): add soft-delete restore to the base repository` (base + testes de repositório + caso de emulador)
3. `feat(api): add entity restore route` (entity repository + rota + testes de rota)
4. `feat(design-system): accept an action on useAlert` (hook + teste)
5. `feat(app): offer undo after deleting an entity` (hook + teste)
6. `feat(internationalization): add entity undo and restored copy`
7. `docs(features): undo-delete` (último)

O `/develop` pode implementar o design system antes do app; a ordem acima é a dos commits.

### 10.9 Env e infra

Nenhuma env nova, nenhum índice, nenhuma regra do Firestore ou Storage. Não há pré-requisito manual de infra
para `docs/PRE-PRODUCTION.md`.

## Perguntas em aberto

Nenhuma bloqueia o `/develop`. Todas foram decididas pela ordem spec, padrão do repo e menor raio de impacto.

**D1. Formato da rota.**
Opções: (a) `POST /entities/{id}/restore`; (b) `PUT /entities/{id}` com `{ deletedAt: null }`; (c)
`PATCH /entities/{id}`.
Adotada: (a). Segue o precedente de ação em subrota (`notifications/[id]/read`), não mexe no schema do
`PUT` e não deixa `deletedAt` virar campo editável pelo cliente. A (b) exigiria abrir o
`UpdateEntityRequest` e o Zod para um campo de sistema.

**D2. A API limita a restauração a uma janela de tempo?**
Opções: (a) sem prazo no servidor, a janela de 8 s é só da interface; (b) recusar quando `deletedAt` for mais
velho que N minutos, com código novo (por exemplo `ENTITY_RESTORE_EXPIRED`).
Adotada: (a). A spec não pede prazo no servidor, a regra de acesso é a da exclusão, e quem restaura já podia
ler e editar o registro. A (b) inventa um número sem base e um código novo; a lixeira, que a spec deixa para
o fork, reaproveita a rota sem prazo. Se você quiser que a API trave restauração tardia, é uma linha na rota
e um código em `apiErrors`.

**D3. Restaurar um registro que não está excluído.**
Opções: (a) 200 idempotente sem escrita; (b) 409 com código novo `ENTITY_NOT_DELETED`.
Adotada: (a). Duplo clique ou requisição repetida não vira erro na tela, e não há código novo para traduzir.

**D4. Gate de plano na restauração.**
Opções: (a) sem gate, como o `DELETE`; (b) `entityPlanRequirement`, como o `POST`.
Adotada: (a). A spec pede "a mesma regra de acesso da exclusão". Com o plano vencido, a pessoa ainda exclui
e edita; travar só o desfazer criaria um caso em que a exclusão errada fica sem volta justo para quem já está
num estado limitado. O gate de plano não tem cota de quantidade, então restaurar não passa de nenhum limite.

**D5. Código de erro para "apagado de vez" e "outra organização".**
Opções: (a) reaproveitar `ENTITY_NOT_FOUND` (404); (b) códigos novos por caso.
Adotada: (a). Para quem chama, os casos são iguais (o registro não está disponível), e distinguir "de outra
organização" revelaria que o id existe. O código já está traduzido nos três idiomas, o que cumpre o
"traduzido" da spec.

**D6. Onde fica o texto "Desfazer".**
Opções: (a) `entities.messages.undo`, junto das outras mensagens do recurso; (b) chave genérica em
`components.ui` para todo recurso.
Adotada: (a). O design system não renderiza o rótulo (quem chama passa `label`), e o fork que copia o
`entity` leva a chave junto. A (b) cria uma árvore nova de traduções para um único uso. Se um segundo
recurso do core ganhar desfazer, vale promover a chave.

**D7. Manter o diálogo de confirmação.**
A spec deixou para o `/analyze` avaliar, com o corte mantendo o diálogo.
Adotada: manter. Tirar o diálogo muda o `ActionsMenu`, que é compartilhado por outras listas, e a janela de
8 s ainda não foi medida com teclado (fluxo 3 do `/test`). Reavaliar depois que o `/test` medir.

**Discordância de corte:** nenhuma.
