# Handoff: impedir que o preview use a produção, e vice-versa

## Blueprint para arquivos

| Item do plano | Arquivos |
|---|---|
| §10.1 modo da chave | `packages/payments/key-mode.ts` (novo), `packages/payments/__tests__/keyMode.test.ts` (novo) |
| §10.2 avaliação do ambiente | `apps/api/(shared)/lib/deployment-environment.ts` (novo), `apps/api/__tests__/deploymentEnvironment.test.ts` (novo) |
| §10.3 subida | `apps/api/instrumentation.ts`, `apps/api/__tests__/instrumentation.test.ts` |
| §10.4 venda | `apps/api/(shared)/lib/billing.ts` (`isSellingEnabled`), rotas `payments/{checkout,checkout/confirm,purchases,portal,plans,products,catalog}`, `apps/api/__tests__/paymentsTestKeyInProduction.test.ts` (novo) |
| §10.5 webhook | `apps/api/app/(routes)/webhooks/payments/route.ts`, `apps/api/__tests__/paymentsWebhookRoute.test.ts` |
| §7.1 isolamento | `apps/api/vitest.config.mts` zera `VERCEL_ENV`, `FIREBASE_PRODUCTION_PROJECT_ID` e `BILLING_TEST_KEY_IN_PRODUCTION_ENABLED` |
| §10.7 variáveis | `apps/api/env.ts`, `apps/api/.env.example`, `scripts/env-doctor/rules.mjs`, `scripts/vercel-provision/{variables.mjs,plan.mjs,.env.example}` e os dois testes dele |
| §10.8 documentação | `docs/PAYMENTS.md`, `docs/FORKING.md`, `docs/PRE-PRODUCTION.md` (item 12), `docs/delivery/02-infra-hardening.md` (2.1), `CHANGELOG.md`, `.claude/skills/payments-flow/SKILL.md` |

## Contrato

Sem mudança no `@repo/sdk`, em tela, i18n ou Firestore. Nenhum `error.code` novo: as rotas usam
`PAYMENTS_NOT_CONFIGURED` e `{ enabled: false }`, que já existiam. `isBillingEnabled` mantém a semântica;
`summary`, `plan-access.ts`, `credits.ts` e `weekly-digest-delivery.ts` não foram tocados.

## Base

`git diff --stat 8b8b0616 5ff30869` mostra só os três arquivos da própria feature (spec, plano e `STATE.md`). As
linhas citadas no plano valem para o código atual, e nada precisou de adaptação.

## Desvios

- **`next dev` com a recusa encerra, em vez de responder 500.** O plano (§4.3 e o segundo critério de aceite)
  diz que fora de um build de produção o processo continua de pé. No smoke, o processo do `next dev` (16.4.6,
  Turbopack) já não existia depois do erro, e nada respondia na porta. A recusa funciona do mesmo jeito. O
  código não mudou por isso, e os documentos dizem só que a API não sobe. O `/test` precisa medir de novo e
  ajustar o critério. `vercel dev` não foi medido.
- Os testes de `paymentsTestKeyInProduction` substituem `@repo/auth/server`, porque as rotas reais carregam os
  repositórios e estes abrem o Firestore na importação.

## Atalhos deliberados

Nenhum.

## Tela, design e direção visual

Não há tela nem componente. Nenhuma skill de design nem o `hallmark` se aplicam.

## Decisões em aberto, pendências e bloqueios

Sem bloqueio. As decisões D1 a D16 do plano (§11) foram seguidas. Os três achados fora do escopo (§15)
continuam abertos.

Pendências de infra, todas do fork: habilitar as variáveis de sistema da Vercel na `api`; declarar
`FIREBASE_PRODUCTION_PROJECT_ID` na Preview; conferir chave real em Production e de teste em Preview, cada uma
com o segredo de webhook da própria conta; `BILLING_TEST_KEY_IN_PRODUCTION_ENABLED="true"` só para
demonstração; provar num deploy de Preview que a função cai com a mensagem no log.

## Validação

| Comando | Resultado |
|---|---|
| `pnpm turbo run lint typecheck test --continue` | 35 de 35 tarefas (33 do cache na última passada) |
| `api` | 247 arquivos, 3538 testes |
| `app` | 264 arquivos, 2266 testes |
| `web` | 65 arquivos, 592 testes |
| `@repo/payments` | 4 arquivos, 30 testes |
| `env-doctor` · `vercel-provision` | 48 e 46 testes |
| `@repo/internationalization` (paridade) | 108 testes |
| `pnpm check` | 1966 arquivos, sem erro |

`pnpm test:emulator` não rodou: nenhuma consulta, regra ou índice mudou.

Na primeira rodada, o `typecheck` da `web` falhou por falta de `@next/mdx`, dependência que veio com a base;
`pnpm install --frozen-lockfile` resolveu. `apps/web/__tests__/headerSession.test.tsx` falhou em duas rodadas
com a suíte inteira em paralelo (9 e depois 4 casos), passou duas vezes sozinho (11 de 11) e passou na última
rodada completa. Esta tarefa não toca a `web`; parece instabilidade sob carga, sem causa investigada.

Mutações, uma por vez, contra `paymentsTestKeyInProduction`, `paymentsWebhookRoute` e `instrumentation` (145
testes). Cada uma derrubou pelo menos um caso: `isSellingEnabled` trocada por `isBillingEnabled` em cada uma
das sete rotas; o inverso em `plan-access.ts` e em `credits.ts`; webhook sem o `!event.livemode`; subida sem a
recusa.

Smoke: `VERCEL_ENV=development STRIPE_SECRET_KEY=<sk_live_ inventada> npx next dev -p 3492`. O log traz a
mensagem com `STRIPE_SECRET_KEY` e `development`, e a chave não aparece (`grep -c` igual a 0). A porta 3002
estava ocupada por um processo que não era desta sessão e ficou como estava.

## A verificar no `/test`

Nada abaixo foi medido no produto rodando. Os itens seguem a tabela da §8 do plano.

1. `next build` e `next start` com `VERCEL_ENV=preview` e chave real: o build passa, o start sai com código 1,
   loga `[boot]` e não mostra a chave.
2. `next dev` com `VERCEL_ENV=development` e chave real: confirmar que o processo encerra (ver Desvios).
3. `next start` com `VERCEL_ENV=preview` e `FIREBASE_PRODUCTION_PROJECT_ID` igual e diferente do projeto em uso.
4. `next start` com `VERCEL_ENV=production` e `sk_test_`: um erro `[payments]` no log e
   `curl /payments/catalog` com `enabled: false`.
5. No mesmo estado, com `NEXT_PUBLIC_ENTITY_REQUIRED_FEATURE` na `api` e na `app`: o convite de plano leva à
   aba "Cobrança em breve" (pt-br, en e es; claro e escuro).
6. Perfil do emulador com `subscription.status = active` usa o recurso pago.
7. `POST /webhooks/payments` com evento de teste assinado: `ignored`, sem documento novo em `paymentEvent`.
8. Sem `VERCEL_ENV`, as linhas de subida são as de antes.

Fora do alcance do ambiente: deploy real na Vercel e evento da sandbox da Stripe.

## Lacunas de teste

- Exclusão de conta no estado bloqueado não tem caso novo: o código dela não mudou.
- O caminho na tela (item 5) não tem teste automatizado novo.
