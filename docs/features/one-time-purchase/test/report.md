# Relatório do `/test`: compra avulsa com acesso vitalício

Rodada autônoma do `/cycle`, 2026-11-29, branch `feat/cycle-remaining-specs`. Nenhum commit, nenhuma
branch, índice intocado. Esta é a última feature da rodada, então o `pnpm test` da raiz abaixo também é o
gate final da branch.

**Resultado final: `done`.** A rodada 1 terminou `blocked` por dois defeitos de texto (D1 e D2) e uma
observação sobre o botão "Atualizar". O revisor corrigiu os três e o reteste (seção "Reteste, rodada 2",
no fim) confirmou as correções; o gate final da branch passou. Placar: 24 ✅, 0 ❌, 1 🔒.

As seções abaixo, até "Estado de dev alterado", descrevem a rodada 1 como foi medida.

## Defeitos (rodada 1, corrigidos)

### D1 🟡 Pendente de compra avulsa fala em assinatura

Um Boleto ou Pix de compra avulsa em aberto ocupa o mesmo slot `checkoutPayment` da assinatura, e a aba
mostra o card "Pagamento pendente" com o texto de assinatura:

- pt-br: "A cobrança foi enviada para o seu e-mail e o pagamento ainda está sendo confirmado. O prazo
  depende do método escolhido; a assinatura começa assim que o pagamento for confirmado."
- en: "...your subscription starts as soon as the payment is confirmed."
- es: "...la suscripción empieza en cuanto se confirme el pago."

Quem comprou um produto avulso lê que vai começar uma assinatura que não contratou. O handoff deixou
neutros o texto das notificações e o do `PAYMENTS_CHECKOUT_PAYMENT_PENDING` (desvio 6), mas não este card.

Repro: conta sem assinatura; webhook assinado `checkout.session.completed` com `mode: "payment"`,
`payment_status: "unpaid"` e os metadados `purchase*`; abrir `/pt-br/account?tab=billing`.

Correção sugerida: texto neutro nos 3 idiomas (por exemplo "o acesso começa assim que o pagamento for
confirmado") ou escolher o texto por `checkoutPayment.mode` (`payment` × `subscription`), que já vem no
perfil. Arquivo: `packages/internationalization/translations/apps/app/pages/common/account.ts:302` e os
equivalentes em en/es, mais o card pendente em `AccountBillingPanel.tsx` se a escolha for por modo.

### D2 🟡 Falha do catálogo avulso e do histórico dizem "planos"

`AccountPurchasesSection` usa `billing.loadError` nas duas falhas da seção. O texto é "Não foi possível
carregar os planos." / "We couldn't load the plans." / o equivalente em es, e aparece logo abaixo de planos
que carregaram:

- catálogo avulso em 503 com compras na conta: "Compras avulsas / Não foi possível carregar os planos. /
  Suas compras / ..." (pt-br, 1440 px);
- `GET /payments/purchases` em 503 com produto à venda: "Your purchases / Refresh / ... / We couldn't load
  the plans." no estado vazio da tabela, com o ícone de caixa vazia (en, 390 px, claro).

Repro: fazer `GET /payments/products` ou `GET /payments/purchases` responder 503 (proxy local, como abaixo)
e abrir a aba de cobrança.

Correção sugerida: duas chaves novas em `billing.purchases` (falha do catálogo avulso e falha do
histórico) nos 3 idiomas, no lugar de `billing.loadError` em `AccountPurchasesSection.tsx` (o `<p>` do
catálogo e o `locale.emptyText` do `PurchaseHistory`).

### Observações 🟢 (não bloqueiam)

- **"Atualizar" relê só a lista.** Depois que o Boleto compensa, clicar em "Atualizar" mostra a compra
  como "Pagada" na tabela, enquanto o card "Pago pendiente" continua na tela e o card do produto continua
  "Comprar" desabilitado, porque o `onRefresh` só refaz `GET /payments/purchases`, não `GET /account`. Ao
  recarregar a página tudo fica coerente (planos de volta, os dois cards "Comprado"). Sugestão: o
  `onRefresh` também invalidar `queryKeys.account.me()`.
- **Tabela em 390 px.** A página não rola na horizontal, mas a tabela tem 441 px de conteúdo em 358 px e a
  coluna "Situação" fica fora da área visível até rolar a tabela. É o comportamento do `Table` do design
  system em toda tabela de quatro colunas; registro só porque a situação é o dado que a pessoa procura.

## Verificar no `/test` (lista do `review.md`)

| Item | Veredito |
|---|---|
| Corrida pagamento × estorno | **confirmado** no emulador. `purchaseTransactions.emulator.test.ts` dispara `applyTransition` (pago) e `markRefunded` juntos para o mesmo `payment_intent`. Numa sondagem instrumentada de 8 rodadas as duas ordens apareceram: 5 rodadas com conflito resolvido por nova tentativa (cerca de 3 s, os dois `applied`) e 3 com o estorno primeiro (`unmatched`, marcador gravado, `paid` lido como estornado). Nas 8 a compra terminou `refunded` e `purchaseAccess` vazio. O teste versionado roda 4 rodadas |
| Sandbox da Stripe | **🔒 não verificável** sem conta de teste. Roteiro em `docs/PRE-PRODUCTION.md` §12, passo 11 |
| `PlanGate` + `POST /entities` | **confirmado.** Conta B com `lifetime-reports` comprado e sem assinatura: formulário "Nova entidade" visível e `POST /entities` 201. Depois do `charge.refunded` total assinado: `purchaseAccess` `{ features: [], productIds: [] }`, tela com "Disponível para assinantes / Assine um plano para usar este recurso. / Ver planos" e `POST /entities` 403 `PLAN_SUBSCRIPTION_REQUIRED` |
| Exportação real | **confirmado.** `GET /account/export` da conta A: 200, seções `account, auditEvents, format, generatedAt, membership, notifications, purchases, records, sessions, storageObjects, subject`; `account.purchaseAccess.updatedAt` = `"2026-11-29T06:09:32.024Z"`; `purchases.items` com as 4 compras e instantes ISO. Conta sem compra (`user2@example.com`): mesmas seções sem `purchases` e sem `account.purchaseAccess` |
| Seção na aba | **confirmado com dois defeitos** (D1, D2). Cards, selo, histórico com as 4 situações, botão de atualizar, temas, tamanhos e idiomas em "Evidências" |
| Personificação | **confirmado.** Admin do seed → "Painel do usuário" → "QA Compra c": "Modo somente leitura", "Assinar", "Comprado" e "Comprar" com `disabled`, "Atualizar" habilitado, histórico visível. `POST /payments/purchases` com os headers de personificação: 403 `AUTH_REQUEST_IMPERSONATION_READ_ONLY`; `GET /payments/purchases`: 200 com as compras da conta C |

## Cobertura e gates

| Comando | Resultado |
|---|---|
| `pnpm turbo run lint typecheck test test:emulator` (linha do CI, JDK 21, sem `--force`) | 31/31 tarefas, exit 0. `lint`, `typecheck` e `test` de `api` e `app` executados (cache miss); o resto veio do cache |
| ↳ `api:test` | 160 arquivos, 2400 testes |
| ↳ `app:test` | 177 arquivos, 1610 testes |
| ↳ `api:test:emulator` | 15 arquivos, 342 testes (inclui o arquivo novo) |
| ↳ `@repo/sdk:test` | 6 arquivos, 35 testes |
| ↳ `@repo/internationalization:test` (paridade) | 7 arquivos, 67 testes |
| ↳ `web:test` | 39 arquivos, 355 testes |
| `pnpm --filter app exec vitest run __tests__/purchaseHooks.test.tsx __tests__/accountPurchasesSection.test.tsx` | 2 arquivos, 27 testes |

A linha do CI contém `test` e `test:emulator`, que é exatamente o que o `pnpm test` da raiz roda.

Uma medição descartada: a primeira execução de `pnpm turbo run lint typecheck test` falhou em `api#test`
com 5 × `[vitest-pool]: Timeout starting forks runner`, com os 2400 testes passando, enquanto eu rodava
outro Vitest em paralelo. É o flaky de carga conhecido; a segunda execução, sozinha, passou sem erro.

### Testes criados

- `apps/api/__tests__/purchaseTransactions.emulator.test.ts` (faixa cara, justificada): a transação do
  Firestore é o objeto do teste. Prova o que o Firestore falso não prova: que a consulta por
  `paymentIntentId` dentro da transação do `markRefunded` serializa contra a criação da compra, e que a
  leitura das compras do dono serializa duas compras simultâneas. Também confere o caminho estorno →
  pagamento em sequência e que a compra gravada volta da lista com instantes ISO. 4 testes, cerca de 25 s,
  com timeout de 60 s nos dois de corrida.
- `apps/app/__tests__/purchaseHooks.test.tsx` (faixa barata, 10 testes): `useListOneTimeProducts` (chave
  por idioma, erro, nada antes do SDK autorizado), `useListPurchases` (cache, `refetch` atualizando o
  cache, erro) e `usePurchaseConfirmation` (relê compras e conta a cada 3 s, desiste em 10, para quando a
  compra chega).
- `apps/app/__tests__/accountPurchasesSection.test.tsx` (+3 testes): o botão de atualizar chama o
  `refetch`; lista falhando com produto à venda mostra o título do histórico e o erro na tabela; lista
  falhando sem produto não renderiza nada.

### Decisões de custo por módulo tocado

| Módulo | Decisão |
|---|---|
| `purchase.repository.ts` | emulador (acima). O teste com Firestore falso já cobria ordem de leitura, recálculo e perfil ausente |
| `purchase-state.ts` | o unitário existente (`purchaseState.test.ts`) bastava |
| Webhook | o teste de rota com mock existente bastava; a passada com webhook assinado real reforçou |
| Rotas `products` e `purchases` | os testes de rota com mock existentes bastavam (404, 409, 503, 403, corpo ignorado) |
| `plan-access` (API e SDK) | os unitários existentes bastavam; o e2e do `PlanGate` reforçou |
| Exportação e expurgo | testes de rota existentes; a exportação também foi medida executando |
| Hooks da app | testes de hook novos (lacuna herdada) |
| `firestore.rules` | sem mudança; `purchase` entra sozinho no `firestoreRules.emulator.test.ts` e `purchaseRefund` cai no deny padrão |

## Evidências e2e

O texto abaixo é a prova. Os prints em `test/e2e/01` a `11` são descartados pelo `.gitignore`.

**Como o catálogo foi simulado.** Sem chave Stripe real, a API responde 503 nos catálogos. A app apontou
para um proxy local de teste na porta 3012 que respondia `/payments/plans` com "Pro QA" (R$ 29,90 / mês,
US$ 9 em `en`) e `/payments/products` com dois produtos ("Relatórios vitalícios", R$ 299,00, com dois
recursos e descrição; "Pacote de modelos", R$ 99,00, sem descrição nem recursos), e repassava todo o resto
à API real. O modo do proxy (catálogo desligado, vazio, 503; lista de compras em 503; 409 de recompra) era
trocado por arquivo. Todo o estado das compras veio de webhooks assinados com o segredo gerado para o
ambiente e passou pela API e pelo emulador de verdade; nada foi semeado direto na coleção `purchase`.

**Webhook assinado.**

- Conta A: cartão pago (Relatórios), cartão pago + `charge.refunded` total (Pacote), Boleto `unpaid` +
  `async_payment_failed` (Pacote), Boleto `unpaid` (Pacote). Todos 200. No Firestore: `paid`, `refunded`,
  `failed`, `pending`; `purchaseAccess` `{ features: ["lifetime-reports"], productIds: ["prod_qa_reports"] }`;
  `checkoutPayment` pendente com `mode: "payment"`. Instantes gravados como `Timestamp`.
- Conta B: `charge.refunded` antes do pagamento → 200, log `webhook-charge-refunded-unmatched`; o
  `completed` pago que veio depois gravou a compra como `refunded`, sem acesso. Reentrega do mesmo `evt_` →
  `{"ok":true,"duplicate":true}`. Estorno parcial (`refunded: false`) → log
  `webhook-charge-partially-refunded`, e a compra continuou paga. `completed` pendente atrasado na mesma
  sessão → `result=skipped`.
- Boleto da conta A compensado (`async_payment_succeeded`) → compra `paid`, `purchaseAccess.productIds`
  passou a `["prod_qa_pack","prod_qa_reports"]` e `checkoutPayment.status` a `paid`.
- Regressão da `international-billing`: `completed` `unpaid` de assinatura para `user2@example.com` gravou
  `checkoutPayment` com `mode: "subscription"`, sem documento em `purchase` e sem log de compra. Com esse
  pendente, `POST /payments/checkout` e `POST /payments/purchases` responderam 409
  `PAYMENTS_CHECKOUT_PAYMENT_PENDING`; `GET /payments/products` real com a chave falsa respondeu 503
  `PAYMENTS_PROVIDER_UNAVAILABLE`.

**Aba de cobrança, conta A, pt-br, 1440 px, claro e escuro.** "Pagamento pendente / Aguardando" (texto de
D1), "Compras avulsas", card "Relatórios vitalícios" com selo "Comprado", "R$ 299,00", "Pagamento único",
os dois recursos e o botão "Comprado" desabilitado; card "Pacote de modelos" com "R$ 99,00" e "Comprar"
desabilitado pelo pendente. "Suas compras / Atualizar" e a tabela: Pacote de modelos R$ 99,00 Não
concluída; Pacote de modelos R$ 99,00 Aguardando; Pacote de modelos R$ 99,00 Estornada; Relatórios
vitalícios R$ 299,00 Paga. Valor alinhado à direita. Contraste no claro: "Paga" e "Comprado" 5,34:1, "Não
concluída" e "Estornada" 5,38:1, "Pagamento único" 6,02:1. Clicar em "Atualizar" gerou um `GET
/payments/purchases` a mais no proxy.

**en, escuro, 1440 px.** "One-time purchases", "Purchased", "$49.00", "One-time payment", "Buy", "Your
purchases / Refresh", "Product / Amount / Date / Status", "R$99.00 / November 29, 2026 / Not completed /
Pending / Refunded / Paid".

**es, escuro, 390 px.** "Compras únicas", "Comprado", "299,00 BRL", "Pago único", "Tus compras /
Actualizar", "Producto / Importe / Fecha / Estado", "No completada / Pendiente / Reembolsada / Pagada".
`scrollWidth` do documento igual ao viewport (390). Cards empilhados em uma coluna.

**Conta C (nova), modo degradado, pt-br, 1440 px, claro.** Com o catálogo avulso desligado, vazio e em
503, sem compras, a seção "Cobrança" teve o mesmo texto ("Cobrança / Escolha um plano ou gerencie a sua
assinatura. / Planos / Pro QA / R$ 29,90 / mês / Assinar") e o mesmo tamanho de HTML (1849 caracteres) nos
três casos.

**Conta C, vitrine.** Os dois cards com "Comprar" habilitado, sem histórico. O que vence a tela é
"Assinar", o único botão cheio; "Comprar" é `outline`. "Comprar" focado por Tab: `:focus-visible` e anel
de 3 px na cor primária a 40%.

**Toasts.**

- "Comprar" com a Stripe falsa → `POST /payments/purchases` 503 → "O serviço de pagamento não respondeu.
  Tente de novo em instantes. (Código do erro: …)", log `purchase-checkout-failed` só com `requestId`.
- Pendente gravado no Firestore com a aba aberta, depois "Comprar" → 409 real → "Há um pagamento
  aguardando compensação. Espere a confirmação antes de assinar ou comprar de novo. (Código do erro: …)".
- 409 `PAYMENTS_PURCHASE_ALREADY_OWNED` simulado pelo proxy (o botão do produto comprado já vem
  desabilitado, e a API só chega a essa recusa depois de consultar a Stripe) → es, escuro, 390 px: "Ya
  compraste este producto.". A recusa em si está provada pelo teste de rota.

**Volta do Checkout, conta C, es.** `?purchase=success&session_id=cs_qa_c_ret`: aviso "Recibimos tu
compra. El acceso se habilita en cuanto se confirme el pago."; 3 `GET /payments/purchases` e 3 `GET
/account` em 10 s. Enviei o `completed` pago da sessão: 1 leitura nos 4 s seguintes, 0 nos 9 s depois; o
card virou "Comprado" e a tabela mostrou "Relatórios vitalícios 299,00 BRL Pagada". `?purchase=canceled`
(en): "The purchase was canceled and you were not charged.", 0 leituras da lista em 7 s.

**Falhas da seção.** Ver D2.

**`prefers-reduced-motion`.** A seção não tem animação própria; os botões usam o `pressable` do design
system.

## Ambiente do e2e

Todas as portas estavam livres no início (3000, 3001, 3002, 3003, 3012, 9099, 8080, 9199, 4001, 4400,
4500). Subi, cada um no seu grupo de processo e com o PID guardado: `pnpm emulators` (JDK 21), o seed do
emulador, `api` e `app` em `next dev` com a env de `buildStackEnv` (mais `STRIPE_SECRET_KEY` falsa,
`STRIPE_WEBHOOK_SECRET` gerado na hora e `NEXT_PUBLIC_ENTITY_REQUIRED_FEATURE=lifetime-reports`), e o
proxy na 3012. Não subi `web` nem `email`. No fim encerrei cada grupo pelo PID (SIGINT no emulador) e
fechei as quatro sessões do `agent-browser`. Conferido depois: as onze portas livres e nenhum processo de
`next dev`, proxy ou emulador restante. O harness (proxy, scripts de webhook e de estado, env) ficou na
pasta temporária da sessão, fora do repo, e foi apagado, assim como os `firestore-debug.log` que os
emuladores deixaram na raiz e em `apps/api`.

## Contas e dados de QA

Só no emulador, que morreu com o processo: `qa-purchase-a@example.com`, `qa-purchase-b@example.com` e
`qa-purchase-c@example.com`, criadas pelo Admin SDK do emulador com senha gerada na hora e não gravada em
arquivo do repo, mais as contas do seed (`admin@example.com`, `user@example.com`, `user2@example.com`).
Nada foi criado em projeto Firebase real nem na Stripe. Nenhuma entrada nova em `docs/PRE-PRODUCTION.md`.

## Lacunas

| Lacuna herdada | Veredito |
|---|---|
| Transação real do Firestore (concorrência e marcador) | **fechada** (`purchaseTransactions.emulator.test.ts`) |
| `usePurchaseConfirmation`, `useListOneTimeProducts`, `useListPurchases` sem teste | **fechada** (`purchaseHooks.test.tsx`) |
| Refresh do histórico e falha da lista com produto à venda sem teste | **fechada** (`accountPurchasesSection.test.tsx`); a passada encontrou D2 e a observação do refresh |
| `firestore.indexes.json` | **fora de escopo**, consultas de campo único |
| Sandbox da Stripe | **continua aberta** (🔒) |

## Critérios de aceite

Rodada 1: 25 critérios, 22 ✅, 2 ❌ (D1, D2), 1 🔒 (sandbox). Depois do reteste, 20 e 21 passaram a ✅.

| # | Critério | Status | Meio |
|---|---|---|---|
| 1 | Sem produto avulso, aba como antes | ✅ | e2e (3 modos) + unit + rota |
| 2 | Vitrine abaixo dos planos | ✅ | e2e + componente |
| 3 | Selo "Comprado" | ✅ | e2e + componente |
| 4 | Preço só do catálogo | ✅ | rota |
| 5 | Acesso só pelo webhook | ✅ | e2e (webhook assinado) + rota |
| 6 | Boleto/Pix pendente | ✅ | e2e + rota |
| 7 | Falha assíncrona final | ✅ | e2e + unit |
| 8 | Reentrega e atraso | ✅ | e2e + rota |
| 9 | Estorno total × parcial | ✅ | e2e + rota |
| 10 | Estorno antes do pagamento | ✅ | e2e + emulador |
| 11 | Corridas | ✅ | emulador |
| 12 | Recompra 409 | ✅ | rota; toast em e2e simulado |
| 13 | Pendente recusa compra | ✅ | e2e (409 real) + rota |
| 14 | Stripe fora → 503 | ✅ | e2e + rota |
| 15 | `PlanGate` + `POST /entities` | ✅ | e2e + unit (API e SDK) |
| 16 | Só as próprias compras | ✅ | rota + e2e (personificação) |
| 17 | Personificação | ✅ | e2e |
| 18 | Volta do Checkout | ✅ | e2e + hook + componente |
| 19 | Histórico e atualizar | ✅ | e2e + componente |
| 20 | Falha da seção com texto certo | ❌ | e2e (D2) |
| 21 | Pendente de compra com texto certo | ❌ | e2e (D1) |
| 22 | Exportação | ✅ | e2e + rota |
| 23 | Expurgo | ✅ | rota |
| 24 | Tema, tela, idioma | ✅ | e2e |
| 25 | Sandbox da Stripe | 🔒 | manual |

## Cross-check

`apps/app` (aba de cobrança e criação de entidade) × `apps/api`; comum × admin personificando; modo
`subscription` (o único em que a cobrança existe); 1440 × 390 px; claro × escuro; pt-br, en e es. A
`apps/web` não foi tocada por esta feature.

## Estado de dev alterado

Nenhum. Tudo aconteceu no emulador, que foi encerrado.

## Reteste, rodada 2

O revisor corrigiu D1 (texto neutro no card pendente), D2 (chaves `billing.purchases.catalogLoadError` e
`billing.purchases.historyLoadError`) e a observação do refresh (`useListPurchases` devolve `refresh`, que
relê a lista e invalida `queryKeys.account.me()`). Retestei só o que mudou, com o mesmo ambiente da rodada
1 montado de novo: emulador, seed, `api` e `app` em `next dev`, proxy na 3012, webhooks assinados. Contas
novas, só no emulador: `qa-purchase-d@example.com` (Boleto de compra) e `qa-purchase-e@example.com`
(Boleto de assinatura).

| Item | Veredito |
|---|---|
| Card pendente de compra (`mode: "payment"`) nos 3 idiomas | **confirmado.** pt-br "...O prazo depende do método escolhido; o acesso é liberado assim que o pagamento for confirmado."; en "...How long it takes depends on the method you chose; access starts as soon as the payment is confirmed."; es "...El plazo depende del método elegido; el acceso se habilita en cuanto se confirme el pago." Nenhum cita assinatura. Botões "Comprar" desabilitados pelo pendente |
| Card pendente de assinatura | **confirmado.** `completed` `unpaid` com `mode: "subscription"`: mesmo título "Pagamento pendente / Aguardando" e o mesmo texto neutro em pt-br e es. Com `stripeCustomerId` no perfil, as duas contas mostram o botão "Ver faturas" |
| `GET /payments/products` em 503 com compras na conta | **confirmado.** pt-br "Não foi possível carregar os produtos à venda.", en "We couldn't load the products on sale.", es "No pudimos cargar los productos a la venta.", em 1440 px no claro. A frase dos planos não aparece em nenhum dos três |
| `GET /payments/purchases` em 503 com produto à venda | **confirmado.** Estado vazio da tabela: pt-br "Não foi possível carregar as suas compras.", en "We couldn't load your purchases.", es "No pudimos cargar tus compras.", em 390 px no claro, sem rolagem horizontal na página |
| Boleto compensa + "Atualizar", sem recarregar | **confirmado** em pt-br, 390 px, escuro. Antes: card "Pagamento pendente", os dois produtos com "Comprar" e a linha "Pacote de modelos R$ 99,00 Aguardando". Enviei `async_payment_succeeded` assinado e cliquei em "Atualizar": o proxy registrou `GET /payments/purchases` e `GET /account` no mesmo instante; a linha virou "Paga", o card pendente sumiu, "Planos / Pro QA / Assinar" voltou e o card "Pacote de modelos" mostrou o selo e o botão "Comprado". A URL não mudou |

Uma nota de ferramenta: em 390 px, o primeiro clique do `agent-browser` em "Atualizar" logo depois de
rolar não disparou requisição (o mesmo aconteceu na rodada 1); o segundo clique, pela mesma referência,
disparou. O botão responde a clique no DOM e por teclado, então tratei como artefato da automação.

### Gate final da branch

`pnpm turbo run lint typecheck test test:emulator` com JDK 21, sem `--force`:

- 1ª execução: `api#test` falhou com 2 × `[vitest-pool]: Timeout starting forks runner`, com os 2400
  testes passando. É o flaky de carga conhecido (todas as suítes rodando juntas).
- 2ª execução, a mesma linha: 31/31 tarefas, exit 0. `api:test` 160 arquivos e 2400 testes; `app:test`
  177 arquivos e 1614 testes; `api:test:emulator` 15 arquivos e 342 testes. `lint`, `typecheck` e `test`
  de `api` e `app` executaram sem cache nesta rodada; o resto veio do cache.

### Ambiente do reteste

Portas livres no início e no fim (3000, 3001, 3002, 3003, 3012, 9099, 8080, 9199, 4001, 4400, 4500).
Cada processo rodou no seu grupo, com o PID guardado, e foi encerrado pelo PID (SIGINT no emulador). As
duas sessões do `agent-browser` foram fechadas, o harness da pasta temporária foi apagado e os
`firestore-debug.log` removidos. Nenhum processo ficou de pé. Prints de apoio: `test/e2e/12` a `15`.
