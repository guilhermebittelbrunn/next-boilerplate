---
id: trial-ending-notice
title: Aviso no painel antes de o teste grátis acabar
status: proposed
value: médio
effort: P
audience: produto
area: [packages/sdk, packages/payments, apps/api, apps/app, packages/internationalization]
mode: subscription
depends_on: []
contends_on: [packages/payments/account-setup.ts, apps/api/(shared)/lib/payment-events.ts, packages/sdk/src/types/notification/notification.ts]
feature: "-"
updated: 2027-01-01
---

# Aviso no painel antes de o teste grátis acabar

> **Resumo**
> - **O quê:** três dias antes do fim do teste grátis, a pessoa recebe no painel um aviso com a data, o valor e o
>   caminho para cancelar ou continuar.
> - **Por quê:** cobrança que pega de surpresa vira cancelamento, pedido de reembolso e contestação no cartão.
> - **Status:** `proposed` · valor médio · esforço P · produto
> - **Próximo passo:** aguardando triagem

## Problema

O fork liga o teste grátis com um campo no preço da Stripe. A partir daí, a pessoa só descobre quando o teste acaba se
abrir a aba de cobrança. O e-mail da Stripe ajuda, mas precisa ser ligado à mão no painel dela, e o fork que esquece não
percebe. O primeiro sinal acaba sendo a fatura no cartão.

## O que já existe no repo

- `apps/api/(shared)/lib/billing-state.ts:104`: a data do fim do teste já fica gravada no perfil, junto do preço e da
  moeda da assinatura.
- `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountBillingPanel.tsx:163-173`: a aba
  mostra "Teste grátis até <data>".
- `packages/payments/account-setup.ts:5-20`: lista de eventos que o webhook recebe, sem o aviso de fim de teste.
- `apps/api/scripts/stripe-setup.mjs:93-97`: o cadastro da Stripe compara o endpoint com essa lista e mostra os eventos
  que faltam. Ele não altera um endpoint que já existe.
- `packages/sdk/src/types/notification/notification.ts:1-16`: 14 tipos de notificação, nenhum sobre teste.
- `apps/api/(shared)/lib/notifications.ts:16`: chave que impede a mesma notificação de sair duas vezes.
- `apps/app/shared/lib/notifications.ts:58-65`: os valores do aviso entram no texto sem formatação. Nenhum tipo atual
  leva data ou dinheiro.
- `apps/api/(shared)/lib/payment-event-recovery.ts:72`: a recuperação diária busca os eventos da mesma lista e reprocessa
  o que se perdeu.
- `apps/app/app/[locale]/(authenticated)/(common)/layout.tsx:95-97`: o painel já tem lugar para faixas, com três avisos
  possíveis (anúncio do admin, e-mail não confirmado, e-mail que não chega).
- `docs/PRE-PRODUCTION.md:805-808`: o roteiro de publicação já manda ligar os e-mails de cobrança da Stripe.
- **Lacuna:** nada no produto avisa que o teste vai acabar.

## Evidência de mercado

- Stripe: "You must comply with card network requirements when you use trial offers", com a orientação de avisar o
  cliente do fim. Dá para usar o e-mail dela ou um próprio, a partir do evento `trial_will_end`.
- O e-mail da Stripe precisa ser ligado e sai 7 dias antes. Em teste menor que 7 dias, sai no começo do teste.
- O evento sai 3 dias antes do fim. Em teste menor que 3 dias, sai mesmo assim.
- Teste grátis aparece em 3 de 5 starters, segundo a spec
  [`checkout-trial-promotion-codes`](../../docs/features/checkout-trial-promotion-codes/spec.md). Se eles avisam dentro
  do produto: não medido.
- Em 2026-12-04 o e-mail próprio de fim de teste foi descartado porque a Stripe já manda
  ([registro](../reference/AUDIT.md)). Isso continua valendo. Aqui o aviso é no painel.
- Fontes, lidas em 2027-01-01: <https://docs.stripe.com/billing/subscriptions/trials/manage-trial-compliance> ·
  <https://docs.stripe.com/billing/revenue-recovery/customer-emails> ·
  <https://docs.stripe.com/billing/subscriptions/event-destinations>

## Proposta — corte de MVP

- [ ] Três dias antes do fim do teste, a pessoa recebe uma notificação no sino com a data e o valor da primeira cobrança.
- [ ] O aviso leva à aba de cobrança, onde ela cancela ou segue.
- [ ] Nos últimos três dias, o painel mostra uma faixa com a mesma informação. A pessoa pode fechá-la, e a faixa fechada
      não volta naquele teste.
- [ ] Quem já agendou o cancelamento recebe um texto diferente, que diz quando o acesso termina e que não haverá cobrança.
- [ ] Evento repetido não gera segundo aviso.
- [ ] O `stripe-setup` acusa o evento novo quando o endpoint não o tem, e o roteiro de publicação lembra de inscrevê-lo e
      de ligar o e-mail da Stripe.

### Fora do corte

- E-mail próprio: a Stripe manda.
- Estender o teste pelo painel.
- Oferta de desconto para quem vai sair.
- Teste sem cartão, que o checkout do core não oferece.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | tipo novo de notificação, com data e valor como parâmetros |
| `packages/payments` | evento novo na lista do webhook |
| `apps/api` | tratamento do evento, emissão do aviso e recuperação do evento perdido |
| `apps/app` | texto do aviso, com data e valor no formato do idioma de quem lê, e faixa no painel |
| `apps/web` | N/A |
| `packages/internationalization` | textos do aviso e da faixa em pt-br, en e es |
| Infra/env | inscrever `customer.subscription.trial_will_end` no webhook de cada fork já publicado |

## Riscos e trade-offs

- Fork publicado que não inscrever o evento fica sem a notificação. A faixa usa a data já gravada no perfil e funciona
  sem o evento.
- Cupom ou imposto muda o valor da primeira cobrança. Se o valor exato não estiver disponível, o texto mostra o preço de
  lista e diz isso, ou omite o valor.
- A notificação guarda o que valia quando o evento chegou. Quem cancela depois dela continua com o texto antigo no sino;
  a faixa segue o estado atual da assinatura.
- A documentação lida não diz se a Stripe manda o evento quando o cancelamento já está agendado. Se não mandar, só a
  faixa mostra o texto de quem cancelou.
- O painel já pode mostrar três faixas, e esta seria a quarta. O `/analyze` define a ordem.
- O evento recuperado pode vir em outra versão da API da Stripe. A recuperação só relê a assinatura nos três tipos que
  já conhece (`apps/api/(shared)/lib/payment-event-recovery.ts:130`), e o tipo novo precisa entrar ali.
- O evento verdadeiro só se prova na sandbox da Stripe, com relógio de teste.

## Sinais de pronto

- Com um teste de 14 dias, a notificação chega no 11º dia e leva à aba de cobrança.
- Com o cancelamento agendado, o texto da faixa não fala em cobrança.
- Reenviar o mesmo evento não cria outra notificação.
- A faixa fechada não reaparece no dia seguinte nem ao recarregar a página.

## Perguntas em aberto

Nenhuma. A única da proposta, se a faixa fechada volta no dia seguinte, seguiu a recomendação: não volta. Quem fechou já
leu, e o sino guarda o aviso.
