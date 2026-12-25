---
id: cancellation-reasons-insight
title: Por que as pessoas cancelam, no painel do admin
status: done
value: médio
effort: P
audience: produto
area: [apps/api, apps/app, packages/sdk, packages/internationalization]
mode: subscription
depends_on: []
contends_on: ["apps/api/(shared)/lib/billing-sync.ts", "apps/api/(shared)/lib/billing-summary.ts", "apps/api/(shared)/lib/billing-state.ts", "apps/api/(shared)/lib/billing.ts"]
feature: cancellation-reasons-insight
updated: 2026-12-25
---

# Por que as pessoas cancelam, no painel do admin

> **Resumo**
> - **O quê:** o motivo informado no cancelamento é guardado e aparece agrupado na home do admin.
> - **Por quê:** a Stripe já pergunta e já manda a resposta; o produto a joga fora.
> - **Status:** `done` · valor médio · esforço P · produto
> - **Próximo passo:** nenhum; entregue

## Problema

O funil do admin mostra quem entra. Sobre quem sai, o dono sabe no máximo que a assinatura terminou. Não sabe se foi
preço, falta de recurso ou cartão recusado, que pedem respostas opostas: rever o plano, construir algo ou cobrar de
novo. Num produto com vinte assinantes, três cancelamentos pelo mesmo motivo já mudam a prioridade do mês.

## O que já existe no repo

- `apps/api/app/(routes)/webhooks/payments/route.ts:185` e `:186`: a API recebe a alteração e o fim da assinatura.
- `apps/api/(shared)/lib/billing-state.ts:90`: do cancelamento, guarda só se a assinatura termina no fim do período.
- `apps/api/(shared)/lib/subscription-audit.ts:44` e `:52`: a trilha registra "cancelamento agendado" e "assinatura
  encerrada".
- `apps/api/(shared)/lib/billing.ts:400`: o próprio produto cancela a assinatura na Stripe em dois casos, a exclusão de
  conta e o arquivamento de um usuário pelo admin (`apps/api/app/(routes)/users/[id]/route.ts:77`).
- `apps/app/app/[locale]/(authenticated)/(admin)/admin/(pages)/(components)/BillingInsightsSection.tsx`: a home do admin
  já tem a seção de cobrança, com planos, receita e funil.
- **Lacuna:** o motivo não é lido nem guardado. O corte de `audit-log-levels` já registrava isso como sobra
  (`docs/features/audit-log-levels/spec.md:136`).

## Evidência de mercado

- O portal do cliente da Stripe pergunta o motivo do cancelamento, e a pessoa pode pular a pergunta. A página de
  configuração do portal lista a opção como ligada por padrão; a página sobre cancelamento manda ligá-la no Dashboard.
  Como as duas divergem, cada fork precisa conferir a própria conta.
- O objeto da assinatura traz a causa (pedido de cancelamento, falta de pagamento ou disputa), o motivo escolhido entre
  oito valores fixos e um comentário livre. A versão do SDK da Stripe instalada no repo (19.1.0) já tem esses campos.
- A Stripe mostra o motivo na página de cada assinatura e no Sigma, e manda ouvir `customer.subscription.updated` para
  recebê-lo.
- Prevalência entre starters: não medida. O valor vem de usar um dado que já chega, sem serviço novo.
- Nota relacionada: [`portfolio-validation-and-monetization.md`](../../../specs/reference/research/portfolio-validation-and-monetization.md),
  sobre o que a Stripe já calcula de cancelamento e retenção.
- Fontes, consultadas em 2026-12-23: <https://docs.stripe.com/customer-management/cancellation-page> ·
  <https://docs.stripe.com/customer-management/configure-portal> ·
  <https://docs.stripe.com/customer-management/integrate-customer-portal> ·
  <https://docs.stripe.com/api/subscriptions/object>

## Proposta: corte de MVP

- [ ] Cada cancelamento fica registrado uma vez, com a causa, o motivo escolhido, o plano e a data.
- [ ] A home do admin mostra os cancelamentos dos últimos 90 dias agrupados por motivo, com a quantidade.
- [ ] Falta de pagamento e disputa aparecem separadas de quem pediu para sair.
- [ ] "Não informado" é um grupo próprio, para a leitura não esconder quem pulou a pergunta.
- [ ] Quem desiste do cancelamento antes do fim do período sai da conta.
- [ ] Sem cancelamentos, a seção mostra um estado vazio que explica de onde os dados virão.

### Fora do corte

- Comentário livre no painel: é texto da pessoa e pode ter dado pessoal. O painel leva à assinatura na Stripe.
- Oferta de desconto para segurar quem cancela: é configuração do portal da Stripe.
- Taxa de cancelamento e coortes: a Stripe já calcula, e o backlog decidiu não repetir.
- Motivos personalizados do portal: entram como "outro" até um fork pedir.
- Buscar cancelamentos anteriores à entrega.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | grupo de cancelamentos no resumo de cobrança do admin |
| `apps/api` | leitura do motivo no evento, coleção de cancelamentos, agregação no resumo, passo no expurgo da conta |
| `apps/app` | um cartão na seção de cobrança da home do admin |
| `apps/web` | N/A |
| `packages/*` | rótulos dos motivos nos 3 idiomas |
| Infra/env | índice novo no Firestore, se a consulta exigir; conferir a opção do portal na Stripe |

## Riscos e trade-offs

- O motivo pode chegar num evento posterior ao do cancelamento. A documentação da Stripe não diz se isso acontece, então
  o registro precisa aceitar atualização, e não criar um segundo.
- Depois da exclusão de conta, o registro não pode apontar para a pessoa. Ele guarda plano e motivo; o vínculo sai no
  expurgo. O evento de fim da assinatura pode chegar com o expurgo já feito, e não pode recriar o vínculo.
- A exclusão de conta e o arquivamento pelo admin cancelam a assinatura pela API. Esses casos precisam ser reconhecidos,
  ou vão inflar "não informado".
- Num fork com a pergunta desligada no portal, todo pedido de cancelamento cai em "não informado". O passo de
  configuração do portal precisa pedir que ela seja ligada.
- Números pequenos enganam. O cartão mostra quantidade, não percentual.
- A Stripe pode criar motivos novos. Um valor desconhecido cai em "outro", sem quebrar a tela.

## Sinais de pronto

- Cancelar pelo portal de teste escolhendo "muito caro" soma um nesse grupo.
- Reativar a assinatura antes do fim do período tira o cancelamento da conta.
- Uma assinatura encerrada por falta de pagamento aparece no grupo certo.
- O mesmo evento entregue duas vezes conta uma vez.

## Perguntas em aberto

Nenhuma. A janela fica em 90 dias, pela recomendação da proposta: um mês traz poucos casos num produto pequeno.

## Conferência da entrega

Feita em 2026-12-25, na branch `feat/cancellation-reasons-insight`. PR: pendente de merge.

| item do corte | onde está |
|---|---|
| cada cancelamento registrado uma vez, com causa, motivo, plano e data | `apps/api/(shared)/repositories/subscription-cancellation.repository.ts:40`, `apps/api/(shared)/lib/billing-sync.ts:246` |
| últimos 90 dias agrupados por motivo, com quantidade | `apps/api/(shared)/lib/billing-summary.ts:158`, `BillingCancellationsCard.tsx:107` |
| falta de pagamento e disputa separadas de quem pediu para sair | `apps/api/(shared)/lib/subscription-cancellation.ts:168`, `BillingCancellationsCard.tsx:116` |
| "Não informado" como grupo próprio | `apps/api/(shared)/lib/subscription-cancellation.ts:143` |
| quem desiste do cancelamento sai da conta | `apps/api/(shared)/lib/subscription-cancellation.ts:104` |
| estado vazio que explica a origem dos dados | `BillingCancellationsCard.tsx:100` |

`/test`: 18 critérios passam e 1 não foi verificado, o comportamento do portal real da Stripe (não há conta de teste).

Deriva em relação à spec: nenhuma no corte. A entrega também corrige a leitura de `cancel_at` em `billing-state.ts`,
necessária para o portal no modo `flexible`. Pendências de infraestrutura: ligar a pergunta de motivo no Customer
Portal, em sandbox e em live ([`PRE-PRODUCTION.md`](../../PRE-PRODUCTION.md), item 12, passo 2).
