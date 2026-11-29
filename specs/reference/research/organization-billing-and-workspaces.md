---
topic: organization-billing-and-workspaces
question: Com organizações e assinatura já no core, os starters de referência cobram a organização (e não a pessoa), deixam a pessoa participar de várias organizações e oferecem período de teste e código promocional no checkout?
lens: produto
panel: [vercel-nextjs-saas-starter, makerkit, supastarter, shipfast, open-saas, clerk, better-auth]
reference: [stripe-docs]
collected: 2026-11-29
revalidate_after: 2027-05-29
confidence: média
---

# Cobrança da organização, várias organizações por pessoa, trial e cupom

## Resposta curta

Entre os starters que têm organização, cobrar a organização é o comum: 3 de 4 verificados ligam a assinatura à equipe ou
deixam escolher. Participar de várias organizações e trocar a ativa aparece em 4 de 5 referências verificadas. Trial e
código promocional no checkout aparecem cada um em 3 de 5 starters. A Stripe faz as duas coisas com um parâmetro na
sessão de Checkout, e o Customer Portal não cria trial nem aceita cupom na primeira assinatura, o que derruba o motivo
pelo qual o backlog descartou os dois em 2026-09-26.

## Prevalência

### Assinatura ligada à organização

| referência | entrega? | fonte |
|------------|----------|-------|
| Vercel `nextjs/saas-starter` | sim, o customer da Stripe é o da equipe (`team.stripeCustomerId`) e a assinatura é atualizada por `team.id` | `lib/payments/stripe.ts` no repositório público |
| Makerkit | sim, cobrança por conta, com assento por membro atualizado quando alguém entra ou sai da equipe | página de billing da documentação |
| Supastarter | sim, `billingAttachedTo: "user" \| "organization"` e `seatBased` só para organização | página de planos da documentação |
| ShipFast | não, a página de pagamentos fala só de checkout avulso ou assinatura | página de pagamentos da documentação |
| Open SaaS | não verificado nesta rodada | não lido |

3 de 4 verificados (Open SaaS fica como não verificado). Clerk anuncia cobrança B2B, mas a página lida não confirma que o
plano vale para os membros: **não confirmado**.

### Várias organizações por pessoa, com troca da ativa

| referência | entrega? | fonte |
|------------|----------|-------|
| Makerkit | sim, seletor de conta na barra lateral, com busca para quem participa de muitas | página "Account Switcher" da documentação |
| Supastarter | sim, a organização ativa vem do caminho da URL e há `setActiveOrganization` | página "Use organizations" |
| Clerk | sim, `<OrganizationSwitcher />` troca entre as organizações de que a pessoa participa | documentação do componente |
| Better Auth | sim, `organization.setActive` e `organization.update` com `name`, `slug` e `logo` | documentação do plugin de organização |
| Vercel `nextjs/saas-starter` | não, uma equipe por pessoa | `lib/payments/stripe.ts` e esquema do repositório (leitura parcial) |

4 de 5. As três referências que têm troca também têm nome da organização editável (Better Auth confirmado; Makerkit e
Supastarter confirmados só pela existência de tela de configuração, **não confirmado** campo a campo).

### Trial e código promocional no checkout

| referência | trial | código promocional | fonte |
|------------|-------|--------------------|-------|
| Vercel `nextjs/saas-starter` | sim, `trial_period_days: 14` | sim, `allow_promotion_codes: true` | `lib/payments/stripe.ts` |
| Makerkit | sim, `trialDays` por plano, uma vez por pessoa | sim, `enableDiscountField` | página do esquema de billing |
| Supastarter | sim, `trialPeriodDays` por preço | não confirmado | página de planos |
| Open SaaS | não | sim, `allow_promotion_codes: true` | `checkoutUtils.ts` no repositório público |
| ShipFast | não mencionado | não mencionado | página de pagamentos |

Trial: 3 de 5. Código promocional: 3 de 5 (Supastarter não confirmado).

## O que o mercado trata como o mínimo

- Uma assinatura por organização; o plano dela vale para todos os membros enquanto estiverem na organização.
- Só quem administra a organização (o dono, aqui) compra, troca ou cancela.
- A pessoa vê de que organizações participa e escolhe a ativa; a organização tem nome.
- Trial configurável por plano e campo de código promocional no checkout, ligados por configuração.

## O que é opcional ou avançado

- Preço por assento com quantidade atualizada a cada entrada e saída (Makerkit, Supastarter). Exige mexer em quantidade
  na Stripe, proração e o portal com "Update quantities" ligado.
- Trial sem cartão (`payment_method_collection=if_required`), que pede decidir o que acontece quando o trial acaba sem
  forma de pagamento (cancelar ou pausar).
- Slug da organização na URL e domínio por organização.

## Obrigações e requisitos externos

- Stripe: o trial vai em `subscription_data.trial_period_days` (ou `trial_end`) na sessão; o máximo é 730 dias. Sem
  forma de pagamento, `trial_settings.end_behavior.missing_payment_method` decide entre cancelar e pausar. O evento
  `customer.subscription.trial_will_end` serve para avisar antes do fim.
- Stripe: códigos promocionais resgatáveis pela pessoa entram com `allow_promotion_codes` na sessão; a sessão aceita no
  máximo um cupom ou código.
- Stripe: no Customer Portal, "Use promotion codes" só vale ao trocar plano ou quantidade, e nenhuma opção do portal
  cria trial. Por isso o descarte antigo ("o Customer Portal cobre trial e cupom") não se sustenta para a primeira
  assinatura.
- Bandeiras de cartão têm regras para trial e promoção; a Stripe aponta a página de conformidade de trials. O conteúdo
  dessas regras não foi lido: **não confirmado**.

## Armadilhas conhecidas

- Mudar o titular da assinatura de pessoa para organização reescreve onde moram `stripeCustomerId`, `subscription` e
  `entitlements`. Forks já em produção com assinantes precisam de migração de dados.
- Com várias organizações por pessoa, toda rota escopada passa a depender de saber qual é a ativa; um erro aqui vira
  vazamento entre organizações.
- Trial repetido: Makerkit limita a um por pessoa. Sem isso, cancelar e assinar de novo reabre o trial.
- Saída do dono e exclusão de conta precisam levar em conta a assinatura da organização.

## Custo herdado por todo fork

Zero em serviço e variável obrigatória: tudo roda na conta Stripe que o fork já configura. Trial e cupom ficam
desligados até o fork configurar. A cobrança por organização muda o modelo para todo fork que usa assinatura; o fork
B2C, em que cada pessoa tem só a organização pessoal, não percebe diferença.

## Fontes

- <https://raw.githubusercontent.com/nextjs/saas-starter/main/lib/payments/stripe.ts>: customer da equipe, trial de 14
  dias e `allow_promotion_codes` (lido em 2026-11-29)
- <https://makerkit.dev/docs/next-supabase-turbo/billing/overview>: cobrança por conta e por assento
- <https://makerkit.dev/docs/next-supabase-turbo/billing/billing-schema>: `trialDays`, uma vez por pessoa, e
  `enableDiscountField`
- <https://makerkit.dev/docs/nextjs-drizzle/organizations/account-switcher>: seletor de conta
- <https://supastarter.dev/docs/nextjs/payments/plans>: `billingAttachedTo`, `seatBased`, `trialPeriodDays`
- <https://supastarter.dev/docs/nextjs/organizations/use-organizations>: organização ativa e `setActiveOrganization`
- <https://shipfa.st/docs/features/payments>: checkout sem trial, cupom ou equipe mencionados
- <https://raw.githubusercontent.com/wasp-lang/open-saas/main/template/app/src/payment/stripe/checkoutUtils.ts>:
  `allow_promotion_codes` sem trial
- <https://clerk.com/docs/components/organization/organization-switcher>: troca entre organizações
- <https://www.better-auth.com/docs/plugins/organization>: `setActive` e `update` com nome, slug e logo
- <https://docs.stripe.com/payments/checkout/free-trials.md?ui=full-page>: parâmetros de trial, trial sem cartão,
  `trial_will_end`
- <https://docs.stripe.com/payments/checkout/discounts.md?ui=full-page>: `allow_promotion_codes`, um cupom por sessão
- <https://docs.stripe.com/customer-management/configure-portal>: o que o portal permite com códigos promocionais
- Nota anterior que já mede organizações em 6/10: [`saas-starter-feature-benchmark.md`](saas-starter-feature-benchmark.md)
