---
id: checkout-return-sync
title: Confirmar a assinatura na volta do checkout, sem depender só do webhook
status: approved
value: médio
effort: P
audience: confianca
area: [apps/api, apps/app, packages/sdk]
mode: subscription
depends_on: []
contends_on: [apps/api/(shared)/lib/billing.ts, "apps/api/app/(routes)/webhooks/payments/route.ts", "apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/useCheckoutConfirmation.tsx", "apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountBillingPanel.tsx"]
feature: -
updated: 2026-11-29
---

# Confirmar a assinatura na volta do checkout, sem depender só do webhook

> **Resumo**
> - **O quê:** quando a pessoa volta do checkout da Stripe, a API consulta a sessão e grava a assinatura se o webhook
>   ainda não chegou, com o mesmo código idempotente do webhook.
> - **Por quê:** hoje quem acabou de pagar fica olhando "aguardando confirmação" por até 30 segundos, e sai sem plano se
>   o webhook atrasar.
> - **Status:** `approved` · valor médio · esforço P · confianca
> - **Próximo passo:** `/analyze checkout-return-sync`, a spec escolhida para a rodada de 2026-11-29. O corte foi
>   reconferido no código nesse dia e nada dele existe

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

- Nota: [`reference/research/client-errors-and-billing-sync.md`](../reference/research/client-errors-and-billing-sync.md)
- Requisito de provedor: a Stripe chama de recomendado disparar o fulfillment também na página de volta, porque
  "webhooks can sometimes be delayed", e avisa que a função pode ser chamada várias vezes ao mesmo tempo.
- Fontes: <https://docs.stripe.com/checkout/fulfillment.md?ui=full-page> · <https://docs.stripe.com/webhooks>

## Proposta — corte de MVP

- [ ] A volta do checkout de assinatura leva o id da sessão, e a API, ao receber esse id da própria pessoa, consulta a
      Stripe e grava assinatura e recursos se ainda não estiverem gravados.
- [ ] O webhook e a volta usam a mesma gravação; rodar as duas ao mesmo tempo produz um único estado e uma única
      notificação.
- [ ] A API recusa um id de sessão que não pertence ao customer de quem chama.
- [ ] Pagamento ainda em processamento (Boleto, Pix, débito) continua aparecendo como pendente, como hoje.
- [ ] Em desenvolvimento sem `stripe listen`, assinar com cartão de teste libera o plano ao voltar.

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
- Disputa o `billing.ts` com [`checkout-trial-promotion-codes`](checkout-trial-promotion-codes.md): as duas não rodam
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
