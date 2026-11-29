# Revisão: cobrança internacional opcional

Rodada autônoma do `/cycle`, em 2026-11-29. Escopo: só o diff desta feature (pagamento assíncrono, moeda
por região, Stripe Tax). O working tree também carrega `observability-logging`, `social-sign-in-providers`
e `account-security-mfa`, já revisadas; os arquivos divididos com elas estão na seção "Arquivos divididos".

## Branch

`feat/cycle-remaining-specs`, reutilizada (criada antes pelo `revisor-codigo` a partir de `main` para a
rodada). Regex de validação do nome: passou (`branch OK`). Forma sem `project` porque a rodada mexe em vários
apps.

## Revisão: international-billing

### 🔴 Bloqueante

Nenhum.

### 🟡 Atenção

- `apps/api/(shared)/repositories/paid-invoice.repository.ts:27`: a receita do admin era
  `amountPaid - taxAmount` sem piso. Uma fatura quitada pelo saldo de crédito do cliente na Stripe tem
  `amount_paid = 0` e ainda lista o imposto em `total_taxes`, o que somava receita negativa no mês.
  Corrigido: `Math.max(0, …)`, teste novo em `paidInvoiceRepository.test.ts` ("fatura paga pelo saldo do
  cliente…") e uma frase em `docs/PAYMENTS.md` ("Impostos").
- `docs/SUBPROCESSORS.md:33`: a referência `paid-invoice.repository.ts:33` já estava errada antes desta
  revisão (o `super(db, "paidInvoice")` foi para a linha 37 com o diff do `/develop`, e para a 44 com a
  correção acima). O handoff dizia ter remedido as referências de linha; essa escapou. Corrigido para `:44`.
  As demais citadas (`checkout/route.ts:28` e `:48`, `plans/route.ts:20`, `catalog/route.ts:24`,
  `webhooks/payments/route.ts:412` e `:448`, `users/[id]/route.ts:83`, `account-erasure.ts:191` e `:201`,
  `billing-state.ts:262-268`, `payments.ts:20`) foram conferidas com `sed -n` e batem.
- `packages/internationalization/translations/apps/app/pages/common/account.ts:301,661,1023`
  (`pendingPaymentDescription`) e `PENDING_CHECKOUT_PAYMENT_TTL_DAYS = 7`
  (`apps/api/(shared)/lib/checkout-payment-state.ts:19`): a copy fala só de "boleto ou Pix" e de "até 3 dias
  úteis", mas o mesmo card aparece para qualquer método assíncrono que o Dashboard ligar (SEPA Debit, ACH).
  Com a moeda por região em EUR ou USD, a pessoa paga por débito e lê "o boleto foi enviado para o seu
  e-mail". Débito bancário pode levar mais do que sete dias para confirmar, e aí o pendente expira, o
  checkout volta a aceitar e abre a janela de assinatura dupla. A copy foi reescrita nos 3 idiomas sem
  citar método nem prazo (decisão 2, adotada pelo orquestrador). O TTL ficou em 7 dias; a medição de
  SEPA/ACH entrou no passo 10 do item 12 do `PRE-PRODUCTION.md` como item de sandbox.

### 🟢 Sugestão / nit

- `apps/api/app/(routes)/payments/checkout/route.ts:55`: a recusa de pendente lê o perfil e não grava
  nada; quem escreve `checkoutPayment` é só o webhook. Dois `POST` paralelos passam os dois, como já
  passavam com a recusa de assinatura viva. É o mesmo "Risco aceito: assinatura duplicada" do item 12 de
  `docs/PRE-PRODUCTION.md`, que já cita a janela do boleto. Uma trava escrita no checkout não fecharia o
  caso de duas abas abertas antes do primeiro webhook, então a recusa fica como está: é proteção de UX
  sobre o estado gravado, e a correção real é a consulta à Stripe que o item 12 descreve.
- `apps/api/(shared)/lib/billing-currency.ts:74`: fora da Vercel o `x-vercel-ip-country` pode vir do
  cliente, e o `locale` do corpo é escolha da pessoa. As duas entradas só escolhem entre moedas que o fork
  cadastrou no preço (`checkoutCurrencyFor`, linha 92), e a doc já registra isso. Quem cadastrar preço mais
  barato numa moeda aceita que a pessoa troque de idioma para pagá-lo.

### ✅ OK

- Webhook (`apps/api/app/(routes)/webhooks/payments/route.ts`), lido inteiro: assinatura verificada com
  `constructEvent` antes de tudo (linha 434), 400 sem header; idempotência por `paymentEvent`
  (`wasProcessed` antes, `markProcessed` só depois do handler); falha responde 500 para a Stripe reenviar.
  Os casos novos não consultam a Stripe: `findCheckoutOwner` lê o perfil por `client_reference_id`
  (gravado pelo próprio checkout) e cai no `stripeCustomerId`; `mandate.updated` e
  `invoice.payment_failed` só logam, sem dado pessoal.
- Ordem e repetição de eventos: `applyCheckoutPaymentState` (`user.repository.ts`) decide e grava na mesma
  transação. `decideCheckoutPaymentWrite` (`checkout-payment-state.ts:88`) descarta `completed` atrasado de
  sessão já `paid`/`failed`, reentrega de `pending`, e evento de outra sessão mais antigo que o gravado. O
  aviso do sino só sai com `result === "applied"` e status final, com `dedupeKey: event.id`.
- `incomplete` passa a ser cancelada no expurgo e no arquivamento (`isCancellableSubscription`), o que
  fecha o boleto que compensaria depois da conta apagada.
- Receita: `sumByCurrency` (`billing-summary.ts`) agrupa por moeda; o admin não soma moedas diferentes.
  `total_taxes` cobre imposto incluso e por fora, então a subtração vale para os dois. Documento antigo sem
  `taxAmount` conta inteiro.
- Moeda: nada do corpo além de `priceId` e `locale`; um `currency` no corpo é descartado pelo schema. Com a
  fatia ligada a sessão sempre recebe `currency` explícito e só entre as `currency_options` do preço.
- Modo degradado: com as três envs ausentes ou `""` (`env.ts` converte `""` em `undefined`), o checkout
  não manda `currency` nem os parâmetros de imposto, `prices.retrieve` e `prices.list` pedem o mesmo
  `expand` de antes, catálogo e plans respondem o mesmo corpo, e o SDK não manda `params` sem query. O
  `toSubscriptionState` usa `subscription.currency ?? price.currency`, que é a mesma moeda sem a fatia.
- Novo `error.code` `PAYMENTS_CHECKOUT_PAYMENT_PENDING` nos 3 idiomas de `apiErrors`; os dois tipos novos de
  notificação têm copy nos 3 idiomas e `href` na app.
- Mapper: `checkoutPayment` em `NESTED_INSTANTS`, então `Timestamp` vira ISO antes de chegar ao guard e a
  `isCheckoutPaymentPending` (que aceita `Date` e string).
- Nenhum comentário de código cita o fluxo de agents.

### 👁 Verificar no `/test`

- 409 com perfil real: o teste de rota monta `checkoutPayment` com `Date`. Repro: semear no emulador
  `user.checkoutPayment = { status: "pending", expiresAt: <Timestamp +3 dias>, … }`, `POST
  /payments/checkout` com cobrança ligada por chaves falsas → 409 `PAYMENTS_CHECKOUT_PAYMENT_PENDING` e toast
  traduzido. Com `expiresAt` no passado, passa da recusa (vai falhar depois na Stripe falsa, com 503).
- `GET /account` devolve `checkoutPayment.expiresAt` como ISO (lacuna do handoff, sem teste de rota).
- Aba de cobrança nos estados do plano: pendente, `incomplete`, falho recente (alerta + planos), falho com
  mais de 7 dias (sem alerta), expirado, personificação, `?checkout=success` com pendente (para de reler
  `GET /account` a cada 3 s; olhar a rede). Claro/escuro, 390 px e os 3 idiomas; a frase em `es` de
  `pendingPaymentDescription` é a mais longa.
- Sino com `checkoutPaymentConfirmed` e `checkoutPaymentFailed` nos 3 idiomas, apontando para a aba.
- `/pricing` sem as envs igual à de hoje.
- 🔒 Só com sandbox da Stripe (passo 10 do item 12 do `PRE-PRODUCTION.md`): status inicial da assinatura
  com Boleto e Pix, `payment_status` do `completed`, `currency_options` no payload de
  `customer.subscription.*`, linha de imposto e `total_taxes` da fatura. Acrescentar: quanto tempo um SEPA
  ou ACH leva para mandar o `async_payment_*` e se a assinatura nasce `incomplete` ou `active` com eles. Se
  passar de 7 dias, o pendente expira antes da confirmação e o TTL precisa subir.

Nada bloqueante.

## Correções aplicadas

| arquivo | o que mudou |
|---|---|
| `apps/api/(shared)/repositories/paid-invoice.repository.ts:27` | receita por fatura com piso `0` |
| `apps/api/__tests__/paidInvoiceRepository.test.ts` | caso "fatura paga pelo saldo do cliente (amountPaid 0 com imposto) não vira receita negativa" |
| `docs/PAYMENTS.md` ("Impostos") | fatura quitada pelo saldo conta `0`; a soma é por moeda |
| `docs/SUBPROCESSORS.md:33` | `paid-invoice.repository.ts:33` → `:44` |
| `packages/internationalization/translations/apps/app/pages/common/account.ts:302,662,1024` | `pendingPaymentDescription` sem "boleto ou Pix" e sem "até 3 dias úteis": a cobrança foi enviada por e-mail, o prazo depende do método |
| `docs/PRE-PRODUCTION.md` (item 12, passo 10) | medir SEPA Debit e ACH na sandbox contra o TTL de 7 dias |

## Raio de impacto

Nenhum contrato novo além do que o handoff lista, e nenhum mudou nesta revisão. `listPaidBetween` só tem um
consumidor (`billing-summary.ts:128`); a mudança só altera o resultado quando o imposto é maior que o valor
pago. Testes que importam o repositório: `paidInvoiceRepository.test.ts`, `billingSummary.test.ts`,
`paymentsWebhookRoute.test.ts`, rodados (107/107).

## Lacunas de teste

- Teste de rota de `GET /account` com `checkoutPayment`: continua aberta (vai para o `/test`).
- Webhook sem caso assinado com `generateTestHeaderString` para os eventos novos: continua aberta; só a
  sandbox confirma o formato real.
- `useListPlans` sem teste de hook (`plans(locale)` e `{ locale }`): continua aberta.
- Receita com imposto maior que o valor pago: fechada aqui.

## Decisões em aberto

1. **Alerta de pagamento falho some em 7 dias** (desvio 1 do handoff). Decidido: mantém. É o que está
   implementado e testado, e o raio é o menor; quem preferir o alerta até a próxima assinatura troca
   `isCheckoutPaymentRecentlyFailed` (`packages/sdk/src/types/payments/checkout-payment.ts:54`) por um teste
   só de `status`.
2. **Card pendente para métodos que não são Boleto/Pix.** Fechada pelo orquestrador, que adotou a
   recomendação: copy neutra nos 3 idiomas, sem prazo fixo, e TTL de 7 dias mantido até a medição de
   SEPA/ACH na sandbox (passo 10 do item 12 do `PRE-PRODUCTION.md`). Sem essa medição, subir o TTL para 14
   dias seria chute.

## Gates

| gate | resultado |
|---|---|
| `pnpm --filter api typecheck` | passou |
| `pnpm check` | 1284 arquivos, sem correção |
| testes diretamente afetados | `paidInvoiceRepository`, `billingSummary`, `paymentsWebhookRoute`: 3 arquivos, 107 testes |
| typecheck de `app`, `web`, `@repo/sdk`, `@repo/internationalization` | não remedido: a revisão só trocou o valor de uma string, sem chave nova. Handoff: 5/5 tarefas |
| paridade de i18n | `pnpm --filter @repo/internationalization test`: 67/67, depois da troca da copy |
| teste do painel | `accountBillingPanel.test.tsx`: 41/41 (lê `pendingPaymentDescription` do dicionário; é o único leitor da chave além do componente) |

## Plano de commits

Vai depois da `account-security-mfa`: commits 1 a 6 da observability → S1 a S4 → M1 a M6 → S5 a S7 → M7 e
M8 → i18n misto → docs misto → `docs(specs)` → B1 a B9 abaixo → artefatos (as quatro pastas).

### Arquivos divididos

| arquivo | outra feature | como separar |
|---|---|---|
| `apps/api/env.ts` | social (S3) e MFA | **misto no S3**: as seis variáveis são linhas adjacentes dos dois hunks, e o `s` não separa. As três de cobrança são `z.string().optional()` sem consumidor até o B4; não mudam nada no S3 |
| `apps/api/.env.example` | observability (3), social (S3), MFA (M4) | `git add -p`: o hunk depois de `STRIPE_WEBHOOK_SECRET` (`@@ -81`) é só desta feature e entra no B4 |
| `apps/api/app/(routes)/webhooks/payments/route.ts` e `apps/api/__tests__/paymentsWebhookRoute.test.ts` | observability (4) | `git add -p` no commit 4: na rota, `e` no primeiro hunk para levar só `+import { alertEvent }` (a reescrita do `import type` fica), mais o hunk do `catch`; no teste, o mock do coletor e o `describe("… alerta no coletor de erro")`. O resto entra no B3. Se o `e` der trabalho, alternativa aceitável: o commit 4 sai e os dois arquivos vão inteiros no B3, com a mensagem citando o alerta |
| `apps/api/(shared)/lib/account-erasure.ts` e `apps/api/__tests__/accountErasure.test.ts` | MFA (M6) | `git add -p` no M6: no import, `s` separa `userSecondFactorRepository` da troca `isLiveSubscription` → `isCancellableSubscription` (há uma linha de contexto entre elas); o M6 leva o import do segundo fator e o `purgeByUid`. No teste, o M6 leva tudo menos o caso "cancela a assinatura incomplete…" (`@@ -628`). O resto entra no B5. Sem isso o M6 não compila, porque `isCancellableSubscription` só nasce no B4 |
| `packages/sdk/src/types/account/account.ts` | MFA (M3) | `git add -p` no M3: os hunks de `checkoutPayment` (import do `CheckoutPaymentStateDTO` e o campo em `AccountDTO`) ficam para o B1; senão o M3 referencia um tipo que ainda não existe |
| `apps/app/shared/lib/queryKeys.ts` | social (S5), MFA (M8) | `git add -p`: o hunk de `payments.plans(locale)` sobra depois do M8 e entra no B7 |
| traduções (`common/account.ts`, `packages/shared/utils.ts`) e `shared/notifications.ts` | social e MFA | **misto**: entram no commit "i18n misto" da MFA, que passa a se chamar `feat(internationalization): add social provider, second factor and international billing copy`. Os hunks do bloco `billing` estão separados, mas as chaves de `apiErrors` ficam coladas às da MFA; misturar evita `e` à mão. `notifications.ts` é só desta feature e vai junto |
| `docs/PRE-PRODUCTION.md`, `docs/SUBPROCESSORS.md`, `docs/ROPA.md` | as três | **misto**: entram no "docs misto" da social/MFA, com o título ampliado para `docs: document the error collector, social sign-in, the second factor and international billing`. Na linha 4 do `SUBPROCESSORS.md` e no §12 do `PRE-PRODUCTION.md` as frases das features se cruzam |

Como o i18n misto e o docs misto vêm antes dos B, eles carregam copy e doc de cobrança antes do código.
Nenhum typecheck depende disso. O `apps/app/__tests__/notificationCopy.test.ts` compara as chaves do
dicionário e do `notificationPresentation` com `NOTIFICATION_TYPES`, que mora em outro pacote; então ele fica
vermelho nos commits entre o i18n misto e o B6, em qualquer ordem que respeite "um commit por pacote". O
topo da branch passa. Quem precisar de todo commit verde junta B1, B6 e `shared/notifications.ts` num commit
só, contra a regra de granularidade; não recomendo.

### Commits

- **B1** `feat(sdk): add async checkout payment state, regional plan currency and plan query`
  - `packages/sdk/src/types/payments/checkout-payment.ts`
  - `packages/sdk/src/types/payments/index.ts`
  - `packages/sdk/src/types/payments/payments.ts`
  - `packages/sdk/src/types/user/user.ts`
  - `packages/sdk/src/types/account/account.ts` (o que sobrou do M3)
  - `packages/sdk/src/types/notification/notification.ts`
  - `packages/sdk/src/actions/payments/action.ts`
  - `packages/sdk/__tests__/checkoutPayment.test.ts`
  - `packages/sdk/__tests__/paymentsCatalog.test.ts`
- **B2** `feat(api): store async checkout payment state in a transaction`
  - `apps/api/(shared)/lib/checkout-payment-state.ts`
  - `apps/api/(shared)/repositories/user.repository.ts`
  - `apps/api/(shared)/mappers/user.mapper.ts`
  - `apps/api/__tests__/checkoutPaymentState.test.ts`
  - `apps/api/__tests__/userRepositoryBilling.test.ts`
- **B3** `feat(api): reconcile Boleto and Pix checkout sessions in the payments webhook`
  - `apps/api/app/(routes)/webhooks/payments/route.ts` (o que sobrou do commit 4 da observability)
  - `apps/api/__tests__/paymentsWebhookRoute.test.ts` (idem)
  - `apps/api/(shared)/lib/billing-state.ts`
  - `apps/api/(shared)/repositories/paid-invoice.repository.ts`
  - `apps/api/__tests__/billingState.test.ts`
  - `apps/api/__tests__/paidInvoiceRepository.test.ts`
  - `apps/api/__tests__/subscriptionNotifications.test.ts`

  `billing-state.ts` vai aqui inteiro (snapshot com moeda, `taxAmount`, `isCancellableSubscription`)
  porque o webhook usa `toPaidInvoiceRecord` e `toSubscriptionState` novos e o teste do webhook espera
  `taxAmount: 0`.
- **B4** `feat(api): pick plan currency by region and add opt-in Stripe Tax to checkout`
  - `apps/api/(shared)/lib/billing-currency.ts`
  - `apps/api/(shared)/lib/billing.ts`
  - `apps/api/(shared)/validation/payments.schema.ts`
  - `apps/api/app/(routes)/payments/catalog/route.ts`
  - `apps/api/app/(routes)/payments/plans/route.ts`
  - `apps/api/.env.example` (só o hunk `@@ -81`)
  - `apps/api/__tests__/billingCurrency.test.ts`
  - `apps/api/__tests__/paymentsCatalogRoute.test.ts`
  - `apps/api/__tests__/paymentsPlansRoute.test.ts`
- **B5** `feat(api): refuse a second checkout while a payment is clearing and cancel incomplete subscriptions`
  - `apps/api/app/(routes)/payments/checkout/route.ts`
  - `apps/api/__tests__/paymentsCheckoutRoute.test.ts`
  - `apps/api/(shared)/lib/account-erasure.ts` (o que sobrou do M6)
  - `apps/api/__tests__/accountErasure.test.ts` (o que sobrou do M6)
  - `apps/api/app/(routes)/users/[id]/route.ts`
  - `apps/api/__tests__/usersAdminDeleteBilling.test.ts`
  - `apps/api/(shared)/lib/account-export.ts`
  - `apps/api/__tests__/accountExportRoute.test.ts`
- **B6** `feat(app): show pending and failed async payments in the billing tab`
  - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountBillingPanel.tsx`
  - `apps/app/shared/lib/notifications.ts`
  - `apps/app/__tests__/notificationCopy.test.ts`
- **B7** `feat(app): load billing plans per locale`
  - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/useListPlans.tsx`
  - `apps/app/shared/lib/queryKeys.ts` (o que sobrou do M8)
  - `apps/app/__tests__/accountBillingPanel.test.tsx`

  O B6 chama `useListPlans(locale)`; se o orquestrador quiser cada commit compilando, junte B6 e B7 num só
  (`feat(app): show async payment states and regional prices in the billing tab`). Recomendo juntar.
- **B8** `feat(web): pass the visitor's locale and country to the pricing catalog`
  - `apps/web/shared/lib/planCatalog.ts`
  - `apps/web/app/[locale]/pricing/page.tsx`
  - `apps/web/__tests__/planCatalog.test.ts`
  - `apps/web/__tests__/pricingPage.test.tsx`
- **B9** `docs(payments): document async payments, regional currency and Stripe Tax`
  - `docs/PAYMENTS.md`
- **Artefatos** `docs(features): international-billing`
  - `docs/features/international-billing/` (`STATE.md`, `analyze/plan.md`, `develop/handoff.md`,
    `review/review.md`). Varrido: sem senha, token, chave ou e-mail real; as chaves da Stripe aparecem só
    como nome de variável.

`specs/features/international-billing.md` já está no `docs(specs)` da observability (commit 8).

PR sugerida: `feat: cycle the remaining specs` (a mesma das outras features).

### Commits realizados

(preenchido pelo orquestrador)
