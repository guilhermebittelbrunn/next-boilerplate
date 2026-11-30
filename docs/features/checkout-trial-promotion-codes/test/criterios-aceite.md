# Critérios de Aceite (Checklist)

Feature: período de teste e código promocional no checkout. Status medido no `/test` de 2026-11-29. Legenda:
✅ verificado e correto, ❌ falha, 🔒 não verificável sem a sandbox da Stripe. O meio de cada verificação está
entre parênteses; o detalhe fica no `report.md`.

- [x] **Sem configuração, o checkout é o de hoje** ✅ (rota, env)
  Com o preço sem `metadata.trial_period_days` e `BILLING_PROMOTION_CODES_ENABLED` vazia ou ausente, o objeto
  passado a `checkout.sessions.create` é idêntico ao atual, sem `trial_period_days` nem `allow_promotion_codes`, e
  `subscriptions.list` não é chamado. A API e a app sobem sem a variável no ambiente (gerado a partir do
  `.env.example`), e o `pnpm test` da raiz, que o build exige, passa.

- [x] **Metadado válido liga o teste para quem nunca assinou** ✅ (rota)
  Preço com `trial_period_days` entre `"1"` e `"730"`, com espaços nas pontas aceitos, e conta sem assinatura
  gravada nem histórico na Stripe gera a sessão com `subscription_data.trial_period_days` igual ao número e mantém
  `subscription_data.metadata.profileId`. Um customer criado na mesma requisição não dispara a consulta de
  histórico.

- [x] **Metadado inválido não quebra o checkout** ✅ (rota)
  `""`, `"0"`, `"-1"`, `"14.5"`, `"abc"` e `"731"` contam como ausência: a sessão sai sem teste e a resposta é
  `200` com a URL. Nenhum desses casos responde 4xx, 503 ou 500.

- [x] **Quem já teve assinatura não ganha segundo teste** ✅ (rota)
  Perfil com `subscription` gravada em status encerrado (`canceled`, `incomplete_expired`) assina sem teste e sem
  consultar a Stripe. Perfil sem snapshot e com `stripeCustomerId` consulta
  `subscriptions.list({ customer, status: "all", limit: 1 })`; com qualquer resultado, a sessão sai sem teste.
  Assinatura viva continua recusada antes, com `409 PAYMENTS_SUBSCRIPTION_ALREADY_ACTIVE`.

- [x] **Falha ao consultar o histórico responde por código** ✅ (rota)
  Se `subscriptions.list` falhar, o checkout responde `503 PAYMENTS_PROVIDER_UNAVAILABLE`, registra
  `checkout-failed` e não cria sessão. A mensagem já existe em `apiErrors` nos 3 idiomas (paridade verde).

- [x] **Código promocional por variável de ambiente** ✅ (rota, env)
  Com `BILLING_PROMOTION_CODES_ENABLED="true"`, a sessão de assinatura leva `allow_promotion_codes: true`, junto do
  teste e do Stripe Tax quando estes também estão ligados. `""`, `"yes"` e `"TRUE"` deixam a chave fora, e o
  `env.ts` real transforma `""` em `undefined`. A sessão de compra avulsa não muda em nenhum caso.

- [x] **O fim do teste fica no snapshot** ✅ (unit, e2e)
  `toSubscriptionState` grava `trialEnd` a partir de `subscription.trial_end`, ou `null` sem teste, pelo webhook e
  pela confirmação da volta. O mapper converte o `Timestamp` em `Date`. Medido na API rodando contra o emulador:
  `GET /account` devolveu `subscription.trialEnd: "2026-12-13T15:00:00.000Z"` para um `Timestamp` gravado no
  Firestore. Perfil sem o campo lê sem erro e mostra "Renova em".

- [x] **A aba mostra a data do fim do teste** ✅ (componente, e2e)
  Com status `trialing`, `trialEnd` preenchido e sem cancelamento agendado, o card "Plano atual" mostra "Teste
  grátis até 13 de dezembro de 2026" (en "Free trial until December 13, 2026", es "Prueba gratis hasta el 13 de
  diciembre de 2026") no lugar de "Renova em". Com cancelamento agendado mostra "Termina em 20 de dezembro de
  2026", a data de `currentPeriodEnd`. Sem `trialEnd`, ou com status `active` e `trialEnd` antigo, mostra "Renova
  em 20 de dezembro de 2026".

- [x] **Personificação e acesso sem mudança** ✅ (rota, e2e parcial)
  Admin personificando recebe `403 AUTH_REQUEST_IMPERSONATION_READ_ONLY` antes de qualquer chamada à Stripe (teste
  de rota existente). Sem token, `POST /payments/checkout` respondeu `401 AUTH_INVALID_TOKEN` na API rodando. Sem
  chaves da Stripe, respondeu `503 PAYMENTS_NOT_CONFIGURED` e a aba mostrou o placeholder "Cobrança em breve".

- [x] **Interface igual nos temas e idiomas** ✅ (e2e)
  A linha nova usa a mesma cor `text-muted-foreground` e a mesma altura (20 px) da linha de renovação em light e
  dark. A data longa do espanhol cabe numa linha a 390 px (largura útil de 310 px), sem overflow horizontal na
  página. O badge "Em teste" ("Trial", "En prueba") continua na variante de sucesso.

- [ ] **Assinatura nova começa em teste** 🔒 (sandbox)
  Com 14 dias no metadado do preço e conta nova, assinar com o cartão de teste mostra o teste no Checkout, a
  assinatura fica `trialing` no Dashboard e a aba mostra a data do fim na volta. Sem sandbox nesta rodada, fica
  não verificado.

- [ ] **Cancelar e assinar de novo não reabre o teste** 🔒 (sandbox)
  Depois de cancelar a assinatura de teste e o webhook gravar `canceled`, um novo checkout cobra no primeiro dia.
  A regra está coberta pelo teste de rota; o comportamento da Stripe fica não verificado.

- [ ] **Código criado no Dashboard dá desconto** 🔒 (sandbox)
  Com a variável ligada e um código promocional ativo, o campo aparece no Checkout, o desconto reduz o total e a
  fatura mostra o desconto. Fica não verificado, assim como o teto de 730 dias aceito pela Stripe e o sumiço de
  Boleto e Pix num Checkout com teste.

## Roteiro de teste manual (sandbox)

1. Na sandbox da Stripe, gravar `trial_period_days=14` no metadado de um preço recorrente e criar uma conta nova
   na app (`qa-trial-sandbox@example.com`).
2. Em `/account?tab=billing`, clicar no botão de assinatura desse plano. Esperado: o Checkout anuncia 14 dias grátis.
3. Pagar com o cartão de teste público `4242 4242 4242 4242`. Esperado: a volta mostra "Teste grátis até <hoje +
   14 dias>" e o Dashboard mostra a assinatura `trialing`.
4. Cancelar no portal e esperar o `customer.subscription.deleted`. Assinar de novo. Esperado: cobrança no primeiro
   dia, sem teste.
5. Com `BILLING_PROMOTION_CODES_ENABLED="true"` e um código ativo, abrir o Checkout. Esperado: campo de código
   visível; aplicar reduz o total e a fatura mostra o desconto. Com a variável vazia, o campo some.
6. Trocar o metadado para `730` e abrir o Checkout. Esperado: a Stripe aceita. Anotar se Boleto e Pix aparecem.
