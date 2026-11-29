# Revisão: confirmar a assinatura na volta do checkout

Rodada autônoma do `/cycle` de 2026-11-29. Revisão por leitura de código e gates estáticos; nada foi
executado no browser nem contra a Stripe.

## Branch

- Nome: `feat/checkout-return-sync`, criada com `git switch -c` a partir de
  `guilhermebittelbrunn/spec-backlog-discovery`, preservando o working tree.
- A branch de origem não seguia o padrão, não tinha upstream nem commit à frente de `origin/main`.
  Criei a nova em vez de renomear, para não mexer na branch de descoberta.
- O diff toca vários apps (`api`, `app`) e pacotes, então o `project` fica omitido (`feat/<title>`).
- Regex de nome de branch do `/review`: `branch OK: feat/checkout-return-sync`.
- `git diff --cached --stat` vazio no momento da revisão.

## Achados

| Sev. | Onde | Problema | Ação |
|------|------|----------|------|
| 🔴 | `apps/app/.../account/(hooks)/useConfirmCheckoutSession.tsx:31` | Achado pelo `/test` (rodada 1 do vai e volta). A página `/account` faz prefetch de `account.me` no servidor e hidrata o cache, então no primeiro render `accountLoaded` já é verdadeiro e a mutation sai antes de o SDK ter o bearer. Resultado: `401 AUTH_INVALID_TOKEN` em 3 de 11 cargas, e o `useRef` marca o id antes do envio, então a chamada não se repete. Confirmei lendo o código: as queries passam por `useAuthorizedQuery` (`apps/app/shared/hooks/useAuthorizedQuery.ts:29`), que espera `sdkAuthorized`; a mutation não esperava. A seção de compras tinha o mesmo defeito por outro caminho: com a query desligada, o `isLoading` do React Query 5 é falso e a lista vem vazia, então `awaitingPurchase && !purchases.isLoading` saía verdadeiro antes do token. | Corrigido na raiz: o hook lê `sdkAuthorized` de `usePanelState` e só dispara com ele verdadeiro, no mesmo padrão de `useAuthorizedQuery`. As duas telas herdam. Teste novo em `apps/app/__tests__/useConfirmCheckoutSession.test.tsx`, que falhou sem a correção ("expected not to be called, but actually been called 1 times") e passa com ela. |
| 🟡 | `apps/app/.../account/(components)/AccountBillingPanel.tsx:443` | Com `account` ainda `undefined` (a aba monta antes de `GET /account` responder), `awaitingConfirmation` sai verdadeiro mesmo para quem já tem assinatura ativa. Quem recarrega a página com `?checkout=success&session_id=…` depois do webhook dispararia um `POST /payments/checkout/confirm` e um `checkout.sessions.retrieve` sem necessidade. É o mesmo caso que o handoff resolveu na seção de compras (desvio 3), mas que ficou aberto na aba. | Corrigido: a confirmação só liga com a conta carregada (`accountLoaded`). Teste novo em `apps/app/__tests__/accountBillingPanel.test.tsx:583`. |
| 🟢 | `apps/api/(shared)/lib/billing-sync.ts` (`syncCheckoutSession`) + `checkout-payment-state.ts` (`decideCheckoutPaymentWrite`) | O `checkoutPayment` pendente gravado pela confirmação leva o carimbo do instante da chamada. Contra outra sessão já gravada, a regra compara só o tempo, então confirmar uma sessão antiga ainda `unpaid` sobrescreveria o estado de uma sessão mais nova. Na prática só acontece com o id antigo colado à mão depois do TTL de 7 dias, já que o checkout recusa com 409 enquanto há pendência. | Sem ação. Registrado para o `/test` não tratar como regressão se aparecer. |
| 🟢 | `docs/PAYMENTS.md`, seção "Confirmação na volta do checkout", item "Carimbo de tempo" | Diz que um evento já gravado da assinatura "vence". Com carimbo igual (`created` do webhook no mesmo segundo de `subscription.created`), a regra de ordem aplica a confirmação por cima. O estado que entra vem do `retrieve`, então é tão novo quanto o gravado. | Sem ação: o efeito descrito (nada regride) se mantém. |
| ✅ | `apps/api/app/(routes)/webhooks/payments/route.ts` → `billing-sync.ts` | Extração fiel: mesmas chaves de notificação (`event.id` via `webhookOrigin`), mesmo `onceKey` (`stripe_<eventId>_<ação>`), mesmos nomes de log (`webhook-*-reconciled`, `webhook-profile-not-found`, `webhook-purchase-unrecognized`), mesma ordem de chamadas. Em recursos, o perfil continua sendo procurado antes de ler as chaves na Stripe. | Nenhuma. |
| ✅ | `apps/api/(shared)/repositories/user.repository.ts:113` | `applySubscriptionState` devolve `previous` lido dentro da transação; aviso e trilha saem dele. Webhook e confirmação aplicando juntos deixam uma `subscription.activate`. Único chamador é `reconcileSubscription`. | Nenhuma. |
| ✅ | `apps/api/app/(routes)/payments/checkout/confirm/route.ts` | `requireCommonPanelApi`; 503 `PAYMENTS_NOT_CONFIGURED` antes de ler o corpo; Zod com `cs_` e 255 caracteres; dono conferido no servidor por `stripeCustomerId`; sessão inexistente, de outro customer, perfil sem customer e modo `setup` recebem o mesmo 404; erro de Stripe ou Firestore vira 503 `PAYMENTS_PROVIDER_UNAVAILABLE` com log, sem 500. A resposta só expõe `mode`, `sessionStatus` e `paymentStatus` ao dono. | Nenhuma. |
| ✅ | `apps/api/app/(guards)/common-panel.ts:142` | Personificação: `POST` passa por `assertReadOnlyWhileImpersonating` e recebe 403 `AUTH_REQUEST_IMPERSONATION_READ_ONLY` antes de chegar à rota. O app também não chama (`canConfirm`). | Nenhuma. |
| ✅ | `account/(hooks)/useConfirmCheckoutSession.tsx` | Uma chamada por id via `useRef`, que sobrevive ao duplo efeito do StrictMode. Falha silenciosa: o `Client` do SDK só intercepta 401, não há toast global. `onSettled` relê conta e compras. A aba (`checkout=`) e a seção de compras (`purchase=`) nunca ligam para a mesma URL. | Nenhuma. |
| ✅ | `packages/internationalization/translations/packages/shared/utils.ts` | `PAYMENTS_CHECKOUT_SESSION_NOT_FOUND` nos 3 idiomas. | Nenhuma. |
| ✅ | `docs/PAYMENTS.md` | Tabela de peças, modo degradado, diagrama, campos do perfil e seção nova batem com o código lido (chave de trilha `stripe_checkout-return_<sessionId>_<ação>`, `eventType=checkout.return`, o que fica só no webhook, código do 403). | Nenhuma. |
| 👁 | `apps/api/(shared)/lib/billing-sync.ts` | O arquivo novo junta a extração do webhook com as funções exclusivas da confirmação (`syncCheckoutSession`, `isSessionOwnedBy`, `isSyncableCheckoutMode`). Separar o commit de refactor do de feature exigiria staging por hunk. | Plano abaixo põe o arquivo inteiro no commit de refactor; as três funções ficam sem consumidor por um commit. |

## Correções aplicadas

- `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountBillingPanel.tsx`:
  `useCheckoutReturn` ganhou o parâmetro `accountLoaded` e a confirmação passa a exigir
  `awaiting && accountLoaded && canConfirm`. O parâmetro separado, em vez de `&&` no corpo do componente,
  mantém `AccountBillingPanel` dentro do limite de complexidade cognitiva do Biome (a primeira tentativa deu
  16 para máximo de 15).
- `apps/app/__tests__/accountBillingPanel.test.tsx`: caso novo "com a conta ainda carregando, espera para
  pedir a confirmação".
- `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/useConfirmCheckoutSession.tsx`
  (depois do `/test`): o efeito exige `enabled && sdkAuthorized && sessionId` e tem `sdkAuthorized` nas
  dependências. O id só é marcado como confirmado quando a chamada sai com o token.
- `apps/app/__tests__/useConfirmCheckoutSession.test.tsx`: mock de `usePanelState` (mesmo formato de
  `planGateAccountRefresh.test.tsx`) e caso novo "espera o token do SDK e chama uma vez quando ele chega":
  com `sdkAuthorized` falso e um tick de espera, nenhuma chamada; ao virar verdadeiro, uma chamada só.

A correção do 🟡 (`accountLoaded`) não protegia contra o 🔴: o cache hidratado pelo servidor já deixa a
conta carregada no primeiro render.

## Raio de impacto

- SDK: `apiClient.payments.confirmCheckout` e os tipos `ConfirmCheckoutRequest`/`CheckoutConfirmationDTO`
  são só acréscimo. Consumidor único: `useConfirmCheckoutSession`.
- `userRepository.applySubscriptionState` mudou o retorno para `{ result, previous }`. Único chamador de
  produção: `reconcileSubscription` em `billing-sync.ts`.
- `AccountPurchasesSection` ganhou a prop obrigatória `canConfirm`; único lugar que monta é o
  `PurchasesSlot`.
- `success_url` da assinatura agora termina em `&session_id={CHECKOUT_SESSION_ID}`. `cancel_url` e portal
  não mudaram.
- Comportamento do webhook: aviso e trilha agora comparam com o valor lido na transação, não com o perfil
  lido antes dela. É a mudança pretendida para a corrida; fora da corrida os dois valores coincidem.

## Verificar no `/test`

1. **Corrida webhook × confirmação (maior risco).** Assinar com `4242 4242 4242 4242` com
   `pnpm --filter api dev:with-stripe` e voltar do checkout. Esperado: uma linha `subscription.activate`
   na trilha de auditoria, com `onceKey` da volta ou do webhook, nunca as duas. Os unitários provam a regra
   com mock; a serialização real das transações do Firestore não foi exercitada.
2. **Sem listener.** Mesmo fluxo com `pnpm --filter api dev` (sem `stripe listen`). Esperado: plano ativo na
   primeira leitura depois da volta; faturas e contadores do resumo do admin vazios.
3. **Compra avulsa sem listener.** Comprar um produto avulso. Esperado: compra `paid` na lista e produto
   bloqueado para recompra.
4. **Recarregar com assinatura já ativa** (correção desta revisão). Depois do passo 2, recarregar
   `/pt-br/account?tab=billing&checkout=success&session_id=<cs_ real>`. Esperado: nenhum
   `POST /payments/checkout/confirm` no network.
5. **Uma chamada por volta em dev com StrictMode.** No passo 2, contar os `POST /payments/checkout/confirm`
   no network. Esperado: um.
6. **Dono da sessão (F4).** `curl` em `POST /payments/checkout/confirm` com `cs_` inventado e com a sessão
   de outra conta de QA. Esperado: 404 `PAYMENTS_CHECKOUT_SESSION_NOT_FOUND` igual nos dois.
7. **Personificação (F5).** Admin personificando abre `?tab=billing&checkout=success&session_id=cs_x`.
   Esperado: nenhuma chamada de confirmação. `curl` direto com os headers de personificação: 403
   `AUTH_REQUEST_IMPERSONATION_READ_ONLY`.
8. **Modo degradado.** API sem `STRIPE_SECRET_KEY`, abrir `/pt-br/account?tab=billing&checkout=success&session_id=cs_x`.
   Esperado: placeholder "Cobrança em breve", no máximo um 503 `PAYMENTS_NOT_CONFIGURED` no network, nenhum
   toast.
9. **Formato real da sessão.** Nos passos 2 e 3, conferir que `session.subscription` chega expandido e que
   `entitlements` só é gravado quando a Stripe devolve ao menos um recurso.
10. Temas, viewport e idiomas da aba depois do passo 2: nenhum texto novo na UI, só a ordem dos estados.
11. **Confirmação sem token (o 🔴 da rodada 1).** Repetir a medição do relatório: N cargas (pelo menos 11)
    de `/pt-br/account?tab=billing&checkout=success&session_id=cs_…` com o network aberto. Esperado: 0
    `POST /payments/checkout/confirm` sem `Authorization` e nenhum 401; exatamente 1 POST por carga.
12. **Mesma medição na volta da compra avulsa.** N cargas de
    `/pt-br/account?tab=billing&purchase=success&session_id=cs_…`. Esperado: 0 POST sem `Authorization` e no
    máximo 1 POST por carga. A seção espera `!purchases.isLoading`; a leitura do código indica que, quando
    o token chega, a query da lista já sai como carregando no mesmo render (resultado otimista do React
    Query), mas isso só a medição confirma.

## Lacunas de teste

- Serialização das transações do Firestore entre webhook e confirmação, sem teste de emulador: continua
  aberta (item 1 acima).
- Formato real da sessão com `expand: ["subscription"]`, só com objetos montados à mão: continua aberta
  (item 9 acima).
- Aba com a conta carregando: fechada nesta revisão (`accountBillingPanel.test.tsx:583`).
- Confirmação antes do token do SDK: fechada no nível do hook (`useConfirmCheckoutSession.test.tsx`). A
  ordem real entre hidratação e chegada do token só a medição do item 11 prova.
- Seção de compras com a lista desligada antes do token: o teste do componente mocka o hook e não cobre a
  interação com `useListPurchases`. Aberta, coberta pelo item 12.

## Decisões em aberto

- **Arquivos de auditoria em commit separado.** As 5 `docs/features/*/spec.md` que ganharam PR #82 e SHA
  ficam num commit `docs(features)` próprio, depois do `docs(specs)` da descoberta. `specs/BACKLOG.md` e
  `specs/reference/AUDIT.md` misturam descoberta e auditoria no mesmo arquivo e não dá para separar sem
  staging por hunk, então vão com a descoberta. Recomendação: manter assim.
- **`specs/features/checkout-return-sync.md` no commit da descoberta.** A spec nasceu na descoberta de hoje;
  commitada ali, o `/spec --close` faz o `git mv` para `docs/features/checkout-return-sync/spec.md` num
  commit rastreável. Recomendação: manter.

## Gates estáticos

| Comando | Resultado |
|---------|-----------|
| `pnpm check` | 1310 arquivos, sem erro (depois de mover a condição para `useCheckoutReturn`) |
| `pnpm turbo run typecheck --filter=api --filter=app --filter=@repo/sdk` | 3 tasks, todas `successful` |
| `pnpm turbo run typecheck --filter=app` (depois da segunda edição) | 1 task `successful` |
| `pnpm --filter @repo/internationalization test` | 7 arquivos, 67 testes passando (paridade incluída) |
| `npx vitest run __tests__/accountBillingPanel.test.tsx` (app, arquivo editado) | 55 testes passando |
| Rodada 1 do vai e volta: `npx vitest run __tests__/useConfirmCheckoutSession.test.tsx` sem a correção | 1 falha, 7 passando (o caso novo reprova) |
| Rodada 1: `pnpm check` | 1310 arquivos, sem erro |
| Rodada 1: `pnpm turbo run typecheck --filter=app` | 1 task `successful` |
| Rodada 1: `npx vitest run` em `useConfirmCheckoutSession`, `accountBillingPanel`, `accountPurchasesSection` | 3 arquivos, 82 testes passando |
| Rodada 1: `npx vitest run` em `accountTabs`, `adminAccountClient` (montam o painel) | 2 arquivos, 24 testes passando |

Não rodei a suíte inteira; os números de `api` (2452) e `app` (1627) são do handoff e o `/test` remede.

## Plano de commits

Ordem de execução. Antes do primeiro, `git diff --cached --stat` tem de sair vazio.

1. `feat(sdk): add confirmCheckout action and checkout confirmation types`
   - `packages/sdk/src/types/payments/payments.ts`
   - `packages/sdk/src/actions/payments/action.ts`
2. `refactor(api): share billing sync between payments webhook and checkout return`
   - `apps/api/(shared)/lib/billing-sync.ts`
   - `apps/api/app/(routes)/webhooks/payments/route.ts`
   - `apps/api/(shared)/repositories/user.repository.ts`
   - `apps/api/__tests__/paymentsWebhookRoute.test.ts`
   - `apps/api/__tests__/userRepositoryBilling.test.ts`
3. `feat(api): confirm checkout session when returning from Stripe`
   - `apps/api/(shared)/lib/billing.ts`
   - `apps/api/(shared)/validation/payments.schema.ts`
   - `apps/api/app/(routes)/payments/checkout/confirm/route.ts`
   - `apps/api/__tests__/billingSync.test.ts`
   - `apps/api/__tests__/paymentsCheckoutConfirmRoute.test.ts`
   - `apps/api/__tests__/paymentsCheckoutRoute.test.ts`
4. `feat(app): add hook to confirm the returned checkout session`
   - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/useConfirmCheckoutSession.tsx`
   - `apps/app/__tests__/useConfirmCheckoutSession.test.tsx`
5. `feat(app): confirm checkout on return to billing tab and purchases`
   - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountBillingPanel.tsx`
   - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountPurchasesSection.tsx`
   - `apps/app/__tests__/accountBillingPanel.test.tsx`
   - `apps/app/__tests__/accountPurchasesSection.test.tsx`
6. `feat(internationalization): add PAYMENTS_CHECKOUT_SESSION_NOT_FOUND api error`
   - `packages/internationalization/translations/packages/shared/utils.ts`
7. `docs: document checkout return confirmation in payments guide`
   - `docs/PAYMENTS.md`
8. `docs(specs): add backlog discovery of 2026-11-29`
   - `specs/features/account-activity-history.md`
   - `specs/features/checkout-return-sync.md`
   - `specs/features/checkout-trial-promotion-codes.md`
   - `specs/features/client-error-reporting.md`
   - `specs/features/core-versioning-fork-updates.md`
   - `specs/features/firebase-rules-deploy-ci.md`
   - `specs/features/firestore-data-migrations.md`
   - `specs/features/last-used-sign-in-method.md`
   - `specs/features/list-column-sorting.md`
   - `specs/features/organization-event-notifications.md`
   - `specs/features/undo-delete.md`
   - `specs/features/unsaved-changes-guard.md`
   - `specs/reference/research/admin-mfa-and-signup-abuse.md`
   - `specs/reference/research/client-errors-and-billing-sync.md`
   - `specs/reference/research/end-user-experience-gaps.md`
   - `specs/reference/research/fork-upgrades-and-data-operations.md`
   - `specs/reference/research/organization-billing-and-workspaces.md`
   - `specs/BACKLOG.md`
   - `specs/reference/AUDIT.md`
9. `docs(features): record PR #82 merge in delivered specs`
   - `docs/features/account-security-mfa/spec.md`
   - `docs/features/international-billing/spec.md`
   - `docs/features/observability-logging/spec.md`
   - `docs/features/one-time-purchase/spec.md`
   - `docs/features/social-sign-in-providers/spec.md`
10. `docs(specs): close checkout-return-sync` (gerado pelo `/spec --close` depois do `/test`)
11. `docs(features): checkout-return-sync`
    - `docs/features/checkout-return-sync/` (STATE.md, analyze/plan.md, develop/handoff.md,
      review/review.md e os artefatos do `/test`)

Varredura por segredo nos artefatos de `docs/features/checkout-return-sync/`, `specs/features/` e
`specs/reference/research/`: nenhuma senha, token, chave ou e-mail real.

Título de PR sugerido: `feat: confirm subscription on return from checkout`.

### Commits realizados

(preenchido pelo orquestrador)
