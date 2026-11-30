---
id: checkout-trial-promotion-codes
title: Período de teste e código promocional no checkout
status: done
value: médio
effort: P
audience: produto
area: [apps/api, apps/app, packages/internationalization]
mode: subscription
depends_on: []
contends_on: [apps/api/(shared)/lib/billing.ts, apps/api/(shared)/lib/billing-state.ts, "apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountBillingPanel.tsx"]
feature: checkout-trial-promotion-codes
updated: 2026-11-29
---

# Período de teste e código promocional no checkout

> **Resumo**
> - **O quê:** o fork liga, por configuração, dias de teste grátis na assinatura e um campo de código promocional no
>   checkout da Stripe.
> - **Por quê:** são as duas alavancas de conversão mais comuns de um MVP pago, e hoje exigem mexer no código de
>   checkout de cada fork.
> - **Status:** `done` em 2026-11-29 · valor médio · esforço P · produto · feature `checkout-trial-promotion-codes`,
>   PR #84 (`554d832`)
> - **Próximo passo:** nenhum no código. Falta medir o roteiro com a sandbox da Stripe, no item 12 do
>   `docs/PRE-PRODUCTION.md`

## Problema

Quem lança um produto pago quer oferecer 7 ou 14 dias grátis e distribuir cupons de lançamento. No core, o checkout de
assinatura não aceita nenhum dos dois, e o fork precisa editar a criação da sessão de Checkout. O backlog descartou o
tema em 2026-09-26 dizendo que o Customer Portal cobria trial e cupom; a documentação da Stripe mostra que não: o
portal não cria trial, e o código promocional dele só vale ao trocar de plano. É esse o argumento novo para reabrir.

## O que já existe no repo

- `apps/api/(shared)/lib/billing.ts:260-271`: a sessão de assinatura em `mode: "subscription"`, sem
  `subscription_data.trial_period_days` nem `allow_promotion_codes`. Desde a PR #83 a volta já leva o `session_id`
  (`:67-70`).
- `apps/api/(shared)/lib/subscription-notifications.ts:13`: `trialing` já conta como assinatura ativa.
- `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountBillingPanel.tsx:58`: a aba de
  cobrança trata `trialing` como ativa, sem dizer quando o teste acaba.
- `apps/api/app/(routes)/webhooks/payments/route.ts:184-193`: os eventos de assinatura já atualizam o perfil, por
  `reconcileSubscription`, que a PR #83 levou para `apps/api/(shared)/lib/billing-sync.ts:239`, comum ao webhook e à
  volta do checkout.
- `apps/api/(shared)/lib/billing-state.ts:67-84`: `toSubscriptionState` monta o estado gravado no perfil a partir da
  assinatura da Stripe; é onde o fim do teste entraria, ao lado de `currentPeriodEnd`.
- **Lacuna:** nenhuma configuração de trial ou cupom, e a interface não mostra o fim do teste.

## Evidência de mercado

- Nota: [`reference/research/organization-billing-and-workspaces.md`](../../../specs/reference/research/organization-billing-and-workspaces.md)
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

## Conferência da entrega

Conferido no working tree da branch `feat/checkout-trial-promotion-codes` em 2026-11-29, depois do `/test` com
`test = done`. PR: #84, mergeada em 2026-11-30 às 02:10 UTC (23:10 de 2026-11-29 no horário local) como `554d832`.
O CI no SHA de merge passou nos seis jobs (`gh run 46339222211`), conferido pelo `/spec --sync` da mesma noite.

| Item do corte | Evidência |
|---------------|-----------|
| Dias de teste no metadado do preço; a assinatura nova começa em teste e a aba mostra o fim | `trialDaysOf` lê `metadata.trial_period_days` e aceita inteiros de 1 a 730 (`apps/api/(shared)/lib/billing-state.ts:97-110`); a rota passa os dias para a sessão (`apps/api/app/(routes)/payments/checkout/route.ts:75-79`, `:104`), que grava `subscription_data.trial_period_days` (`apps/api/(shared)/lib/billing.ts:295-297`). O snapshot guarda `trialEnd` (`billing-state.ts:87-88`), o mapper normaliza para ISO (`apps/api/(shared)/mappers/user.mapper.ts:132`) e o SDK expõe o campo (`packages/sdk/src/types/payments/payments.ts:41-42`, `:53`). A aba troca a linha para "Teste grátis até {date}" em `AccountBillingPanel.tsx:155-166`, com a chave `trialEndsOn` nos três idiomas (`packages/internationalization/translations/apps/app/pages/common/account.ts:290`, `:679`, `:1069`) |
| Quem já teve assinatura não ganha um segundo teste | `isTrialEligible` recusa perfil com `subscriptionId` gravado e cliente Stripe com qualquer assinatura no histórico (`billing.ts:44-63`); testes em `apps/api/__tests__/paymentsCheckoutRoute.test.ts:664`, `:679` e `:732` (falha ao consultar o histórico responde 503 sem criar sessão) |
| Com o código promocional ligado, o checkout mostra o campo | `BILLING_PROMOTION_CODES_ENABLED` em `apps/api/env.ts:46` e `:85-86`; `isPromotionCodesEnabled` (`billing.ts:40-42`) põe `allow_promotion_codes: true` só na sessão de assinatura (`billing.ts:304`). Testes em `paymentsCheckoutRoute.test.ts:748` e `:759`, `apps/api/__tests__/billingPromotionCodesEnv.test.ts`, e `paymentsPurchasesRoute.test.ts:313` prova que a compra avulsa não recebe o campo |
| Sem configuração, o checkout se comporta como hoje | metadado ausente ou inválido não altera a sessão (`paymentsCheckoutRoute.test.ts:715`, com `""`, `"0"`, `"-1"`, `"14.5"`, `"abc"`, `"731"`); variável vazia ou diferente de `"true"` esconde o campo (`:759`); a sessão base continua igual (`:541`) |

**Placar do `/test`** (`docs/features/checkout-trial-promotion-codes/test/report.md`): 10 critérios ✅, nenhum ❌ e
3 🔒. A linha do card foi medida nas três variantes (em teste, em teste com cancelamento agendado, sem `trialEnd`), nos
três idiomas, em light, dark e 390 px. `GET /account` devolveu `trialEnd` em ISO, e sem Stripe a rota de checkout
respondeu 503 `PAYMENTS_NOT_CONFIGURED`. O `pnpm test` da raiz passou.

**Os 3 🔒 dependem só da sandbox da Stripe:** a assinatura nova nascer `trialing` no Checkout real, cancelar e assinar de
novo cobrar no primeiro dia, e o código criado no Dashboard reduzir o total e aparecer na fatura. O código dos três
existe e tem teste de rota com mock da Stripe. É pré-requisito manual de infra, não falha da entrega, e o roteiro está
no item 12 do `docs/PRE-PRODUCTION.md` (`:818-840`) e em `test/criterios-aceite.md`.

**Deriva.** Nenhuma no corte. Duas escolhas do `/analyze` ficam registradas por estarem abertas na spec: o campo de
código promocional é ligado por variável de ambiente, não por metadado, e vale só para assinatura. O teto de 730 dias
segue o limite da Stripe e não estava na spec.

**Pendências de infra:** o metadado `trial_period_days` no preço, o cupom e o código no Dashboard, a variável
`BILLING_PROMOTION_CODES_ENABLED="true"` e a leitura das regras de conformidade das bandeiras, todos opcionais e
descritos no item 12 do `docs/PRE-PRODUCTION.md`. Sem eles, o checkout é o de antes.
