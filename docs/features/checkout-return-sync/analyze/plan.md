# Plano: confirmar a assinatura na volta do checkout

Spec de origem: `specs/features/checkout-return-sync.md` (status `approved`, valor médio, esforço P). Rodada
autônoma do `/cycle` de 2026-11-29. As decisões seguem a escada spec → padrão do repo → menor raio de impacto;
as que não vieram da spec estão em "Perguntas em aberto", cada uma com a opção adotada e a descartada.

Branch atual: `guilhermebittelbrunn/spec-backlog-discovery`. O working tree tem só mudanças de backlog
(`specs/`, `docs/features/*/spec.md`); nenhum arquivo de código que este plano toca está modificado.

---

## Etapa 1: análise

### 1. Contexto

**Problema.** A assinatura e os recursos do plano só entram no perfil pelo webhook. O checkout de assinatura
volta para `?tab=billing&checkout=success`, sem o id da sessão (`apps/api/(shared)/lib/billing.ts:55-65`,
`:245`). A aba relê a conta a cada 3 segundos, dez vezes (`useCheckoutConfirmation.tsx:5-6`, `:21-27`),
ligada por `awaitingConfirmation` (`AccountBillingPanel.tsx:362-365`, `:419`). Se o webhook atrasa mais de
30 segundos, quem pagou fica sem plano na tela. Em desenvolvimento sem `stripe listen` ele nunca chega. A
Stripe recomenda processar também na página de volta e avisa que a função pode rodar várias vezes ao mesmo
tempo (nota `specs/reference/research/client-errors-and-billing-sync.md`).

**Objetivo.** Na volta do checkout, o app manda o id da sessão para a API. A API confere que a sessão é do
customer de quem chama, consulta a Stripe e grava assinatura, recursos, pagamento pendente e compra avulsa
pelas mesmas funções que o webhook usa. Rodar a confirmação e o webhook juntos deixa um estado só, uma linha
de auditoria por fato e nenhum aviso a mais do que o webhook sozinho daria.

**Fora de escopo** (o "Fora do corte" da spec vale inteiro):

- ressincronização periódica de todas as assinaturas;
- botão do admin para forçar a sincronização de uma conta.

Também fica fora deste corte:

- os contadores do resumo do admin (`paid_invoice`, `subscription_activation`), que continuam vindo só de
  `invoice.paid` no webhook (pergunta 6);
- a transição final de pagamento assíncrono (`paid`/`failed` de Boleto, Pix, débito) e o aviso
  `checkoutPaymentConfirmed`, que continuam só no webhook (pergunta 4);
- o dedupe de `payment_event`: a confirmação não é evento da Stripe e não marca nada lá.

**Corte de MVP.** Os cinco itens da spec, nesta forma:

1. O `success_url` da assinatura passa a levar `&session_id={CHECKOUT_SESSION_ID}`. A aba chama
   `POST /payments/checkout/confirm` com esse id enquanto espera a confirmação; a API recupera a sessão na
   Stripe e grava o que faltar.
2. A gravação sai do arquivo do webhook para `apps/api/(shared)/lib/billing-sync.ts`, usada pelos dois
   caminhos. `applySubscriptionState` passa a devolver o valor anterior lido dentro da transação, e é dele
   que saem aviso e auditoria. Assim duas gravações simultâneas não contam a mesma ativação duas vezes.
3. Sessão inexistente, de outro customer, de perfil sem customer ou em modo `setup` recebe
   `404 PAYMENTS_CHECKOUT_SESSION_NOT_FOUND`.
4. Pagamento em processamento continua pendente. A confirmação reproduz o que o `checkout.session.completed`
   já faz (`route.ts:407-423`): grava `checkoutPayment` pendente e a assinatura `incomplete`. É requisito de
   não quebrar, não comportamento novo (`checkout-payment-state.ts:38-56`, `:88-114`).
5. Com cartão de teste e sem webhook, voltar do checkout mostra o plano ativo. O teste disso precisa da
   sandbox da Stripe (🔒 se ela não estiver disponível no `/test`).

A pergunta em aberto da spec (confirmar também a compra avulsa) entra pela recomendação: **sim**. A mesma
função serve, porque a compra lê só os metadados congelados na sessão (`purchase-state.ts:47-77`) e a
transição dela já é idempotente por estado (`purchase-state.ts:112-133`). A volta da compra já leva o
`session_id` (`billing.ts:71-79`) e a seção já o lê (`AccountPurchasesSection.tsx:158-170`).

### 1.1 Fontes

- Spec `specs/features/checkout-return-sync.md`, lida inteira, e a auditoria do dia em
  `specs/reference/AUDIT.md:29`, `:99`, `:624-632` (corte reconferido; item 4 já é comportamento atual).
- Nota de pesquisa citada pela spec. As URLs da Stripe que ela cita
  (`docs.stripe.com/checkout/fulfillment`, `docs.stripe.com/webhooks`) não foram relidas nesta etapa; o
  plano usa só o que a nota e a spec registram.
- `docs/PAYMENTS.md` (fluxo `:54-68`, campos do perfil `:107-126`, eventos `:150-214`, volta do checkout
  `:255-264`, testes `:462-467`), `docs/SECURITY.md:203-218` (rate limit), `.claude/cycle-policy.md`.

**Referências não lidas:** nenhuma relevante.

### 1.2 Apps impactados, área e modo

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | tipos `ConfirmCheckoutRequest` e `CheckoutConfirmationDTO`, ação `payments.confirmCheckout` |
| `apps/api` | `success_url` com `session_id`; rota `POST /payments/checkout/confirm`; extração para `billing-sync.ts`; `applySubscriptionState` devolve o anterior |
| `apps/app` | hook novo `useConfirmCheckoutSession`, chamado na aba de cobrança e na seção de compras |
| `apps/web` | N/A |
| `packages/internationalization` | um código em `apiErrors` nos 3 idiomas; nenhuma copy de UI nova |
| Infra/env | nenhuma |

- Área: painel comum (`(common)/(pages)/account`), guard `requireCommonPanelApi`, igual a
  `POST /payments/checkout` (`checkout/route.ts:27`).
- Modo de produto: só `subscription`. Em `simple`, `isBillingEnabled()` é falso (`billing.ts:28-34`) e a
  rota responde `503 PAYMENTS_NOT_CONFIGURED`, como o checkout.
- Não depende de plano: é a porta de entrada do plano.

### 2. Dados (Firestore)

Nenhuma coleção nem campo novo. A confirmação escreve nos mesmos campos do perfil (`user/{id}`) que o webhook,
pelos mesmos métodos transacionais:

| Campo | Método | Regra de decisão |
|-------|--------|------------------|
| `subscription` | `userRepository.applySubscriptionState` (`user.repository.ts:110-138`) | `decideSubscriptionWrite` (`billing-state.ts:288-323`) |
| `entitlements` | `userRepository.applyEntitlementsState` (`:170-196`) | `decideEntitlementsWrite` (`billing-state.ts:344-360`) |
| `checkoutPayment` | `userRepository.applyCheckoutPaymentState` (`:199-225`) | `decideCheckoutPaymentWrite` (`checkout-payment-state.ts:88-114`) |
| `purchase/{sessionId}` + `purchaseAccess` | `purchaseRepository.applyTransition` (`purchase.repository.ts:86-…`) | `decidePurchaseWrite` (`purchase-state.ts:112-133`) |

**Carimbo de tempo da confirmação.** As regras de assinatura e de recursos ordenam por `lastEventAt`, que no
webhook vem de `event.created`, no relógio da Stripe. A confirmação não tem evento. Decisão (pergunta 2):

- assinatura e recursos usam `subscription.created` (relógio da Stripe e limite inferior de qualquer evento
  daquela assinatura). Efeito: se o webhook já gravou um `customer.subscription.updated`, a confirmação cai
  em `stale` e não sobrescreve. Se nada foi gravado, ela grava. Um `customer.subscription.created` que chegue
  depois cai em `created-after-known` (`billing-state.ts:314-316`), e um `updated` posterior aplica por cima;
- `checkoutPayment` e compra usam o instante da confirmação (`Math.floor(Date.now() / 1000)`): a compra
  ordena por estado, não por relógio, e o pendente da mesma sessão cai em `duplicate`.

**Recursos vazios não são gravados.** A Stripe calcula o resumo de entitlements de forma assíncrona; logo na
volta a lista pode vir vazia. Gravar `[]` com `lastEventAt = subscription.created` não tira nada de ninguém
(o resumo do webhook chega depois e aplica), mas não acrescenta nada. A confirmação só grava recursos quando
`listActiveEntitlementKeys` (`billing.ts:354-363`) devolve ao menos um.

Volume: uma leitura de sessão na Stripe e, para assinatura paga, uma listagem de entitlements por volta de
checkout. O `BaseRepository` não entra: todas as escritas são por id, em transação.

### 3. Contrato `@repo/sdk`

Em `packages/sdk/src/types/payments/payments.ts`:

```ts
export type ConfirmCheckoutRequest = {
    sessionId: string;
};

export type CheckoutConfirmationDTO = {
    mode: "subscription" | "payment";
    sessionStatus: "open" | "complete" | "expired";
    paymentStatus: "paid" | "unpaid" | "no_payment_required";
};
```

Ação em `packages/sdk/src/actions/payments/action.ts`, no padrão de `createCheckout` (`:52-64`):

```ts
async confirmCheckout(body: ConfirmCheckoutRequest): Promise<CheckoutConfirmationDTO>
// POST /payments/checkout/confirm
```

Contexto `common`. Ninguém quebra: são só acréscimos.

### 4. API

#### 4.1 Rota e guard

`apps/api/app/(routes)/payments/checkout/confirm/route.ts`, `POST`, `requireCommonPanelApi`.

- Sob personificação o guard já recusa toda escrita com `403 AUTH_REQUEST_IMPERSONATION_READ_ONLY`
  (`impersonation-read-only.ts:19-31`). O app nem chama nesse caso.
- Rate limit: `/payments/checkout/confirm` não está na lista estrita (casada por igualdade exata), então cai
  no orçamento `standard`, 60 por 60 s por IP + sujeito (`docs/SECURITY.md:209-214`). Não precisa mexer no
  proxy.

#### 4.2 Validação (Zod)

Em `apps/api/(shared)/validation/payments.schema.ts`:

```ts
const CHECKOUT_SESSION_ID_MAX = 255;

export const confirmCheckoutSchema = z.object({
    sessionId: z.string().trim().startsWith("cs_").max(CHECKOUT_SESSION_ID_MAX),
});

export function parseConfirmCheckout(body: unknown): Parsed<ConfirmCheckoutInput>
```

Prefixo errado, string vazia, só espaços ou acima de 255 → `400 VALIDATION_FAILED`, sem chamar a Stripe.

#### 4.3 Segurança da confirmação

O `session_id` vem da URL e é tratado como entrada não confiável. Ele só serve para a API saber qual sessão
pedir à Stripe; tudo que é gravado vem da resposta da Stripe.

1. `stripe.checkout.sessions.retrieve(sessionId, { expand: ["subscription"] })`. `resource_missing` →
   404 (`isStripeResourceMissing`, `billing.ts:81-83`).
2. **Dono:** `idOf(session.customer)` tem de ser igual a `ctx.subjectProfile.stripeCustomerId`. Perfil sem
   customer, sessão sem customer ou customer diferente → o mesmo
   `404 PAYMENTS_CHECKOUT_SESSION_NOT_FOUND`. Um código só para "não existe" e "não é seu" evita que alguém
   descubra ids de sessão alheios, como o resto da API faz com ownership (`apps/api/CLAUDE.md`, "Segurança").
   O checkout sempre liga o customer antes de criar a sessão (`ensureStripeCustomer`, `billing.ts:198-218`),
   então quem pagou de verdade sempre passa.
3. `session.mode` fora de `subscription`/`payment` → 404 com o mesmo código.
4. `session.status !== "complete"` (sessão aberta ou expirada, por exemplo URL montada à mão) → `200` com o
   status, sem gravar nada.

#### 4.4 Função comum (`billing-sync.ts`)

Saem de `webhooks/payments/route.ts` para `apps/api/(shared)/lib/billing-sync.ts`, sem mudança de regra:
`linkCheckoutCustomer` (`:56-77`), `findCheckoutOwner` (`:80-96`), `reconcileCheckoutPayment` (`:110-147`),
`reconcilePurchase` (`:155-199`), `findSubscriptionOwner` (`:240-261`), `reconcileSubscription`
(`:264-322`) e o miolo de `reconcileEntitlements` (`:368-399`). Ficam no webhook: `revokeRefundedPurchase`,
`recordPaidInvoice`, `dispatch` e o `POST`, porque só o webhook os usa.

As funções deixam de receber `event: Stripe.Event` e passam a receber uma origem:

```ts
export type BillingSyncOrigin = {
    /** `event.type` no webhook; `"checkout.return"` na confirmação. Vai para o log e para `decideSubscriptionWrite`. */
    type: string;
    createdSeconds: number;
    /** `event.id` no webhook; `checkout-return_<sessionId>` na confirmação. */
    dedupeKey: string;
};

export const webhookOrigin = (event: Stripe.Event): BillingSyncOrigin => ({
    type: event.type,
    createdSeconds: event.created,
    dedupeKey: event.id,
});
```

As chaves do webhook ficam idênticas às de hoje: aviso com `dedupeKey: event.id` e auditoria com
`onceKey: stripe_${event.id}_${action}` (`route.ts:296`, `:312`). Os nomes de log também não mudam
(`webhook-subscription-reconciled` etc.); o campo `eventType` passa a dizer `checkout.return` quando a
origem é a confirmação (pergunta 7).

`reconcileEntitlements` vira dois passos: o webhook resolve as chaves do resumo (inline ou paginadas, como
hoje) e chama `reconcileEntitlementKeys(origin, customerId, lookupKeys, requestId)`. A confirmação lista as
chaves e chama a mesma função.

**Correção de corrida em `reconcileSubscription`.** Hoje o aviso e a auditoria comparam com
`profile.subscription`, lido **antes** da transação (`route.ts:271`, `:289`, `:304`). Duas gravações
simultâneas (webhook e confirmação, ou `created` e `updated` do próprio webhook) leem o mesmo perfil sem
assinatura, ambas aplicam, e cada uma grava `SUBSCRIPTION_ACTIVATE` com a sua `onceKey`. A correção é na raiz:
`applySubscriptionState` devolve `{ result, previous }`, em que `previous` é
`snapshot.data()?.subscription` lido dentro da transação. O Firestore serializa as transações no mesmo
documento, então só a primeira vê `previous` vazio. Aviso e auditoria passam a usar `previous`.
Alternativa descartada: chave de auditoria por fato (`subscription_<id>_activate`), que esconde a corrida só
para a ativação e quebra o caso legítimo de reativar uma assinatura pausada (pergunta 3).

**A confirmação em si:**

```ts
export async function syncCheckoutSession(
    stripe: Stripe,
    session: Stripe.Checkout.Session,
    requestId: string | null,
    nowSeconds: number
): Promise<void> {
    const origin = { type: "checkout.return", createdSeconds: nowSeconds, dedupeKey: `checkout-return_${session.id}` };

    if (session.payment_status === "unpaid") {
        await reconcileCheckoutPayment(origin, session, "pending", requestId);
    }
    await reconcilePurchase(origin, session, purchaseStatusOf(session), requestId); // retorna cedo fora de mode=payment

    const subscription = typeof session.subscription === "object" ? session.subscription : null;
    if (session.mode !== "subscription" || !subscription) return;

    const subscriptionOrigin = { ...origin, createdSeconds: subscription.created };
    await reconcileSubscription(stripe, subscriptionOrigin, subscription, requestId);

    if (session.payment_status === "unpaid") return; // assinatura incomplete não tem recursos
    const keys = await listActiveEntitlementKeys(stripe, idOf(subscription.customer)!);
    if (keys.length > 0) {
        await reconcileEntitlementKeys(subscriptionOrigin, idOf(subscription.customer)!, keys, requestId);
    }
}

export function isSessionOwnedBy(session: Stripe.Checkout.Session, profile: Pick<UserDTO, "stripeCustomerId">): boolean
```

`linkCheckoutCustomer` não roda na confirmação: o dono já foi conferido pelo customer ligado, então o
vínculo já existe.

#### 4.5 Idempotência e corrida com o webhook

| Situação | O que acontece | Por quê |
|----------|----------------|---------|
| Confirmação antes do webhook | grava assinatura (`subscription.created`) e recursos; o `created` posterior é ignorado, o `updated` aplica o mesmo estado | `billing-state.ts:314-322` |
| Webhook antes da confirmação | confirmação cai em `stale` (assinatura) e `stale` (recursos) | `lastEventAt` do evento ≥ `subscription.created` |
| Os dois ao mesmo tempo | a segunda transação relê o documento; `previous` já é ativo, sem segunda ativação na trilha | transação + `previous` de dentro dela |
| Duas confirmações (duas abas, StrictMode) | a segunda aplica o mesmo conteúdo, `previous` ativo, sem aviso nem auditoria | idem |
| Aviso no sino | a primeira ativação não avisa, nem hoje (`subscription-notifications.ts:41-61`) | zero avisos nos dois caminhos (pergunta 5) |
| Boleto/Pix/débito | `checkoutPayment` pendente e assinatura `incomplete`; o webhook depois aplica `paid`/`failed` e avisa | `decideCheckoutPaymentWrite` (`:105-113`) |
| Compra avulsa | `applyTransition` com o status da sessão; repetida cai em `duplicate` | `decidePurchaseWrite` |
| Assinatura já encerrada (URL velha) | `terminal`, nada muda | `billing-state.ts:308-310` |
| Duas abas pagas antes de qualquer webhook | o perfil guarda a última gravada; risco já aceito e documentado | `docs/PAYMENTS.md:262-264` |

#### 4.6 Erros

| Caso | Status | `error.code` |
|------|--------|--------------|
| Stripe ou cobrança desligada (`!getStripe() \|\| !isBillingEnabled()`), modo `simple` | 503 | `PAYMENTS_NOT_CONFIGURED` (existente) |
| Corpo inválido | 400 | `VALIDATION_FAILED` (existente) |
| Sem sessão / personificando / e-mail não confirmado | 401/403 | códigos do guard (existentes) |
| Sessão inexistente, de outro customer, perfil sem customer, modo `setup` | 404 | **`PAYMENTS_CHECKOUT_SESSION_NOT_FOUND`** (novo) |
| Falha da Stripe ou do Firestore durante a sincronização | 503 | `PAYMENTS_PROVIDER_UNAVAILABLE` (existente), log `checkout-confirm-failed` |

Nunca 500: o handler segue o `try/catch` do checkout (`checkout/route.ts:65-108`).

### 5. Front-end (`apps/app`)

Nenhuma tela nova, nenhum texto novo. O que muda é quando o plano aparece.

- Hook novo `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/useConfirmCheckoutSession.tsx`:
  `useConfirmCheckoutSession(sessionId: string | null, enabled: boolean)`. Com `enabled && sessionId`,
  chama `apiClient.payments.confirmCheckout({ sessionId })` **uma vez por `sessionId`** (guarda em `useRef`)
  via `useMutation`. No `onSettled`, sucesso ou erro, invalida `queryKeys.account.me()` e
  `queryKeys.payments.purchases()`. Erro é silencioso, sem `useAlert`: quem acabou de pagar não deve ver um
  toast de falha, e a releitura atual continua como rede (pergunta 8).
- `AccountBillingPanel.tsx`: lê `searchParams.get("session_id")` e chama
  `useConfirmCheckoutSession(sessionId, awaitingConfirmation && !isImpersonating)` junto do
  `useCheckoutConfirmation(awaitingConfirmation)` existente (`:419`). A releitura de 3 s × 10 fica como está.
- `AccountPurchasesSection.tsx`: chama `useConfirmCheckoutSession(returnedSessionId, awaitingPurchase &&
  canConfirm)` junto do `usePurchaseConfirmation` (`:164-170`). Prop nova `canConfirm: boolean`, passada por
  `PurchasesSlot` (`AccountBillingPanel.tsx:370-390`, `:493-498`) como `!isImpersonating`.
- `queryKeys`: nada novo.
- Estados: os mesmos de hoje (`CheckoutNotice`, `AccountBillingPanel.tsx:66-103`): "aguardando", "confirmado",
  "pagamento pendente". Com a confirmação, "aguardando" passa a durar o tempo de uma requisição.

### 5.4 i18n

Só `apiErrors` em `packages/internationalization/translations/packages/shared/utils.ts`, ao lado de
`PAYMENTS_CHECKOUT_PAYMENT_PENDING` (pt-br `:106`, en `:329`, es `:555`):

| Idioma | Texto |
|--------|-------|
| pt-br | "Não encontramos esta sessão de pagamento na sua conta." |
| en | "We couldn't find this checkout session in your account." |
| es | "No encontramos esta sesión de pago en tu cuenta." |

A UI não exibe esse código (erro silencioso); a chave existe pela regra de paridade do `apiErrors`.

### 6. Autorização e segurança

- Comum: confirma a própria sessão. Sessão de outra pessoa: 404 com o código novo.
- Admin no painel comum (conta própria): mesmo guard do checkout, mesmo comportamento.
- Admin personificando: 403 do guard; o app não chama.
- Não autenticado: 401 do guard.
- Nada do corpo além do id é usado. Valores gravados vêm da Stripe; a compra usa os metadados que a própria
  API congelou na sessão (`billing.ts:269-319`).
- O log não leva id de sessão, customer, nome de produto nem `lookup_key`: segue as linhas existentes, que
  levam só `eventType`, `result`, contagem e `requestId`.

### 7. Testes

Tudo no nível unitário, com `vi.mock` de repositório, guard e `@repo/payments`. Nenhum teste de emulador: a
serialização de transação é garantia do Firestore, que o repo já assume para os mesmos métodos; o que muda
é qual valor a transação devolve, e isso o unitário prova.

| Arquivo | Nível | Prova |
|---------|-------|-------|
| `apps/api/__tests__/billingSync.test.ts` (novo) | unit, repositórios mockados | assinatura paga grava com `eventType: "checkout.return"` e `lastEventAt = subscription.created`; recursos gravados só com lista não vazia; `unpaid` grava `checkoutPayment` pendente + assinatura `incomplete` e não lista recursos; `mode: payment` chama `applyTransition` com o status da sessão; `previous` vazio → uma `SUBSCRIPTION_ACTIVATE` com `onceKey` `stripe_checkout-return_<id>_…`; `previous` ativo → nenhuma; nenhum aviso na primeira ativação; `isSessionOwnedBy` (igual, diferente, perfil sem customer, sessão sem customer, customer expandido como objeto) |
| `apps/api/__tests__/paymentsCheckoutConfirmRoute.test.ts` (novo) | rota, guard passthrough | 503 sem Stripe / modo simple; 400 nos limites do schema (vazio, espaços, sem `cs_`, 256 chars); 404 para `resource_missing`, outro customer, perfil sem customer, `mode: setup`; 200 sem gravar para `open`/`expired`; 200 com gravação para `complete`; 503 `PAYMENTS_PROVIDER_UNAVAILABLE` quando a Stripe ou o repositório falham; `retrieve` chamado com `expand: ["subscription"]` |
| `apps/api/__tests__/paymentsCheckoutRoute.test.ts` | rota | `success_url` com `&session_id={CHECKOUT_SESSION_ID}` (atualiza as asserções de `:398`, `:412`, `:519`) |
| `apps/api/__tests__/paymentsWebhookRoute.test.ts` | rota | mocks de `applySubscriptionState` passam a devolver `{ result, previous }`; os testes de aviso/auditoria (`:803-1020`) leem `previous` do mock, não `profile.subscription`; todo o resto passa sem mudança |
| `apps/api/__tests__/userRepositoryBilling.test.ts` | repositório, Firestore mockado | `applySubscriptionState` devolve `previous` lido na transação, também em `skipped` |
| `parseConfirmCheckout` | unit, dentro de `paymentsCheckoutConfirmRoute.test.ts` | não há teste próprio de `payments.schema.ts` hoje; os limites do schema entram nos casos 400 da rota |
| `apps/app/__tests__/useConfirmCheckoutSession.test.tsx` (novo) | hook | chama uma vez por id (re-render e StrictMode não repetem); não chama sem id ou com `enabled` falso; invalida conta e compras no sucesso e no erro; erro não chama `errorAlert` |
| `apps/app/__tests__/accountBillingPanel.test.tsx` | componente | volta com `checkout=success&session_id=cs_…` chama a ação; personificando não chama; com assinatura viva não chama |
| `apps/app/__tests__/accountPurchasesSection.test.tsx` | componente | volta com `purchase=success&session_id=…` chama a ação quando a compra não está na lista; não chama quando já está ou quando `canConfirm` é falso |

### 8. O que o `/test` vai percorrer

Mudança de UI quase invisível: nenhum componente novo, nenhuma copy nova. A passada de browser cobre o fluxo,
e a mudança visual se resume a qual estado aparece primeiro.

- **F1 (🔒 sandbox):** API sem `stripe listen` (só `pnpm --filter api dev`, sem `dev:with-stripe`), conta
  de QA nova, assinar um plano com o cartão `4242 4242 4242 4242`, voltar. Esperado: a primeira leitura da
  aba já mostra o plano ativo e "Assinatura confirmada", sem o aviso de espera durando 30 s.
- **F2 (🔒 sandbox):** mesmo fluxo com `stripe listen` ligado. Esperado: uma linha `subscription.activate`
  na trilha de auditoria da conta, nenhum aviso novo no sino (primeira ativação não avisa).
- **F3 (🔒 sandbox):** compra avulsa sem `stripe listen`. Esperado: a compra aparece no histórico como paga
  na volta.
- **F4 (sem sandbox):** chamar `POST /payments/checkout/confirm` com um `cs_` inventado e com um id de sessão
  de outra conta de QA. Esperado: `404 PAYMENTS_CHECKOUT_SESSION_NOT_FOUND`. Sem a Stripe configurada:
  `503 PAYMENTS_NOT_CONFIGURED`, e a aba de cobrança segue mostrando o placeholder de hoje.
- **F5:** admin personificando uma conta que abre `?tab=billing&checkout=success&session_id=cs_x`: nenhuma
  chamada de confirmação no network log.
- Temas, viewport e idiomas: light + dark + mobile nos 3 idiomas só na aba de cobrança após F1, para
  confirmar que o estado "confirmado" renderiza como antes. Não há componente novo para o gate de 6
  perguntas além disso.
- Sem sandbox, F1-F3 viram 🔒 (não verificado), não reprovação.

### 9. Critérios de aceite

# Critérios de Aceite (Checklist)

- [ ] **A volta do checkout de assinatura leva o id da sessão**
  O `success_url` criado por `POST /payments/checkout` termina em
  `?tab=billing&checkout=success&session_id={CHECKOUT_SESSION_ID}`, com as chaves literais que a Stripe
  substitui. O `cancel_url` não muda e não leva id. A volta da compra avulsa continua igual à de hoje.

- [ ] **Confirmação grava a assinatura quando o webhook não chegou**
  Com uma sessão `complete` e paga do próprio customer, `POST /payments/checkout/confirm` grava
  `user.subscription` com o estado recuperado da Stripe e `lastEventAt` igual a `subscription.created`, e
  grava `user.entitlements` quando a Stripe devolve ao menos um recurso ativo. Lista de recursos vazia não
  grava nada em `entitlements`. A resposta é `200` com `mode`, `sessionStatus` e `paymentStatus`.

- [ ] **Confirmação não sobrescreve o que o webhook já gravou**
  Se o perfil já tem a assinatura gravada por um `customer.subscription.updated`, a confirmação termina em
  `skipped` e o documento não muda. Um `customer.subscription.created` que chegue depois da confirmação é
  ignorado, e um `updated` posterior aplica normalmente. Recursos seguem a mesma regra de "o mais novo vence".

- [ ] **Uma ativação na trilha, mesmo com webhook e confirmação simultâneos**
  `applySubscriptionState` devolve o valor anterior lido dentro da transação, e aviso e auditoria são
  calculados a partir dele. Com webhook e confirmação aplicando a mesma assinatura, só um deles grava
  `subscription.activate`. A primeira ativação continua sem aviso no sino, nos dois caminhos.

- [ ] **Webhook sem mudança de comportamento**
  Todos os testes atuais de `paymentsWebhookRoute.test.ts` passam com a única alteração do formato do retorno
  mockado de `applySubscriptionState`. As chaves de deduplicação (`event.id`) e de auditoria
  (`stripe_<eventId>_<action>`) e os nomes das linhas de log continuam os mesmos.

- [ ] **Sessão de outra pessoa é recusada**
  Um `session_id` válido cujo customer não é o `stripeCustomerId` de quem chama responde
  `404 PAYMENTS_CHECKOUT_SESSION_NOT_FOUND` e não grava nada. O mesmo código e status valem para id
  inexistente na Stripe (`resource_missing`), para perfil sem `stripeCustomerId` e para sessão em modo
  `setup`, de forma que a resposta não diz se a sessão existe. A mensagem aparece traduzida nos 3 idiomas em
  `apiErrors`.

- [ ] **Corpo inválido não chega à Stripe**
  `sessionId` ausente, vazio, só com espaços, sem o prefixo `cs_` ou com mais de 255 caracteres responde
  `400 VALIDATION_FAILED`, e `checkout.sessions.retrieve` não é chamado. Corpo que não é JSON ou acima de
  100 KiB segue a regra de `parseRequestJson`.

- [ ] **Sessão aberta ou expirada não grava nada**
  Uma sessão do próprio customer com `status` `open` ou `expired` (por exemplo, uma URL montada à mão)
  responde `200` com o `sessionStatus` correspondente e não chama nenhum método de repositório.

- [ ] **Pagamento em processamento continua pendente**
  Para sessão `complete` com `payment_status: unpaid` (Boleto, Pix, débito), a confirmação grava
  `checkoutPayment` com `status: pending` e a assinatura `incomplete`, exatamente o que o
  `checkout.session.completed` grava. Ela não lista recursos e nunca grava `paid` nem `failed`: a transição
  final e o aviso `checkoutPaymentConfirmed` continuam só no webhook. A aba mostra o card "Pagamento
  pendente" como hoje.

- [ ] **Compra avulsa confirmada na volta**
  Na volta de `?purchase=success&session_id=…`, quando a compra ainda não está na lista, a seção chama a
  confirmação; a API grava `purchase/{sessionId}` e recalcula `purchaseAccess` pelo mesmo
  `applyTransition` do webhook. Repetir a chamada termina em `duplicate`, sem mudar o documento. Sessão de
  compra com metadados ausentes é ignorada como no webhook (`webhook-purchase-unrecognized`).

- [ ] **Modo degradado sem Stripe responde por código**
  Sem `STRIPE_SECRET_KEY`, sem `STRIPE_WEBHOOK_SECRET`, sem `NEXT_PUBLIC_APP_URL` ou em modo `simple`, a rota
  responde `503 PAYMENTS_NOT_CONFIGURED`. Falha da Stripe ou do Firestore durante a sincronização responde
  `503 PAYMENTS_PROVIDER_UNAVAILABLE` e registra `checkout-confirm-failed`. Nenhum caminho responde 500.

- [ ] **Personificação não confirma**
  O admin personificando não dispara a confirmação: o app não chama a ação, e uma chamada direta recebe
  `403 AUTH_REQUEST_IMPERSONATION_READ_ONLY` do guard. A aba mostra o mesmo estado que mostra hoje para o
  admin personificando.

- [ ] **Uma chamada por volta, falha silenciosa**
  O app chama a confirmação no máximo uma vez por `session_id` por carregamento de página, mesmo com
  re-render ou StrictMode. Erro da confirmação não mostra toast; a releitura de 3 s × 10 continua como rede.
  Com a assinatura já viva, recarregar a URL com `session_id` não chama a API.

- [ ] **Desenvolvimento sem `stripe listen` libera o plano (🔒 sandbox)**
  Com a API rodando sem o listener e chaves de teste da Stripe, assinar com o cartão `4242 4242 4242 4242`
  e voltar mostra o plano ativo e "Assinatura confirmada" na primeira leitura. Sem sandbox disponível no
  `/test`, o critério fica não verificado, não reprovado.

- [ ] **Interface igual nos temas e idiomas**
  O estado "confirmado" da aba renderiza como antes em light, dark e mobile, nos 3 idiomas. Não há copy nem
  componente novo.

---

## Etapa 2: blueprint técnico

### 10.1 Rota

```ts
// apps/api/app/(routes)/payments/checkout/confirm/route.ts
export const POST = requireCommonPanelApi(async (req, ctx) => {
    const stripe = getStripe();
    if (!(stripe && isBillingEnabled())) {
        return refuse("PAYMENTS_NOT_CONFIGURED", HTTP_STATUS.SERVICE_UNAVAILABLE);
    }

    const parsedBody = await parseRequestJson(req);
    if (!parsedBody.ok) return parsedBody.response;
    const parsed = parseConfirmCheckout(parsedBody.value);
    if (!parsed.ok) return parsed.response;

    const requestId = requestIdFrom(req);
    try {
        const session = await retrieveCheckoutSession(stripe, parsed.value.sessionId); // null em resource_missing
        if (!(session && isSessionOwnedBy(session, ctx.subjectProfile) && isSyncableMode(session.mode))) {
            return refuse("PAYMENTS_CHECKOUT_SESSION_NOT_FOUND", HTTP_STATUS.NOT_FOUND);
        }
        if (session.status === "complete") {
            await syncCheckoutSession(stripe, session, requestId, Math.floor(Date.now() / 1000));
        }
        return Response.json({ data: toCheckoutConfirmationDTO(session) });
    } catch {
        logEvent("payments", "checkout-confirm-failed", { requestId });
        return refuse("PAYMENTS_PROVIDER_UNAVAILABLE", HTTP_STATUS.SERVICE_UNAVAILABLE);
    }
});
```

`retrieveCheckoutSession` fica em `billing.ts`, no padrão de `findRecurringPrice` (`:174-192`):
`stripe.checkout.sessions.retrieve(id, { expand: ["subscription"] })`, `null` em `resource_missing`.

Payload e respostas de exemplo:

```json
POST /payments/checkout/confirm
{ "sessionId": "cs_test_a1B2c3" }

200
{ "data": { "mode": "subscription", "sessionStatus": "complete", "paymentStatus": "paid" } }

404
{ "error": { "code": "PAYMENTS_CHECKOUT_SESSION_NOT_FOUND" } }
```

### 10.2 Persistência

Sem documento novo. Pseudo-diff do repositório:

```diff
 // apps/api/(shared)/repositories/user.repository.ts
-    applySubscriptionState(id, next, eventType): Promise<"applied" | "skipped" | "missing"> {
+    applySubscriptionState(id, next, eventType): Promise<{
+        result: "applied" | "skipped" | "missing";
+        previous: unknown;
+    }> {
         return this.db.runTransaction(async (transaction) => {
             const snapshot = await transaction.get(ref);
-            if (!snapshot.exists) return "missing";
+            if (!snapshot.exists) return { result: "missing", previous: null };
+            const previous = snapshot.data()?.subscription ?? null;
-            const decision = decideSubscriptionWrite(snapshot.data()?.subscription, next, eventType);
-            if (decision.kind === "skip") return "skipped";
+            const decision = decideSubscriptionWrite(previous, next, eventType);
+            if (decision.kind === "skip") return { result: "skipped", previous };
             transaction.update(ref, { subscription: next, updatedAt: new Date() });
-            return "applied";
+            return { result: "applied", previous };
         });
     }
```

### 10.3 Extração do webhook

```diff
 // apps/api/(shared)/lib/billing-sync.ts (novo)
+export type BillingSyncOrigin = { type: string; createdSeconds: number; dedupeKey: string };
+export const webhookOrigin = (event: Stripe.Event): BillingSyncOrigin => ...
+export async function linkCheckoutCustomer(session, requestId)            // movida
+export async function reconcileCheckoutPayment(origin, session, status, requestId) // movida, event → origin
+export async function reconcilePurchase(origin, session, status, requestId)        // movida, event → origin
+export async function reconcileSubscription(stripe, origin, subscription, requestId) {
+    const state = toSubscriptionState(subscription, origin.createdSeconds);
+    const profile = await findSubscriptionOwner(subscription);
+    if (profile) {
+        const { result, previous } = await userRepository.applySubscriptionState(profile.id, state, origin.type);
+        const notificationType = result === "applied" ? subscriptionNotificationFor(previous, state) : null;
+        ... dedupeKey: origin.dedupeKey
+        const auditActions = result === "applied" ? subscriptionAuditActionsFor(previous, state) : [];
+        ... onceKey: `stripe_${origin.dedupeKey}_${action}`
+    }
+    ...
+}
+export async function reconcileEntitlementKeys(origin, customerId, lookupKeys, requestId)
+export function isSessionOwnedBy(session, profile): boolean
+export async function syncCheckoutSession(stripe, session, requestId, nowSeconds)

 // apps/api/app/(routes)/webhooks/payments/route.ts
-async function linkCheckoutCustomer ... reconcileSubscription ... reconcileEntitlements (corpo)
+import { linkCheckoutCustomer, reconcileCheckoutPayment, reconcileEntitlementKeys, reconcilePurchase,
+         reconcileSubscription, webhookOrigin } from "@/(shared)/lib/billing-sync";
 async function dispatch(stripe, event, requestId) {
+    const origin = webhookOrigin(event);
     case "checkout.session.completed":
-        await reconcileCheckoutPayment(event, event.data.object, "pending", requestId);
+        await reconcileCheckoutPayment(origin, event.data.object, "pending", requestId);
     ...
     case "entitlements.active_entitlement_summary.updated": {
-        await reconcileEntitlements(stripe, event, event.data.object, requestId);
+        const summary = event.data.object;
+        const keys = summary.entitlements.has_more
+            ? await listActiveEntitlementKeys(stripe, summary.customer)
+            : summary.entitlements.data.map((e) => e.lookup_key);
+        await reconcileEntitlementKeys(origin, summary.customer, keys, requestId);
     }
```

Os comentários de porquê que já existem nessas funções (`route.ts:105-109`, `:151-154`, `:285-286`,
`:300-301`, `:363-367`) vão junto com elas.

### 10.4 URL de volta

```diff
 // apps/api/(shared)/lib/billing.ts
+export function subscriptionSuccessUrl(locale: Locale): string {
+    return `${billingReturnUrl(locale, "success")}&session_id={CHECKOUT_SESSION_ID}`;
+}
 ...
-        success_url: billingReturnUrl(input.locale, "success"),
+        success_url: subscriptionSuccessUrl(input.locale),
```

`billingReturnUrl` continua servindo o portal (`:328`) e o `cancel_url`, sem id.

### 10.5 Front

```
apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/
  (hooks)/useConfirmCheckoutSession.tsx      ← novo
  (components)/AccountBillingPanel.tsx       ← lê session_id, chama o hook, passa canConfirm ao PurchasesSlot
  (components)/AccountPurchasesSection.tsx   ← prop canConfirm, chama o hook
```

```ts
// useConfirmCheckoutSession.tsx
export function useConfirmCheckoutSession(sessionId: string | null, enabled: boolean): void {
    const queryClient = useQueryClient();
    const confirmedSessionId = useRef<string | null>(null);
    const { mutate } = useMutation({
        mutationFn: (id: string) => apiClient.payments.confirmCheckout({ sessionId: id }),
        onSettled: () => {
            queryClient.invalidateQueries({ queryKey: queryKeys.account.me() });
            queryClient.invalidateQueries({ queryKey: queryKeys.payments.purchases() });
        },
    });

    useEffect(() => {
        if (!(enabled && sessionId) || confirmedSessionId.current === sessionId) return;
        confirmedSessionId.current = sessionId;
        mutate(sessionId);
    }, [enabled, sessionId, mutate]);
}
```

```diff
 // AccountBillingPanel.tsx
     const checkoutOutcome = searchParams.get("checkout");
+    const returnedSessionId = searchParams.get("session_id");
     ...
     useCheckoutConfirmation(awaitingConfirmation);
+    useConfirmCheckoutSession(returnedSessionId, awaitingConfirmation && !isImpersonating);
     ...
             <PurchasesSlot
                 account={account}
                 actionsDisabled={actionsDisabled}
                 billingEnabled={catalog?.enabled === true}
+                canConfirm={!isImpersonating}
                 paymentPending={paymentPending}
             />
```

### 10.6 i18n

```ts
// translations/packages/shared/utils.ts, em apiErrors, nos 3 idiomas
PAYMENTS_CHECKOUT_SESSION_NOT_FOUND: "Não encontramos esta sessão de pagamento na sua conta.", // pt-br
PAYMENTS_CHECKOUT_SESSION_NOT_FOUND: "We couldn't find this checkout session in your account.", // en
PAYMENTS_CHECKOUT_SESSION_NOT_FOUND: "No encontramos esta sesión de pago en tu cuenta.", // es
```

### 10.7 Documentação

`docs/PAYMENTS.md`, medida e corrigida na mesma entrega (política §4, "Nenhum gate lê prosa"):

- diagrama do fluxo (`:54-68`): a volta leva `session_id` e chama `POST /payments/checkout/confirm`, com a
  releitura como rede;
- tabela de arquivos (`:28`): linha para `billing-sync.ts` e para a rota de confirmação;
- campos do perfil e da compra (`:107-126`): "escrito só pelo webhook" vira "escrito pelo webhook e pela
  confirmação da volta";
- seção nova "Confirmação na volta do checkout": segurança (dono pelo customer, 404 único), carimbo de tempo,
  o que fica só no webhook (transição final assíncrona, faturas e contadores do admin);
- volta do checkout (`:255-258`): o bloqueio dos botões dura até a confirmação responder.

### 10.8 Ordem de implementação e commits

1. `feat(sdk): add checkout confirmation action` (tipos + ação).
2. `refactor(api): move billing reconciliation out of the payments webhook` (`billing-sync.ts`,
   `applySubscriptionState` com `previous`, webhook importando; testes do webhook e do repositório
   atualizados). Commit separado para o revisor ver que o webhook não muda de comportamento.
3. `feat(api): confirm checkout session on return` (rota, schema, `retrieveCheckoutSession`,
   `subscriptionSuccessUrl`, `syncCheckoutSession`, testes).
4. `feat(app): confirm checkout session when returning from Stripe` (hook, painel, seção, testes).
5. `feat(internationalization): add checkout session not found error`.
6. `docs: describe checkout return confirmation in PAYMENTS.md`.
7. `docs(features): checkout-return-sync` (último).

### 10.9 Env e configuração

Nenhuma variável nova. Nenhuma dependência nova.

---

## Pré-requisitos manuais de infra

O `/develop` não satisfaz estes itens e o `/test` não reprova por eles.

- **Dashboard da Stripe: nada a configurar.** O `{CHECKOUT_SESSION_ID}` é um modelo que a Stripe substitui no
  `success_url` de qualquer sessão; não há cadastro de URL de volta no Dashboard. O repo já usa o mesmo modelo
  na compra avulsa (`billing.ts:76-78`), que passou pelo `/test` com sandbox
  (`docs/features/one-time-purchase/STATE.md`).
- **Eventos do webhook: nada a assinar.** A confirmação não depende de evento novo; o endpoint de produção
  continua com a mesma lista de `docs/PAYMENTS.md:150-173`.
- **Para os critérios 🔒 (F1-F3):** chaves de teste da Stripe no `.env` da API, um preço recorrente ativo
  com ao menos um recurso de Entitlements ligado ao produto e um preço avulso ativo. Se a máquina do `/test`
  não tiver isso, os critérios ficam não verificados.
- Nada entra em `docs/PRE-PRODUCTION.md`.

### O que dá para testar só com mocks

Todos os critérios, exceto o "Desenvolvimento sem `stripe listen` libera o plano" e a parte visual de F1-F3:
schema, dono da sessão, 404/400/503, idempotência, `previous` na transação, uma ativação na trilha, pendente
continua pendente, compra avulsa, modo degradado e chamada única no app. O cliente da Stripe é mockado como
nos testes de rota atuais (`docs/PAYMENTS.md:462-463`).

---

## Perguntas em aberto

Rodada autônoma: cada item já tem a decisão adotada, que vale até você mudar.

1. **Confirmar também a compra avulsa?** Opções: (a) sim, pela mesma função; (b) só assinatura.
   **Adotada: (a)**, a recomendação da spec, porque `reconcilePurchase` serve sem mudança e a volta já traz o
   `session_id`.

2. **Qual carimbo de tempo a confirmação usa para assinatura e recursos?** Opções: (a) `subscription.created`
   (relógio da Stripe, limite inferior); (b) o relógio do servidor no momento da confirmação. **Adotada: (a).**
   A confirmação nunca contradiz um evento já gravado e não depende do relógio da Vercel bater com o da
   Stripe. Custo: se o webhook entregou só o `customer.subscription.created` com `incomplete` e atrasou o
   `updated`, a confirmação não corrige; a tela fica no estado de hoje até o `updated` chegar. Com (b), um
   relógio do servidor adiantado faria um evento real mais novo ser descartado como `stale`.

3. **Como impedir a ativação duplicada na trilha?** Opções: (a) `applySubscriptionState` devolve o valor
   anterior lido na transação; (b) `onceKey` por fato (`subscription_<id>_activate`). **Adotada: (a)**,
   correção na raiz que também fecha a corrida que já existe entre `created` e `updated` do próprio webhook.
   (b) esconde só a ativação e engoliria uma segunda ativação legítima (assinatura pausada que volta).

4. **A confirmação grava a transição final de pagamento assíncrono (`paid`/`failed`)?** Opções: (a) não,
   só o pendente, como o `checkout.session.completed`; (b) sim, lendo `payment_status`. **Adotada: (a).**
   (b) emitiria `checkoutPaymentConfirmed` com uma chave diferente da do webhook, e o aviso sairia duas
   vezes. Na volta de um Boleto o pagamento ainda não compensou de qualquer forma.

5. **A spec diz que, com o webhook ligado, "uma notificação chega ao sino".** Hoje a primeira ativação não
   avisa ninguém, de propósito (`subscription-notifications.ts:41-46`: "checkout already confirms it"), e o
   teste `não avisa a primeira ativação` (`paymentsWebhookRoute.test.ts:873`) prende isso. Opções: (a) manter
   zero avisos e ler o sinal de pronto como "não mais avisos que o webhook sozinho"; (b) criar um aviso de
   assinatura ativada. **Adotada: (a)**, menor raio de impacto e sem tipo novo no sino. Se você quer o aviso,
   ele vira spec própria.

6. **Faturas pagas e contadores do resumo do admin entram na confirmação?** Opções: (a) não; (b) sim, lendo
   a fatura na volta. **Adotada: (a).** Não estão no corte, `recordPaidInvoice` depende do evento
   `invoice.paid` e o resumo do admin tolera minutos de atraso. Em desenvolvimento sem `stripe listen` esses
   contadores continuam vazios.

7. **Nomes de log.** Opções: (a) manter `webhook-*-reconciled` com `eventType=checkout.return` na
   confirmação; (b) renomear para nomes neutros. **Adotada: (a)**: não quebra alerta nem busca de quem já
   filtra por esses nomes (`docs/PAYMENTS.md:196-198`), e o `eventType` já distingue a origem.

8. **Erro da confirmação aparece para a pessoa?** Opções: (a) silencioso, com a releitura como rede; (b)
   toast com o `error.code`. **Adotada: (a).** Quem acabou de pagar veria uma falha que o webhook resolve
   segundos depois. O 404 de sessão alheia só acontece com URL manipulada.

9. **A releitura de 3 s × 10 continua?** Opções: (a) sim, como rede; (b) remover. **Adotada: (a)**: cobre
   confirmação que falha, sessão pendente e personificação, e já tem testes.
