# Revisão: período de teste e código promocional no checkout

Rodada autônoma do `/cycle`, 2026-11-29. A revisão foi feita por leitura de código e gates estáticos. Ninguém
subiu app, abriu browser ou rodou a suíte nesta etapa.

## Branch

- Nome: `feat/checkout-trial-promotion-codes`, criada agora com `git switch -c` a partir do HEAD da
  `guilhermebittelbrunn/claude-cycle-remaining-backlog` (base `53e2732`, mesmo commit de `origin/main`). O
  working tree veio junto, sem stash.
- A branch de origem não passava no regex do padrão. Ela não tinha commit à frente de `origin/main` nem
  upstream. Preferi criar uma branch nova em vez de renomear porque a de origem é a branch do worktree do
  Orca.
- Sem prefixo de projeto porque o diff cruza `sdk`, `api`, `app` e `internationalization`.
- Regex do padrão: `branch OK: feat/checkout-trial-promotion-codes`.

## Achados

| Severidade | Local | Problema | Ação |
|------------|-------|----------|------|
| 🟢 | `apps/api/(shared)/lib/billing.ts:44-47` | O JSDoc de `isTrialEligible` dizia "a customer Stripe already billed", mas `subscriptions.list({ status: "all" })` também barra assinatura que nunca cobrou (`incomplete_expired`). O `PAYMENTS.md` já descrevia o comportamento certo. | Corrigido: o comentário agora diz "any subscription in its history, abandoned ones included". |
| 🟢 | `apps/api/(shared)/lib/billing.ts:48-65` | Perfil sem `stripeCustomerId` é elegível sem consulta à Stripe. Um cliente Stripe criado fora do fluxo e não vinculado ao perfil não é visto. | Aceito. É a regra do plano ("por perfil e por cliente Stripe"), e o `PAYMENTS.md` documenta a brecha de outra conta. |
| ✅ | `apps/api/app/(routes)/payments/checkout/route.ts:75-79` | `isTrialEligible` só roda quando `trialDaysOf` devolve um número, então sem metadado nenhuma chamada nova vai à Stripe. A chamada fica dentro do `try`, e uma falha vira `503 PAYMENTS_PROVIDER_UNAVAILABLE`. | Confirmado por leitura. |
| ✅ | `apps/api/(shared)/lib/billing.ts:304`, `:328-371` | `allow_promotion_codes` só existe em `createCheckoutSession`. `createPurchaseCheckoutSession` não tem o campo. | Confirmado por leitura e coberto por `paymentsPurchasesRoute.test.ts`. |
| ✅ | `apps/api/(shared)/lib/billing-sync.ts:379`, `apps/api/app/(routes)/webhooks/payments/route.ts:117` | Webhook e sync da volta só tratam `payment_status === "unpaid"` como pendente. Uma sessão com teste volta `no_payment_required` e segue o caminho de pagamento aprovado, com recursos gravados. | Confirmado por leitura. O comportamento real da Stripe fica para a sandbox. |
| ✅ | `apps/api/(shared)/mappers/user.mapper.ts:132` | `trialEnd` entrou em `NESTED_INSTANTS.subscription`. `withInstants` só converte a chave quando ela existe e não é nula, então snapshot antigo continua sem o campo. | Confirmado por leitura e coberto por `userMapper.test.ts`. |
| ✅ | `apps/api/env.ts:85-86` | `BILLING_PROMOTION_CODES_ENABLED` usa `|| undefined`, como a política pede para string vazia. | Confirmado por leitura. |
| ✅ | `AccountBillingPanel.tsx:155-168` | Três casos da linha: `trialing` com `trialEnd` e sem cancelamento mostra "Teste grátis até"; com cancelamento agendado, "Termina em" sobre `currentPeriodEnd`; sem `trialEnd` ou fora de `trialing`, "Renova em". Nenhum texto solto. | Confirmado por leitura. A renderização fica para o `/test`. |
| ✅ | `packages/internationalization/.../account.ts:290`, `:679`, `:1069` | `trialEndsOn` nos 3 idiomas, com o placeholder `{date}` em todos. | Confirmado por leitura. |

Nenhum 🔴 ou 🟡 encontrado. Os comentários novos no código (`TRIAL_DAYS_MAX`, `isTrialEligible`, `trialEnd` no
SDK) descrevem restrição externa ou regra de negócio e não citam artefato do fluxo.

## Correções aplicadas

- `apps/api/(shared)/lib/billing.ts`: o JSDoc de `isTrialEligible` passou a dizer que qualquer assinatura no
  histórico do cliente Stripe, inclusive abandonada, tira o teste.

## Raio de impacto

- `SubscriptionState.trialEnd?` e `SubscriptionStateDTO.trialEnd?` são opcionais. Consumidores:
  `toSubscriptionState`, `applySubscriptionState` (webhook e `billing-sync.ts`) na `apps/api` e
  `AccountBillingPanel` na `apps/app`. A `apps/web` não usa o tipo. O typecheck do `/develop` passou nos três.
- Os testes que comparavam o snapshot por igualdade (`paymentsWebhookRoute`, `billingSync`, `billingState`)
  ganharam `trialEnd: null`. Isso acompanha o campo novo e não afrouxa a asserção.
- Nenhum `error.code` novo e nenhuma action nova no SDK.

## Verificar no `/test`

1. Linha do card nas três variantes, em 3 idiomas, light, dark e 390 px. Repro: no emulador, gravar em
   `users/<id>.subscription` `status: "trialing"`, `trialEnd` (Timestamp) e `cancelAtPeriodEnd: false` e abrir
   `/account?tab=billing`. Esperado: "Teste grátis até <data de trialEnd>". Repetir com `cancelAtPeriodEnd:
   true` (esperado "Termina em <currentPeriodEnd>") e sem `trialEnd` (esperado "Renova em"). Conferir a quebra
   de linha com a data longa do espanhol.
2. `trialEnd` gravado como Timestamp chega ISO ao app. Repro: o mesmo perfil do item 1, `GET /account` pela
   rede, com `subscription.trialEnd` como string ISO.
3. Caminho degradado sem Stripe: `STRIPE_SECRET_KEY=""`, aba com placeholder e `POST /payments/checkout` em
   `503 PAYMENTS_NOT_CONFIGURED`.
4. Elegibilidade e parâmetros da sessão: as asserções dependem de mock de `subscriptions.list` e de
   `checkout.sessions.create`. Os testes de rota cobrem os casos (`paymentsCheckoutRoute.test.ts`, blocos
   "período de teste" e "código promocional"). Rodar esses blocos e confirmar que passam.
5. 🔒 Sandbox (fica bloqueado sem credencial): preço com `trial_period_days=14` e conta nova, Checkout anuncia o
   teste e a assinatura nasce `trialing`. Cancelar, esperar `customer.subscription.deleted` e assinar de novo
   cobra no primeiro dia. Com `BILLING_PROMOTION_CODES_ENABLED="true"`, o campo aparece e a fatura mostra o
   desconto. Preço com `730` não é recusado. Observar se Boleto e Pix somem do Checkout com teste.

## Lacunas de teste

- `""` virando `undefined` em `env.ts` para a variável nova: continua aberta. O teste de rota faz mock de
  `@/env`. O risco é baixo porque o código copia `BILLING_AUTOMATIC_TAX_ENABLED`.
- Comportamento real da Stripe com `trial_period_days` e `allow_promotion_codes`: continua aberta e depende
  da sandbox.
- Fatura de valor `0` contada como contratação no resumo do admin: fora de escopo. O webhook não mudou, e o
  efeito está documentado no `PAYMENTS.md`.

## Decisões em aberto

- Nenhuma de código. A branch foi decidida aqui (ver "Branch").

## Gates

| Gate | Resultado |
|------|-----------|
| `pnpm check` (depois da correção) | `Checked 1310 files in 637ms. No fixes applied.` |
| `pnpm --filter api typecheck` (depois da correção) | saída limpa |
| `app`, `web`, `sdk` typecheck e paridade de i18n | não remedidos porque a correção não tocou esses escopos. Números do `/develop`: turbo 18/18; api 2491, app 1633, web 355, sdk 35, internationalization 67 (inclui paridade) |

## Varredura de segredo

`docs/features/checkout-trial-promotion-codes/`, `docs/PAYMENTS.md`, `docs/PRE-PRODUCTION.md` e os arquivos de
`specs/` do diff foram varridos por chave Stripe, senha e e-mail real. Nada encontrado. O cartão
`4242 4242 4242 4242` do roteiro de sandbox é o cartão de teste público da Stripe.

## Plano de commits

Ordem proposta. A spec `specs/features/checkout-trial-promotion-codes.md` foi editada pela auditoria e entra
no commit 1. Depois o `/spec --close` vai movê-la para `docs/features/checkout-trial-promotion-codes/spec.md`
no commit `docs(specs): close checkout-trial-promotion-codes`.

1. `docs(specs): audit backlog against the code`: `specs/BACKLOG.md`, `specs/reference/AUDIT.md`,
   `specs/features/checkout-trial-promotion-codes.md`, `docs/features/checkout-return-sync/spec.md`
2. `feat(sdk): add trialEnd to the subscription state`: `packages/sdk/src/types/payments/payments.ts`
3. `feat(api): store the trial end in the subscription snapshot`: `apps/api/(shared)/lib/billing-state.ts`
   (inclui `trialDaysOf`), `apps/api/(shared)/mappers/user.mapper.ts`, `apps/api/__tests__/billingState.test.ts`,
   `apps/api/__tests__/userMapper.test.ts`, `apps/api/__tests__/billingSync.test.ts`,
   `apps/api/__tests__/paymentsWebhookRoute.test.ts`
4. `feat(api): offer a free trial and promotion codes in subscription checkout`:
   `apps/api/(shared)/lib/billing.ts`, `apps/api/app/(routes)/payments/checkout/route.ts`, `apps/api/env.ts`,
   `apps/api/.env.example`, `apps/api/__tests__/paymentsCheckoutRoute.test.ts`,
   `apps/api/__tests__/paymentsPurchasesRoute.test.ts`
5. `feat(app): show the trial end on the current plan card`:
   `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountBillingPanel.tsx`,
   `apps/app/__tests__/accountBillingPanel.test.tsx`
6. `feat(internationalization): add the trial end copy to the billing tab`:
   `packages/internationalization/translations/apps/app/pages/common/account.ts`
7. `docs: document free trials and promotion codes`: `docs/PAYMENTS.md`, `docs/PRE-PRODUCTION.md`
8. (depois do `/test`) `docs(specs): close checkout-trial-promotion-codes`, feito pelo `/spec --close`
9. `docs(features): checkout-trial-promotion-codes`: `docs/features/checkout-trial-promotion-codes/`

O commit 5 compila sozinho só depois do 6 (`billingCopy.trialEndsOn`). Os commits ficam em sequência na mesma
PR, então isso não quebra a branch final.

Título de PR sugerido: `feat: free trial and promotion codes in subscription checkout`.

Commits realizados: (preenchido pelo orquestrador)
