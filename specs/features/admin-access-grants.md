---
id: admin-access-grants
title: Admin libera acesso ou créditos de cortesia
status: proposed
value: alto
effort: M
audience: produto
area: [packages/sdk, apps/api, apps/app, packages/internationalization]
mode: subscription
depends_on: []
contends_on: [apps/api/(shared)/lib/plan-access.ts, apps/api/(shared)/repositories/credit.repository.ts, packages/sdk/src/types/audit/audit.ts]
feature: "-"
updated: 2027-01-01
---

# Admin libera acesso ou créditos de cortesia

> **Resumo**
> - **O quê:** na ficha do usuário, o admin concede créditos ou acesso pago por um prazo, com motivo, e pode encerrar a
>   concessão antes.
> - **Por quê:** compensar um cliente por uma falha ou liberar um parceiro hoje exige mexer no banco ou fazer a pessoa
>   passar pelo checkout.
> - **Status:** `proposed` · valor alto · esforço M · produto
> - **Próximo passo:** aguardando triagem

## Problema

Quem opera um produto pequeno faz exceções toda semana: devolve créditos depois de uma falha, libera o plano pago para
quem testa o beta, estende o acesso de alguém que teve problema com o cartão. O admin vê a situação da pessoa na ficha,
mas não consegue agir. O cupom de 100% resolve parte da assinatura, só que obriga a pessoa a passar pelo checkout e não
serve para créditos.

## O que já existe no repo

- `packages/sdk/src/types/payments/credits.ts:1-6`: o extrato conhece compra, débito, reversão e reembolso.
- `apps/api/(shared)/repositories/credit.repository.ts:74`: `stageEntry` muda o saldo e grava o lançamento na mesma
  transação.
- `apps/api/(shared)/lib/plan-access.ts:26-38`: `toPlanAccess` decide o acesso a partir de assinatura, recursos da
  Stripe e compra avulsa.
- `apps/api/(shared)/lib/plan-limits.ts:59-64`: os limites por plano usam a mesma função.
- `apps/app/app/[locale]/(authenticated)/(admin)/admin/(pages)/users/(pages)/[id]/(components)/UserBillingSection.tsx`:
  bloco de cobrança da ficha, só leitura.
- `docs/PAYMENTS.md:932-934`: "crédito concedido pelo admin" está declarado fora do corte.
- **Lacuna:** nenhuma origem de acesso além do pagamento e nenhuma rota de admin que mude saldo.

## Evidência de mercado

- Stripe: a concessão de créditos tem categoria promocional ("Grant billing credits for free to your customers") e data
  de expiração opcional.
- RevenueCat: o painel concede um acesso promocional na ficha do cliente, com duração escolhida, e o retira no fim do
  prazo. Lido pelo resumo da busca: a página de documentação respondeu 404 ao leitor automático.
- Prevalência entre starters: não medida. O argumento é a operação do dia a dia, não a presença em kits.
- Fontes, lidas em 2027-01-01: <https://docs.stripe.com/billing/subscriptions/usage-based/billing-credits> ·
  <https://www.revenuecat.com/reference/grant-a-promotional-entitlement>

## Proposta — corte de MVP

- [ ] Na ficha do usuário, o admin adiciona créditos informando quantidade e motivo. O saldo muda na hora.
- [ ] O admin concede acesso a um plano até uma data, com motivo. O acesso vale nas telas e nos limites como se a pessoa
      tivesse pago.
- [ ] No fim do prazo o acesso cai sozinho, sem depender de tarefa agendada.
- [ ] O admin encerra a concessão de acesso antes do prazo.
- [ ] A pessoa vê a cortesia na aba de cobrança, com a data do fim, e recebe aviso no sino.
- [ ] Cada concessão e cada encerramento entram na auditoria com autor, alvo e motivo.

### Fora do corte

- Tirar créditos manualmente: abre discussão de saldo negativo e direito do cliente.
- Conceder a várias pessoas de uma vez.
- Mudar a assinatura na Stripe, dar desconto ou estornar: o painel da Stripe já faz.
- Crédito com validade: o saldo do core não tem vencimento.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | tipo novo no extrato, estado da concessão no acesso ao plano, ações de admin |
| `apps/api` | rotas com guard de admin, concessão como quarta origem em `toPlanAccess`, auditoria, aviso |
| `apps/app` | ações na ficha do usuário e linha de cortesia na aba de cobrança |
| `apps/web` | N/A |
| `packages/*` | textos nos três idiomas |
| Infra/env | nenhuma variável nova; sem cobrança configurada, as ações não aparecem |

## Riscos e trade-offs

- Cortesia não é receita. Ela não pode entrar no resumo de cobrança nem na contagem de assinaturas ativas.
- Quem está em cortesia e decide assinar precisa conseguir. O checkout não pode tratar a concessão como assinatura viva.
- Duplo clique não pode creditar duas vezes. A ação precisa de uma chave por pedido.
- Os recursos de cada plano vivem na Stripe. Conceder "o plano" exige ler quais recursos ele dá no momento, e o
  `/analyze` decide se grava a lista ou consulta.
- Um admin mal-intencionado ganha um caminho novo para dar acesso. A auditoria com motivo obrigatório é o controle do
  corte, porque o core não tem níveis de admin.

## Sinais de pronto

- O admin dá 50 créditos, e o extrato da pessoa mostra a cortesia e o saldo novo.
- Uma conta gratuita com acesso concedido por 7 dias usa um recurso pago e o perde na data, sem ação de ninguém.
- O resumo de cobrança do admin não muda com a concessão.

## Perguntas em aberto

- O motivo aparece para a pessoa? **Recomendação:** não. Ela vê "cortesia" e a data; o motivo é interno.
- Qual é o prazo máximo? **Recomendação:** um ano, renovável, para uma exceção não virar acesso eterno esquecido.
