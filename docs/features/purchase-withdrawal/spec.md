---
id: purchase-withdrawal
title: Desistir da compra dentro do prazo legal
status: done
value: alto
effort: M
audience: confianca
area: [apps/api, apps/app, packages/sdk, packages/email, packages/internationalization]
mode: subscription
depends_on: []
contends_on: ["apps/api/app/(routes)/webhooks/payments/route.ts", "apps/api/(shared)/lib/billing.ts", packages/sdk/src/actions/payments/action.ts]
feature: purchase-withdrawal
updated: 2026-12-29
---

# Desistir da compra dentro do prazo legal

> **Resumo**
> - **O quê:** a pessoa desiste de uma compra recente pela própria conta e recebe o reembolso.
> - **Por quê:** a lei brasileira dá 7 dias para desistir de compra feita pela internet, e o core não oferece caminho nenhum.
> - **Status:** `done` · valor alto · esforço M · confianca
> - **Próximo passo:** entregue, aguardando merge

## Problema

Quem assina ou compra um pacote e se arrepende precisa escrever para o suporte e esperar alguém abrir o Dashboard da
Stripe. No Brasil, o consumidor pode desistir em 7 dias pela mesma ferramenta que usou para comprar. A documentação do
repositório diz que isso se configura no Customer Portal, e um fork que confie nela vai ao ar sem o recurso.

Reembolsar à mão uma assinatura também não basta: o webhook só registra o reembolso de fatura, e a assinatura continua
ativa e volta a cobrar.

## O que já existe no repo

Âncoras conferidas em 2026-12-24, no commit `766163d1`.

- `docs/PAYMENTS.md:750-752`: afirma que a política de arrependimento "se configura no Customer Portal".
  `docs/PRE-PRODUCTION.md:641` e `:740-741` repetem a orientação.
- `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountPurchasesSection.tsx:65-103`: o
  histórico mostra produto, valor, data e status, sem ação. Só lista compra avulsa e pacote de créditos.
- `apps/api/app/(routes)/webhooks/payments/route.ts:34-67`: o reembolso total de compra avulsa retira o acesso; o
  parcial só vai para o log.
- `apps/api/(shared)/repositories/purchase.repository.ts:185-188`: o reembolso de uma fatura de assinatura grava um
  marcador que nada lê.
- `apps/api/(shared)/repositories/paid-invoice.repository.ts:36-40`: a fatura paga é guardada sem referência à pessoa.
  Descobrir a primeira cobrança de alguém passa pela Stripe ou por um dado novo.
- `apps/api/(shared)/lib/purchase-state.ts:191-206`: o reembolso de um pacote estorna os créditos. O saldo pode ficar
  negativo, caso que a tela já explica.
- `apps/api/(shared)/lib/billing.ts:395-407`: cancelamento imediato de assinatura, usado na exclusão da conta e no
  arquivamento de usuário pelo admin.
- `apps/api/(shared)/lib/billing-state.ts:101-110`: o plano pode ter teste grátis, então a primeira fatura pode ser de
  valor zero.
- **Lacuna:** nenhuma rota, botão ou chamada inicia um reembolso (`refunds.create`: 0 ocorrências no código de `apps/`
  e `packages/`), e a aba de cobrança não mostra o reembolso de uma assinatura.

O [registro de auditoria](../../../specs/reference/AUDIT.md) descartou "reembolso em UI própria" porque o Customer Portal cobriria o
caso. A página de configuração do portal não cita reembolso, então o motivo do descarte caiu.

## Evidência de mercado

As duas páginas da Stripe foram relidas em 2026-12-24. As fontes legais vêm da descoberta de 2026-12-23 e não puderam
ser reabertas nesta sessão.

- [Configuração do Customer Portal](https://docs.stripe.com/customer-management/configure-portal): plano, quantidade,
  cancelamento, pausa, dados de cobrança e faturas. Nenhuma menção a reembolso.
- [Reembolsos na Stripe](https://docs.stripe.com/refunds): saem por API ou Dashboard, e a tarifa original não volta. No
  boleto, a Stripe pede os dados bancários ao cliente por e-mail; se ele não responde no prazo, o reembolso falha.
- [CDC, art. 49](https://www.planalto.gov.br/ccivil_03/leis/l8078compilado.htm): 7 dias, com devolução do valor.
- [Decreto 7.962/2013, art. 5º](https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2013/decreto/d7962.htm): desistência
  pela mesma ferramenta da contratação e confirmação imediata do recebimento.
- [Diretiva (UE) 2023/2673](https://eur-lex.europa.eu/eli/dir/2023/2673/oj/eng): função de desistência em duas etapas
  para contratos online, desde 2026-06-19. O prazo geral na União Europeia é de 14 dias.
- Prevalência em starters: não medida. A justificativa é a obrigação legal, não o hábito do mercado.

**Não confirmado:** o texto literal do art. 11-A da diretiva (a leitura veio de resumo), se um SaaS conta como serviço
ou conteúdo digital, e como o teste grátis afeta o prazo do art. 49. Cada fork confirma com o próprio jurídico.

## Proposta — corte de MVP

- [ ] A compra avulsa, o pacote de créditos e a primeira cobrança com valor de uma assinatura mostram "Desistir da
  compra" enquanto estão no prazo. Fora dele, a ação não aparece, e a API recusa o pedido.
- [ ] A confirmação tem duas etapas e diz o valor devolvido e o que a pessoa perde.
- [ ] O pedido aceito gera o reembolso total e retira o acesso. Na assinatura, também encerra a assinatura na hora, sem
  nova cobrança.
- [ ] Quem já gastou créditos do pacote não recebe o reembolso automático: a tela explica o motivo e aponta o contato do
  suporte.
- [ ] A pessoa recebe na hora um e-mail confirmando o pedido e vê a situação do reembolso na aba de cobrança, tanto da
  compra avulsa quanto da assinatura. Um reembolso que falhou aparece como falho.
- [ ] `PAYMENTS.md` e `PRE-PRODUCTION.md` deixam de atribuir o reembolso ao Customer Portal.

### Fora do corte

- Reembolso parcial ou proporcional e reembolso de renovação: dependem da política de cada fork.
- Disputa de cartão e painel de reembolsos no admin: o Dashboard da Stripe atende.
- Descontar reembolsos da receita na home do admin, que hoje já avisa que não desconta.
- Texto jurídico pronto: cada fork revisa o seu.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | ação de desistência; elegibilidade e situação do reembolso na compra e na assinatura |
| `apps/api` | rota autenticada, regra de elegibilidade, webhook tratando o reembolso de assinatura e o reembolso que falha |
| `apps/app` | ação, confirmação e situação do reembolso na aba de cobrança |
| `apps/web` | N/A |
| `packages/*` | template de e-mail e textos nos 3 idiomas |
| Infra/env | prazo configurável por fork; eventos de reembolso no endpoint da Stripe, hoje opcionais (`charge.refunded`) |

## Riscos e trade-offs

- Abuso: usar o produto por 7 dias e pedir o dinheiro de volta. O bloqueio por crédito gasto cobre só os pacotes.
- O saldo de créditos é um só por pessoa. Com mais de um pacote, saber se "este pacote" foi gasto exige uma regra, que o
  `/analyze` define.
- Dois cliques não podem gerar dois reembolsos.
- O reembolso pode sair e o cancelamento da assinatura falhar, ou o contrário. Repetir o pedido precisa completar o que
  faltou.
- No boleto, o reembolso fica pendente até o cliente informar a conta bancária, e o acesso já saiu. Se o prazo vencer, a
  pessoa fica sem o produto e sem o dinheiro até falar com o suporte.
- O fork perde a tarifa da Stripe em cada desistência.
- Fork que não inscreve os eventos de reembolso no endpoint não vê a situação avançar.
- Fork sem as chaves da Stripe não vê diferença.

## Sinais de pronto

- Uma compra de teste feita hoje é desfeita pela pessoa, sem ajuda do suporte.
- A assinatura desfeita não gera nova cobrança.
- Uma compra com prazo vencido é recusada também quando a chamada vai direto à API.
- Dois pedidos seguidos para a mesma compra geram um reembolso só.
- Quem fez teste grátis consegue desistir da primeira cobrança que pagou.

## Decisões adotadas

Aplicadas pela recomendação, sem consulta. A triagem pode mudar qualquer uma.

- **Reembolso automático, sem fila no admin.** Quem já gastou créditos do pacote vai para o suporte.
- **Prazo padrão de 7 dias, configurável por fork,** com aviso no `FORKING.md` de que a União Europeia pede 14.
- **O prazo conta da confirmação do pagamento,** e não do clique em comprar. No boleto, a data muda a favor da pessoa.
- **Depois de um teste grátis, vale a primeira cobrança com valor.** A leitura jurídica não está confirmada; esta é a
  opção mais favorável ao consumidor.

## Perguntas em aberto

Nenhuma.

## Conferência da entrega

Branch `feat/purchase-withdrawal`. PR: pendente de merge.

- Desistência oferecida e recusada fora do prazo: `apps/api/(shared)/lib/withdrawals.ts:86` (primeira cobrança), `:229`
  (aceite) e `:520` (lista); rota em `apps/api/app/(routes)/payments/withdrawals/route.ts:62` e `:69`.
- Confirmação em duas etapas:
  `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/WithdrawalDialog.tsx`.
- Reembolso total e encerramento da assinatura: `apps/api/(shared)/lib/withdrawals.ts:363` e `:418`.
- Bloqueio por crédito gasto, com contato do suporte: `WithdrawalSupportLink.tsx`, na mesma pasta do diálogo.
- E-mail e situação do reembolso: `apps/api/(shared)/lib/withdrawal-email.ts` e `AccountWithdrawalsSection.tsx`.
- `docs/PAYMENTS.md` e `docs/PRE-PRODUCTION.md` atualizados.

`/test`: 21 critérios aprovados e 1 não verificado (10, prazo de assinatura nova). Pendências de infra: eventos de
reembolso no webhook, permissões da chave restrita, `BILLING_WITHDRAWAL_DAYS`, `NEXT_PUBLIC_APP_SUPPORT_EMAIL` e o
agendamento de `/cron/jobs`. Dinheiro voltando, fatura real, boleto e Pix dependem de conta real.
