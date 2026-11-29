# Plano: cobrança internacional opcional (pagamento assíncrono, moeda por região, Stripe Tax)

Spec de origem: `specs/features/international-billing.md` (status `proposed`, esforço G). Rodada autônoma do
`/cycle`: as decisões seguem a escada spec → padrão do repo → menor raio de impacto, e as que não vieram da
spec estão em "Perguntas em aberto" com a opção adotada.

As três fatias entram num plano só, na ordem **3 → 2 → 1** que a spec recomenda. Cada fatia é separável em
commits próprios e funciona sem as outras. A fatia 3 não tem chave (reage a eventos que só existem quando o
fork liga um método assíncrono no Dashboard); as fatias 2 e 1 são opt-in por variável de ambiente na
`apps/api`, e sem a variável a sessão de Checkout é idêntica à de hoje.

Contexto do working tree: a branch `feat/cycle-remaining-specs` já carrega `observability-logging`,
`social-sign-in-providers` e `account-security-mfa`. Arquivos que essas features mudaram e este plano também
toca (`apps/api/env.ts`, `apps/api/.env.example`, `docs/PRE-PRODUCTION.md`, `apps/api/(shared)/lib/account-erasure.ts`,
o webhook de pagamentos, que ganhou `alertEvent`) recebem só acréscimos. A próxima spec, `one-time-purchase`,
disputa `billing.ts`, `billing-state.ts` e o webhook e vai reaproveitar o tratamento assíncrono; por isso o
estado do pagamento pendente é desenhado por sessão de Checkout, com `mode` `subscription` ou `payment`, e não
preso à assinatura.

---

## Etapa 1: análise

### 1. Contexto

**Problema.** Hoje o checkout cobra numa moeda só, não calcula imposto e não conhece pagamento que confirma
depois. Um fork que liga Boleto ou Pix no Dashboard já recebe esses métodos no Checkout de assinatura (o core
não fixa `payment_method_types`, `apps/api/(shared)/lib/billing.ts:130-140`), mas:

- o webhook trata só `checkout.session.completed` para ligar o cliente, e os eventos `async_payment_*`,
  `invoice.payment_failed` e `mandate.updated` caem no `default` (`apps/api/app/(routes)/webhooks/payments/route.ts:264-268`);
- o checkout recusa só assinatura viva (`apps/api/app/(routes)/payments/checkout/route.ts:41`), e
  `LIVE_SUBSCRIPTION_STATUSES` não inclui `incomplete` (`packages/sdk/src/types/payments/payments.ts:20-26`),
  então um boleto esperando compensação não impede um segundo checkout;
- a aba de cobrança só conhece `past_due`/`unpaid` e assinatura viva
  (`apps/app/.../account/(components)/AccountBillingPanel.tsx:39-48`, `:302-325`), e a espera pós-checkout
  depende de `?checkout=success` (`(hooks)/useCheckoutConfirmation.tsx:12-30`).

Na moeda, a landing e a aba mostram `unit_amount`/`currency` do `Price` (`billing-state.ts:83-84`) e o card da
assinatura lê o valor do preço, não da assinatura (`billing-state.ts:50-51`). No imposto, a sessão não passa
`automatic_tax`, `tax_id_collection` nem `billing_address_collection`, e a fatura paga grava `amount_paid`
(`billing-state.ts:123`), que inclui imposto cobrado por fora.

**Objetivo por fatia.**

| Fatia | Valor observável | Chave |
|-------|------------------|-------|
| 3. Pagamento assíncrono | Boleto/Pix pendente aparece como "pagamento pendente" na aba, um segundo checkout é recusado no servidor, compensação e falha mudam o estado e avisam no sino | nenhuma |
| 2. Moeda por região | A `/pricing` e a aba mostram a moeda escolhida por país/idioma, e o Checkout cobra essa moeda; o card da assinatura mostra a moeda cobrada | `BILLING_CURRENCY_BY_COUNTRY` / `BILLING_CURRENCY_BY_LOCALE` |
| 1. Stripe Tax | Checkout calcula imposto, pede endereço e ID fiscal; a receita do admin não conta imposto | `BILLING_AUTOMATIC_TAX_ENABLED` |

**Fora de escopo** (o "Fora do corte" da spec vale inteiro): NF-e/NFS-e, merchant of record, validação
assíncrona do ID fiscal, alíquota manual, seletor de moeda na landing e troca de moeda de assinatura
existente, métodos só com `send_invoice`, novo mandato Pix na troca de plano, IOF do Pix, compra avulsa com
Boleto/Pix (é da `one-time-purchase`, que reaproveita a fatia 3). Também fica fora: lista fixa de métodos no
código (quem decide é o Dashboard) e mudança da regra do gate de plano.

**Corte de MVP.** As três fatias como a spec descreve, com dois ajustes de corte registrados em "Perguntas em
aberto": o "caminho para concluir o pagamento" vira o botão do Customer Portal (sem link direto do boleto), e
`mandate.updated`/`invoice.payment_failed` passam a ser reconhecidos e registrados em log, sem gravar estado
próprio, porque a mudança de estado já chega por `customer.subscription.updated`.

### 1.1 Fontes

- Spec `specs/features/international-billing.md` (lida inteira) e a nota de pesquisa citada por ela.
- `docs/PAYMENTS.md`, skill `payments-flow`, `docs/PRE-PRODUCTION.md` §12 (`:631-760`), `.claude/cycle-policy.md`.
- Tipos do SDK da Stripe instalado (`stripe@19.1.0`): `Invoice.total_taxes` (`types/Invoices.d.ts:439`),
  `Price.currency_options` (`types/Prices.d.ts:67`), `Checkout.Session.payment_status`
  (`types/Checkout/Sessions.d.ts:247`), `Subscription.currency` (`types/Subscriptions.d.ts:90`), parâmetro
  `currency` da sessão (`types/Checkout/SessionsResource.d.ts:57`), eventos `checkout.session.async_payment_succeeded`,
  `invoice.payment_failed` e `mandate.updated` (`types/EventTypes.d.ts:854`, `:1852`, `:2365`).

**Referências não lidas / não medidas.** Nada foi medido na sandbox da Stripe nesta rodada. Ficam como 🔒,
para o fork ou para quem tiver conta de teste: (a) se a assinatura com Boleto/Pix nasce `incomplete` ou
`active`; (b) se o `checkout.session.completed` de Boleto chega com `payment_status: "unpaid"`; (c) se o
payload de `customer.subscription.*` traz `price.currency_options`; (d) se o Checkout sem `currency`
localiza sozinho um preço com `currency_options`.

### 1.2 Apps impactados

| App/pacote | Fatia 3 | Fatia 2 | Fatia 1 |
|------------|---------|---------|---------|
| `packages/sdk` | `CheckoutPaymentState(DTO)`, `isCheckoutPaymentPending`, 2 tipos de notificação, campo no `UserDTO`/`AccountDTO` | `PlanCurrencyOptionDTO`, `PlanDTO.currencyOptions?`, query de `listPlans`/`listCatalog` | nenhum (só doc do campo `amountPaid` da receita) |
| `apps/api` | webhook (4 eventos), estado puro + transação, recusa no checkout, mapper, export, expurgo | `billing-currency.ts`, catálogo com `currency_options`, plans/catalog/checkout com moeda, `toSubscriptionState` | sessão com imposto, `taxAmount` na fatura, receita líquida |
| `apps/app` | estado pendente/falho na aba, fim da espera pós-checkout, apresentação das notificações | `listPlans({ locale })`, card atual com moeda da assinatura | nenhum |
| `apps/web` | nenhum | `/pricing` passa país e idioma ao catálogo | nenhum |
| `packages/internationalization` | textos do pendente/falho, 2 notificações, 1 `apiErrors` | nenhum | nenhum |
| docs | `PAYMENTS.md`, `PRE-PRODUCTION.md` §12 | idem | idem + `ROPA.md`, `SUBPROCESSORS.md` |

Área: painel comum (aba `/account?tab=billing`) e landing. Admin só na receita (fatia 1). Modo de produto:
`subscription` apenas; no `simple` nada muda, porque `isBillingEnabled()` já é falso
(`billing.ts:24-30`) e o webhook só recebe evento de quem tem Stripe ligada.

**Desvio da spec na camada.** A spec sugere a escolha de moeda em `@repo/shared`, "reaproveitada pela landing e
pela app". O plano põe a regra só na API (`apps/api/(shared)/lib/billing-currency.ts`): a landing e a app pedem
à API o catálogo já na moeda certa, e o checkout resolve a moeda pela mesma função. Assim o mapa de moedas vive
numa variável só, da `apps/api`, sem duplicar env em três apps, e a política do ciclo pede escopo em `apps/*`.
Detalhe em "Perguntas em aberto".

### 2. Dados (Firestore)

Nenhuma coleção nova. Dois acréscimos:

**`user.checkoutPayment`** (fatia 3), escrito só pelo webhook, numa transação, como `subscription`:

| Campo | Tipo | Default | Por quê |
|-------|------|---------|---------|
| `sessionId` | string | ausente | chave da idempotência por sessão (`cs_…`) |
| `mode` | `"subscription" \| "payment"` | | `payment` reservado para `one-time-purchase` |
| `status` | `"pending" \| "paid" \| "failed"` | | `paid`/`failed` são terminais |
| `subscriptionId` | string \| null | null | liga a sessão à assinatura que ela criou |
| `expiresAt` | Timestamp | `lastEventAt + 7 dias` | teto para um pendente cujo evento final nunca chegou |
| `lastEventAt` | Timestamp | | ordem entre eventos |

Ausente = nenhum pagamento assíncrono. Sem backfill. O campo some com o perfil no expurgo, como os outros.

**`paidInvoice.taxAmount`** (fatia 1): número na menor unidade da moeda, soma de `invoice.total_taxes[].amount`,
`0` quando não há imposto. Documento antigo sem o campo lê como `0`. A leitura da receita passa a selecionar
`taxAmount` e somar `amountPaid - taxAmount`.

**Consultas.** Nenhuma nova. O `checkoutPayment` é lido do perfil que o guard já carregou
(`ctx.subjectProfile`) e escrito por id. `listPaidBetween` (`paid-invoice.repository.ts:57-68`) só acrescenta
`taxAmount` ao `select`. Sem índice novo.

### 3. Contrato `@repo/sdk`

Novo arquivo `packages/sdk/src/types/payments/checkout-payment.ts`, exportado pelo índice de tipos:

```ts
export const CHECKOUT_PAYMENT_STATUSES = ["pending", "paid", "failed"] as const;
export type CheckoutPaymentStatus = (typeof CHECKOUT_PAYMENT_STATUSES)[number];

export type CheckoutPaymentState = {
    sessionId: string;
    mode: "subscription" | "payment";
    status: CheckoutPaymentStatus;
    subscriptionId: string | null;
    expiresAt: Date;
    lastEventAt: Date;
};

export type CheckoutPaymentStateDTO = Omit<CheckoutPaymentState, "expiresAt" | "lastEventAt"> & {
    expiresAt: string;
    lastEventAt: string;
};

/** Pending until the provider confirms or fails it, or until `expiresAt`, whichever comes first. */
export function isCheckoutPaymentPending(
    state: { status?: unknown; expiresAt?: unknown } | null | undefined,
    now: Date
): boolean;
```

`isCheckoutPaymentPending` aceita `Date` ou string ISO em `expiresAt` (a API lê `Date` do mapper, a app lê
string do DTO). Mesma ideia de `planAccessDenial`, que já mora no SDK para API e app decidirem igual.

Em `payments.ts`:

```ts
export type PlanCurrencyOptionDTO = { currency: string; unitAmount: number | null };

export type PlanDTO = {
    // ...campos atuais; unitAmount/currency passam a ser os da moeda escolhida para quem pediu
    /** Every currency the price is sold in, default first. Absent when regional currency is off. */
    currencyOptions?: PlanCurrencyOptionDTO[];
};

export type ListPlansQuery = { locale?: UserPreferences["locale"]; country?: string };
```

`BillingRevenueByCurrencyDTO.amountPaid` muda só o JSDoc: "sem imposto cobrado à parte".

`UserDTO` ganha `checkoutPayment?: CheckoutPaymentState | null`; `AccountDTO` passa a omitir e redeclarar
como `checkoutPayment?: CheckoutPaymentStateDTO | null` (mesmo padrão de `subscription`,
`packages/sdk/src/types/account/account.ts:11-20`).

Notificações (`packages/sdk/src/types/notification/notification.ts:1-21`): `checkoutPaymentConfirmed` e
`checkoutPaymentFailed`, ambos com `Record<string, never>`. Nomes genéricos para a compra avulsa usar.

Actions (`packages/sdk/src/actions/payments/action.ts`): `listPlans(query: ListPlansQuery = {})` e
`listCatalog(query: ListPlansQuery = {})` mandam a query como `params`. Chamada sem argumento continua igual.

**Quem quebra.** Ninguém em tipo: os campos novos são opcionais e os parâmetros têm default. O
`Record<NotificationType, …>` de `apps/app/shared/lib/notifications.ts:18-29` e o dicionário de notificações
obrigam a acrescentar os dois tipos (o typecheck acusa se faltar).

### 4. API

#### 4.1 Fatia 3: pagamento assíncrono

**Estado puro**, em `apps/api/(shared)/lib/checkout-payment-state.ts` (novo, ao lado de `billing-state.ts`
para não alargar o arquivo que `one-time-purchase` também vai mexer):

- `PENDING_CHECKOUT_PAYMENT_TTL_DAYS = 7`: boleto vence em 3 dias por padrão e a compensação leva até 2
  dias úteis; 7 dias cobrem o pior caso sem prender a conta para sempre se o evento final não chegar.
- `toCheckoutPaymentState(session, status, eventCreatedSeconds)`.
- `decideCheckoutPaymentWrite(stored, next)`:
  1. nada gravado → aplica;
  2. outra sessão gravada → aplica se `next.lastEventAt >= stored.lastEventAt`;
  3. mesma sessão já `paid`/`failed` → ignora (`terminal`);
  4. mesma sessão `pending` e próximo `pending` → ignora (`duplicate`);
  5. senão aplica.

  Um `async_payment_succeeded` que chega antes do `completed` aplica `paid` direto, e o `completed` atrasado
  cai na regra 3.

**Repositório.** `userRepository.applyCheckoutPaymentState(id, next)` com o mesmo formato de transação de
`applySubscriptionState` (`user.repository.ts:108-136`), devolvendo `"applied" | "skipped" | "missing"`. Não
precisa devolver o valor anterior: a notificação depende só de a transição ter sido aplicada.

**Mapper.** `NESTED_INSTANTS` em `apps/api/(shared)/mappers/user.mapper.ts:130-134` ganha
`checkoutPayment: ["expiresAt", "lastEventAt"]`. `GET /account` já devolve o documento inteiro mesclado
(`apps/api/app/(routes)/account/route.ts:32`), então o campo chega à app sem mudança na rota.

**Webhook** (`apps/api/app/(routes)/webhooks/payments/route.ts`):

| Evento | Ação nova |
|--------|-----------|
| `checkout.session.completed` | como hoje liga o cliente; se `payment_status === "unpaid"`, grava `checkoutPayment` `pending` |
| `checkout.session.async_payment_succeeded` | grava `paid`; se aplicado, notifica `checkoutPaymentConfirmed` (dedupe `event.id`) |
| `checkout.session.async_payment_failed` | grava `failed`; se aplicado, notifica `checkoutPaymentFailed` (dedupe `event.id`) |
| `invoice.payment_failed` | só log `webhook-invoice-payment-failed` com `billingReason`; o estado vem por `customer.subscription.updated` (`past_due` já notifica) |
| `mandate.updated` | só log `webhook-mandate-updated` com `status`; o mandato não traz o cliente e achar o perfil exigiria reler a Stripe, que a skill proíbe no webhook |

O dono da sessão sai de uma função `findCheckoutOwner(session)` extraída de `linkCheckoutCustomer`
(`route.ts:41-62`): `client_reference_id` → `metadata.profileId` → perfil pelo `customer`. Perfil não achado
segue o padrão: `webhook-profile-not-found`, 200, evento marcado. A idempotência por `event.id` não muda; a
segunda camada é a regra de sessão acima.

Transições de assinatura não duplicam aviso: `incomplete → active` e `incomplete → incomplete_expired` não
geram notificação em `subscriptionNotificationFor` (`subscription-notifications.ts:47-74`: `incomplete` não
está em `PAYMENT_PENDING`, não é `canceled`, e `recovered` é falso). Um teste fixa isso.

**Checkout** (`apps/api/app/(routes)/payments/checkout/route.ts:39-46`): depois da recusa de assinatura viva,
recusa com 409 `PAYMENTS_CHECKOUT_PAYMENT_PENDING` quando
`isCheckoutPaymentPending(profile.checkoutPayment, now) || profile.subscription?.status === "incomplete"`.
O `incomplete` cobre o caso em que o evento da sessão não chegou mas o da assinatura sim. A função de recusa
fica em `checkout-payment-state.ts` (`refusePendingCheckout(profile, now)`), para a compra avulsa chamar.

**Expurgo e arquivamento.** Hoje cancelam só assinatura viva (`account-erasure.ts:181-187`,
`users/[id]/route.ts:78-79`). Uma assinatura `incomplete` de quem apagou a conta seria ativada quando o boleto
compensasse, cobrando um cliente sem perfil. Ambos passam a cancelar também `incomplete`, por um helper
`isCancellableSubscription` em `billing-state.ts` (`isLiveSubscription(s) || s.status === "incomplete"`). A
Stripe aceita cancelar assinatura `incomplete`; `resource_missing` continua contando como feito.

**Exportação.** `account-export.ts:58-77` leva `checkoutPayment` como leva `subscription`, `null` quando ausente.

#### 4.2 Fatia 2: moeda por região

**Config** (`apps/api/env.ts`, só acréscimo, string vazia = ausência com `||`):

```
BILLING_CURRENCY_BY_COUNTRY="BR:brl,PT:eur,US:usd"
BILLING_CURRENCY_BY_LOCALE="pt-br:brl,en:usd,es:eur"
```

Ligada quando qualquer uma das duas tem ao menos uma entrada válida. Entrada malformada é ignorada (país com
2 letras maiúsculas, idioma em `locales`, moeda com 3 letras minúsculas).

**Regra**, `apps/api/(shared)/lib/billing-currency.ts` (novo):

- `isRegionalCurrencyEnabled()`;
- `resolveBillingCurrency({ country, locale }): string | null` → país primeiro, idioma depois, `null` se nada
  casa;
- `countryFromRequest(req)` lê `x-vercel-ip-country` (a Vercel sobrescreve esse header na borda; fora da
  Vercel ele pode vir do cliente, o que só muda qual das moedas cadastradas pelo fork aparece);
- `localizePlan(plan, currency)`: se `currency` está em `plan.currencyOptions`, troca `unitAmount`/`currency`;
  senão devolve o plano na moeda padrão.

**Catálogo.** `listPlans` (`billing.ts:52-68`) expande `data.currency_options` só com a fatia ligada;
`toPlanDTO` (`billing-state.ts:63-88`) monta `currencyOptions` (moeda padrão primeiro, depois as de
`currency_options` em ordem alfabética) quando o preço traz o campo. O cache de uma hora
(`plan-catalog-cache.ts`) guarda a lista com todas as opções e a escolha da moeda acontece depois, por
requisição, sem chamada nova à Stripe. Desligada, `toPlanDTO` não preenche `currencyOptions` e a resposta é a
de hoje.

- `GET /payments/catalog?locale=&country=` (landing): o país vem do parâmetro, porque quem chama é o servidor
  da landing e o header seria o país do datacenter. Parâmetro inválido conta como ausente (a landing nunca pode
  quebrar por isso).
- `GET /payments/plans?locale=` (app): o país vem do header da requisição, que é do navegador da pessoa.
- `POST /payments/checkout`: resolve a moeda com o header e `body.locale`; `findRecurringPrice` expande
  `currency_options`; com a fatia ligada a sessão recebe `currency` explícito (a escolhida se o preço a tem,
  senão a padrão do preço). Passar sempre a moeda com a fatia ligada evita que o Checkout localize por conta
  própria e cobre uma moeda diferente da que a aba mostrou. Desligada, `currency` não vai.

**Card da assinatura.** `toSubscriptionState` (`billing-state.ts:38-60`) passa a gravar
`currency: subscription.currency ?? price.currency` e `unitAmount` da mesma moeda:
`price.unit_amount` quando as moedas coincidem, `price.currency_options?.[moeda]?.unit_amount ?? null`
quando não. Com uma moeda só, o resultado é o de hoje. Se o payload não trouxer `currency_options` (🔒 a
medir), o valor fica `null` e a app completa pelo `currencyOptions` do catálogo.

#### 4.3 Fatia 1: Stripe Tax

`BILLING_AUTOMATIC_TAX_ENABLED="true"` liga; qualquer outro valor, vazio incluído, desliga (padrão de
`EMAIL_LINK_SIGN_IN_ENABLED`, `env.ts:29-30`). Com a chave, `createCheckoutSession` acrescenta:

```ts
automatic_tax: { enabled: true },
billing_address_collection: "required",
tax_id_collection: { enabled: true },
customer_update: { address: "auto", name: "auto" },
```

`customer_update` é exigido pela Stripe quando a sessão usa um `customer` existente com coleta de endereço e de
ID fiscal, e é o que grava endereço, nome da empresa e ID fiscal no cliente da Stripe. Nada disso vai para o
perfil.

`toPaidInvoiceRecord` (`billing-state.ts:107-127`) ganha `taxAmount` (soma de `invoice.total_taxes`, `0` sem
o campo); `paidInvoiceRepository.recordOnce` grava; `listPaidBetween` seleciona `taxAmount` e `toPaidAmount`
devolve `amountPaid - taxAmount`. Vale para preço com imposto incluso e por fora, porque `total_taxes`
informa o imposto nos dois casos.

#### 4.4 Validação na borda

`apps/api/(shared)/validation/payments.schema.ts`: `listPlansQuerySchema` (`locale` enum opcional, `country`
`/^[A-Z]{2}$/` opcional) com `parseListPlansQuery(searchParams)` que descarta campo inválido em vez de
responder 400. O corpo do checkout não muda: moeda nunca vem do cliente, é sempre resolvida no servidor.

#### 4.5 Erros

| `error.code` | Status | Quando |
|--------------|--------|--------|
| `PAYMENTS_CHECKOUT_PAYMENT_PENDING` | 409 | checkout com pagamento assíncrono pendente não expirado, ou assinatura `incomplete` |
| `PAYMENTS_PROVIDER_UNAVAILABLE` (existente) | 503 | Stripe recusa a sessão, inclusive moeda diferente da que o cliente já tem preso |

Um código novo, nos 3 idiomas em `apiErrors` (`packages/internationalization/translations/packages/shared/utils.ts`).

### 5. Front

**`apps/app`, aba de cobrança** (`AccountBillingPanel.tsx`):

- `pendingPayment = isCheckoutPaymentPending(account.checkoutPayment, new Date()) || subscription?.status === "incomplete"`.
- Sem assinatura viva e com `pendingPayment`: no lugar da `PlanList`, um `PendingPaymentCard` (componente
  interno do mesmo arquivo, como `CurrentPlanCard`) com título "Pagamento pendente", texto explicando que o
  boleto ou o Pix chega por e-mail e pode levar até 3 dias úteis para compensar, e o botão "Ver faturas" que
  abre o portal (`portalMutation`, mesmo desabilitado sob personificação). Sem `stripeCustomerId` o botão não
  aparece.
- Assinatura viva e `pendingPayment` (caso em que a Stripe faz a assinatura nascer `active`): o
  `CurrentPlanCard` ganha uma linha `billingCopy.paymentPendingHint`.
- `checkoutPayment.status === "failed"` e sem assinatura viva: `Alert` acima da `PlanList` com
  `billingCopy.paymentFailed`; os planos voltam a ser assináveis.
- `awaitingConfirmation` (`:268-269`) passa a ser `success && !live && !pendingPayment`, para a espera
  terminar quando o pendente aparecer; o `CheckoutNotice` mostra `checkoutPaymentPending` nesse caso.
- `useListPlans` passa `{ locale }`; `queryKeys.payments.plans(locale)` inclui o idioma
  (`apps/app/shared/lib/queryKeys.ts:87`).
- `CurrentPlanCard`: se `subscription.unitAmount` vier `null`, procura no plano do catálogo com o mesmo
  `priceId` a opção da moeda da assinatura.

Quem pagou com boleto e não voltou pelo `success_url` vê o estado ao abrir a aba: ele vem de `GET /account`.

**`apps/app`, notificações**: `notificationPresentation` ganha `checkoutPaymentConfirmed` (`info`) e
`checkoutPaymentFailed` (`error`), os dois com `href` da aba de cobrança.

**`apps/web`, `/pricing`** (`apps/web/app/[locale]/pricing/page.tsx:31-37`, `apps/web/shared/lib/planCatalog.ts:23-38`):
`loadPlanCatalog({ locale, country })`, com `country` lido de `headers().get("x-vercel-ip-country")`. O
`PlanCard` não muda: recebe `unitAmount`/`currency` já escolhidos. A página já pede o catálogo a cada visita
(`docs/PAYMENTS.md:68`); o `/develop` confere no `pnpm --filter web build` que a rota já era dinâmica antes de
ler o header e, se não era, registra o desvio no handoff.

Direção visual: superfície de operar. O elemento que vence a tela no estado pendente é a frase de status com
o prazo; o botão do portal é secundário (`variant="outline"`, como o "Gerenciar" de hoje). Badge do pendente
usa a variante `secondary`, a mesma de status neutro (`AccountBillingPanel.tsx:50-57`), não a destrutiva:
pendente não é falha. Nenhum componente novo no design system.

### 5.4 i18n

Em `packages/internationalization/translations/apps/app/pages/common/account.ts` (bloco `billing`), nos 3
idiomas: `pendingPaymentTitle`, `pendingPaymentDescription`, `pendingPaymentAction`, `paymentPendingHint`,
`paymentFailed`, `checkoutPaymentPending`, e `status.incomplete` se ainda não existir (o mapa `status` é
indexado por `SubscriptionStatus`, então já deve ter as 8 chaves; o `/develop` confere).

Em `translations/apps/app/shared/notifications.ts`: `types.checkoutPaymentConfirmed` e
`types.checkoutPaymentFailed` (`title`, `body`).

`apiErrors`: `PAYMENTS_CHECKOUT_PAYMENT_PENDING`.

Usar a skill `/i18n-sync`; o teste de paridade de `@repo/internationalization` fecha.

### 6. Autorização e segurança

- Rotas mantêm os guards: `requireCommonPanelApi` em plans/checkout/portal; catalog sem guard, como hoje.
- Perfil sempre `ctx.subjectProfile`; moeda, país e imposto nunca vêm do corpo. A recusa de checkout pendente
  é no servidor; a UI só antecipa.
- Personificação: checkout e portal continuam 403 `AUTH_REQUEST_IMPERSONATION_READ_ONLY`; o admin
  personificando vê o estado pendente da pessoa, com os botões desabilitados.
- Webhook: só o que passou por `constructEvent`; nenhuma releitura da Stripe nos eventos novos. Os logs novos
  levam tipo, `billingReason` e `status`, nunca e-mail, endereço ou ID fiscal.
- Dados novos na Stripe (fatia 1): endereço, nome da empresa e ID fiscal. Ficam só lá; `ROPA.md` e
  `SUBPROCESSORS.md` passam a listá-los e a dizer que o titular os corrige no Customer Portal.

### 7. Testes (Vitest, sem chave Stripe real)

Todos no nível unitário/rota com mocks já usados em `apps/api/__tests__/paymentsCheckoutRoute.test.ts` e
`paymentsWebhookRoute.test.ts`. Nenhum exige emulador.

| Arquivo | Nível | Cobre |
|---------|-------|-------|
| `apps/api/__tests__/checkoutPaymentState.test.ts` (novo) | lógica pura | as 5 regras de `decideCheckoutPaymentWrite`, `toCheckoutPaymentState`, `isCheckoutPaymentPending` com `expiresAt` passado/futuro e string/Date |
| `paymentsWebhookRoute.test.ts` | rota | `completed` `unpaid` grava pendente; `completed` `paid` não grava; `async_payment_succeeded`/`failed` gravam e notificam uma vez; redelivery não notifica; `invoice.payment_failed` e `mandate.updated` respondem 200 sem `webhook-unhandled-event`; perfil não achado |
| `subscriptionNotifications.test.ts` | lógica pura | `incomplete → active` e `incomplete → incomplete_expired` sem aviso |
| `userRepositoryBilling.test.ts` | repositório com db mockado | `applyCheckoutPaymentState` aplica/ignora/missing |
| `paymentsCheckoutRoute.test.ts` | rota | 409 `PAYMENTS_CHECKOUT_PAYMENT_PENDING` com pendente e com `incomplete`; pendente expirado passa; `failed` passa; **desligado**: `checkout.sessions.create` recebe exatamente o objeto de hoje (`toEqual`, sem `currency`, sem `automatic_tax`); fatia 2 ligada: `currency` presente; fatia 1 ligada: os 4 campos de imposto |
| `accountErasure.test.ts`, `usersAdminDeleteBilling.test.ts` | lógica/rota | `incomplete` é cancelada |
| `accountExportRoute.test.ts` | rota | `checkoutPayment` exportado, `null` quando ausente |
| `apps/api/__tests__/billingCurrency.test.ts` (novo) | lógica pura | parse das duas envs (vazia, malformada, válida), país antes de idioma, `localizePlan` com moeda ausente |
| `billingState.test.ts` | lógica pura | `toPlanDTO` com e sem `currency_options`; `toSubscriptionState` com moeda da assinatura ≠ do preço; `toPaidInvoiceRecord.taxAmount` com e sem `total_taxes` |
| `paymentsCatalogRoute.test.ts`, `paymentsPlansRoute.test.ts` | rota | desligado: resposta igual à de hoje e `prices.list` sem `currency_options`; ligado: moeda por `country` (catalog) e por header (plans); `country` inválido ignorado |
| `planCatalogCache.test.ts` | lógica | duas moedas diferentes sobre o mesmo cache não chamam a Stripe duas vezes |
| `billingSummary.test.ts` | lógica | receita soma `amountPaid - taxAmount`; documento sem `taxAmount` conta inteiro |
| `apps/app/__tests__/accountBillingPanel.test.tsx` | componente | pendente sem assinatura (card + portal, sem planos); `incomplete`; pendente expirado mostra planos; `failed` mostra alerta + planos; personificação desabilita; volta com `?checkout=success` e pendente encerra a espera |
| `apps/app/__tests__/notificationCopy.test.ts` | lógica | os 2 tipos novos têm texto e `href` |
| `apps/web/__tests__/planCatalog.test.ts`, `pricingPage.test.tsx` | lógica/componente | `country`/`locale` repassados; sem header, sem `country` |

Paridade de i18n: `pnpm --filter @repo/internationalization test`.

🔒 Só com Stripe test mode/CLI: os quatro pontos de 1.1, o cálculo real de imposto, VAT na fatura e cobrança
em BRL/USD com o mesmo preço.

### 8. O que o `/test` percorre

Superfícies com runtime: aba de cobrança (`apps/app`) e `/pricing` (`apps/web`). Sem chave Stripe real, os
estados se produzem pela API com o emulador e o perfil semeado:

| Fluxo | Como produzir | Esperado |
|-------|---------------|----------|
| Pendente sem assinatura | gravar `user.checkoutPayment` `{status:"pending", expiresAt: +3d}` no emulador, cobrança ligada com chaves de teste falsas e catálogo mockado ou indisponível | card "Pagamento pendente", sem planos assináveis |
| `incomplete` | `user.subscription.status = "incomplete"` | mesmo card |
| Falhou | `status:"failed"` | alerta + planos |
| Pendente expirado | `expiresAt` no passado | planos, sem card |
| Segundo checkout | `POST /payments/checkout` com o perfil pendente | 409 `PAYMENTS_CHECKOUT_PAYMENT_PENDING`, toast traduzido |
| Personificando | admin personificando o perfil pendente | card visível, botão desabilitado |
| Sino | gravar notificação `checkoutPaymentConfirmed`/`Failed` | título e corpo nos 3 idiomas, link para a aba |
| `/pricing` desligada | sem as envs de moeda | igual ao de hoje |

Combinações: light + dark + mobile, pt-br/en/es. Gate de 6 perguntas do `DESIGN.md` no card pendente.

🔒 Não observável sem conta Stripe: a `/pricing` em outra moeda (o catálogo vem da Stripe), a linha de imposto
no Checkout, o boleto real e os eventos assíncronos de verdade.

### 9. Critérios de aceite (rascunho; o `/test` gera no formato §9.1)

- Com as três fatias desligadas, `checkout.sessions.create` recebe o mesmo objeto de hoje, catálogo e aba não
  mudam e nenhum teste existente muda de expectativa.
- Pendente bloqueia o segundo checkout no servidor (409); expirado ou falho não bloqueia.
- Eventos assíncronos fora de ordem e reentregues produzem um estado e um aviso.
- Expurgo e arquivamento cancelam assinatura `incomplete`.
- Moeda: catálogo e checkout escolhem a mesma moeda para o mesmo país/idioma; preço sem a moeda cai na
  padrão; país antes de idioma.
- Imposto: os 4 campos na sessão só com a chave; receita sem imposto.
- Textos e `error.code` nos 3 idiomas.

---

## Etapa 2: blueprint técnico

### 10.1 Exemplos

`POST /payments/checkout` com pendente:

```json
// 409
{ "error": { "code": "PAYMENTS_CHECKOUT_PAYMENT_PENDING" } }
```

`GET /payments/catalog?locale=en&country=US` com `BILLING_CURRENCY_BY_COUNTRY="US:usd"`:

```json
{ "data": { "enabled": true, "plans": [{
  "priceId": "price_123", "productId": "prod_1", "name": "Pro", "description": null, "features": [],
  "unitAmount": 900, "currency": "usd", "interval": "month", "intervalCount": 1,
  "currencyOptions": [{ "currency": "brl", "unitAmount": 2900 }, { "currency": "usd", "unitAmount": 900 }]
}] } }
```

`user.checkoutPayment` no Firestore:

```json
{ "sessionId": "cs_test_1", "mode": "subscription", "status": "pending",
  "subscriptionId": "sub_1", "expiresAt": "<Timestamp>", "lastEventAt": "<Timestamp>" }
```

`paidInvoice/<in_…>` ganha `"taxAmount": 190`.

### 10.2 Esqueletos

```ts
// apps/api/(shared)/lib/checkout-payment-state.ts
export const PENDING_CHECKOUT_PAYMENT_TTL_DAYS = 7;

export function toCheckoutPaymentState(
    session: Stripe.Checkout.Session,
    status: CheckoutPaymentStatus,
    eventCreatedSeconds: number
): CheckoutPaymentState { /* mode, subscriptionId = idOf(session.subscription), expiresAt = lastEventAt + TTL */ }

export function decideCheckoutPaymentWrite(
    stored: unknown,
    next: CheckoutPaymentState
): { kind: "apply" } | { kind: "skip"; reason: "terminal" | "duplicate" | "stale" };

export function refusePendingCheckout(profile: UserDTO, now: Date): Response | null;
```

```ts
// webhook dispatch, casos novos
case "checkout.session.completed": {
    await linkCheckoutCustomer(event.data.object, requestId);
    if (event.data.object.payment_status === "unpaid") {
        await reconcileCheckoutPayment(event, event.data.object, "pending", requestId);
    }
    break;
}
case "checkout.session.async_payment_succeeded": {
    await reconcileCheckoutPayment(event, event.data.object, "paid", requestId);
    break;
}
case "checkout.session.async_payment_failed": {
    await reconcileCheckoutPayment(event, event.data.object, "failed", requestId);
    break;
}
case "invoice.payment_failed": {
    logEvent("payments", "webhook-invoice-payment-failed", {
        billingReason: event.data.object.billing_reason ?? null,
        requestId,
    });
    break;
}
case "mandate.updated": {
    logEvent("payments", "webhook-mandate-updated", { status: event.data.object.status, requestId });
    break;
}
```

`reconcileCheckoutPayment` acha o dono, chama `applyCheckoutPaymentState`, registra
`webhook-checkout-payment-reconciled` com `status` e `result`, e só com `applied` + status final chama
`emitNotificationQuietly({ type, params: {}, dedupeKey: event.id })`.

### 10.3 Pseudo-diffs

```diff
// apps/api/(shared)/lib/billing.ts — createCheckoutSession
 export async function createCheckoutSession(stripe, input: {
     customerId; priceId; profileId; locale;
+    currency?: string;
 }) {
     const session = await stripe.checkout.sessions.create({
         mode: "subscription",
         ...
         locale: toStripeLocale(input.locale),
+        ...(input.currency ? { currency: input.currency } : {}),
+        ...(isAutomaticTaxEnabled() ? AUTOMATIC_TAX_SESSION_PARAMS : {}),
     });
```

```diff
// apps/api/app/(routes)/payments/checkout/route.ts
     if (isLiveSubscription(ctx.subjectProfile.subscription)) { return refuse(...ALREADY_ACTIVE) }
+    const pending = refusePendingCheckout(ctx.subjectProfile, new Date());
+    if (pending) { return pending; }
     ...
-        const price = await findRecurringPrice(stripe, parsed.value.priceId);
+        const price = await findRecurringPrice(stripe, parsed.value.priceId, {
+            withCurrencyOptions: isRegionalCurrencyEnabled(),
+        });
+        const currency = isRegionalCurrencyEnabled()
+            ? checkoutCurrencyFor(price, resolveBillingCurrency({ country: countryFromRequest(req), locale }))
+            : undefined;
         const url = await createCheckoutSession(stripe, { customerId, priceId: price.id, profileId, locale,
+            currency,
         });
```

```diff
// apps/api/(shared)/lib/billing-state.ts — toSubscriptionState
-        unitAmount: price?.unit_amount ?? null,
-        currency: price?.currency ?? null,
+        currency: chargedCurrency,           // subscription.currency ?? price?.currency ?? null
+        unitAmount: amountIn(price, chargedCurrency),
```

```diff
// apps/api/(shared)/repositories/paid-invoice.repository.ts
             amountPaid: record.amountPaid,
+            taxAmount: record.taxAmount,
 ...
-            .select("amountPaid", "currency")
+            .select("amountPaid", "taxAmount", "currency")
 ...
-        amountPaid: typeof raw.amountPaid === "number" ? raw.amountPaid : 0,
+        amountPaid: numberOr0(raw.amountPaid) - numberOr0(raw.taxAmount),
```

```diff
// apps/web/app/[locale]/pricing/page.tsx
+    const country = (await headers()).get("x-vercel-ip-country");
     const [{ dictionary }, plans] = await Promise.all([
         getDictionary(),
-        loadPlanCatalog(),
+        loadPlanCatalog({ locale, country }),
     ]);
```

### 10.4 Árvore de arquivos

```
packages/sdk/src/types/payments/checkout-payment.ts          (novo)
packages/sdk/src/types/payments/payments.ts                   (PlanCurrencyOptionDTO, currencyOptions?, ListPlansQuery)
packages/sdk/src/types/payments/index.ts | types/index.ts     (export)
packages/sdk/src/types/user/user.ts                           (checkoutPayment)
packages/sdk/src/types/account/account.ts                     (checkoutPayment DTO)
packages/sdk/src/types/notification/notification.ts           (2 tipos)
packages/sdk/src/actions/payments/action.ts                   (query em listPlans/listCatalog)

apps/api/(shared)/lib/checkout-payment-state.ts               (novo)
apps/api/(shared)/lib/billing-currency.ts                     (novo)
apps/api/(shared)/lib/billing.ts                              (catálogo, findRecurringPrice, sessão)
apps/api/(shared)/lib/billing-state.ts                        (toPlanDTO, toSubscriptionState, toPaidInvoiceRecord, isCancellableSubscription)
apps/api/(shared)/lib/account-erasure.ts | account-export.ts
apps/api/(shared)/mappers/user.mapper.ts
apps/api/(shared)/repositories/user.repository.ts | paid-invoice.repository.ts
apps/api/(shared)/validation/payments.schema.ts
apps/api/app/(routes)/payments/{plans,catalog,checkout}/route.ts
apps/api/app/(routes)/users/[id]/route.ts
apps/api/app/(routes)/webhooks/payments/route.ts
apps/api/env.ts | apps/api/.env.example

apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountBillingPanel.tsx
apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/useListPlans.tsx
apps/app/shared/lib/queryKeys.ts | apps/app/shared/lib/notifications.ts

apps/web/app/[locale]/pricing/page.tsx | apps/web/shared/lib/planCatalog.ts

packages/internationalization/translations/apps/app/pages/common/account.ts
packages/internationalization/translations/apps/app/shared/notifications.ts
packages/internationalization/translations/packages/shared/utils.ts

docs/PAYMENTS.md | docs/PRE-PRODUCTION.md (§12) | docs/ROPA.md | docs/SUBPROCESSORS.md
```

### 10.5 Env nova (`apps/api/.env.example`, depois do bloco Stripe)

```
# Regional currency: comma-separated "<COUNTRY>:<currency>" and "<locale>:<currency>" pairs.
# Empty keeps every price in its default currency.
BILLING_CURRENCY_BY_COUNTRY=""
BILLING_CURRENCY_BY_LOCALE=""
# "true" turns on Stripe Tax in checkout (tax, billing address, tax id). Empty keeps it off.
BILLING_AUTOMATIC_TAX_ENABLED=""
```

Nenhuma env nova em `apps/app` nem em `apps/web`.

### 10.6 Ordem de implementação e commits

Cada fatia fecha seus commits antes da próxima. Dentro da fatia, SDK → API → app/web → i18n → docs.

| # | Commit | Fatia |
|---|--------|-------|
| 1 | `feat(sdk): checkout payment state and async payment notifications` | 3 |
| 2 | `feat(api): track async checkout payments from the webhook` (estado puro, repo, mapper, webhook + testes) | 3 |
| 3 | `feat(api): refuse checkout while an async payment is pending` (+ expurgo/arquivamento de `incomplete`, exportação) | 3 |
| 4 | `feat(app): pending and failed payment states in the billing tab` (+ notificações) | 3 |
| 5 | `feat(internationalization): async payment copy` | 3 |
| 6 | `docs: async payments in PAYMENTS and PRE-PRODUCTION` | 3 |
| 7 | `feat(sdk): plan currency options and catalog query` | 2 |
| 8 | `feat(api): regional currency for catalog and checkout` (env, billing-currency, rotas, toSubscriptionState) | 2 |
| 9 | `feat(web): pass visitor country and locale to the plan catalog` | 2 |
| 10 | `feat(app): plans and current plan in the charged currency` | 2 |
| 11 | `docs: regional currency` | 2 |
| 12 | `feat(api): optional Stripe Tax in checkout and tax-free revenue` | 1 |
| 13 | `docs: Stripe Tax, ROPA and subprocessors` | 1 |
| 14 | `docs(features): international-billing` | todas |

A fatia 1 não tem commit de SDK nem de app: só muda o JSDoc de `BillingRevenueByCurrencyDTO.amountPaid`,
que entra no commit 12 por ser comentário de contrato (ou no 7, se o `/review` preferir um commit por pacote).

### 10.7 Documentação

- `docs/PAYMENTS.md`: tabela de eventos com os 4 novos; seção "Pagamento assíncrono" (estado, recusa, TTL,
  gate inalterado para `incomplete`, o que acontece se a assinatura nascer `active`); tabela de métodos do
  Checkout de assinatura (cartão, Link, Apple Pay, Google Pay, SEPA, ACH, Boleto, Pix Automático com "confirme
  a elegibilidade no Dashboard"; `send_invoice` como não suportados); seção "Moeda por região" com o Adaptive
  Pricing como alternativa de Dashboard (custo de 2% a 4% para o cliente, segundo a spec); seção "Impostos"
  com o aviso de que empresa no Brasil não é atendida; nota de merchant of record; receita sem imposto.
- `docs/PRE-PRODUCTION.md` §12: lista de eventos do passo 3 passa de seis para dez; novos itens de checklist
  por fatia; o "Risco aceito: assinatura duplicada" ganha a frase de que a janela do boleto está coberta pela
  recusa de pendente; roteiro de sandbox (pagamento imediato, atrasado, boleto vencido, com os e-mails de teste
  da Stripe) como 🔒.
- `docs/ROPA.md:78-83` e `docs/SUBPROCESSORS.md:35`: endereço de cobrança, nome da empresa e ID fiscal
  enviados à Stripe com a fatia 1, corrigíveis no Customer Portal; `checkoutPayment` no perfil.

---

## Pré-requisitos manuais de infra (vão para `docs/PRE-PRODUCTION.md` §12)

Nenhum bloqueia a entrega: sem eles, cada fatia fica no modo de hoje.

1. **Webhook endpoint**: acrescentar `checkout.session.async_payment_succeeded`,
   `checkout.session.async_payment_failed`, `invoice.payment_failed` e `mandate.updated` aos seis eventos atuais.
2. **Boleto / Pix** (fatia 3): ligar em Settings → Payment methods; conferir a elegibilidade do Pix na conta
   (a Stripe lista Pix como "invite only" para empresa no Brasil); configurar o e-mail do voucher do boleto e
   o prazo de vencimento; no Customer Portal, habilitar o histórico de faturas, que é o caminho do botão "Ver
   faturas".
3. **Preços multi-moeda** (fatia 2): em cada preço recorrente, acrescentar as moedas em *Add currency*
   (`currency_options`); definir as duas envs na `apps/api`; decidir se o Adaptive Pricing fica desligado
   (com ele ligado, landing e Checkout podem divergir).
4. **Stripe Tax** (fatia 1): só para empresa em país atendido; registro fiscal em Settings → Tax, código
   fiscal do produto, comportamento de imposto do preço (incluso ou por fora, que não muda depois), custo de
   0,5% por transação segundo a spec; `BILLING_AUTOMATIC_TAX_ENABLED="true"` na `apps/api`.
5. **Medição na sandbox** (🔒): status inicial da assinatura com Boleto e Pix, `payment_status` do
   `completed`, presença de `currency_options` no payload de assinatura.

---

## Perguntas em aberto

Decididas sem perguntar (rodada autônoma). Cada uma: pergunta, opções, adotada, porquê.

1. **Onde mora a regra de moeda?** Opções: (a) helper em `@repo/shared` usado por web/app/api, com o mapa
   em env nos três apps; (b) só na API, que devolve o catálogo já na moeda e resolve a do checkout.
   **Adotada: (b).** Uma env num app só, a mesma função decide a vitrine e a cobrança, e a política do ciclo
   prefere escopo em `apps/*`. Desvio da tabela de camadas da spec.
2. **De onde vem o país?** Opções: header da requisição em todas as rotas; parâmetro em todas; header nas
   rotas chamadas pelo navegador e parâmetro no catálogo da landing. **Adotada: a terceira.** O catálogo é
   chamado pelo servidor da landing, cujo header não é o do visitante. Só `x-vercel-ip-country` é lido; outra
   hospedagem cai no idioma.
3. **Com a fatia 2 ligada, passar `currency` sempre ou só quando difere da padrão?** **Adotada: sempre.** Sem
   ela, o Checkout pode localizar sozinho um preço com `currency_options` (a medir, 🔒), e a promessa da
   landing quebraria. Desligada, nunca passa.
4. **Caminho para concluir o pagamento pendente.** Opções: (a) botão do Customer Portal; (b) rota nova que lê
   o PaymentIntent e devolve o link do voucher; (c) guardar `hosted_invoice_url` de um evento de fatura.
   **Adotada: (a).** Sem rota nova nem evento novo; a Stripe também envia o voucher por e-mail. (b) é o
   próximo passo se o portal não bastar.
5. **`mandate.updated` e `invoice.payment_failed` gravam estado?** **Adotada: não, só log.** O mandato não
   traz o cliente e achar o perfil exigiria reler a Stripe no webhook, que a skill proíbe; a falha de fatura já
   chega como `customer.subscription.updated` (`past_due`), que já notifica. Discordância parcial com a spec
   ("atualiza o estado gravado e avisa"): o aviso sai pelo evento de assinatura.
6. **Por quanto tempo um pendente bloqueia o checkout?** **Adotada: 7 dias** a partir do último evento, ou
   até `async_payment_failed`/`succeeded`. Alternativa descartada: ler o vencimento do boleto no
   PaymentIntent, que pede releitura.
7. **Expurgo e arquivamento cancelam assinatura `incomplete`?** **Adotada: sim.** Sem isso, um boleto pago
   depois da exclusão ativa uma assinatura sem perfil. É fora do texto da spec, mas é o risco que a própria
   fatia 3 cria.
8. **Acesso durante o pendente.** **Adotada: não muda o gate** (recomendação da spec). `incomplete` já nega;
   se a medição mostrar que Boleto/Pix nascem `active`, o acesso é liberado antes da compensação e a decisão
   fica com o fork, documentada como `past_due`.
9. **Parâmetro inválido no catálogo** (`country=xx`). **Adotada: ignorar**, não responder 400. A landing não
   pode cair por isso, e o valor só escolhe entre moedas que o fork cadastrou.
10. **Fatia 1 no corte.** A spec recomenda mantê-la por último mesmo sem atender empresa no Brasil.
    **Adotada: manter**, desligada por padrão. Se nenhum fork previsto vende de fora do Brasil, os commits 12
    e 13 podem ficar fora sem afetar as outras fatias.
11. **Moeda presa ao cliente na Stripe.** Um cliente que já pagou em BRL e tenta assinar em USD recebe erro
    da Stripe, que vira 503 `PAYMENTS_PROVIDER_UNAVAILABLE`. **Adotada: aceitar** sem código próprio; o caso
    só existe com histórico em outra moeda e a spec deixa a troca de moeda fora do corte.
