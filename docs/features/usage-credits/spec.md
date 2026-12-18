---
id: usage-credits
title: Créditos por uso, com compra de pacote, débito atômico na API e extrato
status: done
value: médio
effort: G
audience: produto
area: [packages/sdk, apps/api, apps/app, packages/internationalization, docs]
mode: subscription
depends_on: []
contends_on: [apps/api/app/(routes)/webhooks/payments/route.ts, apps/api/(shared)/lib/billing.ts, packages/sdk/src/client/index.ts]
feature: usage-credits
updated: 2026-12-17
---

# Créditos por uso, com compra de pacote, débito atômico na API e extrato

> **Resumo**
> - **O quê:** a pessoa compra um pacote de créditos pelo checkout da Stripe, vê o saldo e o extrato na conta, e a API
>   debita créditos de forma atômica antes de executar uma ação que custa dinheiro ao fork (uma chamada de IA, por
>   exemplo), recusando com um código próprio quando o saldo não cobre.
> - **Por quê:** produto com custo por uso não fecha a conta com assinatura de preço fixo, e hoje o core só sabe vender
>   acesso (assinatura ou compra vitalícia), não consumo.
> - **Status:** `done` (fechada na branch em 2026-12-17; em `main` pela PR #96, `39ea92b`) · valor médio · esforço G · produto
> - **Próximo passo:** nenhum. O `/spec --sync` de 2026-12-17 confirmou o merge e o CI verde nos seis jobs

## Problema

Um fork cujo custo cresce com o uso (IA, envio de mensagens, processamento) precisa cobrar por unidade consumida. Com o
que existe, ele só consegue liberar um recurso por assinatura ou por compra vitalícia; o cliente que usa muito sai caro
e o que usa pouco paga demais. Cada fork que precisar disso vai escrever o próprio saldo, e o erro comum é o débito em
dois passos (checa, executa, debita depois), que deixa gastar além do saldo quando duas requisições chegam juntas.

**Por que o descarte anterior foi revisto.** O `AUDIT.md` descartou "Metering / limites de uso / créditos" com
prevalência 2 de 10, por estar fora do corte de `plan-entitlements`. A prevalência continua 2 de 10. O que mudou: o
plano de portfólio pede créditos como modelo de monetização de primeira classe, ao lado de assinatura e compra única, e
a compra avulsa (`one-time-purchase`) entrou em `main` em 2026-11-29, o que deixa o checkout e o webhook prontos para
reaproveitar.

## O que já existe no repo

- `apps/api/app/(routes)/payments/purchases/route.ts:51`: checkout `mode: "payment"`; `:92-100` recusa com `409
  PAYMENTS_PURCHASE_ALREADY_OWNED` quem já tem o produto, o que impede comprar o mesmo pacote duas vezes.
- `apps/api/(shared)/lib/billing.ts:326-365`: sessão de compra avulsa, `quantity: 1` fixo (`:349`); os recursos do
  produto vão na metadata da sessão.
- `apps/api/(shared)/repositories/purchase.repository.ts:44-67`, `:86-125`: documento por compra e resumo no perfil,
  gravados na mesma transação; estados `pending`/`paid`/`failed`/`refunded`.
- `apps/api/app/(routes)/webhooks/payments/route.ts:115-204`: webhook com deduplicação por `event.id`; trata
  `checkout.session.completed`, pagamento assíncrono e `charge.refunded` (estorno total).
- `packages/sdk/src/types/payments/plan-access.ts`: `planAccessDenial` decide acesso por recurso, sem contagem.
- `apps/api/(shared)/repositories/organization-invitation.repository.ts:141-146` e
  `email-verification-code.repository.ts:83-118`: limites contados dentro de transação, o padrão a seguir para débito.
- Nenhum `FieldValue.increment`, saldo, carteira ou extrato no repositório.
- `docs/PAYMENTS.md:530` e `docs/features/plan-entitlements/spec.md:120-121`: créditos e cotas declarados fora do corte.
- **Lacuna:** saldo, compra repetível de pacote, débito atômico com recusa, extrato e efeito do estorno no saldo.

## Evidência de mercado

- Nota: [`reference/research/portfolio-validation-and-monetization.md`](../../../specs/reference/research/portfolio-validation-and-monetization.md)
- Prevalência: 2 de 10. Open SaaS tem o plano `credits10` ao lado das assinaturas. A Makerkit tem só um guia ("doesn't
  include credit-based billing out of the box"), com débito sob lock de linha e recusa `402 INSUFFICIENT_CREDITS`.
- Provedor: os billing credits da Stripe não servem. Só abatem fatura de assinatura com preço medido e proíbem uso como
  valor armazenado sem destino a produto do vendedor. O saldo fica no Firestore, com transação que aplica tudo ou nada.
- Moda: a demanda vem de produtos com IA. O mecanismo (saldo pré-pago debitado por uso) é anterior e não depende disso.
- Fontes: <https://docs.stripe.com/billing/subscriptions/usage-based/billing-credits> ·
  <https://makerkit.dev/docs/next-supabase-turbo/billing/credit-based-billing> ·
  <https://firebase.google.com/docs/firestore/manage-data/transactions>

## Proposta — corte de MVP

- [ ] Um produto avulso marcado como pacote de créditos no Dashboard da Stripe aparece na conta como "comprar créditos"
      e pode ser comprado quantas vezes a pessoa quiser; o pagamento confirmado pelo webhook soma os créditos ao saldo
      uma vez só, mesmo com o evento repetido.
- [ ] A conta mostra o saldo e o extrato (compra, débito, estorno), do mais recente para o mais antigo.
- [ ] A API oferece uma operação de débito usada pelas rotas que custam ao fork: debita e registra no extrato na mesma
      transação, ou recusa com um código de erro próprio, traduzido nos três idiomas, sem executar a ação.
- [ ] O recurso de referência `entity` demonstra o débito ligado por variável opcional (como já faz com o recurso
      exigido por plano); desligado, nada muda.
- [ ] Estorno total de um pacote tira do saldo os créditos daquele pacote; se já foram gastos, o saldo pode ficar
      negativo e novos débitos são recusados até nova compra.
- [ ] O saldo e o extrato entram na exportação de dados da conta e são apagados na exclusão.

### Fora do corte

- Créditos mensais incluídos na assinatura e recarga na renovação: vira extensão quando um fork pedir; o guia da
  Makerkit mostra os dois modos (zerar e acumular), e a escolha é de produto.
- Expiração de créditos e créditos promocionais concedidos pelo admin.
- Saldo por organização: no MVP o saldo é da pessoa que compra, como as compras avulsas.
- Cobrança medida da Stripe (Meters) e cobrança ao fim do período.
- Escolher quantidade no checkout: o pacote é o produto.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | tipos de saldo e extrato, ações de listar e comprar pacote |
| `apps/api` | coleção de saldo e de lançamentos, operação de débito em transação, compra repetível para produtos de crédito, crédito e estorno no webhook |
| `apps/app` | saldo, extrato e compra na aba de cobrança da conta |
| `apps/web` | nenhum |
| `packages/*` | textos e código de erro nos três idiomas |
| Infra/env | produto e preço avulso na Stripe com marcação de crédito; variável opcional da demonstração; regra do Firestore negando acesso direto |

## Riscos e trade-offs

- Débito em transação disputa o mesmo documento de saldo; um fork com rajadas de uso pela mesma conta vai ver novas
  tentativas e latência. Para o volume de um MVP é aceitável; acima disso, a conta precisa ser dividida.
- Vender crédito pré-pago tem implicação de termos de uso (reembolso, validade, o que acontece no encerramento da
  conta) que o core não decide. Se há exigência da regulação brasileira de pagamentos para crédito de uso interno: não
  confirmado.
- O estorno parcial continua só registrado, como em `one-time-purchase`; créditos não acompanham estorno parcial.
- Esforço G: mexe no checkout, no webhook e na conta, que são as áreas mais testadas do core.

## Sinais de pronto

- Comprar o mesmo pacote duas vezes soma os créditos das duas compras.
- Duas requisições simultâneas que custam mais que o saldo: uma passa, a outra é recusada com o código de saldo
  insuficiente, e o saldo nunca fica negativo por débito.
- O extrato mostra a compra, os débitos e um estorno.
- Reenviar o mesmo evento de pagamento não soma créditos de novo.

## Decisões

Tomadas pelo usuário na triagem de 2026-12-04.

- **O saldo é da pessoa**, como as compras avulsas. Saldo por organização vira extensão quando o primeiro fork B2B pedir.
- **A recusa por saldo insuficiente é `402`**, que diz ao cliente que a saída é pagar.
- **No estorno com créditos já gastos, o saldo fica negativo**, o que preserva o extrato e impede quem estornou de
  gastar de graça.
- Se crédito pré-pago de uso interno tem exigência da regulação brasileira de pagamentos segue não confirmado e
  continua nos riscos.

## Conferência da entrega

Conferida no working tree da branch em 2026-12-17, item por item do corte, contra o código. O
[`test/report.md`](test/report.md) serviu de pista.

| Item do corte | Evidência |
|---------------|-----------|
| Produto avulso marcado como pacote no Dashboard aparece como "comprar créditos", pode ser comprado quantas vezes a pessoa quiser, e o webhook soma os créditos uma vez só | `apps/api/(shared)/lib/billing-state.ts:185` (metadata `credits` lida por `parseCreditsMetadata`; valor inválido tira o produto do catálogo); `packages/sdk/src/types/payments/purchase.ts:27` (`OneTimeProductDTO.credits`); `apps/api/(shared)/lib/purchase-state.ts:171`, `:181` (pacote não entra em `productIds`, então a recusa `409 PAYMENTS_PURCHASE_ALREADY_OWNED` de `apps/api/app/(routes)/payments/purchases/route.ts:91-99` não o alcança), `:191-207` (`creditDeltaOf`: soma só na passagem para pago); `apps/api/(shared)/repositories/purchase.repository.ts:107-174` (lançamento com id fixo `purchase_<compra>` gravado na mesma transação da mudança de status, por isso o evento repetido não soma de novo); `apps/api/(shared)/lib/billing.ts:361-362` (`purchaseCredits` na metadata da sessão); rótulo em `apps/app/.../account/(components)/BillingProductCard.tsx:31` |
| A conta mostra o saldo e o extrato (compra, débito, estorno), do mais recente para o mais antigo | `apps/api/app/(routes)/payments/credits/route.ts` e `.../payments/credits/entries/route.ts`; `apps/api/(shared)/repositories/credit.repository.ts:63` (`getBalance`), `:162-192` (listagem por `createdAt` decrescente); índice `creditEntry (userId ASC, createdAt DESC)` em `firestore.indexes.json`; SDK `packages/sdk/src/actions/payments/action.ts:139`, `:152`; `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountCreditsSection.tsx` com `useFindCreditBalance` e `useListCreditEntries`, montada em `AccountBillingPanel.tsx:422`; textos em `translations/apps/app/pages/common/account.ts:407`, `:890`, `:1378` |
| Operação de débito na API: debita e registra no extrato na mesma transação, ou recusa com código próprio nos três idiomas, sem executar a ação | `credit.repository.ts:95-121` (`debit` compara o saldo dentro da transação e nunca o leva abaixo de zero), `:124-160` (`reverseDebit`, uma vez só); `apps/api/(shared)/lib/credits.ts:23-28` (`402 CREDITS_INSUFFICIENT`), `:35-62` (`chargeCredits`: reserva antes da ação e devolve quando ela falha ou não acontece); `packages/sdk/src/types/payments/credits.ts:28`; texto em `translations/packages/shared/utils.ts:122`, `:362`, `:604` |
| O `entity` demonstra o débito por variável opcional; desligado, nada muda | `apps/api/(shared)/lib/entity-plan.ts:18-25` (`entityCreditCost`); `apps/api/app/(routes)/entities/route.ts:105-117`; `apps/api/env.ts:53`, `:110`; `apps/api/.env.example:145` (vazio); sem cobrança configurada, `creditChargeOf` devolve `null` (`credits.ts:14-21`) |
| Estorno total tira do saldo os créditos do pacote; o saldo pode ficar negativo e novos débitos são recusados até nova compra | `purchase-state.ts:203-204` (`refund` com `-credits`, só para compra que estava paga); `purchase.repository.ts:163-174`; `packages/sdk/src/types/payments/credits.ts:11` (saldo negativo documentado) |
| Saldo e extrato entram na exportação e são apagados na exclusão | `apps/api/(shared)/lib/account-export.ts:175-176`; `apps/api/(shared)/lib/account-erasure.ts:247-249` (passo `credits`); `credit.repository.ts:194-196` (`purgeAllByUserId` apaga o extrato e o saldo); `docs/ROPA.md:78` (registro 3) |

**Placar do `/test`:** nenhum critério reprovado na rodada 2. A rodada 1 reprovou dois pontos, os dois corrigidos pelo
`/review` e medidos de novo no app:

- o duplo checkout: clicar em "Comprar créditos" e logo depois em outra compra abria duas sessões. Agora sai um
  `POST /payments/purchases` só, e os botões das duas seções e dos planos ficam travados até a resposta;
- a seção de créditos sumia quando o catálogo de planos respondia erro. Agora ela monta mesmo com `/payments/plans` em
  `503`.

A corrida no repositório (crédito repetido, débito concorrente) passou no emulador. Ficaram sem medição, porque
dependem de uma conta Stripe de teste:

- crédito idempotente com o evento reentregue pela Stripe (`stripe events resend`);
- estorno real pelo Dashboard deixando o saldo negativo;
- a sessão real de checkout de um pacote já comprado; o rótulo "Comprar créditos" foi medido no app e a ausência da
  recusa `409` só por teste de rota.

**Como o `/test` rodou sem Stripe.** A API subiu com `STRIPE_SECRET_KEY` e `STRIPE_WEBHOOK_SECRET` preenchidas com
placeholders sem validade e `ENTITY_CREDIT_COST=5`, tudo só na variável do comando, para ligar `isBillingEnabled()`. O
catálogo de pacotes e planos veio de um proxy local com resposta fixa, no scratchpad, porque a API não consegue lê-lo
da Stripe sem chave válida. Detalhe em [`test/criterios-aceite.md`](test/criterios-aceite.md) e
[`test/report.md`](test/report.md).

**Deriva.** Nenhuma contra o corte. Pontos que a spec deixava abertos e a implementação decidiu:

- a recusa por saldo é `402 Payment Required`, com o código `CREDITS_INSUFFICIENT`;
- a ação que custa dinheiro não cabe numa transação do Firestore, então o débito acontece antes, e o crédito volta
  quando a ação falha ou não acontece;
- o pacote é identificado pela metadata `credits` do produto na Stripe, com inteiro de 1 a 1.000.000; outro valor
  tira o produto do catálogo em vez de vendê-lo como compra comum.

**Pendências de infra:** [`docs/PRE-PRODUCTION.md`](../../PRE-PRODUCTION.md), item 24:

- produto com preço One-off e metadata `credits` no Dashboard;
- índice composto `creditEntry (userId ASC, createdAt DESC)` publicado. Sem ele, o extrato responde
  `503 PAGINATION_INDEX_MISSING`, e o emulador não acusa a falta;
- termos de uso com a regra de reembolso e de validade dos créditos. Se a regulação brasileira pede algo além disso
  para crédito pré-pago de uso interno, não foi confirmado.

Nenhum evento novo de webhook nem regra nova do Firestore.

**Mudança de contrato no SDK.** `OneTimeProductDTO` ganhou `credits: number | null`, obrigatório. Quem só lê o DTO
não precisa mudar nada. Fork que monta o objeto à mão (mock de teste, mapper próprio) falha no `typecheck` até
acrescentar `credits: null`. Está registrado no `CHANGELOG.md`.

**Branch:** `guilhermebittelbrunn/spec-passive-income-systems`. **PR:** #96, mergeada em 2026-12-17 como `39ea92b`, CI verde nos seis jobs no SHA de merge (`gh run 50060554069`).
