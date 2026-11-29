# Handoff: confirmar a assinatura na volta do checkout

Plano: `analyze/plan.md`. Rodada autônoma do `/cycle` de 2026-11-29. Nada foi commitado; tudo está no
working tree da branch `guilhermebittelbrunn/spec-backlog-discovery`.

## Blueprint → arquivos

| Item do plano | Arquivos |
|---------------|----------|
| §3 contrato SDK | `packages/sdk/src/types/payments/payments.ts` (`ConfirmCheckoutRequest`, `CheckoutConfirmationDTO`), `packages/sdk/src/actions/payments/action.ts` (`confirmCheckout`) |
| §10.2 `applySubscriptionState` devolve `{ result, previous }` | `apps/api/(shared)/repositories/user.repository.ts` |
| §10.3 extração do webhook | `apps/api/(shared)/lib/billing-sync.ts` (novo), `apps/api/app/(routes)/webhooks/payments/route.ts` |
| §10.4 `success_url` com `session_id` e `retrieveCheckoutSession` | `apps/api/(shared)/lib/billing.ts` |
| §4.2 schema | `apps/api/(shared)/validation/payments.schema.ts` (`confirmCheckoutSchema`, `parseConfirmCheckout`) |
| §10.1 rota | `apps/api/app/(routes)/payments/checkout/confirm/route.ts` (novo) |
| §10.5 front | `account/(hooks)/useConfirmCheckoutSession.tsx` (novo), `account/(components)/AccountBillingPanel.tsx`, `account/(components)/AccountPurchasesSection.tsx` |
| §10.6 i18n | `packages/internationalization/translations/packages/shared/utils.ts` |
| §10.7 documentação | `docs/PAYMENTS.md` (tabela de peças, modo degradado, diagrama, campos do perfil e da compra, seção nova "Confirmação na volta do checkout", teste local) |
| §7 testes | novos: `apps/api/__tests__/billingSync.test.ts`, `apps/api/__tests__/paymentsCheckoutConfirmRoute.test.ts`, `apps/app/__tests__/useConfirmCheckoutSession.test.tsx`; alterados: `paymentsWebhookRoute.test.ts`, `userRepositoryBilling.test.ts`, `paymentsCheckoutRoute.test.ts`, `accountBillingPanel.test.tsx`, `accountPurchasesSection.test.tsx` |

## Contrato e raio de impacto

- `apiClient.payments.confirmCheckout({ sessionId })` → `POST /payments/checkout/confirm`. Só acréscimo.
  Quem consome: `useConfirmCheckoutSession`.
- `userRepository.applySubscriptionState` mudou o tipo de retorno de string para
  `{ result, previous }`. O único chamador de produção é `reconcileSubscription` (agora em
  `billing-sync.ts`); `grep -rn applySubscriptionState apps packages` não acha outro.
- `AccountPurchasesSection` ganhou a prop obrigatória `canConfirm`. O único lugar que a monta é o
  `PurchasesSlot` do `AccountBillingPanel`, que passa `!isImpersonating`.
- `createCheckoutSession` agora manda `success_url` terminado em `&session_id={CHECKOUT_SESSION_ID}`. O
  `cancel_url` e o portal continuam usando `billingReturnUrl` sem id.

## Códigos de erro novos

`PAYMENTS_CHECKOUT_SESSION_NOT_FOUND` (404). Entrou em `apiErrors` nos 3 idiomas;
`pnpm --filter @repo/internationalization test` passou com 67 testes, paridade incluída.

## Desvios em relação ao plano

1. **Recursos: a função comum recebe um leitor de chaves, não a lista pronta.** O plano propunha
   `reconcileEntitlementKeys(origin, customerId, lookupKeys, requestId)`, com o webhook resolvendo as chaves
   antes de chamar. Isso inverte a ordem de hoje: com `has_more` e nenhum perfil para o customer, o webhook
   passaria a chamar `entitlements.activeEntitlements.list` na Stripe antes de descobrir que não há a quem
   gravar. A função ficou `reconcileEntitlements(origin, customerId, readLookupKeys, requestId)`: acha o
   perfil primeiro e só então chama `readLookupKeys()`. Se o leitor devolve `null`, nada é gravado. O
   webhook passa o leitor de sempre (inline ou paginado); a confirmação passa um leitor que devolve `null`
   para lista vazia. O teste existente que fixa a ordem (`calls` igual a
   `["listActiveEntitlementKeys", "applyEntitlementsState", "markProcessed"]`) passa sem alteração.
2. **`syncCheckoutSession` recebe `now: Date` (padrão `new Date()`), não `nowSeconds`.** A rota chama sem o
   argumento e o teste fixa a data. Mesmo carimbo em segundos.
3. **Na seção de compras, a confirmação espera a lista de compras carregar** (`!purchases.isLoading`).
   Sem isso, enquanto a lista carrega, `awaitingPurchase` é verdadeiro mesmo para uma compra que já está
   gravada, e o app chamaria a API à toa. O critério "não chama quando já está na lista" depende disso.
4. **`useCheckoutReturn` dentro do `AccountBillingPanel.tsx`.** As duas chamadas de hook (releitura e
   confirmação) ficaram num hook local porque a condição a mais estourava o limite de complexidade
   cognitiva do Biome (16 para máximo de 15). O comportamento é o do plano.
5. **Teste de corrida a mais no webhook.** O `ownerWith` dos testes de aviso e de trilha agora também
   configura o `previous` devolvido por `applySubscriptionState`, com o mesmo valor do perfil, então as
   asserções antigas valem como estavam. Entrou um caso novo, "compara com o valor lido na transação, não
   com o perfil lido antes dela", em que o perfil lido antes vem sem assinatura e o `previous` vem ativo:
   nenhuma ativação, nenhum aviso. Com o código antigo esse caso gravaria `subscription.activate`.

Nenhuma decisão do plano estava errada a ponto de ser revertida. Chaves de dedupe (`event.id`), `onceKey`
(`stripe_<eventId>_<ação>`) e nomes de log do webhook ficaram iguais, e os 94 testes do webhook passaram
depois de trocar só o formato do retorno mockado.

## Decisões em aberto

As 9 do plano valem como foram adotadas. Nenhuma nova.

## Validação (smoke local, não substitui o `/test`)

| Comando | Resultado |
|---------|-----------|
| `pnpm turbo run typecheck test --filter=api --filter=app --filter=@repo/sdk --filter=@repo/internationalization` | 16 tasks, todas `successful`, `EXIT=0` |
| idem, contagem da `api` | 162 arquivos, 2452 testes passando |
| idem, contagem da `app` | 178 arquivos, 1627 testes passando |
| `pnpm check` | 1310 arquivos, sem erro (depois de trocar dois números mágicos no teste da rota) |
| `npx vitest run __tests__/paymentsWebhookRoute.test.ts __tests__/userRepositoryBilling.test.ts` (api) | 124 passando, incluindo os 2 casos novos |
| `npx vitest run __tests__/billingSync.test.ts` (api) | 23 passando |
| `npx vitest run __tests__/paymentsCheckoutConfirmRoute.test.ts` (api) | 27 passando |
| `npx vitest run` nos 3 arquivos da app da feature | 80 passando |

O `secondFactorChallenge.test.tsx`, que é instável, não falhou nesta rodada. `test:emulator` não rodou:
nenhuma consulta nem regra do Firestore mudou.

Modo degradado medido por teste de rota: sem cliente da Stripe, sem o segredo do webhook, sem
`NEXT_PUBLIC_APP_URL` e em modo `simple`, `POST /payments/checkout/confirm` responde 503
`PAYMENTS_NOT_CONFIGURED` sem chamar a Stripe (4 casos em `paymentsCheckoutConfirmRoute.test.ts`). Falha da
Stripe e falha da gravação respondem 503 `PAYMENTS_PROVIDER_UNAVAILABLE` e registram
`[payments] checkout-confirm-failed` (2 casos). Nenhum caso responde 500 nos testes.

## A verificar no `/test`

- **App sobe sem Stripe e a aba mantém o placeholder.** Não subi o app. Repro: API sem `STRIPE_SECRET_KEY`,
  abrir `/pt-br/account?tab=billing&checkout=success&session_id=cs_x`. Esperado: placeholder "Cobrança em
  breve" e, no network, no máximo um `POST /payments/checkout/confirm` com 503 e nenhum toast. O hook
  dispara enquanto o catálogo carrega, porque não espera `catalog.enabled`; o 503 é silencioso.
- **F1 a F3 (sandbox da Stripe).** Assinar com `4242 4242 4242 4242` sem `stripe listen` e ver o plano
  ativo na primeira leitura; com `stripe listen`, uma linha `subscription.activate` só na trilha; compra
  avulsa paga sem listener. Nada disso foi exercitado contra a Stripe.
- **F4.** `curl` com `cs_` inventado e com sessão de outra conta de QA → 404
  `PAYMENTS_CHECKOUT_SESSION_NOT_FOUND`. Coberto com mock, não contra a API de pé.
- **F5.** Admin personificando com `?checkout=success&session_id=cs_x`: nenhuma chamada de confirmação no
  network. Coberto no teste do componente (`enabled` falso), não no browser.
- **Uma chamada por volta em dev com StrictMode.** O teste do hook com `<StrictMode>` registra uma chamada;
  confirmar no network do browser.
- Temas, viewport e idiomas da aba após F1: nenhum componente nem texto novo, só a ordem dos estados.

## Lacunas de teste conhecidas

- A serialização real das transações do Firestore entre webhook e confirmação não tem teste de emulador;
  os unitários provam que o aviso e a trilha saem do `previous` devolvido pela transação.
- O formato real da sessão devolvida pela Stripe com `expand: ["subscription"]` só é exercitado com objetos
  montados à mão.
