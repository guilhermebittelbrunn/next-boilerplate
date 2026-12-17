# Plano: créditos por uso (`usage-credits`)

Spec de origem: [`specs/features/usage-credits.md`](../spec.md) (`approved`, triagem de
2026-12-04, esforço G). O problema, a evidência de mercado, o corte e as decisões da triagem (saldo da pessoa, recusa
`402`, saldo negativo após estorno) vêm dela e não são rediscutidos aqui. Este plano trata do como.

Rodada autônoma (`/cycle`). As decisões que a spec deixou abertas foram resolvidas pela escada spec → padrão do repo →
menor raio de impacto e estão em "Perguntas em aberto", com a opção adotada e a descartada.

---

# Etapa 1: análise

## 1. Contexto

**Resumo.** Um produto avulso da Stripe com `credits` na metadata vira pacote de créditos. A pessoa compra quantas
vezes quiser pela aba de cobrança; o pagamento confirmado soma os créditos a um saldo no Firestore na mesma transação
que já grava a compra. A API ganha uma operação de débito que, numa transação, confere o saldo, debita e grava o
lançamento no extrato, ou recusa com `402 CREDITS_INSUFFICIENT` sem executar a ação. A criação de `entity` demonstra o
débito quando `ENTITY_CREDIT_COST` está preenchida. A conta mostra saldo, pacotes à venda e extrato.

**Objetivos (o corte da spec, item a item):**

| Item do corte | Onde é entregue |
|---------------|-----------------|
| Produto avulso marcado como pacote aparece como "comprar créditos", compra repetível, crédito somado uma vez só | `product.metadata.credits` lido em `toOneTimeProductDTO`; `toPurchaseAccess` deixa pacote fora de `productIds`; crédito aplicado dentro de `purchaseRepository.applyTransition` |
| Conta mostra saldo e extrato, mais recente primeiro | `GET /payments/credits` + `GET /payments/credits/entries` (paginado, `createdAt desc`); `AccountCreditsSection` |
| Operação de débito na API, na mesma transação, com recusa traduzida | `creditRepository.debit` + `chargeCredits` em `(shared)/lib/credits.ts`; `CREDITS_INSUFFICIENT` 402 em `apiErrors` |
| `entity` demonstra o débito por variável opcional | `ENTITY_CREDIT_COST` na `apps/api`; vazia, nada muda |
| Estorno total tira os créditos do pacote, saldo pode ficar negativo | ramo `paid → refunded` de `applyTransition` lança `-credits` |
| Saldo e extrato na exportação e apagados na exclusão | `buildAccountDataExport` ganha `credits`; `eraseData` ganha o passo `credits` |

**Fora de escopo** (da spec, mantido): créditos mensais da assinatura e recarga na renovação, expiração, crédito
promocional concedido pelo admin, saldo por organização, Stripe Meters, quantidade escolhida no checkout.

Também fica fora, por decisão deste plano:

- mostrar o custo em créditos na tela de criação de `entity`. A recusa chega pelo toast traduzido, como o
  `PLAN_LIMIT_REACHED` já faz (pergunta 6);
- débito em `POST /entities/[id]/restore`. Restaurar não é uso novo (pergunta 7);
- categoria própria `credits` no evento `begin_checkout` do GA. O pacote sai como `one_time`, que é o que ele é na
  Stripe (pergunta 9);
- devolução de crédito por estorno parcial: continua só registrado, como em `one-time-purchase` (spec, "Riscos").

**Apps impactados:** `packages/sdk` (tipos + 2 actions), `packages/shared` (uma constante de status HTTP),
`apps/api` (lib e repositório novos, compra, webhook via repositório de compra, `entity`, conta, env),
`apps/app` (seção nova na aba de cobrança, hooks, chaves de query), `packages/internationalization` (textos da seção e
`apiErrors`), `firestore.indexes.json`, `docs/PAYMENTS.md`, `docs/PRE-PRODUCTION.md`. `apps/web`: nenhum.

**Área do painel:** comum (`(common)`), aba de cobrança da conta. Admin personificando lê saldo e extrato do sujeito e
não compra nem debita (seção 6).

**Modo de produto:** só `subscription` com Stripe configurada (`isBillingEnabled()`,
`apps/api/(shared)/lib/billing.ts:28-34`). No `simple` ou sem chaves: a seção não é montada (o painel de cobrança já
some com `billingEnabled` falso, `AccountBillingPanel.tsx:418-420`), o débito de `entity` não é cobrado e as rotas de
leitura respondem normalmente com saldo 0 e extrato vazio.

**Depende de plano:** não. Assinatura não dá nem tira crédito no MVP.

**Genérico × específico:** mecanismo genérico (saldo, extrato, débito, crédito por compra). O custo de cada ação é do
fork e mora na rota dele; o core só demonstra em `entity`.

### 1.1 Fontes

Spec, `.claude/cycle-policy.md`, `docs/feature-analysis-guide.md`, `docs/PAYMENTS.md` ("Compra avulsa" 421-454,
"Métricas do funil" 589-660, "Fora do corte" 662-677) e o código citado abaixo. Os links externos da spec (Stripe
billing credits, guia da Makerkit, transações do Firestore) já foram resumidos na nota
`specs/reference/research/portfolio-validation-and-monetization.md`; não foram relidos. Referências não lidas:
nenhuma.

### 1.2 Estado do working tree

A rodada já tem `prelaunch-waitlist`, `kickoff-*`, `plan-usage-limits`, `conversion-funnel-metrics` e
`lifecycle-emails` não commitadas. Arquivos que este plano também toca e que já estão modificados:

| Arquivo | O que já mudou na rodada | O que este plano acrescenta |
|---------|--------------------------|-----------------------------|
| `apps/api/app/(routes)/entities/route.ts` | `resolvePlanLimit` + `createInOrganizationWithinLimit` (linhas 96-110) | débito antes da criação, estorno do débito se a criação não acontecer |
| `apps/api/(shared)/lib/entity-plan.ts` | `entityFreeLimit()` | `entityCreditCost()` |
| `apps/api/env.ts`, `apps/api/.env.example` | `ENTITY_FREE_LIMIT`, waitlist, lifecycle | `ENTITY_CREDIT_COST` |
| `apps/api/(shared)/repositories/purchase.repository.ts` | `countPaidBetween` (funil) | leitura do saldo na transação e lançamento de crédito/estorno |
| `apps/api/(shared)/lib/account-erasure.ts`, `account-export.ts` | passos da rodada | passo e bloco `credits` |
| `packages/internationalization/translations/packages/shared/utils.ts` | códigos da waitlist e `PLAN_LIMIT_REACHED` | `CREDITS_INSUFFICIENT` |
| `apps/app/shared/lib/queryKeys.ts` | chaves da waitlist e uso | `payments.credits()`, `payments.creditEntries()` |
| `docs/PAYMENTS.md` | "Limites por plano", "Métricas do funil" | seção "Créditos por uso" e ajuste de "Fora do corte" |

Tudo aqui é acréscimo em pontos diferentes. O `/develop` edita com `Edit` localizado, sem reescrever arquivo.
`packages/sdk/src/client/index.ts` (listado em `contends_on`) **não muda**: as actions novas entram em
`PaymentsActions`, que o `Client` já expõe. O webhook (`webhooks/payments/route.ts`) também não muda: os eventos que
importam (`checkout.session.completed`, `async_payment_*`, `charge.refunded`) já chegam a
`purchaseRepository.applyTransition` (`billing-sync.ts:169-213`, `route.ts:34-67`).

## 2. Dados (Firestore)

### 2.1 Coleções novas

**`creditBalance/{profileId}`**: um documento por pessoa, criado no primeiro lançamento.

| Campo | Tipo | Default | Por quê |
|-------|------|---------|---------|
| `userId` | `string` | id do perfil | redundante com o id do documento, facilita o expurgo por consulta e a leitura no console |
| `balance` | `number` (inteiro) | ausência do documento = 0 | saldo corrente; pode ficar negativo só por estorno |
| `updatedAt` | `Timestamp` | instante do último lançamento | auditoria |

**`creditEntry/{entryId}`**: um documento por lançamento, imutável (exceto `reversedAt` no débito).

| Campo | Tipo | Valores | Por quê |
|-------|------|---------|---------|
| `userId` | `string` | id do perfil | dono; filtro do extrato e do expurgo |
| `kind` | `string` | `purchase` · `debit` · `reversal` · `refund` | o que aconteceu |
| `amount` | `number` | positivo em `purchase`/`reversal`, negativo em `debit`/`refund` | o extrato soma direto |
| `balanceAfter` | `number` | saldo logo depois | o extrato mostra a coluna sem recalcular |
| `reason` | `string \| null` | chave estável da ação (`entityCreate`), `null` em compra/estorno | rótulo traduzido no app |
| `purchaseId` | `string \| null` | id da sessão de checkout em `purchase`/`refund` | liga o lançamento ao recibo |
| `reversedAt` | `Timestamp \| null` | só em `debit` devolvido | idempotência da devolução |
| `createdAt` | `Timestamp` | instante do lançamento | ordenação do extrato |

**Ids determinísticos** onde há risco de repetição: `purchase_<sessionId>`, `refund_<sessionId>`,
`reversal_<debitEntryId>`. Débito usa id automático (cada chamada é uso novo).

**Campo novo em `purchase/{sessionId}`:** `credits: number | null`, congelado da metadata da sessão. É o que o estorno
lê para saber quanto tirar, sem consultar a Stripe.

**Ownership:** `userId` = `ctx.subjectProfile.id`, como `purchase` (`purchase.repository.ts:92-94`). Não há
`organizationId`: o saldo é da pessoa (decisão da triagem).

**Soft delete:** não se aplica. Extrato é histórico contábil; só some na exclusão da conta (expurgo físico, como
`purchase`).

### 2.2 Consultas

| Consulta | Forma | Índice |
|----------|-------|--------|
| Saldo | `doc(creditBalance/<id>).get()` | nenhum |
| Extrato paginado | `where userId == x` + `orderBy createdAt desc, __name__ desc` via `BaseRepository.paginate` (`base.repository.ts:100-140`) | **composto novo** `creditEntry (userId ASC, createdAt DESC)`; o `__name__ desc` segue a mesma direção e não precisa de campo extra, como no índice de `entity` (`firestore.indexes.json:3-11`) |
| Exportação | `where userId == x limit(EXPORT_MAX_RECORDS + 1)` e ordenação em memória, igual a `purchase.listByUserId` (`purchase.repository.ts:212-231`) | nenhum (igualdade simples) |
| Expurgo | `purgeAll(where userId == x)` (`base.repository.ts:340`) | nenhum |

Sem o índice composto implantado, `GET /payments/credits/entries` responde `503 PAGINATION_INDEX_MISSING`, como a lista
de `entity` e a atividade da conta (`account/activity/route.ts:57-62`). Isso é o modo degradado do extrato e vai para o
`PRE-PRODUCTION.md`. O emulador não exige índice, então os testes locais passam sem ele.

**Limite do `BaseRepository`:** o débito disputa um único documento por pessoa. A spec aceita a latência sob rajada
("Riscos e trade-offs"); o Firestore sustenta cerca de uma escrita por segundo por documento de forma contínua, e a
transação do Admin SDK tenta de novo sozinha em contenção. Acima disso o fork precisa fatiar o saldo, o que fica fora.

### 2.3 Dados existentes

Nenhum backfill. Compras antigas não têm `credits` e são lidas como `null` (produto comum). Quem nunca comprou não tem
documento de saldo e lê 0.

### 2.4 Garantia de atomicidade e idempotência

**Débito** (`creditRepository.debit`):

```
runTransaction(tx):
  snap = tx.get(creditBalance/<userId>)
  balance = snap.data()?.balance ?? 0
  if balance < amount -> { ok: false, balance }
  tx.set(balanceRef, { userId, balance: balance - amount, updatedAt }, { merge: true })
  tx.create(creditEntry/<auto>, { kind: "debit", amount: -amount, balanceAfter, reason, ... })
  -> { ok: true, entryId, balance: balance - amount }
```

Duas requisições simultâneas leem o mesmo documento; a segunda a commitar falha na verificação, é refeita pelo SDK e
encontra o saldo já debitado. O saldo nunca fica negativo por débito porque a comparação acontece dentro da transação.
É afirmação sobre a infra, então tem teste de emulador (seção 7). Precedente do mesmo desenho:
`organizationInvitation.issue` e `email-verification-code.repository.ts:83-118`.

**Devolução do débito** (`creditRepository.reverseDebit(entryId)`): transação lê o lançamento e o saldo; se o
lançamento não existe, não é `debit` ou já tem `reversedAt`, não faz nada; senão soma de volta, grava
`reversal_<entryId>` e marca `reversedAt`. Chamar duas vezes devolve uma vez.

**Crédito por compra e estorno**: dentro da transação que já existe em `purchaseRepository.applyTransition`
(`purchase.repository.ts:96-156`). A idempotência vem da máquina de estados da compra (`decidePurchaseWrite`,
`purchase-state.ts:112-133`), que já é lida e escrita na mesma transação:

| `stored.status` → `nextStatus` | Lançamento |
|--------------------------------|------------|
| ausente/`pending` → `paid` | `+credits`, `purchase_<sessionId>` |
| `paid` → `paid` | nenhum (`skip duplicate`) |
| `paid` → `refunded` | `-credits`, `refund_<sessionId>`, saldo pode ficar negativo |
| ausente/`pending` → `refunded` (estorno antes do pagamento, marcador `purchaseRefund`) | nenhum: nunca houve crédito |
| `refunded`/`failed` → qualquer | nenhum (`skip terminal`) |

Isso cobre os três caminhos que chamam `applyTransition` para a mesma sessão: o webhook, a reentrega do webhook (já
barrada por `event.id` em `paymentEventRepository.wasProcessed`, `route.ts:278`) e a confirmação na volta do checkout
(`syncCheckoutSession`, `billing-sync.ts:368-389`), que usa outro `dedupeKey` e por isso precisa desta segunda barreira.
Duas chegadas simultâneas leem o mesmo `purchaseRef` dentro da transação; a segunda vê `paid` e pula.

O `creditBalance` entra no `Promise.all` de leituras da transação (o Firestore exige todas as leituras antes da
primeira escrita, comentário em `purchase.repository.ts:106-108`).

## 3. Contrato (`@repo/sdk`)

Arquivo novo `packages/sdk/src/types/payments/credits.ts`, exportado pelo barril `types/payments/index.ts`:

```ts
export const CREDIT_ENTRY_KINDS = ["purchase", "debit", "reversal", "refund"] as const;
export type CreditEntryKind = (typeof CREDIT_ENTRY_KINDS)[number];

export type CreditBalanceDTO = {
    /** Whole credits. Negative only after a refund of credits already spent. */
    balance: number;
};

export type CreditEntryDTO = {
    id: string;
    kind: CreditEntryKind;
    /** Signed: positive adds to the balance, negative takes from it. */
    amount: number;
    balanceAfter: number;
    /** Stable key of the action that spent the credits; `null` outside debits and reversals. */
    reason: string | null;
    /** Checkout session of the pack, on purchase and refund entries. */
    purchaseId: string | null;
    createdAt: string;
};

export const CREDITS_INSUFFICIENT = "CREDITS_INSUFFICIENT" as const;
```

Campo novo em `OneTimeProductDTO` (`types/payments/purchase.ts:15-26`):

```ts
/** Credits a pack adds to the balance on each purchase; `null` for a product bought once. */
credits: number | null;
```

`AccountDataExportDTO` (`types/account/account.ts:152-167`) ganha, opcional como `purchases`:

```ts
credits?: { balance: number; entries: { items: CreditEntryDTO[]; truncated: boolean } };
```

Actions novas em `PaymentsActions` (`packages/sdk/src/actions/payments/action.ts`):

```ts
async getCreditBalance(): Promise<CreditBalanceDTO>                       // GET /payments/credits
async listCreditEntries(query?: PageQuery): Promise<PageDTO<CreditEntryDTO>> // GET /payments/credits/entries
```

A compra do pacote reaproveita `createPurchase` (`POST /payments/purchases`); nenhuma action nova para isso.

**Quem quebra:** `OneTimeProductDTO.credits` é campo obrigatório novo. Consumidores que constroem o tipo à mão:
`toOneTimeProductDTO` (API) e fixtures de teste (`apps/app/__tests__/accountPurchasesSection.test.tsx`,
`apps/api/__tests__/paymentsPurchasesRoute.test.ts` e o que mais o `typecheck` apontar). A `apps/web` não usa o tipo
(a landing não mostra produto avulso, `PAYMENTS.md:428`).

## 4. API

### 4.1 Pacote na Stripe: `toOneTimeProductDTO` e checkout

- `billing-state.ts:147-177`: lê `product.metadata.credits`. Inteiro de 1 a 1 000 000 → `credits: n`. Ausente ou
  vazio → `credits: null` (produto comum). **Presente e inválido** (`"abc"`, `"0"`, `"1.5"`) → a função devolve
  `null` e o produto some do catálogo e da compra (404 `PAYMENTS_PRODUCT_NOT_FOUND`), para que um erro de digitação não
  venda um pacote como produto vitalício. Pergunta 2.
- `createPurchaseCheckoutSession` (`billing.ts:328-372`): parâmetro novo `credits: number | null`; com valor, grava
  `purchaseCredits: String(credits)` na metadata. `quantity: 1` continua (o pacote é o produto).
- `POST /payments/purchases` (`purchases/route.ts`): passa `product.credits` adiante. A recusa
  `PAYMENTS_PURCHASE_ALREADY_OWNED` (`route.ts:92-101`) deixa de valer para pacote sem mudar a rota, porque o pacote não
  entra em `purchaseAccess.productIds` (próximo item).
- `toPurchaseAccess` (`purchase-state.ts:139-164`): compra com `credits > 0` fica fora de `productIds`. As `features`
  continuam somadas (um pacote com Feature ligada no Dashboard ainda libera o recurso; o caso é raro e não vale um
  ramo).
- `readPurchaseMetadata` / `PurchaseMetadata` / `PurchaseRecord` / `toPurchaseRecord` (`purchase-state.ts:17-101`):
  `credits: number | null`, lido de `purchaseCredits` com a mesma validação.
- `toStoredPurchase` (`purchase.repository.ts:43-67`): grava `credits`.

### 4.2 Repositório novo: `apps/api/(shared)/repositories/credit.repository.ts`

```ts
const BALANCE_TABLE = "creditBalance";

class CreditRepository extends BaseRepository<CreditEntryDTO> {
    constructor() { super(db, "creditEntry", creditEntryMapper); }

    balanceRef(userId: string): DocumentReference;
    async getBalance(userId: string): Promise<number>;
    async debit(input: { userId: string; amount: number; reason: string }):
        Promise<{ ok: true; entryId: string; balance: number } | { ok: false; balance: number }>;
    async reverseDebit(entryId: string): Promise<"reversed" | "skipped">;
    listPageByUserId(userId: string, page: PageRequest): Promise<RepositoryPage<CreditEntryDTO>>; // this.paginate
    listByUserId(userId: string, limit: number): Promise<{ items: CreditEntryDTO[]; truncated: boolean }>;
    async purgeAllByUserId(userId: string): Promise<number>; // entries + balance doc

    /** Used inside another repository's transaction, after every read of it. */
    stageEntry(tx: Transaction, input: {
        userId: string; currentBalance: number; entryId: string;
        kind: CreditEntryKind; amount: number; reason: string | null; purchaseId: string | null; at: Date;
    }): void;
}
export const creditRepository = new CreditRepository();
```

Mapper novo `(shared)/mappers/credit-entry.mapper.ts` (classe `Mapper`, `normalizeFirestoreInstant` em `createdAt`),
seguindo `entity.mapper.ts`. O teste de regras (`firestoreRules.emulator.test.ts:30-54`) descobre `creditEntry` pelo
`super(db, "creditEntry"...)` e passa a sondá-la sem mudança. `creditBalance` fica coberta pela negação geral
(`firestore.rules:32-34`), que o mesmo teste já prova com a coleção `rules-probe-<id>`.

### 4.3 Operação de débito para as rotas: `apps/api/(shared)/lib/credits.ts`

```ts
export type CreditCharge = { amount: number; reason: string };

/** `null` when nothing is charged: billing off, or no cost declared. */
export function creditChargeOf(amount: number | null, reason: string): CreditCharge | null {
    return amount && isBillingEnabled() ? { amount, reason } : null;
}

export function insufficientCredits(): Response {
    return Response.json({ error: { code: CREDITS_INSUFFICIENT } }, { status: HTTP_STATUS.PAYMENT_REQUIRED });
}

/**
 * Debits before running the action and gives the credits back when it throws or answers
 * `null` (did not happen). An action that calls a paid provider runs between the two.
 */
export async function chargeCredits<T>(
    userId: string,
    charge: CreditCharge | null,
    action: () => Promise<T | null>
): Promise<{ ok: true; value: T | null } | { ok: false }> {
    if (!charge) return { ok: true, value: await action() };
    const debited = await creditRepository.debit({ userId, ...charge });
    if (!debited.ok) return { ok: false };
    try {
        const value = await action();
        if (value === null) await creditRepository.reverseDebit(debited.entryId);
        return { ok: true, value };
    } catch (error) {
        await creditRepository.reverseDebit(debited.entryId);
        throw error;
    }
}
```

Por que debitar antes e devolver depois, e não debitar dentro da mesma transação da ação: a ação de referência da
spec é uma chamada externa paga (IA), que não cabe numa transação do Firestore. O desenho "reserva, executa, devolve se
falhou" serve aos dois casos e nunca deixa gastar além do saldo. Pergunta 3.

`HTTP_STATUS.PAYMENT_REQUIRED: 402` entra em `packages/shared/utils/helpers/httpStatus.ts` (uma linha).

### 4.4 `entity` como demonstração

`entity-plan.ts`:

```ts
export function entityCreditCost(): number | null {
    const raw = env.ENTITY_CREDIT_COST;
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}
```

`env.ts`: `ENTITY_CREDIT_COST: z.string().optional()` no `server` e `process.env.ENTITY_CREDIT_COST || undefined` no
`runtimeEnv` (string vazia é ausência, política §3). `.env.example`: bloco comentado logo abaixo de
`ENTITY_FREE_LIMIT`.

Pseudo-diff de `entities/route.ts` (POST, depois de montar `record`, linha 95):

```diff
-        const limit = resolvePlanLimit(ctx.subjectProfile, "entity");
-        const created =
-            limit === null
-                ? await entityRepository.create(record)
-                : await entityRepository.createInOrganizationWithinLimit(record, limit);
-
-        if (!created) {
+        const limit = resolvePlanLimit(ctx.subjectProfile, "entity");
+        const charged = await chargeCredits(
+            ctx.subjectProfile.id,
+            creditChargeOf(entityCreditCost(), "entityCreate"),
+            () =>
+                limit === null
+                    ? entityRepository.create(record)
+                    : entityRepository.createInOrganizationWithinLimit(record, limit)
+        );
+        if (!charged.ok) {
+            return insufficientCredits();
+        }
+        const created = charged.value;
+        if (!created) {
             return Response.json({ error: { code: PLAN_LIMIT_REACHED } }, { status: HTTP_STATUS.FORBIDDEN });
         }
```

Ordem das recusas: validação → plano exigido (guard) → saldo → teto do plano. Quem bate no teto com saldo tem o débito
devolvido e recebe `403 PLAN_LIMIT_REACHED`; o extrato mostra o débito e a devolução. Pergunta 4.

### 4.5 Rotas novas

| Método e rota | Guard | Resposta |
|---------------|-------|----------|
| `GET /payments/credits` | `requireCommonPanelApi` | `200 { data: { balance } }` |
| `GET /payments/credits/entries?limit&cursor` | `requireCommonPanelApi` | `200 { data: PageDTO<CreditEntryDTO> }` |

Ambas leem só o Firestore e respondem com a cobrança desligada também (como `GET /payments/purchases`,
`purchases/route.ts:37-44`). Escopo fixo em `ctx.subjectProfile.id`; nada vem do cliente. A rota de extrato copia o
esqueleto da lista de `entity` (`entities/route.ts:21-56`: `parseListQuery`, `encodeCursor`, `PaginationCursorError` →
400 `PAGINATION_CURSOR_INVALID`, `isMissingIndexError` → 503 `PAGINATION_INDEX_MISSING`).

Exemplo:

```json
GET /payments/credits/entries?limit=20
{ "data": { "items": [
  { "id": "refund_cs_test_1", "kind": "refund", "amount": -100, "balanceAfter": -5, "reason": null, "purchaseId": "cs_test_1", "createdAt": "2026-12-17T10:02:00.000Z" },
  { "id": "Xb2…", "kind": "debit", "amount": -5, "balanceAfter": 95, "reason": "entityCreate", "purchaseId": null, "createdAt": "2026-12-17T10:01:00.000Z" },
  { "id": "purchase_cs_test_1", "kind": "purchase", "amount": 100, "balanceAfter": 100, "reason": null, "purchaseId": "cs_test_1", "createdAt": "2026-12-17T10:00:00.000Z" }
], "nextCursor": null } }
```

### 4.6 Conta: exportação e exclusão

- `account-export.ts:142-200`: `Promise.all` ganha `creditRepository.getBalance` e `creditRepository.listByUserId(id,
  EXPORT_MAX_RECORDS)`; o retorno ganha `credits` quando há saldo diferente de 0 ou algum lançamento (mesma regra de
  `purchases`, linha 199).
- `account-erasure.ts`: `ErasureStepName` ganha `"credits"`; `STEPS_AFTER_BILLING` e `eraseData` ganham o passo logo
  depois de `"purchases"`, chamando `creditRepository.purgeAllByUserId`.

### 4.7 Erros

| `error.code` | Status | Quando | Novo? |
|--------------|--------|--------|-------|
| `CREDITS_INSUFFICIENT` | 402 | saldo menor que o custo, inclusive saldo negativo | sim |
| `PLAN_LIMIT_REACHED` | 403 | teto do plano, depois do débito devolvido | não |
| `PAYMENTS_PRODUCT_NOT_FOUND` | 404 | pacote com `credits` inválido na metadata | não |
| `PAGINATION_CURSOR_INVALID` | 400 | cursor do extrato inválido | não |
| `PAGINATION_INDEX_MISSING` | 503 | índice do extrato não implantado | não |
| `PAYMENTS_NOT_CONFIGURED` | 503 | compra com cobrança desligada | não |

`CREDITS_INSUFFICIENT` entra em `apiErrors` nos três idiomas (`translations/packages/shared/utils.ts`, perto de
`PLAN_LIMIT_REACHED`, linhas 120/358/598).

### 4.8 Modo degradado

| Situação | Comportamento |
|----------|---------------|
| Sem Stripe ou modo `simple` | app e API sobem; `creditChargeOf` devolve `null` e `entity` cria sem débito; `GET /payments/credits*` respondem 200; a seção não aparece porque o painel de cobrança não é montado |
| Stripe sem nenhum pacote | seção mostra saldo e extrato só se houver saldo ou lançamento; senão não é montada |
| `ENTITY_CREDIT_COST` vazia ou inválida | `entity` igual a hoje |
| Índice do extrato ausente | extrato 503 `PAGINATION_INDEX_MISSING`, a seção mostra o estado de erro com "tentar de novo"; o saldo continua aparecendo |
| Falha do Firestore no débito | exceção sobe como hoje (500 genérico do handler), nenhuma ação executada |

## 5. Front (`apps/app`)

### 5.1 Rotas e renderização

Nenhuma rota nova. Tudo dentro da aba de cobrança da conta, componentes client como o resto da aba.

### 5.2 Dados

`queryKeys.ts` (bloco `payments`, linhas 87-95):

```ts
credits: () => [...queryKeys.payments.all, "credits"] as const,
creditEntries: () => [...queryKeys.payments.all, "credits", "entries"] as const,
```

Hooks novos em `account/(hooks)/`:

- `useFindCreditBalance.tsx`: `fetchCreditBalance` + `useAuthorizedQuery` (padrão de `useListPurchases.tsx`).
- `useListCreditEntries.tsx`: `fetchCreditEntryList` + `useAuthorizedInfiniteQuery`, cópia do
  `useListAccountActivity.tsx` com `CREDIT_ENTRIES_PAGE_SIZE` em `shared/lib/pagination.ts`.

Invalidações: `usePurchaseConfirmation.tsx` (polling da volta) e `useConfirmCheckoutSession.tsx:53-56` passam a
invalidar `queryKeys.payments.credits()` (o prefixo cobre o extrato). A mutação de criação de `entity` invalida
`payments.credits()` no sucesso, para o saldo não ficar velho na volta à conta.

### 5.3 Componentes

| Arquivo | Novo? | O quê |
|---------|-------|-------|
| `account/(components)/AccountCreditsSection.tsx` | **novo** | título, saldo em destaque, grade de pacotes, extrato |
| `account/(components)/BillingProductCard.tsx` | alterado | com `product.credits`, mostra "N créditos" no lugar de `oneTimeLabel`, botão "Comprar créditos", nunca `owned` |
| `account/(components)/AccountPurchasesSection.tsx` | alterado | a grade filtra `product.credits === null`; o histórico de compras continua mostrando os pacotes comprados (é o recibo) |
| `account/(components)/AccountBillingPanel.tsx` | alterado | monta `AccountCreditsSection` antes de `AccountPurchasesSection` (linhas 418-427), com o mesmo `disabled` |

`AccountCreditsSection`:

- Recebe `disabled`. Lê catálogo (`useListOneTimeProducts`, já em cache), saldo e extrato; usa o mesmo
  `purchaseMutation` de `usePaymentsMutations`.
- Não monta quando não há pacote à venda, saldo é 0 e o extrato está vazio (mesma regra de "aba igual a antes" de
  `AccountPurchasesSection.tsx:157-160`).
- Saldo: número grande, `tabular-nums`, com o rótulo "Saldo de créditos". Negativo aparece em `text-destructive` com a
  frase "Compre um pacote para voltar a usar".
- Extrato: `Table` com colunas data, descrição (tipo traduzido + motivo traduzido, com fallback para "Uso" quando o
  motivo não tem chave), créditos (com sinal, `tabular-nums`, alinhado à direita) e saldo depois; `hasMore`/
  `onLoadMore` como `AccountActivityPanel.tsx:103-107`; erro com `LoadErrorState`.
- Estados: carregando (o padrão da aba, sem montar até ter dados, como a seção de compras), vazio (sem lançamento:
  linha "Nenhuma movimentação ainda" dentro da tabela), erro de saldo e erro de extrato separados.

### 5.4 Direção visual

Superfície de **operar**: a pessoa confere quanto tem e compra mais. O elemento que vence a tela é o saldo. A seção
herda a linguagem da aba de cobrança (cards de `BillingPlanCard`/`BillingProductCard`, `Table` do design system), sem
cor nova: um acento só (`--primary`) no botão de compra, `text-destructive` só no saldo negativo, conforme
`docs/DESIGN.md`. Nada anima além do que `Button`/`Table` já fazem; o saldo não conta de 0 até o valor (seria
animação em dado de leitura recorrente). Componente novo: `AccountCreditsSection` passa pela `hallmark`, escopo de
componente, no `/develop`. O `/test` audita a aba de cobrança com `/impeccable audit`.

As skills de design de UI nova (`brainstorming`, `frontend-design`, `ui-ux-pro-max`, `design-taste-frontend-v1`,
`find-animation-opportunities`) não foram rodadas nesta análise: a seção estende uma aba existente com componentes que
já existem, e a única decisão de forma (saldo em destaque acima dos pacotes, extrato embaixo) segue o padrão de
carteira pré-paga que a própria spec descreve. Nenhuma biblioteca nova (`pick-ui-library` não se aplica); toasts
continuam por `useAlert()`.

## 6. Autorização e segurança

- Toda rota nova usa `requireCommonPanelApi`; escopo em `ctx.subjectProfile.id`, nunca em parâmetro do cliente.
- Crédito só nasce na transação de `applyTransition`, a partir da metadata assinada que a rota de compra congelou no
  servidor (`purchaseCredits`). O cliente nunca envia quantidade.
- **Personificação:** o admin lê saldo e extrato do sujeito (guard de leitura). Comprar já é recusado na UI
  (`canConfirm`/`actionsDisabled`, `AccountBillingPanel.tsx:441-480`) e a escrita de `entity` é recusada antes do
  débito pelo guard de organização em modo leitura (`(guards)/plan.ts:26-28`, teste
  `entitiesRouteImpersonation.test.ts`). Nenhum débito acontece em nome de outra pessoa.
- `firestore.rules` sem mudança: negação geral, coberta pelo teste de regras.
- Metadata de produto é configurada por quem tem acesso ao Dashboard; valor absurdo é cortado em 1 000 000.

## 7. Testes

| Teste | Nível | O que prova |
|-------|-------|-------------|
| `purchaseState.test.ts` (estender) | unitário | `readPurchaseMetadata` lê `purchaseCredits` válido, ignora inválido; `toPurchaseAccess` deixa pacote fora de `productIds` |
| `billingState` (estender o teste de `toOneTimeProductDTO`) | unitário | `credits` válido, ausente, inválido → produto some |
| `credits.test.ts` (novo) | unitário com `vi.mock` do repositório | `chargeCredits`: sem cobrança executa direto; saldo insuficiente não executa; ação `null` devolve; ação que lança devolve e relança; `creditChargeOf` com cobrança desligada devolve `null` |
| `entitiesRouteCredits.test.ts` (novo) | rota com `vi.mock` de repositórios e guard | 402 `CREDITS_INSUFFICIENT` sem criar; criação com débito; teto do plano devolve o débito e responde 403; `ENTITY_CREDIT_COST` vazia não debita |
| `paymentsCreditsRoute.test.ts` (novo) | rota | saldo 0 sem documento; extrato paginado; cursor inválido 400; índice ausente 503; escopo no sujeito sob personificação |
| `paymentsPurchasesRoute.test.ts` (estender) | rota | pacote comprado de novo não recebe 409; `purchaseCredits` vai para a sessão |
| `accountExportRoute.test.ts`, `accountErasure.test.ts` (estender) | unitário | bloco `credits` e passo `credits` |
| `creditTransactions.emulator.test.ts` (novo) | **emulador** | duas chamadas simultâneas de `debit` com saldo para uma: uma passa, outra recusa, saldo final ≥ 0; `reverseDebit` duas vezes devolve uma vez. Prova a serialização da transação, que o mock não prova |
| `purchaseTransactions.emulator.test.ts` (estender) | **emulador** | `applyTransition(paid)` concorrente duas vezes para a mesma sessão de pacote soma uma vez; `paid → refunded` com créditos gastos deixa saldo negativo e lança `refund_*`; estorno antes do pagamento não credita |
| `accountCreditsSection.test.tsx` (novo, `apps/app`) | componente | não monta sem pacote/saldo/lançamento; mostra saldo negativo; compra chama `createPurchase` com o `priceId` |
| `accountPurchasesSection.test.tsx` (ajustar) | componente | pacote não aparece na grade de compras únicas |
| paridade de i18n | existente | chaves novas nos três idiomas |

## 8. O que o `/test` vai percorrer

Pré-requisito: Stripe em modo de teste com um produto avulso com metadata `credits=100` e outro sem metadata;
`ENTITY_CREDIT_COST=5`; emulador. Sem conta Stripe, os fluxos de compra ficam **não verificados** e o resto se produz
gravando `creditBalance`/`creditEntry` direto no emulador.

1. Aba de cobrança com pacote à venda e saldo 0: seção aparece, pacote com "100 créditos" e "Comprar créditos";
   produto comum continua na seção de compras únicas.
2. Comprar o pacote duas vezes (cartão `4242…`): saldo 200, extrato com duas compras, histórico de compras com duas
   linhas.
3. Criar `entity` até o saldo acabar: cada criação lança −5; com saldo 0 a criação mostra o toast traduzido de
   `CREDITS_INSUFFICIENT` e nada é criado.
4. Estorno total pelo Dashboard depois de gastar: saldo negativo em vermelho, linha de estorno no extrato, criação
   recusada.
5. Reenviar o evento de pagamento (`stripe events resend`): saldo não muda.
6. Concorrência: duas `POST /entities` simultâneas com saldo para uma (curl em paralelo): uma 201, uma 402.
7. Personificando: admin vê saldo e extrato, botão de compra desabilitado.
8. Cobrança desligada: aba sem seção; `entity` cria sem débito.
9. Exportação da conta contém `credits`; exclusão some com `creditBalance` e `creditEntry` do dono.

Temas light e dark, viewport mobile (extrato com quatro colunas precisa caber ou rolar sem quebrar o layout), três
idiomas (rótulo do motivo `entityCreate` e do tipo de lançamento).

---

# Etapa 2: blueprint

## 10.1 Árvore de arquivos

```
packages/sdk/src/types/payments/credits.ts                       (novo)
packages/sdk/src/types/payments/index.ts                         (+1 export)
packages/sdk/src/types/payments/purchase.ts                      (OneTimeProductDTO.credits)
packages/sdk/src/types/account/account.ts                        (AccountDataExportDTO.credits?)
packages/sdk/src/actions/payments/action.ts                      (getCreditBalance, listCreditEntries)
packages/shared/utils/helpers/httpStatus.ts                      (PAYMENT_REQUIRED: 402)

apps/api/(shared)/mappers/credit-entry.mapper.ts                 (novo)
apps/api/(shared)/repositories/credit.repository.ts              (novo)
apps/api/(shared)/lib/credits.ts                                 (novo)
apps/api/(shared)/lib/billing-state.ts                           (credits em toOneTimeProductDTO)
apps/api/(shared)/lib/billing.ts                                 (purchaseCredits na sessão)
apps/api/(shared)/lib/purchase-state.ts                          (metadata, record, toPurchaseAccess)
apps/api/(shared)/repositories/purchase.repository.ts            (credits gravado; lançamento na transação)
apps/api/(shared)/lib/entity-plan.ts                             (entityCreditCost)
apps/api/(shared)/lib/account-export.ts                          (bloco credits)
apps/api/(shared)/lib/account-erasure.ts                         (passo credits)
apps/api/app/(routes)/payments/purchases/route.ts                (passa credits)
apps/api/app/(routes)/payments/credits/route.ts                  (novo, GET saldo)
apps/api/app/(routes)/payments/credits/entries/route.ts          (novo, GET extrato)
apps/api/app/(routes)/entities/route.ts                          (chargeCredits)
apps/api/env.ts · apps/api/.env.example                          (ENTITY_CREDIT_COST)
firestore.indexes.json                                           (creditEntry userId+createdAt)

apps/app/shared/lib/queryKeys.ts                                 (credits, creditEntries)
apps/app/shared/lib/pagination.ts                                (CREDIT_ENTRIES_PAGE_SIZE)
apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/useFindCreditBalance.tsx   (novo)
apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/useListCreditEntries.tsx   (novo)
.../account/(hooks)/usePurchaseConfirmation.tsx · useConfirmCheckoutSession.tsx                  (invalidação)
.../account/(components)/AccountCreditsSection.tsx                                               (novo)
.../account/(components)/BillingProductCard.tsx · AccountPurchasesSection.tsx · AccountBillingPanel.tsx
.../entities/(hooks)/useEntityCrud.tsx (createEntityMutation, linha 45)                           (invalida credits)

packages/internationalization/translations/apps/app/pages/common/account.ts   (billing.credits, 3 idiomas)
packages/internationalization/translations/packages/shared/utils.ts           (CREDITS_INSUFFICIENT)

docs/PAYMENTS.md · docs/PRE-PRODUCTION.md
```

## 10.2 Pseudo-diff de `purchaseRepository.applyTransition`

```diff
+        const balanceRef = creditRepository.balanceRef(record.userId);
         return this.db.runTransaction(async (transaction) => {
-            const [purchaseSnap, userSnap, ownedSnap, markerSnap] =
+            const [purchaseSnap, userSnap, ownedSnap, markerSnap, balanceSnap] =
                 await Promise.all([
                     transaction.get(purchaseRef),
                     transaction.get(userRef),
                     transaction.get(this.byOwner(record.userId)),
                     markerRef ? transaction.get(markerRef) : null,
+                    record.credits ? transaction.get(balanceRef) : null,
                 ]);
 ...
             const next = toStoredPurchase(record, stored, nextStatus);
+            const creditDelta = creditDeltaOf(stored, nextStatus, record.credits);
 ...
             transaction.set(purchaseRef, next);
             transaction.update(userRef, { purchaseAccess: ..., updatedAt: now });
+            if (creditDelta) {
+                creditRepository.stageEntry(transaction, {
+                    userId: record.userId,
+                    currentBalance: balanceSnap?.data()?.balance ?? 0,
+                    entryId: `${creditDelta.kind}_${record.id}`,
+                    kind: creditDelta.kind,
+                    amount: creditDelta.amount,
+                    reason: null,
+                    purchaseId: record.id,
+                    at: record.eventAt,
+                });
+            }
             return "applied";
```

`creditDeltaOf` é função pura em `purchase-state.ts`, testada pela tabela da seção 2.4:

```ts
export function creditDeltaOf(
    stored: { status?: unknown; credits?: unknown } | null,
    next: PurchaseStatus,
    credits: number | null
): { kind: "purchase" | "refund"; amount: number } | null
```

No estorno, `credits` vem de `stored.credits` (o `markRefunded` remonta o record a partir do documento gravado,
`purchase.repository.ts:189-208`, e passa a repassar `credits` também). A leitura do saldo só entra quando
`credits` não é nulo, então compra comum continua com as mesmas quatro leituras.

## 10.3 Índice

```json
{
  "collectionGroup": "creditEntry",
  "queryScope": "COLLECTION",
  "fields": [
    { "fieldPath": "userId", "order": "ASCENDING" },
    { "fieldPath": "createdAt", "order": "DESCENDING" }
  ]
}
```

## 10.4 i18n

`apps.app.pages.common.account.billing.credits` (pt-br; en e es com o mesmo formato):

```ts
credits: {
    title: "Créditos",
    balanceLabel: "Saldo de créditos",
    negativeHint: "Seu saldo está negativo por causa de um estorno. Compre um pacote para voltar a usar.",
    packCredits: "{count} créditos",
    buyPack: "Comprar créditos",
    historyTitle: "Extrato",
    historyEmpty: "Nenhuma movimentação ainda.",
    historyLoadError: "Não foi possível carregar o extrato.",
    balanceLoadError: "Não foi possível carregar o saldo.",
    loadMore: "Carregar mais",
    columns: { date: "Data", description: "Descrição", amount: "Créditos", balanceAfter: "Saldo" },
    kinds: { purchase: "Compra de pacote", debit: "Uso", reversal: "Devolução de uso", refund: "Estorno de pacote" },
    reasons: { entityCreate: "Criação de registro" },
},
```

`apiErrors.CREDITS_INSUFFICIENT`: pt-br "Você não tem créditos suficientes. Compre um pacote na aba de cobrança.";
en "You don't have enough credits. Buy a pack in the billing tab."; es "No tienes créditos suficientes. Compra un
paquete en la pestaña de facturación."

Se `packCredits` precisar de plural, o `/develop` segue o padrão de interpolação que o pacote já usa (verificar com
`/i18n-sync`).

## 10.5 Documentação

- `docs/PAYMENTS.md`: seção nova "Créditos por uso" depois de "Limites por plano" (como marcar o pacote, a tabela de
  lançamentos da seção 2.4, `chargeCredits` com exemplo de rota que chama provedor pago, `402`, estorno e saldo
  negativo, índice, limites de contenção). Em "Fora do corte" (662-677), tirar "créditos" das duas listas e acrescentar
  o que esta spec deixa fora.
- `docs/PRE-PRODUCTION.md`: itens manuais da seção 10.7.

## 10.6 Ordem de implementação (fatias verificáveis)

Cada fatia fecha com `pnpm --filter <ws> typecheck` e os testes dela verdes antes da próxima.

1. **Contrato.** `packages/sdk` (tipos, actions) + `packages/shared` (`PAYMENT_REQUIRED`). Verificação: typecheck do
   SDK; o da API e do app quebram só em `OneTimeProductDTO.credits` e fixtures, o que guia a fatia 2.
2. **Saldo e débito (API, sem Stripe).** mapper, `credit.repository.ts`, `lib/credits.ts`, índice. Verificação:
   `credits.test.ts` + `creditTransactions.emulator.test.ts`.
3. **Pacote na compra e no webhook.** `billing-state`, `billing`, `purchase-state` (`creditDeltaOf`), `purchase.
   repository`, rota de compra. Verificação: `purchaseState.test.ts`, `paymentsPurchasesRoute.test.ts`,
   `purchaseTransactions.emulator.test.ts`.
4. **Leitura e demonstração.** rotas `payments/credits*`, `entity` + env, exportação e exclusão. Verificação: testes
   de rota e de conta.
5. **App.** query keys, hooks, `AccountCreditsSection`, ajustes nos cards e invalidações. Verificação: testes de
   componente e typecheck do app.
6. **i18n e docs.** chaves, `apiErrors`, `PAYMENTS.md`, `PRE-PRODUCTION.md`. Verificação: paridade de i18n e
   `pnpm check`.

Plano de commits sugerido (o `/review` decide): `feat(sdk)`, `feat(shared)`, `feat(api)` × 3 (saldo e débito;
pacote na compra; rotas, entity e conta), `chore(api)` para o índice se ficar separado, `feat(app)` × 2 (hooks;
seção), `feat(internationalization)`, `docs`, `docs(features): usage-credits`.

## 10.7 Infra manual e env

| Item | Onde | Obrigatório? |
|------|------|--------------|
| Produto avulso com preço One-off e metadata `credits=<inteiro>` no Dashboard da Stripe | Stripe | só para vender créditos |
| Eventos do webhook | nenhum evento novo; os da compra avulsa (`checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `charge.refunded`) já precisam estar assinados | já exigido |
| Índice `creditEntry (userId, createdAt desc)` | `firebase deploy --only firestore:indexes` | sim, senão o extrato responde 503 |
| `ENTITY_CREDIT_COST` | `apps/api/.env` | não; demonstração |

Nenhuma dependência nova, nenhum serviço pago novo.

---

# Perguntas em aberto

Todas resolvidas por padrão nesta rodada. A coluna "adotada" é o que o `/develop` implementa.

1. **Onde guardar o saldo?** Opções: (a) coleção `creditBalance/{profileId}`; (b) campo `credits` no documento
   `user`. **Adotada: (a).** O perfil é lido em toda requisição e escrito por vários fluxos (assinatura, compra,
   atividade); colocar o contador lá faria cada débito disputar o documento mais quente do sistema.
2. **Pacote com `credits` inválido na metadata.** Opções: (a) esconder o produto; (b) tratar como produto comum.
   **Adotada: (a).** Com (b), um erro de digitação venderia acesso vitalício no lugar de créditos.
3. **Débito na mesma transação da ação ou antes dela, com devolução?** Opções: (a) `chargeCredits` (debita, executa,
   devolve se falhar); (b) callback dentro da transação. **Adotada: (a).** A ação típica (IA) é chamada externa e não
   cabe em transação; (b) só serviria a escrita no Firestore. A spec pede "debita e registra no extrato na mesma
   transação", e isso vale: débito e lançamento são atômicos entre si.
4. **Ordem saldo × teto do plano em `entity`.** Opções: (a) débito antes, devolução se o teto recusar; (b) teto antes,
   débito depois. **Adotada: (a).** O teto é conferido dentro da transação da criação; para checá-lo antes seria
   preciso uma contagem a mais fora da transação. O custo é um par débito/devolução no extrato quando as duas
   recusas coincidem.
5. **Nome do código de erro.** Opções: `CREDITS_INSUFFICIENT` (prefixo do recurso, como `PAYMENTS_*`, `ENTITY_*`) ou
   `INSUFFICIENT_CREDITS` (Makerkit). **Adotada: `CREDITS_INSUFFICIENT`**, pela convenção do repo.
6. **Mostrar o custo na tela de criação de `entity`?** **Adotada: não.** A demonstração é do mecanismo; o toast
   traduzido cobre a recusa, como no teto do plano. Um fork mostra o custo onde fizer sentido.
7. **Restaurar `entity` debita?** **Adotada: não.** Restaurar devolve um registro que já foi pago.
8. **Cobrança desligada com `ENTITY_CREDIT_COST` preenchida.** Opções: (a) não debitar; (b) debitar e recusar todos
   (ninguém consegue comprar). **Adotada: (a)**, igual ao teto do plano, que só vale com `planAccess.enforced`.
9. **Categoria do pacote no `begin_checkout`.** **Adotada: continua `one_time`.** Separar exigiria passar o tipo do
   produto até `checkoutAnalytics.ts`; vira extensão se alguém pedir funil por tipo.
10. **Pacote com Feature ligada no Dashboard.** **Adotada: as features continuam liberadas pela compra paga**, sem
    ramo especial. Caso raro, e o comportamento é o mesmo da compra avulsa.
11. **Regulação brasileira para crédito pré-pago de uso interno.** Continua não confirmado (spec, "Riscos"). Não
    bloqueia o core; o `PAYMENTS.md` registra que termos de reembolso e validade são decisão do fork.
