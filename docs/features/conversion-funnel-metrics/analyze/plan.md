# Plano: funil visita, cadastro e pagamento (`conversion-funnel-metrics`)

Spec de origem: [`specs/features/conversion-funnel-metrics.md`](../spec.md)
(`approved`, triagem de 2026-12-04). O problema, a evidência de mercado e o corte são da spec; este plano trata do
como. Rodada autônoma do `/cycle`: as decisões tomadas sem perguntar estão em "Perguntas em aberto", com a
alternativa descartada.

O working tree já traz quatro features desta rodada sem commit (`kickoff-market-fields`, `kickoff-dossier-import`,
`prelaunch-waitlist`, `plan-usage-limits`). Este plano não toca nos arquivos que elas mudaram, com duas exceções
pequenas e aditivas: `packages/internationalization/translations/apps/app/pages/admin/home.ts` (a lista de espera
acrescentou chaves fora do bloco `billing`; aqui entra só `billing.conversion`) e `packages/sdk/src/types/payments/index.ts`
(nenhuma mudança prevista: os tipos novos vão em `payments.ts`, já reexportado).

## Etapa 1. Análise

### 1. Contexto

**Problema.** O dono de um portfólio decide manter ou congelar um fork pelo funil visita, cadastro, pagamento. O core
mede visita (GA4 e Vercel Analytics, com consentimento) e cadastro (`sign_up`, `packages/analytics/events.ts:1-4`), mas
nenhum evento sai quando alguém paga. Na home do admin, o resumo de cobrança mostra receita do mês, planos e as cinco
últimas contratações (`apps/api/(shared)/lib/billing-summary.ts:117-150`), sem a contagem mensal nem a comparação com
o mês anterior.

**Objetivo.** Três entregas, na ordem da spec:

1. A app envia `begin_checkout` quando a sessão de checkout é criada (assinatura ou avulsa) e `purchase` quando a volta
   do checkout confirma o pagamento, com `transaction_id` = id da sessão da Stripe, valor e moeda, uma vez por sessão,
   sem dado pessoal e só com consentimento.
2. A home do admin mostra, para o mês corrente e o anterior (UTC): cadastros, novas assinaturas (primeira fatura),
   compras avulsas pagas e a razão entre novas assinaturas e cadastros, com a nota de que o denominador é cadastro.
3. O `docs/PAYMENTS.md` ganha a seção "Métricas do funil": onde ler churn, MRR e coortes no Dashboard da Stripe, e
   como montar no GA4 a exploração de funil `page_view` → `sign_up` → `begin_checkout` → `purchase`.

**Fora de escopo** (da spec): `purchase` pelo servidor (Measurement Protocol), churn/MRR/coortes calculados no app,
visitas contadas no app (E8), eventos de domínio de cada fork, evento `refund`.

**Corte de MVP.** Exatamente os três itens acima. Este plano não acrescenta nada além de duas peças de suporte que o
corte exige: o `CheckoutConfirmationDTO` passa a trazer valor, moeda e preço (sem isso o navegador não tem o valor da
compra), e a confirmação da volta passa a rodar também quando o webhook chegou antes (sem isso o `purchase` some no
caso comum; ver 5.1).

**Apps impactados.** `packages/analytics` (nomes dos eventos, tipo do item, marcador de transação, contexto de
medição), `packages/sdk` (tipos), `packages/shared` (conversão de unidade mínima), `apps/api` (confirmação + resumo),
`apps/app` (eventos no checkout, cartão de conversão no admin), `packages/internationalization`, `docs`. `apps/web`
não muda: o checkout começa na app.

**Área do painel.** Os eventos saem na área comum (`/account?tab=billing`). O cartão novo fica na home do admin.

**Modo de produto.** Só `subscription`. No `simple` não há checkout, e a seção de cobrança do admin já some
(`BillingInsightsSection.tsx:43`, `page.tsx` só faz o prefetch com `isSubscriptionMode()`).

**Dependência de plano.** Nenhuma.

#### 1.1 Fontes

Spec e nota de pesquisa citada nela (`specs/reference/research/portfolio-validation-and-monetization.md`). As
referências do GA4 (eventos recomendados de e-commerce, `transaction_id` obrigatório em `purchase`) e da Stripe Billing
analytics vêm da seção "Evidência de mercado" da spec; não houve link inacessível.

### 2. Dados (Firestore)

Nenhuma coleção nova e nenhum campo novo. Três contagens por intervalo `[início, fim)` em campo único, servidas pelo
índice automático de campo único (`firestore.indexes.json:96` não tem `fieldOverrides`):

| Contagem | Coleção | Campo | Escrito por | Observação |
|----------|---------|-------|-------------|------------|
| Cadastros | `user` | `createdAt` (`Date` gravado por `BaseRepository.create`, `base.repository.ts:183`) | criação de perfil (`user-merge.ts:74`) | Sem filtro `deletedAt`: soft-deletado também se cadastrou, e o filtro exigiria índice composto `(deletedAt, createdAt)` |
| Novas assinaturas | `subscriptionActivation` | `activatedAt` | webhook `invoice.paid` com `billing_reason = subscription_create` (`webhooks/payments/route.ts:84-95`) | Início de teste grátis conta aqui (`PAYMENTS.md:407-410`) |
| Compras avulsas pagas | `purchase` | `paidAt` (gravado só quando o status vira `paid`, `purchase.repository.ts:60-63`) | webhook e confirmação da volta | Compra reembolsada depois continua contando no mês em que foi paga |

**Limites.** As contagens usam `count()` (agregação, 1 leitura por até 1000 entradas de índice), não `BaseRepository.findAll`.
O resumo passa de 4 leituras em paralelo para 10 (6 agregações novas: 3 métricas × 2 meses), todas no mesmo
`Promise.all`. A spec aceita esse custo no item de riscos.

**Dados existentes.** Contas apagadas pelo direito de exclusão somem do `user` e do `purchase`
(`account-erasure.ts:241-243`), então o número de um mês passado pode cair depois. `subscriptionActivation` não guarda o
perfil e não muda. Fica documentado na seção nova do `PAYMENTS.md`.

### 3. Contrato `@repo/sdk`

Em `packages/sdk/src/types/payments/payments.ts`:

- `CheckoutConfirmationDTO` (linha 112) ganha `amountTotal: number | null`, `currency: string | null` e
  `priceId: string | null`. Aditivo: o único consumidor é `useConfirmCheckoutSession`, que ignora a resposta hoje.
- Tipos novos `BillingFunnelMonthDTO` e `BillingConversionDTO`; `BillingSummaryDataDTO` (linha 163) ganha
  `conversion: BillingConversionDTO`. Quebra os fixtures de teste que montam `BillingSummaryDataDTO`
  (`billingInsightsSection.test.tsx`, `billingSummary.test.ts`, `paymentsSummaryRoute.test.ts`), que ganham o campo.

Nenhuma action nova: `confirmCheckout` e `summary` já existem (`actions/payments/action.ts:68`, `:156`).

### 4. API

#### 4.1 `POST /payments/checkout/confirm` (existente)

Guard `requireCommonPanelApi`, que já recusa impersonação (`paymentsCheckoutConfirmRoute.test.ts:338`). Muda só o
mapeamento da resposta (`route.ts:23-30`):

- `amountTotal` = `session.amount_total` (unidade mínima, imposto incluído quando cobrado);
- `currency` = `session.currency` (minúscula, como a Stripe manda);
- `priceId`: em `mode = "subscription"`, o preço do primeiro item da assinatura expandida
  (`session.subscription.items.data[0].price.id`, a sessão já vem com `expand: ["subscription"]`, `billing.ts:122-124`);
  em `mode = "payment"`, `readPurchaseMetadata(session)?.priceId` (`purchase-state.ts:47-71`). `null` quando não houver.

Nenhum dado pessoal sai: `metadata.profileId` não entra na resposta. Sem código de erro novo.

#### 4.2 `GET /payments/summary` (existente)

`buildBillingSummary(now)` ganha `conversion`. Helper novo `previousUtcMonthRange(now)` ao lado de `utcMonthRange`
(`billing-summary.ts:27-34`). Métodos novos nos repositórios:

- `userRepository.countCreatedBetween(start, end)`;
- `subscriptionActivationRepository.countActivatedBetween(start, end)`;
- `purchaseRepository.countPaidBetween(start, end)`.

Os três usam `this.countQuery(...)` (`base.repository.ts:142-145`) sobre `.where(campo, ">=", start).where(campo, "<", end)`.

**Erros.** Nenhum código novo. Índice ausente já vira `503 SUMMARY_INDEX_MISSING` (`payments/summary/route.ts:22-28`),
que tem tradução (`translations/packages/shared/utils.ts:200`). Com índice automático, não deve ocorrer.

#### 4.3 Modo degradado

| Situação | Comportamento |
|----------|---------------|
| Sem Stripe (`isBillingEnabled()` falso) | `GET /payments/summary` responde `{ enabled: false }` sem ler coleção (`route.ts:14-16`); o cartão não aparece. `POST /payments/checkout/confirm` segue respondendo `503 PAYMENTS_NOT_CONFIGURED`. Nada novo. |
| Sem GA (`NEXT_PUBLIC_GA_MEASUREMENT_ID` vazio ou sem `G-`) | `sendAnalyticsEvent` não chama `gtag` (`events.ts:26-28`), `measuring` fica falso, a confirmação extra da volta não roda e nenhum marcador é gravado. Checkout igual ao de hoje. |
| Sem consentimento | Igual ao "sem GA". |
| Confirmação falha (Stripe fora) | Continua quieta (`useConfirmCheckoutSession.tsx:7-10`); sem `purchase`. |

### 5. Front-end

#### 5.1 Eventos no checkout (`apps/app`, área comum)

**`begin_checkout`.** Em `usePaymentsMutations.tsx`, no `onSuccess` de `checkoutMutation` e `purchaseMutation`, antes do
`window.location.assign(url)`. Disparar no sucesso e não no clique conta só sessão criada de fato; o gtag do GA4 envia
por beacon, então a navegação não corta o envio. Parâmetros: `items: [{ item_id: priceId, item_category:
"subscription" | "one_time", quantity: 1 }]`, sem `value` (o valor de lista no cartão pode diferir do cobrado com
moeda regional ou cupom, e o GA4 só exige `currency` quando há `value`).

**`purchase`.** Em `useConfirmCheckoutSession`, no `onSuccess` da mutation, com a resposta da confirmação:

- envia só se `sessionStatus === "complete"`, `paymentStatus === "paid"`, `amountTotal` e `currency` presentes;
- `no_payment_required` (teste grátis, cupom de 100 %) não envia: não houve pagamento;
- `unpaid` (Boleto, Pix) não envia; a compensação posterior chega só pelo webhook e ficaria para o Measurement Protocol,
  fora do corte;
- parâmetros: `transaction_id` (id da sessão), `value` (`toMajorUnits(amountTotal, currency)`), `currency` (maiúscula),
  `items: [{ item_id: priceId, item_category, price: value, quantity: 1 }]` (item omitido se `priceId` for `null`);
- se `trackEvent` devolver `true`, grava o marcador `analytics:transaction:<sessionId>` no `localStorage`.

**Uma vez por sessão, mesmo recarregando.** O `useRef` do hook (`useConfirmCheckoutSession.tsx:19`) só cobre o mesmo
mount. O marcador no `localStorage` cobre recarga e outra aba. Ele só é gravado depois de um envio, ou seja, com
consentimento; sem consentimento nada é gravado.

**Quando a confirmação roda.** Hoje ela só roda enquanto a conta ainda não reflete a compra
(`AccountBillingPanel.tsx:367-374`, `AccountPurchasesSection.tsx:177-180`). Quando o webhook chega antes da volta, o
que é comum, a confirmação não roda e o `purchase` nunca sairia. A regra passa a ser:

```
confirmar = voltou com sucesso && sessionId && conta carregada && não personificando
            && (aguardando || (medindo && !transacaoMedida(sessionId)))
```

`medindo` vem de um contexto novo do `@repo/analytics` (`useAnalyticsMeasuring()`), verdadeiro só com GA configurado e
consentimento. Sem GA ou sem consentimento a regra fica idêntica à de hoje, inclusive o teste "com a assinatura já
viva, não pede a confirmação da sessão" (`accountBillingPanel.test.tsx:667`), que ganha um irmão com medição ligada. A
chamada extra é idempotente: `syncCheckoutSession` usa as mesmas funções do webhook e "quem chegar primeiro vence"
(`billing-sync.ts:359-366`).

**Personificação.** `canConfirm = !isImpersonating` (`AccountBillingPanel.tsx:452`) já desliga a confirmação; os
botões de checkout ficam desabilitados personificando (`AccountBillingPanel.tsx:468-472`). Nenhum evento sai em nome
do personificado.

#### 5.2 Cartão de conversão (`apps/app`, home do admin)

Componente novo `ConversionFunnelCard.tsx` em `admin/(pages)/(components)/`, renderizado por
`BillingInsightsSection.tsx` acima do grid atual. Reaproveita `Card` e `MetricStrip` (peça indicada para indicadores,
`docs/DESIGN.md:190`). Quatro células: Cadastros, Novas assinaturas, Compras avulsas, Conversão. Cada célula mostra o
valor do mês corrente e, como `hint`, "Em {mês anterior}: {valor}". A conversão é percentual com uma casa
(`Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 1 })`), e "—" com hint próprio quando não há
cadastro no mês.

`MetricStrip` formata `value` como inteiro (`MetricStrip.tsx:40`, `:69`). Ganha um campo opcional `displayValue?: string`
no item, que substitui a formatação quando presente. É aditivo e não muda os usos atuais.

A razão é calculada no cliente, por função pura `conversionRate(month)` em `apps/app/shared/lib/billingInsights.ts`:
`newSubscriptions / signUps`, `null` com `signUps = 0`. Compras avulsas ficam fora da razão (a spec diz "primeiros
pagamentos"); ver pergunta 3.

**Estados.**

- Carregando: o esqueleto da seção (`BillingInsightsSection.tsx:66-73`) ganha uma faixa `h-28` no topo.
- Erro: o `LoadErrorState` da seção já cobre (é a mesma requisição).
- Sem venda alguma: hoje a seção mostra só o `Empty` (`:76-91`). O cartão de conversão passa a aparecer acima do
  `Empty`, porque "cadastros e zero assinaturas" é exatamente o número que decide congelar um fork.
- Zero em tudo: o cartão mostra zeros e "—" na conversão; não esconde.

#### 5.3 i18n e a11y

Chaves novas em `apps.app.pages.admin.home.billing.conversion` nos três idiomas (árvore em 10.5). O cartão usa `dl`/`dt`/`dd`
do `MetricStrip`. A nota do denominador fica na `CardDescription`, legível sem tooltip. Números com `tabular-nums`
(já no `MetricStrip`).

### 6. Autorização e segurança

- `GET /payments/summary` continua com `requireAdminApi` e não chama a Stripe.
- `POST /payments/checkout/confirm` continua com `requireCommonPanelApi` + `isSessionOwnedBy`; a resposta nova não
  revela nada que a pessoa já não veja no recibo (valor, moeda, preço dela).
- Eventos sem dado pessoal (`events.ts:6`): id da sessão da Stripe, id do preço, valor e moeda. O id da sessão é opaco
  e não identifica a pessoa fora da Stripe. Nada de e-mail, nome, `profileId` ou `customerId`.
- O marcador no `localStorage` guarda só o id da sessão e só é gravado com consentimento de analytics.
- Consent Mode v2 com sinais de anúncio negados continua igual (`consent.ts:82-135`).
- A `ROPA.md` não precisa de atividade nova: o tratamento de analytics já existe; a seção de GA da ROPA ganha a menção
  aos dois eventos se ela listar os eventos hoje (o `/develop` confere com `grep sign_up docs/ROPA.md`).

### 7. Testes

Todos unitários; nenhum exige emulador. A consulta por intervalo em campo único com `Timestamp` já roda em produção
no `paidInvoiceRepository.listPaidBetween` (`paid-invoice.repository.ts:74-85`) com o mesmo índice automático, então um
teste de emulador não provaria nada que esse uso já não prove.

| Nível | Arquivo | O que prova |
|-------|---------|-------------|
| Unit | `packages/analytics/__tests__/events.test.ts` | `ANALYTICS_EVENT` com `beginCheckout`/`purchase`; `wasTransactionTracked`/`markTransactionTracked` com um `Storage` falso; storage que lança (modo privado) não quebra |
| Unit | `packages/shared` (`formatPlanPrice` test existente ou novo) | `toMajorUnits(4990, "brl") = 49.9`, `toMajorUnits(500, "jpy") = 500`, moeda inválida → `null` |
| Unit | `apps/app/__tests__/checkoutAnalytics.test.ts` (novo) | `buildPurchaseEventParams`: pago → params; `no_payment_required`, `unpaid`, `open`, sem valor/moeda → `null`; `priceId` nulo sem `items`; `shouldConfirmCheckoutReturn` nas 4 combinações |
| Hook | `apps/app/__tests__/useConfirmCheckoutSession.test.tsx` | resposta paga → `trackEvent("purchase", …)` uma vez e marcador gravado; `trackEvent` devolvendo `false` não grava; marcador já presente não envia; falha não envia |
| Hook | `apps/app/__tests__/usePaymentsMutations.test.tsx` | sucesso de checkout e de compra envia `begin_checkout` com o item certo antes de navegar; erro não envia |
| Componente | `apps/app/__tests__/accountBillingPanel.test.tsx` e `accountPurchasesSection.test.tsx` | assinatura já viva + medindo + não medida → pede a confirmação; medindo + já medida → não pede; sem medição → igual a hoje |
| Rota | `apps/api/__tests__/paymentsCheckoutConfirmRoute.test.ts` | resposta traz `amountTotal`, `currency` e `priceId` da assinatura expandida; na compra avulsa, `priceId` da metadata; nunca `profileId` |
| Unit | `apps/api/__tests__/billingSummary.test.ts` | `previousUtcMonthRange` (janeiro → dezembro do ano anterior, março → fevereiro bissexto); `buildBillingSummary` chama as 3 contagens com os 2 intervalos e monta `conversion` |
| Repo | `apps/api/__tests__/` (padrão de `userRepositoryBilling.test.ts`) | cada `count…Between` monta `where(campo, ">=", start).where(campo, "<", end).count()` |
| Componente | `apps/app/__tests__/billingInsightsSection.test.tsx` | cartão renderiza valores e mês anterior; conversão "—" com zero cadastros; cartão aparece acima do `Empty` sem venda; some com `enabled: false` |
| Unit | `apps/app/__tests__/billingInsights.test.ts` | `conversionRate` com 0, 1/3, mais assinaturas que cadastros (pode passar de 100 %: assinatura de quem se cadastrou no mês anterior) |
| Provider | `apps/app/__tests__/analyticsEvents.test.tsx` | `useAnalyticsMeasuring()` falso sem consentimento e verdadeiro com consentimento + id |

### 8. O que o `/test` percorre

Uma passada de `agent-browser`, admin em light, dark e mobile (390 px), nos três idiomas:

1. **Home do admin com dados.** Seed: perfis com `createdAt` no mês corrente e no anterior, documentos em
   `subscriptionActivation` e `purchase` (com `paidAt`) nos dois meses, direto no emulador. Conferir que os quatro
   números e as quatro dicas de mês anterior batem com a contagem feita no emulador, e que a conversão bate com a conta à mão.
2. **Sem venda alguma.** Sem `subscriptionActivation`/`paidInvoice`/planos: cartão de conversão acima do `Empty`.
3. **Zero cadastros no mês.** Conversão "—" com a dica certa.
4. **Billing desligado** (`STRIPE_SECRET_KEY` vazio): seção inteira some, sem erro no console.
5. **Excesso** (`break-ui`): contagens de 6 dígitos no celular sem quebrar a faixa.

Eventos, com `NEXT_PUBLIC_GA_MEASUREMENT_ID` de teste e consentimento aceito:

6. Interceptar `window.gtag` (ou ler `window.dataLayer`) no `/account?tab=billing`: assinar com cartão de teste da
   Stripe gera `begin_checkout`; a volta gera um `purchase` com `transaction_id`, `value`, `currency`; recarregar a URL
   de volta não gera outro.
7. Recusar o consentimento e repetir: nenhum `begin_checkout`/`purchase` em `dataLayer`, nenhum marcador no `localStorage`.
8. Compra avulsa: mesmo roteiro do item 6 com `item_category: "one_time"`.

🔒 Não verificável sem infra externa: o evento aparecendo no DebugView de uma propriedade GA4 real (sinal de pronto da
spec), e o checkout real sem `stripe listen` local. Vira pendência no `PRE-PRODUCTION.md`, item 19.

### 9. Critérios de aceite

O `/test` gera no formato §9.1. Casos que o plano já fixa: evento só com consentimento; uma vez por sessão com recarga;
teste grátis e Boleto pendente sem `purchase`; personificando, nenhuma confirmação nem evento; contagens batendo com o
Firestore nos dois meses; conversão `null` com zero cadastros; virada de ano no mês anterior; modo `simple` e billing
desligado sem a seção; nenhum dado pessoal nos parâmetros.

### Direção de UI

Roteiro de `docs/DESIGN.md` §1 e §2 aplicado ao que é novo. ThinkUI e Uizze não foram consultados (sem chave nesta
execução); o passo de evidência fica para o `/develop` com `anti-ui-slop`.

- Propósito: operação (painel), mostradores 3/3/6 (`DESIGN.md:80-84`).
- O que vence a tela: a home do admin continua com o `PageHeader` e a faixa de usuários no topo. Dentro da seção de
  cobrança, o número de cadastros do mês vence o cartão; o resto recua por peso e cor.
- Forma: um `Card` com título "Conversão em {mês}", a nota do denominador na descrição e um `MetricStrip` de 4 células
  dentro (2 × 2 no celular, 4 colunas em `lg`, pelo `WRAPPING_LAYOUT` já existente). Sem cartão por número, sem gráfico:
  dois meses não pedem eixo.
- Movimento (`find-animation-opportunities`): nada anima. Os números chegam com a seção, que já tem esqueleto.
- Biblioteca (`pick-ui-library`): nenhuma nova.
- Toast (`ask-sonner`): nenhum.
- Novo para a `hallmark` no `/develop`: `ConversionFunnelCard.tsx` (componente do painel). Telas que o `/test` audita
  com `/impeccable audit`: home do admin.

## Etapa 2. Blueprint técnico

### 10.1 Contrato

`packages/sdk/src/types/payments/payments.ts`:

```ts
export type CheckoutConfirmationDTO = {
    mode: "subscription" | "payment";
    sessionStatus: "open" | "complete" | "expired";
    paymentStatus: "paid" | "unpaid" | "no_payment_required";
    /** In the smallest unit of `currency`, tax included when collected. */
    amountTotal: number | null;
    /** Lowercase ISO 4217 code, as the provider sends it. */
    currency: string | null;
    priceId: string | null;
};

/** One calendar month in UTC, `[periodStart, periodEnd)`. */
export type BillingFunnelMonthDTO = {
    periodStart: string;
    periodEnd: string;
    /** Profiles created in the month, soft-deleted ones included. */
    signUps: number;
    /** First paid invoice of a subscription; a free trial start counts. */
    newSubscriptions: number;
    /** One-off purchases paid in the month, refunded later or not. */
    oneTimePurchases: number;
};

export type BillingConversionDTO = {
    current: BillingFunnelMonthDTO;
    previous: BillingFunnelMonthDTO;
};

export type BillingSummaryDataDTO = {
    recentActivations: BillingActivationDTO[];
    plans: BillingPlanCountDTO[];
    revenue: BillingRevenueDTO;
    conversion: BillingConversionDTO;
};
```

Resposta de exemplo do `GET /payments/summary` (só o campo novo):

```json
{
  "data": {
    "enabled": true,
    "conversion": {
      "current":  { "periodStart": "2026-12-01T00:00:00.000Z", "periodEnd": "2027-01-01T00:00:00.000Z", "signUps": 42, "newSubscriptions": 5, "oneTimePurchases": 2 },
      "previous": { "periodStart": "2026-11-01T00:00:00.000Z", "periodEnd": "2026-12-01T00:00:00.000Z", "signUps": 37, "newSubscriptions": 3, "oneTimePurchases": 0 }
    }
  }
}
```

Resposta de exemplo do `POST /payments/checkout/confirm`:

```json
{ "data": { "mode": "subscription", "sessionStatus": "complete", "paymentStatus": "paid", "amountTotal": 4990, "currency": "brl", "priceId": "price_123" } }
```

| `error.code` | status | quando |
|--------------|--------|--------|
| (nenhum novo) | | os existentes seguem: `PAYMENTS_NOT_CONFIGURED` 503, `PAYMENTS_CHECKOUT_SESSION_NOT_FOUND` 404, `PAYMENTS_PROVIDER_UNAVAILABLE` 503, `SUMMARY_INDEX_MISSING` 503 |

### 10.2 `packages/analytics`

`events.ts`:

```ts
export const ANALYTICS_EVENT = {
    signUp: "sign_up",
    generateLead: "generate_lead",
    beginCheckout: "begin_checkout",
    purchase: "purchase",
} as const;

export type AnalyticsItem = {
    item_id: string;
    item_category?: string;
    price?: number;
    quantity?: number;
};

/** Google Analytics terms forbid personal data in events: no e-mail, name or id here. */
export type AnalyticsEventParams = Record<
    string,
    string | number | boolean | AnalyticsItem[]
>;

const TRANSACTION_KEY_PREFIX = "analytics:transaction:";

/** Storage can throw (private mode, quota): a lost marker only risks one duplicate. */
export function wasTransactionTracked(storage: Pick<Storage, "getItem"> | null, id: string): boolean
export function markTransactionTracked(storage: Pick<Storage, "setItem"> | null, id: string): void
```

`events-context.tsx`: `TrackAnalyticsEvent` passa a devolver `boolean` (`ignoreEvent` devolve `false`), e entra
`AnalyticsMeasuringContext` (padrão `false`) + `useAnalyticsMeasuring()`.

`provider.tsx` (`:137-161`): `trackEvent` devolve o retorno de `sendAnalyticsEvent`; o provider envolve os filhos também
com `<AnalyticsMeasuringContext.Provider value={Boolean(measuring && gaMeasurementId)}>`.

### 10.3 `packages/shared`

`utils/helpers/formatPlanPrice.ts`: `toMajorUnits(amount: number, currency: string): number | null`, extraindo o
expoente do mesmo `Intl.NumberFormat` que `formatPlanPrice` já usa (`:24-35`); `formatPlanPrice` passa a chamá-lo.

### 10.4 API: pseudo-diffs

`apps/api/app/(routes)/payments/checkout/confirm/route.ts`:

```diff
+const priceIdOf = (session: Stripe.Checkout.Session): string | null => {
+    if (session.mode === "payment") {
+        return readPurchaseMetadata(session)?.priceId ?? null;
+    }
+    const subscription =
+        session.subscription && typeof session.subscription === "object"
+            ? session.subscription
+            : null;
+    return subscription?.items.data[0]?.price.id ?? null;
+};
+
 const toCheckoutConfirmationDTO = (session, mode) => ({
     mode,
     sessionStatus: session.status ?? "open",
     paymentStatus: session.payment_status,
+    amountTotal: session.amount_total ?? null,
+    currency: session.currency ?? null,
+    priceId: priceIdOf(session),
 });
```

`apps/api/(shared)/lib/billing-summary.ts`:

```diff
+export function previousUtcMonthRange(now: Date) {
+    return utcMonthRange(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1)));
+}
+
+async function countFunnelMonth(range: { start: Date; end: Date }): Promise<BillingFunnelMonthDTO> {
+    const [signUps, newSubscriptions, oneTimePurchases] = await Promise.all([
+        userRepository.countCreatedBetween(range.start, range.end),
+        subscriptionActivationRepository.countActivatedBetween(range.start, range.end),
+        purchaseRepository.countPaidBetween(range.start, range.end),
+    ]);
+    return { periodStart: range.start.toISOString(), periodEnd: range.end.toISOString(), signUps, newSubscriptions, oneTimePurchases };
+}
@@ buildBillingSummary
-    const [activations, planCounts, monthRows, trackingSince] = await Promise.all([
+    const previousMonth = previousUtcMonthRange(now);
+    const [activations, planCounts, monthRows, trackingSince, current, previous] = await Promise.all([
         ...,
+        countFunnelMonth(month),
+        countFunnelMonth(previousMonth),
     ]);
@@ return
+        conversion: { current, previous },
```

Repositórios (cada um, mesmo formato):

```ts
async countCreatedBetween(start: Date, end: Date): Promise<number> {
    return this.countQuery(
        this.db.collection(this.table).where("createdAt", ">=", start).where("createdAt", "<", end)
    );
}
```

`countActivatedBetween` em `subscription-activation.repository.ts` (campo `activatedAt`) e `countPaidBetween` em
`purchase.repository.ts` (campo `paidAt`).

### 10.5 Front: árvore e pseudo-diffs

```
apps/app/
  shared/lib/checkoutAnalytics.ts                         (novo) buildBeginCheckoutParams, buildPurchaseEventParams, shouldConfirmCheckoutReturn
  shared/lib/billingInsights.ts                           (+ conversionRate)
  shared/components/ui/MetricStrip.tsx                    (+ displayValue?: string)
  app/[locale]/(authenticated)/(common)/(pages)/account/
    (hooks)/usePaymentsMutations.tsx                      (+ begin_checkout no onSuccess)
    (hooks)/useConfirmCheckoutSession.tsx                 (+ purchase no onSuccess)
    (components)/AccountBillingPanel.tsx                  (regra de confirmação)
    (components)/AccountPurchasesSection.tsx              (regra de confirmação)
  app/[locale]/(authenticated)/(admin)/admin/(pages)/
    (components)/ConversionFunnelCard.tsx                 (novo)
    (components)/BillingInsightsSection.tsx               (renderiza o cartão, esqueleto)
```

`queryKeys` não muda (a seção usa `queryKeys.payments.summary()`, `queryKeys.ts:95`); o prefetch RSC da home já existe
(`page.tsx`).

`checkoutAnalytics.ts`:

```ts
export function shouldConfirmCheckoutReturn(input: {
    awaiting: boolean;
    measuring: boolean;
    alreadyTracked: boolean;
}): boolean {
    return input.awaiting || (input.measuring && !input.alreadyTracked);
}

export function buildPurchaseEventParams(
    sessionId: string,
    confirmation: CheckoutConfirmationDTO
): AnalyticsEventParams | null {
    // complete + paid + amountTotal + currency, senão null
}
```

`useConfirmCheckoutSession.tsx`:

```diff
+    const trackEvent = useAnalyticsEvent();
     const { mutate } = useMutation({
         mutationFn: (id: string) => apiClient.payments.confirmCheckout({ sessionId: id }),
+        onSuccess: (confirmation, id) => {
+            const params = buildPurchaseEventParams(id, confirmation);
+            if (!params || wasTransactionTracked(safeLocalStorage(), id)) return;
+            if (trackEvent(ANALYTICS_EVENT.purchase, params)) {
+                markTransactionTracked(safeLocalStorage(), id);
+            }
+        },
         onSettled: ...
```

`AccountBillingPanel.tsx` (`useCheckoutReturn`, `:378-394`):

```diff
-    useConfirmCheckoutSession(sessionId, awaiting && accountLoaded && canConfirm);
+    const measuring = useAnalyticsMeasuring();
+    const returned = checkoutOutcome === "success" && Boolean(sessionId);
+    const confirmable = returned && shouldConfirmCheckoutReturn({
+        awaiting,
+        measuring,
+        alreadyTracked: sessionId ? wasTransactionTracked(safeLocalStorage(), sessionId) : true,
+    });
+    useConfirmCheckoutSession(sessionId, confirmable && accountLoaded && canConfirm);
```

`useCheckoutReturn` recebe `checkoutOutcome`. `AccountPurchasesSection.tsx` (`:176-186`) recebe a mesma regra com
`purchaseOutcome === "success"` e `!purchases.isLoading`. `safeLocalStorage()` devolve `null` no servidor ou quando o
acesso lança; mora em `checkoutAnalytics.ts`.

`usePaymentsMutations.tsx`:

```diff
+    const trackEvent = useAnalyticsEvent();
     const checkoutMutation = useMutation({
         ...,
-        onSuccess: ({ url }) => window.location.assign(url),
+        onSuccess: ({ url }, { priceId }) => {
+            trackEvent(ANALYTICS_EVENT.beginCheckout, buildBeginCheckoutParams(priceId, "subscription"));
+            window.location.assign(url);
+        },
```

e o mesmo em `purchaseMutation` com `"one_time"`.

`BillingInsightsSection.tsx`:

```diff
         if (isWithoutAnySale(summary)) {
-            return (<Empty …/>);
+            return (<>
+                <ConversionFunnelCard conversion={summary.conversion} copy={billingCopy.conversion} locale={locale} />
+                <Empty …/>
+            </>);
         }
         return (<>
+            <ConversionFunnelCard … />
             {/* alerta missingInvoiceEvent e grid atuais */}
```

### 10.6 i18n

`packages/internationalization/translations/apps/app/pages/admin/home.ts`, dentro de `billing`, nos três idiomas:

```ts
conversion: {
    title: "Conversão em {month}",
    description:
        "Cadastros do mês contra novas assinaturas, em UTC. O denominador é cadastro, não visita: visitas e o funil completo ficam no Google Analytics.",
    signUps: "Cadastros",
    newSubscriptions: "Novas assinaturas",
    newSubscriptionsHint: "Primeira fatura paga. Início de teste grátis conta.",
    oneTimePurchases: "Compras avulsas",
    rate: "Conversão",
    rateEmpty: "Sem cadastro no mês.",
    previous: "Em {month}: {value}",
},
```

en: "Conversion in {month}", "Sign-ups this month against new subscriptions, in UTC. The denominator is sign-ups, not
visits: visits and the full funnel live in Google Analytics.", "Sign-ups", "New subscriptions", "First paid invoice. A
free trial start counts.", "One-off purchases", "Conversion", "No sign-ups this month.", "In {month}: {value}".

es: "Conversión en {month}", "Registros del mes frente a nuevas suscripciones, en UTC. El denominador es el registro,
no la visita: las visitas y el embudo completo están en Google Analytics.", "Registros", "Nuevas suscripciones",
"Primera factura pagada. El inicio de una prueba gratuita cuenta.", "Compras únicas", "Conversión", "Sin registros
este mes.", "En {month}: {value}".

Com `rateEmpty` presente, a célula de conversão usa ele como `hint` e "—" como valor; o mês anterior vai em seguida
quando houver. Nenhum `apiErrors` novo. Paridade pela skill `/i18n-sync`.

### 10.7 Documentação

- `docs/PAYMENTS.md`: seção nova "## Métricas do funil" antes de "## Fora do corte", com: (a) os dois eventos, quando
  saem e quando não saem (consentimento, teste grátis, Boleto/Pix pendente, aba fechada); (b) o cartão de conversão e
  o que cada número conta, incluindo teste grátis em novas assinaturas e contas apagadas saindo da contagem; (c) churn,
  MRR, conversão de teste e retenção por coorte no Dashboard da Stripe (Billing → visão geral de análise), com o link
  `https://docs.stripe.com/billing/subscriptions/analytics` da spec; (d) a exploração de funil no GA4 (Explorar →
  Exploração de funil, passos `page_view`, `sign_up`, `begin_checkout`, `purchase`), com o aviso de que o GA4 só conta
  quem consentiu e que o número de receita é o da Stripe. Atualizar as linhas 21 e 25 (contrato e resumo do admin) e,
  em "Fora do corte", trocar "receita avulsa na home do admin" para deixar claro que a contagem entra e a receita não.
- `docs/PRE-PRODUCTION.md` item 19: `begin_checkout` e `purchase` na lista de eventos a conferir no GA4, e o teste no
  DebugView.
- `docs/FORKING.md:494-499`: o exemplo do hook usa `purchase`, que agora é do core. Trocar por um evento de domínio
  (ex.: `trackEvent("share", { content_type: "report" })`) e citar os quatro eventos do core.
- `docs/ROPA.md`: conferir se a atividade de analytics lista eventos e, se listar, acrescentar os dois.

### 10.8 Ordem de implementação e commits

1. `feat(sdk): checkout confirmation amount and funnel counts in billing summary`
2. `feat(analytics): begin_checkout and purchase events with transaction marker`
3. `feat(shared): convert minor currency units to major`
4. `feat(api): return amount, currency and price on checkout confirmation`
5. `feat(api): monthly sign-ups and first payments in billing summary`
6. `feat(app): send begin_checkout and purchase on checkout`
7. `feat(app): conversion card on admin home`
8. `feat(internationalization): admin conversion card copy`
9. `docs: funnel metrics in payments guide`
10. `docs(features): conversion-funnel-metrics`

Testes acompanham o commit que cobrem.

### 10.9 Env nova

Nenhuma. Usa `NEXT_PUBLIC_GA_MEASUREMENT_ID` (app) e as chaves da Stripe que já existem.

### 10.10 Pré-requisitos manuais de infra (não bloqueiam a entrega)

- GA4: marcar `purchase` e `begin_checkout` como eventos principais (o GA4 pode já trazer `purchase` marcado; conferir)
  e validar uma compra de teste no DebugView. Vai para o item 19 do `PRE-PRODUCTION.md`.
- Stripe: nenhum evento de webhook novo; os números do cartão dependem de `invoice.paid` e
  `checkout.session.completed`, já exigidos.
- Firestore: nenhum índice novo (contagens em campo único).

## Perguntas em aberto

Decididas sem perguntar nesta rodada do `/cycle`. Cada uma traz as opções, a adotada e o porquê.

1. **De onde vêm valor e moeda do `purchase`.** Opções: estender a resposta da confirmação com `amount_total` e
   `currency` da sessão; montar no cliente com o preço de lista do plano ou da compra já carregados. Adotada: a
   resposta da confirmação. É o valor que a Stripe cobrou, com cupom e moeda regional; o preço de lista do card mente
   nesses dois casos (`PAYMENTS.md:403-404`). Alternativa descartada: dados locais.
2. **Webhook chega antes da volta.** Opções: aceitar perder o `purchase` nesse caso; rodar a confirmação também quando
   a conta já reflete a compra, uma vez por sessão e só com medição ligada. Adotada: a segunda. O caso é comum e a
   chamada é idempotente (`billing-sync.ts:359-366`). Sem GA ou sem consentimento o comportamento é o de hoje. Custo:
   uma leitura extra à Stripe na primeira volta de quem consentiu. Alternativa descartada: rodar sempre, que chamaria a
   Stripe a cada recarga da URL de volta mesmo sem analytics.
3. **O que entra na razão.** A spec diz "razão entre primeiros pagamentos e cadastros". Opções: novas assinaturas ÷
   cadastros; (novas assinaturas + compras avulsas) ÷ cadastros. Adotada: só assinaturas. Compra avulsa não é
   "primeiro pagamento" (a mesma pessoa compra produtos diferentes), e somar as duas misturaria unidades. As compras
   aparecem ao lado, sem entrar na razão.
4. **Teste grátis conta como nova assinatura?** Opções: contar `subscriptionActivation` como está (teste conta);
   filtrar por fatura com valor, o que exige gravar o valor na ativação ou cruzar com `paidInvoice`. Adotada: como está,
   com a dica "início de teste grátis conta". O `PAYMENTS.md:407-410` já registra a separação como "para quando um
   produto pedir". O nome do campo é `newSubscriptions`, e não `firstPayments`, para não prometer o que não conta.
5. **Cadastro inclui conta soft-deletada e admin?** Adotada: sim, sem filtro. Filtrar `deletedAt` ou `type` exige índice
   composto novo; o desvio são poucas contas. Conta apagada de vez pela exclusão some da contagem; fica documentado.
6. **Quando sai o `begin_checkout`.** Opções: no clique; no sucesso da criação da sessão. Adotada: no sucesso. Conta só
   checkout que existiu de fato; recusa da API (já assina, produto já comprado) não infla o funil.
7. **`value` no `begin_checkout`.** Adotada: sem `value`, só `items`. O valor certo só existe depois da Stripe; mandar
   o de lista daria um número diferente do `purchase`.
8. **`purchase` em `no_payment_required`.** Adotada: não envia. Teste grátis e cupom de 100 % não são pagamento; enviar
   `purchase` com valor 0 distorceria a conversão do GA4.
9. **Dedupe entre recargas.** Opções: só o `useRef` atual; `sessionStorage`; `localStorage`. Adotada: `localStorage`,
   gravado só depois de um envio (portanto com consentimento). Cobre outra aba e recarga. Alternativa descartada:
   confiar no dedupe do GA4 por `transaction_id`, que não fica sob controle do core.
10. **Onde fica o cartão.** Opções: dentro da seção de cobrança, no mesmo `GET /payments/summary`; seção própria com rota
    nova. Adotada: dentro da cobrança. A spec lista `billing-summary.ts` em `contends_on` e "campos novos no resumo do
    admin"; nenhuma rota nova. Custo: fork sem Stripe configurada não vê cadastros por mês, o que é coerente com a spec
    (modo `subscription`).
11. **Cartão com zero vendas.** Adotada: aparece acima do `Empty`. Zero assinaturas contra N cadastros é o dado que
    decide congelar o fork.
12. **Reaproveitar `MetricStrip`.** Adotada: sim, com `displayValue?: string` opcional para o percentual. Alternativa
    descartada: componente próprio de quatro números, que duplicaria a faixa (`DESIGN.md:190` manda montar com as peças
    do painel).
13. **Fora do MVP, para outra rodada se um fork pedir:** `purchase` pelo Measurement Protocol (cobre Boleto/Pix e aba
    fechada); evento `refund`; separar teste grátis de primeira fatura paga; cadastros por mês fora do modo
    `subscription`.
