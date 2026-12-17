---
topic: portfolio-validation-and-monetization
question: Para um portfólio de forks pequenos, o que o core precisa entregar para validar a ideia antes do app (lista de espera, pré-venda), cobrar por uso (créditos) e medir funil e retenção, e o que o provedor já resolve sem código?
lens: produto
panel: [next-forge, makerkit, shipfast, supastarter, saas-ui-pro, vercel-platforms, supabase-stripe-starter, open-saas, nextacular, divjoy]
reference: [stripe, google-analytics-4, firebase, vercel, lgpd]
collected: 2026-12-04
revalidate_after: 2027-03-04
confidence: média
---

# Validação, créditos, funil e retenção para um portfólio de forks

## Resposta curta

A prevalência entre starters continua baixa: lista de espera e créditos aparecem em 2 de 10 no
[benchmark de 2026-08-21](saas-starter-feature-benchmark.md), que segue dentro da validade. O que mudou foi o caso de
uso, não o mercado: um dono com vários forks precisa validar cada ideia antes de construir, e isso faz a lista de espera
ser a primeira tarefa de todo fork, não uma decisão ocasional.

Uma parte grande de funil e retenção já sai do provedor sem código. A Stripe calcula churn, MRR, coortes e conversão de
trial no Dashboard e manda sozinha os e-mails de pagamento falho, fim de trial, renovação e cartão vencendo. O que falta
no core é a ponta que o provedor não vê: o evento de compra no GA4, o e-mail de boas-vindas (o modelo existe e ninguém
envia) e o e-mail para quem parou de usar.

Créditos não cabem nos billing credits da Stripe, que só abatem fatura de assinatura com preço medido. Um saldo próprio,
com débito em transação do Firestore, é o caminho, e é o mesmo que a Makerkit documenta como receita.

## Prevalência

Painel e contagem herdados do benchmark de 2026-08-21 (10 starters), com conferência nova nesta rodada para os dois
temas reabertos:

| tema | prevalência | conferido nesta rodada |
|------|-------------|------------------------|
| Lista de espera / captura de lead | 2 de 10 | Makerkit tem plugin de lista de espera instalado pela CLI, que troca o cadastro pelo pedido de acesso antecipado e avisa por e-mail quem é aprovado. Supastarter: nenhuma página de docs encontrada sobre o tema (não verificado). |
| Créditos / metering | 2 de 10 | Makerkit: "doesn't include credit-based billing out of the box", é um guia. Open SaaS: o `plans.ts` tem `credits10` com `effect: { kind: "credits", amount: 10 }`, ao lado de dois planos de assinatura. |
| Eventos de funil de compra no analytics | não medido | nenhuma referência do painel foi conferida. |
| E-mails de ciclo de vida (boas-vindas, reengajamento) | não medido | idem. |

## O que o mercado trata como o mínimo

- **Lista de espera:** formulário de e-mail antes do lançamento, lista visível ao dono e um jeito de avisar quem entrou.
  É o que o plugin da Makerkit faz.
- **Créditos:** saldo por conta, débito atômico antes de executar a ação cara, recusa com código próprio quando falta
  saldo (a receita da Makerkit responde `402` com `INSUFFICIENT_CREDITS`) e recarga pelo webhook de pagamento.
- **Funil:** os eventos recomendados de e-commerce do GA4 incluem `begin_checkout`, `purchase` e `refund`. O exemplo de
  `purchase` traz `transaction_id`, `value` e `currency`, e a página diz que o `transaction_id` é obrigatório em compra e
  estorno. Se ele deduplica compras repetidas não está dito na página (não confirmado).

## O que é opcional / avançado

- Ranking e indicação na lista de espera (ferramentas como Waitle oferecem link `?ref=`): fora de qualquer starter do
  painel.
- Recarga automática de créditos por assinatura (o guia da Makerkit cobre `reset_credits` na renovação e `add_credits`
  para acumular), expiração de créditos e créditos promocionais.
- Measurement Protocol do GA4: a doc diz que ele serve para "augment automatic collection through gtag" e que "You must
  use tagging" para usá-lo. É complemento, não substituto do evento no navegador.
- Coortes, MRR e churn dentro do app: a Stripe já entrega no Dashboard (abaixo).

## Obrigações e requisitos externos

**LGPD (Lei 13.709/2018), para a lista de espera e o e-mail de reengajamento.** Tratamento com base em consentimento
(art. 7º, I). O consentimento deve ser dado "por escrito ou por outro meio que demonstre a manifestação de vontade do
titular" (art. 8º, caput), "Cabe ao controlador o ônus da prova de que o consentimento foi obtido em conformidade" (art.
8º, § 2º) e ele "pode ser revogado a qualquer momento mediante manifestação expressa do titular" (art. 8º, § 5º). Os
dados "serão eliminados após o término de seu tratamento" (art. 16). Consequência para o core: guardar quando e com que
texto a pessoa aceitou, oferecer saída e apagar a lista quando ela deixa de servir. Se o reengajamento de quem já é
cliente pode usar legítimo interesse em vez de consentimento: **não confirmado** nesta rodada; cada fork decide.

**Stripe billing credits.** Só se aplicam a "subscription items that use metered prices and report usage through Meters".
Não se aplicam a faturas avulsas nem a preços `licensed`. A Stripe proíbe usá-los como vale-presente ou como "stored
value" sem destino a produto ou serviço do vendedor, e limita a 100 concessões não usadas por cliente. Um saldo para
gastar em ações do app, comprado num checkout `mode: payment`, fica fora desse produto e é responsabilidade do fork.
Se crédito pré-pago de uso interno exige algo da regulação brasileira de pagamentos: **não confirmado**.

**E-mails que a Stripe já manda.** Em configurações de cobrança do Dashboard, sem código: confirmação de pagamento
(3D Secure, Boleto), pagamento falho, lembrete de fim de trial 7 dias antes, lembrete de renovação e cartão vencendo um
mês antes. O evento `customer.subscription.trial_will_end` chega 3 dias antes, por padrão, para quem quer mandar o
próprio e-mail.

**Métricas que a Stripe já calcula.** O Billing analytics tem MRR, assinantes ativos, novos assinantes, ARPU, LTV,
conversão de trial, churn de assinantes e retenção por coorte, com exportação CSV. A taxa de churn é "the number of
total churned subscribers in the past 30 days, divided by the number of active subscribers 30 days ago, plus the total
new subscribers in the past 30 days". Compra avulsa não entra no MRR.

**Anúncios (AdSense).** Quem serve anúncio a usuários do EEE, do Reino Unido e da Suíça precisa de uma CMP certificada
pelo Google integrada ao TCF da IAB (desde 16/01/2024 para EEE e Reino Unido; Suíça desde 31/07/2024). Sem ela, o
tráfego pode receber só anúncio não personalizado ou limitado.

**Jobs agendados na Vercel.** Cron está em todos os planos; no Hobby, no máximo uma execução por dia por job e
precisão de uma hora. Um e-mail diário de reengajamento cabe no plano gratuito.

**Firestore.** Transação aplica tudo ou nada e, em edição concorrente, roda a função de novo. A doc cita
`FieldValue.increment()` como alternativa sem transação para contador; o limite de escrita dele não está na página (não
confirmado).

## Armadilhas conhecidas

- Débito de crédito em dois passos (checar saldo, executar, debitar depois) deixa gastar além do saldo sob
  concorrência. A receita da Makerkit faz exatamente isso: checa `has_credits` antes e não confere o retorno de
  `consume_credits`.
- Pré-venda com cobrança adiada: o modo `setup` do Checkout salva o cartão sem cobrar e permite cobrança fora da sessão
  depois. Não há guia da Stripe específico para pré-venda (não encontrado nesta rodada).
- Evento `purchase` no navegador depende do consentimento de analytics. A contagem no GA4 fica abaixo da contagem real
  de pagamentos, e o número que vale para receita continua sendo o da Stripe.
- Uma lista de espera sem confirmação de e-mail aceita endereço de terceiros. Confirmação dupla não é exigência da LGPD
  (não há artigo que a imponha), mas ajuda a provar o consentimento do art. 8º, § 2º.

## Custo herdado por todo fork

- Lista de espera: zero serviço novo. Firestore e Resend já existem; o rate limit da Arcjet é opcional.
- Créditos: zero serviço novo. Preço avulso no Dashboard da Stripe só para quem liga.
- Eventos de funil: zero. GA4 já é opcional (`NEXT_PUBLIC_GA_MEASUREMENT_ID`).
- E-mails de ciclo de vida: um cron na Vercel e um segredo de cron, ambos opcionais; volume de e-mail na Resend.
- Anúncios: CMP certificada, que é serviço pago na maioria dos casos. É o motivo do descarte.

## Fontes

- https://makerkit.dev/docs/next-supabase-turbo/plugins/waitlist-plugin — plugin de lista de espera da Makerkit
- https://makerkit.dev/blog/changelog/waitlist-plugin — anúncio do plugin, aprovação e e-mail ao aprovado
- https://makerkit.dev/docs/next-supabase-turbo/billing/credit-based-billing — créditos como guia, `402 INSUFFICIENT_CREDITS`, recarga no `invoice.paid`
- https://raw.githubusercontent.com/wasp-lang/open-saas/main/template/app/src/payment/plans.ts — plano `credits10`
- https://docs.stripe.com/billing/subscriptions/usage-based/billing-credits — escopo e proibições dos billing credits
- https://docs.stripe.com/billing/revenue-recovery/customer-emails — e-mails automáticos da Stripe
- https://docs.stripe.com/billing/subscriptions/trials — `customer.subscription.trial_will_end`, 3 dias por padrão
- https://docs.stripe.com/billing/subscriptions/analytics — métricas e definição de churn
- https://docs.stripe.com/payments/checkout/save-and-reuse — modo `setup`, salvar e cobrar depois
- https://developers.google.com/analytics/devguides/collection/ga4/ecommerce?client_type=gtag — eventos recomendados
- https://developers.google.com/analytics/devguides/collection/protocol/ga4 — Measurement Protocol complementa a tag
- https://firebase.google.com/docs/firestore/manage-data/transactions — atomicidade e nova tentativa
- https://vercel.com/docs/cron-jobs/usage-and-pricing — limites de cron por plano
- https://support.google.com/adsense/answer/13554116 — CMP certificada para anúncios no EEE, Reino Unido e Suíça
- https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm — LGPD, arts. 7º, 8º e 16
- [`saas-starter-feature-benchmark.md`](saas-starter-feature-benchmark.md) — painel e prevalência de 2026-08-21
