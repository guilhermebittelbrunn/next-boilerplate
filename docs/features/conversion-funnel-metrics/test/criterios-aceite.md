# Critérios de Aceite (Checklist)

Feature `conversion-funnel-metrics`: eventos `begin_checkout` e `purchase` no GA4 e cartão de conversão na home do admin.
Caixa marcada significa medido no app rodando nesta rodada. Caixa vazia não quer dizer falha: o status por item
(unit, rota, hook, e2e ou 🔒) e o meio de verificação estão em `test/report.md`.

- [x] **Contagens do cartão batem com o Firestore nos dois meses**
  O cartão mostra cadastros (`user.createdAt`), novas assinaturas (`subscriptionActivation.activatedAt`) e compras
  avulsas (`purchase.paidAt`) do mês corrente e do anterior, com intervalos `[início, fim)` fechados em UTC. Um
  documento criado em `2026-12-01T00:00:00.000Z` conta em dezembro; um em `2026-11-30T23:59:59.999Z` conta em novembro;
  um em `2027-01-01T00:00:00.000Z` não conta em nenhum dos dois. Compra com `paidAt: null` (pendente) fica de fora.

- [x] **Conversão é novas assinaturas sobre cadastros, com arredondamento de uma casa**
  A taxa é `newSubscriptions / signUps`, formatada com `Intl.NumberFormat` em porcentagem e no máximo uma casa decimal
  (2 de 6 aparece como "33,3%" em pt-BR e "33,3 %" em es). Compras avulsas não entram no numerador. A taxa pode passar
  de 100% quando quem assina se cadastrou no mês anterior, e isso é aceito.

- [x] **Zero cadastros no mês mostra "—" e explica o vazio**
  Com `signUps = 0`, `conversionRate` devolve `null` e a célula mostra `—`. A dica da mesma célula junta "Sem cadastro no
  mês." com o valor do mês anterior, para quem lê (ou ouve) entender por que não há taxa. As outras três contagens
  continuam aparecendo normalmente, inclusive quando há assinatura sem cadastro no mês.

- [x] **Mês anterior em cada célula, nos três idiomas**
  Cada célula traz abaixo do número a dica "Em {mês}: {valor}" com o mês anterior por extenso no idioma da rota
  (pt-br, en, es). O título é "Conversão em {mês}" / "Conversion in {month}" / "Conversión en {mes}". Virada de ano
  (janeiro compara com dezembro do ano anterior) e fevereiro bissexto seguem a regra de UTC.

- [x] **Resumo continua restrito ao admin e não chama a Stripe**
  `GET /payments/summary` responde 403 `ADMIN_FORBIDDEN` para perfil comum e 401 `AUTH_INVALID_TOKEN` sem credencial,
  inclusive com a cobrança desligada. As contagens só leem o Firestore; a Stripe fora do ar não afeta a home do admin.

- [x] **Cobrança desligada ou modo `simple` some com a seção**
  Sem `STRIPE_SECRET_KEY`/`STRIPE_WEBHOOK_SECRET`, sem `NEXT_PUBLIC_APP_URL` ou com `NEXT_PUBLIC_PRODUCT_MODE=simple`, a
  rota responde `enabled: false` e a seção "Cobrança" inteira não aparece na home, sem erro no console e sem 500.

- [x] **Sem venda alguma, o cartão de conversão aparece acima do estado vazio**
  Sem plano, sem contratação e sem fatura paga, a seção mostra o cartão de conversão (cadastros existem mesmo sem venda)
  e, abaixo dele, o `Empty` da cobrança.

- [ ] **Índice ausente degrada para 503**
  Se o Firestore pedir índice em alguma consulta do resumo, a rota responde 503 `SUMMARY_INDEX_MISSING` e a seção mostra o
  `LoadErrorState` com "Tentar de novo". Outra falha sobe como erro, sem ser rotulada como índice.

- [ ] **`begin_checkout` sai antes de ir para a Stripe**
  Ao clicar em assinar (ou comprar avulso) e a API devolver a URL da sessão, o app envia `begin_checkout` com o item
  (`item_id` = id do preço, `item_category` = `subscription` ou `one_time`, valor e moeda em maiúscula) e só então navega.
  Se a API recusar a criação da sessão, nenhum evento sai.

- [ ] **`purchase` uma vez por sessão, com o valor cobrado pela Stripe**
  Na volta (`/account?tab=billing&checkout=success&session_id=cs_…`), com consentimento de analytics e id do GA, a
  confirmação devolve `amountTotal`, `currency` e `priceId`, e o app envia um único `purchase` com `transaction_id` igual
  ao id da sessão, `value` em unidade maior (4990 centavos de BRL viram 49,9) e `currency` em maiúscula. A chave
  `analytics:transaction:<cs_…>` no `localStorage` impede um segundo envio em recarga, em StrictMode ou em outra aba.

- [ ] **Teste grátis e Boleto/Pix pendente não geram `purchase`, mas param de reconfirmar**
  Com `paymentStatus` `no_payment_required` ou `unpaid`, nenhum `purchase` sai. Com a medição ligada, a sessão é marcada
  mesmo assim, para que recarregar a URL de volta não chame a Stripe de novo. Com a medição desligada, nada é gravado no
  `localStorage`.

- [ ] **Consentimento recusado: nenhum evento, nenhum marcador**
  Sem consentimento de analytics (ou sem `NEXT_PUBLIC_GA_MEASUREMENT_ID`), `trackEvent` devolve `false`: nem
  `begin_checkout` nem `purchase` entram em `dataLayer`, e nenhuma chave `analytics:transaction:*` é gravada. A
  confirmação da volta segue a regra de antes (só enquanto a conta não reflete a assinatura).

- [ ] **Personificando, nenhuma confirmação e nenhum evento**
  Admin personificando um usuário comum não dispara a confirmação da volta (o guard da rota também recusa antes de chamar
  a Stripe), os botões de checkout ficam desabilitados e nenhum evento sai em nome da pessoa personificada.

- [ ] **Confirmação só para a dona da sessão**
  `POST /payments/checkout/confirm` com sessão inexistente ou de outra pessoa responde o mesmo 404
  `PAYMENTS_CHECKOUT_SESSION_NOT_FOUND`, com corpo idêntico. A resposta nova nunca inclui `profileId` nem `customerId`.

- [ ] **Nenhum dado pessoal nos parâmetros dos eventos**
  Os eventos levam só id da sessão da Stripe, id do preço, valor e moeda. E-mail, nome, `profileId` e `customerId` nunca
  entram nos parâmetros.

- [x] **Cartão legível em claro, escuro, 390 px e 1440 px**
  Em 1440 px a faixa tem quatro colunas; em 390 px vira 2 × 2 sem rolagem horizontal. Texto secundário com contraste AA
  nos dois temas. Contagens de 6 dígitos ("987.654") e o mês mais longo em espanhol ("Conversión en septiembre de 2026")
  cabem sem estourar a célula.

- [x] **Alinhamento e estabilidade do cartão**
  O título, o rótulo da primeira célula e o texto da nota de rodapé começam na mesma coordenada x, e o esqueleto de
  carregamento tem altura próxima à do cartão real, para a seção não pular quando os dados chegam sem prefetch. Abaixo de
  `lg`, os números da mesma linha da faixa ficam na mesma altura mesmo quando um rótulo quebra em duas linhas (caso de
  "Nuevas suscripciones" em espanhol).

## Roteiro manual (o que depende de Stripe de teste e GA4 real)

1. Configure `STRIPE_SECRET_KEY` e `STRIPE_WEBHOOK_SECRET` de teste, rode `pnpm --filter api dev:with-stripe` e defina um
   `NEXT_PUBLIC_GA_MEASUREMENT_ID` de uma propriedade GA4 de teste.
2. Entre como usuário comum, aceite o banner de consentimento e abra `/pt-br/account?tab=billing`.
3. Assine um plano pago. Antes da navegação, `window.dataLayer` deve ter um `begin_checkout` com `item_category:
   "subscription"`.
4. Pague com `4242 4242 4242 4242`. Na volta, confira um único `purchase` em `dataLayer` (com `transaction_id`, `value`,
   `currency` em maiúscula) e a chave `analytics:transaction:<cs_…>` no `localStorage`.
5. Recarregue a URL de volta duas vezes. Esperado: nenhum `purchase` novo e nenhum `POST /payments/checkout/confirm` novo
   na aba Network.
6. Repita com um plano com teste grátis: nenhum `purchase`, chave gravada, e recarga sem nova confirmação.
7. Repita a compra avulsa: `item_category: "one_time"`.
8. Recuse o consentimento numa janela limpa e repita os passos 3 e 4: nenhum evento em `dataLayer` e nenhuma chave
   `analytics:transaction:*`.
9. No DebugView da propriedade GA4, confira que `begin_checkout` chega mesmo com a navegação imediata para a Stripe.
