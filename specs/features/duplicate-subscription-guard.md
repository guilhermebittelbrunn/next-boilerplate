---
id: duplicate-subscription-guard
title: Impedir a segunda assinatura paga por uma página de checkout esquecida
status: proposed
value: alto
effort: M
audience: produto
area: [apps/api]
mode: subscription
depends_on: []
contends_on: [apps/api/(shared)/lib/billing.ts, apps/api/(shared)/lib/billing-sync.ts, apps/api/(shared)/lib/account-erasure.ts]
feature: "-"
updated: 2027-01-01
---

# Impedir a segunda assinatura paga por uma página de checkout esquecida

> **Resumo**
> - **O quê:** Cada pessoa passa a ter no máximo uma página de checkout de assinatura pagável. Abrir outra, assinar ou
>   excluir a conta encerra a anterior, e uma segunda assinatura viva gera alerta para o operador.
> - **Por quê:** Uma página de pagamento aberta continua pagável por 24 horas, mesmo depois de a pessoa já ter assinado
>   por outra aba. O resultado é cobrança em dobro sem vínculo com o perfil.
> - **Status:** `proposed` · valor alto · esforço M · produto
> - **Próximo passo:** aguardando triagem; depois `/analyze duplicate-subscription-guard`

## Problema

Quem abre o checkout em duas abas, paga na primeira e volta à segunda horas depois assina de novo. O perfil guarda
só a assinatura mais recente. A outra continua cobrando, não aparece no app e não é cancelada quando a pessoa exclui a
conta. Há um caso parecido: a pessoa abre o checkout, exclui a conta e paga na aba que ficou aberta. O dinheiro entra e
não há perfil para receber o plano.

## O que já existe no repo

Âncoras conferidas em `48cfc7c1`, em 2027-01-01.

- O checkout recusa com 409 quando o perfil já tem assinatura viva gravada
  (`apps/api/app/(routes)/payments/checkout/route.ts:49`) ou pagamento assíncrono pendente (`:56`). As duas checagens
  olham o perfil no momento de criar a sessão, nunca as sessões já criadas.
- A sessão de assinatura nasce sem prazo próprio (`apps/api/(shared)/lib/billing.ts:299`), e a de compra avulsa também
  (`:359`). Uma busca por `expires_at`, `sessions.expire` e `sessions.list` em `apps/` e `packages/` não encontra uso.
- A API já consulta as assinaturas de um cliente na Stripe, mas só para decidir se ele tem direito a teste grátis
  (`apps/api/(shared)/lib/billing.ts:70`). O resultado não impede o checkout.
- A exclusão de conta cancela só a assinatura gravada no perfil (`apps/api/(shared)/lib/account-erasure.ts:241`) e
  não encerra a página de checkout aberta. Um pagamento posterior cai em "perfil não encontrado", que apenas registra
  uma linha de log (`apps/api/(shared)/lib/billing-sync.ts:63`).
- O coletor de erros já recebe alertas de pagamento sem dado pessoal
  (`apps/api/(shared)/lib/payment-event-recovery.ts:240`, `apps/api/(shared)/lib/withdrawals.ts:406`).
- O risco está documentado como aceito em `docs/PRE-PRODUCTION.md:872` e `docs/PAYMENTS.md:404`, com a decisão deixada
  para antes do release (`docs/PRE-PRODUCTION.md:821`).
- **Lacuna:** nada encerra uma sessão aberta que deixou de fazer sentido, e nada percebe a segunda assinatura viva.

**Por que reabrir um risco aceito.** O aceite em `docs/features/billing-subscription/spec.md:170` partiu de uma janela
curta, entre o pagamento e o primeiro webhook. A documentação da Stripe mostra outra duração: a sessão fica pagável por
24 horas quando não se define prazo. Além disso, a correção sugerida em `docs/PRE-PRODUCTION.md:880` (consultar as
assinaturas antes de criar a sessão) não resolve o caso das duas abas, porque as duas sessões já existem quando o
primeiro pagamento acontece.

## Evidência de mercado

- Prevalência: não medida entre starters. O argumento aqui é o comportamento documentado do provedor.
- Fontes (consultadas em 2026-12-24):
  - [Stripe, criar sessão de Checkout](https://docs.stripe.com/api/checkout/sessions/create): `expires_at` aceita de
    30 minutos a 24 horas, e o padrão é 24 horas a partir da criação.
  - [Stripe, expirar sessão](https://docs.stripe.com/api/checkout/sessions/expire): só vale para sessão `open`; depois
    de expirada, o cliente não consegue concluir o pagamento.
  - [Stripe, limitar a uma assinatura](https://docs.stripe.com/payments/checkout/limit-subscriptions.md?ui=full-page):
    existe um ajuste no Dashboard que redireciona quem já assina. A página diz que, sem ele, o cliente pode criar
    várias assinaturas. Não diz o que acontece com uma sessão que já estava aberta (não confirmado).

## Proposta: corte de MVP

- [ ] Ao pedir um novo checkout de assinatura, a API encerra as sessões de assinatura ainda abertas daquele cliente.
- [ ] Antes de criar a sessão, a API pergunta à Stripe se o cliente já tem assinatura viva e responde com o mesmo 409
      de hoje, `PAYMENTS_SUBSCRIPTION_ALREADY_ACTIVE`.
- [ ] Quando uma assinatura fica ativa, as outras sessões de assinatura abertas do cliente são encerradas.
- [ ] A exclusão de conta encerra as sessões abertas (assinatura e compra avulsa) antes de apagar o perfil.
- [ ] Se mesmo assim chegar uma segunda assinatura viva para o cliente, a API emite um alerta com os dois
      identificadores da Stripe, sem dado pessoal.

### Fora do corte

- Cancelar ou reembolsar a segunda assinatura automaticamente. Mexer em dinheiro sem uma pessoa olhar é decisão do fork.
- Tela no admin para assinaturas duplicadas.
- Limitar compras avulsas repetidas: comprar duas vezes pode ser intencional.
- Encerrar as sessões abertas quando o admin arquiva um usuário (`apps/api/app/(routes)/users/[id]/route.ts:215`). O
  arquivamento também cancela só a assinatura gravada, então a mesma página esquecida segue pagável. Fica para uma
  tarefa seguinte, que reaproveita o encerramento criado aqui.
- Reprocessar eventos perdidos, já entregue em `payment-event-recovery`.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | nenhum; o código de erro já existe |
| `apps/api` | criação do checkout, reação à assinatura ativada e exclusão de conta |
| `apps/app` | nenhum; o 409 já tem mensagem |
| `apps/web` | nenhum |
| `packages/*` | nenhum |
| Infra/env | nenhuma variável; o texto de risco aceito em `docs/PRE-PRODUCTION.md` e `docs/PAYMENTS.md` precisa ser atualizado |

## Riscos e trade-offs

- Cada checkout faz mais chamadas à Stripe, o que aumenta um pouco a espera antes do redirecionamento.
- Uma aba antiga passa a mostrar a página de sessão expirada da Stripe. A pessoa precisa voltar ao app.
- Dois pedidos simultâneos ainda podem criar duas sessões. O encerramento ao ativar a assinatura cobre esse resto, e o
  alerta cobre dois pagamentos no mesmo instante.
- A mesma assinatura chega à API por três caminhos: webhook, volta do checkout e recuperação diária de eventos. O
  alerta não pode repetir a cada um deles.
- Falha ao encerrar uma sessão durante a exclusão de conta precisa de regra: parar a exclusão ou seguir com alerta.

## Sinais de pronto

- Com duas abas de checkout abertas, pagar na primeira faz a segunda recusar o pagamento, medido na sandbox.
- Excluir a conta com um checkout aberto torna aquela página não pagável.
- Um cliente com assinatura viva na Stripe e perfil sem assinatura gravada recebe 409 ao pedir checkout.
- Uma segunda assinatura viva simulada produz exatamente um alerta.

## Perguntas em aberto

Nenhuma bloqueia o `/analyze`: sem outra resposta na triagem, vale a recomendação.

- Reduzir também o prazo da sessão para menos de 24 horas? **Recomendação:** não no MVP; encerrar a sessão resolve o
  caso sem apressar quem ainda está decidindo.
- Falhou o encerramento durante a exclusão de conta: bloquear ou seguir? **Recomendação:** bloquear, como já acontece
  quando o cancelamento da assinatura falha.
