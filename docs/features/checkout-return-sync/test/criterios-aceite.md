# Critérios de Aceite (Checklist)

Feature `checkout-return-sync`: confirmar a assinatura (e a compra avulsa) na volta do checkout da Stripe,
sem depender do webhook. O status medido de cada item está em `test/report.md`. O critério "Uma chamada
autenticada por volta" falhou na primeira rodada (3 de 11 cargas sem token) e passou no reteste depois da
correção (28 chamadas em 46 cargas, todas com token).

- [ ] **A volta do checkout de assinatura leva o id da sessão**
  O `success_url` criado por `POST /payments/checkout` termina em
  `?tab=billing&checkout=success&session_id={CHECKOUT_SESSION_ID}`, com as chaves literais que a Stripe
  substitui. O `cancel_url` não muda e não leva id. A volta da compra avulsa continua igual.

- [ ] **Confirmação grava a assinatura quando o webhook não chegou**
  Com uma sessão `complete` e paga do próprio customer, `POST /payments/checkout/confirm` grava
  `user.subscription` com o estado lido da Stripe e `lastEventAt` igual a `subscription.created`. Grava
  `user.entitlements` só quando a Stripe devolve ao menos um recurso ativo; lista vazia não grava nada. A
  resposta é `200` com `mode`, `sessionStatus` e `paymentStatus`.

- [ ] **Confirmação não sobrescreve o que o webhook já gravou**
  Se o perfil já tem a assinatura gravada por um `customer.subscription.updated`, a confirmação termina em
  `skipped` e o documento não muda. Um `customer.subscription.created` que chegue depois é ignorado e um
  `updated` posterior aplica normalmente. Recursos seguem a mesma regra de "o mais novo vence".

- [ ] **Uma ativação na trilha, mesmo com webhook e confirmação simultâneos**
  `applySubscriptionState` devolve o valor anterior lido dentro da transação, e aviso e auditoria saem dele.
  Com webhook e confirmação aplicando a mesma assinatura, só um grava `subscription.activate`. A primeira
  ativação continua sem aviso no sino nos dois caminhos.

- [ ] **Webhook sem mudança de comportamento**
  Os testes de `paymentsWebhookRoute.test.ts` passam trocando só o formato do retorno mockado de
  `applySubscriptionState`. A chave de deduplicação (`event.id`), a de auditoria
  (`stripe_<eventId>_<action>`) e os nomes das linhas de log continuam os mesmos.

- [ ] **Sessão de outra pessoa é recusada sem revelar se existe**
  Um `session_id` cujo customer não é o `stripeCustomerId` de quem chama responde
  `404 PAYMENTS_CHECKOUT_SESSION_NOT_FOUND` e não grava nada. O mesmo status e o mesmo corpo valem para id
  inexistente na Stripe (`resource_missing`), perfil sem `stripeCustomerId` e sessão em modo `setup`. A
  mensagem do código existe nos 3 idiomas em `apiErrors`.

- [ ] **Corpo inválido não chega à Stripe**
  `sessionId` ausente, vazio, só com espaços, sem o prefixo `cs_` ou com mais de 255 caracteres responde
  `400 VALIDATION_FAILED`, e `checkout.sessions.retrieve` não é chamado. Exatamente 255 caracteres passa.
  Corpo que não é JSON responde 400, pela regra de `parseRequestJson`.

- [ ] **Sessão aberta ou expirada não grava nada**
  Uma sessão do próprio customer com `status` `open` ou `expired` responde `200` com o `sessionStatus`
  correspondente e não chama nenhum método de repositório.

- [ ] **Pagamento em processamento continua pendente**
  Sessão `complete` com `payment_status: unpaid` (Boleto, Pix, débito) grava `checkoutPayment` com
  `status: pending` e a assinatura `incomplete`, igual ao `checkout.session.completed`. Não lista recursos e
  nunca grava `paid` nem `failed`; a transição final e o aviso `checkoutPaymentConfirmed` ficam com o
  webhook. A aba mostra o card "Pagamento pendente".

- [ ] **Compra avulsa confirmada na volta**
  Em `?purchase=success&session_id=…`, com a compra ausente da lista já carregada, a seção chama a
  confirmação; a API grava `purchase/{sessionId}` e recalcula `purchaseAccess` pelo mesmo `applyTransition`
  do webhook. Repetir a chamada termina em `duplicate`. Sessão de compra sem metadados é ignorada como no
  webhook (`webhook-purchase-unrecognized`).

- [ ] **Autorização na borda**
  Sem credencial, a rota responde `401` antes de chamar a Stripe. Admin fora de personificação recebe
  `403 COMMON_PANEL_FORBIDDEN`. Admin personificando recebe `403 AUTH_REQUEST_IMPERSONATION_READ_ONLY`.

- [ ] **Modo degradado sem Stripe responde por código**
  Sem `STRIPE_SECRET_KEY`, sem `STRIPE_WEBHOOK_SECRET`, sem `NEXT_PUBLIC_APP_URL` ou em modo `simple`, a rota
  responde `503 PAYMENTS_NOT_CONFIGURED`. Falha da Stripe ou do Firestore durante a sincronização responde
  `503 PAYMENTS_PROVIDER_UNAVAILABLE` e registra `checkout-confirm-failed`. Nenhum caminho responde 500. Na
  UI, a aba segue com o placeholder "Cobrança em breve", com no máximo um `POST` de confirmação e nenhum
  toast.

- [ ] **Personificação não confirma**
  Com o admin personificando, o app não chama a confirmação, nem na aba (`checkout=`) nem nas compras
  (`purchase=`). A aba mostra o mesmo estado de antes.

- [ ] **Uma chamada autenticada por volta, falha silenciosa**
  O app chama a confirmação no máximo uma vez por `session_id` por carregamento de página, mesmo com
  re-render ou StrictMode, e essa chamada sai com o token de quem está logado. Erro da confirmação não mostra
  toast; a releitura de 3 s × 10 continua como rede. Com a assinatura já viva, recarregar a URL com
  `session_id` não chama a API.

- [ ] **Desenvolvimento sem `stripe listen` libera o plano (sandbox)**
  Com a API sem o listener e chaves de teste da Stripe, assinar com o cartão `4242 4242 4242 4242` e voltar
  mostra o plano ativo e "Assinatura confirmada" na primeira leitura. Compra avulsa paga aparece na lista e
  o produto fica bloqueado para recompra. Com o listener ligado, a trilha tem uma única
  `subscription.activate`.

- [ ] **Interface igual nos temas e idiomas**
  O estado da aba renderiza como antes em light, dark e mobile, em pt-br, en e es. Não há copy nem
  componente novo.

## Roteiro manual (com sandbox da Stripe)

1. API com `pnpm --filter api dev` (sem listener), app com `pnpm --filter app dev`, chaves de teste no
   `.env` da API, um preço recorrente com recurso de Entitlements e um preço avulso.
2. Conta de QA nova (`qa-checkout-return-sync@example.com`), aba Cobrança, assinar com `4242 4242 4242 4242`.
3. Na volta, abrir o network antes de a página carregar. Esperado: um `POST /payments/checkout/confirm`
   com `Authorization` presente e status 200; plano ativo e "Assinatura confirmada" na primeira leitura.
4. Recarregar a mesma URL. Esperado: nenhum `POST` de confirmação.
5. Comprar um produto avulso. Esperado: compra `paid` na lista e produto bloqueado.
6. Repetir o passo 2 com `pnpm --filter api dev:with-stripe` em outra conta. Esperado: uma única linha
   `subscription.activate` na auditoria da conta.
