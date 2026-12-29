---
id: payment-event-recovery
title: Recuperar eventos de pagamento perdidos
status: done
value: alto
effort: M
audience: confianca
area: [apps/api]
mode: subscription
depends_on: []
contends_on: ["apps/api/app/(routes)/webhooks/payments/route.ts", apps/api/vercel.json]
feature: payment-event-recovery
updated: 2026-12-29
---

# Recuperar eventos de pagamento perdidos

> **Resumo**
> - **O quê:** uma tarefa diária busca na Stripe os eventos que não chegaram e os processa.
> - **Por quê:** o acesso pago depende do webhook; evento perdido vira cliente pagando sem acesso, ou o contrário.
> - **Status:** `done` · valor alto · esforço M · confianca
> - **Próximo passo:** entregue, ver "Conferência da entrega"

## Problema

O plano de cada pessoa é uma cópia do que a Stripe avisou por webhook. Se o endereço do webhook muda, o segredo é
trocado errado ou a API fica fora do ar por um feriado, a Stripe tenta por três dias e desiste. O dono do fork descobre
quando alguém reclama que pagou e não entrou. Quem cancelou e continua com acesso não reclama, e esse caso ninguém vê.

Num portfólio com vários produtos pequenos, ninguém olha a tela de webhooks da Stripe todo dia.

## O que já existe no repo

- `apps/api/app/(routes)/webhooks/payments/route.ts:243`: o comentário da rota registra a dependência das novas
  tentativas da Stripe, por até três dias.
- `apps/api/app/(routes)/webhooks/payments/route.ts:278`: evento já processado é reconhecido pelo id e ignorado.
- `apps/api/(shared)/lib/billing-sync.ts:239`, `:306` e `:169`: assinatura, recursos do plano e compra avulsa têm
  funções de reconciliação que não dependem da rota.
- `apps/api/(shared)/lib/billing-sync.ts:368`: a volta do checkout já sincroniza sem esperar o webhook, só naquele
  momento.
- `apps/api/app/(routes)/cron/reengagement/route.ts` e `apps/api/vercel.json`: uma tarefa diária com segredo já roda no
  core.
- **Lacuna:** nada procura o evento que não chegou.

## Evidência de mercado

- A Stripe tenta entregar por até três dias em produção e não garante a ordem dos eventos.
- A Stripe devolve eventos dos últimos 30 dias e documenta a recuperação: listar os não entregues, processar em ordem
  cronológica e guardar os ids para não processar duas vezes.
- O filtro de não entregues da Stripe inclui os eventos com entrega ainda pendente e os que falharam em ao menos um dos
  endpoints. Processar um evento por fora do webhook não o marca como entregue.
- A Vercel aceita, no plano Hobby, 100 tarefas agendadas por projeto, cada uma no máximo uma vez por dia. A página, de
  2026-11-05, diz que as Cron Jobs vão migrar para um recurso chamado Schedules.
- Prevalência entre starters: não medida.
- Nota relacionada: [`client-errors-and-billing-sync.md`](../../../specs/reference/research/client-errors-and-billing-sync.md).
- Fontes, consultadas em 2026-12-23: <https://docs.stripe.com/webhooks> ·
  <https://docs.stripe.com/webhooks/process-undelivered-events> ·
  <https://vercel.com/docs/cron-jobs/usage-and-pricing>

## Proposta: corte de MVP

- [x] Uma vez por dia, a API pede à Stripe os eventos não entregues dos tipos que o webhook trata.
- [x] A tarefa vem ligada sempre que a cobrança está configurada, sem variável própria para ativá-la.
- [x] Cada evento passa pelo mesmo processamento do webhook, do mais antigo para o mais novo.
- [x] Evento já processado é ignorado, e um evento que falha não impede os seguintes.
- [x] Quando algo é recuperado, o coletor de erros recebe um alerta com a quantidade e os tipos, sem dado pessoal.
- [x] Um comando faz a mesma busca à mão, com um modo que só mostra o que seria processado.
- [x] Com a cobrança desligada, a tarefa responde que não há o que fazer.

### Fora do corte

- Comparar toda assinatura gravada com a Stripe: custa uma chamada por cliente. Volta se a busca por evento não bastar.
- Tela no admin com eventos recuperados: o alerta e o log bastam para começar.
- Eventos com mais de 30 dias: a Stripe não os devolve. O comando avisa quando a janela não cobre a queda.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | nenhum |
| `apps/api` | processamento do evento separado da rota, tarefa diária, comando de recuperação |
| `apps/app` | nenhum |
| `apps/web` | N/A |
| `packages/*` | nenhum |
| Infra/env | uma entrada nova de cron; usa o segredo de cron e a chave da Stripe que já existem |

## Riscos e trade-offs

- Um evento antigo não pode sobrescrever um estado mais novo. As gravações de assinatura, recursos, pagamento pendente e
  compra já comparam o instante do evento; o teste precisa provar isso para cada tipo recuperado.
- A Stripe pode reenviar um evento enquanto a tarefa o processa. As duas execuções precisam terminar no mesmo estado, e
  o aviso no sino não pode sair em dobro.
- Um evento recuperado continua na lista de não entregues até completar 30 dias. O alerta deve contar só o que foi
  processado naquela execução, senão repete todo dia.
- A documentação consultada não diz se a lista de não entregues traz os eventos criados com o endpoint desativado ou
  apagado. O `/analyze` precisa confirmar isso na Stripe de teste. Se eles ficarem de fora, a busca lista todos os
  eventos dos tipos tratados e descarta pelo id os já processados.
- Uma queda longa pode deixar mais eventos do que cabem no tempo de uma execução. A tarefa para no limite e continua no
  dia seguinte.
- Se mais de um endpoint estiver cadastrado na Stripe, "não entregue" pode se referir a outro. A conferência por id
  evita repetição, mas o fork pode ver alerta de evento que não era dele.
- O teste de ponta a ponta precisa da Stripe de teste, com o endpoint desligado por alguns minutos.

## Sinais de pronto

- Com o webhook desligado, uma assinatura cancelada na Stripe perde o acesso depois da tarefa.
- Rodar a tarefa duas vezes seguidas não muda nada na segunda.
- O modo de simulação lista os eventos e não grava.
- Uma chamada à rota sem o segredo é recusada.

## Perguntas em aberto

Nenhuma. A tarefa vem ligada por padrão, como a proposta recomendava: ela só lê a Stripe quando há chave.

## Conferência da entrega

Branch `feat/payment-event-recovery`. PR: pendente de merge.

| Item do corte | Evidência |
|---|---|
| Busca diária dos eventos dos tipos tratados | `apps/api/vercel.json` (cron `/cron/payment-events`), `apps/api/(shared)/lib/payment-event-recovery.ts:60-84` |
| Ligada sempre que há cobrança | `apps/api/app/(routes)/cron/payment-events/route.ts:60-63` |
| Mesmo processamento do webhook, do mais antigo ao mais novo | `apps/api/(shared)/lib/payment-events.ts:240`, `payment-event-recovery.ts:86-123` |
| Processado é ignorado; falha não barra os seguintes | `payment-events.ts:245-247`, `payment-event-recovery.ts:213-235` |
| Alerta com quantidade e tipos, sem dado pessoal | `payment-event-recovery.ts:239-256` |
| Comando manual com simulação | `apps/api/scripts/recover-payment-events.mjs:48-50` |
| Cobrança desligada responde que não há o que fazer | `route.ts:60-63` |

**Deriva:** a tarefa lista todos os eventos dos tipos tratados e descarta pelo id os já processados, em vez de pedir só os
não entregues. A alternativa está prevista em "Riscos e trade-offs".

**Placar do `/test`:** ver [`test/criterios-aceite.md`](test/criterios-aceite.md). Um critério reprovado: um `updated`
antigo de uma assinatura substituída pode devolver acesso cancelado, quando a assinatura gravada é outra, já encerrada ou
`incomplete`. A medição na sandbox da Stripe não foi verificada.

**Pendências de infra:** `CRON_SECRET` e deploy da `apps/api`, no `docs/PRE-PRODUCTION.md`.
