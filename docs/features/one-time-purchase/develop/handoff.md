# Handoff do `/develop`: compra avulsa com acesso vitalício

Rodada autônoma do `/cycle`, em 2026-11-29. Implementação na ordem SDK → API → app → i18n → docs. Nenhum
commit, nenhuma branch nova, nada no índice. Não subi o app nem dirigi browser: a UI nova é uma seção dentro
de uma aba existente e os estados dela estão cobertos por teste de componente. A passada visual fica inteira
para o `/test`.

## Desvios em relação ao plano

1. **Plano corrigido: estorno que chega antes do pagamento.** O plano mandava `markRefunded` devolver
   `unmatched` quando nenhuma compra tem o `payment_intent`. Com eventos fora de ordem (o `charge.refunded`
   entregue antes do `checkout.session.completed`), o `paid` atrasado liberaria para sempre um acesso já
   estornado. Agora o estorno sem compra grava um marcador em `purchaseRefund/<payment_intent>` (só
   `refundedAt`, sem dado pessoal), numa transação que relê a consulta por `paymentIntentId`. A transação do
   `paid` lê esse marcador junto das outras leituras e grava a compra já como `refunded`. Teste:
   `purchaseRepository.test.ts`, "estorno que chega antes do pagamento". O marcador também é gravado para
   estorno de fatura de assinatura, e ninguém o lê. É uma coleção nova, que cai no deny padrão de
   `firestore.rules` (`match /{document=**}`, `allow read, write: if false`).
2. **Plano corrigido: `pending → refunded`.** A tabela do plano não cobria esse par. Ficou `apply`: o
   estorno prova que o dinheiro entrou e saiu, e assim um `async_payment_succeeded` perdido não deixa o
   estorno sem efeito. Teste: `purchaseState.test.ts`.
3. **Modo degradado sem mudança de forma.** O plano punha `purchasedFeatures` sempre em `planAccess`,
   `purchases` sempre na exportação e `purchaseAccess: null` na conta exportada. Isso mudaria a resposta de
   `GET /account` e o arquivo de exportação de todo fork, mesmo sem compra. Agora `purchasedFeatures` só
   aparece com algum recurso comprado; `purchases` (opcional no `AccountDataExportDTO`) só com alguma
   compra; `account.purchaseAccess` só quando o campo existe no perfil. Testes: `planAccess.test.ts` (API,
   "sem compra, o acesso tem a mesma forma de antes", com `toEqual`) e `accountExportRoute.test.ts` ("sem
   compra, o arquivo tem exatamente as seções de antes", conjunto de chaves).
4. **Seção sem skeleton e sem erro quando não há o que mostrar.** O plano pedia `Skeleton` durante a carga e
   `billing.loadError` na falha do catálogo avulso. Para um fork sem produto avulso, isso faria a aba piscar
   um esqueleto que some, ou mostrar um segundo "não carregou" quando a Stripe cai. A seção não renderiza
   nada enquanto carrega; na falha, mostra o erro só se houver compras para listar. Testes em
   `accountPurchasesSection.test.tsx`, bloco "modo degradado".
5. **Hooks de dados dentro da seção.** O pseudo-diff punha `useListOneTimeProducts`, `useListPurchases` e a
   confirmação no `AccountBillingPanel`. Ficaram em `AccountPurchasesSection`; o painel só monta a seção
   (com `catalog.enabled`) e repassa `disabled` e `ownedProductIds`. Mantém o painel dentro do limite de
   complexidade do Biome e deixa o teste existente do painel isolado por um mock da seção.
6. **Texto do `PAYMENTS_CHECKOUT_PAYMENT_PENDING` neutro** nos 3 idiomas ("antes de assinar ou comprar de
   novo"): o mesmo código agora recusa a compra. O plano só mencionava as duas notificações.
7. **Tabela de compras sem `searchFields`/`onRefresh`.** É um histórico curto dentro da aba, não uma página
   de lista; a confirmação da volta já relê a lista.
8. **`toPurchaseRecord` recebe um objeto** (regra `useMaxParams` do Biome), e `createPurchaseSchema` é o
   próprio `createCheckoutSchema` reexportado.

## Blueprint → arquivos

| Item | Arquivos |
|------|----------|
| Contrato | `packages/sdk/src/types/payments/purchase.ts` (novo), `payments/index.ts`, `payments/plan-access.ts` (`purchasedFeatures?` e a regra em `planAccessDenial`), `user/user.ts` (`purchaseAccess?`), `account/account.ts` (`purchaseAccess?` no `AccountDTO`, `purchases?` na exportação), `actions/payments/action.ts` (`listProducts`, `listPurchases`, `createPurchase`) |
| Lógica pura | `apps/api/(shared)/lib/purchase-state.ts` (novo: `readPurchaseMetadata`, `purchaseStatusOf`, `toPurchaseRecord`, `decidePurchaseWrite`, `toPurchaseAccess`) |
| Repositório | `apps/api/(shared)/repositories/purchase.repository.ts` (novo: `applyTransition`, `markRefunded`, `listByUserId`, `purgeAllByUserId`) |
| Catálogo e sessão | `billing.ts` (`listOneTimeProducts`, `findOneTimePrice`, `listProductFeatureKeys`, `purchaseReturnUrl`, `createPurchaseCheckoutSession`, `STRIPE_METADATA_VALUE_MAX`, `PurchaseFeaturesOverflowError`), `billing-state.ts` (`toOneTimeProductDTO`), `billing-currency.ts` (`localizePlan` genérico, corpo igual) |
| Rotas | `app/(routes)/payments/products/route.ts` (novo), `app/(routes)/payments/purchases/route.ts` (novo, GET e POST), `validation/payments.schema.ts` (`parseCreatePurchase`) |
| Webhook | `app/(routes)/webhooks/payments/route.ts` (`reconcilePurchase`, `revokeRefundedPurchase`, caso `charge.refunded`) |
| Acesso, mapper, exportação, expurgo | `plan-access.ts`, `user.mapper.ts` (`purchaseAccess: ["updatedAt"]`), `account-export.ts`, `account-erasure.ts` (passo `purchases` entre `notifications` e `profile`) |
| App | `shared/lib/queryKeys.ts` (`products(locale)`, `purchases()`), `(hooks)/useListOneTimeProducts.tsx`, `useListPurchases.tsx`, `usePurchaseConfirmation.tsx` (novos), `usePaymentsMutations.tsx` (`purchaseMutation`), `(components)/BillingProductCard.tsx`, `AccountPurchasesSection.tsx` (novos), `AccountBillingPanel.tsx` (`PurchasesSlot`) |
| i18n | `account.ts` (`billing.purchases`), `shared/notifications.ts` (corpo neutro das duas notificações), `packages/shared/utils.ts` (2 `apiErrors` novos, texto do pendente) |
| Docs | `docs/PAYMENTS.md` (dados, eventos, seção "Compra avulsa", tabela de acesso, exportação e expurgo, fora do corte), `docs/PRE-PRODUCTION.md` §12 (checklist, passos 1 e 3, passo 11 com risco aceito e roteiro 🔒), `docs/ROPA.md` |

## Contrato e raio de impacto

- `PlanAccessDTO.purchasedFeatures?` e a regra nova em `planAccessDenial`: consumidores são
  `refusePlanAccess` (API: `requirePlanApi`, guard de organização, `GET /account`) e o `PlanGate` da app,
  sem mudança de código neles.
- `UserDTO.purchaseAccess?`, `AccountDTO.purchaseAccess?`, `AccountDataExportDTO.purchases?`: opcionais.
- Actions novas no `PaymentsActions`; nenhuma existente mudou.
- `localizePlan` virou genérico sobre `{ unitAmount, currency, currencyOptions? }`; os chamadores de planos
  compilam igual (typecheck abaixo).
- `ErasureStepName` ganhou `"purchases"`: o relatório do expurgo tem um passo a mais em todo fork.

## Códigos de erro novos

`PAYMENTS_PRODUCT_NOT_FOUND` (404) e `PAYMENTS_PURCHASE_ALREADY_OWNED` (409), em `apiErrors` nos 3 idiomas.
Paridade: `pnpm --filter @repo/internationalization test` → 67/67.

## Validação (com instrumento)

| Gate | Comando | Resultado |
|------|---------|-----------|
| Typecheck | `pnpm turbo run typecheck --filter=api --filter=app --filter=web --filter=@repo/sdk --filter=@repo/internationalization` | 5/5 tarefas |
| Lint | `pnpm check` | 1302 arquivos, sem erro |
| Testes API | `pnpm --filter api test` | 160 arquivos, 2399 testes |
| Testes app | `pnpm --filter app test` | 176 arquivos, 1597 testes |
| Testes SDK | `pnpm --filter @repo/sdk test` | 6 arquivos, 35 testes |
| Paridade i18n | `pnpm --filter @repo/internationalization test` | 67 testes |

A `apps/web` não foi tocada; entrou só no typecheck por consumir o SDK.

Comportamentos cobertos por teste (o instrumento é o teste citado):

- **Acesso só pelo webhook, uma vez.** `paymentsWebhookRoute.test.ts`, bloco "compra avulsa", com a regra
  real de `decidePurchaseWrite` no lugar da transação: cartão grava `paid` e libera; Boleto fica `pending`
  sem acesso e trava o slot de `checkoutPayment`; `async_payment_succeeded` libera; reentrega com outro
  `event.id` e `completed` atrasado resultam em `applied, skipped, skipped`; `failed` é terminal; sessão sem
  metadados é ignorada; checkout de assinatura não chama o repositório de compra. No repositório com
  Firestore falso (`purchaseRepository.test.ts`): leituras antes das escritas (ordem medida), recálculo a
  partir das outras compras do dono sem perder produto, perfil ausente não grava nada.
- **Estorno.** Total retira o acesso e recalcula `purchaseAccess`, e nada depois o revive (repositório e
  webhook); parcial só registra; cobrança sem compra responde 200 e marca o evento processado.
- **Gate no servidor.** `planAccess.test.ts` (API) e `packages/sdk/__tests__/planAccess.test.ts`: recurso
  comprado passa sem assinatura; `{}` continua `PLAN_SUBSCRIPTION_REQUIRED`; recurso não comprado continua
  barrado; resumo vazio (estornado) barra.
- **Recusas no servidor.** `paymentsPurchasesRoute.test.ts`: 409 `PAYMENTS_PURCHASE_ALREADY_OWNED` sem
  abrir sessão; 409 `PAYMENTS_CHECKOUT_PAYMENT_PENDING` sem ir à Stripe; preço recorrente, inativo, de
  produto arquivado ou inexistente → 404; recursos acima de 500 caracteres → 503 sem sessão; personificação
  → 403; assinatura viva não recusa.
- **Preço e produto só do catálogo.** Mesmo arquivo, "ignora qualquer valor, produto ou recurso vindo do
  corpo": `unitAmount`, `productId`, `features` e `currency` no corpo não chegam à sessão. A sessão inteira
  é conferida com `toHaveBeenCalledWith` (metadados, URLs com `purchase=`, sem `currency` nem imposto com as
  envs desligadas).
- **Modo degradado.** `GET /payments/products` com cobrança desligada → `{ enabled: false, products: [] }`
  sem chamar a Stripe (`paymentsProductsRoute.test.ts`); `planAccess` e exportação com a mesma forma de
  antes (ver desvio 3); seção sem produto e sem compra renderiza `""` (`container.innerHTML`), inclusive
  carregando e com o catálogo avulso falhando; painel com a cobrança desligada não monta a seção
  (`accountBillingPanel.test.tsx`). `/payments/plans` e `/payments/checkout` não foram alterados e os
  testes deles passam sem mudança.
- **Exportação e expurgo.** `accountExportRoute.test.ts` (seção `purchases` e `account.purchaseAccess`),
  `accountErasure.test.ts` (passo `purchases` na ordem, falha não impede o perfil).
- **Volta do Checkout.** `purchase=success` com sessão ainda ausente liga a espera; com a sessão na lista,
  desliga; `purchase=canceled` só avisa; a volta de compra não liga a espera da assinatura nem trava os
  planos (`accountBillingPanel.test.tsx`).

## A verificar no `/test`

- Aba com um preço avulso semeado: seção "Compras avulsas" abaixo dos planos, rótulo "Pagamento único",
  preço formatado; produto comprado com selo e botão "Comprado" desabilitados. Repro: emulador com
  `purchase/*` e `user.purchaseAccess` semeados e o `GET /payments/products` respondendo um produto.
- Tabela com as quatro situações em light/dark, 390 px e 1440 px, nos 3 idiomas. A coluna de valor alinha à
  direita e a frase de `es` do aviso é a mais longa.
- Personificação: botões de compra desabilitados e lista visível.
- `PlanGate` da criação de `entity` com `NEXT_PUBLIC_ENTITY_REQUIRED_FEATURE` igual a um recurso de
  `purchaseAccess.features`, sem assinatura: o formulário aparece e o `POST /entities` aceita a criação. Sem a
  compra, o convite aparece e a API responde 403 `PLAN_SUBSCRIPTION_REQUIRED`.
- Exportação real (`GET /account/export`) de uma conta com compra semeada: `purchases` presente e
  `account.purchaseAccess.updatedAt` em ISO.
- 🔒 Só na sandbox da Stripe (PRE-PRODUCTION §12, passo 11): `payment_status` do `completed` em cartão e
  Boleto, `charge.refunded` com `refunded: true` só no estorno total, `products.listFeatures` devolvendo as
  features do produto, e se o Entitlements cria entitlement para compra avulsa.

## Lacunas de teste conhecidas

- A transação real do Firestore (serialização de duas compras simultâneas, marcador de estorno com consulta
  vazia dentro da transação) só foi exercitada com o Firestore falso. Um teste de emulador mediria se a
  consulta dentro da transação de fato serializa a inserção concorrente.
- `usePurchaseConfirmation` e `useListOneTimeProducts`/`useListPurchases` não têm teste próprio; são cópias
  do padrão de `useCheckoutConfirmation` e `useListPlans`.
- `firestore.indexes.json` não mudou: as duas consultas novas são de campo único.
