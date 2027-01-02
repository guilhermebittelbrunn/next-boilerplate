# Handoff: desistir da compra dentro do prazo legal

## Blueprint e arquivos

| Item | Arquivos |
|---|---|
| Contrato | `packages/sdk/src/types/payments/withdrawal.ts` (novo), `payments/{index,payments}.ts`, `job/job.ts`, `account/account.ts`, `actions/payments/action.ts` |
| Eventos da Stripe | `packages/payments/account-setup.ts` |
| Regras, repositório, orquestração | `apps/api/(shared)/lib/{withdrawal-state,withdrawals,withdrawal-email}.ts`, `repositories/withdrawal.repository.ts` (novos) |
| Transação da compra | `repositories/purchase.repository.ts`: `applyTransition` dividido em leitura e escrita; `withdraw` e `listWithdrawable` |
| Rota e webhook | `app/(routes)/payments/withdrawals/route.ts` (novo), `webhooks/payments/route.ts`, `validation/payments.schema.ts`, `proxy.ts`, `env.ts` |
| Fila, causa, conta | `lib/jobs/{types,handlers}.ts`, `lib/subscription-cancellation.ts`, `lib/account-erasure.ts`, `lib/account-export.ts` |
| App | `account/(hooks)/{useListWithdrawals,useWithdrawalMutation}.tsx`, `(components)/{WithdrawalButton,WithdrawalDialog,AccountWithdrawalsSection,WithdrawalSupportLink,withdrawalStatus}`, `AccountBillingPanel`, `AccountPurchasesSection`, `shared/lib/queryKeys.ts` |
| E-mail e textos | `packages/email/templates/withdrawal-confirmation.tsx` e previews; dicionários de `account`, `admin/home`, `admin/backgroundJobs`, `email`, `apiErrors` |
| Env e docs | `.env.example` da API e do provisionamento, `variables.mjs`, `env-doctor/rules.mjs`, `PAYMENTS.md`, `PRE-PRODUCTION.md`, `FORKING.md`, `SECURITY.md`, `ROPA.md`, `delivery/05-legal-policies.md`, skill `payments-flow` |

**Contrato:** `apiClient.payments.listWithdrawals()` e `requestWithdrawal({ targetId })`, consumidos só pela aba de
cobrança. `AccountPurchasesSection` ganhou as props obrigatórias `withdrawals` e `onWithdraw`.

**Códigos novos** (nos três idiomas; paridade em 108 testes): `PAYMENTS_WITHDRAWAL_NOT_FOUND`, `_EXPIRED`,
`_CREDITS_SPENT`, `_UNAVAILABLE`.

## Desvios do plano

- `WithdrawalSupportLink.tsx` é um arquivo a mais, usado pelo diálogo e pela seção.
- O webhook grava o reembolso direto pelo repositório, sem passar por `lib/withdrawals.ts`.
- Os testes de componente ficaram num arquivo só, `withdrawalComponents.test.tsx`.
- `SENDABLE_COUNT` em `scripts/vercel-provision/__tests__/variables.test.mjs` passou de 70 para 71, e
  `packages/email/__tests__/emailCopy.test.ts` aceita os placeholders `product` e `amount`.

## Atalhos deliberados

- `findByTarget` e `listWithdrawals` leem até 100 desistências por pessoa. Acima disso, a mais antiga fica de fora.
- `listWithdrawable` lê todas as compras da pessoa e filtra o status em memória.
- A lista de desistências não tem prefetch no servidor nem esqueleto; a ação aparece quando a consulta responde.

## Componentes novos

`WithdrawalDialog` é um `AlertDialog` controlado, com confirmação por `Button` com `loading`.
`AccountWithdrawalsSection` é uma lista dentro de um `Card`. Nenhuma animação nem biblioteca nova. A skill
`hallmark` não foi carregada; segui `docs/DESIGN.md`.

`sloplint --scope component` nos seis `.tsx`, antes de eu ajustar o link de suporte: 1 `FAIL` (26a, sem
`:focus-visible`) e 2 `REFLEX` (26b), na linha 1, sob `WithdrawalDialog.tsx`. Dispensados: o diálogo só usa `Button` e
`AlertDialogCancel` do design system, que já trazem foco, press e desabilitado. O link de suporte, único elemento cru,
recebeu `pressable` e `focus-visible`.

## Skills de design

Puladas: `anti-ui-slop`, `emil-design-eng`, `break-ui`, `web-design-guidelines`, `thinkui-anti-slop`, `mobile-native`,
`frontend-design`, `ui-ux-pro-max`, `design-taste-frontend-v1` e `hallmark`, pelo prazo fechado da execução. As de
movimento não se aplicam (sem animação no diff). O `/test` precisa cobrir o que elas cobririam.

## Validação

| Instrumento | Resultado |
|---|---|
| `pnpm turbo run typecheck` | 16 de 16 |
| `pnpm check` | 1984 arquivos, sem erros |
| `turbo run test //#test:scripts --continue`, parte da API | 249 arquivos, 3560 testes, sem falha |
| `vitest run` em `packages/email` | 346 de 346 |
| Mesma rodada, `web` | 591 de 592; `headerSession` falhou e passou sozinho (11 de 11) |
| Mesma rodada, `app` | não terminou no prazo; até o corte, uma falha (`blocks the actions above the limit but not clearing`, 40 s, tela que o diff não toca) |
| `vitest run accountBillingPanel` (app) | 65 de 65 |
| `vitest run accountBillingPanel accountPurchasesSection withdrawalComponents` | 98 de 100; as 2 falhas eram de props esperadas no painel, corrigidas e cobertas pela linha acima |
| `vitest run` filtrado na API (desistência, webhook, exclusão, proxy) | 197 de 197 antes de corrigir mocks de exportação e de registros de organização |
| `vitest run organizationRecords` | 6 de 6 |
| `node --test` em `vercel-provision` e `env-doctor` | 45 e 48, sem falha |
| `@repo/internationalization` | 108 de 108 |

Depois dessa tabela, `vitest run` em `withdrawalHooks`, `accountBillingPanel` e `accountPurchasesSection` passou com
91 de 91. A suíte completa do `app` segue sem resultado.

Não houve smoke com o app de pé.

## A verificar no `/test`

- `apps/api/__tests__/withdrawalTransactions.emulator.test.ts` **nunca rodou**: a porta 8080 estava ocupada por um
  emulador que não é desta execução. Rodar `pnpm --filter api test:emulator` com o JDK 21
  (`/Library/Java/JavaVirtualMachines/zulu-21.jdk`). `purchaseTransactions.emulator.test.ts` também precisa passar,
  por causa da divisão de `applyTransition`.
- Suíte completa (`pnpm turbo run lint typecheck test test:emulator`) numa rodada só. A do `app` não terminou
  aqui: conferir `blocks the actions above the limit but not clearing` sem carga na máquina e rodar
  `withdrawalHooks.test.tsx`, que ainda não teve resultado próprio.
- Fluxo na tela: compra, pacote gasto, assinatura, falha com "Tentar de novo" e situação `failed`. Teclado, 390 px,
  claro e escuro, três idiomas, nome de produto longo na célula da tabela.
- Foco: cancelar volta ao botão; depois do sucesso vai para o título "Desistências". `Esc` durante o envio não fecha.
- O toast de sucesso é o mesmo no pedido novo e no "Tentar de novo".
- Conteúdo do e-mail nos três idiomas (`pnpm --filter email dev`).
- Roteiro com Stripe falsa da seção 12 do plano. Sem conta da Stripe, não dá para ver o dinheiro voltar, a falta de
  nova fatura, o comportamento de boleto e Pix nem as permissões da chave restrita.

## Lacunas de teste

`acceptWithdrawal` e `listWithdrawals` só têm cobertura indireta (rota com a orquestração mockada e o teste de
emulador). Não há teste de foco do diálogo nem de `purgeAllByUserId` das desistências na exclusão.

## Pendências de infra

1. Inscrever `refund.created`, `refund.updated` e `refund.failed` no endpoint de webhook (o `stripe-setup` não altera
   endpoint existente).
2. Chave restrita: escrita em reembolsos, assinaturas e itens de fatura; leitura em faturas.
3. Decidir `BILLING_WITHDRAWAL_DAYS` (União Europeia: 14).
4. `NEXT_PUBLIC_APP_SUPPORT_EMAIL` na `apps/app`, com novo build.
5. `CRON_SECRET` e agendamento de `/cron/jobs`.

Nenhum índice nem regra do Firestore novos.

## Bloqueios

Nenhum. Decisões: valem as D1 a D19 do plano, sem mudança.
