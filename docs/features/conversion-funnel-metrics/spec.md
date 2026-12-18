---
id: conversion-funnel-metrics
title: Funil visita, cadastro e pagamento medido no GA4 e resumido no admin
status: done
value: médio
effort: M
audience: produto
area: [packages/analytics, apps/app, apps/api, packages/sdk, packages/internationalization, docs]
mode: subscription
depends_on: []
contends_on: [packages/analytics/events.ts, apps/api/(shared)/lib/billing-summary.ts]
feature: conversion-funnel-metrics
updated: 2026-12-17
---

# Funil visita, cadastro e pagamento medido no GA4 e resumido no admin

> **Resumo**
> - **O quê:** a compra confirmada (assinatura ou avulsa) passa a gerar os eventos de e-commerce do GA4, o que fecha o
>   funil visita, cadastro, pagamento num relatório só; a home do admin mostra cadastros e primeiros pagamentos do mês
>   contra o mês anterior; a documentação diz onde ler churn e retenção, que a Stripe já calcula.
> - **Por quê:** a regra de congelar o fork que não vende em 90 dias precisa de um número de conversão, e hoje o
>   analytics para no cadastro.
> - **Status:** `done` (fechada na branch em 2026-12-17; em `main` pela PR #96, `39ea92b`) · valor médio · esforço M · produto
> - **Próximo passo:** nenhum. O `/spec --sync` de 2026-12-17 confirmou o merge e o CI verde nos seis jobs

## Problema

O dono de um portfólio decide manter ou congelar cada fork pelo funil: quantos visitam, quantos se cadastram, quantos
pagam. O core mede a primeira etapa (GA4 e Vercel Analytics, com consentimento) e a segunda (evento `sign_up`), mas não
a terceira. No admin, o resumo de cobrança mostra receita do mês e ativações recentes, sem a contagem de quantos
pagaram pela primeira vez no mês nem a comparação com o mês anterior. Churn e retenção não existem no app, e a
documentação não aponta onde lê-los.

**Por que o descarte anterior foi revisto.** O `AUDIT.md` descartou "Eventos de produto além de `sign_up` e
`generate_lead`" porque "o funil depende do produto de cada fork". Isso vale para os eventos de domínio. O evento de
pagamento não depende de domínio: todo fork que cobra passa pelo mesmo checkout do core. A spec propõe só esse evento.

## O que já existe no repo

- `packages/analytics/events.ts:1-4`, `:20-31`: `sign_up` e `generate_lead`, enviados no navegador só com consentimento
  de analytics; `:6` proíbe dado pessoal nos parâmetros.
- `packages/analytics/provider.tsx:136`, `:163-166` e `packages/analytics/consent.ts:82-135`: GA4 e Vercel Analytics
  montados só depois do consentimento; Consent Mode v2 com sinais de anúncio negados.
- `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/useConfirmCheckoutSession.tsx:18-37`: a
  volta do checkout confirma a sessão uma vez por `sessionId`; é o ponto em que a compra fica certa no navegador.
- `apps/api/(shared)/lib/billing-summary.ts:117-150`: resumo do admin com receita do mês por moeda, contagem por plano
  e as cinco últimas ativações.
- `apps/api/(shared)/repositories/subscription-activation.repository.ts:13`, `:52`: uma ativação por primeira fatura,
  com `activatedAt`.
- `packages/sdk/src/types/user/user.ts:51`: `createdAt` no perfil, base para cadastros por mês.
- `docs/PAYMENTS.md:528-529`: MRR e churn declarados fora do corte do resumo do admin.
- Medir visitas dentro do app está estacionado no `AUDIT.md` (E8); o GA4 já mede visita.
- **Lacuna:** evento de compra no analytics, contagem mensal de cadastros e primeiros pagamentos no admin, e o ponteiro
  para as métricas da Stripe.

## Evidência de mercado

- Nota: [`reference/research/portfolio-validation-and-monetization.md`](../../../specs/reference/research/portfolio-validation-and-monetization.md)
- GA4: `begin_checkout`, `purchase` e `refund` são eventos recomendados de e-commerce; `transaction_id` é obrigatório
  em compra e estorno. O Measurement Protocol só complementa a tag no navegador.
- Stripe Billing analytics: MRR, churn de assinantes, conversão de trial e retenção por coorte, sem código, com
  exportação CSV. Por isso o core não recalcula churn.
- Prevalência de eventos de funil entre starters: não medida.
- Fontes: <https://developers.google.com/analytics/devguides/collection/ga4/ecommerce?client_type=gtag> ·
  <https://developers.google.com/analytics/devguides/collection/protocol/ga4> ·
  <https://docs.stripe.com/billing/subscriptions/analytics>

## Proposta — corte de MVP

- [ ] Ao iniciar o checkout (assinatura ou avulso), a app envia `begin_checkout`; quando a volta do checkout confirma
      o pagamento, envia `purchase` com o identificador da sessão como `transaction_id`, valor e moeda, uma vez por
      sessão, sem dado pessoal e só com consentimento.
- [ ] A home do admin mostra, para o mês corrente e o anterior: cadastros, primeiros pagamentos de assinatura e
      compras avulsas pagas, e a razão entre primeiros pagamentos e cadastros.
- [ ] O `docs/PAYMENTS.md` ganha a seção de métricas: onde ver churn, MRR e coortes no Dashboard da Stripe, e como
      montar no GA4 a exploração de funil visita, `sign_up`, `purchase`.

### Fora do corte

- Envio do `purchase` pelo servidor (Measurement Protocol): soma uma chave de API e só complementa a tag; vale quando um
  fork medir perda relevante no navegador.
- Churn, MRR e coortes calculados no app: a Stripe já entrega.
- Visitas contadas no app (E8) e eventos de domínio de cada fork.
- Evento `refund`: entra se um fork precisar de receita líquida no GA4.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | campos novos no resumo do admin |
| `apps/api` | contagens mensais no resumo do admin |
| `apps/app` | envio dos dois eventos no checkout; bloco de conversão na home do admin |
| `apps/web` | nenhum (o checkout começa na app) |
| `packages/*` | eventos no `@repo/analytics`; textos nos três idiomas |
| Infra/env | índice para contar cadastros por data, se o atual não servir |

## Riscos e trade-offs

- O GA4 só conta quem consentiu: a taxa de conversão no GA4 é aproximada. O número de receita continua sendo o da
  Stripe e o do admin; a documentação precisa dizer isso.
- A volta do checkout pode não acontecer (aba fechada); o `purchase` some nesse caso. Aceito no MVP pelo mesmo motivo.
- Contar cadastros por mês soma agregações à home do admin, que já faz oito por carregamento.

## Sinais de pronto

- Uma compra de teste com consentimento aparece no DebugView do GA4 como `purchase` com valor e moeda, uma vez só,
  mesmo recarregando a página de volta.
- Sem consentimento, nenhum evento sai.
- A home do admin mostra os números do mês e do anterior, e eles batem com o Firestore.

## Decisões

Tomadas pelo usuário na triagem de 2026-12-04.

- **O admin mostra os números e a razão** entre primeiros pagamentos e cadastros, com a nota de que o denominador é
  cadastro, não visita.
- **Churn, MRR e coortes ficam na Stripe.** A spec só documenta onde lê-los.

## Conferência da entrega

Conferida no working tree da branch em 2026-12-17, item por item do corte, contra o código. O
[`test/report.md`](test/report.md) serviu de pista.

| Item do corte | Evidência |
|---------------|-----------|
| `begin_checkout` ao iniciar o checkout (assinatura ou avulso) e `purchase` na volta confirmada, com o id da sessão como `transaction_id`, valor e moeda, uma vez por sessão, sem dado pessoal e só com consentimento | `packages/analytics/events.ts:1-6` (os dois eventos novos), `:32-43` (só envia com medição ligada e id do GA4), `:45-74` (marcador por sessão no `localStorage`); `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/usePaymentsMutations.tsx:26-30` e `:48-52` (`begin_checkout` com `item_category` `subscription` ou `one_time`, depois que a API cria a sessão); `.../account/(hooks)/useConfirmCheckoutSession.tsx:37-51` (`purchase` uma vez por sessão; teste grátis e Boleto pendente ganham o marcador sem evento); `apps/app/shared/lib/checkoutAnalytics.ts:32-60` (só `complete` + `paid`; `transaction_id`, `value` na unidade maior e `currency` em maiúscula); `apps/api/app/(routes)/payments/checkout/confirm/route.ts` (a confirmação devolve `amountTotal`, `currency` e `priceId`) |
| A home do admin mostra, no mês corrente e no anterior, cadastros, primeiros pagamentos de assinatura, compras avulsas pagas e a razão entre primeiros pagamentos e cadastros | `apps/api/(shared)/lib/billing-summary.ts:38-60` (`previousUtcMonthRange` e `countFunnelMonth`), `:164-165`, `:190` (`conversion: { current, previous }`); `apps/api/(shared)/repositories/user.repository.ts:283`, `subscription-activation.repository.ts:49` e `purchase.repository.ts:83` (contagens por `count()` no intervalo); `packages/sdk/src/types/payments/payments.ts:189`; `apps/app/shared/lib/billingInsights.ts:154` (`conversionRate`); `apps/app/app/[locale]/(authenticated)/(admin)/admin/(pages)/(components)/ConversionFunnelCard.tsx` (três contagens e a razão, com o mês anterior na dica), montado em `BillingInsightsSection.tsx:77-106`; textos em `packages/internationalization/translations/apps/app/pages/admin/home.ts:86-98`, `:222`, `:358`, com a nota de que o denominador é cadastro e não visita |
| O `docs/PAYMENTS.md` explica onde ver churn, MRR e coortes na Stripe e como montar o funil no GA4 | `docs/PAYMENTS.md:586-658` ("Métricas do funil": tabela dos eventos, consentimento, "Exploração de funil no GA4" em `:625`, "Churn, MRR e coortes na Stripe" em `:652`) |

**Placar do `/test`:** nenhum critério reprovado. As contagens foram medidas contra o emulador nos dois meses e nas
bordas (virada de ano, bissexto em teste de unidade), em três idiomas, claro e escuro, 390 e 1440 px. O ❌ de layout da
rodada 1 (alinhamento de 8 px e esqueleto mais baixo que o cartão) foi corrigido pelo `/review` e aprovado na rodada 2.

Os eventos ficaram 🔒 no ponta a ponta, por falta de chave de teste da Stripe e de uma propriedade GA4: `purchase`
uma vez por sessão, `begin_checkout` antes de ir para a Stripe, consentimento recusado, personificação, recarga da volta
num teste grátis e webhook chegando antes da volta. Todos, menos o do webhook, estão cobertos por teste de hook, de
componente e de rota (`useConfirmCheckoutSession.test.tsx`, `usePaymentsMutations.test.tsx`, `analyticsEvents.test.tsx`,
`checkoutAnalytics.test.ts`). O roteiro para conferir com Stripe de teste e GA4 real está em
[`test/criterios-aceite.md`](test/criterios-aceite.md), "Roteiro manual".

**Como a cobrança foi ligada no `/test`.** A API subiu com `STRIPE_SECRET_KEY` e `STRIPE_WEBHOOK_SECRET` preenchidas
com placeholders sem validade, passadas só como variável do comando e sem gravar em arquivo, para ligar
`isBillingEnabled()` e exibir o resumo do admin. Nenhuma chamada à Stripe foi feita.

**Deriva.** Duas diferenças pequenas, as duas por imprecisão da spec:

- "Primeiros pagamentos de assinatura" contam a ativação pela primeira fatura (`subscriptionActivation`), e o início
  de um teste grátis também gera essa fatura. O cartão diz isso numa nota de rodapé (`newSubscriptionsNote`).
- A spec previa um índice para contar cadastros por data, "se o atual não servir". Serviu: as três contagens usam o
  índice automático de campo único, e `firestore.indexes.json` não mudou. Cadastros contam também perfis excluídos
  depois, porque filtrar `deletedAt` exigiria índice composto.

**Pendências de infra:** [`docs/PRE-PRODUCTION.md`](../../PRE-PRODUCTION.md), item 19: marcar `purchase` como evento
principal na propriedade GA4 e conferir uma compra de teste no DebugView com `transaction_id`, `value` e `currency`.
Nenhuma variável nova, índice ou regra do Firestore.

**Branch:** `guilhermebittelbrunn/spec-passive-income-systems`. **PR:** #96, mergeada em 2026-12-17 como `39ea92b`, CI verde nos seis jobs no SHA de merge (`gh run 50060554069`).
