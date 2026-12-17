# Revisão: créditos por uso (`usage-credits`)

Rodada autônoma (`/cycle`). Revisão por leitura do diff da feature mais os gates estáticos. Nada foi executado além
de `pnpm check` e `typecheck`; a suíte, o emulador e o browser ficam com o `/test`.

## Branch

`guilhermebittelbrunn/spec-passive-income-systems`, reutilizada por instrução da rodada (não criar nem trocar). O
regex de `git-commits.md` reprova o nome: o prefixo `guilhermebittelbrunn` não é `project` válido e falta o `type`.
É a mesma pendência registrada no review de `plan-usage-limits` e `conversion-funnel-metrics`. Nada foi renomeado;
ver "Decisões em aberto".

## Achados

| Sev. | Onde | Problema | Ação |
|------|------|----------|------|
| 🟡 | `apps/api/(shared)/lib/credits.ts:55-61` | Se a ação lança e a devolução do débito também lança, o erro da devolução substituía o da ação, e o débito ficava sem nenhum registro no log. | Corrigido: a devolução que falha vira `logEvent("payments", "credit-reversal-failed", { entryId })` e o erro original da ação é relançado. |
| 🟡 | `apps/api/(shared)/lib/credits.ts:14-20` | `creditChargeOf` aceitava qualquer número truthy. Um custo negativo, vindo de um fork que chame o helper com outra fonte que não `entityCreditCost`, viraria crédito pelo caminho de débito (`stageEntry` soma `-amount`). Um custo fracionado quebraria o saldo inteiro. | Corrigido: só cobra inteiro maior que zero. Sem teste novo (criar teste é do `/test`; ver lacunas). |
| 🟡 | `apps/api/app/(routes)/entities/route.ts:103-126` e `apps/api/__tests__/entitiesRoutePlanLimit.test.ts:57` | Arquivos que o plano de commits de `plan-usage-limits` (commit 4) leva inteiros já importam `lib/credits` ou mockam `credit.repository`. Commitados antes dos commits desta feature, deixam um commit intermediário que não compila. | Decisão em aberto 2, com recomendação. |
| 🟢 | `apps/api/(shared)/lib/credits.ts:51-53` | Ação que responde `null` e devolução que falha: a rota responde 500 e o débito fica. O erro sobe, então não é silencioso, mas o saldo só volta à mão. | Aceito. Vai para "Verificar no `/test`" só como leitura; não há repro barato. |
| 🟢 | `AccountCreditsSection.tsx:176-182` | Com saldo 0, sem pacote à venda e falha na leitura do saldo, a seção some em vez de mostrar `LoadErrorState`. Mesmo critério que o handoff já declarou para o extrato. | Aceito, coerente com "não mostrar créditos a quem nunca usou". |
| 🟢 | `AccountCreditsSection.tsx:176` | Carregando, a seção devolve `null` em vez de esqueleto. É o mesmo padrão da `AccountPurchasesSection`, porque a seção pode não existir. | Aceito. |
| 🟢 | `AccountCreditsSection.tsx` | Duas instâncias de `purchaseMutation` (atalho do handoff). O pior caso é uma segunda sessão de checkout aberta e não paga, que a Stripe expira. Não há crédito nem acesso indevido. | Aceito como atalho; medir no `/test`. |
| 🟢 | `credit.repository.ts:170-190` | `listByUserId` (exportação) limita sem `orderBy`, então, se truncar, os itens exportados são arbitrários. É o mesmo desenho de `purchaseRepository.listByUserId` e evita índice extra. | Aceito. |
| 🟢 | `firestoreRules.emulator.test.ts:30` | A descoberta de coleções lê só `super(db, "...")`. `creditEntry` entra; `creditBalance` não, porque o nome vive numa constante. A negação geral `match /{document=**}` cobre as duas, e a sonda da coleção aleatória prova a regra geral. | Sem ação. |
| ✅ | `credit.repository.ts:100-125` | Débito lê o saldo dentro da transação e recusa abaixo do custo; saldo e lançamento gravados juntos em `stageEntry`. | OK |
| ✅ | `credit.repository.ts:128-160` | Devolução idempotente: `reversedAt` lido na transação, lançamento `reversal_<id>` com `tx.create`; uma segunda chamada vira `skipped`. Todas as leituras vêm antes das escritas. | OK |
| ✅ | `entities/route.ts:103-126` | Ordem: validação, guard de plano, débito, teto do plano dentro da transação de criação. Teto recusado devolve `null`, `chargeCredits` estorna o débito e a rota responde 403 `PLAN_LIMIT_REACHED`. Saldo insuficiente responde 402 antes de contar. Bate com a pergunta 4 do plano. | OK |
| ✅ | `purchase.repository.ts:107-179`, `purchase-state.ts:186-207` | Crédito só na transição para `paid` a partir de um estado não pago; `decidePurchaseWrite` derruba o `paid` repetido antes de `creditDeltaOf`, então webhook e `confirm` não somam duas vezes. O id do lançamento (`purchase_<sessão>`) com `tx.create` é uma segunda trava. `failed` e `refunded` são terminais: nada credita de novo. | OK |
| ✅ | `purchase-state.ts:199-204`, `webhooks/payments/route.ts:40` | Estorno total de `paid` tira o valor congelado na compra (`row.credits`) e pode deixar saldo negativo. Estorno antes do pagamento (marcador) não credita. Estorno parcial é ignorado pelo webhook, como já era. | OK |
| ✅ | `billing-state.ts:143-188` | `credits` inválido (zero, negativo, `1e2`, `007`, acima de 1 000 000) esconde o produto do catálogo e faz `findOneTimePrice` responder 404, em vez de vendê-lo como produto comum com acesso vitalício. | OK |
| ✅ | `purchase-state.ts:166-172`, `payments/purchases/route.ts:91-101` | Pacote fica fora de `productIds`, então pode ser comprado de novo. A recusa `PAYMENTS_PURCHASE_ALREADY_OWNED` dos produtos comuns continua igual, porque o filtro olha o `credits` gravado na compra, que vem da metadata da sessão criada pelo servidor. O cliente só manda `priceId`. | OK |
| ✅ | `payments/credits/route.ts`, `credits/entries/route.ts` | `requireCommonPanelApi`, escopo em `ctx.subjectProfile.id`, nenhum id vindo do cliente. Sob personificação o admin lê o sujeito, e o guard em modo leitura recusa `POST /entities` e `POST /payments/purchases` antes de qualquer débito. | OK |
| ✅ | `account-export.ts:159-207`, `account-erasure.ts:244-249` | Exportação inclui saldo e extrato quando há algo; expurgo apaga extrato e saldo antes do perfil. `ROPA.md` atualizado. | OK |
| ✅ | `firestore.indexes.json:3-10` | Índice `creditEntry (userId ASC, createdAt DESC)` atende o `paginate` do `BaseRepository`; sem ele a rota responde 503 `PAGINATION_INDEX_MISSING`. | OK |
| ✅ | SDK, i18n | Ações seguem o padrão da classe e o erro propaga cru. `CREDITS_INSUFFICIENT` está nos três idiomas de `apiErrors`; nenhuma string solta no JSX. | OK |

Segurança (`security-audit`, modo de orientação, só leitura do diff): não achei caminho em que um principal ganhe
crédito sem pagar ou gaste o crédito de outra pessoa. Crédito nasce só na transação de `applyTransition`, a partir da
metadata gravada pelo servidor na sessão da Stripe; débito e leitura usam o perfil do guard. O risco que sobra é
operacional: quem edita a metadata do produto no Dashboard define quantos créditos o pacote vale, com teto de
1 000 000.

`web-design-guidelines` em `AccountCreditsSection.tsx` e `BillingProductCard.tsx`: números por `Intl.NumberFormat` e
`tabular-nums`, data por `useFormatDisplayDateTime`, `aria-live` no saldo, texto junto da cor no saldo negativo,
`break-words` no número grande. Nada a corrigir. `sloplint --scope component` repete o resultado do handoff (1 FAIL
26a e 2 REFLEX 26b), e a dispensa vale: o único controle é o `Button` do design system.

Spec: o corte entregue bate com o plano e com `specs/features/usage-credits.md`; não encontrei divergência.

## Correções aplicadas

- `apps/api/(shared)/lib/credits.ts`: `creditChargeOf` só devolve cobrança para inteiro maior que zero; no `catch`
  de `chargeCredits`, a devolução que falha é registrada com `logEvent` e o erro original da ação é relançado.

## Raio de impacto

- `OneTimeProductDTO.credits` é obrigatório: `toOneTimeProductDTO`, `BillingProductCard`, `AccountPurchasesSection`,
  `AccountCreditsSection` e fixtures. A `apps/web` não usa o tipo.
- `PurchaseRecord.credits`: `toPurchaseRecord`, `markRefunded` e testes que montam o record à mão.
- `HTTP_STATUS.PAYMENT_REQUIRED` em `@repo/shared`: adição pura.
- `POST /entities` passa a poder responder 402 quando a cobrança está ligada e `ENTITY_CREDIT_COST` é válida. Sem a
  env, o comportamento é o anterior.

## Verificar no `/test`

1. Débito concorrente: duas `POST /entities` em paralelo com saldo para uma. Esperado: uma 201, uma 402, saldo 0 e um
   lançamento `debit`. Repro: `ENTITY_CREDIT_COST=5`, cobrança ligada, `creditBalance/{perfil}.balance=5` gravado no
   emulador, dois `curl` em paralelo.
2. Teto do plano com saldo: `ENTITY_FREE_LIMIT=0`, saldo 10, criar `entity`. Esperado: 403 `PLAN_LIMIT_REACHED`, saldo
   10, extrato com `debit` e `reversal`.
3. Saldo 0 com teto atingido: esperado 402 (o saldo é conferido antes do teto). Confirmar se o toast faz sentido para
   quem compraria créditos e continuaria barrado pelo teto.
4. Crédito idempotente: o mesmo `checkout.session.completed` pago reenviado (`stripe events resend`) e a volta pelo
   `confirm` somam uma vez. Sem conta Stripe, fica 🔒; o emulador do handoff já cobre a corrida no repositório.
5. Estorno total depois de gastar: saldo negativo em vermelho com o aviso, nos três idiomas.
6. Compra repetida do mesmo pacote: o botão continua "Comprar créditos" e a API não responde 409.
7. Duplo checkout: com a seção de créditos e a de compras visíveis, clicar em dois produtos em menos de 1 s. Medir se
   abre uma segunda sessão.
8. Modo degradado: sem Stripe e sem `ENTITY_CREDIT_COST`, a aba de cobrança mostra o placeholder e a criação de
   `entity` responde 201.
9. Personificação: saldo e extrato do sujeito visíveis, botão de compra desabilitado, `POST /entities` recusado.
10. Exportação com `credits` e exclusão apagando `creditBalance` e `creditEntry`.
11. Layout: extrato de quatro colunas em 390 px rola na horizontal sem quebrar a página; claro e escuro.

## Lacunas de teste

- Hooks `useFindCreditBalance`/`useListCreditEntries` sem teste próprio: continua aberta.
- `accountBillingPanel.test.tsx` não prova que a seção de créditos recebe o mesmo `disabled`: continua aberta.
- `purchaseRepository.test.ts` não cobre o lançamento de crédito: continua aberta, coberta pelo emulador.
- Nova: `creditChargeOf` com custo 0, negativo e fracionado, e `chargeCredits` com devolução que falha (erro original
  preservado e `credit-reversal-failed` no log). As duas correções desta revisão estão sem teste.

## Decisões em aberto

1. Nome da branch fora do padrão (`guilhermebittelbrunn/spec-passive-income-systems`). A rodada proibiu criar ou
   trocar branch. Recomendação: antes do primeiro commit da rodada, criar a partir dela uma branch com nome válido,
   por exemplo `feat/passive-income-systems` (vários apps, sem `project`), e commitar lá.
2. Arquivos de `plan-usage-limits` que já carregam código desta feature: `apps/api/app/(routes)/entities/route.ts`,
   `apps/api/__tests__/entitiesRoutePlanLimit.test.ts` e o mock de `credit.repository` em
   `entitiesRouteImpersonation`, `entitiesRouteList`, `entitiesRoutePlanGate` e `entityPhotoReference`.
   Recomendação: tirar `entities/route.ts` e `entitiesRoutePlanLimit.test.ts` do commit 4 de `plan-usage-limits` e
   levá-los ao commit 6 abaixo, junto com os mocks. O commit 4 fica só com o restore. A alternativa é `git add -p`
   com edição de hunk (`e`) no `route.ts`, que é frágil porque o hunk do teto e o do débito são o mesmo bloco.
3. Débito × teto quando as duas recusas coincidem: hoje responde 402, e comprar créditos não desbloqueia. Mantida a
   decisão do plano (pergunta 4); reavaliar se o `/test` achar a mensagem enganosa.

## Gates estáticos

| Gate | Resultado |
|------|-----------|
| `pnpm check` | `Checked 1470 files`, sem erro |
| `pnpm --filter api typecheck` | 0 erros (único workspace que a correção tocou) |
| typecheck de `@repo/sdk`, `app`, `web`, `@repo/internationalization` | não remedido; handoff: 0 erros, e a revisão não tocou esses escopos |
| Paridade i18n | não remedida; handoff: 74/74, e a revisão não tocou i18n |

## Plano de commits

`-p` marca arquivo com hunks de outra feature da rodada (stage só os hunks de créditos). Ordem válida depois dos
commits de `plan-usage-limits`, `conversion-funnel-metrics` e `lifecycle-emails`.

1. `feat(sdk): add credit balance and ledger contract`
   `packages/sdk/src/types/payments/credits.ts`, `packages/sdk/src/types/payments/index.ts` (-p, linha `credits`),
   `packages/sdk/src/types/payments/purchase.ts`, `packages/sdk/src/types/account/account.ts` (-p, import e campo
   `credits`), `packages/sdk/src/actions/payments/action.ts` (-p, imports e as duas ações de crédito)
2. `feat(shared): add payment required http status`
   `packages/shared/utils/helpers/httpStatus.ts`
3. `feat(api): add credit ledger with atomic debit and reversal`
   `apps/api/(shared)/mappers/credit-entry.mapper.ts`, `apps/api/(shared)/repositories/credit.repository.ts`,
   `apps/api/(shared)/lib/credits.ts`, `firestore.indexes.json`, `apps/api/__tests__/credits.test.ts`,
   `apps/api/__tests__/creditTransactions.emulator.test.ts`
4. `feat(api): grant and refund credit packs in the purchase transaction`
   `apps/api/(shared)/lib/billing-state.ts`, `apps/api/(shared)/lib/billing.ts`,
   `apps/api/(shared)/lib/purchase-state.ts`, `apps/api/(shared)/repositories/purchase.repository.ts` (-p, sem
   `countPaidBetween`), `apps/api/app/(routes)/payments/purchases/route.ts`, `apps/api/__tests__/purchaseState.test.ts`
   (-p), `apps/api/__tests__/paymentsProductsRoute.test.ts`, `apps/api/__tests__/paymentsPurchasesRoute.test.ts`,
   `apps/api/__tests__/purchaseTransactions.emulator.test.ts` (-p), `apps/api/__tests__/purchaseRepository.test.ts`,
   `apps/api/__tests__/billingSync.test.ts`, `apps/api/__tests__/paymentsWebhookRoute.test.ts`
5. `feat(api): expose credit balance and statement`
   `apps/api/app/(routes)/payments/credits/route.ts`, `apps/api/app/(routes)/payments/credits/entries/route.ts`,
   `apps/api/__tests__/paymentsCreditsRoute.test.ts`
6. `feat(api): charge credits on entity create`
   `apps/api/app/(routes)/entities/route.ts` (ver decisão 2), `apps/api/(shared)/lib/entity-plan.ts` (-p,
   `entityCreditCost`), `apps/api/env.ts` (-p, `ENTITY_CREDIT_COST`), `apps/api/.env.example` (-p, bloco
   `ENTITY_CREDIT_COST`), `apps/api/__tests__/entitiesRouteCredits.test.ts`,
   `apps/api/__tests__/entitiesRoutePlanLimit.test.ts` (ver decisão 2),
   `apps/api/__tests__/entitiesRouteImpersonation.test.ts`, `apps/api/__tests__/entitiesRouteList.test.ts`,
   `apps/api/__tests__/entitiesRoutePlanGate.test.ts`, `apps/api/__tests__/entityPhotoReference.test.ts`
7. `feat(api): include credits in account export and erasure`
   `apps/api/(shared)/lib/account-export.ts`, `apps/api/(shared)/lib/account-erasure.ts` (-p com `e`: o hunk do
   passo `profile` tem o token de descadastro de `lifecycle-emails`), `apps/api/__tests__/accountExportRoute.test.ts`
   (-p), `apps/api/__tests__/accountErasure.test.ts` (-p)
8. `feat(app): fetch credit balance and statement`
   `apps/app/shared/lib/queryKeys.ts` (-p, `credits` e `creditEntries`), `apps/app/shared/lib/pagination.ts`,
   `.../account/(hooks)/useFindCreditBalance.tsx`, `.../account/(hooks)/useListCreditEntries.tsx`,
   `.../account/(hooks)/usePurchaseConfirmation.tsx`, `.../account/(hooks)/useConfirmCheckoutSession.tsx` (-p, só a
   invalidação de `credits`), `.../entities/(hooks)/useEntityCrud.tsx` (-p com `e`: a invalidação de `credits` está
   no mesmo hunk de `entities.usage`), `apps/app/__tests__/purchaseHooks.test.tsx` (-p)
9. `feat(app): show credits section in the billing tab`
   `.../account/(components)/AccountCreditsSection.tsx`, `.../account/(components)/BillingProductCard.tsx`,
   `.../account/(components)/AccountPurchasesSection.tsx` (-p, filtro `credits === null`),
   `.../account/(components)/AccountBillingPanel.tsx` (-p, import e `<AccountCreditsSection>`),
   `apps/app/__tests__/accountCreditsSection.test.tsx`, `apps/app/__tests__/accountPurchasesSection.test.tsx` (-p),
   `apps/app/__tests__/accountBillingPanel.test.tsx` (-p)
10. `feat(internationalization): add credits copy and CREDITS_INSUFFICIENT`
    `packages/internationalization/translations/apps/app/pages/common/account.ts` (-p, bloco `billing.credits`),
    `packages/internationalization/translations/packages/shared/utils.ts` (-p, `CREDITS_INSUFFICIENT`)
11. `docs: document usage credits in PAYMENTS, PRE-PRODUCTION and ROPA`
    `docs/PAYMENTS.md` (-p), `docs/PRE-PRODUCTION.md` (-p, item 24), `docs/ROPA.md` (-p, registro 3)
12. `docs(features): usage-credits`
    `docs/features/usage-credits/` (varrido: sem senha, token, chave ou e-mail real)

`.../account/` = `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/`; `.../entities/` idem.
`specs/features/usage-credits.md` fica para o `/spec --close`.

Título de PR sugerido: `feat: usage credits`.

## Rodada 2

O `/test` reprovou dois critérios de UI (`test/report.md`, itens 1 e 2). Os dois foram corrigidos na raiz, no painel
de cobrança.

### 1. Duas sessões de checkout com cliques em seções diferentes

Causa: `AccountCreditsSection` e `AccountPurchasesSection` chamam `usePaymentsMutations()` cada uma, e cada
`useMutation` guarda o próprio estado. O clique em "Comprar créditos" travava só os botões de pacote; o "Comprar" da
compra avulsa continuava habilitado, e um segundo clique 300 ms depois abria outra sessão. O mesmo valia entre uma
compra e "Assinar".

Correção: o `purchaseMutation` ganhou `mutationKey: ["payments", "purchase"]`, e o hook novo
`useIsPurchaseRedirecting()` (`usePaymentsMutations.tsx`) lê o cache de mutations do React Query e devolve `true`
enquanto qualquer compra está `pending` ou `success`, venha da seção que vier. O `AccountBillingPanel` soma esse valor
a `actionsDisabled`, que já ia para as duas seções e para os planos. O estado passa a ter uma fonte só, sem mudar as
props das seções. Compra recusada vai para `error` e destrava. Considerei subir o `purchaseMutation` para o painel e
passar `onBuy` às seções, mas isso mudava a interface das duas e uns vinte `render` dos testes delas para o mesmo
efeito.

### 2. Seção de créditos some quando o catálogo de planos falha

Causa: `PurchasesSlot` só montava as seções com `catalog?.enabled === true`. Com `/payments/plans` em erro, saldo e
extrato sumiam, embora venham da API e não da Stripe, e o débito no servidor continuava valendo, então a pessoa recebia
402 sem ver o saldo.

Correção: a prop `billingEnabled` saiu de `PurchasesSlot`. Quando o painel chega ao slot, os retornos anteriores já
garantem que a cobrança está ligada ou que o catálogo falhou; com a cobrança desligada continua o placeholder de
antes, sem as seções. Um comentário curto no JSX registra o motivo.

### Testes

- `accountBillingPanel.test.tsx`: créditos e compras recebem o mesmo `disabled`; uma compra a caminho da Stripe trava
  as duas seções e os botões "Assinar"; com o catálogo de planos em erro as duas seções continuam montadas; com a
  cobrança desligada nenhuma das duas monta.
- `usePaymentsMutations.test.tsx`: compra iniciada por uma instância do hook põe `useIsPurchaseRedirecting` em `true`
  para todas, e continua `true` depois da navegação; compra recusada destrava.

### Copy do 402 com o teto também atingido

Não mudei. Trocar a mensagem pede saber, antes do débito, se o teto também bloqueia, e isso é a contagem extra fora
da transação que a pergunta 4 do plano recusou. Fica como sugestão para um fork.

### Gates da rodada 2

| Gate | Resultado |
|------|-----------|
| `pnpm check` | `Checked 1471 files`, sem erro |
| `pnpm --filter app typecheck` | 0 erros |
| `vitest run` em `usePaymentsMutations`, `accountBillingPanel`, `accountCreditsSection`, `accountPurchasesSection` | 4 arquivos, 104 testes passam |
| `vitest run` em `purchaseHooks`, `billingInsightsSection`, `accountTabs` | 51 testes passam |

### Repro para o `/test`

1. Duplo clique entre seções: catálogo com um pacote e um produto avulso, clicar em "Comprar créditos" e, 300 ms
   depois, em "Comprar" e em "Assinar". Esperado: um único `POST /payments/purchases`, nenhum `POST` de checkout, e os
   botões das duas seções e dos planos desabilitados até a navegação.
2. Compra recusada (por exemplo, o produto arquivado entre a listagem e o clique): toast de erro e botões de volta.
3. Catálogo em erro: `/payments/plans` respondendo 5xx (proxy) com saldo diferente de 0. Esperado: aviso de falha dos
   planos e a seção "Créditos" com saldo e extrato.

### Plano de commits

Os arquivos novos da rodada entram nos commits já propostos:

- commit 8: `.../account/(hooks)/usePaymentsMutations.tsx` (-p, só `PURCHASE_MUTATION_KEY`, `mutationKey` e
  `useIsPurchaseRedirecting`) e `apps/app/__tests__/usePaymentsMutations.test.tsx` (-p, só o bloco
  `useIsPurchaseRedirecting` e o import);
- commit 9: os hunks novos de `AccountBillingPanel.tsx` e `accountBillingPanel.test.tsx`, ambos `-p`.

Commits realizados: _(preenchido pelo orquestrador)_
