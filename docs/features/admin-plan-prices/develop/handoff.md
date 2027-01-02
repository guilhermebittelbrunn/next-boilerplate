# Handoff do develop: editar o preço dos planos pelo admin

## Blueprint → arquivos

| Item | Arquivos |
|------|----------|
| §6 valor e moeda | `packages/shared/utils/helpers/{currencyMinorUnit,formatPlanPrice,index}.ts`, testes `currencyMinorUnit` e `formatPlanPrice` |
| §7.1 SDK | `packages/sdk/src/types/{payments/payments,audit/audit}.ts`, `actions/payments/action.ts`, `__tests__/planPriceAction.test.ts` |
| §5 e §7.2 troca e rotas | `apps/api/(shared)/lib/plan-price.ts`, `validation/payments.schema.ts`, `app/(routes)/payments/plan-prices/{route.ts,[id]/route.ts}`, `lib/plan-catalog-cache.ts`, testes `planPrice` e `planPriceRoutes` |
| §7.2 auditoria | `lib/{audit-level,audit-recorder}.ts`, `mappers/audit-event.mapper.ts`, testes `auditEventMapper` e `auditLevel` (32 → 33 ações sensíveis) |
| §7.3 tela | `ADMIN/(pages)/prices/**` (página, loading, `PlanPricesClient`, `PlanPriceDialog`, 2 hooks, schema), `ADMIN/{paths.ts,routes.tsx}`, `shared/lib/{panelTitles,queryKeys}.ts`, testes `planPrices` e `adminPricesRoute` |
| §7.3 trilha | `AuditListClient.tsx` |
| §7.4 e §7.5 assinante e lista velha | `AccountBillingPanel.tsx`, `usePaymentsMutations.tsx` |
| §7.6 i18n | `admin/planPrices.ts` (novo), `admin/index.ts`, `admin/routes/index.ts`, `admin/auditTrail.ts`, `common/account.ts`, `packages/shared/utils.ts` |
| §7.7 docs | `docs/{PAYMENTS,PRE-PRODUCTION,SECURITY}.md`, `docs/delivery/cowork-infra-prompt.md`, `README.md`, skill `payments-flow`, `apps/api/.env.example` |

`adminFeedbackRoute.test.ts` e `sidebarSiteLink.test.tsx` ganharam o mock de `useMyAccount`.

## Contrato

- Tipos novos: `PlanPriceDTO`, `PlanPricesDTO`, `UpdatePlanPriceRequest`, `UpdatedPlanPriceDTO`,
  `PlanPricePortal`, `PlanPriceLock`, `AuditPriceChange`.
- Actions novas: `listPlanPrices` e `updatePlanPrice`. Só o painel consome.
- `AuditAction.PLAN_PRICE_UPDATE`, `AuditTargetType.PLAN` e `AuditEventDTO.priceChange?` são lidos pela trilha do
  admin. `toAccountActivityItem` (`lib/account-activity.ts`) monta o item com quatro campos, então os valores não
  chegam à atividade da conta.
- `formatPlanPrice` e `toMajorUnits` mudam para COP, ISK e UGX em todos os consumidores (painel, landing,
  e-mails).

## Códigos de erro novos

`PAYMENTS_PLAN_PRICE_AMOUNT_INVALID`, `PAYMENTS_PLAN_PRICE_NOT_EDITABLE`, `PAYMENTS_PLAN_PRICE_CHANGED`,
`PAYMENTS_PLAN_PRICE_INCOMPLETE` e `PAYMENTS_PROVIDER_PERMISSION_DENIED`, todos em `apiErrors` nos três idiomas.

## Desvios do plano

- `listPlanPrices` recebe o `requestId` e devolve `{ ok, value | code, status }`, como `updatePlanPrice`.
- A troca foi dividida em funções (`change`, `createSuccessor`, `retire`) por causa do limite de complexidade do
  Biome. A ordem das chamadas é a da seção 5, conferida em `planPrice.test.ts`.
- `docs/SECURITY.md`: as contagens foram remedidas com `find` e `grep -L`: 114 rotas, 82 com guard, 32 sem.

## Atalhos deliberados

- A repetição de uma troca já concluída responde `portal: "unchanged"` sem reler o portal. Se a resposta da
  primeira se perdeu e era `manual`, o aviso não reaparece. Rever se isso acontecer com o portal do Dashboard.
- A listagem lê até 100 preços ativos, o mesmo limite de `listPlans`. Paginar quando um fork passar disso.
- A linha da tabela usa `priceId` como chave. A troca substitui a linha, e o foco volta pelo atributo
  `data-price-id` do preço novo. A tabela não tem busca, só atualizar.
- As listas de moedas de zero e de três casas são as do plano e continuam **sem confirmação** na Stripe.

## Tela nova (`hallmark`)

Segui `SKILL.md` e `references/flow.md` § App screens por leitura, sem invocar pela Skill tool.

Picks: `Screen · tabela de preços com diálogo de troca · states: loading, empty, disabled, error, full`.
Sistema travado: `docs/DESIGN.md`. Montada com `PageHeader`, `Container`, `Table`, `Empty`, `LoadErrorState`,
`Alert` e `AlertDialog`.

`sloplint --scope app` nos 10 `.tsx` de `apps/app/app` tocados: 3 `FAIL`, 6 `REFLEX`, 0 `WARN`. Dispensados:

- `FAIL 26a` (sem `:focus-visible`): os arquivos não têm elemento interativo próprio; o anel vem do `Button` e do
  `Input` do design system. O mesmo `FAIL` sai em `FailedJobsClient.tsx` e `AccountEmailChangeDialog.tsx`, que
  já existiam.
- `REFLEX 26b` (sem `:active` e `:disabled`): mesmo motivo.

## Skills de design

| Skill | Resultado |
|-------|-----------|
| `anti-ui-slop` | Conferência dos estados; nada mudou. A tela não foi renderizada |
| `emil-design-eng` | Nenhuma animação nova; press e foco vêm do design system |
| `break-ui` | Só por leitura, sem montar o alternador de pior caso: nome longo quebra no título e na célula, valor não quebra |
| `web-design-guidelines` | `translate="no"` no código da moeda; região `aria-live` do "De/para" sempre presente; foco no botão ao abrir "Concluir troca" |
| `thinkui-anti-slop` | Gate abaixo |
| `mobile-native` | Não carregada inteira: conferi os títulos e o `globals.css` (`touch-action`, tap highlight) e o `text-base` do `Input` |
| `frontend-design`, `ui-ux-pro-max`, `design-taste-frontend-v1` | Puladas: a direção visual já estava fechada na seção 7.3 do plano |
| `hallmark` | Acima |
| Skills de movimento, `ask-sonner`, `pick-ui-library` | Puladas: sem animação no diff, toast pelo `useAlert` existente, sem lib nova |

Gate (`docs/DESIGN.md` §5):

1. Específico: a tela fala de assinantes antigos, troca incompleta e portal da Stripe.
2. Evidência: passo pulado, sem chave do ThinkUI.
3. Estados: cobertos em `planPrices.test.tsx`; **nenhum visto renderizado**.
4. Conteúdo: sem nome nem número de exemplo no markup.
5. Hierarquia: o valor, em mono e peso médio. A verificar no `/test`.
6. Limites: sem browser, sem Stripe real.

## Validação

| Comando | Resultado |
|---------|-----------|
| `pnpm --filter {app,api,web,@repo/sdk,@repo/shared,@repo/internationalization} typecheck` | sem erro |
| `pnpm check` | 2192 arquivos, sem erro |
| `pnpm unused` | exit 0 (só avisos) |
| `pnpm test:changed` | exit 0 |
| `pnpm --filter app test` | 2436 testes |
| `pnpm --filter api test` | 4164 testes |
| `pnpm --filter @repo/shared test` / `@repo/sdk` | 215 / 78 testes |
| `pnpm --filter @repo/internationalization test` | 108 testes |

Depois das suítes completas mudou só o foco do "Concluir troca"; rodei de novo `pnpm check`, o typecheck da `app`
e `planPrices.test.tsx` (12 testes). Não rodei `test:emulator` (sem consulta nem regra nova) nem smoke local.

## A verificar no `/test`

Nada disto foi medido em browser ou contra a Stripe.

1. `/admin/prices` em claro, escuro, 390 px e 1440 px, nos três idiomas: lista, vazio, desligado, erro, bloqueado,
   troca incompleta. Repro: interceptar `**/payments/plan-prices**`.
2. Em 390 px, se o botão da coluna de ação continua alcançável com a tabela rolando.
3. Foco: ao abrir o diálogo (campo, ou botão na conclusão), ao fechar, depois de uma troca (botão da linha nova) e
   depois de um 409, quando a linha antiga pode sumir.
4. Esc durante o envio não fecha; Enter envia; clique duplo manda um só `PUT`; teclado decimal no celular.
5. Nome de plano muito longo e valor de oito dígitos na tabela, no diálogo e na trilha.
6. Item "Preços" aparece quando a conta do admin chega com `planAccess.enforced`, e some em `simple` e sem Stripe.
7. `curl`: sem sessão, usuário comum, impersonação, corpo inválido, chave fictícia (recusa real da Stripe deve
   virar `PAYMENTS_PROVIDER_PERMISSION_DENIED`).
8. Trilha com evento de preço semeado, e um evento antigo sem `priceChange`.
9. Aba de cobrança de assinante com `priceId` fora do catálogo.

## Lacunas de teste

- Troca incompleta pela tela contra a API de verdade (o teste da tela mocka o SDK).
- Corrida entre dois admins só existe na Stripe falsa.

## Pendências de infra

- Chave restrita da `apps/api`: escrita em preços, produtos e portal. Nenhuma variável nova.
- Medições em conta de teste, registradas no item 12 do `docs/PRE-PRODUCTION.md`.

Nenhum bloqueio.
