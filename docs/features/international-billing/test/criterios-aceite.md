# Critérios de Aceite (Checklist)

Cobrança internacional opcional: pagamento assíncrono (fatia 3), moeda por região (fatia 2) e Stripe Tax
(fatia 1). Marcado `[x]` o que o `/test` mediu e aprovou; `[ ]` com 🔒 o que só a sandbox da Stripe confirma.
Status e meio de cada item estão no `report.md`.

- [x] **Sem as três envs, o checkout é o mesmo de antes**
  Com `BILLING_CURRENCY_BY_COUNTRY`, `BILLING_CURRENCY_BY_LOCALE` e `BILLING_AUTOMATIC_TAX_ENABLED` ausentes
  ou `""`, `checkout.sessions.create` recebe exatamente o objeto de antes (sem `currency`, sem
  `automatic_tax`, `billing_address_collection`, `tax_id_collection` e `customer_update`), e
  `prices.retrieve`/`prices.list` pedem o mesmo `expand`. Qualquer valor diferente de `"true"` (por exemplo
  `"yes"`) mantém o imposto desligado. Catálogo e plans respondem o mesmo corpo, sem `currencyOptions`,
  mesmo quando recebem `?locale=` e `?country=`.

- [x] **Pagamento pendente bloqueia um segundo checkout no servidor**
  Com `checkoutPayment.status = "pending"` e `expiresAt` no futuro, `POST /payments/checkout` responde
  409 `PAYMENTS_CHECKOUT_PAYMENT_PENDING` sem chamar a Stripe. Vale também para perfil gravado pelo
  webhook real, com `expiresAt` como `Timestamp` do Firestore, e para assinatura `incomplete`. A recusa
  roda depois da recusa de assinatura viva e antes de qualquer chamada ao provedor.

- [x] **Pendente expirado ou pagamento falho não bloqueia**
  Com `expiresAt` no passado, ou com `status = "failed"`, o checkout passa da recusa e segue para a Stripe.
  Sem chave real, a resposta seguinte é 503 `PAYMENTS_PROVIDER_UNAVAILABLE`, o que prova que a recusa não
  aconteceu. Uma falha antiga nunca prende a conta.

- [x] **Eventos assíncronos fora de ordem ou reentregues produzem um estado e um aviso**
  `checkout.session.completed` com `payment_status = "unpaid"` grava o pendente;
  `async_payment_succeeded` grava `paid` e `async_payment_failed` grava `failed`, cada um com um aviso no
  sino. A reentrega do mesmo `event.id` responde `{ ok: true, duplicate: true }` e não avisa de novo. Um
  evento tardio de outro tipo para uma sessão já final é registrado como `result=skipped`, sem aviso e sem
  trocar `failed` por `paid`.

- [x] **Eventos sem efeito de estado respondem 200 e assinatura inválida responde 400**
  `invoice.payment_failed` e `mandate.updated` respondem 200 e só registram log com tipo e `requestId`, sem
  e-mail, endereço ou ID fiscal. Um corpo com `stripe-signature` que não confere responde 400
  `VALIDATION_FAILED` e registra `webhook-failed`.

- [x] **`GET /account` devolve `checkoutPayment` com instantes em ISO**
  O perfil gravado com `Timestamp` chega à conta como `expiresAt` e `lastEventAt` em string ISO, com
  `sessionId`, `mode`, `status` e `subscriptionId`. Perfil sem o campo não ganha um `checkoutPayment`
  inventado.

- [x] **Aba de cobrança mostra o card "Pagamento pendente" no lugar dos planos**
  Pendente sem assinatura viva exibe o título "Pagamento pendente", o badge neutro "Aguardando", a frase de
  status sem citar método nem prazo e o botão secundário "Ver faturas", que abre o portal. A lista de planos
  some. Sem `stripeCustomerId` o card aparece sem botão. Assinatura `incomplete` mostra o mesmo card.

- [x] **Falha recente mostra alerta e devolve os planos; falha antiga e pendente expirado não mostram nada**
  `status = "failed"` com `expiresAt` futuro exibe o alerta "O pagamento não foi concluído e nada foi
  cobrado. Escolha um plano para tentar de novo." acima dos planos, que continuam assináveis. Passados os 7
  dias (`expiresAt` no passado), o alerta some. Pendente expirado volta a mostrar só os planos.

- [x] **Assinatura ativa com pagamento pendente mostra a linha de compensação**
  Quando a assinatura já está `active` e o pendente ainda vale, o card "Plano atual" ganha a linha "O último
  pagamento ainda está sendo compensado." sem esconder o "Gerenciar assinatura".

- [x] **Volta do checkout com pendente encerra a espera de confirmação**
  Em `?checkout=success` sem assinatura nem pendente, a aba relê `GET /account` a cada 3 s e mostra
  "Confirmando o pagamento…". Assim que o pendente aparece, o aviso passa a "Pedido recebido. A assinatura
  começa quando o pagamento for compensado." e a aba para de reler a conta.

- [x] **Admin personificando vê o estado e não consegue agir**
  Personificando uma conta pendente, o admin vê o mesmo card com "Ver faturas" desabilitado. Na API,
  `POST /payments/checkout` e `POST /payments/portal` respondem 403 `AUTH_REQUEST_IMPERSONATION_READ_ONLY`.

- [x] **O 409 vira toast traduzido**
  Se a tela está desatualizada e a pessoa clica "Assinar" com um pendente já gravado, o toast mostra o texto
  de `apiErrors.PAYMENTS_CHECKOUT_PAYMENT_PENDING` no idioma da página, com o código de rastreio do erro, e
  nenhum stack trace.

- [x] **Sino com os dois avisos novos nos 3 idiomas**
  `checkoutPaymentConfirmed` ("Pagamento confirmado") e `checkoutPaymentFailed` ("Pagamento não concluído",
  com ícone de erro) aparecem com título e corpo traduzidos em pt-br, en e es e apontam para
  `/<locale>/account?tab=billing`.

- [x] **Planos carregados por idioma**
  `useListPlans(locale)` chama `listPlans({ locale })` e guarda o resultado em
  `queryKeys.payments.plans(locale)`. Trocar o idioma refaz a busca em vez de reaproveitar o catálogo de
  outro idioma. Valor `null` de assinatura em outra moeda é completado pelo catálogo.

- [x] **Regra de moeda por região no servidor**
  País vence idioma, preço sem a moeda pedida cai na moeda padrão, `currency` enviado no corpo é descartado
  e país malformado (`us`, `xx1`, `BRA`) é ignorado com 200. Catálogo e checkout escolhem a mesma moeda para
  o mesmo país e idioma, e duas moedas sobre o mesmo cache chamam `prices.list` uma vez.

- [x] **A `/pricing` repassa idioma e país e continua igual sem as envs**
  A página pede `/payments/catalog?locale=<idioma>` e acrescenta `country` só quando
  `x-vercel-ip-country` tem duas letras (normalizado para maiúsculas; `BRA` não viaja). O `PlanCard` não
  mudou: com o catálogo em BRL mostra "R$ 29,90 / mês" em pt-br e "29,90 BRL / mes" em es.

- [ ] **🔒 Moeda regional com catálogo real da Stripe**
  `price.currency_options` vindo do Dashboard, a `/pricing` e o Checkout cobrando em outra moeda, e
  `currency_options` no payload de `customer.subscription.*`. Só a sandbox mostra.

- [x] **Stripe Tax só com a chave e receita sem imposto**
  Com `BILLING_AUTOMATIC_TAX_ENABLED="true"` a sessão leva os 4 campos de imposto. A receita do admin soma
  `amountPaid - taxAmount` por moeda, com piso 0 para fatura paga pelo saldo, e documento antigo sem
  `taxAmount` conta inteiro.

- [ ] **🔒 Cálculo real de imposto**
  Linha de imposto no Checkout, VAT na fatura e `total_taxes` real de `invoice.paid` dependem de Stripe Tax
  configurado numa conta de teste.

- [x] **Expurgo, arquivamento e exportação tratam o estado novo**
  O expurgo da conta e o arquivamento pelo admin cancelam a assinatura `incomplete`, para o boleto que
  compensar depois não cobrar uma conta apagada. A exportação inclui `checkoutPayment`, e `null` quando o
  perfil não tem o campo.

- [x] **Tema, responsivo e contraste**
  Card pendente, alerta de falha, toast e sino renderizam em claro e escuro, em 1440 px e 390 px, sem
  rolagem horizontal. O texto do alerta de falha mede 5,49:1 no claro e 5,27:1 no escuro (WCAG AA pede
  4,5:1). "Ver faturas" recebe anel de foco visível de 3 px ao chegar por Tab.

- [ ] **🔒 Métodos assíncronos reais contra o TTL de 7 dias**
  Status inicial da assinatura com Boleto e Pix, `payment_status` real do `completed` e quanto tempo SEPA
  Debit e ACH levam até o `async_payment_*`. Se passar de 7 dias, o pendente expira antes e o TTL precisa
  subir. Roteiro no passo 10 do item 12 de `docs/PRE-PRODUCTION.md`.
