# Relatório do `/test`: cobrança internacional opcional

Rodada autônoma do `/cycle`, em 2026-11-29, na branch `feat/cycle-remaining-specs` (não protegida; nada
commitado, índice intocado). Escopo: só esta feature. `observability-logging`, `social-sign-in-providers` e
`account-security-mfa` estão no mesmo working tree e não foram retestadas.

Resultado: 22 critérios, 19 aprovados, 0 reprovados, 3 não verificados (todos dependem da sandbox da
Stripe). Nenhum defeito de produção. Dois testes novos, ambos na faixa barata.

## Cobertura

| Comando | Resultado |
|---|---|
| `pnpm --filter api test` | 155 arquivos, 2324 testes, passou (antes dos testes novos) |
| `pnpm --filter app test` | 174 arquivos, 1576 testes, passou (idem) |
| `pnpm --filter web test` | 39 arquivos, 355 testes, passou |
| `pnpm --filter @repo/sdk test` | 5 arquivos, 28 testes, passou |
| `pnpm --filter @repo/internationalization test` (paridade) | 7 arquivos, 67 testes, passou |
| `pnpm --filter api exec vitest run __tests__/accountCheckoutPayment.test.ts` | 2/2 |
| `pnpm --filter app exec vitest run __tests__/useListPlans.test.tsx` | 2/2 |
| `pnpm turbo run typecheck --filter=api --filter=app` | 2/2 tarefas |
| `pnpm exec biome check` nos dois arquivos novos | limpo, depois de mover um `expect` que estava fora do `it` |
| `pnpm test` (raiz, JDK 21, sem `--force`), 1ª rodada | 12/14 tarefas; `api#test` caiu com `[vitest-pool]: Timeout starting forks runner` com os 156 arquivos passando. É o flaky de carga já registrado no handoff |
| `pnpm test` (raiz), 2ª rodada | 15/15 tarefas, 12 do cache. `api` 156 arquivos / 2326 testes, `app` 175 / 1578, `web` 39 / 355, `api:test:emulator` 14 / 322 |

Não remedi `pnpm check` nem o typecheck de `web`, `@repo/sdk` e `@repo/internationalization`: só acrescentei
arquivos de teste em `api` e `app`. Números da etapa anterior no `review.md`.

### Testes criados

- `apps/api/__tests__/accountCheckoutPayment.test.ts`: `GET /account` com o perfil passando pelo
  `userMapper` real a partir de `Timestamp` e pelo `mergeAuthAndFirestore` real. Prova que
  `checkoutPayment.expiresAt` e `lastEventAt` saem em ISO e que o campo não aparece quando o perfil não o tem.
- `apps/app/__tests__/useListPlans.test.tsx`: o hook chama `listPlans({ locale })`, guarda em
  `queryKeys.payments.plans(locale)` e, ao trocar de idioma, busca de novo em vez de reaproveitar o cache do
  outro idioma.

## Critérios de aceite

| # | Critério | Status | Meio |
|---|---|---|---|
| 1 | Sem as três envs, o checkout é o mesmo de antes | ✅ | unit/rota (`paymentsCheckoutRoute`, `paymentsCatalogRoute`, `paymentsPlansRoute`, `toEqual`) |
| 2 | Pendente bloqueia o segundo checkout | ✅ | e2e via API no emulador, perfil gravado pelo webhook real + rota |
| 3 | Pendente expirado ou falho não bloqueia | ✅ | e2e via API (503 `PAYMENTS_PROVIDER_UNAVAILABLE` depois da recusa) + rota |
| 4 | Eventos fora de ordem e reentregues | ✅ | e2e com webhook assinado + rota + `checkoutPaymentState.test.ts` |
| 5 | Eventos sem efeito de estado e assinatura inválida | ✅ | e2e com webhook assinado |
| 6 | `GET /account` em ISO | ✅ | e2e via API + rota nova |
| 7 | Card pendente no lugar dos planos | ✅ | e2e + componente |
| 8 | Falha recente, falha antiga, pendente expirado | ✅ | e2e + componente |
| 9 | Assinatura ativa com pendente | ✅ | e2e + componente |
| 10 | `?checkout=success` encerra a espera | ✅ | e2e (contagem de requisições) + componente |
| 11 | Personificação | ✅ | e2e (browser e API) + componente |
| 12 | Toast do 409 traduzido | ✅ | e2e em pt-br e es; en pela paridade de `apiErrors` |
| 13 | Sino nos 3 idiomas | ✅ | e2e (pt-br, en, es) + `notificationCopy.test.ts` |
| 14 | Planos por idioma | ✅ | hook novo + componente |
| 15 | Regra de moeda no servidor | ✅ | unit/rota (`billingCurrency`, catálogo, plans, checkout) |
| 16 | `/pricing` repassa idioma e país, igual sem envs | ✅ | e2e (log das requisições da web) + `planCatalog`/`pricingPage` |
| 17 | Moeda regional com catálogo real | 🔒 | exige Stripe |
| 18 | Stripe Tax só com a chave, receita sem imposto | ✅ | unit/rota (`paymentsCheckoutRoute`, `paidInvoiceRepository`, `billingSummary`) |
| 19 | Cálculo real de imposto | 🔒 | exige Stripe Tax |
| 20 | Expurgo, arquivamento e exportação | ✅ | unit/rota (`accountErasure`, `usersAdminDeleteBilling`, `accountExportRoute`) |
| 21 | Tema, responsivo e contraste | ✅ | e2e |
| 22 | Métodos assíncronos reais contra o TTL | 🔒 | exige sandbox |

## Decisões de custo de teste

Nenhum teste novo na faixa cara. O único ponto em que a infra era o objeto, o `Timestamp` real no perfil
lido pela recusa e pelo `GET /account`, medi uma vez no emulador pela própria API, e o teste de rota novo
cobre a mesma cadeia (mapper e merge reais) sem emulador. Um teste de emulador fixo provaria o mesmo que o
`userMapper.test.ts` e o teste novo já provam.

| Rota/módulo tocado | Decisão |
|---|---|
| `account/route.ts` (`GET`) | teste novo de rota, com mapper real |
| `useListPlans` / `queryKeys.payments.plans` | teste novo de hook |
| `webhooks/payments` | já coberto por `paymentsWebhookRoute.test.ts` (com a regra real de decisão); o e2e assinado confirmou a verificação de assinatura e a transação |
| `payments/checkout`, `catalog`, `plans` | já cobertos pelas rotas existentes, inclusive o modo degradado com `toEqual` |
| `checkout-payment-state.ts`, `billing-currency.ts`, `billing-state.ts` | já cobertos por testes de lógica pura |
| `user.repository.applyCheckoutPaymentState` | `userRepositoryBilling.test.ts`; a transação em si rodou contra o emulador no e2e |
| `paid-invoice.repository.ts` | `paidInvoiceRepository.test.ts` (inclui o piso 0 do `/review`) |
| `AccountBillingPanel.tsx` | `accountBillingPanel.test.tsx`, 41 casos |
| `planCatalog.ts`, `pricing/page.tsx` | `planCatalog.test.ts`, `pricingPage.test.tsx` |

## Verificar no `/test` (lista do `review.md`)

| Item | Veredito |
|---|---|
| 409 com perfil real semeado com `Timestamp` | **confirmado.** O pendente foi gravado pelo webhook real (`checkout.session.completed`, `payment_status: "unpaid"`, assinado com o segredo do ambiente); no Firestore `expiresAt` é `Timestamp` (7 dias depois do evento). `POST /payments/checkout` → 409 `PAYMENTS_CHECKOUT_PAYMENT_PENDING`, sem chamada à Stripe no log da API. Com `expiresAt` 1 dia no passado e com `failed`: 503 `PAYMENTS_PROVIDER_UNAVAILABLE`, ou seja, passou da recusa. `incomplete`: 409. Toast traduzido: ver critério 12 |
| `GET /account` com `expiresAt` ISO | **confirmado.** Resposta: `"expiresAt":"2026-12-06T04:51:50.000Z","lastEventAt":"2026-11-29T04:51:50.000Z"`. Lacuna de teste fechada com `accountCheckoutPayment.test.ts` |
| Estados da aba (pendente, `incomplete`, falho recente, falho > 7 dias, expirado, personificação, `?checkout=success`) | **confirmado**, texto exato em "Evidências" |
| Sino com as 2 notificações nos 3 idiomas | **confirmado** |
| `/pricing` sem envs igual à de hoje | **confirmado** no que dá para medir sem Stripe: a página muda só por acrescentar `?locale=` (e `country` quando o header vem bem formado) à requisição do catálogo, e o `PlanCard` renderiza igual. A identidade da resposta da API com as envs desligadas está nos testes de rota (`toEqual`) |
| SEPA/ACH e sandbox | **🔒 não verificável** sem conta Stripe de teste |

## Evidências e2e (o texto é a prova; os prints em `test/e2e/` são descartados pelo `.gitignore`)

Catálogo: como não há chave Stripe real, `GET /payments/plans` respondeu 503 (`plans-failed`) e a aba mostrou
"Não foi possível carregar os planos." Para ver os planos, a app apontou para um proxy local de teste que
respondia `/payments/plans` e `/payments/catalog` com um plano fictício (BRL 2990, ou USD 900 para `en`/`US`)
e repassava o resto à API real. O estado da conta, a recusa, o webhook e as notificações passaram sempre
pela API e pelo emulador de verdade.

Aba de cobrança, pt-br, 1440 px:

- **Pendente**: "Pagamento pendente", badge "Aguardando", "A cobrança foi enviada para o seu e-mail e o
  pagamento ainda está sendo confirmado. O prazo depende do método escolhido; a assinatura começa assim que
  o pagamento for confirmado.", botão "Ver faturas". Planos ausentes. Sem `stripeCustomerId`: mesmo texto,
  zero botões no painel. O que vence a tela é o título do card com o badge; o botão é `outline` e fica
  abaixo de um divisor.
- **`incomplete`** (sem `checkoutPayment`): o mesmo card.
- **Falho recente**: "O pagamento não foi concluído e nada foi cobrado. Escolha um plano para tentar de
  novo." acima de "Planos / Pro QA / R$ 29,90 / mês / Assinar". Contraste do texto do alerta: 5,49:1 no
  claro (`rgb(193,52,60)` sobre branco) e 5,27:1 no escuro (`rgb(223,99,101)` sobre `rgb(20,22,27)`).
- **Falho com `expiresAt` 1 dia no passado** e **pendente expirado**: só "Planos" e o card do plano, sem
  alerta nem card pendente.
- **Assinatura `active` + pendente**: "Plano atual / Pro QA / Ativa / R$ 29,90 / mês / Renova em 29 de
  dezembro de 2026 / O último pagamento ainda está sendo compensado. / Gerenciar assinatura".
- **`?checkout=success`**: sem assinatura nem pendente, aviso "Confirmando o pagamento. A assinatura
  aparece aqui em instantes." e 4 `GET /account` em 10 s. Gravei o pendente no emulador com a aba aberta: o
  aviso virou "Pedido recebido. A assinatura começa quando o pagamento for compensado.", o card pendente
  apareceu e houve 0 `GET /account` nos 9 s seguintes. Abrindo a URL já com o pendente: 0 em 10 s.
- **Toast do 409**: com a aba mostrando os planos (estado falho), gravei o pendente e cliquei "Assinar".
  `POST /payments/checkout` → 409; toast "Há um pagamento aguardando compensação. Espere a confirmação antes
  de assinar de novo. (Código do erro: …)". Em es, 390 px, escuro: "Hay un pago pendiente de acreditación.
  Espera la confirmación antes de suscribirte de nuevo. (Código del error: …)".
- **Personificação** (admin do seed → "Painel do usuário" → conta QA): mesmo card pendente, "Ver faturas"
  com `disabled`. `POST /payments/checkout` e `/payments/portal` com os headers de personificação: 403
  `AUTH_REQUEST_IMPERSONATION_READ_ONLY`.
- **Foco**: "Ver faturas" alcançado por Tab fica com `:focus-visible` e anel de 3 px na cor primária a 40%.
  Clicar nele com a Stripe falsa mostra o toast "O serviço de pagamento não respondeu. Tente de novo em
  instantes."

Idiomas e tamanhos:

- **en, escuro, 1440 px**: "Payment pending / Waiting / The payment details were sent to your email and the
  payment is still being confirmed. How long it takes depends on the method you chose; your subscription
  starts as soon as the payment is confirmed. / View invoices".
- **es, 390 px, claro e escuro**: "Pago pendiente / En espera / Los datos del cobro se enviaron a tu correo y
  el pago todavía se está confirmando. El plazo depende del método elegido; la suscripción empieza en
  cuanto se confirme el pago. / Ver facturas". Card de 16 px a 374 px num viewport de 390 px, rolagem
  horizontal 0. A frase quebra em quatro linhas sem cortar palavra e o badge fica na linha do título.
  Falho em es: "El pago no se completó y no se realizó ningún cobro. Elige un plan para intentarlo de
  nuevo.", plano "29,90 BRL / mes", rolagem 0.

Webhook assinado (`generateTestHeaderString` com o segredo gerado para o ambiente):

- `completed` unpaid (sessão B) → 200, pendente; `async_payment_succeeded` (B) → 200, `paid`, aviso;
  `completed` unpaid (C) → pendente; `async_payment_failed` (C) → `failed`, aviso.
- Reentrega do mesmo `evt` de C → `{"ok":true,"duplicate":true}`. `async_payment_succeeded` de C com outro
  id → 200, log `result=skipped`, perfil continua `failed`.
- Avisos gravados: exatamente um `checkoutPaymentConfirmed` e um `checkoutPaymentFailed`.
- `invoice.payment_failed` e `mandate.updated` → 200, logs `webhook-invoice-payment-failed` e
  `webhook-mandate-updated` só com `requestId`. Assinatura que não confere → 400 `VALIDATION_FAILED`.

Sino: pt-br "Pagamento não concluído" (ícone de erro, "O pagamento não foi compensado e nada foi cobrado.
Você pode assinar de novo.") e "Pagamento confirmado" ("O seu pagamento foi compensado e a assinatura está
ativa."); en "Payment not completed" / "Payment confirmed"; es "Pago no completado" / "Pago confirmado". Os
seis apontam para `/<locale>/account?tab=billing`. Em 390 px o popover cabe sem rolagem horizontal.

`/pricing` (web apontando para o proxy, que registrou cada requisição):

- `/pt-br/pricing` sem header → `GET /payments/catalog?locale=pt-br`
- `/en/pricing` com `x-vercel-ip-country: US` → `?locale=en&country=US`
- `/es/pricing` com `BRA` → `?locale=es` (país descartado)
- `/es/pricing` com `us` → `?locale=es&country=US` (o código normaliza para maiúsculas de propósito)
- Render: pt-br claro "R$ 29,90 / mês / Escolher plano"; en escuro "$9.00 / month / Choose plan"; es escuro
  390 px "29,90 BRL / mes / Elegir plan". Rolagem horizontal 0 nos três.

Prints de apoio: `test/e2e/00` a `15` (baseline, falho claro/escuro, toast, pendente nos 3 idiomas e
temas, sino, personificação, foco e `/pricing`).

## Ambiente do e2e

Todas as portas estavam livres no início (3000, 3001, 3002, 3003, 9099, 8080, 4001). Subi e derrubei tudo:
emulador (`pnpm emulators` com o JDK 21 da Zulu), seed do emulador, `api`, `app` e `web` em `next dev` com a
env montada por `buildStackEnv`, mais `STRIPE_SECRET_KEY` falsa e um `STRIPE_WEBHOOK_SECRET` gerado na hora
para a API, e um proxy de teste na porta 3012. A `app` e a `web` foram reiniciadas uma vez para apontar para
o proxy, porque o mock de rede do `agent-browser` não interceptou a requisição cross-origin. Cada processo
rodou num grupo próprio com o PID guardado; no fim encerrei cada grupo pelo PID (SIGINT no emulador) e
fechei as sessões do `agent-browser`. Conferido depois: 3000, 3001, 3002, 3003, 3012, 9099, 8080, 9199, 4001,
4400 e 4500 livres. O harness (proxy, script de estado e de webhook) ficou fora do repo, na pasta temporária
da sessão, e foi apagado.

Uma medição descartada: na primeira sondagem do checkout, o comando que gravava o estado não confirmou a
escrita antes do `POST`, e as três respostas saíram 409. Refiz cada caso lendo o documento antes do `POST`;
os números acima são dessa segunda medição.

## Contas e dados de QA

Só no emulador, que morreu com o processo: `qa-billing-a@example.com`, criada pelo Admin SDK do emulador
com senha gerada na hora (não gravada em arquivo), mais as contas do seed (`admin@example.com`,
`user@example.com`, `user2@example.com`). Nada foi criado em projeto Firebase real nem na Stripe. Nenhuma
entrada nova no `docs/PRE-PRODUCTION.md`.

## Lacunas

| Lacuna herdada | Veredito |
|---|---|
| Teste de rota de `GET /account` com `checkoutPayment` | **fechada aqui** (`accountCheckoutPayment.test.ts`) |
| `useListPlans` sem teste de hook | **fechada aqui** (`useListPlans.test.tsx`) |
| Webhook sem caso assinado para os eventos novos | **fechada em parte**: no e2e os eventos assinados passaram por `constructEvent` e pela transação real no emulador. Continua aberta a forma real do payload (`payment_status`, `subscription`), que só a sandbox mostra |
| Contraste do `Alert` destrutivo | **fechada** (5,49:1 e 5,27:1) |
| Pontos 🔒 de sandbox (Boleto/Pix, `currency_options`, imposto, SEPA/ACH) | **continua aberta**, já no passo 10 do item 12 do `PRE-PRODUCTION.md` |

Observação sem bloqueio: depois do toast do 409, a aba continua mostrando os planos até a página ser
recarregada, porque a resposta de erro não invalida `GET /account`. O servidor recusa de novo a cada clique,
então não há risco de cobrança dupla, só uma tela desatualizada. Fica como sugestão para quem mexer na aba.

## Estado de dev alterado

Nenhum. O emulador foi descartado e nenhuma porta ficou ocupada.
