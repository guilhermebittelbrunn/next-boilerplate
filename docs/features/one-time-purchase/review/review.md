# Revisão: compra avulsa com acesso vitalício

Rodada autônoma do `/cycle`, 2026-11-29. Escopo: só o diff desta feature. O working tree também carrega
`observability-logging`, `social-sign-in-providers`, `account-security-mfa` e `international-billing`, já
revisadas; nos arquivos que elas dividem com esta, olhei apenas os hunks de compra.

## Branch

`feat/cycle-remaining-specs`, reutilizada (criada antes nesta rodada a partir de `main`, sem remoto e sem
commit próprio). O regex de `.claude/rules/git-commits.md` passa: forma sem `project`, aceita porque a branch
cruza vários apps. O índice segue com as 8 entradas preparadas pela `social-sign-in-providers`; não mexi
nele.

## Revisão: compra avulsa

### 🔴 Bloqueante

Nenhum.

### 🟡 Atenção

- `apps/app/.../account/(components)/AccountPurchasesSection.tsx:222` (antes `:189`): a tabela do histórico
  não tinha `onRefresh` nem estado de erro, e a falha do `GET /payments/purchases` sumia sem aviso (o histórico
  só não aparecia). Regra de ouro 7 e checklist §4 ("Lista: `Table` com `searchFields`, `onRefresh`,
  `refreshLoading`, `locale.emptyText`"). Corrigido; decisão sobre o desvio 7 do handoff abaixo.
- `apps/api/(shared)/lib/billing-state.ts:124-153`: `toOneTimeProductDTO` aceita preço com
  `custom_unit_amount` (o comprador digita o valor no Checkout). O preço continua vindo do catálogo, mas num
  preço desses quem paga escolhe quanto paga por um acesso vitalício, respeitado só o mínimo configurado no
  Dashboard. Corrigido depois que o orquestrador adotou a recomendação (ver "Decisões tomadas").

### 🟢 Sugestão / nit

- `apps/api/(shared)/repositories/purchase.repository.ts:114-125`: quando o marcador de estorno já existe, a
  compra entra como `refunded` com `paidAt` e `refundedAt` iguais ao instante do evento de pagamento, não ao
  do estorno (o marcador guarda `refundedAt`, mas a transação não o lê para a data). O acesso fica certo; só a
  data exibida no histórico difere da do estorno.
- `apps/api/app/(routes)/payments/purchases/route.ts:91-100`: a recusa de recompra lê
  `purchaseAccess.productIds`, que só existe depois do webhook. Duas abas abertas antes do primeiro pagamento
  chegar conseguem abrir duas sessões do mesmo produto e cobrar duas vezes. É o mesmo comportamento do
  checkout de assinatura e o estorno manual resolve; não vale uma trava nova neste corte.
- `apps/api/(shared)/repositories/purchase.repository.ts:202-221`: `listByUserId` aplica o `limit` antes de
  ordenar, então acima de 100 compras o corte não pega necessariamente as mais recentes. A rota e a exportação
  devolvem `truncated`; para o volume de um MVP não pesa.

### ✅ OK

- Webhook (`apps/api/app/(routes)/webhooks/payments/route.ts:155-238`, `:407-458`): o acesso nasce só dos
  metadados que a rota gravou na sessão, sem nova consulta à Stripe. `wasProcessed` antes e `markProcessed`
  depois do handler; falha responde 500 e a Stripe reentrega. Sessão de assinatura (`mode !== "payment"`) não
  chega ao repositório de compra. Estorno parcial só registra.
- Ordem e terminais (`purchase-state.ts:112-133`): a ordem vem do estado, não do relógio. `failed` e
  `refunded` são finais, `paid → pending` é descartado como `stale`, `pending → refunded` aplica. Conferi a
  tabela inteira lendo o código.
- Transação (`purchase.repository.ts:95-145`): as quatro leituras (compra, perfil, compras do dono, marcador)
  vêm antes de qualquer escrita, e `purchaseAccess` é recalculado a partir de todas as compras do dono na
  mesma transação. Perfil ausente não grava nada.
- Marcador `purchaseRefund` (`purchase.repository.ts:153-199`): estorno sem compra grava só `refundedAt`,
  com o id do `payment_intent`, sem dado pessoal; o `paid` que chegar depois entra como `refunded`.
- `planAccessDenial` (`packages/sdk/src/types/payments/plan-access.ts:35-55`): só `purchasedFeatures` libera
  sem assinatura, e só quando a exigência nomeia um recurso. `{}` continua pedindo assinatura viva.
  `purchasedFeatures` vem de `toPurchaseAccess`, que só conta compra `paid`; estorno total tira o recurso no
  recálculo. Nenhum caminho do cliente escreve `purchaseAccess`.
- `POST /payments/purchases`: o corpo só escolhe o `priceId`. Valor, produto, nome e recursos saem de
  `findOneTimePrice` + `listProductFeatureKeys` no servidor (preço inativo, recorrente ou de produto arquivado
  vira 404). Recompra dá 409 `PAYMENTS_PURCHASE_ALREADY_OWNED`, Boleto/Pix em aberto ou assinatura
  `incomplete` dá 409 `PAYMENTS_CHECKOUT_PAYMENT_PENDING`, e as duas recusas acontecem antes da sessão. Na
  personificação a escrita é recusada no `requireCommonPanelApi` (`assertReadOnlyWhileImpersonating`), antes
  do handler.
- Exportação e expurgo: `purchases` só aparece na exportação quando existe alguma compra, e
  `account.purchaseAccess` só quando o campo existe no perfil. O passo `purchases` do expurgo roda antes de
  `profile`. O marcador `purchaseRefund` não tem dono e fica fora do expurgo, como deve.
- Regras Firestore: `purchase` e `purchaseRefund` caem no `match /{document=**}` com
  `allow read, write: if false`. O `firestoreRules.emulator.test.ts` descobre `purchase` sozinho pelo
  `super(db, "purchase")`; `purchaseRefund` não tem repositório e fica coberto só pela regra padrão.
- Modo degradado: `GET /payments/products` com cobrança desligada responde `{ enabled: false, products: [] }`
  sem chamar a Stripe. `planAccess` e o arquivo de exportação mantêm a forma de antes. A seção da aba não
  renderiza nada sem produto e sem compra.
- Índices: as duas consultas novas (`userId ==`, `paymentIntentId ==`) são de campo único;
  `firestore.indexes.json` não precisa mudar.
- i18n: `PAYMENTS_PRODUCT_NOT_FOUND` e `PAYMENTS_PURCHASE_ALREADY_OWNED` nos três idiomas.
- Comentários: nenhum cita artefato do fluxo.

### 👁 Verificar no `/test`

- Estorno e pagamento concorrentes. A afirmação de que a consulta por `paymentIntentId` dentro da transação do
  `markRefunded` serializa contra a criação da compra só foi exercitada com Firestore falso. Repro: teste de
  emulador que dispara `applyTransition` (status `paid`) e `markRefunded` para o mesmo `payment_intent` ao
  mesmo tempo, várias vezes; a compra tem de terminar `refunded` e sem recurso em `purchaseAccess` em todas.
- Ordem real dos eventos na sandbox (PRE-PRODUCTION §12, passo 11): `payment_status` do `completed` em cartão
  (`paid`) e em Boleto (`unpaid`), `charge.refunded` com `refunded: true` só no estorno total, e
  `products.listFeatures` devolvendo as lookup keys ligadas ao produto.
- `PlanGate` + `POST /entities` com `NEXT_PUBLIC_ENTITY_REQUIRED_FEATURE` igual a um recurso comprado, sem
  assinatura: formulário aparece e a API aceita. Depois do estorno total semeado, o convite volta e a API
  responde 403 `PLAN_SUBSCRIPTION_REQUIRED`.
- Exportação real de conta com compra semeada: `purchases` presente e `account.purchaseAccess.updatedAt` em
  ISO (o mapper normaliza o campo aninhado, mas a forma final só aparece executando).
- Seção na aba: cards, selo "Comprado", histórico com as quatro situações, botão de atualizar do histórico
  (novo nesta revisão), light/dark, 390 px e 1440 px, três idiomas. Com o `GET /payments/purchases` falhando e
  algum produto à venda, o histórico tem de mostrar `billing.loadError` na tabela.
- Personificação: botões de compra desabilitados, lista visível, `POST /payments/purchases` com 403.

## Correções aplicadas

| arquivo | o que mudou |
|---|---|
| `apps/app/.../account/(components)/AccountPurchasesSection.tsx` | O histórico virou o componente `PurchaseHistory` (o Biome acusava complexidade 16/15 na seção depois da mudança). A `Table` ganhou `onRefresh` (refetch da lista), `refreshLoading` e `locale.emptyText = billing.loadError` quando a lista falha; o bloco do histórico também aparece na falha da lista, se a seção estiver visível por ter produto à venda. |
| `apps/app/.../account/(hooks)/useListPurchases.tsx` | Passa a devolver `isFetching` e `refetch`. |
| `apps/api/(shared)/lib/billing-state.ts` | `toOneTimeProductDTO` devolve `null` para preço com `custom_unit_amount`: o preço some de `GET /payments/products` e a compra dele responde 404 `PAYMENTS_PRODUCT_NOT_FOUND`. |
| `apps/api/__tests__/paymentsProductsRoute.test.ts` | O teste de ordenação ganhou um preço de valor livre, que não aparece na resposta. |
| `apps/api/__tests__/paymentsPurchasesRoute.test.ts` | Caso "preço de valor livre → 404" no `it.each`, sem abrir sessão. |
| `docs/PAYMENTS.md` | Uma frase na seção "Compra avulsa" e "de valor livre" na lista de 404 do checkout. |

### Decisão sobre o desvio 7 do handoff (tabela sem `searchFields`/`onRefresh`)

Aceito sem `searchFields` e recusado sem `onRefresh`. A outra tabela da mesma tela, a de sessões
(`AccountSessionsPanel.tsx:131-141`), usa `onRefresh` + `refreshLoading` + `emptyText` e dispensa a busca, e
todas as `Table` de `apps/app` têm `onRefresh`. O histórico de compras é curto (limite de 100) e não tem o que
buscar. Já o refresh tem uso concreto: um Boleto fica `pending` por dias e a pessoa volta à aba para ver se
compensou. A confirmação da volta do Checkout só cobre os primeiros 30 segundos.

## Raio de impacto

- `PlanAccessDTO.purchasedFeatures?` e a regra em `planAccessDenial`: `refusePlanAccess` (API:
  `requirePlanApi`, guard de organização, `GET /account`) e `PlanGate` na app. Nenhum deles mudou de código;
  sem compra, o resultado é o mesmo de antes.
- `UserDTO.purchaseAccess?`, `AccountDTO.purchaseAccess?`, `AccountDataExportDTO.purchases?`: opcionais.
- `localizePlan` genérico sobre `{ unitAmount, currency, currencyOptions? }`: os chamadores de planos
  compilam igual.
- `ErasureStepName` ganhou `"purchases"`: o relatório do expurgo tem um passo a mais em todo fork.
- `useListPurchases`: só a `AccountPurchasesSection` importa; o teste da seção usa mock do hook.

## Lacunas de teste

- Transação real do Firestore (concorrência e marcador): continua aberta, virou o primeiro item do "Verificar
  no `/test`".
- `usePurchaseConfirmation`, `useListOneTimeProducts`, `useListPurchases` sem teste próprio: continua aberta.
  Novo nesta revisão: nenhum teste clica no refresh do histórico nem simula falha da lista com produto à
  venda; o `/test` pode cobrir em `accountPurchasesSection.test.tsx`.
- `firestore.indexes.json`: fora de escopo, as consultas são de campo único.

## Decisões tomadas

1. Preço avulso com `custom_unit_amount` (o comprador escolhe o valor): recusado, pela recomendação desta
   revisão, adotada pelo orquestrador do `/cycle`. Antes desta branch nenhum preço avulso funcionava, então a
   recusa não tira nada de fork existente. Liberar "pague quanto quiser" para acesso vitalício fica como
   pergunta para depois.

## Decisões em aberto

Nenhuma.

## Gates

| gate | comando | resultado |
|---|---|---|
| Lint | `pnpm check` | 1302 arquivos, sem erro (depois da correção) |
| Typecheck | `pnpm --filter app typecheck`, `pnpm --filter api typecheck` | sem erro |
| Testes afetados | `vitest run __tests__/accountPurchasesSection.test.tsx __tests__/accountBillingPanel.test.tsx` (app) | 2 arquivos, 60 testes |
| Testes da API que importam `billing-state`, `billing` ou as rotas de pagamento | `vitest run` nos 24 arquivos achados por `grep` (sem os de emulador) | 24 arquivos, 523 testes |
| Outros importadores | `rg useListPurchases apps/app` | só a seção e o teste dela |
| Paridade i18n | não remedida: não editei tradução | 67/67 no handoff |
| SDK, web | não remedidos: não editei | ver handoff |

## Retorno do `/test`, rodada 1

O `/test` voltou `blocked` com dois defeitos de texto e uma observação. Corrigidos assim:

| item | causa | correção | teste |
|---|---|---|---|
| D1: card "Pagamento pendente" promete assinatura numa compra avulsa | `billing.pendingPaymentDescription` termina em "a assinatura começa assim que o pagamento for confirmado", e Boleto/Pix de compra ocupa o mesmo slot `checkoutPayment` | Texto neutro nos três idiomas: "o acesso é liberado assim que…", "access starts as soon as…", "el acceso se habilita en cuanto…". Escolher por `checkoutPayment.mode` pediria uma segunda chave e um ramo no card para dizer a mesma coisa, e o caso `subscription.status === "incomplete"` (sem `checkoutPayment`) também mostra o card. Só o texto mudou: o card, o título e o botão do portal seguem iguais | `accountBillingPanel.test.tsx`: card com `mode: "payment"` e a descrição nova; `it.each` nos três idiomas garante que a descrição não cita assinatura |
| D2: falhas da seção dizem "Não foi possível carregar os planos." | `AccountPurchasesSection` reaproveitava `billing.loadError` | Chaves novas `billing.purchases.catalogLoadError` (catálogo avulso) e `billing.purchases.historyLoadError` (histórico), nos três idiomas | `accountPurchasesSection.test.tsx`: as duas falhas mostram a chave nova e não mostram `billing.loadError` |
| 🟢 "Atualizar" relia só a lista | `onRefresh` chamava só o `refetch` das compras | `useListPurchases` devolve `refresh`, que refaz a lista e invalida `queryKeys.account.me()`; o card pendente e o botão "Comprar" acompanham a lista | `purchaseHooks.test.tsx` (criado pelo `/test`): o caso do `refetch` passou a cobrir `refresh`, com a releitura e a invalidação da conta; `accountPurchasesSection.test.tsx` confere que o botão chama `refresh` |

O hook deixou de devolver `refetch`. O `typecheck` da app acusou o `purchaseHooks.test.tsx`, que usava esse
campo; o teste foi ajustado no mesmo passo. Nenhum outro arquivo lê `useListPurchases`,
`pendingPaymentDescription` ou as chaves novas (`rg` em `apps` e `packages`, sem `.next`).

Gates desta rodada: `pnpm check` (1304 arquivos, sem erro), `pnpm --filter app typecheck` (sem erro),
`pnpm --filter @repo/internationalization test` (67/67), `vitest run` em `accountBillingPanel`,
`accountPurchasesSection`, `purchaseHooks` e `notificationCopy` (4 arquivos, 89 testes).

O que o `/test` precisa medir de novo:

- Boleto de compra avulsa pendente (`mode: "payment"`): o card mostra a descrição neutra nos três idiomas.
- Assinatura em Boleto pendente: mesmo card, mesma descrição neutra, botão "Ver faturas" igual.
- `GET /payments/products` em 503 com compras na conta: "Não foi possível carregar os produtos à venda."
  (e en/es), sem a frase dos planos.
- `GET /payments/purchases` em 503 com produto à venda: a tabela mostra "Não foi possível carregar as suas
  compras." no estado vazio.
- Boleto compensado e clique em "Atualizar" no histórico: a linha vira "Paga", o card pendente some e o card
  do produto mostra "Comprado", sem recarregar a página.

## Plano de commits (branch inteira)

O plano consolida os de `observability-logging`, `social-sign-in-providers`, `account-security-mfa` e
`international-billing` (os `review.md` delas trazem o "como separar" de cada `git add -p` citado) e encaixa
esta feature. Onde este plano diverge deles, vale este.

### Antes do primeiro commit

1. `git reset -q` (o índice tem os `git mv`/`git rm` da social; o working tree fica intacto).
2. `git diff --cached --stat` tem de sair vazio.
3. Depois de cada commit, `git show --stat --oneline HEAD` contra a lista abaixo.

Só a ponta da branch passa nos gates. Commits intermediários não compilam todos: o i18n entra depois do
código que o usa, e na aba de cobrança os hunks de planos e de compra se cruzam. Os planos anteriores já
aceitavam isso.

### Arquivos divididos com esta feature

| arquivo | como fica |
|---|---|
| `packages/sdk/src/types/payments/index.ts`, `user/user.ts`, `account/account.ts`, `actions/payments/action.ts` | **misto no B1**: os campos e as exportações de compra são linhas adjacentes às de `checkoutPayment` e da moeda regional. `purchase.ts` vai junto para o B1 compilar |
| `apps/api/(shared)/mappers/user.mapper.ts` | **misto no B2**: `purchaseAccess: ["updatedAt"]` é a linha seguinte a `checkoutPayment` |
| `apps/api/app/(routes)/webhooks/payments/route.ts` e o teste | **misto no B3**, que também absorve o commit 4 da observability. O bloco `import type` e os `case` do `dispatch` misturam as três features nas mesmas linhas, e o `e` à mão já era a opção arriscada. O P2 vem antes do B3 porque a rota importa `purchase-state` e `purchase.repository` |
| `apps/api/(shared)/lib/billing-state.ts` | **misto no B3**: `toOneTimeProductDTO` vai junto, ao lado de `toPlanDTO` |
| `apps/api/(shared)/lib/billing.ts`, `validation/payments.schema.ts`, `lib/billing-currency.ts` | **misto no B4**: o import de `OneTimeProductDTO` e o `expand` regional estão no mesmo hunk; `createPurchaseSchema` divide hunk com `listPlansQuerySchema`; `localizePlan` genérico nasceu no mesmo arquivo novo |
| `account-export.ts`, `account-erasure.ts` e os testes | **saem do B5 para o B5b**, misto: `checkoutPayment` e `purchaseAccess` são blocos vizinhos em `toExportAccount`; no expurgo, o import do `purchaseRepository` cola no do segundo fator (que o M6 leva) |
| `AccountBillingPanel.tsx`, `queryKeys.ts`, `accountBillingPanel.test.tsx` | **misto no A2** (o B6+B7 recomendado pela international-billing): `products`/`purchases` em `queryKeys` ficam no hunk de `plans(locale)`; o `PurchasesSlot` está no mesmo arquivo dos estados de pagamento |
| traduções e `shared/notifications.ts` | **i18n misto**, título ampliado |
| `docs/PRE-PRODUCTION.md`, `docs/ROPA.md` | **docs misto**, título ampliado |
| `docs/PAYMENTS.md` | **misto no B9**: seções de dados, eventos e acesso intercaladas |

### Ordem e conteúdo

Observability:

1. `feat(shared): add opt-in Sentry-compatible error collector`: `packages/shared/utils/helpers/errorCollector.ts`, `packages/shared/__tests__/errorCollector.test.ts`
2. `feat(shared): report request errors per app and log client disconnects as aborted`: `packages/shared/utils/helpers/requestErrorReporter.ts`, `packages/shared/__tests__/requestErrorReporter.test.ts`
3. `feat(api): send request errors to the collector and warn on malformed SENTRY_DSN`: `apps/api/instrumentation.ts` (sem os hunks do segundo fator), `apps/api/__tests__/instrumentation.test.ts` (sem o `describe("second factor key")`), `apps/api/.env.example` (só o bloco `SENTRY_DSN`)
4. (absorvido pelo B3)
5. `feat(app): send request errors to the collector`: `apps/app/instrumentation.ts`, `apps/app/__tests__/instrumentationRequestError.test.ts`, `apps/app/.env.example`
6. `feat(web): send request errors to the collector`: `apps/web/instrumentation.ts`, `apps/web/__tests__/instrumentationRequestError.test.ts`, `apps/web/.env.example`

Social S1 a S4 e MFA M1 a M6, como nos `review.md` delas, com um acréscimo:

- M6 leva também `apps/api/__tests__/accountAuditTrail.test.ts` (mock de `second-factor-failures`, que nenhum plano listava).

Social S5 a S7, depois MFA M7 e M8, como nos `review.md`, com dois acréscimos:

- M7 leva `apps/app/__tests__/socialSignInSecondFactor.test.tsx`.
- M8 leva `apps/app/__tests__/accountSecondFactorCodeDialog.test.tsx`.

Cobrança e compra:

- **B1** `feat(sdk): add async checkout payment, regional plan currency and one-off purchase contracts`
  - `packages/sdk/src/types/payments/checkout-payment.ts`
  - `packages/sdk/src/types/payments/purchase.ts`
  - `packages/sdk/src/types/payments/index.ts`
  - `packages/sdk/src/types/payments/payments.ts`
  - `packages/sdk/src/types/user/user.ts`
  - `packages/sdk/src/types/account/account.ts` (o que sobrou do M3)
  - `packages/sdk/src/types/notification/notification.ts`
  - `packages/sdk/src/actions/payments/action.ts`
  - `packages/sdk/__tests__/checkoutPayment.test.ts`
  - `packages/sdk/__tests__/paymentsCatalog.test.ts`
- **P1** `feat(sdk): let a purchased feature satisfy a plan requirement`
  - `packages/sdk/src/types/payments/plan-access.ts`
  - `packages/sdk/__tests__/planAccess.test.ts`
- **B2** `feat(api): store async checkout payment state in a transaction`
  - `apps/api/(shared)/lib/checkout-payment-state.ts`
  - `apps/api/(shared)/repositories/user.repository.ts`
  - `apps/api/(shared)/mappers/user.mapper.ts`
  - `apps/api/__tests__/checkoutPaymentState.test.ts`
  - `apps/api/__tests__/userRepositoryBilling.test.ts`
  - `apps/api/__tests__/userMapper.test.ts`
  - `apps/api/__tests__/accountCheckoutPayment.test.ts`
- **P2** `feat(api): store one-off purchases and recompute purchase access in a transaction`
  - `apps/api/(shared)/lib/purchase-state.ts`
  - `apps/api/(shared)/repositories/purchase.repository.ts`
  - `apps/api/__tests__/purchaseState.test.ts`
  - `apps/api/__tests__/purchaseRepository.test.ts`
  - `apps/api/__tests__/purchaseTransactions.emulator.test.ts` (criado pelo `/test`)
- **B3** `feat(api): reconcile Boleto/Pix sessions, one-off purchases and refunds in the payments webhook`
  - `apps/api/app/(routes)/webhooks/payments/route.ts` (inteiro, com o alerta da observability)
  - `apps/api/__tests__/paymentsWebhookRoute.test.ts` (inteiro)
  - `apps/api/(shared)/lib/billing-state.ts`
  - `apps/api/(shared)/repositories/paid-invoice.repository.ts`
  - `apps/api/__tests__/billingState.test.ts`
  - `apps/api/__tests__/paidInvoiceRepository.test.ts`
  - `apps/api/__tests__/subscriptionNotifications.test.ts`
- **B4** `feat(api): pick plan currency by region, add opt-in Stripe Tax and the one-off catalog helpers`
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
  - `apps/api/app/(routes)/users/[id]/route.ts`
  - `apps/api/__tests__/usersAdminDeleteBilling.test.ts`
- **P3** `feat(api): add one-off product catalog and purchase checkout routes`
  - `apps/api/app/(routes)/payments/products/route.ts`
  - `apps/api/app/(routes)/payments/purchases/route.ts`
  - `apps/api/__tests__/paymentsProductsRoute.test.ts`
  - `apps/api/__tests__/paymentsPurchasesRoute.test.ts`
- **P4** `feat(api): let purchased features pass the server plan gate`
  - `apps/api/(shared)/lib/plan-access.ts`
  - `apps/api/__tests__/planAccess.test.ts`
- **B5b** `feat(api): carry checkout payment state and one-off purchases through export and erasure`
  - `apps/api/(shared)/lib/account-export.ts`
  - `apps/api/__tests__/accountExportRoute.test.ts`
  - `apps/api/(shared)/lib/account-erasure.ts` (o que sobrou do M6; inclui a troca para `isCancellableSubscription`)
  - `apps/api/__tests__/accountErasure.test.ts` (o que sobrou do M6)
- **A1** `feat(app): add one-off product cards and purchase history to the billing tab`
  - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/BillingProductCard.tsx`
  - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountPurchasesSection.tsx`
  - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/useListOneTimeProducts.tsx`
  - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/useListPurchases.tsx`
  - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/usePurchaseConfirmation.tsx`
  - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/usePaymentsMutations.tsx`
  - `apps/app/__tests__/accountPurchasesSection.test.tsx`
  - `apps/app/__tests__/purchaseHooks.test.tsx` (criado pelo `/test`)
- **A2** `feat(app): show async payment states, regional prices and one-off purchases in the billing tab`
  - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountBillingPanel.tsx`
  - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/useListPlans.tsx`
  - `apps/app/shared/lib/queryKeys.ts` (o que sobrou do M8)
  - `apps/app/shared/lib/notifications.ts`
  - `apps/app/__tests__/notificationCopy.test.ts`
  - `apps/app/__tests__/accountBillingPanel.test.tsx`
  - `apps/app/__tests__/useListPlans.test.tsx`
- **B8** `feat(web): pass the visitor's locale and country to the pricing catalog`
  - `apps/web/shared/lib/planCatalog.ts`
  - `apps/web/app/[locale]/pricing/page.tsx`
  - `apps/web/__tests__/planCatalog.test.ts`
  - `apps/web/__tests__/pricingPage.test.tsx`

Tradução e documentação:

- **i18n misto** `feat(internationalization): add social provider, second factor, international billing and one-off purchase copy`
  - `packages/internationalization/translations/apps/app/pages/signIn/index.ts`
  - `packages/internationalization/translations/apps/app/pages/signUp/index.ts`
  - `packages/internationalization/translations/apps/app/pages/common/account.ts`
  - `packages/internationalization/translations/apps/app/pages/admin/auditTrail.ts`
  - `packages/internationalization/translations/apps/app/shared/notifications.ts`
  - `packages/internationalization/translations/packages/auth/index.ts`
  - `packages/internationalization/translations/packages/shared/utils.ts`
- **S9** `docs: document GitHub and Microsoft sign-in in the security review and the README`
  - `docs/delivery/01-security-review.md`
  - `README.md`
- **docs misto** `docs: document the error collector, social sign-in, the second factor, international billing and one-off purchases`
  - `docs/PRE-PRODUCTION.md`, `docs/SETUP.md`, `docs/SUBPROCESSORS.md`, `docs/ROPA.md`, `docs/SECURITY.md`, `docs/FORKING.md`, `docs/AUTH-SSO.md`
- **B9** `docs(payments): document async payments, regional currency, Stripe Tax and one-off purchases`
  - `docs/PAYMENTS.md`

Backlog:

- **docs(specs)** `docs(specs): audit backlog for the remaining-specs round`
  - `specs/BACKLOG.md`
  - `specs/reference/AUDIT.md`
  - `specs/features/one-time-purchase.md` (a edição da auditoria; o close desta feature remove o arquivo depois)

  Diferença para o commit 8 da observability: as quatro specs entregues já não estão em `specs/features/` (os
  closes as moveram) e o `docs/features/signup-email-verification/spec.md` só troca link para a spec da MFA,
  então ele vai para o close da MFA. `BACKLOG.md` e `AUDIT.md` entram aqui inteiros, já com as linhas dos
  closes, porque auditoria e close editam as mesmas tabelas.
- **C1** `docs(specs): close observability-logging`
  - `specs/features/observability-logging.md` (removido)
  - `docs/features/observability-logging/spec.md`
  - `docs/features/admin-analytics-dashboard/spec.md`
- **C2** `docs(specs): close social-sign-in-providers`
  - `specs/features/social-sign-in-providers.md` (removido)
  - `docs/features/social-sign-in-providers/spec.md`
- **C3** `docs(specs): close account-security-mfa`
  - `specs/features/account-security-mfa.md` (removido)
  - `docs/features/account-security-mfa/spec.md`
  - `docs/features/account-active-sessions/analyze/plan.md`
  - `docs/features/account-email-change/spec.md`
  - `docs/features/compliance-docs-kit/spec.md`
  - `docs/features/delivery-security-review/spec.md`
  - `docs/features/linked-sign-in-methods/spec.md` (aponta para a social e a MFA; vai no close que vem por último)
  - `docs/features/magic-link-sign-in/spec.md`
  - `docs/features/session-refresh/analyze/plan.md`
  - `docs/features/session-refresh/spec.md`
  - `docs/features/signup-email-verification/spec.md`
- **C4** `docs(specs): close international-billing`
  - `specs/features/international-billing.md` (removido)
  - `docs/features/international-billing/spec.md`
  - `docs/delivery/05-legal-policies.md`
- **C5** `docs(specs): close one-time-purchase` (o `/spec --close` desta feature ainda vai gerar)
  - `specs/features/one-time-purchase.md` (removido)
  - `docs/features/one-time-purchase/spec.md`
  - o que mais o close trocar de link

Artefatos (por último):

- `docs(features): observability-logging`: `git add -A docs/features/observability-logging/` (o `spec.md` já foi no C1; pega o rename para `fatia-1/`)
- `docs(features): social-sign-in-providers`: `git add -A docs/features/social-sign-in-providers/`
- `docs(features): account-security-mfa`: `git add -A docs/features/account-security-mfa/` (inclui `password-policy/` e a remoção de `test/` da fatia 1)
- `docs(features): international-billing`: `git add -A docs/features/international-billing/`
- `docs(features): one-time-purchase`: `git add -A docs/features/one-time-purchase/` (`STATE.md`, `analyze/plan.md`, `develop/handoff.md`, `review/review.md` e o `test/` que o `/test` gravar). Varri a pasta: sem senha, token, chave da Stripe nem e-mail.

Conferência de cobertura: cruzei `git diff --name-only HEAD` + não rastreados com os arquivos deste plano e
dos quatro anteriores. Os órfãos que sobravam (`accountAuditTrail.test.ts`, `accountCheckoutPayment.test.ts`,
`userMapper.test.ts`, `socialSignInSecondFactor.test.tsx`, `accountSecondFactorCodeDialog.test.tsx`,
`useListPlans.test.tsx`, `docs/delivery/05-legal-policies.md` e os links de `docs/features/*/spec.md`) estão
encaixados acima.

PR sugerida: `feat: cycle the remaining specs`. Depois do último commit, perguntar ao usuário se deve rodar
`git push -u origin feat/cycle-remaining-specs`.

### Commits realizados

(preenchido pelo orquestrador)
