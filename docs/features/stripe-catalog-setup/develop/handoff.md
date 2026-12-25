# Handoff: catálogo da Stripe criado a partir do kickoff

Nada foi commitado. Nenhuma chamada foi feita à Stripe real.

## Blueprint para arquivos

| Item do plano | Arquivos |
|---------------|----------|
| 1.5 chave restrita | `packages/payments/keys.ts`, `__tests__/keys.test.ts` |
| 7.1 e 7.2 lista de eventos e cliente | `packages/payments/account-setup.ts` e `client.ts` (novos), `index.ts` |
| 7.3 `switch` tipado | `apps/api/app/(routes)/webhooks/payments/route.ts` |
| 7.4 kickoff v4 e COP | `scripts/kickoff/documents.mjs`, `kickoff.schema.json`, `server.mjs`, `public/app.js`, `__tests__/{documents,validate,server}.test.mjs` |
| 7.5 comando | `apps/api/scripts/stripe-setup.mjs`, `stripeSetupPlan.mjs`, `stripeSetupAccount.mjs` (novos), `apps/api/package.json`, `__tests__/stripeSetup{Plan,Account,Command}.test.ts`, `stripeSetupFake.ts` |
| 7.6 portal | `apps/api/(shared)/lib/portal-configuration.ts` (novo), `billing.ts`, `__tests__/portalConfiguration.test.ts`, `paymentsPortalRoute.test.ts` |
| 7.7 documentação | `docs/FORKING.md`, `PRE-PRODUCTION.md`, `PAYMENTS.md`, `SETUP.md`, `delivery/cowork-infra-prompt.md`, `apps/api/.env.example`, `.claude/skills/payments-flow/SKILL.md`, `.claude/commands/kickoff.md` |

## Contrato

`@repo/sdk` não mudou, e `POST /payments/portal` mantém corpo, resposta e códigos. O que é novo: `@repo/payments/account-setup`
e `@repo/payments/client`, o campo `monetization.plans[].lookupKey` (formato 4) e os metadados `kickoff_plan` e
`kickoff_portal` na Stripe. Nenhum `error.code`, `apiErrors` ou chave de i18n.

## Desvios do plano

- `buildSetupPlan` recebe só os planos recorrentes pagos, e as chaves do arquivo inteiro vão em `context.fileKeys`.
  Assim o módulo de conta não precisa de `isCatalogPlan`.
- `findPlanProblems(plans, isCatalogPlan)` recebe a função, para o módulo puro não importar de `scripts/kickoff/`.
- `KICKOFF_PRODUCT_DIR` relativo é resolvido a partir de `INIT_CWD`. Com `pnpm --filter api`, o diretório atual é
  `apps/api`.
- Nos docs, a seção 7.2 do `FORKING.md` ficou com duas listas numeradas (comando e passos comuns). Ajustei a
  referência a ela no `PAYMENTS.md`.

## Decisões novas

| Decisão | Regra | Produto? |
|---------|-------|----------|
| Sem nenhum preço ativo para oferecer, o comando não cria a configuração do portal | `least_impact` | sim |
| Ao atualizar o portal, o produto de um plano do arquivo fica só com os preços dos planos do arquivo; preço acrescentado à mão nele sai. Produtos de fora ficam como estão | `spec` | sim |
| No prompt de infra, Billing Portal e Subscriptions em escrita (`billing.ts` abre sessão e cancela assinatura) e Entitlements em leitura. O texto antigo pedia Subscriptions só em leitura | `policy` | não |

## Atalhos deliberados

- `readAccount` lê até 1.000 produtos ativos, e só a primeira página (100) de webhooks e configurações de portal.
  `portal-configuration.ts` também olha só as 100 primeiras configurações. Paginar se uma conta passar disso.
- `--api-url` que já termina em `/webhooks/payments` ganha o caminho de novo. A simulação mostra a URL final.
- `restoreLookupKeys` casa por nome, moeda e intervalo. Renomear sem salvar, rodar o comando e só depois salvar (sem a
  aba receber foco) perde a chave, como o plano aceitou.

## Telas e skills de design

`public/app.js` ganhou só a restauração da chave no carregamento do rascunho e no foco da janela. Nenhum elemento
visual mudou, então `hallmark` e as skills de design não rodaram.

## Validação

| Gate | Resultado |
|------|-----------|
| `pnpm --filter api typecheck` | 0 erros |
| `pnpm --filter @repo/payments typecheck` | 0 erros |
| `pnpm check` | 1527 arquivos, sem erro |
| `vitest run` em `apps/api` | 188 arquivos, 2903 testes, todos passam |
| `vitest run` em `packages/payments` | 3 arquivos, 21 testes |
| `pnpm kickoff:test` | 81 de 81 (não roda no CI) |

Paridade de i18n não rodou: o diff não toca em tradução. `next build` também não rodou.

## Comportamento medido

| Afirmação | Instrumento |
|-----------|-------------|
| Tirar um `case` quebra o `typecheck` (TS2322), e tirar um item da lista também (TS2678) | editei `route.ts` e `account-setup.ts`, rodei `pnpm --filter api typecheck` e restaurei |
| Simulação faz 5 requisições e nenhum `POST`; `--apply` faz 5 `POST`; a segunda execução não faz `POST` e responde `Nothing to create.` | script temporário fora do repo, com servidor HTTP local imitando a Stripe e o cliente `stripe` real apontado para ele, chamando `runStripeSetup` |
| Corpo dos `POST`: produto com `marketing_features` e metadado, dois preços no mesmo produto, webhook com 11 eventos e `2025-09-30.clover`, portal com `create_prorations` e `at_period_end` | mesmo script, log das requisições |
| No Node 22.13, o comando importa os `.ts` de `@repo/payments` sem aviso experimental; sem chave, com `pk_` e sem `kickoff.json` sai com 1 | `pnpm --silent --filter api stripe-setup` com `STRIPE_SECRET_KEY` e `KICKOFF_PRODUCT_DIR` no terminal. O Node imprime `.env not found. Continuing without it.` quando não há `.env` |

## A verificar no `/test`

- Aba antiga do formulário: `pnpm kickoff` numa pasta temporária, abrir, gravar `lookupKey` no arquivo por fora, voltar
  o foco, renomear, salvar, reler. `app.js` não tem teste automatizado, e o foco não foi exercitado.
- O comando no Node 22.12 do `.nvmrc` (medi só no 22.13).
- Saídas 0 sem rede pelo CLI: `product.mode: "simple"`, só plano avulso, JSON quebrado e fora do schema. Os testes
  cobrem com dependências falsas.
- `next build` da API com o import de `@repo/payments/account-setup`.

## Não verificado sem conta de teste da Stripe

O roteiro da seção 9 do plano continua inteiro, inclusive as quatro hipóteses da 1.4. A de `is_default` vem primeiro:
se conta nova já listar configuração padrão, o comando não cria a dele. Falta também confirmar numa `rk_test_` que as
quatro permissões bastam, e a lista de permissões da chave da API no prompt de infra, que tirei do código.

## Pendências fora do código

Por fork que cobra: rodar o comando no teste e no real, copiar o segredo para `STRIPE_WEBHOOK_SECRET` da `apps/api`,
usar uma chave restrita própria para o cadastro e, em catálogo montado à mão, gravar `lookup_key` antes de aplicar.

## Para o backlog

`packages/shared/utils/helpers/formatPlanPrice.ts:28-46` exibe COP com as casas do `Intl`. A atualização do portal em
`admin-plan-prices` segue em aberto (seção 6 do plano).

## Lacunas de teste

O bloco final de `stripe-setup.mjs` (leitura e gravação do arquivo, dependências reais) só foi exercitado pelo smoke. A
integração com o `assignLookupKeys` real não tem teste na `apps/api`, de propósito, para o cache do turbo não depender
de `scripts/kickoff/`.
