# Revisão: `conversion-funnel-metrics`

Rodada autônoma do `/cycle`. Revisão por leitura de código mais os gates estáticos. Nada foi commitado.

## Branch

- Atual: `guilhermebittelbrunn/spec-passive-income-systems`, reutilizada, sem upstream e sem commit à frente de
  `origin/main`.
- Regex do padrão `<project>/<type>/<title>`: `BRANCH INVALIDA` (`guilhermebittelbrunn` não é project e falta o
  `type`).
- Não criei nem renomeei: a rodada pediu para não mexer em branch, e as outras quatro features do working tree
  estão na mesma situação. A decisão está em "Decisões em aberto".

## Achados

| Sev. | Onde | Problema | Ação |
|------|------|----------|------|
| 🟡 | `account/(hooks)/useConfirmCheckoutSession.tsx:36-50` | Com a medição ligada, a confirmação extra roda enquanto a sessão não tem marcador. O marcador só era gravado depois de um `purchase` enviado, então teste grátis (`no_payment_required`) e Boleto/Pix pendente (`unpaid`) nunca ganhavam marcador, e cada recarga de `/account?tab=billing&checkout=success&session_id=…` chamava a Stripe de novo. A URL de volta não é limpa depois da confirmação. É o custo que a decisão 2 do plano diz ter descartado. | Corrigido: a sessão confirmada sem compra a enviar também é marcada, só quando `useAnalyticsMeasuring()` é verdadeiro. Sem consentimento continua sem escrita. |
| 🟢 | `ConversionFunnelCard.tsx:96-113` | O cabeçalho do `Card` usa `px-6`, as células do `MetricStrip` com quatro itens usam `px-4` e a nota de rodapé volta a `px-6`. O rótulo "Cadastros" fica 8 px à esquerda do título. | Fica para o `/test` medir; não mudei sem ver. |
| 🟢 | `BillingInsightsSection.tsx:69` | O esqueleto do cartão tem `h-28` (112 px). O cartão real tem cabeçalho com duas linhas de descrição, a faixa (2 × 2 no celular) e a nota, bem mais alto que isso. A seção deve pular quando os dados chegam. | Fica para o `/test` medir a altura real e ajustar. |
| 🟢 | `ConversionFunnelCard.tsx:37` | "—" como valor da conversão sem cadastro. O leitor de tela pode ler "travessão" ou nada; a dica ao lado explica o vazio. | Já listado pelo develop; segue para o `/test`. |
| ✅ | `confirm/route.ts:51-97` | Os campos novos só saem depois de `isSessionOwnedBy` e do mesmo 404 para sessão alheia; `metadata.profileId` não entra na resposta (teste cobre). | Nenhuma. |
| ✅ | `payments/summary/route.ts:12` | `GET /payments/summary` continua sob `requireAdminApi`; as contagens não chamam a Stripe. | Nenhuma. |
| ✅ | `billing-summary.ts:38-64` | Intervalos `[início, fim)` montados com `Date.UTC`; virada de ano e fevereiro bissexto testados. `createdAt`, `activatedAt` e `paidAt` são gravados como `Date` em todos os caminhos de escrita (`base.repository.ts:183`, `subscription-activation.repository.ts:37`, `purchase.repository.ts:60`). | Nenhuma. |
| ✅ | `checkoutAnalytics.ts`, `usePaymentsMutations.tsx` | Parâmetros dos eventos: id da sessão da Stripe, id do preço, valor e moeda. Nenhum e-mail, nome, `profileId` ou `customerId`. `trackEvent` só envia com consentimento e id do GA (`events.ts:36`). | Nenhuma. |
| ✅ | `AccountBillingPanel.tsx:458`, `AccountPurchasesSection.tsx:190` | Personificando, `canConfirm` é falso e a confirmação não roda; os botões de checkout já ficam desabilitados. Nenhum evento sai em nome do personificado. | Nenhuma. |

Segurança (`security-audit`, modo de orientação, só no diff): nenhum achado. A resposta nova da confirmação mostra
à dona da sessão o que ela já vê no recibo. O marcador no `localStorage` guarda só o id da sessão. A rota de resumo
segue restrita ao admin.

`web-design-guidelines` e `docs/DESIGN.md` no `ConversionFunnelCard`: um acento só, tokens (`border-border`,
`text-muted-foreground`), `MetricStrip` como peça de indicadores, `text-balance` no título, `text-pretty` e `65ch` na
descrição, números com `Intl.NumberFormat` e `tabular-nums`, sem animação nem controle clicável. Os dois pontos
visuais da tabela acima são os únicos que sobraram.

## Correções aplicadas

- `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/useConfirmCheckoutSession.tsx`: lê
  `useAnalyticsMeasuring()` e marca a sessão quando a confirmação volta sem compra a enviar e a medição está ligada.

  Antes:

  ```ts
  const params = buildPurchaseEventParams(id, confirmation);
  const storage = safeLocalStorage();
  if (!params || wasTransactionTracked(storage, id)) return;
  if (trackEvent(ANALYTICS_EVENT.purchase, params)) markTransactionTracked(storage, id);
  ```

  Depois:

  ```ts
  if (wasTransactionTracked(storage, id)) return;
  const params = buildPurchaseEventParams(id, confirmation);
  const settled = params ? trackEvent(ANALYTICS_EVENT.purchase, params) : measuring;
  if (settled) markTransactionTracked(storage, id);
  ```

- `apps/app/__tests__/useConfirmCheckoutSession.test.tsx`: o mock de `@repo/analytics/events-context` ganhou
  `useAnalyticsMeasuring: () => true`, que o hook passou a importar. Nenhum caso novo nem alterado.
- `docs/PAYMENTS.md`, "Uma vez por sessão": a frase sobre o marcador agora diz que a sessão sem compra também é
  marcada, e só com a medição ligada.

## Raio de impacto

- `BillingSummaryDataDTO.conversion` é obrigatório. Consumidores: `BillingInsightsSection.tsx` e as fixtures de
  `billingInsightsSection.test.tsx`, `billingSummary.test.ts` e `paymentsSummaryRoute.test.ts`, todas atualizadas.
  Nenhum consumidor em `apps/web`, `apps/e2e` ou `packages/email`.
- `CheckoutConfirmationDTO` ganhou três campos. Consumidores: `useConfirmCheckoutSession.tsx` e `checkoutAnalytics.ts`.
- `TrackAnalyticsEvent` passou a devolver `boolean`. Quem já chamava ignora o retorno; typecheck de `app` e `web` passa.
- `MetricStripItem.displayValue` é opcional e não muda os outros cinco usos do `MetricStrip`.

## Verificar no `/test`

1. **Recarga da volta com teste grátis não chama a Stripe de novo** (a correção desta revisão). Com GA de teste e
   consentimento aceito, assinar um plano com teste grátis, voltar, recarregar a URL de volta duas vezes. Esperado:
   um único `POST /payments/checkout/confirm` na aba Network e a chave `analytics:transaction:<cs_…>` no
   `localStorage`. Repetir com o consentimento recusado: a confirmação só roda enquanto a conta não reflete a
   assinatura, e nenhuma chave é gravada.
2. **`purchase` uma vez só.** Assinatura paga com `4242 4242 4242 4242`, consentimento aceito: um `purchase` em
   `window.dataLayer` na volta, com `transaction_id`, `value` e `currency` em maiúscula; recarregar não gera outro.
   Mesmo roteiro na compra avulsa, com `item_category: "one_time"` (plano §8, itens 6 e 8).
3. **Consentimento recusado:** nenhum `begin_checkout`/`purchase` em `dataLayer` e nenhuma chave
   `analytics:transaction:*` (plano §8, item 7).
4. **Webhook antes da volta:** com `stripe listen` ligado, a conta já mostra a assinatura quando a página volta, e o
   `purchase` sai mesmo assim.
5. **Contagens batendo com o emulador** nos dois meses (seed do plano §8, item 1), conversão conferida à mão.
6. **Cartão:** claro, escuro, 390 px e 1440 px, nos três idiomas; contagem de 6 dígitos e "Conversión en septiembre
   de 2026" no celular. Conferir o alinhamento do rótulo "Cadastros" com o título e o pulo de layout entre o
   esqueleto `h-28` e o cartão.
7. **Leitor de tela** no "—" da conversão sem cadastro.

## Lacunas de teste

- Sessão sem compra marcada com a medição ligada e não marcada com ela desligada (`useConfirmCheckoutSession`):
  **aberta**, nasceu da correção desta revisão. O `/test` cobre com dois casos no `useConfirmCheckoutSession.test.tsx`.
- Contagens sem teste de emulador (handoff): **fora de escopo** pela decisão do plano; consulta em campo único igual à
  de `paidInvoiceRepository.listPaidBetween`.
- Chegada do `begin_checkout` com a navegação logo em seguida (handoff): **aberta**, só mensurável no DebugView, que
  depende de propriedade GA4 real (`PRE-PRODUCTION.md`, item 19).

## Decisões em aberto

1. **Nome da branch.** `guilhermebittelbrunn/spec-passive-income-systems` reprova no regex. Recomendação: antes de
   commitar a rodada, renomear com `git branch -m feat/passive-income-systems` (sem upstream, sem commit à frente de
   `origin/main`, então o rename é seguro). É a mesma pendência registrada nas outras features da rodada.
2. **Esqueleto e alinhamento do cartão.** Recomendação: deixar o `/test` medir e ajustar `h-28` e o padding no mesmo
   passo, com o número medido no relatório.

## Gates

| Gate | Resultado |
|------|-----------|
| `pnpm check` | `Checked 1436 files … No fixes applied.` |
| `pnpm turbo run typecheck` (`app`, `api`, `web`, `@repo/analytics`, `@repo/shared`, `@repo/sdk`) | 6 de 6, sem erro |
| `pnpm --filter @repo/internationalization test` | 74 passaram |

Suíte de testes não rodada aqui; é do `/test`.

## Rodada 2

O `/test` confirmou os dois 🟢 visuais da primeira rodada e achou um terceiro ponto em espanhol. Correções, todas
locais ao cartão e ao esqueleto; o `MetricStrip` não mudou, então os outros consumidores ficam como estavam.

| Ponto do QA | Medido no `/test` | Correção |
|-------------|-------------------|----------|
| Rótulo 8 px à esquerda do título | título e nota em x=313, rótulo em x=305 (1440); 40 contra 32 (390) | `ConversionFunnelCard.tsx`: `CardHeader` e a nota de rodapé passam a `px-4`, o mesmo recuo das células da faixa |
| Esqueleto baixo | `h-28` (112 px) contra cartão de 278 px (1440) e 479 a 515 px (390) | `BillingInsightsSection.tsx`: `h-124` (496 px) abaixo de `lg` e `lg:h-70` (280 px) |
| "Nuevas suscripciones" em duas linhas a 390 px, número 20 px abaixo dos vizinhos | es, 390 px | `ConversionFunnelCard.tsx`: `max-lg:[&_dt]:min-h-10` no `MetricStrip` do cartão reserva duas linhas de rótulo abaixo de `lg`, então os valores da mesma linha ficam na mesma altura. Custo: 20 px a mais por linha da faixa em pt-br e en no celular |

Gates depois da rodada 2: `pnpm check` limpo (1436 arquivos), `pnpm --filter app typecheck` sem erro e
`billingInsightsSection`, `billingInsights`, `adminHomeClient` e `useConfirmCheckoutSession` com 65 testes passando.

O que o `/test` remede: x do título, do rótulo "Cadastros" e da nota (devem coincidir em 1440 e 390); altura do
esqueleto contra a do cartão nos dois tamanhos, forçando o caminho sem prefetch; em es a 390 px, o topo dos números
"Registros" e "Nuevas suscripciones" na mesma coordenada y, e o mesmo par em pt-br sem quebra estranha.

O commit 7 do plano continua valendo: as edições entram em `feat(app): conversion card on admin home`.

## Plano de commits

Arquivos marcados com `-p` têm hunks de outras features da rodada e exigem `git add -p`.

1. `feat(sdk): checkout confirmation amount and funnel counts in billing summary`
   - `packages/sdk/src/types/payments/payments.ts`
2. `feat(analytics): begin_checkout and purchase events with transaction marker`
   - `packages/analytics/events.ts`, `packages/analytics/events-context.tsx`, `packages/analytics/provider.tsx`,
     `packages/analytics/__tests__/events.test.ts`
3. `feat(shared): convert minor currency units to major`
   - `packages/shared/utils/helpers/formatPlanPrice.ts`, `packages/shared/__tests__/formatPlanPrice.test.ts`
4. `feat(api): return amount, currency and price on checkout confirmation`
   - `apps/api/app/(routes)/payments/checkout/confirm/route.ts`, `apps/api/__tests__/paymentsCheckoutConfirmRoute.test.ts`
5. `feat(api): monthly sign-ups and first payments in billing summary`
   - `apps/api/(shared)/lib/billing-summary.ts`, `apps/api/(shared)/repositories/user.repository.ts`,
     `apps/api/(shared)/repositories/subscription-activation.repository.ts`,
     `apps/api/(shared)/repositories/purchase.repository.ts`, `apps/api/__tests__/billingSummary.test.ts`,
     `apps/api/__tests__/paymentsSummaryRoute.test.ts`, `apps/api/__tests__/funnelCountRepositories.test.ts`
6. `feat(app): send begin_checkout and purchase on checkout`
   - `apps/app/shared/lib/checkoutAnalytics.ts`, `account/(hooks)/usePaymentsMutations.tsx`,
     `account/(hooks)/useConfirmCheckoutSession.tsx`, `account/(hooks)/useShouldConfirmCheckoutReturn.tsx`,
     `account/(components)/AccountBillingPanel.tsx`, `account/(components)/AccountPurchasesSection.tsx`,
     `apps/app/__tests__/checkoutAnalytics.test.ts`, `useConfirmCheckoutSession.test.tsx`,
     `usePaymentsMutations.test.tsx`, `accountBillingPanel.test.tsx`, `accountPurchasesSection.test.tsx`,
     `analyticsEvents.test.tsx`
7. `feat(app): conversion card on admin home`
   - `admin/(pages)/(components)/ConversionFunnelCard.tsx`, `admin/(pages)/(components)/BillingInsightsSection.tsx`,
     `apps/app/shared/components/ui/MetricStrip.tsx`, `apps/app/shared/lib/billingInsights.ts`,
     `apps/app/__tests__/billingInsights.test.ts`, `apps/app/__tests__/billingInsightsSection.test.tsx`
8. `feat(internationalization): admin conversion card copy`
   - `packages/internationalization/translations/apps/app/pages/admin/home.ts` (`-p`: só os blocos `billing.conversion`)
9. `docs: funnel metrics in payments guide`
   - `docs/PAYMENTS.md` (`-p`: linhas 21 e 25, "Confirmação na volta do checkout", "Métricas do funil" e a frase em
     "Fora do corte"), `docs/PRE-PRODUCTION.md` (`-p`: item 19), `docs/FORKING.md` (`-p`: parágrafo dos eventos e
     exemplo `trackEvent`, perto da linha 491)
10. `docs(features): conversion-funnel-metrics`
    - `docs/features/conversion-funnel-metrics/`

Sem segredo nos artefatos da pasta. Título de PR sugerido: `feat: conversion funnel metrics in GA4 and admin home`.

Commits realizados: (preenchido pelo orquestrador)
