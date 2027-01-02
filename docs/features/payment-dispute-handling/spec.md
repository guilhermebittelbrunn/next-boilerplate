---
id: payment-dispute-handling
title: Reagir quando o cliente contesta a cobrança no cartão
status: done
value: médio
effort: M
audience: produto
area: [apps/api, apps/app, packages/sdk, packages/internationalization]
mode: subscription
depends_on: []
contends_on: ["apps/api/(shared)/lib/payment-events.ts", "apps/api/(shared)/repositories/purchase.repository.ts"]
feature: payment-dispute-handling
updated: 2027-01-02
---

# Reagir quando o cliente contesta a cobrança no cartão

> **Resumo**
> - **O quê:** o produto percebe a contestação (chargeback), avisa o admin com o prazo e retira o que foi comprado se a
>   disputa for perdida.
> - **Por quê:** hoje o dinheiro volta para o cliente e o acesso vitalício ou os créditos continuam com ele.
> - **Status:** `done` · valor médio · esforço M · produto
> - **Próximo passo:** configurar os eventos de disputa na Stripe de cada ambiente

## Problema

Quando alguém contesta uma compra no banco, a Stripe tira o valor e uma tarifa da conta do fork já na abertura da
disputa. O produto não reage: a compra segue "paga", o acesso continua e os créditos podem ser gastos. Quem opera só
descobre pelo e-mail ou pelo painel da Stripe, e perde a disputa automaticamente se não responder no prazo. O estorno
total já retira o acesso; a contestação, que custa mais caro, não.

## O que já existe no repo

- `apps/api/app/(routes)/webhooks/payments/route.ts:163` trata `charge.refunded`; `:222` manda os eventos de disputa para
  o caso não tratado, que só escreve no log.
- `docs/PAYMENTS.md:747`: a disputa está declarada fora do corte da compra avulsa.
- `apps/api/(shared)/repositories/purchase.repository.ts:189-236`: `markRefunded` acha a compra pelo `payment_intent`,
  marca o estorno e recalcula o acesso; `:163-179` debita os créditos na mesma transação.
- `apps/api/(shared)/lib/purchase-state.ts:156`: só a compra `paid` dá acesso; `:199-205` credita o pacote quando a
  compra chega a `paid` e debita quando ela sai de `paid` para `refunded`.
- `apps/api/(shared)/lib/notifications.ts`: a central de notificações. A API guarda o tipo e os valores, e o texto por
  idioma fica no dicionário da app. Uma chave impede o aviso repetido.
- `apps/api/(shared)/repositories/payment-event.repository.ts`: o mesmo evento não é processado duas vezes.
- **Lacuna:** nenhum estado de contestação e nenhum aviso de disputa.
- **Lacuna:** o admin não tem onde ler notificações. O sino só existe na área comum
  (`apps/app/app/[locale]/(authenticated)/(common)/layout.tsx:94`; o layout do admin, em `(admin)/admin/layout.tsx:55`,
  não o recebe), e as rotas de notificação recusam o perfil admin (`apps/api/app/(guards)/common-panel.ts:40-41`).
- **Lacuna:** nenhuma tela do admin lista compras. Hoje ele só vê o histórico de alguém personificando a pessoa.

Em 2026-11-29 ficou decidido que o estorno total retira o acesso na compra avulsa. Esta spec estende a mesma regra à
disputa perdida.

## Evidência de mercado

- Ao abrir a disputa, a Stripe debita o valor contestado e a tarifa, e não permite outro estorno da cobrança enquanto ela
  estiver aberta. O aviso chega por painel, e-mail e pelo evento `charge.dispute.created`.
- O prazo de resposta costuma ser de 7 a 21 dias, conforme a bandeira. Sem resposta, a disputa é perdida.
- A Stripe não diz o que fazer com o acesso do cliente; retirar na derrota é proposta desta spec.
- Prevalência entre starters: não medida nesta rodada.
- Fontes, lidas em 2026-12-24: <https://docs.stripe.com/disputes/how-disputes-work> ·
  <https://docs.stripe.com/disputes/responding>

## Proposta — corte de MVP

- [x] Disputa aberta: cada admin recebe uma notificação com valor, prazo para responder e link para a disputa na Stripe,
      e consegue lê-la no painel admin.
- [x] A compra contestada aparece como "em contestação" no histórico de compras, para a pessoa e para o admin que a
      personifica; o acesso continua.
- [x] Disputa perdida: a compra avulsa perde o acesso e os créditos do pacote saem do saldo, como no estorno total.
- [x] Disputa ganha: a compra volta a "paga", sem mudança de acesso nem crédito novo.
- [x] Em fatura de assinatura, o admin é avisado e nada é cancelado sozinho.
- [x] Evento repetido ou fora de ordem não muda um estado mais novo.

### Fora do corte

- Enviar evidências pela aplicação: o painel da Stripe já faz isso.
- Bloquear a conta, ou impedir novas compras, por causa de contestação.
- Alertas antifraude antecipados do Radar.
- Cancelar a assinatura automaticamente na disputa perdida.
- Tela de compras ou de disputas no painel admin: o aviso leva à disputa na Stripe.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | estado novo da compra e tipo novo de notificação |
| `apps/api` | eventos de disputa no webhook, reaproveitando o caminho do estorno; leitura das notificações liberada para o próprio admin |
| `apps/app` | selo no histórico de compras, texto da notificação e o sino no painel admin |
| `apps/web` | N/A |
| `packages/*` | textos nos três idiomas |
| Infra/env | acrescentar os eventos de disputa ao endpoint de webhook na Stripe |

## Riscos e trade-offs

- O sino no painel admin não existe e entra neste corte. O esforço continua M, mas é a parte com mais chance de
  aumentar.
- Hoje só `paid` dá acesso. O estado novo precisa manter o acesso durante a contestação, e a volta para "paga" não pode
  creditar o pacote de novo.
- Saldo de créditos negativo quando o pacote já foi gasto: o core já aceita isso no estorno.
- Consulta (*inquiry*) não é disputa e usa estados próprios (`warning_*`), mas pode virar uma. O corte só avisa o admin.
- A Stripe não garante a ordem dos eventos, então a decisão usa o estado da disputa, não a ordem de chegada.
- Fork que não acrescentar os eventos no painel fica como hoje; o passo entra no `PRE-PRODUCTION.md`.

## Sinais de pronto

- Uma compra feita com cartão de teste de disputa gera o aviso no painel do admin e aparece "em contestação".
- Encerrada como perdida, a compra deixa de dar acesso e o extrato de créditos mostra o débito.
- Encerrada como ganha, a compra volta a "paga" e o saldo de créditos não muda.
- Reentregar o mesmo evento não duplica aviso nem débito.

## Perguntas em aberto

Nenhuma. A única pergunta da proposta era se o acesso deveria ser suspenso já na abertura. O corte segue a recomendação
aceita com ela: não suspender. A pessoa pode ter razão ou desistir, e a disputa pode ser ganha, então o acesso só sai na
derrota.

## Entrega

Branch `feat/payment-dispute-handling` · PR: pendente de merge · conferido em 2027-01-02.

| Item do corte | Onde está |
|---------------|-----------|
| Aviso a cada admin com valor, prazo e link, lido no painel admin | `apps/api/(shared)/lib/disputes.ts:52-76`, `apps/api/(shared)/repositories/user.repository.ts:426`, `apps/app/shared/lib/stripeDashboard.ts:5`, `apps/app/app/[locale]/(authenticated)/(admin)/admin/layout.tsx:58`, `apps/api/app/(guards)/common-panel.ts:211` |
| "Em contestação" no histórico, com o acesso mantido | `apps/api/(shared)/lib/purchase-state.ts:9`, `apps/app/shared/lib/billingStatus.ts:12` |
| Disputa perdida retira acesso e créditos | `apps/api/(shared)/lib/dispute-state.ts:64-74`, `apps/api/(shared)/lib/purchase-state.ts:210` |
| Disputa ganha volta a "paga" sem crédito novo | `apps/api/(shared)/lib/dispute-state.ts:73`, `apps/api/(shared)/lib/purchase-state.ts:198-213` |
| Fatura de assinatura: só o aviso | `apps/api/(shared)/lib/disputes.ts:79-118` (o webhook grava a disputa e avisa; não há chamada de cancelamento) |
| Evento repetido ou fora de ordem | `apps/api/(shared)/lib/dispute-state.ts:46-61`, `apps/api/(shared)/lib/disputes.ts:68` |

Os eventos entram em `apps/api/(shared)/lib/payment-events.ts:212-217` e em `packages/payments/account-setup.ts:13-15`.

**`/test`:** 23 critérios aprovados, nenhum reprovado, 1 não verificado (depende da Stripe real).

**Deriva:** nenhuma no corte.

**Pendências de infra** ([`docs/PRE-PRODUCTION.md`](../../PRE-PRODUCTION.md)): acrescentar os três eventos
`charge.dispute.*` ao endpoint de webhook, publicar a `apps/app` antes da `apps/api` ou as duas juntas, listar os eventos
que o primeiro cron vai recuperar e rodar o roteiro de sandbox.
