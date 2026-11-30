---
id: checkout-return-sync
title: Confirmar a assinatura na volta do checkout, sem depender só do webhook
status: done
value: médio
effort: P
audience: confianca
area: [apps/api, apps/app, packages/sdk]
mode: subscription
depends_on: []
contends_on: [apps/api/(shared)/lib/billing.ts, "apps/api/app/(routes)/webhooks/payments/route.ts", "apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/useCheckoutConfirmation.tsx", "apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountBillingPanel.tsx"]
feature: checkout-return-sync
updated: 2026-11-29
---

# Confirmar a assinatura na volta do checkout, sem depender só do webhook

> **Resumo**
> - **O quê:** quando a pessoa volta do checkout da Stripe, a API consulta a sessão e grava a assinatura se o webhook
>   ainda não chegou, com o mesmo código idempotente do webhook.
> - **Por quê:** hoje quem acabou de pagar fica olhando "aguardando confirmação" por até 30 segundos, e sai sem plano se
>   o webhook atrasar.
> - **Status:** `done` em 2026-11-29 · valor médio · esforço P · confianca · feature `checkout-return-sync`, PR #83
>   (`53e2732`)
> - **Próximo passo:** nenhum no código. Falta medir o roteiro com a sandbox da Stripe (ver "Conferência da entrega")

## Problema

A assinatura só é gravada pelo webhook. A aba de cobrança, na volta com `checkout=success`, relê a conta a cada 3
segundos, no máximo dez vezes. Se o webhook demora mais que isso, por fila na Stripe, por um deploy no meio ou por falha
de entrega que a Stripe só retenta mais tarde, a pessoa pagou e vê a tela sem plano. Em produção a Stripe retenta a
entrega por até três dias. Em desenvolvimento, sem o `stripe listen` rodando, o webhook nunca chega. A Stripe diz que o
webhook é obrigatório e recomenda processar também na página de volta, para quem está presente receber o acesso na hora.

## O que já existe no repo

- `apps/api/(shared)/lib/billing.ts:63-64`, `:245`: a volta da assinatura é `?tab=billing&checkout=success`, sem
  `session_id`.
- `apps/api/(shared)/lib/billing.ts:74-78`: a volta da compra avulsa já leva `session_id={CHECKOUT_SESSION_ID}`.
- `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/useCheckoutConfirmation.tsx:5-6`: 3 segundos
  entre leituras, dez tentativas.
- `apps/api/app/(routes)/webhooks/payments/route.ts:407`, `:561-566`: o webhook trata `checkout.session.completed` e
  descarta evento repetido pelo id.
- `apps/api/app/(routes)/webhooks/payments/route.ts:264`, `:368`, `:476-478`: a assinatura e os recursos são gravados
  por `reconcileSubscription` e `reconcileEntitlements`, funções locais do arquivo da rota, a partir dos eventos
  `customer.subscription.*`. O `checkout.session.completed` só liga o customer (`:408`) e, quando o pagamento fica
  `unpaid`, grava o estado pendente (`:409-410`).
- `apps/api/(shared)/lib/checkout-payment-state.ts:38-56`: o estado de pagamento pendente (Boleto, Pix, débito), que
  `international-billing` entregou. O item 4 do corte já é o comportamento de hoje e só precisa continuar assim.
- `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountBillingPanel.tsx:405-419`: é aqui
  que a aba lê `checkout=success` e liga a releitura.
- `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountPurchasesSection.tsx:158-170`: a
  volta da compra avulsa recebe o `session_id`, mas também só relê a lista, sem consultar a Stripe.
- `docs/PAYMENTS.md:66-67`: o fluxo documentado depende só do webhook.
- **Lacuna:** nenhuma consulta à Stripe na volta; nenhuma função de reconciliação compartilhada entre a volta e o
  webhook.

## Evidência de mercado

- Nota: [`reference/research/client-errors-and-billing-sync.md`](../../../specs/reference/research/client-errors-and-billing-sync.md)
- Requisito de provedor: a Stripe chama de recomendado disparar o fulfillment também na página de volta, porque
  "webhooks can sometimes be delayed", e avisa que a função pode ser chamada várias vezes ao mesmo tempo.
- Fontes: <https://docs.stripe.com/checkout/fulfillment.md?ui=full-page> · <https://docs.stripe.com/webhooks>

## Proposta — corte de MVP

- [x] A volta do checkout de assinatura leva o id da sessão, e a API, ao receber esse id da própria pessoa, consulta a
      Stripe e grava assinatura e recursos se ainda não estiverem gravados.
- [x] O webhook e a volta usam a mesma gravação; rodar as duas ao mesmo tempo produz um único estado e uma única
      notificação.
- [x] A API recusa um id de sessão que não pertence ao customer de quem chama.
- [x] Pagamento ainda em processamento (Boleto, Pix, débito) continua aparecendo como pendente, como hoje.
- [x] Em desenvolvimento sem `stripe listen`, assinar com cartão de teste libera o plano ao voltar.

### Fora do corte

- Ressincronização periódica de todas as assinaturas com a Stripe.
- Botão do admin para forçar a sincronização de uma conta.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | uma ação de confirmação da sessão |
| `apps/api` | URL de volta, rota de confirmação, extração da gravação do webhook para uma função comum |
| `apps/app` | a aba de cobrança chama a confirmação antes de começar a reler |
| `apps/web` | N/A |
| `packages/*` | nenhum, além de um código de erro se a sessão não pertencer à pessoa |
| Infra/env | nenhuma |

## Riscos e trade-offs

- Duas portas de escrita para o mesmo estado; sem idempotência, a notificação de assinatura ativa sai duas vezes.
- Uma chamada a mais à Stripe por checkout concluído; irrelevante para o limite de taxa da API da Stripe num MVP.
- Disputa o `billing.ts` com [`checkout-trial-promotion-codes`](../checkout-trial-promotion-codes/spec.md): as duas não rodam
  em paralelo.
- Extrair a gravação do webhook mexe no arquivo da rota de webhook, que concentra os eventos de cobrança. Por isso ele
  entrou no `contends_on` em 2026-11-29, junto com o `AccountBillingPanel.tsx`, onde a aba chama a confirmação.

## Sinais de pronto

- Com o webhook parado, assinar com cartão de teste e voltar mostra o plano ativo na primeira leitura.
- Com o webhook ligado, a assinatura aparece uma vez na trilha e uma notificação chega ao sino.
- Um id de sessão de outra pessoa recebe recusa por código de erro.

## Perguntas em aberto

- Confirmar na volta também a compra avulsa, que já recebe o `session_id`? — **recomendação:** sim, se a mesma função
  servir; senão, fica para depois.

## Conferência da entrega

Conferido no working tree da branch `feat/checkout-return-sync` em 2026-11-29, depois do `/test` com `test = done`.
PR: #83, mergeada em 2026-11-29 às 23:44 UTC como `53e2732`. O CI no SHA de merge passou nos seis jobs
(`gh run 46324928246`), conferido pelo `/spec --sync` da mesma noite.

| Item do corte | Evidência |
|---------------|-----------|
| A volta da assinatura leva o id da sessão e a API consulta a Stripe e grava | `apps/api/(shared)/lib/billing.ts:67-70` (`subscriptionSuccessUrl` com `session_id={CHECKOUT_SESSION_ID}`); rota `apps/api/app/(routes)/payments/checkout/confirm/route.ts:37-90` (`requireCommonPanelApi`, `retrieveCheckoutSession`, `syncCheckoutSession` quando `status === "complete"`); `packages/sdk/src/actions/payments/action.ts:68` (`confirmCheckout`); a aba chama em `AccountBillingPanel.tsx:382-385` pelo hook `(hooks)/useConfirmCheckoutSession.tsx:12-40`, que espera `sdkAuthorized` |
| Webhook e volta usam a mesma gravação, com um só estado | `apps/api/(shared)/lib/billing-sync.ts` extraído do webhook; a rota do webhook importa `reconcileSubscription`, `reconcileEntitlements`, `reconcilePurchase` e `reconcileCheckoutPayment` em `webhooks/payments/route.ts:15-20`; `applySubscriptionState` devolve o `previous` lido dentro da transação (`user.repository.ts:113-139`), e `billing-sync.ts:249-280` decide aviso e trilha a partir dele. Testes: `billingSync.test.ts:278` e `:287` |
| A API recusa sessão de outro customer | `billing-sync.ts:338-348` (`isSessionOwnedBy`); a rota responde 404 `PAYMENTS_CHECKOUT_SESSION_NOT_FOUND` com o mesmo corpo para sessão inexistente e de outra pessoa (`paymentsCheckoutConfirmRoute.test.ts:362`); código traduzido nos três idiomas em `translations/packages/shared/utils.ts:108`, `:333`, `:561` |
| Pagamento em processamento continua pendente | `billing-sync.ts:381-383` grava `checkoutPayment` como `pending` quando `payment_status === "unpaid"` e não lista recursos; teste `billingSync.test.ts:318` |
| Em desenvolvimento sem `stripe listen`, cartão de teste libera o plano ao voltar | o caminho não depende do webhook: a rota lê a sessão na Stripe e grava. Ela exige `isBillingEnabled()` (`billing.ts:28-34`), então o `.env` da API precisa de `STRIPE_WEBHOOK_SECRET` preenchido mesmo sem o listener. Não medido: ver abaixo |

A pergunta em aberto da spec (confirmar também a compra avulsa) entrou pela recomendação: `purchaseReturnUrl` leva o
`session_id` (`billing.ts:76-84`), `syncCheckoutSession` grava a compra (`billing-sync.ts:384-389`) e a seção de compras
chama o mesmo hook (`AccountPurchasesSection.tsx:162-178`).

**Placar do `/test`** (`docs/features/checkout-return-sync/test/report.md`, reteste depois da correção do
`sdkAuthorized`): 16 itens, nenhum ❌. Oito passaram por teste ou medição ao vivo (URL de volta, webhook sem mudança,
corpo inválido, sessão aberta ou expirada, autorização na borda, modo degradado, personificação, uma chamada autenticada
por volta). Sete passaram por teste com mock e têm a parte contra a Stripe 🔒 (gravação sem webhook, não sobrescrever o
webhook, uma ativação na trilha, dono da sessão ao vivo, pendente, compra avulsa, estado "confirmado" nos temas e
idiomas). Um ficou 🔒 inteiro: o item 15, desenvolvimento sem `stripe listen`. O roteiro manual F1 a F3 (plano ativo sem
listener, uma só ativação com o webhook ligado, compra avulsa sem listener) também ficou 🔒, porque a máquina do `/test`
não tinha chaves de sandbox nem a `stripe` CLI. A primeira rodada do `/test` reprovou porque a confirmação saía sem
token em 3 de 11 cargas; o `/review` corrigiu e o reteste mediu 28 `POST`, todos com token.

**Por que fecha com F1 a F3 em aberto.** O código das cinco capacidades existe e está coberto por teste de unidade e de
rota. Sem Stripe configurada, a rota responde 503 `PAYMENTS_NOT_CONFIGURED` e a aba mostra o mesmo placeholder de antes,
então o modo degradado também existe. O que falta é medir contra a conta Stripe, e as chaves e o endpoint de que isso
depende já são pré-requisito do item 12 do `docs/PRE-PRODUCTION.md`. O roteiro está em
`docs/features/checkout-return-sync/test/criterios-aceite.md`. Ressalva: até a data desta conferência, o
`PRE-PRODUCTION.md` não tem uma linha 🔒 própria para esse roteiro, como tem para o pagamento assíncrono (passo 10) e a
compra avulsa (passo 11). A própria PR #83 acrescentou essa linha ao checklist do item 12 (`docs/PRE-PRODUCTION.md:661-664`), então a
ressalva não vale mais em `main`.

**Deriva.** O sinal de pronto "com o webhook ligado, uma notificação chega ao sino" não vale para o código entregue. A
primeira ativação de uma assinatura não gera aviso no sino, por regra anterior a esta spec
(`apps/api/(shared)/lib/subscription-notifications.ts:41-60`: o checkout já confirma a assinatura para a pessoa). O
plano manteve zero avisos de propósito, e o teste `billingSync.test.ts:278` ("primeira ativação: uma linha na trilha
com chave da volta, nenhum aviso") trava isso. A spec errou ao escrever o sinal; a garantia que importava, não duplicar
nada quando volta e webhook chegam juntos, vale para a trilha de auditoria e para os avisos que existem.

**Pendências de infra:** nenhuma nova. A medição em sandbox depende das mesmas chaves `STRIPE_SECRET_KEY` e
`STRIPE_WEBHOOK_SECRET` do item 12 do `PRE-PRODUCTION.md`.
