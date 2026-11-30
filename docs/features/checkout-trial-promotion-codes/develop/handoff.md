# Handoff do develop: período de teste e código promocional no checkout

Plano: `analyze/plan.md`. Rodada autônoma do `/cycle` de 2026-11-29. Nenhuma branch criada, nada commitado;
as mudanças estão no working tree da `guilhermebittelbrunn/claude-cycle-remaining-backlog`, ao lado das
mudanças de backlog que já estavam lá (`specs/`, `docs/features/checkout-return-sync/spec.md`), que este
develop não tocou.

## Blueprint → arquivos

| Item do blueprint | Arquivos |
|-------------------|----------|
| Contrato `trialEnd` (§3) | `packages/sdk/src/types/payments/payments.ts` |
| `trialDaysOf` e `trialEnd` no snapshot (§4.2, §10.2) | `apps/api/(shared)/lib/billing-state.ts` |
| Mapper converte `trialEnd` (§2, §10.2) | `apps/api/(shared)/mappers/user.mapper.ts` |
| `isTrialEligible`, `isPromotionCodesEnabled`, `trialPeriodDays` na sessão (§4.3, §4.4) | `apps/api/(shared)/lib/billing.ts` |
| Rota do checkout (§10.1) | `apps/api/app/(routes)/payments/checkout/route.ts` |
| Env (§4.7) | `apps/api/env.ts`, `apps/api/.env.example` |
| Card "Plano atual" (§5) | `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountBillingPanel.tsx` |
| i18n `billing.trialEndsOn` (§5.4) | `packages/internationalization/translations/apps/app/pages/common/account.ts` |
| Documentação (§10.5) | `docs/PAYMENTS.md` (seção "Período de teste e código promocional", campo `trialEnd` em "Dados", "Fora do corte"), `docs/PRE-PRODUCTION.md` item 12 (duas linhas no checklist e passo 12) |
| Testes (§7) | `apps/api/__tests__/billingState.test.ts`, `paymentsCheckoutRoute.test.ts`, `userMapper.test.ts`, `billingSync.test.ts`, `paymentsPurchasesRoute.test.ts`, `paymentsWebhookRoute.test.ts`; `apps/app/__tests__/accountBillingPanel.test.tsx` |

## Contrato

`SubscriptionState.trialEnd?: Date | null` e `SubscriptionStateDTO.trialEnd?: string | null`, ambos
opcionais. Nenhuma action nova. Consumidores do tipo: `apps/api` (`toSubscriptionState`, webhook e
`billing-sync.ts` via `applySubscriptionState`) e `apps/app` (`AccountBillingPanel`). `apps/web` passa no
typecheck sem mudança (`pnpm --filter web typecheck`, saída limpa).

## Códigos de erro

Nenhum novo. A falha de `subscriptions.list` cai no `catch` da rota e responde
`503 PAYMENTS_PROVIDER_UNAVAILABLE`, código que já existe em `apiErrors` nos 3 idiomas.

## Desvios e conferências

1. **Teto de 730 dias conferido, mantido.** Fonte: tipos do pacote `stripe@19.1.0` instalado
   (`node_modules/.pnpm/stripe@19.1.0_@types+node@24.9.1/node_modules/stripe/types/`).
   `Checkout/SessionsResource.d.ts:3135` diz só que `subscription_data.trial_period_days` "Has to be at
   least 1", sem máximo. `SubscriptionsResource.d.ts:171` e `:1105` dizem que `trial_end` "Can be at most two
   years from `billing_cycle_anchor`". 730 dias cabe em dois anos mesmo com ano bissexto, então a constante
   ficou em 730 com o comentário "Stripe caps a trial at two years from the billing cycle anchor". A
   referência da sessão de Checkout não cita o teto; se a Stripe recusar algum valor abaixo de 730, a
   recusa vira 503 pelo `catch` atual, sem 500. Confirmar na sandbox (F3) é barato: um preço com `730`.
2. **Teste de rota do webhook ajustado.** `paymentsWebhookRoute.test.ts` comparava o snapshot inteiro por
   igualdade e passou a falhar com o campo novo (`3 failed`, diff `+ "trialEnd": null`). Acrescentei
   `trialEnd: null` à fixture esperada. O mesmo ajuste foi feito em `billingSync.test.ts` e na fixture
   `state()` de `billingState.test.ts`. É consequência de o snapshot ganhar um campo, não um afrouxamento.
3. **Teste a mais, fora da tabela do plano.** `paymentsPurchasesRoute.test.ts` ganhou "código promocional
   ligado não chega à compra avulsa", para provar o critério "A sessão de compra avulsa não muda em nenhum
   caso".
4. **`TODAY_SESSION` subiu para o nível do módulo** em `paymentsCheckoutRoute.test.ts`, para os blocos
   novos de teste e de código promocional reutilizarem o objeto exato. O conteúdo não mudou.
5. No teste do componente, a data do teste (`2026-12-13`) é diferente de `currentPeriodEnd` (`2026-10-24`)
   de propósito: prova que a linha lê `trialEnd`, e não `currentPeriodEnd`.

Nenhuma decisão do plano foi revertida.

## Caminho degradado

Sem metadado, com metadado inválido e com a variável vazia ou diferente de `"true"`, o objeto passado a
`checkout.sessions.create` é idêntico ao `TODAY_SESSION` e `subscriptions.list` não é chamado. Instrumento:
`paymentsCheckoutRoute.test.ts`, blocos "período de teste" (`it.each` com `""`, `"0"`, `"-1"`, `"14.5"`,
`"abc"`, `"731"`: 200, `TODAY_SESSION` exato, `list` não chamado) e "código promocional" (`""`, `"yes"`,
`"TRUE"`: `TODAY_SESSION` exato). Os testes de rota que já existiam (sem `metadata` no preço) continuam
verdes com a sessão de hoje.

`BILLING_PROMOTION_CODES_ENABLED` segue o mesmo `|| undefined` das vizinhas em `env.ts`. O teste de rota
substitui `@/env` por mock, então a conversão de `""` em `undefined` dentro de `env.ts` não tem teste
próprio; ela é cópia literal do padrão de `BILLING_AUTOMATIC_TAX_ENABLED`.

## Validação

| Comando | Resultado |
|---------|-----------|
| `pnpm turbo run lint typecheck test --filter=api --filter=app --filter=web --filter=@repo/internationalization --filter=@repo/sdk` | `Tasks: 18 successful, 18 total`; api `2491 passed`, app `1633 passed`, web `355 passed`, sdk `35 passed`, internationalization `67 passed` (inclui paridade) |
| `pnpm check` | `Checked 1310 files ... No fixes applied`, sem erro (antes da correção, 3 `noMagicNumbers` no teste de `trialDaysOf`, corrigidos) |
| `pnpm vitest run` nos 4 arquivos de teste da API do plano | `169 passed` |
| `pnpm vitest run __tests__/accountBillingPanel.test.tsx` (app) | `59 passed` |

Não rodei `test:emulator` (o plano não pede teste de emulador; o campo novo passa pelo mesmo mapper que
`currentPeriodEnd`, coberto em `userMapper.test.ts`). Não subi app nem browser.

## Gate de design (DESIGN.md §5), só para a linha nova do card

1. Específico: a mudança é uma linha de texto num card existente; não há tela nova a julgar.
2. Evidência: passo pulado, nenhuma referência consultada; a linha reaproveita a posição e as classes da
   linha de renovação.
3. Estados: vazio, carregando e erro são os da aba, sem mudança. Os quatro casos da linha (teste, teste
   com cancelamento, teste sem `trialEnd`, ativa com `trialEnd` antigo) estão no teste de componente.
   Renderização real: a verificar no `/test`.
4. Conteúdo: sem texto solto; copy vem de `billing.trialEndsOn` nos 3 idiomas.
5. Hierarquia: não muda; o preço continua sendo o elemento dominante do card.
6. Limites: nada foi renderizado em browser. Quebra de linha com a data longa do espanhol, light/dark e
   mobile ficam para o `/test`.

## A verificar no `/test`

- Linha "Teste grátis até {data}" no card com `user.subscription` `trialing` e `trialEnd` gravados no
  emulador (roteiro F1 do plano), nos 3 idiomas, light, dark e 390 px. Repetir com `cancelAtPeriodEnd: true`
  (esperado "Termina em") e sem `trialEnd` (esperado "Renova em").
- Serialização do `trialEnd` no `GET` da conta até a aba: o mapper converte para `Date` (teste unitário);
  que o DTO chegue ISO ao app é a mesma via de `currentPeriodEnd`, sem teste ponta a ponta próprio.
- F2: com `STRIPE_SECRET_KEY` vazia, aba com placeholder e checkout `503 PAYMENTS_NOT_CONFIGURED`.
- 🔒 sandbox: F3 (sessão anuncia o teste, assinatura `trialing`), F4 (cancelar e assinar de novo cobra no
  primeiro dia), F5 (campo de código promocional e desconto na fatura). Vale também testar um preço com
  `730` para confirmar o teto.

## Lacunas de teste conhecidas

- Conversão de `""` em `undefined` da variável nova em `env.ts` (ver "Caminho degradado").
- Comportamento real da Stripe com `trial_period_days` e `allow_promotion_codes`: só a sandbox mostra.
- Efeito no resumo do admin (fatura de valor `0` contada como contratação) está documentado no
  `PAYMENTS.md`, sem teste novo, porque o código do webhook não mudou.

## Decisões em aberto

Nenhuma nova. As 7 perguntas do plano seguem com a opção adotada lá.
