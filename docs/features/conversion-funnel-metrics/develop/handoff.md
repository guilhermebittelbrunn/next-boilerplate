# Handoff do develop: `conversion-funnel-metrics`

Plano: `analyze/plan.md`. Rodada autônoma do `/cycle`. Nada foi commitado e nenhuma branch foi criada.

## Blueprint → arquivos

| Item | Arquivos |
|------|----------|
| 10.1 Contrato | `packages/sdk/src/types/payments/payments.ts` (`CheckoutConfirmationDTO` + `amountTotal`/`currency`/`priceId`; `BillingFunnelMonthDTO`, `BillingConversionDTO`; `BillingSummaryDataDTO.conversion`) |
| 10.2 Analytics | `packages/analytics/events.ts` (`beginCheckout`, `purchase`, `AnalyticsItem`, `wasTransactionTracked`, `markTransactionTracked`), `events-context.tsx` (`TrackAnalyticsEvent` devolve `boolean`, `AnalyticsMeasuringContext`, `useAnalyticsMeasuring`), `provider.tsx`; teste em `__tests__/events.test.ts` |
| 10.3 Shared | `packages/shared/utils/helpers/formatPlanPrice.ts` (`toMajorUnits`, com o formatador extraído e reaproveitado por `formatPlanPrice`); teste em `__tests__/formatPlanPrice.test.ts` |
| 10.4 Confirmação | `apps/api/app/(routes)/payments/checkout/confirm/route.ts` (`priceIdOf`, três campos novos); teste em `__tests__/paymentsCheckoutConfirmRoute.test.ts` |
| 10.4 Resumo | `apps/api/(shared)/lib/billing-summary.ts` (`previousUtcMonthRange`, `countFunnelMonth`, `conversion`); `countCreatedBetween` em `user.repository.ts`, `countActivatedBetween` em `subscription-activation.repository.ts`, `countPaidBetween` em `purchase.repository.ts`; testes em `__tests__/billingSummary.test.ts`, `__tests__/funnelCountRepositories.test.ts` (novo) e fixture em `__tests__/paymentsSummaryRoute.test.ts` |
| 10.5 Eventos no checkout | `apps/app/shared/lib/checkoutAnalytics.ts` (novo), `account/(hooks)/usePaymentsMutations.tsx`, `account/(hooks)/useConfirmCheckoutSession.tsx`, `account/(hooks)/useShouldConfirmCheckoutReturn.tsx` (novo), `account/(components)/AccountBillingPanel.tsx`, `account/(components)/AccountPurchasesSection.tsx` |
| 10.5 Cartão | `admin/(pages)/(components)/ConversionFunnelCard.tsx` (novo), `BillingInsightsSection.tsx`, `apps/app/shared/components/ui/MetricStrip.tsx` (`displayValue?`), `apps/app/shared/lib/billingInsights.ts` (`conversionRate`) |
| Testes da app | `__tests__/checkoutAnalytics.test.ts` (novo), `useConfirmCheckoutSession.test.tsx`, `usePaymentsMutations.test.tsx`, `accountBillingPanel.test.tsx`, `accountPurchasesSection.test.tsx`, `billingInsights.test.ts`, `billingInsightsSection.test.tsx`, `analyticsEvents.test.tsx` |
| 10.6 i18n | `packages/internationalization/translations/apps/app/pages/admin/home.ts` (bloco `billing.conversion` nos 3 idiomas) |
| 10.7 Docs | `docs/PAYMENTS.md`, `docs/PRE-PRODUCTION.md` (item 19), `docs/FORKING.md` (exemplo do hook). `docs/ROPA.md` não mudou: a atividade de analytics fala em "eventos de navegação" e não lista eventos por nome. |

## Contrato e raio de impacto

- `CheckoutConfirmationDTO` ganhou três campos. O único consumidor é `useConfirmCheckoutSession`.
- `BillingSummaryDataDTO.conversion` é obrigatório. Consumidores: `BillingInsightsSection` e as fixtures dos testes acima.
- `TrackAnalyticsEvent` passou de `void` para `boolean`. Quem chama hoje (cadastro e login na app e na web, contato, lista de espera) ignora o retorno, e os typechecks de `app` e `web` passam.
- Nenhuma action nova no SDK.

## Códigos de erro

Nenhum novo, então `apiErrors` não mudou.

## Desvios do plano

1. **`useShouldConfirmCheckoutReturn` virou hook próprio.** O plano punha a regra inline nos dois componentes. Inline, o Biome reprovou `AccountPurchasesSection` por complexidade cognitiva, e a mesma regra ficaria copiada em dois lugares. O hook junta `useAnalyticsMeasuring`, o marcador e `shouldConfirmCheckoutReturn`.
2. **Chave `newSubscriptionsHint` virou `newSubscriptionsNote`, em nota de rodapé do cartão.** Cada célula do `MetricStrip` tem uma dica só, e ela já mostra o mês anterior. A nota "primeira fatura paga; teste grátis conta" foi para uma linha abaixo da faixa.
3. **Célula de conversão sem cadastro no mês.** A dica junta `rateEmpty` e o mês anterior numa frase ("Sem cadastro no mês. Em agosto de 2026: —").
4. **`toMajorUnits` extraiu o formatador.** `formatPlanPrice` e `toMajorUnits` usam o mesmo `currencyFormatter` e o mesmo cálculo de expoente, então a regra de moeda sem casas decimais vive num lugar só.
5. **`priceIdOf` usa `items?.`.** A fixture do teste da rota monta a assinatura expandida sem `items`; o acesso opcional evita erro de runtime com resposta parcial.

## Atalhos deliberados

Nenhum.

## Hunks em arquivos que outras features desta rodada já tocaram

- `packages/internationalization/translations/apps/app/pages/admin/home.ts`: só o bloco `billing.conversion`, inserido antes de `billing.revenue` em cada idioma. As chaves da lista de espera ficaram como estavam.
- `docs/PRE-PRODUCTION.md`: só o item 19 (um checkbox, uma frase no parágrafo de abertura e um parágrafo depois do bloco `dataLayer`).
- `docs/FORKING.md`: só o parágrafo "O core já manda…" e a linha do exemplo `trackEvent`, perto da linha 491. Não encosta nos hunks do kickoff.
- `docs/PAYMENTS.md`: linhas 21 e 25 da tabela de peças, a seção "Confirmação na volta do checkout" (frase final do primeiro parágrafo e o item "Resposta"), a seção nova "Métricas do funil" antes de "Fora do corte" e uma frase em "Fora do corte".
- `apps/api/(shared)/repositories/base.repository.ts`: não mexi; uso o `countQuery` que já existia.
- `MetricStrip.tsx` não tinha mudança de outra feature no working tree.

## Tela e componente novo (`hallmark`)

O sistema travado é o `docs/DESIGN.md`; não houve sorteio de tema nem `tokens.css`.

- Propósito: operação. O cartão responde "quantos se cadastraram e quantos pagaram neste mês, contra o mês passado".
- Forma: um `Card` com título "Conversão em {mês}", a nota do denominador na `CardDescription` e um `MetricStrip` de quatro células (2 × 2 no celular, 4 colunas em `lg`, pelo `WRAPPING_LAYOUT` existente). Sem gráfico, porque dois meses não pedem eixo, e sem cartão por número.
- Hierarquia: o número de cadastros, primeira célula, vence. O mês anterior fica em `text-xs` muted abaixo de cada valor.
- Cor: só os tokens do `Card`/`MetricStrip`. Nenhum acento novo.
- Movimento: nenhum. Os números chegam com a seção, que já tem esqueleto.

Saída do `sloplint` (sem `--render`):

```
node .claude/skills/hallmark/scripts/sloplint.mjs ConversionFunnelCard.tsx --scope component
sloplint: clean. 0 FAIL, 0 REFLEX, 0 WARN across 1 file(s).
node .claude/skills/hallmark/scripts/sloplint.mjs BillingInsightsSection.tsx MetricStrip.tsx --scope app
sloplint: clean. 0 FAIL, 0 REFLEX, 0 WARN across 2 file(s).
```

## Skills de design

- `ponytail` (full): carregada. Reaproveitei `Card`, `MetricStrip`, `formatUtcMonth`, o formatador de moeda e o `countQuery`. Não entrou dependência nova.
- `hallmark`: escolhas acima; `sloplint` limpo.
- `web-design-guidelines`: rodou no `ConversionFunnelCard.tsx` e no `MetricStrip.tsx`. Achado aplicado: `text-balance` no título do cartão. Números já usam `Intl.NumberFormat` e `tabular-nums`; o restante das regras (botões, formulários, foco) não se aplica a um cartão sem controle.
- `anti-ui-slop`, `thinkui-anti-slop`, `emil-design-eng`, `break-ui`, `frontend-design`, `ui-ux-pro-max`, `design-taste-frontend-v1`: não carregadas. Segui o roteiro e as regras do `docs/DESIGN.md` direto (peças do painel, um acento, estados). O cartão não tem controle clicável, então `emil-design-eng` não tinha o que mudar. O pior caso (contagem de 6 dígitos, mês longo em espanhol a 390 px) fica para o `/test` com `break-ui`.
- Movimento (`find-animation-opportunities`, `animate`, `review-animations` etc.): puladas porque não há animação no diff.
- `ask-sonner`: pulada, sem toast. `pick-ui-library`: pulada, sem biblioteca nova. `mobile-native`: pulada, sem alvo de toque novo.
- ThinkUI/Uizze: sem chave nesta execução; o passo de evidência ficou de fora.

Gate de 6 perguntas (`docs/DESIGN.md` §5):

1. Específico: o cartão usa as contagens e o vocabulário de cobrança deste core (assinatura, compra avulsa, teste grátis). Instrumento: leitura do componente.
2. Evidência: pulada, sem chave de ThinkUI/Uizze.
3. Estados: carregando (faixa `h-28` no esqueleto), erro (o `LoadErrorState` da seção), vazio (cartão acima do `Empty`) e zero cadastros ("—") cobertos em `billingInsightsSection.test.tsx`. Excesso não foi renderizado.
4. Conteúdo: nenhum número fixo no markup; tudo vem do DTO.
5. Hierarquia: cadastros vence, por ser a primeira célula com o mesmo peso das outras. Não medido com pessoa.
6. Limites: nada foi renderizado em browser. Tema escuro, 390 px e os três idiomas ficam para o `/test`.

## Validação

| Gate | Comando | Resultado |
|------|---------|-----------|
| Typecheck | `pnpm --filter app typecheck`, `api`, `web`, `@repo/sdk`, `@repo/shared`, `@repo/analytics` | sem erro |
| Lint | `pnpm check` | `Checked 1436 files … No fixes applied.`, sem erro |
| Testes | `pnpm turbo run typecheck test --filter=app --filter=api --filter=web --filter=@repo/analytics --filter=@repo/shared --filter=@repo/sdk --filter=@repo/internationalization` | `20 successful, 20 total`; app 1856 testes, api 2684, web 451, analytics 58, shared 128, i18n 74 |
| Paridade i18n | `pnpm --filter @repo/internationalization test` | 74 passaram |

Nenhum teste de emulador: as três contagens são `where` em campo único + `count()`, o mesmo formato de `paidInvoiceRepository.listPaidBetween`, e o teste com Firestore falso confere a consulta montada. Não houve smoke: nada precisou subir para destravar a implementação.

## Comportamento medido por teste

- Confirmação devolve `amountTotal`, `currency` e `priceId` da assinatura expandida, e da metadata na compra avulsa, sem `profileId` no corpo (`paymentsCheckoutConfirmRoute.test.ts`).
- `buildBillingSummary` chama as três contagens com os intervalos `[2026-09-01, 2026-10-01)` e `[2026-08-01, 2026-09-01)` e monta `conversion`; `previousUtcMonthRange` vira o ano e acerta fevereiro bissexto (`billingSummary.test.ts`).
- `purchase` sai uma vez, com valor 49,9 BRL e marcador gravado; não sai em `no_payment_required`, `unpaid`, falha da confirmação nem com marcador presente; sem envio, o marcador não é gravado (`useConfirmCheckoutSession.test.tsx`).
- `begin_checkout` sai antes de `window.location.assign` na assinatura e na compra avulsa e não sai quando a API recusa (`usePaymentsMutations.test.tsx`).
- Com assinatura já viva: sem medição, a confirmação não roda (teste antigo intacto); medindo, roda; medindo com sessão já medida ou personificando, não roda (`accountBillingPanel.test.tsx`, `accountPurchasesSection.test.tsx`).
- `useAnalyticsMeasuring` é falso fora do provider, antes da decisão, após recusa e sem id do GA, e verdadeiro com consentimento e id (`analyticsEvents.test.tsx`).
- Cartão: valores e mês anterior em pt-BR ("Conversão11,9%Em agosto de 2026: 8,1%"), "—" sem cadastro, cartão antes do `Empty` sem venda e seção ausente com a cobrança desligada (`billingInsightsSection.test.tsx`).

## A verificar no `/test`

- `dataLayer` recebe `begin_checkout` e `purchase` num checkout real com cartão de teste e consentimento aceito; recarregar a URL de volta não gera outro `purchase`. Repro: plano §8 itens 6 e 8, lendo `window.dataLayer` na volta.
- Com consentimento recusado: nenhum dos dois eventos em `dataLayer` e nenhuma chave `analytics:transaction:*` no `localStorage`.
- `window.gtag` existe na volta do checkout logo após o aceite do banner. O teste unitário simula o `trackEvent`; a presença real da tag não foi medida.
- Cartão em claro, escuro, 390 px e 1440 px, nos 3 idiomas; contagem de 6 dígitos e "Conversión en septiembre de 2026" no celular sem quebrar a faixa.
- Contagens batendo com o emulador nos dois meses (seed do plano §8 item 1).
- Leitor de tela no "—" da conversão: a dica ao lado explica o vazio, mas a leitura não foi conferida.

## Lacunas de teste conhecidas

- Nenhum teste de emulador para as contagens (decisão acima).
- A chegada do `begin_checkout` com a navegação logo em seguida depende do envio por beacon do gtag; não há como medir isso em unidade.

## Decisões em aberto

Nenhuma nova. As 13 decisões do plano seguem como estão.
