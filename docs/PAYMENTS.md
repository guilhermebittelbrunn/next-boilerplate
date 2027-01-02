# Pagamentos & assinaturas (Stripe)

Como o fluxo de assinatura funciona neste boilerplate e o que cada fork configura. Para estender o fluxo,
use a skill `/payments-flow`. Aspectos de segurança em [`docs/SECURITY.md`](SECURITY.md). Os passos de
console da Stripe estão em [`docs/PRE-PRODUCTION.md`](PRE-PRODUCTION.md), item "Stripe".

## Estado atual (medido em 2026-09-25)

O fluxo existe de ponta a ponta no modo de produto `subscription`: o usuário comum escolhe um plano na aba
`/account?tab=billing`, paga no Stripe Checkout, volta para o app e vê o plano, a situação e o fim do
período gravados no próprio perfil. Quem já assina abre o Customer Portal pela mesma aba. O admin vê, na
home do painel, o valor recebido no mês, os planos com mais assinaturas vigentes e as últimas contratações,
tudo lido de coleções que o webhook alimenta. A ficha de uma pessoa (`/admin/users/[id]`) mostra ao admin o
plano, o saldo de créditos e as compras dela, com um atalho para o cliente na Stripe no modo (teste ou
produção) da chave secreta configurada. Quando a pessoa desistiu da compra ou da assinatura, a ficha mostra a
situação do reembolso, igual à que ela vê.

**Peças, por camada:**

| Camada | Onde | O que faz |
|--------|------|-----------|
| Config | `packages/payments/keys.ts` | `STRIPE_SECRET_KEY` e `STRIPE_WEBHOOK_SECRET`, string vazia lida como ausência. Chave com prefixo errado (`pk_` no lugar de `sk_` ou `rk_`) falha a validação: o `next build` da API sai com erro e, em runtime, toda requisição responde 500 com `Invalid environment variables` no log. |
| Cliente | `packages/payments/index.ts`, `client.ts` | `getStripe()` (devolve `null` sem chave), `getWebhookSecret()` e `isPaymentsConfigured()` (as duas chaves ou nada). A versão da API está em `client.ts`. |
| Cadastro | `packages/payments/account-setup.ts`, `apps/api/scripts/stripe-setup.mjs` | Lista dos eventos do webhook e o comando que cria a conta a partir do kickoff. Ver "Cadastro na Stripe pelo kickoff". |
| Contrato | `packages/sdk/src/types/payments/`, `actions/payments/action.ts` | `PlanDTO`, `SubscriptionState`, `LIVE_SUBSCRIPTION_STATUSES`, `BillingSummaryDTO` (com `conversion`), `CheckoutConfirmationDTO` (com `amountTotal`, `currency` e `priceId`), `PlanAccessDTO`, `planAccessDenial`; `apiClient.payments.listPlans()`, `.listCatalog()`, `.createCheckout()`, `.confirmCheckout()`, `.openPortal()`, `.summary()`. |
| Rotas | `apps/api/app/(routes)/payments/{plans,checkout,checkout/confirm,portal}` | Catálogo, sessão de checkout, confirmação da volta do checkout e sessão de portal, todas com `requireCommonPanelApi`. |
| Sincronização | `apps/api/(shared)/lib/billing-sync.ts` | Grava assinatura, recursos, pagamento pendente e compra avulsa no perfil. Usada pelo webhook e pela confirmação da volta. Ver "Confirmação na volta do checkout". |
| Catálogo público | `apps/api/app/(routes)/payments/catalog`, `(shared)/lib/plan-catalog-cache.ts` | `GET /payments/catalog` sem guard, com o contrato de `GET /payments/plans` e cache de uma hora na memória do processo. Ver "Página de preços da landing". |
| Resumo do admin | `apps/api/app/(routes)/payments/summary`, `(shared)/lib/billing-summary.ts` | `GET /payments/summary` com `requireAdminApi`: receita do mês por moeda, planos vigentes, contratações recentes, as contagens do funil (cadastros, novas assinaturas e compras avulsas no mês corrente e no anterior) e os cancelamentos dos últimos 90 dias por motivo. Nunca chama a Stripe. Ver "Métricas do funil". |
| Lógica | `apps/api/(shared)/lib/billing.ts`, `billing-state.ts`, `plan-label.ts` | Fala com a Stripe; converte assinatura, fatura e preço em snapshot/DTO/registro; decide se um evento pode sobrescrever o estado gravado; mantém o cache de nomes de plano. |
| Pagamento assíncrono | `apps/api/(shared)/lib/checkout-payment-state.ts` | Estado da sessão paga com Boleto/Pix, regra de ordem e recusa de checkout enquanto está pendente. Ver "Pagamento assíncrono". |
| Moeda e imposto | `apps/api/(shared)/lib/billing-currency.ts`, `isAutomaticTaxEnabled` em `billing.ts` | Opt-in por env. Ver "Moeda por região" e "Impostos (Stripe Tax)". |
| Webhook | `apps/api/app/(routes)/webhooks/payments/route.ts` | Verifica a assinatura do evento, chama `processPaymentEvent` e responde à Stripe. |
| Processamento do evento | `apps/api/(shared)/lib/payment-events.ts` | `processPaymentEvent` deduplica por `event.id`, reconcilia o perfil (assinatura e recursos do plano) e registra faturas pagas. Usado pelo webhook e pela recuperação. |
| Recuperação | `apps/api/app/(routes)/cron/payment-events`, `(shared)/lib/payment-event-recovery.ts`, `apps/api/scripts/recover-payment-events.mjs` | Tarefa diária e comando que processam os eventos que o webhook não registrou. Ver "Eventos perdidos". |
| Acesso por plano | `apps/api/app/(guards)/plan.ts`, `(shared)/lib/plan-access.ts`, `(shared)/lib/plan-limits.ts`, `apps/app/shared/components/ui/PlanGate.tsx` | `requirePlanApi` recusa na API quem não tem assinatura viva ou o recurso pedido; `PlanGate` antecipa a mesma decisão na tela. `plan-limits.ts` declara quantos registros cada plano mantém. Ver "Acesso por plano" e "Limites por plano". |
| UI | `apps/app/.../account/(components)/AccountBillingPanel.tsx` | Planos, plano atual, badge de status, avisos de retorno do checkout, card de pagamento pendente e alerta de pagamento que falhou. |
| UI admin | `apps/app/.../admin/(pages)/(components)/BillingInsightsSection.tsx` | Seção de cobrança da home do admin: recebido no mês, planos mais vendidos, contratações recentes e cancelamentos por motivo. |
| Web | `apps/web/app/[locale]/pricing/`, `apps/web/shared/lib/planCatalog.ts`, `pricingCta.ts` | `/pricing` monta um card por plano do catálogo público; o botão de cada um leva ao cadastro da app com o plano no `redirect`. |

**"Cobrança ligada"** exige quatro coisas ao mesmo tempo: `NEXT_PUBLIC_PRODUCT_MODE` diferente de `simple`,
as duas chaves Stripe e `NEXT_PUBLIC_APP_URL` na API (é a base das URLs de retorno). Faltando qualquer uma:

| Superfície | Resposta |
|------------|----------|
| `GET /payments/plans`, `GET /payments/catalog` | 200 `{ "enabled": false, "plans": [] }`, sem chamar a Stripe |
| `GET /payments/plan-prices` | 200 `{ "data": { "enabled": false, "plans": [] } }`; o `PUT /payments/plan-prices/:id` responde 503 `PAYMENTS_NOT_CONFIGURED` |
| `GET /payments/summary` | 200 `{ "data": { "enabled": false } }`, sem ler as coleções de cobrança (o guard ainda lê o perfil do admin); a home do admin não mostra a seção |
| `POST /payments/checkout`, `POST /payments/checkout/confirm`, `POST /payments/portal` | 503 `PAYMENTS_NOT_CONFIGURED` |
| Aba billing | O mesmo placeholder "Cobrança em breve" que existia antes da feature |
| `/pricing` da landing | Estado vazio "Planos em breve", sem preço, e o card fixo de contato |
| Modo `simple` | Aba billing e item da sidebar somem; `?tab=billing` abre o perfil; a home do admin nem faz a requisição do resumo |
| Rotas com `requirePlanApi`, `PlanGate` | Nada é bloqueado: `planAccess.enforced` vem `false` |

Sem `BILLING_CURRENCY_BY_*` e sem `BILLING_AUTOMATIC_TAX_ENABLED`, a sessão de Checkout, o catálogo e a aba
são os mesmos de antes dessas opções: nenhum `currency`, nenhum campo de imposto, nenhum `currencyOptions`.

### Chave de teste em produção

Na Vercel, com `VERCEL_ENV=production` e `STRIPE_SECRET_KEY` começando com `sk_test_` ou `rk_test_`, a API
sobe, registra um erro `[payments] selling is DISABLED` e para de vender. A cobrança continua ligada: o
produto segue exigindo plano.

| Superfície | Resposta |
|------------|----------|
| `POST /payments/checkout`, `/payments/checkout/confirm`, `/payments/purchases`, `/payments/portal`, `/payments/withdrawals` | 503 `PAYMENTS_NOT_CONFIGURED`, sem chamar a Stripe |
| `GET /payments/plan-prices` e o `PUT` | `GET` responde 200 com `enabled: false`; `PUT`, 503 `PAYMENTS_NOT_CONFIGURED`. O item "Preços" continua no menu do admin |
| `GET /payments/withdrawals` e desistência já aceita | A lista traz só o histórico; a desistência em aberto espera a chave real |
| `GET /payments/plans`, `/payments/catalog`, `/payments/products` | 200 com `enabled: false`; a aba mostra "Cobrança em breve" e a `/pricing`, "Planos em breve" |
| Exigência de plano, limites e créditos | Sem mudança: `planAccess.enforced` vem `true`, o limite vale e o débito acontece |
| Quem já tinha assinatura gravada | Mantém o acesso, mas a aba não mostra o plano nem o portal. Assinatura de teste não vence: o evento que a encerraria é ignorado |
| Webhook com evento de teste (`livemode: false`) | 200 `{ "ok": true, "ignored": true }`, sem gravar nada nem marcar como processado |
| Webhook com evento real (`livemode: true`) | Processa como antes |
| `GET /cron/payment-events` | 200 com `enabled: false`, sem listar nem processar: a chave de teste só lista eventos de teste |
| Resumo do admin e resumo semanal | Sem mudança: leem o que já está gravado |

Para demonstrar o produto com chave de teste, defina `BILLING_TEST_KEY_IN_PRODUCTION_ENABLED="true"` na
`apps/api`. A venda volta, ninguém é cobrado e a subida registra um aviso. Eventos ignorados nos
30 dias anteriores entram na próxima execução de [Eventos perdidos](#eventos-perdidos).

Em preview, ambiente customizado e `vercel dev`, o caso é o inverso: com chave real a API não sobe, e não há
exceção. Sem `VERCEL_ENV` (máquina local, outro host, projeto sem as variáveis de sistema da Vercel), nada
disso é conferido.

O webhook depende só das duas chaves, porque um evento que chega precisa ser reconciliado em qualquer modo.
A única ressalva é o evento de teste descrito em "Chave de teste em produção".
Sem elas responde 503 `PAYMENTS_NOT_CONFIGURED`, e a Stripe reentrega por até 3 dias. Depois disso, quem
busca o evento é a tarefa diária de [Eventos perdidos](#eventos-perdidos). Com só uma das duas
chaves, a API avisa no boot: `[payments] billing is DISABLED (no STRIPE_WEBHOOK_SECRET)`.

## Fluxo

```
  apps/web, apps/app              apps/api                        Stripe
  ──────────────────              ────────                        ──────
  /pricing    ──── SDK ─────────► GET /payments/catalog ────────► prices.list (no máximo 1×/h por processo)
     [Escolher plano] ─► cadastro ─► onboarding ─► aba billing com ?plan=<priceId>
  aba billing ──── SDK ─────────► GET /payments/plans ──────────► prices.list (recorrentes ativos)
  [Assinar]   ──── SDK ─────────► POST /payments/checkout ──────► customers.create (1ª vez, idempotente)
                                                                  checkout.sessions.create
        ◄──────── { url } ───────────────────────────────────────┘
  redirect p/ Checkout ─────────────────────────────────────────► pagamento
  volta com ?checkout=success&session_id=cs_…                       │ webhook
  [na volta]  ──── SDK ─────────► POST /payments/checkout/confirm ─► checkout.sessions.retrieve
                                    grava user.subscription          │
  relê GET /account a cada 3 s ◄── user.subscription ◄── POST /webhooks/payments ◄┘
  [Gerenciar] ──── SDK ─────────► POST /payments/portal ────────► billingPortal.sessions.create
```

## Página de preços da landing

A `/pricing` da `apps/web` é um Server Component que pede `GET /payments/catalog` pelo SDK a cada visita. A
rota não tem guard e responde o mesmo `{ enabled, plans }` de `GET /payments/plans`, com o mesmo `PlanDTO`.
Para a Stripe não receber uma chamada por visita, a API guarda o catálogo por uma hora na memória do
processo: visitas simultâneas com o cache vazio dividem a mesma requisição, e uma falha não fica guardada.
A validade vale por instância. Em serverless, cada instância quente pede o catálogo no máximo uma vez por
hora, e um preço criado ou arquivado leva até uma hora para mudar na landing. A troca feita pela tela de
preços do admin limpa o cache só da instância que a executou. A aba de cobrança da app
continua lendo `GET /payments/plans` sem cache, e o checkout confere o preço na Stripe antes de abrir a
sessão.

A rota fica fora do rate limit: quem a chama é o servidor da landing, de um endereço só, e um orçamento por
IP limitaria a própria página (ver [`SECURITY.md`](SECURITY.md), "Limite de requisições").

O preço aparece na moeda do preço, formatado no idioma da página: um fork que vende em BRL mostra
"R$29.00 / month" em `/en/pricing`. Nome, descrição e recursos vêm do produto na Stripe, num idioma só. O
card "Enterprise" é cópia fixa do dicionário e leva ao `/contact` da landing.

O botão de cada plano leva a `<app>/<locale>/sign-up?redirect=%2F<locale>%2Faccount%3Ftab%3Dbilling%26plan%3D<priceId>`.
A escolha passa pelo login (os links entre cadastro e login carregam o `redirect`) e pelo onboarding (o
proxy da app repassa caminho e query no header `x-app-path`). Na aba de cobrança, o card do `priceId`
recebe o selo "Plano escolhido". Quem já tem sessão vai direto à aba. Um `plan` fora do catálogo, ou uma
assinatura viva, não destaca nada.

Sem cobrança ligada, em modo `simple` (a landing nem chama a API), sem `NEXT_PUBLIC_API_URL` na landing, com
a API fora do ar (a chamada desiste em 5 s) ou com a Stripe falhando, a página mostra o estado vazio
"Planos em breve" e nenhum preço. Uma falha deixa no log da landing a linha
`[payments] catalog-unavailable status=<status> reason=<código>`, e a API registra
`[payments] catalog-failed requestId=<id>` quando a Stripe falha.

## Mudar o preço pelo admin

A tela `/admin/prices` lista os preços recorrentes ativos e troca o valor de um deles. Um preço da Stripe não
muda de valor, então `PUT /payments/plan-prices/:id` cria outro no mesmo produto e arquiva o antigo, nesta
ordem:

1. cria o preço novo com a mesma moeda, intervalo, metadata (é onde mora o `trial_period_days`), apelido,
   `tax_behavior` e `lookup_key` (transferida), marcando `metadata.replaces_price`. A chave de idempotência é
   `plan-price-<id antigo>`, sem o valor;
2. relê o preço novo e para se ele não estiver ativo;
3. grava o evento `plan.price.update` na auditoria, com o valor anterior e o novo;
4. se o antigo era o `default_price` do produto, passa o padrão para o novo;
5. troca o id na configuração do portal criada pelo `stripe-setup`;
6. arquiva o antigo.

Uma falha depois do passo 1 deixa os dois preços ativos, e a linha mostra "Troca incompleta". O código depende
de onde parou: `PAYMENTS_PROVIDER_UNAVAILABLE` no passo 2 e `PAYMENTS_PLAN_PRICE_INCOMPLETE` nos passos 4 e 6,
ou `PAYMENTS_PROVIDER_PERMISSION_DENIED` em qualquer um deles se a Stripe recusar a chave. "Concluir troca"
repete os passos 3 a 6 sem criar outro preço. Enquanto isso, o catálogo público mostra os dois.

Quando o portal é o configurado no Dashboard, ou quando a atualização falha, a troca vale e a tela pede que se
confira Settings → Billing → Customer portal.

A tela não edita, e explica o motivo: qualquer preço com o catálogo regional ligado, preço em mais de uma
moeda, por faixa, por uso, de valor livre ou com fração de centavo.

Quem já assina continua no valor antigo e mantém o nome do plano na aba de cobrança, achado pelo produto. A
Stripe desativa os Payment Links do preço arquivado (o core não cria nenhum). O mínimo de cobrança depende da
moeda de liquidação da conta e não é conferido: um valor abaixo dele é aceito aqui e falha no checkout.

## Dados

Coleção `user`, dois campos opcionais:

- `stripeCustomerId`: gravado no primeiro checkout, antes de a sessão existir, para que todo evento ache o
  perfil pelo `customer`.
- `subscription`: último estado conhecido, escrito pelo webhook e pela confirmação da volta do checkout. Guarda `subscriptionId`, `status`,
  `priceId`, `productId`, `unitAmount`, `currency`, `interval`, `intervalCount`, `currentPeriodEnd`,
  `trialEnd` (fim do teste grátis, `null` sem teste, ausente em snapshot gravado antes do campo),
  `cancelAtPeriodEnd` e `lastEventAt`. O preço fica no snapshot para o card "Plano atual" funcionar mesmo
  com o preço arquivado ou com a listagem de planos fora do ar.

- `entitlements`: os recursos ativos do cliente, escritos pelo webhook e pela confirmação da volta. Guarda `features` (os
  `lookup_key` dos recursos, sem repetição e em ordem alfabética) e `lastEventAt`.
- `checkoutPayment`: a última sessão de Checkout paga por um método que confirma depois (Boleto, Pix,
  débito em conta), escrita pelo webhook e, só como `pending`, pela confirmação da volta. Guarda `sessionId`, `mode` (`subscription` ou `payment`,
  este da compra avulsa), `status` (`pending`, `paid` ou `failed`), `subscriptionId`, `expiresAt` e
  `lastEventAt`. Ver "Pagamento assíncrono".
- `purchaseAccess`: o que as compras avulsas pagas ou em contestação liberam, recalculado na mesma transação que grava a
  compra (pelo webhook ou pela confirmação da volta). Guarda `features` (lookup keys, ordenadas e sem repetição), `productIds` (produtos com
  compra `paid` ou `disputed`, base da recusa de recompra) e `updatedAt`. Ver "Compra avulsa".

Perfil sem os campos lê como "sem assinatura" e "nenhum recurso". Não há backfill: quem já assinava antes do
evento de recursos estar cadastrado no endpoint passa a ter a lista no próximo evento daquele cliente.

Coleção `purchase`: uma compra avulsa por documento, com id igual ao da sessão de Checkout (`cs_…`), escrita
pelo webhook e pela confirmação da volta. Guarda `userId`, `paymentIntentId`, `priceId`, `productId`, `productName`, `features`,
`amountTotal`, `currency`, `status` (`pending`, `paid`, `disputed`, `failed`, `refunded`), `createdAt`, `paidAt`,
`refundedAt` e `lastEventAt`. As consultas são por `userId` e por `paymentIntentId`, campo único, sem índice
composto. A coleção `purchaseRefund` guarda só `refundedAt`, com id igual ao `payment_intent`, quando um
estorno total chega antes de a compra existir (ver "Compra avulsa"). A coleção `purchaseDispute`, com id
igual ao `payment_intent` (ou ao id da cobrança, sem ele), guarda `disputes`, um mapa por id de disputa com
`status`, `eventAt` e `noticedAs`, e `updatedAt` (ver "Contestação"). As três caem na negação padrão do
`firestore.rules`.

Coleção `paymentEvent`: um documento por evento processado, com id igual ao `event.id`, `type`,
`createdAt` e `expiresAt` (30 dias depois, lido pela política de TTL).

Quatro coleções alimentam o resumo do admin, todas escritas só pelo webhook e nenhuma com TTL:

| Coleção | Id | Campos | Escrita |
|---------|----|--------|---------|
| `paidInvoice` | `invoice.id` | `amountPaid` (menor unidade da moeda), `taxAmount` (soma de `invoice.total_taxes`, `0` sem imposto), `currency`, `paidAt`, `billingReason`, `subscriptionId`, `priceId`, `recordedAt` | toda `invoice.paid`, com `create()`: a mesma fatura nunca entra duas vezes |
| `subscriptionActivation` | `subscription.id` | `customerId`, `priceId`, `activatedAt`, `recordedAt` | só a fatura com `billing_reason = subscription_create`, a primeira de cada assinatura |
| `planLabel` | `price.id` | `name`, `productId`, `interval`, `intervalCount`, `resolvedAt` | `prices.retrieve` best-effort, renovado a cada 7 dias |
| `subscriptionCancellation` | SHA-256 do `subscription.id` | `cause` (`requested`, `payment_failed`, `payment_disputed`, `account_closed`, `withdrawal`), `feedback` (o valor da Stripe ou `null`), `priceId`, `canceledAt` (data do pedido; `null` se a pessoa desistiu), `ended`, `lastEventAt`, `recordedAt` | `customer.subscription.*`, com e sem perfil, numa transação. Ver "Cancelamentos" |

Nenhuma delas guarda perfil, nome ou e-mail, e `subscriptionCancellation` também não guarda id da assinatura, do cliente nem o comentário. O assinante de uma contratação é achado na leitura, pelo
`stripeCustomerId` do perfil; perfil apagado aparece como "Usuário removido". A contagem de planos lê
`user.subscription` dos perfis não apagados com status em `LIVE_SUBSCRIPTION_STATUSES`. Nenhuma consulta pede
índice composto. Cada abertura da home lê um documento por assinatura vigente, um por fatura paga no mês e um por cancelamento em 90 dias;
acima de 5 000 assinaturas vigentes, vale trocar por um documento de contagem mantido pelo webhook.

### Cancelamentos

Um cancelamento conta desde o pedido. A assinatura viva com `cancel_at_period_end`, ou com `cancel_at` até o
fim do período corrente (o formato do modo de cobrança `flexible`), está agendada para sair. Encerrada
(`canceled`), conta pela `cancellation_details.reason`: falta de pagamento e disputa aparecem separadas de
quem pediu. `incomplete_expired` não conta. Quem desiste antes do fim sai da conta. A data é `canceled_at`,
e na falta dela `ended_at` ou a data do evento.

O cancelamento que o próprio produto faz (exclusão de conta e arquivamento) envia
`cancellation_details.comment = "account_closed_by_product"` e aparece como "Conta excluída ou arquivada",
salvo se a pessoa já tinha pedido para sair ou informado um motivo. A marca substitui na Stripe um
comentário anterior.

Limitações: um término marcado para depois do período corrente só conta no último período, e some do cartão
se o pedido tiver mais de 90 dias; um cancelamento feito pelo dono no Dashboard cai em "Não informado".
Cancelamentos anteriores à entrega não são buscados.

## Eventos de webhook

**Assinatura recusada.** Sem o header `stripe-signature`, ou com uma assinatura que não confere (segredo
errado, corpo alterado, carimbo de tempo fora da tolerância de 300 s do SDK da Stripe), a rota responde
`400 { "error": { "code": "VALIDATION_FAILED" } }`, registra `webhook-failed` e não roda handler nem marca o
evento. A resposta não repete a mensagem da Stripe, que pode citar o segredo. Para a Stripe, um `400` é falha
como um `5xx`: ela reentrega por até três dias e assina cada tentativa de novo
([documentação de webhooks](https://docs.stripe.com/webhooks), lida em 2026-10-14). Um
`STRIPE_WEBHOOK_SECRET` errado aparece no painel de entregas como `4xx`, e corrigir o segredo dentro desse
prazo recupera os eventos pela reentrega. Passado o prazo, a tarefa de [Eventos perdidos](#eventos-perdidos)
busca os dos últimos 30 dias. Alarme que só olha `5xx` não pega esse caso; o sinal é a linha `webhook-failed`
no log.

| Evento | Ação |
|--------|------|
| `checkout.session.completed` | Liga o `customer` ao perfil de `client_reference_id` (ou `metadata.profileId`) se o vínculo faltar. Com `payment_status: "unpaid"`, grava `checkoutPayment` como `pending`. Com `mode: "payment"`, grava a compra avulsa como `paid` ou `pending` |
| `checkout.session.async_payment_succeeded` | Grava `checkoutPayment` como `paid` e, se a transição foi aplicada, avisa no sino (`checkoutPaymentConfirmed`). Com `mode: "payment"`, a compra vira `paid` |
| `checkout.session.async_payment_failed` | Grava `checkoutPayment` como `failed` e, se a transição foi aplicada, avisa no sino (`checkoutPaymentFailed`). Com `mode: "payment"`, a compra vira `failed` |
| `charge.refunded` | Estorno total (`refunded: true`) marca a compra do `payment_intent` como `refunded` e recalcula `purchaseAccess`. Estorno parcial só registra `webhook-charge-partially-refunded`; cobrança sem compra (fatura de assinatura) registra `webhook-charge-refunded-unmatched` |
| `refund.created` / `updated` / `failed` | Atualiza a situação da desistência do `payment_intent`; sem desistência, registra `webhook-refund-unmatched` |
| `charge.dispute.created` / `updated` / `closed` | Grava a situação da disputa em `purchaseDispute`, move a compra avulsa do `payment_intent` e avisa cada admin (ver "Contestação") |
| `invoice.payment_failed` | Só registra `webhook-invoice-payment-failed` com o `billingReason`. A mudança de estado chega por `customer.subscription.updated` (`past_due`), que já avisa |
| `mandate.updated` | Só registra `webhook-mandate-updated` com o `status`. O mandato não traz o cliente, e achar o dono pediria reler a Stripe dentro do webhook |
| `customer.subscription.created` / `updated` / `deleted` | Acha o perfil pelo `customer` (fallback `metadata.profileId`) e grava o snapshot numa transação; registra ou atualiza o cancelamento em `subscriptionCancellation`, com ou sem perfil; garante o nome do plano no cache |
| `invoice.paid` | Grava a fatura em `paidInvoice`; se for a primeira da assinatura (`subscription_create`), grava a contratação em `subscriptionActivation`; garante o nome do plano no cache |
| `entitlements.active_entitlement_summary.updated` | Acha o perfil pelo `customer` (não há fallback: o resumo não traz metadata) e grava `entitlements` numa transação. O evento traz no máximo 10 recursos; com `has_more`, a lista completa é buscada em `entitlements.activeEntitlements.list` |
| qualquer outro | Registra `webhook-unhandled-event` e responde 200 |

`subscription_schedule.canceled` não é tratado: cancelar um schedule não cancela a assinatura. O
cancelamento real chega como `customer.subscription.deleted`.

**Idempotência e ordem.** Evento com `id` já processado responde 200 `{ duplicate: true }` sem rodar
handler. O evento é marcado só depois de o handler terminar; se o handler (ou a leitura do dedupe) lança, a rota
responde `500 { "error": { "code": "PAYMENTS_WEBHOOK_HANDLER_FAILED" } }`, registra `webhook-handler-failed`
e a Stripe reentrega. A escrita do snapshot segue `decideSubscriptionWrite`:

1. Nada gravado, ou outra assinatura gravada: aplica, a menos que a gravada esteja viva e a nova não (um
   `deleted` atrasado de uma assinatura antiga não derruba a atual), ou que a gravada esteja viva e o evento
   seja anterior a `lastEventAt` (um `updated` atrasado da antiga não a traz de volta).
2. Mesma assinatura já `canceled` ou `incomplete_expired`: ignora. A Stripe não tira uma assinatura desses
   estados.
3. Mesma assinatura e evento `created`: ignora (é o estado mais antigo e empata no segundo com o primeiro
   `updated`).
4. Mesma assinatura e `event.created` anterior a `lastEventAt`: ignora.
5. Caso contrário, aplica.

A lista de recursos segue `decideEntitlementsWrite`, mais simples porque o resumo é sempre a lista inteira:
nada gravado ou instante gravado ilegível, aplica; `event.created` anterior ao `lastEventAt` gravado, ignora;
igual ou posterior, aplica. Dois resumos no mesmo segundo ficam com o último entregue. Se a listagem da
Stripe falha no caso `has_more`, a rota responde 500 sem marcar o evento e a Stripe reentrega. O log
`webhook-entitlements-reconciled` leva o resultado e a contagem de recursos, nunca os `lookup_key`.

Perfil não encontrado responde 200, registra `webhook-profile-not-found` e marca o evento.

**Notificação ao dono.** Quando o snapshot de assinatura é aplicado (resultado `applied`), o webhook compara
o estado novo com o que o perfil guardava antes e grava uma notificação no sino do painel em três casos:
pagamento pendente (`past_due` ou `unpaid` vindo de outro estado), assinatura encerrada (`canceled`) e
assinatura ativa de novo (saída de `past_due`/`unpaid`, ou cancelamento agendado desfeito). A primeira
ativação e o cancelamento agendado não geram aviso. O id do documento leva o `event.id`, então a reentrega
do mesmo evento não duplica. A gravação é silenciosa: uma falha registra `[notifications] emit-failed` e não
muda a resposta do webhook, porque a reentrega encontraria o estado novo já gravado e não teria transição a
avisar. A regra está em `apps/api/(shared)/lib/subscription-notifications.ts`.

A fatura e a contratação têm uma segunda camada de idempotência: o id do documento é o da fatura e o da
assinatura, então um handler que roda de novo (evento marcado sem sucesso, ou duas entregas concorrentes)
encontra o documento e não escreve nada. A receita é somada na leitura, sem contador a incrementar.

O nome do plano é cosmético. `ensurePlanLabel` consulta a Stripe com teto de 3 s e sem retry, e qualquer
falha vira `plan-label-unresolved` no log sem mudar a resposta do webhook. A resposta de sucesso é
`{ "ok": true }`, sem o evento: a fatura traz e-mail e endereço do cliente, que não devem ir para o log de
entregas da Stripe.

**Pagamento assíncrono.** Boleto, Pix e débito em conta concluem a sessão de Checkout sem pagamento e
confirmam dias depois. O dono da sessão é achado por `client_reference_id`, depois `metadata.profileId`,
depois o `customer`. A escrita de `checkoutPayment` segue `decideCheckoutPaymentWrite`
(`apps/api/(shared)/lib/checkout-payment-state.ts`), numa transação:

1. Nada gravado: aplica.
2. Outra sessão gravada: aplica se o evento não for mais antigo que o `lastEventAt` gravado.
3. Mesma sessão já `paid` ou `failed`: ignora. Uma sessão encerrada não volta a pendente, nem com um
   `completed` atrasado.
4. Mesma sessão `pending` e evento `pending`: ignora.
5. Caso contrário, aplica.

Um `async_payment_succeeded` que chega antes do `completed` grava `paid` direto, e o `completed` atrasado cai
na regra 3. O aviso no sino sai só quando a transição foi aplicada, com o `event.id` no id do documento.

O pendente vale até `expiresAt`, sete dias depois do último evento da sessão: o boleto vence em três dias por
padrão e a compensação leva até dois dias úteis. Passado o prazo sem evento final, a conta volta a poder
assinar. As transições `incomplete → active` e `incomplete → incomplete_expired` da assinatura não geram
aviso de assinatura, porque o aviso dessa confirmação vem do evento da sessão.

O gate de plano não muda. Uma assinatura `incomplete` não é viva e nega acesso. Se a medição na sandbox
mostrar que Boleto ou Pix fazem a assinatura nascer `active`, o acesso é liberado antes da compensação; a
aba mostra então o plano atual com a linha "O último pagamento ainda está sendo compensado", e decidir se
isso basta fica com o fork.

**Versão de API do endpoint.** O fim do período é lido de `items.data[0].current_period_end`, que é onde a
versão `2025-09-30.clover` (fixada em `getStripe()`) o entrega. O evento lido pela lista de eventos usa a
versão padrão da conta, não a do endpoint; ver [Eventos perdidos](#eventos-perdidos). Um endpoint registrado numa versão anterior a
2025-03-31 manda o campo em outro lugar, e o snapshot grava `currentPeriodEnd: null`; a UI então omite a
data.

## Eventos perdidos

A Stripe reentrega um evento por até três dias. Para quedas mais longas, `GET /cron/payment-events` roda todo
dia às 10h UTC (`apps/api/vercel.json`), lista os eventos dos 17 tipos tratados criados nos últimos 30 dias e
processa os que não têm marca em `paymentEvent`, do mais antigo ao mais novo, pelo mesmo código do webhook
(`(shared)/lib/payment-events.ts`). Eventos com menos de 15 minutos ficam de fora, porque ainda podem estar em
entrega normal. A tarefa liga junto com as duas chaves Stripe e usa o `CRON_SECRET`.

| Condição | Resposta |
|----------|----------|
| `CRON_SECRET` definido e cabeçalho ausente ou errado | 401 `CRON_UNAUTHORIZED` |
| Falta uma das duas chaves, ou chave de teste bloqueada em produção | 200 `{ "data": { "enabled": false } }`, mesmo sem segredo |
| Chaves presentes e sem `CRON_SECRET` | 503 `CRON_NOT_CONFIGURED` |
| A Stripe não respondeu à lista | 503 `PAYMENTS_PROVIDER_UNAVAILABLE` |
| Execução concluída | 200 com `listed`, `recovered`, `failed`, `remaining`, `truncated` e `mayPredateWindow` |

Quando o evento da lista é de outra família de versão da API (o nome depois do ponto, hoje `clover`), a
assinatura ou a fatura é buscada de novo com a versão fixada antes de gravar.

**À mão.** O comando chama a rota publicada e, sem `--apply`, só mostra:

```bash
pnpm --filter api recover-payment-events --api-url=https://api.exemplo.com
pnpm --filter api recover-payment-events --api-url=https://api.exemplo.com --apply
```

`CRON_SECRET` vem do terminal ou de `apps/api/.env`.

**Alertas** (log e coletor, no máximo um de cada por execução, sem id nem dado pessoal):
`payment-events-recovered`, `payment-event-recovery-failed` e `payment-event-recovery-unavailable`. O coletor
agrupa pelo nome, então resolva a issue depois de tratar para a próxima queda avisar de novo. Um tipo que
aparece recuperado todo dia provavelmente falta no endpoint. Um evento que falha sempre alerta todo dia até
alguém corrigir ou ele sair da janela.

**Limites.** A rota tem 60 s: a lista para aos 20 s (40 s na simulação) e o processamento aos 40 s. Com
`remaining` maior que zero, a execução seguinte continua de onde parou. Com `truncated: true`, só os eventos
mais novos foram conferidos, e repetir não alcança os antigos; aumente `LISTING_BUDGET_MS` em
`(shared)/lib/payment-event-recovery.ts`. Com `mayPredateWindow: true`, o evento mais antigo da lista também
estava sem marca, e a queda pode ter começado antes dos 30 dias. Um aviso no sino pode sair dias depois do
fato.

## Cadastro na Stripe pelo kickoff

`pnpm --filter api stripe-setup` lê os planos do `docs/product/kickoff.json` (ou da pasta em
`KICKOFF_PRODUCT_DIR`) e compara com a conta da `STRIPE_SECRET_KEY`, lida do terminal ou do `apps/api/.env`.

```bash
pnpm --filter api stripe-setup --api-url=https://api.example.com           # simulação
pnpm --filter api stripe-setup --api-url=https://api.example.com --apply   # cria o que falta
```

> **Fork que já montou o catálogo à mão:** o comando reconhece um preço só pela `lookup_key`. Sem ela, ele
> propõe criar planos ao lado dos atuais. Antes de usar `--apply`, grave em cada preço do Dashboard uma
> `lookup_key` e escreva a mesma chave em `monetization.plans[].lookupKey` no `kickoff.json`.

- **Modo real.** Com `sk_live_` ou `rk_live_`, `--apply` pede `--allow-live-mode`.
- **Permissões.** Uma chave restrita precisa de `product_write`, `plan_write`, `webhook_write` e
  `customer_portal_write`. Use uma chave só para o cadastro, passada no terminal, fora da Vercel.
- **O que cria.** Um preço por plano mensal ou anual pago. Mensal e anual com o mesmo nome, moeda e itens dividem
  o produto. Plano avulso ou gratuito não é criado. Item com mais de 80 caracteres, plano com mais de 15 itens,
  portal com mais de 10 produtos ou com dois preços do mesmo produto no mesmo intervalo param a execução antes de
  qualquer escrita.
- **O que não faz.** Não altera produto, preço nem webhook existente, e não apaga nada. Diferença de valor,
  moeda, intervalo, nome ou itens é só relatada, assim como preço ou produto arquivado.
- **Chave do plano.** A primeira aplicação grava `lookupKey` no `kickoff.json` antes de criar na Stripe. Não mude
  à mão. Se ela se perder, a simulação lista o produto em "Not in kickoff.json" com a chave para recolocar.
- **Webhook.** A identidade é a URL. O segredo aparece na criação; a API não o devolve de novo, mas o Dashboard
  permite revelar. Em localhost o webhook não é criado: use `pnpm --filter api dev:with-stripe`.
- **Retomada.** Se parar no meio, rode de novo: só o que falta é criado.
- **Portal.** Sem portal salvo no Dashboard, o comando cria uma configuração própria (cancelamento no fim do
  período, troca de plano com cobrança proporcional, cartão, e-mail e faturas) e `POST /payments/portal` a usa,
  consultando a Stripe no máximo uma vez por hora por processo. Com portal salvo no Dashboard, nada é criado:
  acrescente os planos lá. O Dashboard não edita a configuração do comando; para voltar ao portal padrão,
  desative-a (acrescente `--live` na conta real):

  ```bash
  stripe post /v1/billing_portal/configurations/bpc_... -d active=false
  ```

A landing guarda o catálogo por até uma hora. Com Stripe Tax ligado, confira o comportamento de imposto dos
preços, que o comando não define.

Depois da primeira troca de preço pela tela do admin, o valor do `kickoff.json` é só o inicial. Uma nova
execução acha o plano pela `lookup_key`, que foi transferida, relata a diferença de valor e não recria o
preço. Com `--apply`, também conserta o portal próprio que não listar o preço novo.

## Checkout, portal e erros

- O checkout recusa quem já tem assinatura viva (`active`, `trialing`, `past_due`, `unpaid`, `paused`) com
  409 `PAYMENTS_SUBSCRIPTION_ALREADY_ACTIVE`: trocar de plano é pelo portal.
- O checkout também recusa, com 409 `PAYMENTS_CHECKOUT_PAYMENT_PENDING`, quem tem um pagamento assíncrono
  pendente e não expirado (`isCheckoutPaymentPending`) ou uma assinatura `incomplete`. Pagamento `failed`,
  `paid` ou expirado não bloqueia. A recusa é de `refusePendingCheckout`, que a compra avulsa pode chamar.
- Na volta com `?checkout=success`, enquanto a assinatura não está no perfil, os botões "Assinar" ficam
  desabilitados. Com a confirmação da volta, essa espera costuma durar uma requisição. A recusa acima só enxerga o que já está no perfil, então é a UI que cobre essa janela. A
  espera acaba quando o pagamento aparece como pendente: a aba troca a lista de planos pelo card "Pagamento
  pendente", com o botão "Ver faturas" que abre o Customer Portal (o mesmo botão some sem
  `stripeCustomerId`). A Stripe também manda o boleto ou o código Pix por e-mail.
- Um pagamento `failed` com `expiresAt` no futuro mostra um alerta acima dos planos, que voltam a ser
  assináveis.
- Duas abas pagas antes de qualquer webhook ainda geram duas assinaturas na Stripe. O perfil guarda a mais
  recente e o expurgo cancela só essa. É um risco aceito para o MVP; a correção, para quem precisar dela
  antes do release, está no item 12 do [`PRE-PRODUCTION.md`](PRE-PRODUCTION.md#12-stripe--só-se-o-fork-cobra-assinatura).
- O `priceId` do corpo só nomeia o preço. A API consulta a Stripe e recusa preço inexistente, inativo,
  avulso ou de produto arquivado com 404 `PAYMENTS_PLAN_NOT_FOUND`. Preço avulso se compra por
  `POST /payments/purchases` (ver "Compra avulsa").
- O cliente Stripe é criado com a chave de idempotência `customer-<profileId>`, então clique duplo não gera
  dois clientes.
- O portal exige `stripeCustomerId`: sem ele, 409 `PAYMENTS_CUSTOMER_NOT_FOUND`. A sessão abre com a
  configuração criada pelo `stripe-setup`, se houver; sem ela, ou se a consulta falhar, com a padrão da conta.
- Qualquer outra falha da Stripe (chave recusada, rede, 5xx) vira 503 `PAYMENTS_PROVIDER_UNAVAILABLE`.
- Personificação é só leitura: checkout e portal respondem 403 `AUTH_REQUEST_IMPERSONATION_READ_ONLY`, e os
  botões ficam desabilitados.
- Pagamento falho, fim do teste grátis, renovação e cartão vencendo são avisados pelos e-mails da própria
  Stripe, com link para o Customer Portal. O core não manda e-mail próprio para esses casos; o passo de ligar
  está em [`FORKING.md`](FORKING.md), seção 7.2, passo 3 de "Depois, nos dois caminhos".

Os códigos novos têm tradução nos 3 idiomas em `apiErrors`.

## Confirmação na volta do checkout

O `success_url` da assinatura termina em `&session_id={CHECKOUT_SESSION_ID}`, que a Stripe troca pelo id da
sessão. A volta da compra avulsa já trazia o id. Ao voltar, a aba de cobrança (ou a seção de compras) chama
`POST /payments/checkout/confirm` com `{ sessionId }` uma vez por id, e a API grava o que a sessão prova sem
esperar o webhook. Em desenvolvimento sem `stripe listen`, é isso que libera o plano. Com a medição de analytics
ligada, a chamada também acontece quando o webhook já atualizou a conta, uma vez por sessão, para buscar o
valor cobrado.

- **Entrada:** `sessionId` com prefixo `cs_` e até 255 caracteres; fora disso, 400 `VALIDATION_FAILED` sem
  chamar a Stripe. O id só diz qual sessão pedir. Tudo que é gravado vem de
  `checkout.sessions.retrieve(id, { expand: ["subscription"] })`.
- **Dono:** o `customer` da sessão tem de ser o `stripeCustomerId` de quem chama. Sessão inexistente, de
  outro customer, perfil sem customer ou sessão em modo `setup` recebem o mesmo 404
  `PAYMENTS_CHECKOUT_SESSION_NOT_FOUND`, para a resposta não dizer se um id existe.
- **Resposta:** `{ mode, sessionStatus, paymentStatus, amountTotal, currency, priceId }`. `amountTotal` vem na
  menor unidade da moeda, com imposto quando cobrado; `priceId` é o do primeiro item da assinatura expandida
  ou, na compra avulsa, o da metadata da sessão. A app usa esses campos para o evento `purchase` (ver
  "Métricas do funil").
- **Sessão aberta ou expirada:** 200 com a mesma resposta e nada gravado.
- **Sessão completa:** as mesmas funções do webhook (`billing-sync.ts`) gravam a assinatura, os recursos (só
  quando a Stripe devolve ao menos um; o resumo de recursos é calculado de forma assíncrona e pode vir vazio
  logo após o pagamento), o `checkoutPayment` pendente de quem pagou com Boleto, Pix ou débito, e a compra
  avulsa.
- **Carimbo de tempo:** assinatura e recursos usam `subscription.created`, no relógio da Stripe. Qualquer
  evento já gravado daquela assinatura é pelo menos tão novo e vence; um `customer.subscription.created`
  que chegue depois é ignorado, e um `updated` aplica por cima. Pagamento pendente e compra usam o instante
  da confirmação, porque ordenam por estado.
- **Corrida com o webhook:** `applySubscriptionState` devolve o valor anterior lido dentro da transação, e é
  dele que saem aviso e trilha de auditoria. Webhook e confirmação aplicando juntos deixam uma
  `subscription.activate` só. A chave da trilha na confirmação é `stripe_checkout-return_<sessionId>_<ação>`;
  a do webhook continua `stripe_<eventId>_<ação>`. As linhas de log são as mesmas do webhook
  (`webhook-subscription-reconciled` etc.), com `eventType=checkout.return`.
- **Fica só no webhook:** a transição final do pagamento assíncrono (`paid`/`failed`) e o aviso
  `checkoutPaymentConfirmed`, as faturas pagas e os contadores do resumo do admin (`paidInvoice`,
  `subscriptionActivation`). Em desenvolvimento sem `stripe listen`, esses contadores continuam vazios.
- **Falha:** erro da Stripe ou do Firestore responde 503 `PAYMENTS_PROVIDER_UNAVAILABLE` e registra
  `checkout-confirm-failed`. O app não mostra toast: a releitura da conta a cada 3 s (dez vezes) segue como
  rede, e o webhook grava o mesmo estado quando chegar.
- **Personificação:** o app não chama a confirmação, e uma chamada direta recebe 403
  `AUTH_REQUEST_IMPERSONATION_READ_ONLY` do guard.

## Métodos de pagamento no Checkout de assinatura

O core não fixa `payment_method_types`: quem decide os métodos é o Dashboard (Settings → Payment methods).
No modo `subscription` do Checkout, os métodos que a Stripe aceita incluem cartão, Link, Apple Pay, Google
Pay, SEPA Debit, ACH Direct Debit, Boleto e Pix Automático. Confira a elegibilidade de cada um na conta antes
de anunciar; o Pix aparece como "invite only" para empresa no Brasil. Métodos que só funcionam com
`collection_method: send_invoice` não são suportados por este fluxo.

## Moeda por região

Desligada por padrão. `BILLING_CURRENCY_BY_COUNTRY` (`"BR:brl,US:usd"`) e `BILLING_CURRENCY_BY_LOCALE`
(`"pt-br:brl,en:usd,es:eur"`), na `apps/api`, ligam a escolha quando ao menos um par é válido. Par malformado
é ignorado: país com duas letras maiúsculas, idioma entre os do produto, moeda com três letras minúsculas. A
regra mora só na API (`apps/api/(shared)/lib/billing-currency.ts`), e o país vence o idioma.

- `GET /payments/catalog?locale=&country=`: a landing passa o país do header `x-vercel-ip-country` que a
  Vercel põe na requisição do visitante, porque o header da chamada servidor-a-servidor seria o do
  datacenter. Parâmetro inválido é ignorado, nunca recusado.
- `GET /payments/plans?locale=`: chamada do navegador, então o país vem do header da própria requisição.
- `POST /payments/checkout`: a moeda sai do header e do `locale` do corpo, nunca de um campo enviado pelo
  cliente. Com a moeda ligada, a sessão sempre recebe `currency` explícito: a escolhida, se o preço é vendido
  nela, ou a padrão do preço. Assim o Checkout cobra a moeda que a aba mostrou.

Cada preço precisa da moeda em *Add currency* no Dashboard (`currency_options`). Preço sem a moeda escolhida
aparece e é cobrado na moeda padrão. Com a moeda ligada, o catálogo pede `currency_options` à Stripe, guarda
todas as opções no cache de uma hora e escolhe a moeda por requisição, sem chamada nova. `PlanDTO` ganha
`currencyOptions` (padrão primeiro, depois em ordem alfabética), ausente com a moeda desligada.

O snapshot da assinatura grava a moeda cobrada (`subscription.currency`) e o valor nessa moeda. Se o
payload não trouxer `currency_options`, o valor fica `null` e a aba completa pelo catálogo.

Fora da Vercel o header não existe e a escolha cai no idioma. Fora da Vercel o header também pode vir do
cliente, o que só muda qual das moedas cadastradas pelo fork aparece.

Alternativa sem código: o Adaptive Pricing do Dashboard converte o preço no Checkout, com custo de 2% a 4%
para o cliente segundo a spec. Com ele ligado, landing e Checkout podem mostrar moedas diferentes. Um
cliente que já pagou numa moeda e tenta assinar em outra recebe erro da Stripe, que vira 503
`PAYMENTS_PROVIDER_UNAVAILABLE`.

## Impostos (Stripe Tax)

Desligado por padrão. `BILLING_AUTOMATIC_TAX_ENABLED="true"` na `apps/api` acrescenta à sessão de Checkout
`automatic_tax: { enabled: true }`, `billing_address_collection: "required"`,
`tax_id_collection: { enabled: true }` e `customer_update: { address: "auto", name: "auto" }`. O último é
exigido pela Stripe quando a sessão usa um cliente existente e coleta endereço e ID fiscal, e é o que grava
esses dados no cliente da Stripe. Nada disso vai para o perfil. Qualquer outro valor, vazio incluído,
desliga.

A Stripe Tax não atende empresa sediada no Brasil; NF-e e NFS-e ficam fora do core. Quem precisa que outro
responda pelo imposto precisa de um merchant of record, fora deste fluxo.

A receita do admin soma `amountPaid - taxAmount` por fatura. Fatura gravada antes do campo lê `taxAmount`
como `0`. `total_taxes` informa o imposto tanto no preço com imposto incluso quanto no imposto por fora.
Uma fatura quitada pelo saldo do cliente na Stripe paga `0` e ainda lista o imposto; ela conta `0`, nunca
receita negativa. A soma é por moeda: o admin não converte nem soma moedas diferentes.

## Período de teste e código promocional

Os dois são desligados por padrão e independentes. Sem configuração, a sessão de Checkout é a mesma de
antes, e nenhuma chamada extra vai à Stripe.

**Teste grátis, por plano.** O preço recorrente na Stripe ganha o metadado `trial_period_days` com um
inteiro de `1` a `730` (espaços nas pontas são aceitos). A sessão de assinatura leva
`subscription_data.trial_period_days` com esse valor. O mínimo de 1 vem da referência de
`checkout.sessions.create`; o teto de 730 dias segue o limite de dois anos que a Stripe impõe ao fim do teste
de uma assinatura (`trial_end`). Vazio, `0`, negativo, decimal, texto ou acima de 730 contam como plano sem
teste: o checkout segue, sem erro e sem log. O preço já vem da leitura que a rota faz para validar o plano,
então ler os dias não custa chamada nova.

**Um teste por cliente.** `isTrialEligible` (`apps/api/(shared)/lib/billing.ts`) nega o teste quando o
perfil tem qualquer `subscription` gravada (a rota já recusou as vivas, então é uma encerrada) e, sem
snapshot mas com `stripeCustomerId`, quando `stripe.subscriptions.list({ customer, status: "all", limit: 1 })`
devolve alguma. Com `status: "all"`, quem abandonou um Boleto (`incomplete_expired`) também perde o teste.
Cliente criado na própria requisição não dispara a consulta. Se ela falhar, o checkout responde 503
`PAYMENTS_PROVIDER_UNAVAILABLE` e registra `checkout-failed`, como as outras falhas da Stripe. A regra é por
perfil e por cliente Stripe: outra conta, com outro e-mail, ganha outro teste.

**Código promocional.** `BILLING_PROMOTION_CODES_ENABLED="true"` na `apps/api` põe
`allow_promotion_codes: true` na sessão de assinatura. Qualquer outro valor, vazio incluído, desliga. Cupom e
código promocional são criados no Dashboard; a Stripe valida validade, limite de uso e restrições, e o
desconto aparece no Checkout, na assinatura e na fatura. O core não guarda nem loga o código. A compra
avulsa não mostra o campo.

**Na aba de cobrança.** A sessão com teste volta com `payment_status: "no_payment_required"`, e webhook e
confirmação da volta tratam isso como pagamento aprovado: gravam a assinatura `trialing` com `trialEnd` e os
recursos. Com status `trialing`, `trialEnd` preenchido e sem cancelamento agendado, o card "Plano atual"
troca "Renova em" por "Teste grátis até <data>". Com cancelamento agendado mostra "Termina em <data>"; sem
`trialEnd` (snapshot antigo) ou fora de `trialing`, a linha de antes. O card continua com o preço de lista,
sem o desconto.

**No resumo do admin.** A primeira fatura de uma assinatura com teste tem valor `0` e
`billing_reason = subscription_create`. Ela entra em `paidInvoice` e grava a contratação em
`subscriptionActivation` no início do teste, mesmo que a pessoa nunca chegue a pagar. A receita não muda,
porque soma o valor pago. Separar teste de contratação paga fica para quando um produto pedir.

## Compra avulsa

Um preço **One-off** ativo, de produto ativo, aparece na aba de cobrança como compra única, abaixo dos planos.
Fork sem preço avulso e conta sem compra veem a aba exatamente como antes: a seção não é montada.

- **Catálogo:** `GET /payments/products` (`requireCommonPanelApi`) lista os preços `type: "one_time"` ativos,
  na mesma forma de `PlanDTO` sem o intervalo. Cobrança desligada responde `200 { enabled: false, products:
  [] }`; falha da Stripe, 503 `PAYMENTS_PROVIDER_UNAVAILABLE`. A moeda por região vale como nos planos.
  `/payments/plans` e `/payments/catalog` não mudam, e a landing não mostra produto avulso.
  Preço de valor livre ("o cliente escolhe o preço", `custom_unit_amount`) fica de fora da lista e a compra
  dele responde 404: nele quem paga decidiria quanto vale o acesso vitalício.
- **Checkout:** `POST /payments/purchases` com `{ priceId, locale? }`. Assinatura viva não impede. Recusa
  pagamento assíncrono pendente (409 `PAYMENTS_CHECKOUT_PAYMENT_PENDING`, o mesmo slot da assinatura), preço
  inexistente, recorrente, inativo, de valor livre ou de produto arquivado (404 `PAYMENTS_PRODUCT_NOT_FOUND`) e produto já
  comprado e não estornado (409 `PAYMENTS_PURCHASE_ALREADY_OWNED`; pacote de créditos fica fora dessa
  recusa, ver "Créditos por uso"). Os recursos que a compra libera são as
  Features ligadas ao produto no Dashboard (`products.listFeatures`), lidas aqui e congeladas nos metadados
  da sessão (`purchasePriceId`, `purchaseProductId`, `purchaseProductName`, `purchaseFeatures`). Se a lista
  passar de 500 caracteres, o limite da Stripe por valor de metadado, a rota responde 503
  `PAYMENTS_PROVIDER_UNAVAILABLE` e registra `purchase-features-overflow`. A volta usa
  `?purchase=success&session_id=…` ou `?purchase=canceled`, nunca `checkout=`, para não travar os planos.
- **Webhook:** o acesso só nasce aqui, dos metadados assinados. Sessão sem os metadados da compra (Payment
  Link, sessão criada à mão) é ignorada com `webhook-purchase-unrecognized`. A compra só avança: sem
  registro, qualquer estado entra; `pending` vai para `paid`, `disputed`, `failed` ou `refunded`; `paid` e
  `disputed` trocam entre si e vão para `refunded`; `failed` e `refunded` são terminais. `paidAt` é gravado
  uma vez. Reentrega e `completed` atrasado são ignorados. A
  transação lê a compra, o perfil e as outras compras do dono antes de escrever, e regrava
  `purchaseAccess` a partir delas, então duas compras simultâneas não se apagam.
- **Estorno:** só o total retira o acesso. Se o `charge.refunded` chegar antes de qualquer evento da sessão,
  fica um marcador em `purchaseRefund/<payment_intent>` e o `paid` que chegar depois entra como `refunded`.
- **Contestação:** os três `charge.dispute.*` são decididos pelo `status` da disputa e pelo relógio do
  evento (`created`), não pelo nome dele, e a Stripe não é consultada. Na mesma disputa, um evento mais
  antigo que o gravado é ignorado, e no mesmo segundo um status final não volta atrás.

  | `status` da disputa | Efeito na compra | Aviso ao admin |
  |---------------------|------------------|----------------|
  | `warning_needs_response`, `warning_under_review` (consulta do banco) | nenhum | `paymentInquiryOpened` |
  | `needs_response`, `under_review`, `appeal_*` e qualquer valor desconhecido | `disputed`, com o mesmo acesso | `paymentDisputeOpened` |
  | `lost` | `refunded`, pelo caminho do estorno | `paymentDisputeOpened`, se ainda não tinha sido avisada |
  | `won`, `warning_closed`, `prevented` | volta a `paid` se nenhuma outra disputa pesar | nenhum |

  Com várias disputas no pagamento, uma perdida basta para `refunded`; senão, uma aberta mantém `disputed`.
  Disputa que chega antes da compra fica em `purchaseDispute` e é aplicada quando o `paid` chega. Vitória
  depois de uma derrota não devolve o acesso: a compra já é terminal. Disputa parcial perdida retira o acesso
  inteiro. Em cobrança de assinatura só sai o aviso; nada é cancelado. O aviso vai a cada perfil admin não
  apagado, com valor, prazo e link para o pagamento na Stripe, uma vez por fase. Se a gravação de algum
  falhar, o webhook responde 500 e a reentrega completa o que faltou, salvo se a disputa for encerrada sem
  derrota antes dela: o evento antigo é ignorado e o encerramento não avisa. O comprador vê "Em contestação"
  no histórico e não é avisado. A evidência é enviada pelo painel da Stripe. Fork que não acrescentar os eventos
  ao endpoint não reage à disputa, salvo pela tarefa de [Eventos perdidos](#eventos-perdidos).
- **Lista:** `GET /payments/purchases` devolve as compras do dono, da mais nova para a mais antiga, sem tocar
  a Stripe (responde com a cobrança desligada também). Personificando, o admin lê a lista e não compra.
- **Acesso:** ver a tabela abaixo. Compra não conta como assinatura.

Compra em `mode: "payment"` não gera fatura, então a receita do mês na home do admin não soma compras
avulsas.

## Acesso por plano

A API decide; a tela só antecipa a decisão com os dados que a API calculou. A regra pede as duas coisas, e a
negação vence:

| Cobrança ligada | Assinatura viva | Recurso pedido | Recurso no perfil | Resultado |
|-----------------|-----------------|----------------|-------------------|-----------|
| não | qualquer | qualquer | qualquer | passa |
| sim | não | qualquer | qualquer | 403 `PLAN_SUBSCRIPTION_REQUIRED` |
| sim | sim | nenhum | qualquer | passa |
| sim | sim | `X` | não | 403 `PLAN_FEATURE_REQUIRED` |
| sim | sim | `X` | sim | passa |
| sim | qualquer | `X` | comprado (`purchaseAccess`) | passa |
| sim | não | nenhum | comprado | 403 `PLAN_SUBSCRIPTION_REQUIRED` |

"Assinatura viva" é `LIVE_SUBSCRIPTION_STATUSES` (`active`, `trialing`, `past_due`, `unpaid`, `paused`): o
gate não bloqueia inadimplência, que fica a critério de cada fork. Status e recursos chegam em eventos
diferentes, e a conjunção cobre a janela entre eles: quem cancelou perde o acesso assim que o status cai,
mesmo com a lista de recursos ainda gravada. Logo depois do checkout, o gate por recurso nega por alguns
segundos, até o evento de recursos chegar.

- **API:** `requirePlanApi(requirement, handler)` em `apps/api/app/(guards)/plan.ts` compõe
  `requireCommonPanelApi`. `requirement` é `{}` (só assinatura viva), `{ feature: "<lookup_key>" }`, `null`
  (sem gate) ou uma função que devolve um desses, avaliada a cada requisição. A escrita personificada continua
  recusada como `AUTH_REQUEST_IMPERSONATION_READ_ONLY` antes de o plano ser olhado. Para uma checagem no meio
  do handler, `refusePlanAccess(profile, requirement)` devolve a `Response` 403 ou `null`. Rota de dado da
  organização passa o mesmo requisito pelo guard dela, `requireOrganizationApi(handler, { plan })`, que faz a
  checagem na mesma ordem; é assim que o `POST /entities` usa.
- **Conta:** `GET /account` e `PUT /account` devolvem `planAccess` (`enforced`, `subscribed`, `features` e,
  só para quem comprou algum recurso, `purchasedFeatures`),
  calculado a cada requisição sem chamar a Stripe. `enforced` é `isBillingEnabled()`; se a API pode vender é
  outra pergunta, respondida por `isSellingEnabled()`.
- **App:** `<PlanGate requirement={...} loadingFallback={...}>` em `apps/app/shared/components/ui/PlanGate.tsx`
  lê a conta com `useMyAccount` e, negado, troca o conteúdo por um convite traduzido com link para
  `/<locale>/account?tab=billing`. Se a conta não carrega, mostra o conteúdo: a API recusa de qualquer jeito e
  o código chega traduzido no toast.
- **Demonstração:** `NEXT_PUBLIC_ENTITY_REQUIRED_FEATURE`, com o mesmo valor na `apps/api` e na `apps/app`,
  coloca a criação de `entity` (`POST /entities` e `/entities/create`) atrás desse recurso. Vazia, o CRUD é o
  de sempre e a tela nem monta o `PlanGate`. Na `apps/app` o valor entra no build.
- **Recursos na Stripe:** cada recurso é cadastrado em Product catalog → Features com o `lookup_key` que o
  código pede, e ligado aos produtos que o incluem. Recurso ligado a um produto só vale para quem já assina
  a partir do próximo ciclo (comportamento documentado pela Stripe). Fork que não cadastra recursos usa só o
  gate por status: o gate por recurso nega todo mundo, porque a lista fica vazia.

## Limites por plano

O gate de recurso responde "pode ou não pode". O limite responde "quantos": o plano gratuito mantém 3
registros, o assinante 20, quem tem o recurso `pro-records` 100. A criação acima do teto volta
403 `PLAN_LIMIT_REACHED`.

**Onde declarar.** Em `planLimits()`, no arquivo `apps/api/(shared)/lib/plan-limits.ts`. Cada recurso
limitado ganha uma entrada:

```ts
entity: { free: 3, subscribed: 20, features: { "pro-records": 100, "unlimited-records": null } }
```

As chaves de `features` são os `lookup_key` dos recursos da Stripe, os mesmos que o `requirePlanApi` usa.
`null` é ilimitado. Recurso sem entrada no mapa não tem teto.

**Qual teto vale para a pessoa.** Entram as camadas que ela tem, e vence a mais generosa:

| Camada | Vale quando |
|--------|-------------|
| `free` | sempre |
| `subscribed` | há assinatura viva |
| `features[chave]` | a chave está nos recursos da assinatura viva ou em `purchasedFeatures` (compra avulsa) |

Se alguma camada que vale for `null`, não há teto. Com a cobrança desligada (`planAccess.enforced` falso,
que inclui o modo `simple`), nenhum teto é imposto.

**Ordem e escopo.** O gate de recurso roda primeiro: quem não tem o recurso exigido recebe
`PLAN_FEATURE_REQUIRED`, nunca `PLAN_LIMIT_REACHED`. A contagem é dos registros ativos da organização
(`deletedAt == null`), e o plano é o de quem cria. Numa organização com membros, um membro sem assinatura
pode ser barrado pela contagem da organização mesmo que o dono assine. O inverso também vale: um membro
assinante cria acima do teto numa organização cujo dono está no gratuito, e o dono passa a ver "5 de 3".
Cobrança por organização está fora do corte.

**Restaurar conta como criar.** Desfazer uma exclusão passa pela mesma checagem, senão o teto se contornaria
com criar, excluir, criar e restaurar.
Na restauração em lote (`POST /entities/bulk/restore`) voltam os registros que cabem, na ordem em que os ids
chegaram, e a resposta conta só esses; a rota não devolve `PLAN_LIMIT_REACHED`.

**Rebaixamento.** Quem cai de 100 para 3 continua com os 100 registros. O teto só impede criar e restaurar;
não apaga nem esconde nada.

**Corrida.** A contagem e a gravação rodam na mesma transação do Firestore (`createWithinLimit` e
`restoreWithinLimit` no `BaseRepository`), então dois cliques com uma vaga não passam os dois. O teste
`apps/api/__tests__/entityPlanLimit.emulator.test.ts` prova isso contra o emulador. Cada criação com teto
custa uma agregação `count()` a mais. Se a criação ficar frequente num escopo grande, o caminho é um
documento-contador, que precisa acompanhar criar, excluir, restaurar e o expurgo de conta.

**Importação em lote.** `POST /entities/import` grava cada pedaço numa única transação (`createManyOnce`):
se os registros que faltam não cabem no teto, o pedaço inteiro volta 403 `PLAN_LIMIT_REACHED` e nada dele é
gravado. Pedaços anteriores ficam.

**Aviso antes do teto.** Com limite a partir de 5, o uso em 80% ou mais é "perto do limite"
(`isNearPlanLimit`, no SDK). A listagem mostra um aviso com quantos itens faltam e o link "Ver planos", sem travar
nada; no teto, o convite toma o lugar dele. Quem criou, restaurou ou importou recebe também `planLimitNear`, no
máximo uma a cada 30 dias por pessoa, organização e recurso. Ela só se repete depois que o uso cai abaixo de 80%
e volta a subir, ou quando o limite muda. O estado fica em `organizationMember/{profileId}.planLimitNotices`.
Quem já estava em 80% ou mais sem nunca ter sido avisado recebe o aviso no próximo item que criar. A queda só é
registrada quando a própria pessoa cria ou restaura: se outro membro repuser a contagem, ela passa despercebida.
Um recurso limitado novo chama `notifyPlanLimitQuietly` depois de gravar, com a contagem que a transação devolve
(`total`).

**Na tela.** `GET /entities/usage` devolve `{ limit, used, creditCost }`, com `limit` e `used` nulos (e sem
contar nada) quando não há teto, e `creditCost` nulo quando nada é cobrado. A lista de entidades mostra "2 de 3" no cabeçalho e, no teto, desabilita "Adicionar"
e mostra o convite do `PlanGate` (`PlanGateInvite` com `PLAN_LIMIT_REACHED`). Quem abre `/entities/create`
direto recebe a recusa da API traduzida no toast.

**Demonstração.** `ENTITY_FREE_LIMIT`, só na `apps/api`: um inteiro a partir de 0 vira o teto do gratuito
para `entity`, e assinatura viva remove o teto. Vazia ou malformada, nada muda. O fork que quer freemium de
verdade declara os próprios tetos em `planLimits()` em vez de usar a variável.

## Créditos por uso

Um produto avulso com a metadata `credits=<inteiro>` no Dashboard da Stripe vira **pacote de créditos**. A
pessoa compra quantas vezes quiser; cada pagamento confirmado soma os créditos a um saldo, e a API desconta
desse saldo quando a ação custa crédito. O saldo é da pessoa (`ctx.subjectProfile.id`), não da organização.

**Marcar o pacote.** No produto, Metadata → `credits` = um inteiro de 1 a 1 000 000. Vazio ou ausente, o
produto continua sendo compra avulsa comum. Qualquer outro valor (`abc`, `0`, `1.5`) tira o produto do
catálogo e a compra dele responde 404 `PAYMENTS_PRODUCT_NOT_FOUND`: um erro de digitação venderia acesso
vitalício no lugar de créditos. A rota de compra congela o número na sessão (`purchaseCredits`) e a compra
grava `credits`. Pacote não entra em `purchaseAccess.productIds`, então a recusa
`PAYMENTS_PURCHASE_ALREADY_OWNED` não vale para ele. As Features ligadas ao produto continuam liberadas
como numa compra comum.

**Dados.** `creditBalance/{profileId}` guarda `balance`; sem documento, o saldo é 0. `creditEntry` é o
extrato, um lançamento por movimento, sempre gravado na mesma transação que muda o saldo:

| Movimento | `kind` | Id | Quando |
|-----------|--------|----|--------|
| Compra paga | `purchase` (+) | `purchase_<sessionId>` | compra sai de ausente ou `pending` para `paid` ou `disputed` |
| Estorno total ou disputa perdida | `refund` (−) | `refund_<sessionId>` | compra sai de `paid` ou `disputed` para `refunded`; o saldo pode ficar negativo |
| Uso | `debit` (−) | automático | `chargeCredits` com saldo suficiente |
| Devolução de uso | `reversal` (+) | `reversal_<debitId>` | a ação que debitou não aconteceu |

O crédito da compra mora dentro da transação de `purchaseRepository.applyTransition`, que já decide pela
máquina de estados da compra. Por isso a reentrega do webhook, a confirmação na volta do checkout e duas
chegadas simultâneas somam uma vez só. Estorno antes do pagamento (marcador em `purchaseRefund`) nunca
credita. Estorno parcial continua só registrado e não mexe no saldo.

**Cobrar uma ação.** Na rota, depois da validação e do guard:

```ts
const charged = await chargeCredits(
    ctx.subjectProfile.id,
    creditChargeOf(COST, "reportExport"),
    () => callPaidProvider(input) // devolve null quando a ação não aconteceu
);
if (!charged.ok) {
    return insufficientCredits(); // 402 CREDITS_INSUFFICIENT
}
```

`chargeCredits` debita antes e devolve o débito se a ação lançar erro ou responder `null`. É o desenho que
serve a uma chamada externa paga, que não cabe numa transação do Firestore, e nunca deixa gastar além do
saldo: a comparação acontece dentro da transação do débito. `creditChargeOf` responde `null` (nada é
cobrado) com a cobrança desligada ou sem custo. O motivo (`reportExport`) é uma chave estável; o app traduz
as conhecidas em `billing.credits.reasons` e mostra "Uso" para as outras. Saldo negativo recusa qualquer
débito até um pacote novo cobrir a diferença.

**Saldo baixo.** `CREDITS_LOW_BALANCE`, só na `apps/api`, é um inteiro a partir de 1. Quando um débito que
valeu deixa o saldo abaixo dele, a pessoa recebe a notificação `creditBalanceLow`, e não recebe outra enquanto o
saldo não voltar ao mínimo ou passar dele (marca em `creditBalance.lowBalanceNoticeBelow`). Débito devolvido e
estorno não avisam. A conferência lê o saldo do momento, que já desconta uma ação ainda em andamento: se ela falhar
depois, o aviso de outra ação que valeu já saiu. Baixar o mínimo não libera um aviso novo para quem já foi avisado: o
saldo precisa antes alcançar o mínimo antigo. Use um número igual ou maior que o custo da ação mais cara, senão a
recusa chega antes do aviso. Vazia ou malformada, nada muda. Quem cobra com `stageDebit`, dentro de uma transação
própria, chama `notifyLowCreditsQuietly(userId)` depois do commit; `chargeCredits` já faz isso.

**Leitura.** `GET /payments/credits` devolve `{ balance, low }` e `GET /payments/credits/entries` o extrato
paginado (`limit`, `cursor`), do mais novo para o mais antigo. As duas usam `requireCommonPanelApi`, leem só
o Firestore e respondem com a cobrança desligada também. Personificando, o admin lê o saldo e o extrato do
sujeito e não compra. O extrato precisa do índice composto `creditEntry (userId ASC, createdAt DESC)` de
`firestore.indexes.json`; sem ele, a rota responde 503 `PAGINATION_INDEX_MISSING` e a seção mostra o erro
com "Tentar de novo".

**Na tela.** A aba de cobrança ganha a seção "Créditos" acima das compras únicas: saldo, pacotes à venda e
extrato. Com `low` verdadeiro, uma linha abaixo do saldo avisa que ele está baixo, para quem tem saldo diferente de
zero ou algum lançamento. A seção não é montada sem pacote à venda, com saldo 0 e extrato vazio, e os pacotes não aparecem na
grade de compras únicas. O histórico de compras continua listando cada pacote comprado, como recibo.

**Demonstração.** `ENTITY_CREDIT_COST`, só na `apps/api`: um inteiro a partir de 1 é debitado a cada
`entity` criada, com o motivo `entityCreate`. Vazia ou malformada, nada muda. A ordem das recusas é
validação, plano exigido, saldo, teto do plano; quem bate no teto com saldo tem o débito devolvido e recebe
403 `PLAN_LIMIT_REACHED`, e o extrato mostra o par débito e devolução. Restaurar uma `entity` não debita.

A importação em lote cobra o mesmo custo por registro criado, com o motivo `entityImport` e um lançamento por
pedaço. A ordem lá é outra: o teto é conferido antes do saldo, então quem estoura os dois recebe
`PLAN_LIMIT_REACHED`, e não há par de débito e devolução.

**Geração com IA.** `AI_CREDIT_COST`, só na `apps/api`, é o custo fixo de cada geração, com o motivo
`aiGeneration`. Como a resposta chega aos poucos, o débito passa a valer no primeiro texto recebido do provedor:

| Situação | Débito |
|---|---|
| Provedor recusa, passa de 60 s, bloqueia a resposta ou encerra sem texto | devolvido |
| A pessoa para antes do primeiro texto | devolvido |
| A pessoa para depois do primeiro texto | mantido |
| O provedor cai, estoura o prazo ou bloqueia o resto da resposta (`content_filter`) depois do primeiro texto | mantido, com aviso de resposta interrompida |
| Resposta cortada pelo teto de saída | mantido, com aviso de resposta cortada |

Na Vercel, parar antes do primeiro texto só devolve o crédito quando a desconexão chega à função
([`PRE-PRODUCTION.md`](PRE-PRODUCTION.md), item 26). Detalhes de configuração em [`SETUP.md`](SETUP.md).

**Cobrar dentro de uma transação.** Quando o que se paga é gravado no próprio Firestore, use
`creditRepository.stageDebit(tx, …)` como última leitura da transação: o débito e a gravação entram juntos,
sem devolução para fazer. `chargeCredits` continua sendo o caminho para a ação que não cabe numa transação.

**Limites.** Todo débito de uma pessoa disputa o mesmo documento de saldo. O Firestore sustenta cerca de
uma escrita por segundo por documento de forma contínua, e a transação do Admin SDK tenta de novo em
contenção; rajadas maiores ficam mais lentas. Acima disso o fork precisa fatiar o saldo. Termos de
reembolso e validade dos créditos são decisão do fork: o core não expira crédito.

## Exclusão e exportação de conta

- O passo `billing` do expurgo roda **primeiro**. Com assinatura viva ou `incomplete`, cancela na Stripe
  (`subscriptions.cancel`, imediato, sem reembolso proporcional); assinatura que a Stripe já não tem conta
  como feita. A chamada leva a marca descrita em "Cancelamentos", e o registro do cancelamento fica depois do
  expurgo porque não aponta para a pessoa. Se o cancelamento falhar, ou se a Stripe estiver desligada com assinatura viva gravada, nada
  é apagado e `POST /account/deletion` responde 503 `ACCOUNT_DELETION_BILLING_FAILED`.
- ⚠️ Se a chave real for trocada pela de teste em produção, o expurgo não alcança as assinaturas reais. A
  Stripe deve responder que a assinatura não existe (não medido), o que conta como cancelamento feito: a conta
  seria apagada e a assinatura real continuaria cobrando. Cancele essas assinaturas no Dashboard da conta real.
- O arquivamento de usuário pelo admin (`DELETE /users/[id]`) segue a mesma regra antes do soft delete: com
  assinatura viva, cancela na hora; assinatura que a Stripe já não tem conta como cancelada. Se o
  cancelamento falhar, ou se a Stripe estiver desligada com assinatura viva gravada, o usuário não é
  arquivado e a rota responde 503 `USERS_DELETE_BILLING_FAILED`. Sem assinatura viva, a Stripe não é
  chamada. Nos dois casos, assinatura `incomplete` também é cancelada: um boleto pago depois ativaria uma
  assinatura sem perfil para gerenciar.
- Depois do cancelamento, o arquivamento desativa a conta no Firebase Auth e revoga as sessões dela. Se a
  desativação falhar, o usuário não é arquivado e a rota responde 503 `USERS_DELETE_AUTH_FAILED`, com a
  assinatura já cancelada. Na nova tentativa a Stripe só é chamada de novo se o webhook ainda não tiver
  gravado o cancelamento no perfil.
- A exportação leva `account.subscription`, `account.entitlements`, `account.checkoutPayment` e
  `account.stripeCustomerId`, com `null`
  quando não existem. `planAccess` fica fora: descreve o ambiente, não um dado do titular. Quem tem compra
  avulsa recebe também `account.purchaseAccess` e a seção `purchases` (`items`, `truncated`); sem compra, o
  arquivo é o mesmo de antes. Quem tem saldo diferente de 0 ou algum lançamento de crédito recebe a seção
  `credits` (`balance`, `entries`).
- O expurgo ganha o passo `purchases`, depois de `notifications` e antes de `profile`, que apaga as compras
  do titular sem chamar a Stripe: compra paga não tem nada a cancelar e o comprovante fica na Stripe. Um
  Boleto de compra que compense depois do expurgo não acha perfil (`webhook-profile-not-found`): o dinheiro
  entra sem acesso e o reembolso é manual, pelo painel.
- O passo `credits`, logo depois de `purchases`, apaga o extrato e o documento de saldo do titular.

## Troca de e-mail do titular

A troca de e-mail (`POST /account/email` e a confirmação pelo link) muda só o endereço do Firebase Auth. O
`customer` da Stripe guarda o e-mail com que foi criado no primeiro checkout
(`ensureStripeCustomer` em `apps/api/(shared)/lib/billing.ts`) e nada o atualiza depois: recibos e avisos
de cobrança seguem para o endereço antigo. O titular muda o endereço de cobrança pelo Customer Portal,
desde que o portal esteja configurado para permitir a edição dos dados do cliente (ver
`docs/PRE-PRODUCTION.md` §12).

## Métricas do funil

O dono de um fork decide se mantém o produto olhando três números: quantos visitaram, quantos se cadastraram
e quantos pagaram. O core mede cada um num lugar diferente, e esta seção diz onde.

### Eventos no Google Analytics

Com `NEXT_PUBLIC_GA_MEASUREMENT_ID` configurado e o consentimento de medição aceito, a app envia:

| Evento | Quando sai | Parâmetros |
|--------|------------|------------|
| `begin_checkout` | A API criou a sessão de checkout (assinatura ou compra avulsa), logo antes de a página ir para a Stripe. Recusa da API (já assina, produto já comprado) não envia. | `items: [{ item_id: <price id>, item_category: "subscription" \| "one_time", quantity: 1 }]`, sem `value` |
| `purchase` | A volta do checkout confirmou a sessão com `status = complete` e `payment_status = paid`. | `transaction_id` (id da sessão da Stripe), `value` (unidade maior da moeda, imposto incluído), `currency` (maiúscula), `items` com o preço |

O `begin_checkout` vai sem `value` porque o preço de lista pode diferir do cobrado (moeda regional, cupom).
O valor do `purchase` vem da resposta de `POST /payments/checkout/confirm`, que passou a devolver
`amountTotal`, `currency` e `priceId` da sessão. Nenhum dos dois leva e-mail, nome, `profileId` ou
`customerId`.

O `purchase` **não** sai quando:

- o visitante recusou a medição ou o GA não está configurado (a app se comporta como antes);
- o checkout terminou sem cobrança: teste grátis ou cupom de 100 % (`no_payment_required`);
- o pagamento ficou pendente (Boleto, Pix): a compensação chega só pelo webhook, e o envio pelo servidor
  (Measurement Protocol) está fora do corte;
- a pessoa fechou a aba antes da volta do checkout;
- quem está na tela é um admin personificando a conta.

**Uma vez por sessão.** Depois de enviar, a app grava `analytics:transaction:<id da sessão>` no
`localStorage`, e recarregar a URL de volta ou abri-la noutra aba não gera outro `purchase`. A sessão sem
compra a enviar (teste grátis, Boleto pendente) também é marcada, senão cada recarga da URL de volta
consultaria a Stripe de novo. O marcador só é gravado com a medição ligada, ou seja, com consentimento.

**Webhook antes da volta.** É comum o `checkout.session.completed` chegar antes de a pessoa voltar. Antes,
a confirmação da volta só rodava enquanto a conta não refletia a compra. Agora ela roda também com a conta já
atualizada, desde que a medição esteja ligada e a sessão ainda não tenha sido medida. A chamada é
idempotente (mesmas funções do webhook), e o custo é uma leitura à Stripe na primeira volta de quem aceitou a
medição.

### Exploração de funil no GA4

Em Explorar → Exploração de funil, monte os passos `page_view` → `sign_up` → `begin_checkout` →
`purchase`. Dois cuidados ao ler:

- o GA4 só conta quem aceitou a medição, então os números absolutos ficam abaixo dos reais; use a exploração
  para comparar taxas entre períodos, não para contar clientes;
- a receita de referência é a da Stripe, não a do GA4.

### Cartão de conversão na home do admin

A seção de cobrança da home do admin abre com um cartão de conversão: valores do mês corrente e, abaixo de
cada um, o do mês anterior, sempre em UTC.

| Número | Conta | Observação |
|--------|-------|------------|
| Cadastros | Perfis em `user` com `createdAt` no mês | Inclui conta desativada (soft delete) e admin: filtrar exigiria índice composto. Conta apagada pelo direito de exclusão sai da contagem, então o número de um mês passado pode cair. |
| Novas assinaturas | Documentos em `subscriptionActivation` com `activatedAt` no mês | Primeira fatura paga (`billing_reason = subscription_create`). Início de teste grátis conta. |
| Compras avulsas | Documentos em `purchase` com `paidAt` no mês | Compra reembolsada depois continua no mês em que foi paga. Some com a exclusão da conta, como o cadastro. |
| Conversão | Novas assinaturas ÷ cadastros do mesmo mês | "—" sem cadastro no mês. Pode passar de 100 %: quem se cadastrou num mês e assinou no seguinte entra só no numerador. Compras avulsas ficam fora da razão. |

As três contagens usam `count()` em campo único, servidas pelo índice automático; não há índice novo. São
seis agregações a mais no `GET /payments/summary` (três números, dois meses), em paralelo com as leituras
que já existiam. O cartão aparece mesmo sem venda alguma, acima da orientação de primeiro uso: muitos
cadastros e nenhuma assinatura é justamente o dado que decide congelar um fork. Com a cobrança desligada ou
no modo `simple`, a seção inteira some.

### Churn, MRR e coortes na Stripe

O core não calcula churn, MRR, conversão de teste nem retenção por coorte. O Dashboard da Stripe já mostra
esses números em Billing → visão geral de análise
([Billing analytics](https://docs.stripe.com/billing/subscriptions/analytics)), com a mesma fonte de verdade
das faturas. Para um fork em validação, leia ali. A home do admin mostra os motivos dos cancelamentos; a taxa
continua na Stripe.

## Fora do corte

Teste grátis sem cartão, aviso próprio antes do fim do teste, cupom aplicado automaticamente por link ou
campanha, downgrade proporcional, faturas em UI própria; reembolso parcial, proporcional ou de renovação e painel de reembolsos no admin; MRR, churn e receita líquida de
reembolso no resumo do admin; importar faturas anteriores ao cadastro de `invoice.paid`; bloquear acesso em
`past_due`, `unpaid` ou `paused`; cotas por período e metering; créditos mensais da assinatura e recarga na
renovação, expiração de crédito, crédito concedido pelo admin, saldo por organização e Stripe Meters; teto
lido da metadata da Stripe;
comparação de limites na `/pricing`; assento por membro; tela de administração de
recursos por plano; cobrança por organização; nome e descrição de plano traduzidos (vêm da
Stripe num idioma só). Na compra avulsa: quantidade escolhida no checkout, carrinho com vários itens, compra sem conta, cupom,
receita avulsa na home do admin (a contagem de compras pagas aparece no cartão de
conversão; o valor não), estorno parcial (só registra), envio de evidência de disputa pela aplicação, Payment Links
criados no Dashboard e produto avulso na landing.

## Desistência da compra

O Customer Portal não reembolsa. A pessoa desiste pela aba de cobrança (`GET` e `POST
/payments/withdrawals`, `requireCommonPanelApi`; o código está em `apps/api/(shared)/lib/withdrawals.ts`).

**Prazo.** `BILLING_WITHDRAWAL_DAYS`, inteiro de 0 a 90; vazia ou inválida vale 7, e `0` desliga. Conta do
pagamento, sem o dia do próprio pagamento: a API aceita enquanto `agora < paidAt + (N + 1) × 24 h`.

**Elegível.** Compra avulsa ou pacote pago com valor, e a primeira cobrança com valor da assinatura viva
(a fatura do teste grátis não conta). Um pacote é devolvido enquanto o saldo cobre os créditos dele; o
gasto conta primeiro contra os outros créditos. Compra em contestação não é elegível (409
`PAYMENTS_WITHDRAWAL_UNAVAILABLE`) e volta a ser se a disputa for ganha dentro do prazo; durante uma consulta
do banco a desistência continua disponível. O fork que criar crédito de outra origem (bônus, plano)
precisa rever essa regra. Assinatura já encerrada vai para o suporte.

**Ordem.** O pedido aceito grava `purchaseWithdrawal/<payment_intent>` (na compra avulsa, na mesma
transação que retira o acesso e os créditos). Na assinatura, cancela na Stripe, reconcilia o perfil e
apaga as prorratas pendentes. Depois cria o reembolso total, com chave de idempotência e
`metadata.withdrawalId`. O que falhar é repetido pela fila de tarefas (com `CRON_SECRET`) ou pelo botão
"Tentar de novo". Um reembolso feito à mão no Dashboard nesse meio-tempo é adotado, e a fila ainda encerra a
assinatura. Dentro de 24 h, a Stripe repete a resposta gravada para a mesma chave de idempotência, inclusive
um erro 500: se a criação falhou assim, tente de novo depois desse prazo, pelo botão ou em `/admin/jobs`.

**Situação.** `requested`, `pending`, `requires_action`, `succeeded`, `failed` e `canceled`, atualizada
por `refund.created`, `refund.updated` e `refund.failed`. Reembolso que falha não devolve o acesso.

**Modo degradado.** Sem Stripe, em modo `simple` ou com chave de teste bloqueada em produção, o `POST` responde `503 PAYMENTS_NOT_CONFIGURED` e o
`GET` devolve só o histórico. Sem Resend, o e-mail de confirmação não sai. Sem os eventos `refund.*`, a
situação fica na última resposta da API.

**Dados.** `purchaseWithdrawal` guarda `userId`, `kind`, `targetId`, `invoiceId`, `name`, `amount`,
`currency`, `requestedAt`, `accessEndedAt`, `refundId`, `refundStatus`, `refundCreatedAt`,
`refundEventAt`, `failureReason` e `updatedAt`. Sem índice composto e sem TTL. A exclusão de conta
completa o que está em aberto e apaga os documentos; a exportação traz `purchaseWithdrawals`. O
encerramento de assinatura por desistência aparece no admin como causa `withdrawal`.

## Teste local

- Sem conta Stripe, a suíte cobre o fluxo com cliente mockado, e o teste do webhook assina payloads com
  `stripe.webhooks.generateTestHeaderString`, que calcula o HMAC localmente.
- Para só ver as telas de cobrança, sem conta na Stripe, use as contas do seed:
  [Ligar cobrança e equipe](SETUP.md#ligar-cobrança-e-equipe-com-as-contas-do-seed).
- Com conta de teste: preencha as duas chaves no `.env` da API e rode `pnpm --filter api dev:with-stripe`
  (API + `stripe listen`). Sem o listener (`pnpm --filter api dev`), a confirmação da volta ainda grava a
  assinatura e a compra; faturas e contadores do admin ficam vazios. Dispare eventos com `stripe trigger customer.subscription.created` e pague com o
  cartão `4242 4242 4242 4242`.
- O segredo que o `stripe listen` imprime (`whsec_…`) é o que vai em `STRIPE_WEBHOOK_SECRET` localmente;
  ele é diferente do segredo do endpoint registrado no Dashboard.
