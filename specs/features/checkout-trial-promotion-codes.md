---
id: checkout-trial-promotion-codes
title: Período de teste e código promocional no checkout
status: approved
value: médio
effort: P
audience: produto
area: [apps/api, apps/app, packages/internationalization]
mode: subscription
depends_on: []
contends_on: [apps/api/(shared)/lib/billing.ts, "apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountBillingPanel.tsx"]
feature: -
updated: 2026-11-29
---

# Período de teste e código promocional no checkout

> **Resumo**
> - **O quê:** o fork liga, por configuração, dias de teste grátis na assinatura e um campo de código promocional no
>   checkout da Stripe.
> - **Por quê:** são as duas alavancas de conversão mais comuns de um MVP pago, e hoje exigem mexer no código de
>   checkout de cada fork.
> - **Status:** `approved` · valor médio · esforço P · produto
> - **Próximo passo:** `/analyze checkout-trial-promotion-codes`

## Problema

Quem lança um produto pago quer oferecer 7 ou 14 dias grátis e distribuir cupons de lançamento. No core, o checkout de
assinatura não aceita nenhum dos dois, e o fork precisa editar a criação da sessão de Checkout. O backlog descartou o
tema em 2026-09-26 dizendo que o Customer Portal cobria trial e cupom; a documentação da Stripe mostra que não: o
portal não cria trial, e o código promocional dele só vale ao trocar de plano. É esse o argumento novo para reabrir.

## O que já existe no repo

- `apps/api/(shared)/lib/billing.ts:239-245`: a sessão de assinatura em `mode: "subscription"`, sem
  `subscription_data.trial_period_days` nem `allow_promotion_codes`.
- `apps/api/(shared)/lib/subscription-notifications.ts:13`: `trialing` já conta como assinatura ativa.
- `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountBillingPanel.tsx:57`: a aba de
  cobrança trata `trialing` como ativa, sem dizer quando o teste acaba.
- `apps/api/app/(routes)/webhooks/payments/route.ts:476-478`: os eventos de assinatura já atualizam o perfil.
- **Lacuna:** nenhuma configuração de trial ou cupom, e a interface não mostra o fim do teste.

## Evidência de mercado

- Nota: [`reference/research/organization-billing-and-workspaces.md`](../reference/research/organization-billing-and-workspaces.md)
- Prevalência: trial em 3 de 5 starters (Vercel `nextjs/saas-starter`, Makerkit, Supastarter); código promocional em
  3 de 5 (Vercel, Makerkit, Open SaaS).
- Fontes: <https://docs.stripe.com/payments/checkout/free-trials.md?ui=full-page> ·
  <https://docs.stripe.com/payments/checkout/discounts.md?ui=full-page> ·
  <https://docs.stripe.com/customer-management/configure-portal>

## Proposta — corte de MVP

- [ ] Com os dias de teste configurados no metadado do preço, a assinatura nova começa em teste e a pessoa vê na aba de cobrança a data em
      que o teste acaba.
- [ ] Quem já teve assinatura não ganha um segundo teste.
- [ ] Com o código promocional ligado, o checkout mostra o campo de código; o desconto aparece na Stripe e na fatura.
- [ ] Sem configuração, o checkout se comporta como hoje.

### Fora do corte

- Teste sem cartão (`payment_method_collection=if_required`): pede decidir entre cancelar e pausar no fim do teste.
- Aviso próprio antes do fim do teste: a Stripe manda o lembrete por e-mail quando configurado no Dashboard.
- Cupom aplicado automaticamente por link ou campanha.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | o DTO da assinatura passa a trazer o fim do teste, se ainda não trouxer |
| `apps/api` | criação da sessão de assinatura; leitura da configuração |
| `apps/app` | linha "teste até" na aba de cobrança |
| `apps/web` | a página de preços pode citar o teste; decisão do `/analyze` |
| `packages/*` | i18n da linha nova |
| Infra/env | metadado de dias de teste no preço da Stripe; uma variável opcional, ou outro metadado, liga o campo de código promocional (o `/analyze` decide) |

## Riscos e trade-offs

- As bandeiras de cartão têm regras para trial e promoção; a Stripe aponta a página de conformidade, que esta rodada
  não leu. O fork que ligar o teste precisa ler.

## Sinais de pronto

- Com 14 dias configurados, a assinatura nova aparece como `trialing` e a aba mostra a data do fim.
- Cancelar e assinar de novo não reabre o teste.
- Um código criado no Dashboard da Stripe dá desconto no checkout.

## Decisões da triagem (2026-11-29)

- Os dias de teste ficam num metadado do preço na Stripe, e cada plano tem o seu. O catálogo já mora na Stripe, então
  o fork configura o teste no mesmo lugar em que cria o preço. Sem o metadado, o plano não tem teste.

## Perguntas em aberto

Nenhuma.
