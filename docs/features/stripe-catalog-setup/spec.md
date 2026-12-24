---
id: stripe-catalog-setup
title: Catálogo da Stripe criado a partir do kickoff
status: done
value: alto
effort: M
audience: dx
area: [scripts/kickoff, apps/api, docs]
mode: subscription
depends_on: []
contends_on: [apps/api/package.json, apps/api/(shared)/lib/billing.ts, scripts/kickoff/kickoff.schema.json]
feature: stripe-catalog-setup
updated: 2026-12-24
---

# Catálogo da Stripe criado a partir do kickoff

> **Resumo**
> - **O quê:** um comando lê os planos de assinatura do `kickoff.json` e cria na conta Stripe do fork os produtos, os
>   preços, o webhook e a configuração do portal do cliente.
> - **Por quê:** hoje quem monta um produto pago refaz esse cadastro à mão, em várias telas, e um evento esquecido no
>   webhook só aparece quando um pagamento não libera o acesso.
> - **Status:** `done` · valor alto · esforço M · dx
> - **Próximo passo:** nenhum no código. Falta medir numa conta Stripe de teste (ver "Conferência da entrega")

## Problema

O formulário do kickoff pergunta os planos, os preços e a moeda. Depois a pessoa abre o Dashboard da Stripe e digita
tudo outra vez: produto, preço, itens do plano, portal e webhook. Quem abre vários produtos repete isso em cada um,
primeiro no modo de teste e depois no real.

O erro mais caro é silencioso. Se faltar um evento no webhook, o checkout funciona, o dinheiro entra e a API não fica
sabendo.

## O que já existe no repo

- `scripts/kickoff/kickoff.schema.json:180-226`: cada plano de `monetization.plans` tem `name`, `unitAmount` (na menor
  unidade da moeda, como na Stripe), `currency`, `interval` e `includes`. O schema recusa campo a mais e pede versão
  nova e migração quando um campo muda.
- `packages/payments/index.ts:5`: a versão da API da Stripe está fixada em `2025-09-30.clover`, a mesma que o endpoint
  do webhook precisa usar.
- `apps/api/app/(routes)/webhooks/payments/route.ts:114-204`: o webhook trata 11 eventos. A lista só existe como os
  `case` desse `switch`.
- `apps/api/(shared)/lib/billing.ts:133`: o catálogo mostra todo preço recorrente ativo da conta, então um plano criado
  pelo comando aparece na landing sem mudança de código.
- `apps/api/(shared)/lib/billing-state.ts:130`: os itens do card do plano vêm de `marketing_features` do produto.
- `apps/api/(shared)/lib/billing.ts:385`: a sessão do portal é aberta sem indicar configuração, e nesse caso a Stripe
  usa a padrão da conta.
- `apps/api/scripts/`: os scripts de operação da API (`seed`, `create-dev-admin`, backfills) moram aqui, chamados por
  `pnpm --filter api <nome>`.
- Os guias se contradizem sobre os eventos. `docs/FORKING.md:533-535` lista 5; `docs/PRE-PRODUCTION.md:646` fala em
  dez; o passo 3 do mesmo item (`:747-751`) lista os 11.
- **Lacuna:** nada cria o catálogo, e a lista de eventos não tem uma fonte única no código.

## Evidência de mercado

- O `nextjs/saas-starter` tem seed da Stripe, mas cria os produtos sem verificar se já existem, e rodar duas vezes
  duplica. A prevalência entre os demais starters não foi medida.
- Depois de criado, um preço não muda de `currency`, `unit_amount` nem `recurring` pela API. Para mudar o valor,
  cria-se outro preço e transfere-se a `lookup_key`.
- A API não exclui preço, só arquiva. No Dashboard dá para excluir um preço que nunca foi usado.
- O segredo do webhook só é devolvido na criação do endpoint.
- Uma sessão de portal sem `configuration` usa a configuração padrão da conta. O exemplo de criação na documentação
  devolve `is_default: false`.
- O Dashboard copia um produto e os preços dele da sandbox para o modo real, um produto por vez. Copiar de novo cria
  outro produto. Isso reduz o ganho no segundo ambiente, mas não cobre webhook nem portal.
- Fontes (lidas em 2026-12-23): https://docs.stripe.com/products-prices/manage-prices.md ·
  https://docs.stripe.com/api/webhook_endpoints/object.md ·
  https://docs.stripe.com/api/customer_portal/configurations/object.md ·
  https://docs.stripe.com/api/customer_portal/sessions/create.md ·
  https://docs.stripe.com/api/idempotent_requests.md ·
  https://raw.githubusercontent.com/nextjs/saas-starter/main/lib/db/seed.ts

## Proposta — corte de MVP

- [ ] Sem opção nenhuma, o comando só mostra o plano: o que existe, o que falta e o que está diferente do
      `kickoff.json`. Nada é escrito na Stripe nem no arquivo.
- [ ] Com a opção de aplicar, cria os produtos e os preços mensais e anuais que faltam, cada preço com uma
      `lookup_key` estável. Os itens de `includes` vão para o produto e aparecem no card do plano.
- [ ] A `lookup_key` nasce do nome, da moeda e do intervalo do plano na primeira aplicação e fica gravada no
      `kickoff.json`. Renomear o plano depois não cria outro, e salvar o formulário não apaga a chave.
- [ ] Cria o endpoint do webhook na versão de API do core, com os 11 eventos que a API trata, e mostra o segredo uma
      única vez. Se o endpoint já existe, o comando diz quais eventos faltam e se a versão é outra.
- [ ] Cria uma configuração do portal com cancelamento, troca entre os planos criados, troca de cartão, edição do
      e-mail de cobrança e histórico de faturas. O botão da aba de cobrança abre o portal com ela; fork que configurou
      o portal no Dashboard continua com a configuração padrão.
- [ ] Rodar de novo sem mudança não cria nada.
- [ ] Chave de modo real exige uma confirmação explícita a mais.
- [ ] Plano avulso (`one_time`) ou de valor zero é listado como "não criado", com o motivo.
- [ ] A lista de eventos passa a ter uma fonte só no código, e os dois guias apontam para ela.

### Fora do corte

- Mudar o preço de um plano existente: é a spec [`admin-plan-prices`](../../../specs/features/admin-plan-prices.md). Aqui a diferença só é
  relatada.
- Corrigir um endpoint que já existe. O comando relata o que falta e a pessoa ajusta no Dashboard.
- Apagar ou arquivar o que está na conta e não está no `kickoff.json`.
- Compra avulsa e pacote de créditos. O kickoff não pergunta quantos créditos o pacote dá nem que recursos a compra
  libera. Sem o metadado `credits`, o core trata o pacote como produto comum; sem recurso ligado, a compra é cobrada e
  não libera nada (`docs/PRE-PRODUCTION.md`, item 12, passo 11).
- Plano gratuito como preço zero. No core, assinatura viva libera o que é de assinante, então assinar um plano de
  valor zero daria acesso de pagante.
- Dias de teste: o kickoff não pergunta, e o metadado `trial_period_days` continua manual.
- Recursos por plano (Entitlements): `includes` é texto livre e não tem a `lookup_key` que o código pede.
- E-mails de cobrança da Stripe e registro fiscal, que seguem no Dashboard.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | nenhum |
| `apps/api` | comando novo ao lado dos existentes; lista de eventos num lugar só; o portal passa a usar a configuração criada, quando houver |
| `apps/app` | nenhum |
| `apps/web` | nenhum; a página de preços já lê o catálogo |
| `scripts/kickoff` | campo opcional para a chave do plano no `kickoff.json`, preservado pelo formulário |
| `packages/*` | `@repo/payments` se a lista de eventos ficar ao lado da versão da API; quem decide é o `/analyze` |
| Infra/env | usa a `STRIPE_SECRET_KEY` já prevista, com permissão de escrita no momento do cadastro. Precisa da URL pública da API para o webhook |

## Riscos e trade-offs

- Um preço criado por engano no modo real não sai pela API, só pelo Dashboard e se nunca foi usado. Por isso a
  simulação é o padrão.
- A Stripe pode descartar a chave de idempotência depois de 24 horas. Evitar duplicata depende da `lookup_key` e de um
  metadado próprio.
- A Stripe aceita até 15 itens por produto, com até 80 caracteres cada, e o kickoff aceita itens de até 200. O comando
  precisa avisar antes de aplicar, em vez de falhar no meio.
- A troca de plano no portal aceita no máximo 10 produtos por configuração.
- Se a execução parar no meio, parte do catálogo já existe. Rodar de novo tem de completar só o que falta.
- Se o comando criar o endpoint e o segredo se perder, a API não o devolve de novo. A mensagem precisa dizer isso.
- A produção pode usar uma chave restrita com produtos e preços só em leitura, como sugere o
  `docs/delivery/cowork-infra-prompt.md`. Nesse caso o cadastro pede outra chave, que não vai para a Vercel.
- Em `localhost` o webhook não se aplica: o desenvolvimento usa `pnpm --filter api dev:with-stripe`.
- Fork que não cobra (`simple`) nunca roda o comando e não é afetado.

## Sinais de pronto

- Numa conta de teste vazia, um `kickoff.json` com dois planos mensais resulta em dois planos na página de preços da
  landing, com os itens de cada um, sem abrir o Dashboard.
- A segunda execução informa que não há nada a criar.
- Um pagamento de teste chega ao painel como assinatura ativa pelo webhook criado.
- O botão de gerenciar a assinatura abre o portal com cancelamento e troca de plano, sem configurar nada no Dashboard.

## Perguntas em aberto

Nenhuma.

## Conferência da entrega

Conferida em 2026-12-24, na branch `feat/stripe-catalog-setup`. PR: pendente de merge.

| Item do corte | Onde está |
|---------------|-----------|
| Sem opção, só mostra o plano | `apps/api/scripts/stripe-setup.mjs:301` (só `--apply` escreve) |
| Cria produtos e preços que faltam, com `lookup_key` e itens de `includes` | `apps/api/scripts/stripeSetupAccount.mjs:366`, `apps/api/scripts/stripeSetupPlan.mjs:66` |
| `lookup_key` gravada no `kickoff.json` e preservada pelo formulário | `scripts/kickoff/documents.mjs:283` e `:302`, `scripts/kickoff/server.mjs:155` |
| Webhook na versão de API do core, 11 eventos, segredo uma vez | `apps/api/scripts/stripeSetupAccount.mjs:432`, `packages/payments/account-setup.ts:5` |
| Configuração do portal, usada pelo botão de cobrança | `apps/api/scripts/stripeSetupAccount.mjs:392`, `apps/api/(shared)/lib/portal-configuration.ts:34`, `apps/api/(shared)/lib/billing.ts:389` |
| Rodar de novo não cria nada | `apps/api/scripts/stripeSetupAccount.mjs:108` |
| Chave real exige confirmação | `apps/api/scripts/stripe-setup.mjs:185` |
| Plano avulso ou de valor zero listado como não criado | `apps/api/scripts/stripe-setup.mjs:70` |
| Lista de eventos numa fonte só, citada pelos guias | `apps/api/app/(routes)/webhooks/payments/route.ts:112`, `docs/FORKING.md:543`, `docs/PRE-PRODUCTION.md:752` |

**Placar do QA:** 22 critérios aprovados, 0 reprovados, 4 não verificados.

**Deriva:** além do corte, a API passa a aceitar chave restrita `rk_` e o kickoff fixa as casas decimais das moedas.

**Pendências de infra** (`docs/PRE-PRODUCTION.md`, item 12): rodar o comando numa conta de teste e numa real, gravar
o segredo em `STRIPE_WEBHOOK_SECRET` e conferir numa conta nova o portal, um pagamento e a troca de plano. Nada disso
foi medido contra a Stripe.
