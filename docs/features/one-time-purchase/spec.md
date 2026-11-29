---
id: one-time-purchase
title: Compra avulsa com acesso vitalício
status: done
value: médio
effort: M
audience: produto
area: [apps/api, apps/app, packages/sdk, packages/internationalization]
mode: subscription
depends_on: []
contends_on: [apps/api/(shared)/lib/billing.ts, apps/api/(shared)/lib/billing-state.ts, apps/api/(shared)/lib/plan-access.ts, apps/api/app/(routes)/webhooks/payments/route.ts, apps/api/(shared)/lib/account-export.ts, "apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountBillingPanel.tsx"]
feature: one-time-purchase
updated: 2026-11-29
---

# Compra avulsa com acesso vitalício

> **Resumo**
> - **O quê:** vender por pagamento único (acesso vitalício, módulo extra, pacote), além da assinatura.
> - **Por quê:** muitos MVPs validam se alguém paga cobrando uma vez, e hoje a API recusa preço avulso.
> - **Status:** `done` em 2026-11-29, mergeada em `main` pela PR #82 (`ce3f847`, 2026-11-29) · valor médio · esforço M · produto. Estava `deferred` desde 2026-10-16
> - **Próximo passo:** nenhum na spec. Entregue em modo degradado: sem preço avulso ativo no Dashboard da Stripe, nada muda para o fork. A sandbox da Stripe fica no passo 11 do item 12 do `docs/PRE-PRODUCTION.md`. Detalhe em "Conferência da entrega", no fim deste arquivo

> **`deferred` em 2026-10-16 — motivo.** A spec altera todo o núcleo de cobrança (catálogo, estado da assinatura,
> gate por plano, webhook e exportação de dados) e nenhum fork pediu venda avulsa até agora. Volta para a fila
> quando um fork precisar cobrar uma vez. A pergunta do estorno (E22 nas decisões estacionadas do `AUDIT.md`, antes D9) fica aberta até lá.

## Problema

O fork só sabe vender assinatura. Um MVP que quer cobrar uma vez (acesso vitalício, um módulo extra, um pacote
fechado) não tem caminho: o preço avulso cadastrado na Stripe some da aba de cobrança e, se alguém tentar comprá-lo
pelo identificador, a API recusa. Para muitos MVPs, cobrar uma vez é a primeira forma de validar se alguém paga,
antes de decidir por recorrência.

Fazer isso por fora do core repete o trecho mais frágil da cobrança: confirmar o pagamento pelo webhook, uma vez só,
e só então liberar o acesso no servidor.

## O que já existe no repo

- `apps/api/(shared)/lib/billing.ts:52-68` — o catálogo lê só `type: "recurring"`; `billing.ts:130-140` abre o
  checkout só com `mode: "subscription"`.
- `apps/api/(shared)/lib/billing-state.ts:63-73` — `toPlanDTO` devolve `null` para preço avulso.
- `docs/PAYMENTS.md:207-208` (era `:208-209` até a PR #64, que tirou uma linha acima) — preço avulso pedido no checkout responde 404 `PAYMENTS_PLAN_NOT_FOUND`;
  `docs/PRE-PRODUCTION.md:701-704` (era `:687-690` até a PR #81 e `:607-610` até a PR #78) avisa o fork de que preço avulso não aparece. *(Âncoras remedidas em 2026-10-16:
  a PR #47 acrescentou texto aos dois documentos; eram `:165-166` e `:513-516`. A do `PRE-PRODUCTION.md` desceu uma
  linha com a PR #49, remedida em 2026-10-19. A PR #52 acrescentou texto antes das duas, e elas desceram de `:199-200`
  e `:518-521` para `:208-209` e `:568-571`, remedidos em 2026-10-20. A PR #57 acrescentou texto antes da do
  `PRE-PRODUCTION.md`, que desceu de `:568-571` para `:604-607`, remedida em 2026-10-23; a do `PAYMENTS.md` não mudou.)*
- `apps/api/app/(routes)/payments/checkout/route.ts:39-46` — o checkout recusa quem já tem assinatura viva. Uma
  compra avulsa não pode herdar essa recusa.
- `apps/api/app/(routes)/webhooks/payments/route.ts:229-267` (era `:211-249` até a PR #78 e `:194-232` até a PR #52) — o webhook trata `checkout.session.completed` só para
  ligar o cliente ao perfil, e já tem idempotência por evento (`paymentEvent`).
- `apps/api/(shared)/lib/plan-access.ts:22-30` — o acesso por recurso vem só dos entitlements da assinatura; o
  `requirePlanApi` e o `PlanGate` da app consomem esse resultado.
- `apps/api/(shared)/lib/billing-summary.ts:128` — a receita do mês na home do admin soma faturas pagas
  (`paidInvoice`), que só a assinatura gera hoje.
- **Lacuna:** não há compra única, registro de compra nem acesso concedido por ela.

## Evidência de mercado

- Nota: [`research/saas-starter-feature-benchmark.md`](../../../specs/reference/research/saas-starter-feature-benchmark.md), adendo de
  2026-10-16, seção "Pagamento avulso".
- Prevalência: **4 de 10** starters (Makerkit, desligado por padrão, com pedidos e assinaturas coexistindo desde a
  versão 2.12.0; Supastarter, com plano vitalício de exemplo; ShipFast; Open SaaS, como pacote de créditos). O
  starter de assinatura da Vercel não suporta e está arquivado.
- Provedor: o guia de fulfillment da Stripe exige webhook (`checkout.session.completed` e, para meio de pagamento
  com confirmação posterior, `checkout.session.async_payment_succeeded`) e entrega "only once per payment", porque
  a função pode ser chamada várias vezes, inclusive ao mesmo tempo.
- Fontes: <https://makerkit.dev/docs/next-supabase-turbo/billing/one-off-payments> ·
  <https://supastarter.dev/docs/nextjs/payments/plans> ·
  <https://docs.stripe.com/checkout/fulfillment.md?payment-ui=stripe-hosted> ·
  <https://docs.stripe.com/billing/entitlements.md?dashboard-or-api=api> (lidas em 2026-10-16).

## Proposta — corte de MVP

- [ ] Um preço avulso ativo na Stripe aparece na aba de cobrança como compra única, separado dos planos de
      assinatura, com nome, valor e recursos de marketing do produto.
- [ ] Comprar abre o checkout de pagamento único, mesmo para quem já tem assinatura viva.
- [ ] A compra é confirmada pelo webhook, inclusive quando o pagamento se confirma depois, e registrada uma vez só,
      mesmo com evento repetido ou simultâneo.
- [ ] A compra paga libera, para sempre, os recursos ligados ao produto, pelo mesmo controle de acesso por recurso
      que a assinatura usa: a API recusa o recurso a quem não comprou, e o `PlanGate` da app se comporta igual.
- [ ] A aba de cobrança lista as compras do usuário (produto, valor, data e situação).
- [ ] As compras entram na exportação de dados do titular e saem no expurgo da conta.

### Fora do corte

- **Créditos e consumo**: a lacuna "Metering / limites de uso / créditos" segue descartada; o pacote de créditos do
  Open SaaS é esse caso.
- **Carrinho com vários itens e compra junto com a assinatura** (o "mixed cart" da Stripe).
- **Compra sem conta** (cliente convidado da Stripe).
- **Cupom, nota fiscal e reembolso pela UI.** O reembolso feito no painel da Stripe é tratado na pergunta abaixo.
- **Receita avulsa na home do admin**: hoje a receita soma faturas; incluir compras avulsas é ajuste do
  `admin-billing-insights`, registrado como risco.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | Tipo de produto avulso no catálogo, tipo de compra, ação de checkout avulso e de listagem das compras. |
| `apps/api` | Catálogo com preços avulsos, checkout de pagamento único, entrega idempotente no webhook, coleção de compras por dono e acesso por recurso que soma assinatura e compras. |
| `apps/app` | Seção de compras avulsas na aba de cobrança. |
| `apps/web` | A página pública já lê o catálogo da Stripe desde [`pricing-page-catalog`](../pricing-page-catalog/spec.md) (PR #47), mas só preços recorrentes (`listPlans`, `billing.ts:52-68`). Mostrar o produto avulso nela exige abrir essa leitura. |
| `packages/*` | i18n: textos da seção e `apiErrors` novos nos três idiomas. |
| Infra/env | Novos eventos no endpoint de webhook de cada fork (`PRE-PRODUCTION.md` §12) e um índice por dono. Nenhuma variável. |

## Riscos e trade-offs

- **De onde vem a lista de recursos de um produto avulso.** O Stripe Entitlements, que o repositório usa, é descrito
  sobre assinatura ("This guide assumes that you're already using Stripe Subscriptions"). Se ele concede recurso
  numa compra avulsa: **não confirmado**. O `/analyze` precisa escolher a fonte e mantê-la única; uma segunda lista
  de recursos dentro do código seria uma fonte a mais para divergir da Stripe.
- **Núcleo de cobrança.** A spec mexe no catálogo, no checkout, no webhook e no acesso por recurso, os mesmos
  arquivos de `billing-subscription` e `plan-entitlements`. Não roda em paralelo com nenhuma spec de cobrança.
- **Receita do admin.** Com compras avulsas, "recebido no mês" deixa de bater com o que a Stripe recebeu, porque só
  soma faturas. Precisa estar escrito na tela ou no `docs/PAYMENTS.md`.
- **Modo `simple`.** A cobrança só liga em modo assinatura (`billing.ts:24-30`). Um fork que só vende avulso precisa
  continuar em `subscription`; o nome do modo passa a enganar (E10).
- **Esforço.** M no limite de G, pelo número de arquivos de cobrança tocados.
- O `/test` prova com o SDK da Stripe simulado; a entrega real fica 🔒, como nas outras specs de cobrança.

## Sinais de pronto

- Com um catálogo de teste que tem um preço recorrente e um avulso, a aba de cobrança mostra os dois em seções
  separadas.
- Um evento simulado de compra paga, entregue duas vezes, gera um registro de compra só e libera o recurso do
  produto para o comprador.
- Um pagamento com confirmação posterior só libera o recurso no evento de confirmação.
- Uma rota protegida por recurso aceita quem comprou e recusa quem não comprou, com o código que a app já traduz.
- A exportação de dados traz as compras; a exclusão da conta apaga o registro local.

## Perguntas em aberto

- Um estorno feito no painel da Stripe deve retirar o acesso? — **recomendação:** sim, no corte, com mais um evento
  no endpoint do fork; sem isso, o acesso vitalício sobrevive ao dinheiro devolvido.

## Conferência da entrega

Fechamento pelo `/spec --close` em 2026-11-29, na branch `feat/cycle-remaining-specs`. PR: #82, mergeada em `main` em 2026-11-29 (`ce3f847`), conferida pelo `/spec --sync` do mesmo dia. Os seis checks da PR passaram; a execução de CI no SHA de merge reprovou no `verify` por um erro não tratado do Vitest atribuído a `apps/app/__tests__/secondFactorChallenge.test.tsx` (1614 de 1614 testes passaram), registrado como achado no `specs/reference/AUDIT.md`.
As âncoras abaixo foram lidas no working tree dessa branch.

A spec estava `deferred` desde 2026-10-16 e saiu do adiamento pelo seu pedido direto, na noite de 2026-11-28, de
levar todas as specs restantes pelo pipeline. O status não foi mudado à mão: a spec passou pelo `/analyze`,
`/develop`, `/review` e `/test` e fecha aqui. A pergunta do estorno (E22) foi resolvida pela recomendação da própria
spec: o estorno total retira o acesso.

A entrega é em modo degradado. A seção de compras avulsas só aparece quando existe um preço **One-off** ativo no
Dashboard da Stripe; sem ele, a aba de cobrança, o checkout de assinatura e o gate por plano ficam como estavam, e
nenhuma variável de ambiente nova foi criada.

### Itens do corte

| item | situação | evidência |
|------|----------|-----------|
| Preço avulso ativo aparece na aba como compra única, separado dos planos, com nome, valor e recursos de marketing | ✅ | catálogo em `apps/api/(shared)/lib/billing.ts:112-127`; DTO em `apps/api/(shared)/lib/billing-state.ts:127-160`; rota `GET /payments/products` em `apps/api/app/(routes)/payments/products/route.ts:16-24`; seção em `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountPurchasesSection.tsx`, montada em `AccountBillingPanel.tsx:385` |
| Comprar abre o checkout de pagamento único, mesmo com assinatura viva | ✅ | `POST /payments/purchases` em `apps/api/app/(routes)/payments/purchases/route.ts:51`; sessão `mode: "payment"` em `billing.ts:273-307`. A rota não consulta a assinatura; recusa só pendente aberto (`route.ts:70-76`) e recompra (`route.ts:92-100`) |
| Compra confirmada pelo webhook, inclusive pagamento posterior, registrada uma vez só | ✅ | `apps/api/app/(routes)/webhooks/payments/route.ts:155` (`reconcilePurchase`), despachado em `checkout.session.completed` e `async_payment_succeeded`/`async_payment_failed` (`:406-452`); transação com leitura das compras do dono em `apps/api/(shared)/repositories/purchase.repository.ts:86-125`; ordem e reentrega em `apps/api/(shared)/lib/purchase-state.ts:74`, `:112`. Corrida pagamento × estorno provada no emulador (`apps/api/__tests__/purchaseTransactions.emulator.test.ts`) |
| Compra paga libera para sempre os recursos do produto pelo mesmo controle de acesso | ✅ | `purchasedFeatures` em `apps/api/(shared)/lib/plan-access.ts:26-35`; regra única em `packages/sdk/src/types/payments/plan-access.ts:34-47`, usada pela API (`plan-access.ts:42`) e pelo `PlanGate` (`apps/app/shared/components/ui/PlanGate.tsx:52`) |
| Aba lista as compras (produto, valor, data, situação) | ✅ | `GET /payments/purchases` em `purchases/route.ts:39-40`; tabela com `onRefresh` e selo de situação em `AccountPurchasesSection.tsx:25-32`, `:65-130` |
| Compras na exportação e fora no expurgo | ✅ | `apps/api/(shared)/lib/account-export.ts:75-92`, `:157`, `:171`, `:199`; `apps/api/(shared)/lib/account-erasure.ts:214`, `:240-241`; `purchase.repository.ts:223-224` |
| Estorno total retira o acesso (E22) | ✅ | `charge.refunded` em `webhooks/payments/route.ts:205-240` e `:455`; `purchase.repository.ts:153` (`markRefunded`, com marcador para estorno que chega antes da compra) |

Contrato no SDK: `packages/sdk/src/actions/payments/action.ts:86-109` (`listOneTimeProducts`, `listPurchases`,
`createPurchase`). Erros novos nos três idiomas em `packages/internationalization/translations/packages/shared/utils.ts:108-109`,
`:331-332`, `:557-558`.

### Resultado do `/test`

25 critérios: **24 ✅, 0 ❌, 1 🔒**. O 🔒 é a sandbox da Stripe (preço One-off, Features ligadas ao produto,
`charge.refunded` no endpoint), com roteiro no passo 11 do item 12 do `docs/PRE-PRODUCTION.md`. Houve uma volta
`/test` ↔ `/review`: a rodada 1 achou dois textos errados (o card de pagamento pendente falando em assinatura para
uma compra avulsa e as falhas da seção dizendo "planos") e o botão "Atualizar" relendo só a lista; o revisor corrigiu
os três e o reteste, com webhook assinado de verdade, confirmou. O gate final da branch (`lint`, `typecheck`, `test`,
`test:emulator`) passou em 31/31 tarefas. Testes novos: `apps/api/__tests__/purchaseTransactions.emulator.test.ts`,
`apps/app/__tests__/purchaseHooks.test.tsx` e casos novos em `apps/app/__tests__/accountPurchasesSection.test.tsx`.
Detalhe em `test/report.md` desta pasta.

### Deriva

Nenhuma decisão corta item do corte. As que divergem do texto da spec ou preenchem o que ela deixou aberto, todas
registradas em "Perguntas em aberto" do `analyze/plan.md`:

1. **Rotas próprias.** O checkout avulso é `POST /payments/purchases` e o catálogo avulso é `GET /payments/products`.
   O checkout de assinatura e o `GET /payments/catalog` não mudaram.
2. **Fonte dos recursos.** São as Product Features do produto no Dashboard, lidas na rota de checkout e congeladas
   nos metadados da sessão; o webhook não relê a Stripe. Mudar as Features depois não altera compras já feitas.
3. **Compra não vale como assinatura.** Ela satisfaz só requisito por recurso (`{ feature }`); requisito `{}` continua
   pedindo assinatura viva.
4. **Um pagamento pendente por conta.** Compra e assinatura dividem o slot `checkoutPayment` criado por
   `international-billing`; um Boleto de compra em aberto impede assinar até ser pago ou expirar.
5. **Recompra recusada.** 409 `PAYMENTS_PURCHASE_ALREADY_OWNED` enquanto houver compra paga do produto; depois do
   estorno, pode comprar de novo.
6. **Estorno parcial e disputa só geram log.** Só o estorno total (`refunded: true`) retira o acesso.
7. **Preço com valor livre recusado.** Preço `custom_unit_amount` não entra no catálogo avulso, porque o comprador
   escolheria quanto paga por acesso vitalício.
8. **Landing fora do corte.** A `/pricing` da `apps/web` continua lendo só preços recorrentes; a tabela de camadas
   citava a landing, mas nenhum item do corte pedia.
9. **Receita avulsa no admin fora do corte**, como a spec já previa. Checkout `mode: "payment"` não gera fatura, e o
   `docs/PAYMENTS.md:365` avisa que "recebido no mês" não soma compras.

### Pendências de infra

Passo 11 do item 12 do `docs/PRE-PRODUCTION.md` (`:794` em diante), com o item no checklist em `:659-660`: criar o
preço One-off e ligar as Features ao produto, acrescentar `charge.refunded` ao endpoint de webhook e arquivar preços
avulsos ativos que não são para venda, porque eles passam a aparecer na aba.
