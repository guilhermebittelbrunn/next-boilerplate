# Critérios de Aceite (Checklist)

Compra avulsa com acesso vitalício. `[x]` é o que o `/test` mediu e aprovou; `[ ]` com 🔒 é o que só a
sandbox da Stripe confirma. O meio de cada verificação (unit, rota, hook, emulador, e2e) está no
`report.md`, que também registra os dois defeitos da rodada 1 e o reteste.

- [x] **Sem produto avulso, a aba de cobrança fica como antes**
  Com o catálogo avulso respondendo `{ enabled: false, products: [] }`, `{ enabled: true, products: [] }` ou
  503, e a conta sem nenhuma compra, a aba mostra só "Cobrança", a descrição e os planos. Não aparece título
  "Compras avulsas", esqueleto nem mensagem de erro. Na passada, o texto e o tamanho do HTML da seção
  saíram idênticos nos três casos. Com a cobrança desligada no servidor, `GET /payments/products` responde
  `{ enabled: false, products: [] }` sem chamar a Stripe.

- [x] **Vitrine de produtos avulsos abaixo dos planos**
  Com produto avulso à venda, a seção "Compras avulsas" aparece abaixo de "Planos", um card por preço, com
  nome, descrição opcional, preço formatado na moeda do catálogo, o rótulo "Pagamento único" e a lista de
  recursos de marketing. O botão "Comprar" é `outline`, então a ação primária da tela continua sendo
  "Assinar". Sem descrição ou sem recursos, o card não reserva espaço vazio no topo.

- [x] **Produto já comprado mostra o selo e não deixa comprar de novo**
  Quando `purchaseAccess.productIds` contém o produto, o card mostra o selo "Comprado" e o botão
  "Comprado" desabilitado. Os outros produtos continuam compráveis. O selo vem do perfil, então continua
  certo mesmo quando a lista de compras falha.

- [x] **Preço, produto e recursos vêm só do catálogo**
  O corpo de `POST /payments/purchases` só escolhe o `priceId`. `unitAmount`, `productId`, `features` e
  `currency` enviados no corpo não chegam à sessão. Preço recorrente, inativo, de produto arquivado,
  inexistente ou de valor livre (`custom_unit_amount`) responde 404 `PAYMENTS_PRODUCT_NOT_FOUND` sem abrir
  sessão.

- [x] **O acesso nasce só do webhook, com cartão liberando na hora**
  `checkout.session.completed` com `mode: "payment"` e `payment_status: "paid"` grava a compra como paga e
  acrescenta o produto e os recursos em `user.purchaseAccess`, na mesma transação. Sessão sem os metadados
  de compra é ignorada e sessão de assinatura não toca no repositório de compra.

- [x] **Boleto ou Pix pendente não libera nada até compensar**
  `completed` com `payment_status: "unpaid"` grava a compra como "Aguardando", sem acesso, e ocupa o slot de
  `checkoutPayment`, o que desabilita os botões de compra e assinatura. `async_payment_succeeded` passa a
  compra para "Paga" e acrescenta o produto em `purchaseAccess`.

- [x] **Pagamento assíncrono que falha é final**
  `async_payment_failed` grava "Não concluída", sem acesso. Nenhum evento posterior revive uma compra
  falha ou estornada.

- [x] **Reentrega e evento atrasado não duplicam nem regridem**
  A reentrega do mesmo `event.id` responde `{ ok: true, duplicate: true }`. Um `completed` pendente que
  chega depois de a compra estar paga é descartado (`result=skipped`) e a compra continua paga.

- [x] **Estorno total retira o acesso; estorno parcial só registra**
  `charge.refunded` com `refunded: true` passa a compra para "Estornada" e recalcula `purchaseAccess` a
  partir das outras compras do dono, sem perder produto. Com `refunded: false`, a API só registra
  `webhook-charge-partially-refunded` e a compra continua paga.

- [x] **Estorno que chega antes do pagamento vence**
  Sem compra com aquele `payment_intent`, o estorno grava o marcador em `purchaseRefund` e responde 200. O
  `paid` que chega depois grava a compra já como "Estornada" e não libera acesso.

- [x] **Pagamento e estorno concorrentes, e duas compras ao mesmo tempo**
  Contra o emulador do Firestore, `applyTransition` (pago) e `markRefunded` disparados juntos para o mesmo
  `payment_intent` terminam sempre com a compra estornada e `purchaseAccess` vazio, nas duas ordens em que a
  corrida se resolve. Duas compras pagas do mesmo dono gravadas ao mesmo tempo ficam as duas no resumo.

- [x] **Recompra recusada no servidor**
  Com o produto em `purchaseAccess.productIds`, `POST /payments/purchases` responde 409
  `PAYMENTS_PURCHASE_ALREADY_OWNED` sem abrir sessão. O toast traduzido é "Você já comprou este produto." /
  "You already bought this product." / "Ya compraste este producto.".

- [x] **Pagamento pendente recusa uma compra nova**
  Com `checkoutPayment` pendente e válido, `POST /payments/purchases` responde 409
  `PAYMENTS_CHECKOUT_PAYMENT_PENDING` antes de ir à Stripe. O toast em pt-br é "Há um pagamento aguardando
  compensação. Espere a confirmação antes de assinar ou comprar de novo.", com o código do erro.

- [x] **Stripe fora do ar vira 503 traduzido, nunca 500**
  Quando a Stripe recusa ou não responde, `POST /payments/purchases` e `GET /payments/products` respondem
  503 `PAYMENTS_PROVIDER_UNAVAILABLE`, com log `purchase-checkout-failed` ou `products-failed` só com o
  `requestId`. O toast diz "O serviço de pagamento não respondeu. Tente de novo em instantes.".

- [x] **Recurso comprado libera o `PlanGate` e a API; o estorno fecha os dois**
  Com `NEXT_PUBLIC_ENTITY_REQUIRED_FEATURE` igual a um recurso de `purchaseAccess.features` e sem
  assinatura, o formulário de nova entidade aparece e `POST /entities` responde 201. Depois do estorno
  total, a tela mostra o convite "Disponível para assinantes" e a API responde 403
  `PLAN_SUBSCRIPTION_REQUIRED`. Exigência vazia (`{}`) continua pedindo assinatura viva.

- [x] **Cada pessoa vê só as próprias compras**
  `GET /payments/purchases` lista apenas as compras do sujeito da requisição (`ctx.subjectProfile.id`),
  sem depender da cobrança estar ligada. O `purchaseAccess` só é escrito pelo webhook; nenhum caminho do
  cliente grava esse campo.

- [x] **Personificação vê e não compra**
  Admin personificando uma conta comum vê os cards, o selo e o histórico dela, com "Assinar", "Comprar" e
  "Comprado" desabilitados. `POST /payments/purchases` com os headers de personificação responde 403
  `AUTH_REQUEST_IMPERSONATION_READ_ONLY`, e o `GET` da lista responde 200.

- [x] **Volta do Checkout espera a compra aparecer**
  `?purchase=success&session_id=<id>` mostra o aviso de compra recebida e relê compras e conta a cada 3 s,
  até 10 vezes, enquanto a sessão não aparece na lista. Quando aparece, a releitura para e o card vira
  "Comprado". `?purchase=canceled` só avisa que nada foi cobrado, sem reler. A volta da compra não liga a
  espera da assinatura nem trava os planos.

- [x] **Histórico com as quatro situações e botão de atualizar**
  A tabela "Suas compras" mostra produto, valor alinhado à direita, data e um selo por situação: "Paga",
  "Aguardando", "Não concluída" e "Estornada", com os equivalentes em en e es. O botão "Atualizar" relê
  `GET /payments/purchases` e `GET /account`, então um Boleto compensado vira "Paga" na tabela, o card
  pendente some e o produto passa a "Comprado" sem recarregar a página. Sem nenhuma compra, a tabela não
  aparece.

- [x] **Falha do catálogo avulso ou do histórico diz o que falhou**
  Quando o catálogo avulso responde 503 e há compras, a seção mostra "Não foi possível carregar os
  produtos à venda." / "We couldn't load the products on sale." / "No pudimos cargar los productos a la
  venta.". Quando a lista de compras falha com produto à venda, o estado vazio da tabela diz "Não foi
  possível carregar as suas compras." / "We couldn't load your purchases." / "No pudimos cargar tus
  compras.". Nenhuma das duas falhas menciona planos. Na rodada 1 as duas diziam "planos" (D2, corrigido).

- [x] **Aviso de pagamento pendente serve para compra e para assinatura**
  Um Boleto ou Pix em aberto, de compra avulsa (`mode: "payment"`) ou de assinatura, mostra o mesmo card
  "Pagamento pendente" com texto neutro: "...o acesso é liberado assim que o pagamento for confirmado." /
  "...access starts as soon as the payment is confirmed." / "...el acceso se habilita en cuanto se confirme
  el pago.". Com `stripeCustomerId`, os dois casos mostram o botão "Ver faturas". Na rodada 1 o texto
  prometia uma assinatura a quem só comprou (D1, corrigido).

- [x] **Exportação de dados com as compras**
  `GET /account/export` de uma conta com compra traz `purchases` (com `items`) e
  `account.purchaseAccess.updatedAt` em ISO. Conta sem compra exporta exatamente as seções de antes, sem
  `purchases` e sem `account.purchaseAccess`.

- [x] **Expurgo da conta apaga as compras antes do perfil**
  O passo `purchases` roda entre `notifications` e `profile`; a falha dele não impede o expurgo do perfil.
  O marcador `purchaseRefund` não tem dono e fica fora do expurgo.

- [x] **Tema, tamanho de tela e idioma**
  A seção funciona em claro e escuro, 1440 px e 390 px, nos três idiomas. Em 390 px a página não rola na
  horizontal; a tabela rola dentro do próprio contêiner (441 px de conteúdo em 358 px). Os selos de
  situação têm contraste de 5,3:1 a 5,4:1 no claro, e "Comprar" focado por Tab mostra o anel de 3 px na cor
  primária a 40%.

- [ ] 🔒 **Ordem e forma reais dos eventos na sandbox da Stripe**
  Falta confirmar com a conta de teste: `payment_status` do `completed` em cartão (`paid`) e em Boleto
  (`unpaid`), `charge.refunded` com `refunded: true` só no estorno total, `products.listFeatures`
  devolvendo as lookup keys do produto, e se o Entitlements cria entitlement para compra avulsa. Roteiro
  em `docs/PRE-PRODUCTION.md` §12, passo 11.
