# Recuperar eventos de pagamento perdidos: handoff do develop

A tarefa diária `GET /cron/payment-events` e o comando `recover-payment-events` estão implementados, e a escrita que
deixava um evento antigo de outra assinatura derrubar a atual foi corrigida. Sem UI, sem mudança no SDK, sem chave de i18n.

## Blueprint → arquivos

Caminhos relativos a `apps/api/`.

| Plano | Arquivos |
|---|---|
| 14.1 regra nova | `(shared)/lib/billing-state.ts`, `__tests__/billingState.test.ts` |
| 14.2 repositório | `(shared)/repositories/payment-event.repository.ts` (`findProcessedIds`, `PAYMENT_EVENT_RETENTION_DAYS`), `__tests__/paymentEventRepository.test.ts`, `docs/ROPA.md` |
| 14.3 extração | `(shared)/lib/payment-events.ts` (`processPaymentEvent`), `app/(routes)/webhooks/payments/route.ts` |
| 14.4 recuperação | `(shared)/lib/payment-event-recovery.ts`, `__tests__/paymentEventRecovery.test.ts`, `__tests__/paymentEventRecovery.emulator.test.ts` |
| 14.5 rota | `app/(routes)/cron/payment-events/route.ts`, `__tests__/cronPaymentEventsRoute.test.ts` |
| 14.6 agendamento | `vercel.json` (10h UTC) |
| 14.7 comando | `scripts/recover-payment-events.mjs`, `package.json`, `__tests__/recoverPaymentEventsScript.test.ts` |
| 18 documentação | `docs/{PAYMENTS,PRE-PRODUCTION,FORKING,SECURITY,ROPA,SUBPROCESSORS,BACKUP,SETUP}.md`, `docs/delivery/02-infra-hardening.md`, `docs/delivery/cowork-infra-prompt.md`, `.env.example`, `env.ts` |

`dispatch`, `recordPaidInvoice` e `revokeRefundedPurchase` foram movidos por script, sem edição no corpo. As linhas de log
continuam `webhook-*` quando a tarefa processa; o `requestId` separa as origens.

## Contrato

Nada em `packages/*`. A rota nova não tem consumidor no SDK. O único importador de `processPaymentEvent` além da
recuperação é o webhook.

Nenhum `error.code` novo. A rota usa `CRON_UNAUTHORIZED`, `CRON_NOT_CONFIGURED` e `PAYMENTS_PROVIDER_UNAVAILABLE`, que o
plano registra como presentes em `apiErrors` nos 3 idiomas.

## Desvios do plano

- Teste de emulador: mocka `@/env`, `plan-label` e `audit-label`. Sem o primeiro, a suíte não carrega, porque a cadeia do
  webhook valida as variáveis da API.
- `GRACE_SECONDS` virou três constantes, por causa da regra de números mágicos do Biome.

## Decisões tomadas

As 16 da seção 19 do plano foram aplicadas como estão. Nenhuma decisão nova de produto.

## Atalhos deliberados

- A lista não guarda ponto de retomada. Num fork em que ela passe de 20 s, a resposta traz `truncated: true` e os eventos
  mais antigos ficam de fora; aumentar `LISTING_BUDGET_MS` quando isso aparecer.
- O comando imprime todos os pendentes da simulação, sem paginação.

## Design

Nenhuma skill de design rodou: o diff não tem UI.

## Validação

| Gate | Comando | Resultado |
|---|---|---|
| Typecheck | `pnpm --filter api typecheck` | sem erro |
| Lint | `pnpm check` | 1969 arquivos, sem correção pendente |
| Testes da api | `pnpm --filter api test` | 248 arquivos, 3539 testes, todos passaram (04:31 UTC; a suíte voltou a passar no turbo, depois das mudanças em docs) |
| Emulador | `pnpm exec vitest run --config vitest.emulator.config.mts __tests__/paymentEventRecovery.emulator.test.ts` | 3 testes passaram |
| Monorepo | `pnpm turbo run lint typecheck test --continue` | 29 de 35 tarefas passaram, com `lint`, `api#typecheck` e `api#test`; falharam os `test` de `generators`, `internationalization`, `next-config`, `payments`, `security` e `production-smoke`, que passaram ao rodar um a um (45, 108, 100, 21, 65 e 72 testes). A causa da falha em conjunto não foi apurada; a máquina tinha outras sessões rodando |
| Monorepo, de novo | `pnpm turbo run lint typecheck test //#test:scripts --continue --concurrency=3` | 36 de 36 tarefas, 24 do cache (04:51 UTC) |

O emulador foi usado direto pelo Vitest porque só o Firestore estava de pé, iniciado por outro worktree, e o
`test:emulator` recusa esse estado. A suíte inteira do emulador não rodou. A i18n não foi tocada.

## Comportamento medido

| Afirmação | Instrumento |
|---|---|
| Eventos antigos de uma assinatura perdida não derrubam a atual | emulador, 1º teste |
| Cancelamento perdido grava `canceled`; a segunda execução não altera o perfil nem cria aviso | emulador, 2º teste |
| Webhook e tarefa no mesmo evento, 3 rodadas: um aviso e um crédito | emulador, 3º teste |
| Ordem, paginação, orçamentos, versão de API, alertas sem id | `paymentEventRecovery.test.ts` |
| As cinco respostas da rota | `cronPaymentEventsRoute.test.ts` |
| Webhook responde como antes | `paymentsWebhookRoute.test.ts`, sem edição, dentro dos 3539 |
| Comando recusa URL `ftp` e informa API inacessível, com código 1 | execução local do script |
| 102 rotas, 28 sem guard | `find` e `grep -L` descritos em `SECURITY.md` |

## A verificar no `/test`

Nada foi medido com a API de pé.

- Os casos 1 a 5 da seção 16 do plano, por `curl` e pelo comando.
- Que o Next resolve `@repo/payments/client` na rota em execução (o typecheck e o Vitest resolvem).
- 🔒 Medição na sandbox da Stripe: endpoint desativado, `delivery_success`, `api_version` do evento listado, tempo por
  página e o que uma chave restrita sem permissão recebe.

## Lacunas de teste

- `recover` na rota deixa subir um erro que não seja da lista (500); não há teste desse ramo.
- O `catch` por evento com falha real do Firestore só é coberto com mock.
- Falta rodar `test:emulator` completo com os dois emuladores.

## Pendências de infraestrutura

- `CRON_SECRET` na `apps/api` da Vercel.
- Chave restrita (`rk_`): leitura de eventos, assinaturas e faturas.
- `SENTRY_DSN` na `apps/api`, se o fork quer o alerta fora do log.
- 🔒 Medição na sandbox da Stripe.
