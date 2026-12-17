# Plano: limites numéricos por plano (`plan-usage-limits`)

Spec de origem: [`specs/features/plan-usage-limits.md`](../spec.md) (`approved`,
triagem de 2026-12-04). O problema, a evidência de mercado e o corte de MVP vêm dela e não são rediscutidos aqui.
Este plano trata do como.

Rodada autônoma (`/cycle`). As decisões que a spec não tomou foram resolvidas pela escada spec → padrão do repo →
menor raio de impacto e estão em "Perguntas em aberto", com a opção adotada e a descartada.

---

# Etapa 1: análise

## 1. Contexto

**Resumo.** Cada recurso limitado ganha um teto numérico por plano, declarado num arquivo da API. A criação acima do
teto volta `403 PLAN_LIMIT_REACHED`, e a contagem e a gravação rodam na mesma transação do Firestore. A lista de
`entity` mostra "2 de 3" e, no teto, o mesmo convite do `PlanGate` para a aba de cobrança.

**Objetivos (o corte da spec, item a item):**

| Item do corte | Onde é entregue |
|---------------|-----------------|
| Teto declarado num lugar só, para o gratuito e por recurso da Stripe; sem teto declarado, ilimitado | `apps/api/(shared)/lib/plan-limits.ts` (mapa + resolvedor puro) |
| API recusa acima do teto com código próprio, traduzido, sem corrida | `PLAN_LIMIT_REACHED` 403; `BaseRepository.createWithinLimit` em transação |
| `entity` demonstra o teto por variável opcional; desligada, nada muda | `ENTITY_FREE_LIMIT` na `apps/api` |
| App mostra "2 de 3" na lista e o convite do `PlanGate` no teto | `GET /entities/usage` + `EntitiesListClient` |
| Sem cobrança configurada, o teto não é imposto | o resolvedor devolve `null` quando `planAccess.enforced` é `false` |
| `docs/PAYMENTS.md` explica como declarar e como convive com o recurso exigido | seção nova "Limites por plano" |

**Fora de escopo** (da spec, mantido): cota que zera por período (é a `usage-credits`), teto lido da metadata da
Stripe, teto por organização com soma de membros, comparação de limites na `/pricing`.

Também fica fora, por decisão deste plano:

- tela de criação (`/entities/create`) bloqueada antecipadamente pelo uso. A lista desabilita o botão "Adicionar" no
  teto; quem abre a URL direto recebe a recusa da API traduzida no toast, como o próprio `PlanGate` já assume
  (`apps/app/shared/components/ui/PlanGate.tsx:29-31`). Ver pergunta 5;
- contador materializado. A spec aceita a contagem por agregação no MVP ("Riscos e trade-offs").

**Apps impactados:** `packages/sdk` (tipo + action), `apps/api` (lib, repositório base e de `entity`, duas rotas
alteradas, uma rota nova, env), `apps/app` (hook, lista, `PlanGate` exporta o convite), `packages/internationalization`
(convite + texto de uso + `apiErrors`), `docs/PAYMENTS.md`. `apps/web`: nenhum.

**Área do painel:** comum (`(common)`). Admin não cria `entity`; personificando, a escrita é recusada antes do plano
(`apps/api/app/(guards)/plan.ts:31-33`), e a leitura do uso funciona.

**Modo de produto:** no `simple`, `isBillingEnabled()` é `false` (`apps/api/(shared)/lib/billing.ts:28-34`), então
`planAccess.enforced` é `false` e nenhum teto é imposto. O painel comum nem é o lugar do usuário nesse modo.

**Depende de plano:** sim, por definição. Lê `subscription`, `entitlements` e `purchaseAccess` do perfil pelo mesmo
`toPlanAccess` (`apps/api/(shared)/lib/plan-access.ts:26-37`). Nada chama a Stripe.

**Genérico × específico:** o mecanismo (tipo, resolvedor, transação no repositório base) é genérico e serve a qualquer
recurso. O mapa com os tetos é do produto e mora na `apps/api`, não em `packages/*`.

### 1.1 Fontes

Spec, `docs/PAYMENTS.md` ("Acesso por plano", linhas 447-488), `.claude/cycle-policy.md`, código citado abaixo.
Nenhum link externo. Referências não lidas: nenhuma.

### 1.2 Estado do working tree

A rodada já tem `prelaunch-waitlist`, `kickoff-market-fields` e `kickoff-dossier-import` não commitadas. Arquivos que
este plano também toca e que já estão modificados: `apps/api/env.ts` (+`NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED`,
`NEXT_PUBLIC_WEB_URL`), `apps/api/.env.example`, `packages/internationalization/translations/packages/shared/utils.ts`
(códigos da waitlist), `apps/app/shared/lib/queryKeys.ts` (chave da waitlist). Todas as mudanças aqui são acréscimos
em pontos diferentes desses arquivos. O `/develop` deve editar por `Edit` localizado, sem reescrever o arquivo.

Este plano **não toca** `packages/sdk/src/client/index.ts`, `webhooks/payments` nem `billing-sync.ts`, que são o
território das próximas specs da fila (`conversion-funnel-metrics`, `lifecycle-emails`, `usage-credits`). O tipo novo
vai num arquivo próprio em `packages/sdk/src/types/payments/`, e o barril ganha uma linha.

## 2. Dados (Firestore)

**Nenhum campo novo, nenhuma coleção nova.** O teto vem do mapa em código; o uso é uma contagem dos documentos que já
existem.

| Pergunta | Resposta |
|----------|----------|
| O que é contado | `entity` com `organizationId == <org do sujeito>` e `deletedAt == null`: o mesmo universo que a lista mostra (`entity.repository.ts:71-79`) |
| De quem é o plano | do sujeito da requisição (`ctx.subjectProfile`), como o gate de plano já faz (`organization.ts:52-58`). Ver pergunta 1 |
| Soft delete | registro excluído não conta. Restaurar conta: o `POST /entities/[id]/restore` passa pela mesma checagem |
| Registro sem `organizationId` (anterior às organizações) | não conta. A migração do primeiro pedido o carimba (`claimUnscopedByUserId`) |
| Índice composto | **não precisa.** Só filtros de igualdade, servidos pelos índices de campo único; o `summaryByOrganization` já faz `count()` com três igualdades sem índice (`entity.repository.ts:81-110`) |
| `firestore.rules` | sem mudança. `entity` não é lida pelo cliente |
| Backfill | nenhum |

**Limite do `BaseRepository`:** a contagem usa `count()` (agregação, cobrada por lote de entradas de índice,
`base.repository.ts:138-145`). Com teto alto e criação frequente, cada criação custa uma agregação a mais dentro da
transação. A spec aceita isso no MVP.

**Rebaixamento de plano:** quem passa de 100 para 3 continua com os 100. O MVP só impede criar e restaurar; não apaga
nem esconde. Isso vai escrito no `PAYMENTS.md`.

### 2.1 Garantia contra corrida

Precedente: `organizationInvitation.issue` faz `tx.get(query)` + `tx.set` dentro de `runTransaction` para o teto de 20
convites (`organization-invitation.repository.ts:118-170`). O plano segue o mesmo desenho, trocando a leitura dos
documentos pela agregação, que o Admin SDK aceita dentro da transação (`Transaction.get(AggregateQuery)`,
`@google-cloud/firestore@7.11.6`, `types/firestore.d.ts:795-807`):

```
runTransaction(tx):
  used = (await tx.get(scope.count())).data().count
  if used >= limit -> "limit-reached"
  tx.create(collection.doc(), stamped)
```

As transações do SDK de servidor são serializáveis e a consulta lida dentro delas entra no conjunto verificado no
commit: duas criações concorrentes com uma vaga não passam as duas. Isso é afirmação sobre a infra, então tem teste
de emulador (seção 7). Se o teste mostrar que a agregação não protege contra a inserção concorrente, o `/develop` troca
`tx.get(scope.count())` por `tx.get(scope.select())` (lê as referências, como o precedente dos convites) e registra o
desvio no handoff. A forma pública do método não muda.

## 3. Contrato (`@repo/sdk`)

Arquivo novo `packages/sdk/src/types/payments/plan-limit.ts`, exportado pelo barril `types/payments/index.ts`:

```ts
/** `null` limit: nothing is enforced for this person, and nothing was counted. */
export type PlanUsageDTO =
    | { limit: null; used: null }
    | { limit: number; used: number };

export const PLAN_LIMIT_REACHED = "PLAN_LIMIT_REACHED" as const;
```

`PLAN_LIMIT_REACHED` **não** entra em `PLAN_ACCESS_DENIALS` (`plan-access.ts:15-18`): aquela lista é o resultado de
`planAccessDenial`, que não sabe de contagem, e mexer nela mudaria o tipo do `PlanGate`.

Action nova em `EntityActions` (`packages/sdk/src/actions/entity/action.ts`), sem tocar o `Client`:

```ts
async usage(): Promise<PlanUsageDTO> // GET /entities/usage
```

Quebra de consumidor: nenhuma; é tudo acréscimo.

## 4. API

### 4.1 Mapa e resolvedor: `apps/api/(shared)/lib/plan-limits.ts` (novo)

```ts
/** `null` is unlimited. A tier the map leaves out does not apply to anyone. */
export type ResourceLimits = {
    free: number;
    subscribed?: number | null;
    features?: Record<string, number | null>;
};

export type PlanLimitedResource = "entity";

export function planLimits(): Partial<Record<PlanLimitedResource, ResourceLimits>>;

export function planLimitFor(access: PlanAccessDTO, limits: ResourceLimits | undefined): number | null;
```

Regra do `planLimitFor`:

1. `limits` ausente (recurso sem teto declarado) → `null`.
2. `access.enforced === false` (cobrança desligada) → `null`.
3. Camadas que valem para a pessoa: `free` sempre; `subscribed` se `access.subscribed`; cada `features[key]` cuja
   chave a pessoa tem (em `features` **só com assinatura viva**, ou em `purchasedFeatures`, espelhando
   `planAccessDenial` em `plan-access.ts:35-54`).
4. Se alguma camada aplicável vale `null` → `null` (ilimitado). Senão, o maior número.

`planLimits()` é a função onde o fork declara os tetos. No core, só o recurso de referência, ligado pela env:

```ts
export function planLimits() {
    const entityFree = entityFreeLimit();
    return entityFree === null ? {} : { entity: { free: entityFree, subscribed: null } };
}
```

Exemplo de fork, que vai no `PAYMENTS.md` e não no código:
`entity: { free: 3, subscribed: 20, features: { "pro-records": 100, "unlimited-records": null } }`.
As chaves de `features` são os `lookup_key` dos recursos da Stripe, os mesmos que `requirePlanApi` usa.

Função para o handler, no mesmo arquivo:

```ts
export function resolvePlanLimit(holder: PlanHolder, resource: PlanLimitedResource): number | null {
    return planLimitFor(toPlanAccess(holder), planLimits()[resource]);
}
```

`PlanHolder` hoje é um tipo local de `plan-access.ts:10-14`; ele passa a ser exportado (uma palavra).

### 4.2 Env da demonstração: `ENTITY_FREE_LIMIT`

Só na `apps/api`, no bloco `server` de `apps/api/env.ts`. A app não precisa dela, porque lê o teto pela rota de uso.

```ts
// A positive whole number caps how many entities an organization keeps on the free tier
// while billing is on; a live subscription lifts the cap. Empty or malformed leaves it off.
ENTITY_FREE_LIMIT: z.string().optional(),
// runtimeEnv
ENTITY_FREE_LIMIT: process.env.ENTITY_FREE_LIMIT || undefined,
```

O parse fica em `apps/api/(shared)/lib/entity-plan.ts`, ao lado do `entityPlanRequirement` (`entity-plan.ts:4-7`):

```ts
export function entityFreeLimit(): number | null {
    const raw = env.ENTITY_FREE_LIMIT;
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isInteger(parsed) && parsed >= 0 ? parsed : null;
}
```

`0` é aceito (gratuito não cria nada, assinante cria à vontade). Valor malformado é tratado como ausente, como
`AUTH_SECOND_FACTOR_KEY` (`apps/api/env.ts:35-37`), em vez de derrubar o boot.

### 4.3 Repositório

`BaseRepository` (`apps/api/(shared)/repositories/base.repository.ts`) ganha dois métodos `protected`, para qualquer
recurso usar, e um helper privado que extrai o carimbo de datas hoje inline em `create` (linhas 177-201), para as duas
formas gravarem o mesmo documento:

```ts
protected async createWithinLimit(
    scope: Query,            // os documentos que contam, já com deletedAt == null
    limit: number,
    data: CreateRequest<DTO>
): Promise<DTO | null>      // null = limite atingido

protected async restoreWithinLimit(
    id: string,
    scope: Query,
    limit: number
): Promise<"restored" | "limit-reached" | "not-found">
```

`restoreWithinLimit`: dentro da transação, lê o documento (`tx.get(ref)`); inexistente → `not-found`; já ativo →
`restored` sem contar; excluído → conta, recusa ou faz `tx.update(ref, { deletedAt: null, updatedAt })`.

`EntityRepository` expõe os públicos, com o escopo que já existe (`inOrganization`, linha 39):

```ts
createInOrganizationWithinLimit(data: CreateRequest<EntityDTO>, limit: number): Promise<EntityDTO | null>
restoreInOrganizationWithinLimit(id: string, organizationId: string, limit: number)
countActiveInOrganization(organizationId: string): Promise<number>
```

`countActiveInOrganization` reaproveita `countQuery` (`base.repository.ts:142`).

### 4.4 Rotas

| Rota | Mudança |
|------|---------|
| `POST /entities` (`entities/route.ts:56-101`) | depois da validação e da checagem da foto: `limit = resolvePlanLimit(ctx.subjectProfile, "entity")`. `null` → `entityRepository.create` de hoje, **sem transação** (comportamento idêntico ao atual). Número → `createInOrganizationWithinLimit`; `null` de volta → `403 PLAN_LIMIT_REACHED` |
| `POST /entities/[id]/restore` (`restore/route.ts:15-36`) | o mesmo: com teto, usa `restoreInOrganizationWithinLimit`; `limit-reached` → `403 PLAN_LIMIT_REACHED`, `not-found` → `404 ENTITY_NOT_FOUND`. Sem teto, o código de hoje |
| `GET /entities/usage` (novo, `entities/usage/route.ts`) | `requireOrganizationApi`. Sem teto → `{ data: { limit: null, used: null } }` sem contar. Com teto → conta e devolve `{ data: { limit, used } }` |

A ordem no `POST` mantém o que já existe: impersonação recusada pelo guard comum, depois o gate de recurso
(`{ plan: entityPlanRequirement }`, `route.ts:100`), depois a organização, a validação e, por último, o teto. Assim
quem não tem o recurso exigido recebe `PLAN_FEATURE_REQUIRED`, nunca `PLAN_LIMIT_REACHED`.

`GET /entities/usage` não fica atrás do `plan` do guard: o uso é leitura e precisa responder também para quem o gate
de recurso nega (a lista já é lida sem gate, `route.ts:18`).

### 4.5 Erros

| `error.code` | Status | Quando |
|--------------|--------|--------|
| `PLAN_LIMIT_REACHED` (novo) | 403 | criar ou restaurar levaria o escopo acima do teto do plano do sujeito |
| `PLAN_SUBSCRIPTION_REQUIRED`, `PLAN_FEATURE_REQUIRED` | 403 | inalterados |
| `ENTITY_NOT_FOUND` | 404 | inalterado (restore) |

403 por decisão da triagem (spec, "Decisões"). `apiErrors` ganha a chave nos 3 idiomas
(`translations/packages/shared/utils.ts`, ao lado de `PLAN_FEATURE_REQUIRED`, linhas 119/348/579).

### 4.6 Modo degradado

| Situação | Resultado |
|----------|-----------|
| `ENTITY_FREE_LIMIT` vazia ou ausente | `planLimits()` devolve `{}`; `POST`/restore idênticos aos de hoje; `/entities/usage` responde `{ limit: null, used: null }` sem tocar o Firestore; a lista não mostra indicador |
| Stripe sem chave, `NEXT_PUBLIC_APP_URL` ausente ou modo `simple` | `enforced: false` → teto `null` → mesmo resultado da linha acima, mesmo com a env preenchida |
| Env malformada (`"abc"`, `"-1"`, `"2.5"`) | tratada como ausente; a API sobe |
| Falha do Firestore na transação | erro propaga como em qualquer `create` de hoje (500 do runtime). Não há `error.code` novo para isso; é o mesmo caminho do `entityRepository.create` atual |

Nenhum caminho novo responde 500 por falta de configuração.

## 5. Front (`apps/app`)

### 5.1 Dados

- `queryKeys.entities.usage: () => [...queryKeys.entities.all, "usage"] as const` (`apps/app/shared/lib/queryKeys.ts:50-56`).
- Hook novo `entities/(hooks)/useEntityUsage.tsx`: `fetchEntityUsage()` + `useEntityUsage()` no mesmo arquivo, com
  `useAuthorizedQuery` (`apps/app/shared/hooks/useAuthorizedQuery.ts`, o mesmo de `useFindEntityById.tsx:17`).
- `useEntityCrud.tsx`: invalida `queryKeys.entities.usage()` nos `onSuccess` de criar (linha ~62), excluir (~216) e
  restaurar (~196), ao lado das invalidações de `summary` que já existem. Toggle e update não mudam a contagem.
- Prefetch RSC na página da lista (`(home)/page.tsx`): o `prefetchQuery` do uso entra num `Promise.all` com o da
  lista, dentro do mesmo `if (!(await isImpersonating()))`, para o indicador não piscar.

### 5.2 Lista (`EntitiesListClient.tsx`)

| Estado do uso | O que a tela mostra |
|---------------|---------------------|
| carregando, erro, ou `limit === null` | nada novo; a tela é a de hoje |
| `used < limit` | `PageHeader.description` com "2 de 3 entidades no seu plano" (`tabular-nums`) |
| `used >= limit` | a mesma descrição, o `AddButton` desabilitado e, acima da tabela, o convite do `PlanGate` na variante `limitReached` |

Erro no uso não vira `LoadErrorState`: o indicador é acessório e a API recusa de qualquer jeito.

### 5.3 `PlanGate.tsx`

O convite (`PlanGateInvite`, linhas 58-80) passa a ser exportado e aceita o motivo do teto:

```ts
type PlanInviteReason = PlanAccessDenial | typeof PLAN_LIMIT_REACHED;
export function PlanGateInvite({ denial }: { denial: PlanInviteReason })
```

A cópia escolhe entre `featureRequired`, `subscriptionRequired` e `limitReached`. O `PlanGate` em si não muda.

### 5.4 Direção visual (`docs/DESIGN.md`)

Superfície de **operação** (`DESIGN.md:77-78`). Na lista, o elemento que vence continua sendo a tabela; o uso é texto
de apoio em `muted-foreground` dentro da descrição do `PageHeader`, que é o lugar previsto para isso (`PageHeader.tsx:16-20`).
Sem barra de progresso: com densidade 6 e um acento só, uma barra competiria com a tabela, e o número basta. O convite
é o mesmo `Card` do `PlanGate`, então nenhum componente visual novo nasce: não há passada de `hallmark` no `/develop`.

Movimento: nenhum. A troca do estado normal para o convite acontece depois de uma ação (criar), numa navegação; não há
nada a animar (`MOTION_INTENSITY` 3, só hover, press e troca de estado).

Skills de design não foram acionadas nesta rodada autônoma (`brainstorming`, `frontend-design`, `design-taste-frontend-v1`,
`find-animation-opportunities`, `thinkui`): a mudança reaproveita `PageHeader`, `Card` e `AddButton` sem desenho novo.
Gate de 6 perguntas, item 2 (evidência): passo pulado, sem chave do ThinkUI/Uizze.

Tela que o `/test` audita com `/impeccable audit`: a lista de entidades nos três estados da tabela acima.

## 5.5 i18n

| Caminho | pt-br | en | es |
|---------|-------|----|----|
| `apps.app.shared.planGate.limitReached.title` | "Limite do plano atingido" | "Plan limit reached" | "Límite del plan alcanzado" |
| `apps.app.shared.planGate.limitReached.description` | "Você chegou ao máximo que o seu plano permite. Mude de plano para criar mais." | "You've reached the most your plan allows. Change plans to create more." | "Llegaste al máximo que permite tu plan. Cambia de plan para crear más." |
| `apps.app.pages.common.entities.list.usage` | "{used} de {limit} entidades no seu plano" | "{used} of {limit} entities on your plan" | "{used} de {limit} entidades en tu plan" |
| `apiErrors.PLAN_LIMIT_REACHED` | "Você atingiu o limite do seu plano. Mude de plano para continuar." | "You've reached your plan's limit. Change plans to keep going." | "Alcanzaste el límite de tu plan. Cambia de plan para continuar." |

Interpolação com `.replace("{used}", …).replace("{limit}", …)`, o padrão de `enabledToggle` (`EntitiesListClient.tsx`).
Arquivos: `translations/apps/app/shared/index.ts`, `translations/apps/app/pages/common/entities.ts`,
`translations/packages/shared/utils.ts`. Use `/i18n-sync`.

## 6. Autorização e segurança

- A API decide; a app só antecipa. O teto é lido do perfil no servidor e a contagem é feita no servidor.
- Escopo: a contagem é sempre de `ctx.organization.organizationId`; nenhum id vem do cliente na rota de uso.
- Impersonação: `POST /entities` e restore personificados continuam recusados com
  `AUTH_REQUEST_IMPERSONATION_READ_ONLY` antes de o teto ser olhado. `GET /entities/usage` personificado devolve o uso
  da organização do personificado com o plano dele, que é o que ele veria.
- `PlanUsageDTO` não carrega dado pessoal.
- Rate limit, CORS, `firestore.rules`: sem mudança.

## 7. Testes

| Arquivo | Nível | O que prova |
|---------|-------|-------------|
| `apps/api/__tests__/planLimits.test.ts` | unit | `planLimitFor`: recurso sem teto → `null`; `enforced: false` → `null`; gratuito → `free`; assinante → `subscribed`; `subscribed: null` → ilimitado; feature com assinatura → maior valor; feature sem assinatura viva não conta; `purchasedFeatures` conta sem assinatura; feature com `null` → ilimitado |
| `apps/api/__tests__/entityPlanEnv.test.ts` (existente, ampliar) | unit | `ENTITY_FREE_LIMIT` vazia → ausente; `entityFreeLimit()` com `"3"`, `"0"`, `"abc"`, `"-1"`, `"2.5"` |
| `apps/api/__tests__/entitiesRoutePlanLimit.test.ts` | rota, `vi.mock` do repositório e do guard | sem teto chama `create` e nunca o método com limite; com teto e repositório devolvendo `null` → 403 `PLAN_LIMIT_REACHED`; com vaga → 201; gate de recurso negado responde `PLAN_FEATURE_REQUIRED` sem chegar ao teto |
| `apps/api/__tests__/entitiesRouteRestore.test.ts` (existente, ampliar) | rota | restore com teto: `limit-reached` → 403, `not-found` → 404, `restored` → 200; sem teto, caminho atual |
| `apps/api/__tests__/entitiesUsageRoute.test.ts` | rota | sem teto → `{ limit: null, used: null }` e o repositório não é chamado; com teto → `{ limit, used }` |
| `apps/api/__tests__/entityPlanLimit.emulator.test.ts` | **emulador** | duas `createInOrganizationWithinLimit` simultâneas com uma vaga: uma cria, a outra volta `null`, e a contagem final é igual ao teto; o mesmo para criar × restaurar. Prova a serialização da transação, que o mock do repositório não prova. Também prova que três igualdades + `count()` dentro de transação rodam sem índice composto |
| `apps/app/__tests__/entitiesListUsage.test.tsx` | componente (jsdom) | sem teto não renderiza o texto; abaixo do teto renderiza "2 de 3"; no teto renderiza o convite `limitReached` e o `AddButton` desabilitado |

Gate do CI: `pnpm turbo run lint typecheck test test:emulator`. O teste de emulador exige JDK 21.

## 8. O que o `/test` vai percorrer

Pré-requisito do estado observável: cobrança **ligada** no ambiente local (chaves Stripe de teste + `NEXT_PUBLIC_APP_URL`
na API, modo `subscription`) e `ENTITY_FREE_LIMIT="3"` na `apps/api`. Sem chave de teste da Stripe, os fluxos 1 a 3
ficam 🔒 e só o fluxo 4 é observável.

| # | Fluxo | Como produzir | Esperado |
|---|-------|---------------|----------|
| 1 | Lista abaixo do teto | conta sem assinatura com 2 entidades | descrição "2 de 3 entidades no seu plano", botão "Adicionar" ativo |
| 2 | Quarta criação | criar a terceira; ver a lista; abrir `/entities/create` pela URL e salvar | lista em "3 de 3" com convite e botão desabilitado; a criação pela URL mostra o toast de `PLAN_LIMIT_REACHED` traduzido |
| 3 | Depois de assinar | assinar com o cartão `4242…`, voltar à lista | indicador some (`subscribed: null`), criação passa |
| 4 | Modo degradado | `ENTITY_FREE_LIMIT` vazia **ou** cobrança desligada | lista e criação idênticas às de hoje; `GET /entities/usage` responde `{ limit: null, used: null }` |
| 5 | Excluir e desfazer | no teto, excluir uma; desfazer pelo toast | "2 de 3" depois da exclusão; restaura e volta a "3 de 3" |
| 6 | Personificação | admin personificando a conta do fluxo 2 | vê "3 de 3" e o convite; botões de escrita desabilitados como hoje |

Combinações: light + dark, 390 px e 1440 px, pt-br/en/es (a descrição longa em es no mobile é o pior caso de
quebra). Corrida (dois cliques simultâneos) é provada pelo teste de emulador, não pelo browser.

---

# Etapa 2: blueprint

## 10.1 Contrato

```ts
// packages/sdk/src/types/payments/plan-limit.ts
export type PlanUsageDTO =
    | { limit: null; used: null }
    | { limit: number; used: number };

export const PLAN_LIMIT_REACHED = "PLAN_LIMIT_REACHED" as const;

// packages/sdk/src/types/payments/index.ts
+export * from "./plan-limit";

// packages/sdk/src/actions/entity/action.ts
+async usage(): Promise<PlanUsageDTO> {
+    const { data } = await this.client.request<Response<PlanUsageDTO>>({
+        url: "/entities/usage",
+        method: "GET",
+    });
+    return data.data;
+}
```

## 10.2 Rotas

```ts
// apps/api/app/(routes)/entities/usage/route.ts
export const GET = requireOrganizationApi(async (_req, ctx) => {
    const limit = resolvePlanLimit(ctx.subjectProfile, "entity");
    if (limit === null) {
        return Response.json({ data: { limit: null, used: null } });
    }
    const used = await entityRepository.countActiveInOrganization(
        ctx.organization.organizationId
    );
    return Response.json({ data: { limit, used } });
});
```

```diff
 // apps/api/app/(routes)/entities/route.ts (POST)
-        const created = await entityRepository.create({ ...record });
+        const record = { organizationId: ctx.organization.organizationId, userId: ctx.subjectProfile.id, ... };
+        const limit = resolvePlanLimit(ctx.subjectProfile, "entity");
+        const created =
+            limit === null
+                ? await entityRepository.create(record)
+                : await entityRepository.createInOrganizationWithinLimit(record, limit);
+        if (!created) {
+            return Response.json(
+                { error: { code: PLAN_LIMIT_REACHED } },
+                { status: HTTP_STATUS.FORBIDDEN }
+            );
+        }
```

```diff
 // apps/api/app/(routes)/entities/[id]/restore/route.ts
+        const limit = resolvePlanLimit(ctx.subjectProfile, "entity");
-        if (existing.deletedAt !== null && !(await entityRepository.restore(id))) {
-            return notFound();
-        }
+        if (existing.deletedAt !== null) {
+            const outcome = limit === null
+                ? ((await entityRepository.restore(id)) ? "restored" : "not-found")
+                : await entityRepository.restoreInOrganizationWithinLimit(id, ctx.organization.organizationId, limit);
+            if (outcome === "not-found") return notFound();
+            if (outcome === "limit-reached") return limitReached();
+        }
```

Exemplos:

```http
GET /entities/usage            -> 200 { "data": { "limit": 3, "used": 2 } }
GET /entities/usage (sem teto) -> 200 { "data": { "limit": null, "used": null } }
POST /entities  { "name": "Loja 4", "type": "customer", ... }
                               -> 403 { "error": { "code": "PLAN_LIMIT_REACHED" } }
```

## 10.3 Persistência

Documento de `entity`: inalterado. Métodos novos descritos em 4.3. Esqueleto do base:

```ts
protected async createWithinLimit(scope: Query, limit: number, data: CreateRequest<DTO>): Promise<DTO | null> {
    const ref = this.db.collection(this.table).doc();
    const stamped = this.stampNew(data);
    const created = await this.db.runTransaction(async (tx) => {
        const counted = await tx.get(scope.count());
        if (counted.data().count >= limit) {
            return false;
        }
        tx.create(ref, stamped);
        return true;
    });
    return created ? this.toCreatedDTO(ref.id, stamped) : null;
}
```

`stampNew` e `toCreatedDTO` saem do corpo atual de `create` (linhas 177-201), que passa a usá-los sem mudar o
resultado.

## 10.4 Front: árvore de arquivos

```
apps/app/shared/lib/queryKeys.ts                         (+ entities.usage)
apps/app/shared/components/ui/PlanGate.tsx               (exporta PlanGateInvite, variante limitReached)
apps/app/app/[locale]/(authenticated)/(common)/(pages)/entities/
  (hooks)/useEntityUsage.tsx                             (novo)
  (hooks)/useEntityCrud.tsx                              (+ invalidação de usage em create/delete/restore)
  (pages)/(home)/page.tsx                                (+ prefetch do uso)
  (pages)/(home)/EntitiesListClient.tsx                  (descrição, AddButton desabilitado, convite)
```

```diff
 // EntitiesListClient.tsx
+    const { data: usage } = useEntityUsage();
+    const atLimit = usage?.limit != null && usage.used >= usage.limit;
+    const usageText = usage?.limit != null
+        ? entitiesList.usage.replace("{used}", String(usage.used)).replace("{limit}", String(usage.limit))
+        : undefined;
     <PageHeader
-        actions={<AddButton disabled={isImpersonating} ... />}
+        actions={<AddButton disabled={isImpersonating || atLimit} ... />}
+        description={usageText ? <span className="tabular-nums">{usageText}</span> : undefined}
     />
     <div className="flex w-full flex-col gap-6">
         <ImpersonationReadOnlyNotice />
+        {atLimit ? <PlanGateInvite denial={PLAN_LIMIT_REACHED} /> : null}
         <Table ... />
```

Formulário: sem campos novos.

## 10.5 Documentação

`docs/PAYMENTS.md`:

- seção nova "Limites por plano", depois de "Acesso por plano": onde declarar (`planLimits()`), a regra das camadas
  (tabela do 4.1), o exemplo de fork, a ordem com o gate de recurso (gate primeiro, teto depois), o escopo da contagem
  (organização, plano de quem cria), rebaixamento (não apaga nem esconde), restaurar conta como criar, a corrida
  coberta por transação, custo de uma agregação por criação e o gatilho para contador materializado, e a demonstração
  `ENTITY_FREE_LIMIT`;
- linha "Acesso por plano" da tabela de peças ganha `plan-limits.ts`;
- "Fora do corte" (linha 525+): "cotas, metering e créditos" vira "cotas por período, metering e créditos".

`apps/api/.env.example`: `ENTITY_FREE_LIMIT=""` com uma linha de comentário, junto de `NEXT_PUBLIC_ENTITY_REQUIRED_FEATURE`
(linha 133).

`docs/PRE-PRODUCTION.md`: item opcional ao lado do de `NEXT_PUBLIC_ENTITY_REQUIRED_FEATURE` (linha 648), dizendo que
`ENTITY_FREE_LIMIT` é só demonstração e que o fork declara os próprios tetos no código.

## 10.6 Ordem de implementação e commits

1. `feat(sdk): add plan usage type and entity usage action`
2. `feat(api): add plan limit map and resolver` (`plan-limits.ts`, export de `PlanHolder`, `planLimits.test.ts`)
3. `feat(api): create and restore within a counted limit in a transaction` (base + entity repository, teste de emulador)
4. `feat(api): enforce entity plan limit and expose usage` (rotas, env, `entity-plan.ts`, `.env.example`, testes de rota e env)
5. `feat(app): show entity usage against the plan limit` (queryKeys, hook, lista, `PlanGate`, teste)
6. `feat(internationalization): add plan limit copy and PLAN_LIMIT_REACHED`
7. `docs: explain plan limits in PAYMENTS and PRE-PRODUCTION`
8. `docs(features): plan-usage-limits`

## 10.7 Env e o que o fork configura

| Variável | App | Obrigatória | Efeito |
|----------|-----|-------------|--------|
| `ENTITY_FREE_LIMIT` | `apps/api` | não | número inteiro ≥ 0 liga o teto do gratuito para `entity`; assinatura viva remove o teto. Vazia: sem teto |

O fork que quer freemium de verdade edita `planLimits()` em `apps/api/(shared)/lib/plan-limits.ts` e cadastra na
Stripe os recursos cujas `lookup_key` usar em `features`. Nada de infra nova: sem índice, sem rules, sem webhook.

---

# Perguntas em aberto

Todas foram decididas pela escada do `/cycle`. Ficam registradas para revisão.

1. **De quem é o plano e o que se conta, numa organização com membros?**
   Opções: (a) conta os registros da organização e usa o plano de quem cria; (b) conta só o que a pessoa criou
   (`userId`) na organização, com o plano dela; (c) usa o plano do dono da organização.
   **Adotada: (a).** É o mesmo universo que a lista mostra ("2 de 3" bate com a tabela) e o mesmo dono de plano que o
   gate de recurso já usa. (b) cria uma conta que a tela não mostra e complica o restore de registro alheio; (c) é
   "cobrança por organização", fora do corte em `PAYMENTS.md`. Efeito colateral a conhecer: com membros ligados, um
   membro gratuito numa organização cujo dono assina pode ser barrado pela contagem da organização. Num fork B2C (o
   padrão) as três opções dão o mesmo resultado.

2. **Camada `subscribed` além de `free` e `features`.**
   A spec fala em teto "para o gratuito e para cada recurso de plano da Stripe". **Adotada:** acrescentar `subscribed`
   (qualquer assinatura viva) como camada opcional. Sem ela, o sinal de pronto "depois de assinar, a mesma criação
   passa" só funciona com um recurso cadastrado na Stripe, e a demonstração deixaria de rodar com uma conta Stripe
   crua. Descartada: só `free` + `features`.

3. **Variável da demonstração.**
   **Adotada:** `ENTITY_FREE_LIMIT`, só na `apps/api`, número do gratuito; assinatura remove o teto. Descartadas: uma
   variável com o mapa inteiro serializado (a spec decidiu que o mapa é código) e uma `NEXT_PUBLIC_` espelhada na app
   (a app lê o teto da rota de uso, então não precisa).

4. **Restaurar conta como criar?**
   A spec fala só em criação. **Adotada:** sim. Sem isso, o teto se contorna com criar, excluir, criar e restaurar.
   Custo: uma transação no restore, só quando há teto.

5. **Bloquear `/entities/create` antes de a pessoa preencher o formulário?**
   **Adotada:** não. A lista desabilita "Adicionar" e mostra o convite; a URL direta recebe a recusa traduzida no
   toast. Descartado: envolver o formulário num gate de uso (mais um hook e um estado de carregamento na tela de
   criação), que cabe numa iteração seguinte se o QA achar o caminho da URL relevante.

6. **Onde o uso chega à app.**
   **Adotada:** rota nova `GET /entities/usage`. Descartadas: um campo em `GET /entities/summary` (faz cinco contagens e
   serve outra tela) e um campo na resposta paginada da lista (mudaria o `PageDTO` compartilhado).

7. **Proteção contra corrida por agregação na transação.**
   **Adotada:** `tx.get(scope.count())`, provada no emulador. Plano B registrado em 2.1 (`tx.get(scope.select())`,
   como os convites) se o emulador mostrar que não serializa. Descartado: documento-contador materializado, que exige
   incrementar e decrementar em criar, excluir, restaurar e expurgar, e entraria no pipeline de exclusão de conta.
