# Handoff do `/develop`: cobrança internacional opcional

Rodada autônoma do `/cycle`, em 2026-11-29. As três fatias foram implementadas na ordem 3 → 2 → 1, cada
uma em SDK → API → app/web → i18n → docs. Nenhum commit, nenhuma branch nova, nada no índice. O smoke no
browser não foi feito: o diff de UI é uma aba já existente, e os estados novos estão cobertos por teste de
componente. A passada visual fica inteira para o `/test`.

## Desvios em relação ao plano

1. **Falha antiga não fica para sempre na aba.** O plano mostrava o alerta de `failed` sempre que não
   houvesse assinatura viva. Com isso, uma falha de meses atrás apareceria em toda visita. O alerta agora
   aparece só enquanto `expiresAt` está no futuro (sete dias depois do evento), pela função nova
   `isCheckoutPaymentRecentlyFailed` no SDK, ao lado de `isCheckoutPaymentPending`. Teste:
   `accountBillingPanel.test.tsx`, "falha antiga não aparece mais".
2. **`listPlans`/`listCatalog` sem query mandam a mesma requisição de antes.** O plano mandava `params`
   sempre. O SDK só acrescenta `params` quando a query tem alguma chave, então o teste existente
   `paymentsCatalog.test.ts` continua com a expectativa de antes.
3. **`queryKeys.payments.plans` passou a exigir o idioma** (`plans(locale)`), e `useListPlans(locale)`
   recebe o idioma do `getDictionary()` da aba. Não havia outro consumidor da chave.
4. **Badge do card pendente com texto próprio** (`billing.pendingPaymentBadge`: "Aguardando"). O plano
   pedia a variante `secondary` sem dizer o texto; usar `status.incomplete` ("Incompleta") falaria de
   assinatura num card que fala de pagamento.
5. **Referências de linha corrigidas em docs.** `SUBPROCESSORS.md` (linha da Stripe e do coletor de erro) e
   `PRE-PRODUCTION.md` §12 ("Risco aceito") citavam linhas de `checkout/route.ts`, `webhooks/payments/route.ts`,
   `billing-state.ts`, `account-erasure.ts`, `plans/route.ts` e `catalog/route.ts` que mudaram com este diff.
   Todas foram remedidas com `grep -n` e atualizadas. A linha do coletor de erro (`route.ts:327` → `:448`) é
   da `observability-logging`, mas quem a deslocou foi este diff.
6. **Expectativas de teste existentes que mudaram, todas por campo novo e não por comportamento:**
   `toPaidInvoiceRecord` e o `invoice.paid` do webhook ganham `taxAmount: 0`; o teste de chaves gravadas em
   `paidInvoiceRepository.test.ts` ganha `taxAmount`, e o `select` passa a pedir
   `["amountPaid", "taxAmount", "currency"]`; `usersAdminDeleteBilling.test.ts` acrescenta `incomplete` à
   lista de status cancelados. Nenhum teste foi desligado ou afrouxado.

Nada do plano foi descartado. A tabela de camadas da spec continua com o desvio que o plano já registrava:
a regra de moeda mora só na `apps/api`.

## Blueprint → arquivos

### Fatia 3: pagamento assíncrono

| Item | Arquivos |
|------|----------|
| Contrato | `packages/sdk/src/types/payments/checkout-payment.ts` (novo: tipos, `isCheckoutPaymentPending`, `isCheckoutPaymentRecentlyFailed`), `payments/index.ts`, `user/user.ts` (`checkoutPayment`), `account/account.ts` (`checkoutPayment` DTO), `notification/notification.ts` (2 tipos) |
| Estado puro e recusa | `apps/api/(shared)/lib/checkout-payment-state.ts` (novo: TTL de 7 dias, `toCheckoutPaymentState`, `decideCheckoutPaymentWrite`, `refusePendingCheckout`, `isFinalCheckoutPaymentStatus`) |
| Persistência | `user.repository.ts` (`applyCheckoutPaymentState` em transação), `user.mapper.ts` (`checkoutPayment` em `NESTED_INSTANTS`) |
| Webhook | `webhooks/payments/route.ts`: `findCheckoutOwner`, `reconcileCheckoutPayment`, casos `completed` (`unpaid`), `async_payment_succeeded`, `async_payment_failed`, `invoice.payment_failed` e `mandate.updated` (só log) |
| Checkout | `payments/checkout/route.ts`: 409 `PAYMENTS_CHECKOUT_PAYMENT_PENDING` depois da recusa de assinatura viva |
| Expurgo e arquivamento | `billing-state.ts` (`isCancellableSubscription`), `account-erasure.ts`, `users/[id]/route.ts` |
| Exportação | `account-export.ts` (`checkoutPayment`, `null` quando ausente) |
| App | `AccountBillingPanel.tsx` (`billingStateOf`, `PendingPaymentCard`, alerta de falha, linha `paymentPendingHint`, `CheckoutNotice` com pendente), `shared/lib/notifications.ts` (2 tipos com `href` da aba) |
| i18n | `account.ts` (bloco `billing`: `checkoutPaymentPending`, `pendingPaymentTitle`, `pendingPaymentBadge`, `pendingPaymentDescription`, `pendingPaymentAction`, `paymentPendingHint`, `paymentFailed`), `shared/notifications.ts` (`checkoutPaymentConfirmed`, `checkoutPaymentFailed`), `packages/shared/utils.ts` (`apiErrors.PAYMENTS_CHECKOUT_PAYMENT_PENDING`). `status.incomplete` já existia nos 3 idiomas |

### Fatia 2: moeda por região

| Item | Arquivos |
|------|----------|
| Contrato | `payments.ts` (`PlanCurrencyOptionDTO`, `PlanDTO.currencyOptions?`, `ListPlansQuery`), `actions/payments/action.ts` (query opcional em `listPlans`/`listCatalog`) |
| Config | `apps/api/env.ts` e `.env.example` (`BILLING_CURRENCY_BY_COUNTRY`, `BILLING_CURRENCY_BY_LOCALE`, com `\|\| undefined`) |
| Regra | `apps/api/(shared)/lib/billing-currency.ts` (novo: parse tolerante, `isRegionalCurrencyEnabled`, `resolveBillingCurrency`, `countryFromRequest`, `localizePlan`, `checkoutCurrencyFor`) |
| Catálogo | `billing.ts` (`listPlans` expande `data.currency_options` só ligada; `findRecurringPrice` com `withCurrencyOptions`), `billing-state.ts` (`toPlanDTO` monta `currencyOptions` quando o preço traz o campo) |
| Rotas | `payments/catalog/route.ts` (país pelo parâmetro), `payments/plans/route.ts` (país pelo header), `payments/checkout/route.ts` (`currency` explícito só com a fatia ligada), `validation/payments.schema.ts` (`parseListPlansQuery`, campo inválido vira ausente) |
| Card da assinatura | `billing-state.ts` (`toSubscriptionState` grava `subscription.currency` e o valor nessa moeda; `null` sem a opção no payload) |
| App | `useListPlans.tsx` (`{ locale }`), `queryKeys.ts` (`plans(locale)`), `AccountBillingPanel.tsx` (`priceOfSubscription` completa o valor pelo catálogo) |
| Web | `apps/web/shared/lib/planCatalog.ts` (`loadPlanCatalog({ locale, country })`, país malformado não viaja), `app/[locale]/pricing/page.tsx` (lê `x-vercel-ip-country`) |

### Fatia 1: Stripe Tax

| Item | Arquivos |
|------|----------|
| Config | `env.ts`, `.env.example` (`BILLING_AUTOMATIC_TAX_ENABLED`) |
| Sessão | `billing.ts` (`isAutomaticTaxEnabled`, `AUTOMATIC_TAX_SESSION_PARAMS` com os 4 campos) |
| Receita sem imposto | `billing-state.ts` (`PaidInvoiceRecord.taxAmount`, soma de `total_taxes`), `paid-invoice.repository.ts` (grava `taxAmount`, `select` com `taxAmount`, receita = `amountPaid - taxAmount`) |
| Contrato | JSDoc de `BillingRevenueByCurrencyDTO.amountPaid` |

### Docs

`docs/PAYMENTS.md` (peças, modo degradado, dados, tabela de eventos, "Pagamento assíncrono", checkout,
métodos de pagamento, "Moeda por região", "Impostos (Stripe Tax)", expurgo e exportação),
`docs/PRE-PRODUCTION.md` §12 (dez eventos, checklist por fatia, passos 7 a 10 com o roteiro 🔒 de sandbox,
janela do boleto no "Risco aceito", passo `billing` do expurgo), `docs/ROPA.md`, `docs/SUBPROCESSORS.md`.

## Contrato e raio de impacto

- `UserDTO.checkoutPayment?` e `AccountDTO.checkoutPayment?`: opcionais. Consumidores: mapper, webhook,
  checkout, export, `AccountBillingPanel`.
- `PlanDTO.currencyOptions?`: opcional e ausente com a fatia desligada. Consumidores: `AccountBillingPanel`;
  `PlanCard` da landing não lê o campo.
- `NotificationType` ganhou 2 valores. O `Record<NotificationType, …>` da app e o dicionário de
  notificações foram completados; o teste `notificationCopy.test.ts` confere os dois contra
  `NOTIFICATION_TYPES`.
- `listPlans(query = {})`, `listCatalog(query = {})`: chamada sem argumento manda a mesma requisição.
- `PaidInvoiceRecord.taxAmount` é obrigatório; só o webhook monta esse registro.

## Código de erro novo

`PAYMENTS_CHECKOUT_PAYMENT_PENDING` (409), em `apiErrors` nos 3 idiomas
(`packages/internationalization/translations/packages/shared/utils.ts`). Paridade:
`pnpm --filter @repo/internationalization test` → 67/67.

## Validação (com instrumento)

| Gate | Comando | Resultado |
|------|---------|-----------|
| Typecheck | `pnpm turbo run typecheck --filter=api --filter=app --filter=web --filter=@repo/sdk --filter=@repo/internationalization` | 5/5 tarefas |
| Lint | `pnpm check` | 1284 arquivos, sem erro |
| Testes API | `pnpm --filter api test` | 155 arquivos, 2323 testes |
| Testes app | `pnpm --filter app test` | 174 arquivos, 1576 testes |
| Testes web | turbo `web:test` | 39 arquivos, 355 testes |
| Testes SDK | `pnpm --filter @repo/sdk test` | 5 arquivos, 28 testes |
| Paridade i18n | `pnpm --filter @repo/internationalization test` | 67 testes |

Uma rodada do turbo com os cinco workspaces em paralelo falhou duas vezes por carga da máquina:
`[vitest-pool]: Timeout starting forks runner` na API e dois testes de outras features da app passando do
prazo de 2,5 s ("clears the inverted period message…", "descarta um id que a app não sabe abrir…"). Rodados
em sequência, os dois workspaces passam inteiros (números acima). Vale o `/review` olhar se reaparece.

Comportamentos cobertos por teste (instrumento = o teste citado):

- Modo degradado: com as três envs ausentes ou `""`, `checkout.sessions.create` recebe exatamente o objeto
  de hoje (`toEqual`, sem `currency` e sem imposto) e `prices.retrieve` recebe `{ expand: ["product"] }`
  (`paymentsCheckoutRoute.test.ts`, "desligadas: a sessão é exatamente a de hoje"); catálogo e plans pedem
  `expand: ["data.product"]` e respondem sem `currencyOptions` mesmo com `?locale=&country=`
  (`paymentsCatalogRoute.test.ts`, `paymentsPlansRoute.test.ts`); `BILLING_AUTOMATIC_TAX_ENABLED="yes"`
  continua desligado.
- Idempotência do webhook, com a regra real de `decideCheckoutPaymentWrite` no lugar da transação
  (`paymentsWebhookRoute.test.ts`, "pagamento assíncrono do checkout"): compensação antes do `completed`
  termina `paid` com um aviso; sessão `failed` não vira `paid`; reentrega do mesmo evento registra
  `result=skipped` e não avisa de novo; evento antigo de outra sessão não sobrescreve o pendente mais novo.
  As 5 regras isoladas estão em `checkoutPaymentState.test.ts`, inclusive com `Timestamp` gravado.
- Recusa no servidor: 409 `PAYMENTS_CHECKOUT_PAYMENT_PENDING` com pendente não expirado e com
  `incomplete`, sem chamar a Stripe; expirado, `failed` e `paid` passam (`paymentsCheckoutRoute.test.ts`).
- Moeda nunca vem do cliente: um `currency` no corpo é descartado pelo schema e a sessão usa a moeda
  resolvida no servidor; moeda fora das `currency_options` do preço cai na padrão (`billingCurrency.test.ts`,
  `paymentsCheckoutRoute.test.ts`); país inválido (`us`, `xx1`, `BRA`) é ignorado com 200.
- Duas moedas sobre o mesmo cache: `prices.list` chamado uma vez (`paymentsCatalogRoute.test.ts`).
- Receita: `listPaidBetween` devolve `amountPaid - taxAmount`; documento sem `taxAmount` conta inteiro
  (`paidInvoiceRepository.test.ts`).
- `incomplete` cancelada no expurgo (`accountErasure.test.ts`) e no arquivamento
  (`usersAdminDeleteBilling.test.ts`); `incomplete → active` e `→ incomplete_expired` sem aviso de
  assinatura (`subscriptionNotifications.test.ts`).
- Aba: pendente sem assinatura mostra o card e esconde os planos; sem `stripeCustomerId` o botão some;
  `incomplete` mostra o mesmo card; expirado volta aos planos; `failed` recente mostra alerta com planos
  habilitados; personificando, botão desabilitado; volta com `?checkout=success` e pendente encerra a
  espera (`useCheckoutConfirmation(false)`); assinatura viva + pendente mostra a linha de compensação;
  valor `null` na assinatura em USD é completado pelo catálogo (`accountBillingPanel.test.tsx`).
- `/pricing`: repassa `{ locale, country }` do header; sem header, `country: null`, e o `planCatalog` não
  manda país malformado (`pricingPage.test.tsx`, `planCatalog.test.ts`).

A rota `/pricing` já era dinâmica antes de ler o header: `getDictionary()` de
`@repo/internationalization/server` chama `headers()` e `cookies()` (`packages/internationalization/server.ts:26-27`).
Instrumento: leitura do código. O `pnpm --filter web build` não foi rodado nesta etapa.

## Gate de 6 perguntas (`docs/DESIGN.md` §5), card "Pagamento pendente"

1. **Específico.** O card fala de Boleto/Pix, prazo de compensação e faturas do portal; não serviria a um
   produto que não cobra assim. Instrumento: leitura da copy.
2. **Evidência.** Passo pulado: nenhuma referência externa (ThinkUI/Uizze) foi consultada. A forma copia o
   `CurrentPlanCard` da mesma aba.
3. **Estados.** Pendente, `incomplete`, expirado, falho, personificação e sem cliente na Stripe estão em
   teste de componente; nenhum foi visto renderizado. A verificar no `/test`.
4. **Conteúdo.** Sem nome de exemplo nem número no markup; o "3 dias úteis" vem do dicionário.
5. **Hierarquia.** Pela estrutura, título e texto do prazo vêm antes do botão `outline` secundário, e o
   badge usa `secondary` (não destrutivo). Se um estranho apontaria o mesmo, só a tela renderizada diz.
6. **Limites.** Não renderizado em claro/escuro, 390 px/1440 px nem nos 3 idiomas; a frase longa de
   `pendingPaymentDescription` em `es` é a mais comprida e pode quebrar feio no mobile.

## A verificar no `/test`

- Os 8 fluxos da seção 8 do plano, semeando `user.checkoutPayment` no emulador (`status`, `expiresAt` em
  ±3 dias) e `user.subscription.status = "incomplete"`, com cobrança ligada por chaves de teste falsas:
  card pendente, `incomplete`, falho (alerta + planos), expirado, segundo checkout (409 e toast traduzido
  com o texto de `PAYMENTS_CHECKOUT_PAYMENT_PENDING`), personificação, sino com
  `checkoutPaymentConfirmed`/`Failed` nos 3 idiomas, `/pricing` sem as envs igual à de hoje.
- Contraste do `Alert` destrutivo do pagamento falho em claro e escuro.
- Aba com `?checkout=success` e perfil pendente: o aviso muda para "Pedido recebido…" e a aba para de
  reler `GET /account` a cada 3 s (repro: abrir a aba com o perfil semeado e olhar a rede).
- `GET /account` devolve `checkoutPayment.expiresAt` como ISO. A serialização aninhada é a mesma que
  `subscription` já usa; o mapper tem teste (`userMapper.test.ts`), a rota não.

🔒 Só com conta Stripe em modo de teste (roteiro no passo 10 do §12 de `docs/PRE-PRODUCTION.md`): status
inicial da assinatura com Boleto e Pix; `payment_status` do `completed`; `price.currency_options` no payload
de `customer.subscription.*`; se o Checkout sem `currency` localiza sozinho; a `/pricing` e o Checkout em
outra moeda; a linha de imposto e o `total_taxes` da fatura paga.

## Lacunas de teste conhecidas

- Nenhum teste de rota para `GET /account` com `checkoutPayment` (o campo passa pelo merge genérico).
- O webhook não tem caso assinado com `generateTestHeaderString` para os eventos novos; os payloads são
  montados à mão, e o formato real só se confirma na sandbox.
- `useListPlans` é mockado no teste da aba, então a chave `plans(locale)` e a query `{ locale }` não têm
  teste de hook.

## Decisões em aberto

Nenhuma bloqueia a entrega. Seguem as 11 do plano, adotadas como estão. Uma nova para o usuário: o alerta
de pagamento falho some sete dias depois do evento (desvio 1). Se o produto preferir que ele fique até a
próxima assinatura, basta trocar `isCheckoutPaymentRecentlyFailed` por um teste só de `status`.
