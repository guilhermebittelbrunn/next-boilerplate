# Plano: compra avulsa com acesso vitalício

Spec de origem: `specs/features/one-time-purchase.md` (status `deferred`, valor médio, esforço M). Esta rodada
do `/cycle` leva todas as specs restantes pelo pipeline, o que tira esta do adiamento sem mudar o status à mão.
As decisões seguem a escada spec → padrão do repo → menor raio de impacto. As que não vieram da spec estão em
"Perguntas em aberto", com a opção adotada e a descartada. A E22 (estorno retira o acesso?) entra pela
recomendação da spec: **sim**.

Contexto do working tree: a branch `feat/cycle-remaining-specs` já carrega `observability-logging`,
`social-sign-in-providers`, `account-security-mfa` e `international-billing`. Esta última criou o estado de
pagamento assíncrono que este plano reaproveita: `user.checkoutPayment` com `mode: "subscription" | "payment"`
(`packages/sdk/src/types/payments/checkout-payment.ts:5-20`), `decideCheckoutPaymentWrite` e
`refusePendingCheckout` (`apps/api/(shared)/lib/checkout-payment-state.ts:88-135`), o tratamento
`async_payment_*` no webhook (`apps/api/app/(routes)/webhooks/payments/route.ts:309-338`), a moeda por região
(`billing-currency.ts`) e o Stripe Tax opt-in (`billing.ts:33-46`). Arquivos que essas features mudaram e este
plano também toca recebem só acréscimos.

---

## Etapa 1: análise

### 1. Contexto

**Problema.** O fork só vende assinatura. O catálogo pede só `type: "recurring"` (`billing.ts:68-76`),
`toPlanDTO` devolve `null` para preço sem `recurring` (`billing-state.ts:91-102`), o checkout abre só
`mode: "subscription"` (`billing.ts:153-154`) e um preço avulso pedido pelo id responde 404
`PAYMENTS_PLAN_NOT_FOUND` (`checkout/route.ts:67-72`, `docs/PAYMENTS.md:254`). O webhook não registra compra
e o acesso por recurso vem só da assinatura e dos entitlements (`plan-access.ts:22-30`).

**Objetivo.** Um preço avulso ativo na Stripe aparece na aba de cobrança como compra única. Comprar abre o
Checkout em `mode: "payment"`, inclusive para quem já assina. O webhook confirma a compra uma vez só, também
quando o pagamento compensa depois, e a compra paga libera para sempre os recursos ligados ao produto pelo
mesmo `planAccessDenial` que a API e o `PlanGate` já usam. A aba lista as compras, a exportação as inclui e o
expurgo as apaga. Um estorno total feito no painel da Stripe retira o acesso.

**Fora de escopo** (o "Fora do corte" da spec vale inteiro): créditos e consumo, carrinho com vários itens e
compra junto com assinatura, compra sem conta, cupom, nota fiscal, reembolso pela UI e receita avulsa na home
do admin. Também fica fora deste corte:

- a landing (`apps/web`): a `/pricing` continua lendo só planos recorrentes, e `GET /payments/catalog` não
  muda (pergunta 8);
- Payment Links criados no Dashboard: sessão sem os metadados da compra é ignorada pelo webhook;
- estorno parcial e disputa (`charge.dispute.*`): só o estorno total retira o acesso (pergunta 6);
- aviso no sino para compra paga no cartão ou estornada (pergunta 11).

**Corte de MVP.** Os seis itens da spec, nesta forma:

1. `GET /payments/products` lista os preços avulsos ativos; a aba mostra a seção "Compras avulsas" abaixo dos
   planos, só quando há produto ou compra.
2. `POST /payments/purchases` abre o Checkout `mode: "payment"`; não herda a recusa de assinatura viva.
3. O webhook grava a compra em `purchase/{sessionId}` numa transação com regra de transição; evento repetido
   ou simultâneo não duplica.
4. A compra paga grava `user.purchaseAccess.features`; `planAccessDenial` aceita o recurso comprado.
5. `GET /payments/purchases` lista as compras do dono (produto, valor, data, situação).
6. A exportação traz `purchases`; o expurgo ganha o passo `purchases`.
7. (E22) `charge.refunded` com estorno total marca a compra `refunded` e recalcula o acesso.

### 1.1 Fontes

- Spec `specs/features/one-time-purchase.md`, lida inteira, com a nota de pesquisa que ela cita.
- `docs/features/international-billing/` (plano, handoff, revisão, STATE): o estado assíncrono e as
  invariantes que este plano reaproveita.
- `docs/PAYMENTS.md` (eventos `:139-160`, fora do corte `:389-399`), `docs/PRE-PRODUCTION.md` §12
  (`:631-760`, passo 1 `:713-717`, eventos `:726-728`), skill `payments-flow`, `.claude/cycle-policy.md`.
- Tipos do SDK da Stripe instalado (`stripe@19.1.0`): `products.listFeatures`
  (`types/ProductsResource.d.ts:579`), `Entitlements.Feature.lookup_key` (`types/Entitlements/Features.d.ts:34`),
  `Checkout.Session.payment_intent`, `amount_total` e `payment_status` (`types/Checkout/Sessions.d.ts:56`,
  `:215`, `:247`), `Charge.refunded`, `amount_refunded` e `payment_intent` (`types/Charges.d.ts:34`, `:148`,
  `:185`), evento `charge.refunded` (`types/EventTypes.d.ts:789`).

**Não medido (🔒, só com conta Stripe em modo de teste).** (a) Se o Stripe Entitlements cria entitlement
ativo para compra avulsa; o plano não depende disso (decisão 1). (b) O `payment_status` de
`checkout.session.completed` em `mode: "payment"`: `paid` no cartão, `unpaid` em Boleto/Pix. (c) O payload de
`charge.refunded` com `refunded: true` só no estorno total. (d) `products.listFeatures` devolvendo os recursos
anexados ao produto no Dashboard.

### 1.2 Apps impactados

| App/pacote | Impacto |
|------------|---------|
| `packages/sdk` | `OneTimeProductDTO`, `PurchaseDTO`, `PurchaseAccessState(DTO)`, `PaymentProductsDTO`, `CreatePurchaseRequest`; `PlanAccessDTO.purchasedFeatures?`; regra nova em `planAccessDenial`; `purchaseAccess?` em `UserDTO`/`AccountDTO`; `purchases` na exportação; 3 actions novas |
| `apps/api` | `purchase-state.ts` (lógica pura), `purchase.repository.ts`, `billing.ts` (catálogo avulso, features do produto, sessão `payment`, URL de retorno), rotas `payments/products` e `payments/purchases`, webhook (compra + `charge.refunded`), `plan-access.ts`, mapper, exportação, expurgo, schema Zod |
| `apps/app` | seção "Compras avulsas" na aba de cobrança: cards de produto, tabela de compras, aviso de retorno |
| `apps/web` | nenhum |
| `packages/internationalization` | bloco `billing.purchases` nos 3 idiomas, 2 `apiErrors`, texto neutro das duas notificações de pagamento assíncrono |
| docs | `PAYMENTS.md`, `PRE-PRODUCTION.md` §12, `ROPA.md` (finalidade "compras" na lista de dados) |

Área: painel comum (`/account?tab=billing`). Admin: nada. Modo de produto: só `subscription`. No `simple`,
`isBillingEnabled()` é falso (`billing.ts:25-31`), as rotas novas respondem como as de hoje e `planAccess`
vem com `enforced: false`. Sem variável de ambiente nova.

### 2. Dados (Firestore)

#### 2.1 Coleção nova `purchase`

Um documento por sessão de Checkout, com id = `cs_…`. O id é a chave de idempotência, como `paidInvoice`
usa o id da fatura (`paid-invoice.repository.ts:47-66`). Escrito só pelo webhook.

| Campo | Tipo | Default | Por quê |
|-------|------|---------|---------|
| `userId` | string | | dono; toda leitura filtra por ele |
| `paymentIntentId` | string \| null | null | liga o estorno (`charge.payment_intent`) à compra |
| `priceId` | string | | o preço vendido |
| `productId` | string | | recusa de compra repetida e exibição |
| `productName` | string | | nome no momento da compra, como linha de recibo |
| `features` | string[] | `[]` | lookup keys que a compra libera, congeladas na hora do checkout |
| `amountTotal` | number \| null | | `session.amount_total`, na menor unidade, com imposto se houver |
| `currency` | string \| null | | `session.currency` |
| `status` | `"pending" \| "paid" \| "failed" \| "refunded"` | | `failed` e `refunded` são terminais |
| `createdAt` | Timestamp | instante do primeiro evento | ordenação da lista |
| `paidAt` | Timestamp \| null | null | quando virou `paid` |
| `refundedAt` | Timestamp \| null | null | quando virou `refunded` |
| `lastEventAt` | Timestamp | | instante do último evento aplicado |

Sem soft delete: a compra é um registro de pagamento, não um dado editável. O expurgo apaga.

#### 2.2 Campo novo `user.purchaseAccess`

Denormalizado no perfil para o gate continuar síncrono sobre `ctx.subjectProfile`, como `subscription` e
`entitlements` (`plan-access.ts:22-30`, `guards/plan.ts:18-24`). Recalculado na mesma transação que grava a
compra.

| Campo | Tipo | Por quê |
|-------|------|---------|
| `features` | string[] | união dos `features` das compras `paid` do dono, ordenada e sem repetição |
| `productIds` | string[] | produtos com compra `paid`; base da recusa de compra repetida |
| `updatedAt` | Timestamp | auditoria; não decide ordem |

Ausente = nenhuma compra paga. Sem backfill. O campo fica separado de `user.entitlements` de propósito: o
resumo de entitlements substitui a lista inteira a cada evento (`billing-state.ts:302-323`) e apagaria o que
a compra liberou.

#### 2.3 Consultas e o limite do `BaseRepository`

| Consulta | Uso | Índice |
|----------|-----|--------|
| `purchase` `where userId ==` | listar na aba, exportar, recalcular acesso, expurgar | automático (campo único) |
| `purchase` `where paymentIntentId ==` `limit 1` | achar a compra do estorno | automático (campo único) |

Sem `orderBy` na query (evita índice composto); a lista é ordenada em memória por `createdAt` desc. O
`BaseRepository` não pagina nem ordena (`base.repository.ts`, `findAll` filtra só `deletedAt`), então o
repositório novo escreve as queries próprias, como `notification.repository.ts:156-180`. O volume esperado
é de poucas compras por pessoa; a leitura usa o teto `EXPORT_MAX_RECORDS` (`account-export.ts:26`) com
`truncated`, como as outras listas do titular. `firestore.rules` já nega tudo por padrão
(`firestore.rules:32-33`), e a coleção só é acessada pelo Admin SDK.

### 3. Contrato `@repo/sdk`

Arquivo novo `packages/sdk/src/types/payments/purchase.ts`, exportado em `payments/index.ts`:

```ts
export const PURCHASE_STATUSES = ["pending", "paid", "failed", "refunded"] as const;
export type PurchaseStatus = (typeof PURCHASE_STATUSES)[number];

/** A one-off price on sale. Same price fields as `PlanDTO`, without the interval. */
export type OneTimeProductDTO = {
    priceId: string;
    productId: string;
    name: string;
    description: string | null;
    features: string[]; // marketing features, for the card
    unitAmount: number | null;
    currency: string;
    currencyOptions?: PlanCurrencyOptionDTO[];
};

/** `enabled: false` means billing is switched off, not that it failed. */
export type PaymentProductsDTO = { enabled: boolean; products: OneTimeProductDTO[] };

export type PurchaseDTO = {
    id: string; // checkout session id
    priceId: string;
    productId: string;
    productName: string;
    amountTotal: number | null;
    currency: string | null;
    status: PurchaseStatus;
    createdAt: string;
    paidAt: string | null;
    refundedAt: string | null;
};

export type PurchaseAccessState = { features: string[]; productIds: string[]; updatedAt: Date };
export type PurchaseAccessStateDTO = Omit<PurchaseAccessState, "updatedAt"> & { updatedAt: string };

export type CreatePurchaseRequest = { priceId: string; locale?: UserPreferences["locale"] };
```

`PurchaseDTO` não expõe `userId`, `paymentIntentId` nem `features` técnicos: a aba não precisa deles.

**Acesso** (`plan-access.ts` do SDK, `:23-47`):

```ts
export type PlanAccessDTO = {
    enforced: boolean;
    subscribed: boolean;
    features: string[];
    /** Features bought once; they satisfy a feature requirement without a subscription. */
    purchasedFeatures?: string[];
};

export function planAccessDenial(access, requirement) {
    if (!access.enforced) return null;
+   if (requirement.feature && access.purchasedFeatures?.includes(requirement.feature)) return null;
    if (!access.subscribed) return "PLAN_SUBSCRIPTION_REQUIRED";
    ...
}
```

Requisito `{}` ("só assinatura viva") continua exigindo assinatura (pergunta 3).

**Conta e exportação.** `UserDTO.purchaseAccess?: PurchaseAccessState | null`; `AccountDTO` omite e redeclara
como `PurchaseAccessStateDTO`, no padrão de `checkoutPayment` (`account/account.ts:11-24`).
`AccountDataExportDTO` ganha `purchases: { items: PurchaseDTO[]; truncated: boolean }`
(`account/account.ts:126-138`).

**Actions** (`actions/payments/action.ts`):

```ts
listProducts(query: ListPlansQuery = {}): Promise<PaymentProductsDTO>   // GET /payments/products
listPurchases(): Promise<PurchaseDTO[]>                                  // GET /payments/purchases
createPurchase(body: CreatePurchaseRequest): Promise<PaymentRedirectDTO> // POST /payments/purchases
```

`listProducts` reusa o `queryParams` existente (`action.ts:18-19`).

**Quem quebra.** Ninguém em tipo: os campos novos são opcionais e as actions são novas. Consumidores de
`planAccessDenial`: `refusePlanAccess` (API) e `PlanGate` (app), os dois ganham a regra sem mudar de código.
Teste de exportação que compara a forma do payload precisa do bloco `purchases`.

### 4. API

#### 4.1 Catálogo avulso: `GET /payments/products`

Arquivo novo `apps/api/app/(routes)/payments/products/route.ts`, com `requireCommonPanelApi`, espelhando
`payments/plans/route.ts:19-51`: cobrança desligada → `200 { enabled: false, products: [] }`; falha da Stripe
→ 503 `PAYMENTS_PROVIDER_UNAVAILABLE`; moeda por região ligada → `localizePlan` sobre cada produto.

Em `billing.ts`, função nova ao lado de `listPlans`, que fica byte a byte igual:

```ts
export async function listOneTimeProducts(stripe: Stripe): Promise<OneTimeProductDTO[]> {
    const prices = await stripe.prices.list({
        active: true,
        type: "one_time",
        expand: isRegionalCurrencyEnabled() ? ["data.product", "data.currency_options"] : ["data.product"],
        limit: CATALOG_PAGE_SIZE,
    });
    return prices.data.map(toOneTimeProductDTO).filter(isPresent).sort(byUnitAmount);
}
```

`toOneTimeProductDTO` em `billing-state.ts`: o mesmo filtro de produto ativo de `toPlanDTO`
(`billing-state.ts:95-102`), mas exige `price.type === "one_time"`; reusa `toCurrencyOptions`.
`localizePlan` (`billing-currency.ts:82-89`) passa a ser genérico sobre
`{ unitAmount; currency; currencyOptions? }`, sem mudar o corpo. Rota separada de `/payments/plans` para não
mudar a resposta nem os testes da rota de planos, e para que uma falha num catálogo não esconda o outro.

#### 4.2 Checkout avulso: `POST /payments/purchases`

Arquivo novo `apps/api/app/(routes)/payments/purchases/route.ts` (GET e POST), guard `requireCommonPanelApi`
(personificação continua 403 `AUTH_REQUEST_IMPERSONATION_READ_ONLY` na escrita, pelo próprio guard).

Ordem do POST:

1. `getStripe()` nulo ou `!isBillingEnabled()` → 503 `PAYMENTS_NOT_CONFIGURED`.
2. `parseRequestJson` + `parseCreatePurchase` (Zod, mesmo formato de `createCheckoutSchema`,
   `payments.schema.ts:9-12`).
3. **Não** recusa assinatura viva.
4. `refusePendingCheckout(ctx.subjectProfile, now)` (`checkout-payment-state.ts:121-135`): um pagamento
   assíncrono pendente por conta, de assinatura ou de compra (pergunta 4).
5. `findOneTimePrice(stripe, priceId, { withCurrencyOptions })`: `prices.retrieve` com `expand: ["product"]`,
   devolve o preço só se `toOneTimeProductDTO` aceitar; `resource_missing` → `null` → 404
   `PAYMENTS_PRODUCT_NOT_FOUND`.
6. Produto já em `ctx.subjectProfile.purchaseAccess.productIds` → 409 `PAYMENTS_PURCHASE_ALREADY_OWNED`.
7. `listProductFeatureKeys(stripe, productId)`: `stripe.products.listFeatures(productId)` paginado, devolve
   `entitlement_feature.lookup_key`. É a mesma lista de recursos do Dashboard que o Entitlements usa na
   assinatura (decisão 1).
8. Moeda: `checkoutCurrencyFor` como no checkout de assinatura (`checkout/route.ts:74-84`), só com a moeda
   por região ligada.
9. `ensureStripeCustomer` e `createPurchaseCheckoutSession`.
10. Qualquer erro da Stripe → log `purchase-checkout-failed` + 503 `PAYMENTS_PROVIDER_UNAVAILABLE`.

`createPurchaseCheckoutSession` em `billing.ts`, ao lado de `createCheckoutSession` (que não muda):

```ts
const session = await stripe.checkout.sessions.create({
    mode: "payment",
    customer: input.customerId,
    line_items: [{ price: input.priceId, quantity: 1 }],
    client_reference_id: input.profileId,
    metadata: {
        profileId: input.profileId,
        purchasePriceId: input.priceId,
        purchaseProductId: input.productId,
        purchaseProductName: input.productName.slice(0, 200),
        purchaseFeatures: input.features.join(","),
    },
    payment_intent_data: { metadata: { profileId: input.profileId } },
    success_url: purchaseReturnUrl(input.locale, "success"),
    cancel_url: purchaseReturnUrl(input.locale, "canceled"),
    locale: toStripeLocale(input.locale),
    ...(input.currency ? { currency: input.currency } : {}),
    ...(isAutomaticTaxEnabled() ? AUTOMATIC_TAX_SESSION_PARAMS : {}),
});
```

`purchaseReturnUrl(locale, outcome)` monta `…/account?tab=billing&purchase=<outcome>`, e no `success`
acrescenta `&session_id={CHECKOUT_SESSION_ID}` (a Stripe troca o marcador pelo id). Usa `purchase=` e não
`checkout=` porque `checkout=success` liga a espera pela assinatura na aba (`AccountBillingPanel.tsx:354-359`)
e travaria os botões de quem comprou sem assinar.

A Stripe limita cada valor de metadado a 500 caracteres. Se `features.join(",")` passar disso, a rota
registra `purchase-features-overflow` e responde 503 `PAYMENTS_PROVIDER_UNAVAILABLE`: é configuração do fork,
e cortar a lista liberaria menos do que foi vendido. Uma constante `STRIPE_METADATA_VALUE_MAX = 500` com
comentário de uma linha sobre o limite.

#### 4.3 Lista: `GET /payments/purchases`

Mesmo arquivo. `purchaseRepository.listByUserId(ctx.subjectProfile.id, EXPORT_MAX_RECORDS)` → `200
{ data: PurchaseDTO[] }`, ordenado por `createdAt` desc. Responde a lista mesmo com cobrança desligada: são
registros do titular, e a leitura não toca a Stripe. Admin personificando vê a lista da pessoa (leitura).

#### 4.4 Lógica pura: `apps/api/(shared)/lib/purchase-state.ts` (novo)

Separado de `billing-state.ts` pelo mesmo motivo que `checkout-payment-state.ts` existe: não alargar o
arquivo central.

- `readPurchaseMetadata(session)`: devolve `{ profileId, priceId, productId, productName, features }` ou
  `null` quando falta `purchasePriceId`/`purchaseProductId` (sessão que não veio desta rota).
- `toPurchaseRecord(session, status, eventCreatedSeconds)`: monta o documento a partir do payload assinado
  (`amount_total`, `currency`, `payment_intent`, metadados).
- `purchaseStatusOf(session)`: `paid` e `no_payment_required` → `paid`; `unpaid` → `pending`.
- `decidePurchaseWrite(stored, nextStatus)`:

| Gravado | Próximo | Decisão |
|---------|---------|---------|
| nada | qualquer | aplica |
| `pending` | `pending` | ignora (`duplicate`) |
| `pending` | `paid` / `failed` | aplica |
| `paid` | `refunded` | aplica |
| `paid` | `pending` / `paid` / `failed` | ignora (`duplicate` ou `stale`) |
| `failed` / `refunded` | qualquer | ignora (`terminal`) |

  A ordem vem do estado, não do relógio: uma compra só avança. Um `async_payment_succeeded` que chega antes do
  `completed` aplica `paid`, e o `completed` atrasado (`pending`) é ignorado.
- `toPurchaseAccess(purchases)`: união ordenada de `features` e `productIds` das compras `paid`.

#### 4.5 Repositório: `apps/api/(shared)/repositories/purchase.repository.ts` (novo)

`class PurchaseRepository extends BaseRepository<PurchaseRow>` com `super(db, "purchase")` e mapper pequeno
no próprio arquivo (`toPurchaseDTO`, `normalizeFirestoreInstant` nas datas), como `paid-invoice.repository.ts`.

```ts
applyTransition(record: PurchaseRecord): Promise<"applied" | "skipped" | "missing">
// runTransaction:
//   reads (todas antes das escritas): purchaseRef, userRef, query purchase where userId == record.userId
//   user ausente → "missing" (nada gravado)
//   decidePurchaseWrite(stored?.status, record.status) skip → "skipped"
//   merged = purchases da query com este documento substituído pelo próximo estado
//   tx.set(purchaseRef, next, { merge: true })   // createdAt preservado se já existe
//   tx.update(userRef, { purchaseAccess: toPurchaseAccess(merged), updatedAt: now })
//   → "applied"

markRefunded(paymentIntentId, eventCreatedSeconds): Promise<"applied" | "skipped" | "missing" | "unmatched">
// findByPaymentIntentId fora da transação; sem compra → "unmatched"; com compra → applyTransition(status "refunded")

listByUserId(userId, limit): Promise<{ items: PurchaseDTO[]; truncated: boolean }>
purgeAllByUserId(userId): Promise<number>   // reusa purgeAll (base.repository.ts)
```

Ler a query dentro da transação serializa duas compras simultâneas do mesmo dono: a segunda transação é
reexecutada e enxerga a primeira, então `purchaseAccess` nunca perde um produto.

#### 4.6 Webhook (`apps/api/app/(routes)/webhooks/payments/route.ts`)

Função nova `reconcilePurchase(event, session, status, requestId)`: `readPurchaseMetadata` nulo → log
`webhook-purchase-unrecognized` e retorna; dono por `findCheckoutOwner` (`route.ts:73-89`); dono não achado →
`logProfileNotFound`; senão `purchaseRepository.applyTransition` e log `webhook-purchase-reconciled` com
`status` e `result` (sem nome de produto nem recursos).

| Evento | O que muda |
|--------|-----------|
| `checkout.session.completed` | como hoje: `linkCheckoutCustomer` e, com `unpaid`, `checkoutPayment` `pending`. Acrescenta: com `mode === "payment"`, `reconcilePurchase` com `purchaseStatusOf(session)` |
| `checkout.session.async_payment_succeeded` | como hoje (`checkoutPayment` `paid` + aviso). Acrescenta: `mode === "payment"` → `reconcilePurchase(..., "paid")` |
| `checkout.session.async_payment_failed` | como hoje. Acrescenta: `mode === "payment"` → `reconcilePurchase(..., "failed")` |
| `charge.refunded` (novo) | `charge.refunded === true` → `purchaseRepository.markRefunded(idOf(charge.payment_intent), event.created)`; `unmatched` (cobrança de fatura de assinatura) → log `webhook-charge-refunded-unmatched`, 200; estorno parcial → log `webhook-charge-partially-refunded`, 200 |

O pagamento assíncrono de compra continua passando pelo `checkoutPayment` existente: é ele que mostra o
cartão "Pagamento pendente", recusa um segundo checkout e avisa no sino. A compra só acrescenta o registro e o
acesso. A idempotência por `event.id` (`route.ts:441-446`) não muda; a segunda camada é a regra de transição
da compra. Nenhuma releitura da Stripe no webhook: tudo vem do payload assinado e dos metadados que a rota de
checkout gravou.

As duas notificações de pagamento assíncrono falam de assinatura no texto
(`translations/apps/app/shared/notifications.ts:31-38`). O texto passa a ser neutro nos 3 idiomas ("O seu
pagamento foi compensado." / "O pagamento não foi compensado e nada foi cobrado. Você pode tentar de novo."),
sem tipo novo de notificação.

#### 4.7 Acesso (`apps/api/(shared)/lib/plan-access.ts`)

```ts
type PlanHolder = { subscription?: unknown; entitlements?: unknown; purchaseAccess?: unknown };

export function toPlanAccess(holder: PlanHolder): PlanAccessDTO {
    return {
        enforced: isBillingEnabled(),
        subscribed: isLiveSubscription(...),
        features: readEntitlementFeatures(holder.entitlements),
+       purchasedFeatures: readEntitlementFeatures(holder.purchaseAccess),
    };
}
```

`readEntitlementFeatures` já lê `{ features: string[] }` (`plan-access.ts:12-20`). `requirePlanApi`,
`refusePlanRequirement`, o guard de organização (`guards/organization.ts:51`) e `GET /account`
(`account/route.ts:32`) passam a respeitar a compra sem mudar de código.

#### 4.8 Mapper, exportação e expurgo

- `user.mapper.ts:130-135`: `NESTED_INSTANTS` ganha `purchaseAccess: ["updatedAt"]`.
- `account-export.ts`: `toExportAccount` (`:45-85`) leva `purchaseAccess` (`null` quando ausente), e
  `buildAccountDataExport` (`:141-161`) acrescenta `purchaseRepository.listByUserId(profile.id,
  EXPORT_MAX_RECORDS)` ao `Promise.all`, saindo como `purchases: { items, truncated }`.
- `account-erasure.ts`: `ErasureStepName` (`:27-36`) ganha `"purchases"`; `STEPS_AFTER_BILLING` e
  `eraseData` (`:204-245`) rodam `purchaseRepository.purgeAllByUserId(profileId)` depois de `notifications` e
  antes de `profile`. A Stripe não é chamada: compra paga não tem nada a cancelar, e o comprovante fica na
  Stripe, como a fatura da assinatura.

#### 4.9 Validação na borda

`apps/api/(shared)/validation/payments.schema.ts`: `createPurchaseSchema` igual a `createCheckoutSchema`
(`priceId` com prefixo `price_` e teto de 255, `locale` opcional) e `parseCreatePurchase`. Nenhum id de
perfil, produto, recurso ou moeda vem do corpo. `GET /payments/products` reusa `parseListPlansQuery`
(`payments.schema.ts:31-38`) para `locale`.

#### 4.10 Erros

| `error.code` | Status | Quando |
|--------------|--------|--------|
| `PAYMENTS_PRODUCT_NOT_FOUND` (novo) | 404 | preço inexistente, recorrente, inativo ou de produto arquivado |
| `PAYMENTS_PURCHASE_ALREADY_OWNED` (novo) | 409 | produto já comprado e não estornado |
| `PAYMENTS_CHECKOUT_PAYMENT_PENDING` (existente) | 409 | pagamento assíncrono pendente na conta |
| `PAYMENTS_NOT_CONFIGURED` (existente) | 503 | cobrança desligada |
| `PAYMENTS_PROVIDER_UNAVAILABLE` (existente) | 503 | falha da Stripe ou recursos acima do limite de metadados |
| `VALIDATION_FAILED` (existente) | 400 | corpo inválido |

Os dois novos entram em `apiErrors` nos 3 idiomas
(`packages/internationalization/translations/packages/shared/utils.ts:101-115` e equivalentes).

### 5. Front (`apps/app`)

Tudo dentro de `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/`.

**Hooks** em `(hooks)/`:

- `useListOneTimeProducts.tsx`: `fetchOneTimeProducts(locale)` + `useListOneTimeProducts(locale)`, mesmo
  formato de `useListPlans.tsx`, chave `queryKeys.payments.products(locale)`.
- `useListPurchases.tsx`: `fetchPurchases()` + `useListPurchases({ refetchInterval })`, chave
  `queryKeys.payments.purchases()`.
- `usePaymentsMutations.tsx`: acrescenta `purchaseMutation` (`apiClient.payments.createPurchase({ priceId,
  locale })`, sucesso = `window.location.assign(url)`, erro = `errorAlert(formatClientError(error))`).
- `usePurchaseConfirmation.tsx`: com `?purchase=success&session_id=cs_…` e a compra dessa sessão ainda
  ausente da lista, relê `purchases` e `account.me` a cada 3 s, no máximo 10 vezes, como
  `useCheckoutConfirmation.tsx:5-31`.

`apps/app/shared/lib/queryKeys.ts:85-91`: `products(locale)` e `purchases()` sob `payments`.

**Componentes:**

- `(components)/BillingProductCard.tsx` (novo): card no molde de `BillingPlanCard.tsx`, com nome, descrição,
  marketing features, preço por `formatPlanPrice(unitAmount, currency, locale)`
  (`packages/shared/utils/helpers/formatPlanPrice.ts:16-37`) e o rótulo "Pagamento único". Botão "Comprar";
  já comprado → botão desabilitado com badge `success` "Comprado".
- `(components)/AccountPurchasesSection.tsx` (novo): título "Compras avulsas", grade de
  `BillingProductCard` e a tabela "Suas compras" com o `Table` do design system (colunas produto, valor, data,
  situação). Situação em `Badge`: `paid` `success`, `pending` `secondary`, `failed` e `refunded`
  `destructive`. Estados: carregando (`Skeleton`), erro do catálogo (`billing.loadError`), sem compras (a
  tabela não aparece), sem produtos e sem compras (a seção inteira não aparece).
- `AccountBillingPanel.tsx`: renderiza `<AccountPurchasesSection>` depois da `PlanList`/`CurrentPlanCard`,
  só quando `catalog.enabled`. A seção recebe `actionsDisabled` (personificação, redirecionando), e os botões
  de compra também ficam desabilitados com `paymentPending`, para antecipar o 409 do servidor. Um
  `PurchaseNotice` mostra `purchases.notice.success` ou `purchases.notice.canceled` conforme `?purchase=`.

Com um catálogo sem preço avulso e sem compras, o painel renderiza exatamente o que renderiza hoje.

**Direção visual.** Superfície de operar. O elemento que vence é o plano de assinatura; a compra avulsa
fica abaixo, com o mesmo card e o mesmo peso tipográfico, sem acento extra. Nenhum componente novo no design
system.

### 5.4 i18n

`packages/internationalization/translations/apps/app/pages/common/account.ts`, bloco `billing`, nos 3
idiomas:

```
billing.purchases: {
    title, oneTimeLabel, buy, owned,
    historyTitle,
    columns: { product, amount, date, status },
    status: { pending, paid, failed, refunded },
    notice: { success, canceled },
}
```

`apiErrors`: `PAYMENTS_PRODUCT_NOT_FOUND`, `PAYMENTS_PURCHASE_ALREADY_OWNED`.
`shared/notifications.ts`: corpo neutro de `checkoutPaymentConfirmed` e `checkoutPaymentFailed`.
Usar a skill `/i18n-sync`; o teste de paridade de `@repo/internationalization` fecha.

### 6. Autorização e segurança

- Rotas novas com `requireCommonPanelApi`; o dono é sempre `ctx.subjectProfile`. A lista lê só
  `where userId == ctx.subjectProfile.id`; não há rota por id de compra.
- O acesso liberado vem só do webhook verificado por `constructEvent` (`route.ts:434`). A rota de checkout
  grava os recursos nos metadados da sessão, do lado do servidor; o cliente não escreve metadado de sessão.
- Personificação: POST 403 pelo guard; GET devolve a lista da pessoa; botões desabilitados.
- Sessão de Checkout sem os metadados da compra (Payment Link, sessão criada à mão) é ignorada e registrada.
- Logs novos levam tipo, status e resultado; nunca e-mail, nome de produto, recursos ou valor.
- A compra é dado pessoal (o que a pessoa comprou): entra na exportação, sai no expurgo e passa a constar no
  `docs/ROPA.md`.

### 7. Testes (Vitest, sem chave Stripe real)

Todos no nível unitário/rota, com os mocks de `@repo/payments`, `@/env` e repositórios já usados em
`apps/api/__tests__/paymentsCheckoutRoute.test.ts` e `paymentsWebhookRoute.test.ts`. Nenhum exige emulador.

| Arquivo | Nível | Cobre |
|---------|-------|-------|
| `apps/api/__tests__/purchaseState.test.ts` (novo) | lógica pura | tabela de `decidePurchaseWrite`; `purchaseStatusOf`; `readPurchaseMetadata` nulo sem metadados; `toPurchaseAccess` com `paid`/`refunded`/`pending` misturados |
| `apps/api/__tests__/paymentsProductsRoute.test.ts` (novo) | rota | cobrança desligada → `enabled: false`; `prices.list` com `type: "one_time"`; produto arquivado fora; moeda por região; falha → 503 |
| `apps/api/__tests__/paymentsPurchasesRoute.test.ts` (novo) | rota | POST: sessão `mode: "payment"` com metadados e `purchase=` na URL; **assinatura viva não recusa**; pendente → 409; já comprado → 409; preço recorrente → 404; recursos acima de 500 caracteres → 503; desligada → 503; personificação → 403. GET: só as compras do dono, ordenadas |
| `paymentsWebhookRoute.test.ts` | rota | `completed` cartão → `paid` e acesso; `completed` Boleto → `pending` sem acesso; `async_payment_succeeded` → acesso; reentrega e `completed` atrasado não duplicam; sessão sem metadados ignorada; `charge.refunded` total → `refunded` e acesso recalculado; parcial e sem compra → 200 só com log; checkout de assinatura inalterado |
| `apps/api/__tests__/purchaseRepository.test.ts` (novo) | repositório com Firestore mockado | `applyTransition` recalcula `purchaseAccess` com a compra substituída; perfil ausente → `missing`; leituras antes das escritas |
| `packages/sdk` `planAccess.test.ts` (existente ou novo) | lógica pura | recurso comprado passa sem assinatura; `{}` continua exigindo assinatura; desligado passa tudo |
| `planAccess.test.ts` da API / `accountRoute` | lógica pura | `toPlanAccess` lê `purchaseAccess` |
| `accountExportRoute.test.ts`, `accountErasure.test.ts` | rota/lógica | bloco `purchases`; passo `purchases` na ordem |
| `apps/app/__tests__/accountPurchasesSection.test.tsx` (novo) | componente | seção oculta sem produto e sem compra; comprado desabilitado; pendente desabilita; personificação; tabela com as 4 situações; aviso de `?purchase=` |
| `apps/app/__tests__/accountBillingPanel.test.tsx` | componente | painel sem produto avulso igual ao de hoje; `purchase=success` não liga a espera de assinatura |

O que o unitário não prova fica 🔒 para a sandbox (§1.1, itens a-d).

### 8. O que o `/test` vai percorrer

Cobrança ligada com chaves de teste falsas e o emulador, semeando `purchase/*` e `user.purchaseAccess`:

1. Catálogo sem preço avulso (rota `products` com lista vazia): aba idêntica à de hoje.
2. Catálogo com um preço avulso: seção "Compras avulsas" abaixo dos planos, com "Pagamento único".
3. Compra semeada `paid`: card "Comprado" desabilitado; tabela com a linha.
4. As quatro situações na tabela (`pending`, `paid`, `failed`, `refunded`).
5. `PlanGate` da criação de `entity` com `NEXT_PUBLIC_ENTITY_REQUIRED_FEATURE` igual a um recurso de
   `purchaseAccess.features`, sem assinatura: o formulário aparece; sem a compra, o convite aparece. O
   `POST /entities` responde igual.
6. `?purchase=success&session_id=…` e `?purchase=canceled`: aviso correspondente, sem travar os planos.
7. Personificação: botões desabilitados, lista visível.
8. Exportação de dados com o bloco `purchases`.

Temas claro e escuro, 390 px e 1440 px, pt-br/en/es. A frase mais longa costuma ser a de `es`.

---

## Etapa 2: blueprint técnico

### 10.1 Árvore de arquivos

```
packages/sdk/src/types/payments/purchase.ts                      (novo)
packages/sdk/src/types/payments/index.ts                         (+ export)
packages/sdk/src/types/payments/plan-access.ts                   (purchasedFeatures?, regra)
packages/sdk/src/types/user/user.ts                              (purchaseAccess?)
packages/sdk/src/types/account/account.ts                        (purchaseAccess DTO, export.purchases)
packages/sdk/src/actions/payments/action.ts                      (listProducts, listPurchases, createPurchase)

apps/api/(shared)/lib/purchase-state.ts                          (novo)
apps/api/(shared)/repositories/purchase.repository.ts            (novo)
apps/api/(shared)/lib/billing.ts                                 (listOneTimeProducts, findOneTimePrice,
                                                                  listProductFeatureKeys, purchaseReturnUrl,
                                                                  createPurchaseCheckoutSession)
apps/api/(shared)/lib/billing-state.ts                           (toOneTimeProductDTO)
apps/api/(shared)/lib/billing-currency.ts                        (localizePlan genérico)
apps/api/(shared)/lib/plan-access.ts                             (purchasedFeatures)
apps/api/(shared)/lib/account-export.ts                          (purchaseAccess, purchases)
apps/api/(shared)/lib/account-erasure.ts                         (passo purchases)
apps/api/(shared)/mappers/user.mapper.ts                         (NESTED_INSTANTS)
apps/api/(shared)/validation/payments.schema.ts                  (createPurchaseSchema)
apps/api/app/(routes)/payments/products/route.ts                 (novo)
apps/api/app/(routes)/payments/purchases/route.ts                (novo)
apps/api/app/(routes)/webhooks/payments/route.ts                 (reconcilePurchase, charge.refunded)

apps/app/shared/lib/queryKeys.ts
apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/useListOneTimeProducts.tsx   (novo)
.../(hooks)/useListPurchases.tsx                                 (novo)
.../(hooks)/usePurchaseConfirmation.tsx                          (novo)
.../(hooks)/usePaymentsMutations.tsx                             (purchaseMutation)
.../(components)/BillingProductCard.tsx                          (novo)
.../(components)/AccountPurchasesSection.tsx                     (novo)
.../(components)/AccountBillingPanel.tsx                         (monta a seção e o aviso)

packages/internationalization/translations/apps/app/pages/common/account.ts
packages/internationalization/translations/apps/app/shared/notifications.ts
packages/internationalization/translations/packages/shared/utils.ts

docs/PAYMENTS.md, docs/PRE-PRODUCTION.md, docs/ROPA.md
```

### 10.2 Payloads de exemplo

`POST /payments/purchases` `{ "priceId": "price_123", "locale": "pt-br" }` → `200 { "data": { "url":
"https://checkout.stripe.com/c/pay/cs_test_…" } }`.

`GET /payments/products` → `200 { "data": { "enabled": true, "products": [{ "priceId": "price_123",
"productId": "prod_9", "name": "Acesso vitalício", "description": null, "features": ["Relatórios"],
"unitAmount": 29900, "currency": "brl" }] } }`.

`GET /payments/purchases` → `200 { "data": [{ "id": "cs_test_1", "priceId": "price_123", "productId":
"prod_9", "productName": "Acesso vitalício", "amountTotal": 29900, "currency": "brl", "status": "paid",
"createdAt": "2026-11-29T10:00:00.000Z", "paidAt": "2026-11-29T10:00:00.000Z", "refundedAt": null }] }`.

`GET /account` → `planAccess: { "enforced": true, "subscribed": false, "features": [],
"purchasedFeatures": ["reports"] }`.

### 10.3 Esqueleto do webhook

```ts
case "checkout.session.completed": {
    const session = event.data.object;
    await linkCheckoutCustomer(session, requestId);
    if (session.payment_status === "unpaid") {
        await reconcileCheckoutPayment(event, session, "pending", requestId);
    }
+   if (session.mode === "payment") {
+       await reconcilePurchase(event, session, purchaseStatusOf(session), requestId);
+   }
    break;
}
case "checkout.session.async_payment_succeeded": {
    await reconcileCheckoutPayment(event, event.data.object, "paid", requestId);
+   if (event.data.object.mode === "payment") {
+       await reconcilePurchase(event, event.data.object, "paid", requestId);
+   }
    break;
}
// async_payment_failed: idem com "failed"
+case "charge.refunded": {
+   await revokeRefundedPurchase(event, event.data.object, requestId);
+   break;
+}
```

### 10.4 Pseudo-diff do painel

```tsx
const { data: products } = useListOneTimeProducts(locale);
const { data: purchases } = useListPurchases(...);
usePurchaseConfirmation(searchParams.get("purchase"), searchParams.get("session_id"));
...
{showPlans ? <PlanList ... /> : null}
+{catalog?.enabled ? (
+    <AccountPurchasesSection
+        disabled={actionsDisabled || paymentPending}
+        ownedProductIds={account?.purchaseAccess?.productIds ?? []}
+        products={products?.products ?? []}
+        purchases={purchases ?? []}
+        onBuy={(priceId) => purchaseMutation.mutate({ priceId })}
+        redirectingPriceId={...}
+    />
+) : null}
```

### 10.5 Ordem de implementação e commits

1. `feat(sdk)`: tipos de compra, `purchasedFeatures` e regra em `planAccessDenial`, actions; teste do SDK.
2. `feat(api)`: `purchase-state.ts` + `purchase.repository.ts` + testes.
3. `feat(api)`: catálogo avulso e rota `payments/products`.
4. `feat(api)`: checkout e lista em `payments/purchases`, schema.
5. `feat(api)`: webhook (compra e `charge.refunded`), `plan-access.ts`, mapper.
6. `feat(api)`: exportação e expurgo.
7. `feat(app)`: hooks e chaves de query.
8. `feat(app)`: seção de compras, card e aviso.
9. `feat(internationalization)`: textos, `apiErrors`, notificações neutras.
10. `docs`: `PAYMENTS.md`, `PRE-PRODUCTION.md`, `ROPA.md`.
11. `docs(features)`: `one-time-purchase`.

Env nova: nenhuma.

### 10.6 Documentação a atualizar

- `docs/PAYMENTS.md`: seção "Compra avulsa" (catálogo, checkout, transições, acesso, estorno); linhas
  novas na tabela de eventos; `:254` deixa de dizer que preço avulso responde 404 no checkout de assinatura
  sem citar a rota nova; "Fora do corte" ganha receita avulsa no admin, estorno parcial, disputa, Payment
  Links e landing.
- `docs/PRE-PRODUCTION.md` §12: passo 1 (`:713-717`) troca "Preço avulso não aparece" pelo cadastro do
  preço avulso e dos recursos do produto; passo 3 (`:726-728`) ganha `charge.refunded`; o roteiro 🔒 de
  sandbox ganha os itens a-d de §1.1; risco aceito do Boleto de compra pendente em conta apagada.
- `docs/ROPA.md`: compras avulsas (produto, valor, data, situação) na lista de dados de cobrança.

---

## Pré-requisitos manuais de infra (fork que vai vender avulso)

Nada disso é feito pelo ciclo; vai para `docs/PRE-PRODUCTION.md` §12.

1. **Preço avulso.** Dashboard → Product catalog → produto com preço **One-off**. Produto e preço ativos.
2. **Recursos do produto.** Dashboard → Product catalog → produto → Features: anexar as features (as mesmas
   lookup keys que o fork usa em `NEXT_PUBLIC_ENTITY_REQUIRED_FEATURE` ou em `requirePlanApi`). Sem feature
   anexada a compra registra, mas não libera nada.
3. **Evento novo no endpoint do webhook.** Acrescentar `charge.refunded` à lista de eventos do endpoint
   existente. Os `checkout.session.async_payment_*` já entraram com `international-billing`.
4. **Preços avulsos soltos.** Arquivar qualquer preço avulso ativo que não seja para venda (taxa de
   instalação antiga, teste): ele passa a aparecer na aba.
5. **Métodos assíncronos** (opcional). Boleto/Pix no Checkout de pagamento único seguem a configuração de
   métodos do Dashboard; nada a fazer no código.
6. **Roteiro 🔒 na sandbox.** Cartão `4242…` em `mode: "payment"`; Boleto de teste; estorno total e parcial
   pelo painel; conferir os itens a-d de §1.1.

---

## Perguntas em aberto

Todas foram decididas sem perguntar, pela escada do ciclo. Cada uma traz a opção adotada e a descartada.

1. **De onde vêm os recursos de um produto avulso?** Adotada: as Features anexadas ao produto no Dashboard,
   lidas por `products.listFeatures` na rota de checkout e congeladas nos metadados da sessão. É a mesma
   lista de lookup keys que o Entitlements usa na assinatura, e o webhook continua sem reler a Stripe.
   Descartadas: o Stripe Entitlements (a doc o descreve sobre assinatura, não confirmado para compra avulsa),
   `product.metadata` (segunda lista para divergir) e ler as features no webhook (quebra a invariante "nada de
   reler a Stripe no webhook" da skill `payments-flow`). Efeito colateral aceito: mudar as features do produto
   depois não altera compras já feitas.
2. **Onde guardar a compra?** Adotada: coleção `purchase` (id = sessão) e o resumo `user.purchaseAccess`
   gravados na mesma transação. A spec pede "coleção de compras por dono"; o resumo no perfil mantém o gate
   síncrono, como `subscription`/`entitlements`. Descartadas: mapa de compras dentro do perfil (contraria a
   spec) e consultar a coleção a cada requisição protegida (uma leitura a mais por request).
3. **A compra conta como assinatura para requisito `{}`?** Adotada: não. A compra satisfaz só requisito por
   recurso (`{ feature }`); um fork de acesso vitalício protege por recurso. Descartada: compra paga virar
   `subscribed: true`, o que faria um "módulo extra" destravar tudo que pede só assinatura.
4. **Compra e assinatura dividem o slot de pagamento pendente?** Adotada: sim, um pagamento assíncrono
   pendente por conta (`refusePendingCheckout` nas duas rotas). Gravar o pendente da compra por cima do da
   assinatura apagaria a trava contra assinatura dupla. Custo: um Boleto de compra pendente impede assinar por
   até 7 dias. Descartada: um segundo campo de pendente só para compra (mais estado, mesmo problema de UI).
5. **Comprar de novo o mesmo produto?** Adotada: 409 `PAYMENTS_PURCHASE_ALREADY_OWNED` enquanto houver
   compra `paid`; depois de estornada, pode comprar de novo. Descartada: permitir compra repetida (cobraria
   duas vezes por acesso vitalício).
6. **Estorno parcial retira o acesso?** Adotada: não; só `charge.refunded` com `refunded: true` (estorno
   total). Parcial e disputa ficam só no log. Descartada: retirar em qualquer estorno (um desconto
   devolvido tiraria o produto).
7. **Opt-in por variável?** Adotada: não; a seção aparece quando existe preço avulso ativo, como a spec
   pede ("Nenhuma variável"). Risco registrado no `PRE-PRODUCTION.md` (arquivar preço avulso solto).
   Descartada: `BILLING_ONE_TIME_PURCHASES_ENABLED`.
8. **A landing mostra o produto avulso?** Adotada: não neste corte. A spec põe o `apps/web` na tabela de
   camadas, mas nenhum item do corte de MVP fala da landing. `GET /payments/catalog` não muda. Descartada:
   abrir a leitura da `/pricing` agora.
9. **Rota nova ou `mode` no checkout existente?** Adotada: `POST /payments/purchases`; o checkout de
   assinatura fica byte a byte igual. Descartada: um campo `mode` no corpo de `/payments/checkout`.
10. **Como a aba sabe que a compra chegou?** Adotada: `success_url` com `purchase=success` e
    `session_id={CHECKOUT_SESSION_ID}`, relendo a lista até a sessão aparecer (10 × 3 s). Descartada:
    reusar `checkout=success`, que liga a espera pela assinatura e trava os botões.
11. **Avisar no sino na compra paga no cartão e no estorno?** Adotada: não; o cartão volta para a aba com o
    aviso, e o assíncrono já avisa pelos tipos existentes (com texto neutro). Descartada: dois tipos novos de
    notificação.
12. **Receita avulsa na home do admin.** Fora do corte pela spec: Checkout `mode: "payment"` não gera
    fatura, então "recebido no mês" não soma compras. O plano escreve isso no `docs/PAYMENTS.md`; ajuste fica
    para `admin-billing-insights`.
13. **Boleto de compra pendente em conta apagada.** Se compensar depois do expurgo, o webhook não acha o
    perfil, registra `webhook-profile-not-found` e o dinheiro entra sem acesso. Adotada: risco aceito no
    `PRE-PRODUCTION.md`, reembolso manual pelo painel. Descartada: cancelar o PaymentIntent no expurgo (mais
    uma chamada à Stripe no passo `billing`, para um caso raro).
14. **Modo `simple`.** Um fork que só vende avulso continua precisando de `NEXT_PUBLIC_PRODUCT_MODE=
    subscription` (`billing.ts:25-31`); o nome do modo passa a enganar (E10 da spec). Registrado, sem mudança.
