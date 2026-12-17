# Handoff do develop: créditos por uso (`usage-credits`)

Rodada autônoma (`/cycle`). As seis fatias do plano foram implementadas em ordem, cada uma fechada com typecheck e
os testes dela. Nada commitado, nenhuma branch criada.

## Blueprint → arquivos

| Fatia | Arquivos |
|-------|----------|
| 1. Contrato | `packages/sdk/src/types/payments/credits.ts` (novo), `types/payments/index.ts` (+export), `types/payments/purchase.ts` (`OneTimeProductDTO.credits`), `types/account/account.ts` (`AccountDataExportDTO.credits?`), `actions/payments/action.ts` (`getCreditBalance`, `listCreditEntries`), `packages/shared/utils/helpers/httpStatus.ts` (`PAYMENT_REQUIRED: 402`) |
| 2. Saldo e débito | `apps/api/(shared)/mappers/credit-entry.mapper.ts` (novo), `(shared)/repositories/credit.repository.ts` (novo), `(shared)/lib/credits.ts` (novo), `firestore.indexes.json` (`creditEntry userId+createdAt`) |
| 3. Pacote na compra | `(shared)/lib/billing-state.ts` (`parseCreditsMetadata`, `CREDITS_PER_PACK_MAX`, `credits` em `toOneTimeProductDTO`), `(shared)/lib/billing.ts` (`purchaseCredits` na sessão), `(shared)/lib/purchase-state.ts` (`credits` em metadata/record, `toPurchaseAccess` sem pacote, `creditDeltaOf`), `(shared)/repositories/purchase.repository.ts` (grava `credits`, lê o saldo e lança crédito/estorno na transação, `markRefunded` repassa `credits`), `app/(routes)/payments/purchases/route.ts` |
| 4. Leitura e demonstração | `app/(routes)/payments/credits/route.ts` e `credits/entries/route.ts` (novos), `app/(routes)/entities/route.ts` (`chargeCredits`), `(shared)/lib/entity-plan.ts` (`entityCreditCost`), `env.ts`, `.env.example`, `(shared)/lib/account-export.ts`, `(shared)/lib/account-erasure.ts` |
| 5. App | `shared/lib/queryKeys.ts`, `shared/lib/pagination.ts`, `account/(hooks)/useFindCreditBalance.tsx` e `useListCreditEntries.tsx` (novos), `usePurchaseConfirmation.tsx`, `useConfirmCheckoutSession.tsx`, `account/(components)/AccountCreditsSection.tsx` (novo), `BillingProductCard.tsx`, `AccountPurchasesSection.tsx`, `AccountBillingPanel.tsx`, `entities/(hooks)/useEntityCrud.tsx` |
| 6. i18n e docs | `translations/apps/app/pages/common/account.ts` (`billing.credits`, 3 idiomas), `translations/packages/shared/utils.ts` (`CREDITS_INSUFFICIENT`), `docs/PAYMENTS.md`, `docs/PRE-PRODUCTION.md` (item 24), `docs/ROPA.md` |

Testes novos: `apps/api/__tests__/credits.test.ts`, `entitiesRouteCredits.test.ts`, `paymentsCreditsRoute.test.ts`,
`creditTransactions.emulator.test.ts`, `apps/app/__tests__/accountCreditsSection.test.tsx`. Estendidos:
`purchaseState.test.ts`, `paymentsProductsRoute.test.ts`, `paymentsPurchasesRoute.test.ts`,
`purchaseTransactions.emulator.test.ts`, `accountErasure.test.ts`, `accountExportRoute.test.ts`,
`accountPurchasesSection.test.tsx`, `purchaseHooks.test.tsx`. Ajustados só para o contrato novo (`credits: null` no
record esperado ou mock do repositório novo): `purchaseRepository.test.ts`, `billingSync.test.ts`,
`paymentsWebhookRoute.test.ts`, `entitiesRouteImpersonation/List/PlanGate/PlanLimit.test.ts`,
`entityPhotoReference.test.ts`, `accountBillingPanel.test.tsx`.

## Contrato e raio de impacto

- `OneTimeProductDTO.credits: number | null` é obrigatório. Consumidores: `toOneTimeProductDTO` (API),
  `BillingProductCard`, `AccountPurchasesSection`, `AccountCreditsSection` e as fixtures. A `apps/web` não usa o
  tipo (typecheck da web passou sem mudança).
- `AccountDataExportDTO.credits?` aparece só para quem tem saldo diferente de 0 ou algum lançamento.
- `PurchaseRecord.credits` e `PurchaseMetadata.credits` são obrigatórios na API; quem monta record à mão são
  `toPurchaseRecord`, `markRefunded` e os testes.
- `PaymentsActions.getCreditBalance()` e `listCreditEntries(query?)`. O `Client` não mudou.

## Códigos de erro

`CREDITS_INSUFFICIENT` (402) é o único novo. Está em `apiErrors` nos três idiomas, ao lado de `PLAN_LIMIT_REACHED`;
paridade medida pelo teste do pacote (74/74).

## Desvios em relação ao plano

1. **Plural do pacote.** O plano tinha só `packCredits: "{count} créditos"`, que daria "1 créditos". Entrou
   `packCreditsOne`, no padrão `searchResultsOne`/`searchResults` da tabela.
2. **Sem chave `loadMore`.** O `Table` já traz o rótulo de "carregar mais" no dicionário dele.
3. **Validação de `credits` sem regex.** `parseCreditsMetadata` compara `String(Number(raw)) === raw`: o Biome
   reprova regex dentro de função (`useTopLevelRegex`) e isso também recusa `1e2` e `007`. Mora em
   `billing-state.ts` e serve ao catálogo e à leitura da metadata da sessão.
4. **`creditDeltaOf(storedStatus, next, credits)`** recebe o status gravado, não o documento. No estorno o número
   vem de `record.credits`, que `markRefunded` remonta do documento gravado, então é o mesmo valor congelado na
   compra.
5. **`ROPA.md` atualizado** (registro 3: `creditBalance` e `creditEntry` em dados pessoais, compartilhamento e
   código). O plano não listava, mas é dado pessoal novo guardado no Firestore.
6. **`aria-live="polite"` no saldo**, apontado pela `web-design-guidelines`: o número muda sozinho quando o polling
   da volta do checkout encontra a compra.
7. **`purgeAllByUserId` devolve só o número de lançamentos**; o documento de saldo é apagado em seguida e não entra
   na contagem.

## Atalhos deliberados

- **Duas instâncias de `purchaseMutation`.** A seção de créditos e a de compras únicas chamam
  `usePaymentsMutations()` cada uma. Enquanto uma redireciona para a Stripe, os botões da outra continuam
  habilitados. Limite: um segundo clique em outro produto, na janela de ~1 s antes da navegação, abre uma segunda
  sessão de checkout que ninguém paga. Atualizar se o `/test` conseguir reproduzir, subindo o estado de
  redirecionamento para o `AccountBillingPanel`.
- **Seção não aparece com erro só no extrato.** Sem pacote à venda e com saldo 0, uma falha do extrato (por
  exemplo, índice ausente) não monta a seção, para não mostrar erro a quem nunca usou créditos. Atualizar se um
  fork precisar diagnosticar o índice pela UI.

## Hunks em arquivos que outras features da rodada também tocam

Todos por `Edit` localizado, sem reescrever o arquivo:

- `apps/api/app/(routes)/entities/route.ts`: import de `lib/credits` e `entityCreditCost`; criação envolta em
  `chargeCredits`, recusa `insufficientCredits()`.
- `apps/api/(shared)/lib/entity-plan.ts`: `entityCreditCost()` no fim.
- `apps/api/env.ts`, `apps/api/.env.example`: `ENTITY_CREDIT_COST` logo abaixo de `ENTITY_FREE_LIMIT`.
- `apps/api/(shared)/repositories/purchase.repository.ts`: import do repositório de crédito, `credits` em
  `toStoredPurchase`, quinta leitura na transação, bloco `creditDeltaOf`/`stageEntry` antes do `return "applied"`,
  `credits` em `markRefunded`. `countPaidBetween` (funil) intocado.
- `apps/api/(shared)/lib/account-erasure.ts` e `account-export.ts`: passo e bloco `credits`.
- `packages/internationalization/translations/packages/shared/utils.ts`: `CREDITS_INSUFFICIENT` depois de
  `PLAN_LIMIT_REACHED` nos três idiomas.
- `apps/app/shared/lib/queryKeys.ts`: `credits()` e `creditEntries()` no bloco `payments`.
- `firestore.indexes.json`: índice `creditEntry` no topo da lista.
- `docs/PAYMENTS.md`: seção "Créditos por uso" antes de "Exclusão e exportação de conta", uma frase em cada um dos
  itens de exportação e expurgo, a exceção do pacote na recusa `PAYMENTS_PURCHASE_ALREADY_OWNED` e "Fora do corte".
- `docs/PRE-PRODUCTION.md`: item 24 depois do item 23.
- `docs/ROPA.md`: três trechos do registro 3.
- Testes compartilhados: `accountErasure.test.ts`, `accountExportRoute.test.ts`, os cinco testes de rota de
  `entity` listados acima, `billingSync.test.ts`, `paymentsWebhookRoute.test.ts`, `purchaseRepository.test.ts`.

## Componente novo (`hallmark`, escopo de componente)

Escolhas, dentro do sistema travado de `docs/DESIGN.md` (sem sorteio de tema, sem scaffold, `tokens.css`, carimbo
ou log):

- **Superfície:** operar. O saldo vence: `text-4xl font-semibold tabular-nums tracking-tight`, rótulo em
  `text-muted-foreground text-sm` acima.
- **Acento:** nenhum próprio. O `--primary` só aparece no que `Button`/`Badge` já usam; `text-destructive` apenas no
  saldo negativo e no aviso, que tem texto (não só cor).
- **Composição:** título `h3` como a seção de compras, saldo, grade `md:grid-cols-2` de `BillingProductCard`,
  extrato em `h4` + `Table` com quatro colunas (data, descrição, créditos com sinal, saldo depois). Sem caixa
  dentro de caixa.
- **Movimento:** nenhum além do que `Button` e `Table` já fazem. O saldo não conta de 0 até o valor.

`sloplint` (`node .claude/skills/hallmark/scripts/sloplint.mjs <AccountCreditsSection.tsx> <BillingProductCard.tsx>
--scope component`): 1 FAIL (26a, sem `:focus-visible`) e 2 REFLEX (26b, sem `:active`/`:disabled`). Dispensados: o
gatilho é o `<Button>` do design system dentro do `BillingProductCard`, que já declara `focus-visible`, `active` e
`disabled` em `packages/design-system/components/ui/button.tsx`; o componente não tem elemento interativo próprio.
`AccountPurchasesSection.tsx` sozinho: limpo.

## Skills de design

| Skill | O que fez |
|-------|-----------|
| `hallmark` | Escopo de componente; escolhas acima; `sloplint` rodado e FAIL dispensado com motivo. |
| `break-ui` | Passada por leitura de código, sem toggle renderizado. Casos cobertos: 1 crédito (`packCreditsOne`), motivo sem tradução (cai no tipo), saldo negativo, saldo de oito dígitos (`break-words`), extrato vazio (`emptyText`), extrato longo (página de 20 + "carregar mais"). Nada a corrigir no código. |
| `web-design-guidelines` | Rodada nos dois `.tsx`. Achado único: `aria-live` no saldo, aplicado. Data por `useFormatDisplayDateTime` (fuso do servidor, sem mismatch de hidratação), números por `Intl.NumberFormat`. |
| `anti-ui-slop`, `emil-design-eng`, `frontend-design`, `ui-ux-pro-max`, `design-taste-frontend-v1`, `thinkui` | Puladas. A seção estende a aba de cobrança com peças que já existem (`BillingProductCard`, `Table`, `LoadErrorState`) e a direção veio do plano; não há interação nova para polir. Sem chave do ThinkUI. |
| `thinkui-anti-slop` | Gate abaixo, respondido sem a skill carregada. |
| Movimento (`find-animation-opportunities` e afins), `ask-sonner`, `pick-ui-library` | Não se aplicam: nenhuma animação, nenhum toast novo (a recusa usa o `errorAlert` existente), nenhuma lib nova. |
| `mobile-native` | Pulada: nenhum alvo de toque novo além de `Button` do design system. A tabela de quatro colunas em 390 px fica para o `/test`. |

Gate da seção 5 do `DESIGN.md`:

1. Específico: mostra saldo, pacotes e extrato deste produto; o motivo `entityCreate` aparece traduzido.
2. Evidência: nenhuma referência externa consultada (sem chave). Passo pulado.
3. Estados: vazio, carregando, erro de saldo, erro de extrato e saldo negativo cobertos por teste de componente;
   nenhum visto renderizado.
4. Conteúdo: sem nome ou número inventado no markup; os números vêm da API.
5. Hierarquia: o saldo vence. A confirmar no `/test`.
6. Limites: nada renderizado em browser; tema, 390 px e três idiomas ficam para o `/test`.

## Validação (instrumento de cada número)

| Gate | Comando | Resultado |
|------|---------|-----------|
| Typecheck | `pnpm --filter @repo/sdk typecheck`, `pnpm --filter api typecheck`, `pnpm --filter app typecheck`, `pnpm --filter web typecheck`, `pnpm --filter @repo/internationalization typecheck` | 0 erros em todos |
| Lint | `pnpm check` | `Checked 1470 files … No fixes applied`, 0 erros |
| Testes API | `NODE_ENV=test npx vitest run` em `apps/api` | 184 arquivos, 2829 testes, todos passam |
| Testes app | `pnpm --filter app test` | 206 arquivos, 1874 testes, todos passam |
| Testes shared | `pnpm --filter @repo/shared test` | 128 passam |
| Paridade i18n | `pnpm --filter @repo/internationalization test` | 74 passam |
| Emulador | `firestoreRules`, `creditTransactions`, `purchaseTransactions`, `entityPlanLimit` contra um emulador do Firestore próprio na porta 8188 (jar do cache com JDK 21 e config do Vitest temporária no scratchpad, fora do repo) | 4 arquivos, 337 testes passam; o teste de regras sonda `creditEntry` (16 casos, `--reporter verbose`) |

O que o emulador prova: dois débitos simultâneos com saldo para um terminam com um aprovado, saldo 0 e um
lançamento (4 rodadas); devolver o mesmo débito duas vezes ao mesmo tempo devolve uma vez; o mesmo `paid` de
pacote chegando duas vezes ao mesmo tempo soma uma vez (4 rodadas), com o pacote fora de `productIds`; estorno
total depois de gastar 30 de 100 deixa saldo −30 e lança `refund_<sessão>`; estorno antes do pagamento não credita;
extrato paginado do mais novo ao mais antigo; expurgo apaga extrato e saldo.

A suíte `test:emulator` completa (com Storage) não rodou: a porta 8080 está com um emulador de outro checkout
(PID 29249), que não foi tocado. O emulador que subi na 8188 foi derrubado no fim (`lsof` sem processo escutando).

Modo degradado medido por teste de rota: cobrança desligada ou `ENTITY_CREDIT_COST` vazia, zero ou malformada →
`entity` criada com 201 sem débito (`entitiesRouteCredits.test.ts`); `GET /payments/credits` sem documento → 200
`{ balance: 0 }` (`paymentsCreditsRoute.test.ts`); índice ausente → 503 `PAGINATION_INDEX_MISSING`; produto com
`credits` inválido → fora do catálogo e 404 na compra.

## A verificar no `/test`

- App e API sobem sem Stripe e sem `ENTITY_CREDIT_COST`, a aba de cobrança mostra o placeholder e a criação de
  `entity` funciona. Repro: `.env` sem chaves da Stripe, `pnpm dev`, criar `entity`.
- Seção "Créditos" em claro, escuro, 390 px e 1440 px, nos três idiomas: o extrato de quatro colunas rola na
  horizontal sem quebrar a página; saldo negativo em vermelho com o aviso. Sem Stripe, gravar `creditBalance` e
  `creditEntry` direto no emulador.
- Toast traduzido de `CREDITS_INSUFFICIENT` ao criar `entity` com saldo 0 e `ENTITY_CREDIT_COST=5` com a cobrança
  ligada.
- Duas `POST /entities` em paralelo por `curl` com saldo para uma: uma 201, outra 402.
- Fluxos com Stripe em modo de teste (pacote `credits=100`): comprar duas vezes, `stripe events resend`, estorno
  total pelo Dashboard. Sem conta Stripe, ficam não verificados.
- Personificando: saldo e extrato do sujeito, botão "Comprar créditos" desabilitado.
- Exportação da conta com `credits`; exclusão apaga `creditBalance` e `creditEntry`.

## Lacunas de teste conhecidas

- Nenhum teste de hook para `useFindCreditBalance`/`useListCreditEntries` (são cópia do padrão de
  `useListPurchases`/`useListAccountActivity`, cobertos pelo teste de componente com mock).
- `accountBillingPanel.test.tsx` só substitui a seção de créditos por `null`; não prova que ela recebe o mesmo
  `disabled` da seção de compras.
- O `purchaseRepository.test.ts` (banco falso) não cobre o lançamento de crédito; quem cobre é o teste de emulador.

## Decisões em aberto

Nenhuma bloqueante. As onze perguntas do plano foram seguidas como adotadas. A regulação de crédito pré-pago
(pergunta 11) continua sem confirmação e está no item 24 do `PRE-PRODUCTION.md`.
