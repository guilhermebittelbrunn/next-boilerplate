# Plano: catálogo da Stripe criado a partir do kickoff

> Spec de origem: [`specs/features/stripe-catalog-setup.md`](../../../../specs/features/stripe-catalog-setup.md)
> (vai para `docs/features/stripe-catalog-setup/spec.md` no `/spec --close`). Problema, evidência e corte de MVP vêm de
> lá. Este plano responde como fazer.
>
> Rodada autônoma, sem perguntas. O que a spec não fechou está na seção 11, com a regra usada e a opção descartada.
> Linhas de código conferidas em 2026-12-24 na branch `feat/stripe-catalog-setup`. Documentação da Stripe lida no mesmo
> dia; os links estão na seção 1.4.

## 1. Contexto

### 1.1 Resumo

`pnpm --filter api stripe-setup` lê os planos do `docs/product/kickoff.json` e compara com a conta Stripe da
`STRIPE_SECRET_KEY`. Sem opção, só mostra o plano. Com `--apply`, cria o que falta: produtos, preços recorrentes, o
endpoint do webhook e uma configuração do portal. O comando nunca altera produto, preço ou webhook existente; a única
atualização é a lista de planos da configuração de portal que ele mesmo criou.

Três mudanças acompanham o comando:

- a lista dos 11 eventos do webhook passa a morar em `packages/payments/account-setup.ts`, e o TypeScript recusa o
  `switch` da rota se os dois divergirem;
- cada plano do `kickoff.json` ganha o campo opcional `lookupKey` (formato versão 4), que o formulário preserva;
- `POST /payments/portal` abre a configuração criada pelo comando, quando existe.

### 1.2 Fora de escopo

O que a spec lista em "Fora do corte". Em particular: mudar preço existente (`admin-plan-prices`), corrigir webhook
existente, apagar ou arquivar, compra avulsa, plano gratuito, dias de teste, recursos (Entitlements), e-mails de cobrança.
O comando não grava em `.env` nem na Vercel.

### 1.3 O que o código diz

| Ponto | Evidência |
|-------|-----------|
| Eventos do webhook | 11 `case` em `apps/api/app/(routes)/webhooks/payments/route.ts:115-221`; o `default` (`:222-226`) registra `webhook-unhandled-event`. Nenhuma lista fora do `switch` |
| Versão da API | `packages/payments/index.ts:5`, `2025-09-30.clover`, igual à do SDK instalado (`stripe@19.1.0`, `cjs/apiVersion.js`) |
| `server-only` | `packages/payments/index.ts:1`: um script Node não consegue importar `getStripe()` |
| Tipos | `WebhookEndpointCreateParams` tem `api_version` com `2025-09-30.clover` e os 11 eventos; `WebhookEndpointUpdateParams` **não** tem `api_version`; `WebhookEndpoint.secret` "only returned at creation"; `ProductCreateParams.marketing_features` até 15 de 80 caracteres; `PriceCreateParams.lookup_key` até 200; `PriceListParams.lookup_keys` até 10 por chamada; `BillingPortal.ConfigurationCreateParams` só exige `features`; `subscription_update.products` até 10 |
| Catálogo | `billing.ts:133-151` lista preços recorrentes ativos; `billing-state.ts:113-141` faz **um card por preço**, com nome e `marketing_features` do produto, e descarta produto arquivado |
| Portal | `billing.ts:380-392` abre a sessão sem `configuration`; único consumidor é `payments/portal/route.ts:41` |
| Schema do kickoff | planos com `additionalProperties: false` (`kickoff.schema.json:184`); a descrição (`:5`) exige versão nova e migração para mudança de campo |
| Migração | `normalizeKickoff` (`documents.mjs:899-937`) copia `plans` sem tocar nos itens e sobe `version` para a atual |
| Salvar | `server.mjs:146-172` normaliza, valida e reescreve o arquivo inteiro com o que veio da página. Campo desconhecido no plano é **recusado** (400 `INVALID_KICKOFF`), não descartado. Campo conhecido que a página não tem **some** |
| Formulário | edita cada plano pelo índice, no próprio objeto (`app.js:236-247`). Renomear, trocar valor, moeda ou intervalo mantém os outros campos. `remove-plan` remove o objeto. Não há reordenar nem duplicar |
| Precedente de aba desatualizada | `resolveAppLayout` (`documents.mjs:888-897`) existe porque uma aba antiga apagava o `appLayout` gravado por outro processo. A `lookupKey` tem o mesmo risco |
| Scripts da API | `.mjs`, `node --env-file-if-exists=.env`, simulação sem `--apply`, argumento desconhecido é erro (`backfill-instants.mjs:21-43`), saída em inglês, opção extra para alvo real (`create-dev-admin --allow-real-project`) |
| URL da API | `NEXT_PUBLIC_API_URL` está nos `.env.example` da `app` e da `web`, não no da `api` |
| CI | `pnpm kickoff:test` não roda no `verify` (pendência 26 do `BACKLOG.md`); hoje 68 testes verdes |

Correções à spec: `route.ts:114-204` é `:115-221`; `PRE-PRODUCTION.md` fala em dez eventos em `:646` e lista os 11 em
`:745-751`. O `apps/api/.env.example:78-85` tem uma quarta lista, com 10 (falta `charge.refunded`).

### 1.4 O que a documentação da Stripe diz

| Fato | Fonte |
|------|-------|
| Mesmo plano em mensal e anual: dois preços de um produto. Opções diferentes na página de preços: produtos diferentes | https://docs.stripe.com/products-prices/how-products-and-prices-work.md |
| Uma configuração de portal não aceita dois preços com o mesmo produto e o mesmo intervalo; aceita no máximo 10 produtos | https://docs.stripe.com/customer-management.md |
| O Dashboard edita só a configuração padrão. As outras, só pela API | https://docs.stripe.com/customer-management/integrate-customer-portal.md |
| `products` da configuração não vem na resposta: precisa de `expand`. `proration_behavior` vale `none` se omitido | https://docs.stripe.com/api/customer_portal/configurations/object.md · https://docs.stripe.com/api/customer_portal/configurations/create.md |
| A lista de preços traz os ativos; os arquivados pedem `active=false` | https://docs.stripe.com/api/prices/list.md |
| Prefixos: `sk_test_`, `sk_live_`, `rk_live_`; `sk_org_` é de organização. Chave com permissões limitadas é `rk_` | https://docs.stripe.com/keys.md |
| Permissões do comando: `product_write`, `plan_write`, `webhook_write`, `customer_portal_write`. Abrir sessão de portal já pede `customer_portal_write`, e escrita inclui leitura | https://docs.stripe.com/keys/permissions-reference.md |
| COP tem duas casas na API da Stripe | https://docs.stripe.com/currencies.md |

**Hipóteses que só uma conta mede**: um preço arquivado conserva a `lookup_key` e ela
continua reservada; conta que nunca salvou o portal no Dashboard não tem configuração `is_default`; a criação da
configuração funciona no modo real sem preencher `business_profile`; endpoint criado pelo Workbench aparece em
`webhook_endpoints.list`.

A do `is_default` é a que mais pesa. Se uma conta nova já listar uma configuração padrão, o comando entende que o portal
foi configurado no Dashboard, não cria a dele e o botão abre a padrão, talvez sem troca de plano. Nada quebra, mas o
quarto sinal de pronto da spec falha. É o primeiro item a medir na conta de teste; se cair, a regra da seção 2.7 precisa de
outro sinal para reconhecer o portal que a pessoa configurou.

### 1.5 Dois defeitos no caminho, corrigidos aqui

1. **A API recusa chave restrita.** `packages/payments/keys.ts:13` exige `sk_`, mas
   `docs/delivery/02-infra-hardening.md:161` e o `cowork-infra-prompt.md` mandam a produção usar `rk_`. Um fork que
   segue o guia derruba o build da API. O comando lê a mesma variável e aceita `rk_`; os dois precisam concordar.
2. **Preço em COP cem vezes menor.** `currencyDigits` (`documents.mjs:50-59`) pergunta as casas decimais ao `Intl`. No
   Node 22 COP tem 2; no Node 24, 0 (medido). Num navegador com os dados novos, COP 50.000 seria gravado como `50000`, que
   a Stripe lê como COP 500,00. Até hoje a pessoa digitava o valor no Dashboard; com o comando, o erro viraria preço
   real. Das 12 moedas do formulário, só CLP não tem casas na Stripe.

`packages/shared/utils/helpers/formatPlanPrice.ts:28-46` tem o mesmo problema na exibição de COP. Fica fora: afeta
`app` e `web`, não o que o comando grava. Vai para o backlog.

## 2. Comportamento do comando

### 2.1 Uso

```
pnpm --filter api stripe-setup [--api-url=https://api.example.com] [--apply] [--allow-live-mode]
```

| Opção | Efeito |
|-------|--------|
| nenhuma | Simulação. Só `GET` na Stripe; `kickoff.json` intacto |
| `--apply` | Cria o que falta |
| `--allow-live-mode` | Obrigatória junto de `--apply` com chave de modo real. Com chave de teste é erro: a pessoa acha que está no modo real e não está |
| `--api-url=` | URL pública da API, base de `<url>/webhooks/payments`. Sem ela o webhook não é criado |

Chave: `STRIPE_SECRET_KEY`, do `apps/api/.env` ou do ambiente do terminal, que vence o arquivo. `sk_test_`/`rk_test_`
é teste, `sk_live_`/`rk_live_` é real, qualquer outra coisa é erro sem chamar a Stripe. O valor nunca é impresso.

O arquivo é `docs/product/kickoff.json`, ou o da pasta em `KICKOFF_PRODUCT_DIR`, como em `server.mjs:29-31`.

### 2.2 Ordem das checagens, antes de qualquer escrita

| # | Situação | Saída | Código |
|---|----------|-------|--------|
| 1 | Argumento desconhecido; `--api-url` que não é URL, tem query ou não é `https` (localhost é o caso da seção 2.6) | erro e uso | 1 |
| 2 | Sem `kickoff.json` | diz para rodar `pnpm kickoff` | 1 |
| 3 | JSON quebrado ou fora do schema | cada campo com o caminho, como o `kickoff:render` | 1 |
| 4 | `product.mode: "simple"` | "this product does not charge", sem chamar a Stripe | 0 |
| 5 | Nenhum plano recorrente pago | lista cada plano como não criado; sem chamar a Stripe, sem criar webhook ou portal | 0 |
| 6 | Chave ausente, com prefixo desconhecido, ou modo incompatível com as opções | erro | 1 |
| 7 | Problema nos planos (abaixo) | lista **todos**, não só o primeiro | 1 |
| 8 | Portal com mais de 10 produtos, quando o comando for criar ou atualizar a configuração | erro | 1 |

Problemas nos planos (só recorrentes pagos): nome vazio; dois com o mesmo nome, moeda e intervalo; `lookupKey` repetida;
mais de 15 itens em `includes`; item com mais de 80 caracteres. A mensagem traz o caminho
(`monetization.plans.1.includes.3: 94 characters, Stripe accepts 80`). Itens não são cortados.

`one_time` e valor zero aparecem como não criados, com o motivo, e não recebem `lookupKey`.
`monetization.models` não entra em decisão nenhuma: o schema o descreve como dado de planejamento.

### 2.3 A `lookupKey`

- **Campo:** `monetization.plans[].lookupKey`, opcional, `^[A-Za-z0-9_.:-]+$`, até 200 caracteres. O padrão aceita
  maiúscula e ponto para que um fork com catálogo pronto escreva à mão a chave que já usa.
- **Valor:** `<slug do nome>_<moeda minúscula>_<intervalo>`, ex.: `pro_brl_month`. O slug é o `slugify` do
  `documents.mjs`. Nome sem caractere latino vira `plan`: `プロ` em USD mensal fica `plan_usd_month`.
- **Colisão:** chave já usada por outro plano do arquivo ganha `_2`, `_3`. Acontece com nomes não latinos e quando um
  plano foi renomeado e outro nasceu com o nome antigo.
- **Tamanho:** nome tem até 80 caracteres e o slug não cresce, então o pior caso fica perto de 95. Sem corte.
- **Quando nasce:** no `--apply`, gravada **antes** da primeira escrita na Stripe. A simulação mostra a chave que seria
  gravada.
- **Chave derivada que já existe na conta:** é o mesmo plano. O comando adota e relata diferenças.

O campo pede versão 4 do formato, pela regra do próprio schema. Não há transformação: v3 (ou anterior) abre como v4 sem
`lookupKey`. Ferramenta antiga recusa arquivo v4, que é o objetivo da versão.

**No formulário:**

| Ação | Resultado |
|------|-----------|
| Salvar, renomear, trocar valor, moeda ou intervalo, reordenar à mão no arquivo | a chave fica |
| Remover um plano | a chave sai junto; nada muda na Stripe, e o comando passa a relatar o produto como fora do arquivo |
| Remover e recriar com o mesmo nome, moeda e intervalo antes de salvar | recebe a chave de volta (seria derivada igual) |
| Copiar o bloco no arquivo com a chave | o comando recusa a chave repetida |
| Salvar numa aba aberta antes do comando, ou com rascunho antigo | `restoreLookupKeys` devolve a chave pelo trio nome, moeda e intervalo |

`restoreLookupKeys(plans, savedPlans)` roda no servidor a cada gravação e, na página, ao carregar um rascunho e quando a
janela volta ao foco. Sem o foco, abrir a aba, rodar o comando no terminal, voltar, renomear e salvar perderia a chave.
**Limite aceito:** se a pessoa renomeou sem salvar, rodou o comando e só depois salvou, o trio não bate e a chave se
perde. A simulação mostra o produto órfão com a chave dele (seção 2.5) e a pessoa a recoloca no arquivo.

### 2.4 Produtos e preços

Um preço por plano. Planos com o mesmo nome, moeda **e** os mesmos `includes` dividem o produto (mensal e anual). Se os
itens diferem ("2 meses grátis" só no anual), cada um tem o seu produto, porque o card lê os itens do produto. Moeda
diferente também separa: o portal não aceita dois preços mensais do mesmo produto.

Produto usado por um plano sem preço, nesta ordem:

1. o do preço de outro plano do grupo, se estiver ativo e nenhum plano do arquivo já ocupar aquele intervalo nele;
2. produto ativo com `metadata.kickoff_plan` igual à chave de um plano do grupo (o caso de parar entre criar o produto e
   o preço);
3. produto novo, com `metadata.kickoff_plan` igual à chave do primeiro plano do grupo.

| Estado do preço com a `lookup_key` | O que o comando diz | Cria? |
|------------------------------------|---------------------|-------|
| não existe | a criar | sim |
| ativo e igual | existe | não |
| ativo, com valor, moeda, intervalo, nome do produto ou itens diferentes | cada campo com o valor da Stripe e o do arquivo | não |
| preço arquivado, ou produto arquivado | arquivado: não aparece na landing; reative no Dashboard ou, para um plano novo, apague a `lookupKey` e mude o nome | não |

Diferença e arquivado não param o comando. Os outros planos seguem.

Preços são procurados com `lookup_keys` em blocos de 10, uma vez com `active: true` e outra com `active: false`.

### 2.5 Produtos fora do arquivo e catálogo feito à mão

Produto ativo com `metadata.kickoff_plan` cuja chave não está no arquivo, e que não é o produto de nenhum plano, sai na
lista "not in kickoff.json", com nome e chave. O comando só relata.

Quando for criar um produto e já existir outro ativo com o mesmo nome e sem o nosso metadado, a linha do plano avisa:
`a product named "Pro" already exists (prod_...)`. É o caso do fork que montou o catálogo à mão (seção 13). O aviso não
impede o `--apply`.

### 2.6 Webhook

A identidade é a URL, não um metadado: dois endpoints na mesma URL entregam cada evento duas vezes, seja quem for que os
criou.

- URL igual (sem barra final) já cadastrada: diz `status`, eventos que faltam (`*` cobre todos) e versão, se for outra
  ou nula. Se a versão difere, avisa que ela só muda criando outro endpoint: a API de atualização não
  tem o campo.
- Não cadastrada, com `--apply`: cria com `api_version` do core e os 11 eventos, e imprime o segredo na linha seguinte à
  resposta, antes de qualquer outra chamada. A mensagem diz que a Stripe não o devolve de novo pela API, que ele vai em
  `STRIPE_WEBHOOK_SECRET` da `apps/api`, e que o Dashboard ainda permite revelá-lo.
- Sem `--api-url`: relata os endpoints da conta cujo caminho termina em `/webhooks/payments`. Se não houver, o resumo
  termina com um aviso: sem webhook, pagamento não libera acesso.
- `localhost`, `127.0.0.1` ou `[::1]`: catálogo e portal seguem; o webhook sai como não aplicável, com
  `pnpm --filter api dev:with-stripe`. `http` só é aceito nesse caso.

### 2.7 Portal

| Estado da conta | O que o comando faz |
|-----------------|---------------------|
| Há configuração ativa com `metadata.kickoff_portal` | confere os planos; com `--apply`, atualiza só `products` se faltar preço |
| Não há a nossa, mas há uma `is_default` ativa | não cria: o portal foi configurado no Dashboard. Avisa para acrescentar os planos lá |
| Nenhuma | cria |

Configuração criada:

| Recurso | Valor |
|---------|-------|
| `subscription_cancel` | ligado, `mode: "at_period_end"` |
| `subscription_update` | ligado, `default_allowed_updates: ["price"]`, `proration_behavior: "create_prorations"`, `products` com os planos |
| `payment_method_update`, `invoice_history` | ligados |
| `customer_update` | ligado, só `email` |

Com `none`, padrão da API, quem troca para um plano mais caro usa o novo sem pagar a diferença até a renovação. Por isso
o valor é explícito.

Na atualização, os produtos do kickoff recebem a lista atual dos preços deles e os demais produtos da configuração ficam
como estão. Preço arquivado sai da lista. Entram os preços ativos, iguais ou diferentes do arquivo.

**Como o botão acha a configuração.** `findPortalConfigurationId(stripe)` pede as configurações ativas e procura a que
tem o metadado. O resultado, inclusive "nenhuma", fica uma hora na memória do processo, como o catálogo
(`plan-catalog-cache.ts`). Custo: um `GET` a mais por processo por hora, no primeiro clique. Se a consulta falha, a sessão
abre sem `configuration`, como hoje, e a falha não fica guardada. Se a criação da sessão falha, o cache é descartado:
o próximo clique relê.

Sem configuração nossa, `sessions.create` recebe os mesmos parâmetros de hoje. Um fork com portal do Dashboard não muda.
Para voltar ao portal do Dashboard depois de usar o comando, desativa-se a configuração pela Stripe CLI (o Dashboard não a
edita); o `docs/PAYMENTS.md` ganha o comando.

### 2.8 Ordem das escritas e retomada

```
kickoff.json (chaves) → por grupo: produto → preços → webhook (imprime o segredo) → portal
```

| Parou em | Na próxima execução |
|----------|---------------------|
| depois do arquivo | as chaves já estão lá; cria tudo |
| entre produto e preço | acha o produto pelo metadado e cria o preço |
| entre dois planos | cria só os que faltam |
| depois do webhook | encontra pela URL; o segredo já foi impresso |
| antes do portal | cria o portal |

O webhook vem antes do portal porque é a falta mais cara. O arquivo só é regravado quando há chave nova, com o mesmo
formato do servidor (`JSON.stringify(..., null, 4)` e quebra final). Os `.md` de `docs/product/` não mudam: a chave não
aparece neles.

Sem chave de idempotência própria. O SDK já reenvia com a mesma chave em falha de rede; uma chave fixa por plano
devolveria, por 24 h, um objeto que a pessoa pode ter apagado.

Falha da Stripe: `type`, `code` e `message` numa linha, a instrução de rodar de novo, saída 1. Erro de permissão cita as
quatro permissões da seção 1.4.

### 2.9 Saída

Em inglês, como os outros scripts da pasta. Valores com `formatPrice`, para um erro de casa decimal saltar aos olhos.

```
Dry run against Stripe TEST mode. Nothing will be written.

Plans
  + pro_brl_month       Pro, 4990 BRL (R$ 49,90) per month        create (new product)
  + pro_brl_year        Pro, 49900 BRL (R$ 499,00) per year       create (same product as pro_brl_month)
  ~ team_brl_month      Team                                      differs: unit_amount 9990 in Stripe, 8990 in kickoff.json
  - Lifetime                                                      not created: one-time purchase
Webhook
  + https://api.example.com/webhooks/payments                     create (11 events, API 2025-09-30.clover)
Customer portal
  + configuration with 2 products                                 create

Run again with --apply to create what is marked with +.
```

Sem nada a criar, a última linha é `Nothing to create.`.

## 3. Dados

Firestore: N/A. O dado novo é `lookupKey` no `kickoff.json` e três metadados na Stripe: `kickoff_plan` em produto e preço,
`kickoff_portal` na configuração do portal.

## 4. Contrato `@repo/sdk`, app, web e i18n

Nenhum impacto. `POST /payments/portal` mantém corpo, resposta e códigos de erro. A landing e a aba leem o catálogo como
hoje. Nenhuma chave de tradução e nenhum `apiErrors` novo: o comando fala no terminal, e o formulário do kickoff não
mostra a chave.

## 5. Autorização e segurança

- O comando roda na máquina de quem tem a chave. Nenhuma rota nova.
- O segredo do webhook sai só no terminal. Não vai para arquivo, log da API nem artefato deste fluxo.
- A chave de produção pode ser uma `rk_` que só lê o catálogo. O cadastro usa outra, passada no terminal, que não vai
  para a Vercel.
- Impersonação: a rota do portal continua recusando antes de qualquer chamada à Stripe.

## 6. Convivência com `admin-plan-prices`

As duas usam a `lookup_key` como identidade do plano. Lá, mudar o valor cria um preço novo com `transfer_lookup_key` e
arquiva o antigo. Então:

- o comando encontra o preço novo pela chave e relata a diferença de valor em relação ao arquivo; não recria;
- a configuração do portal ainda cita o preço arquivado. Rodar o comando com `--apply` a atualiza. **Quem planejar
  `admin-plan-prices` precisa decidir se a rota atualiza a configuração na mesma operação**; o metadado
  `PORTAL_CONFIGURATION_METADATA_KEY` está em `@repo/payments/account-setup` para isso.

## 7. Blueprint

### 7.1 `packages/payments/account-setup.ts` (novo)

Sem import em tempo de execução, para o script ler o arquivo direto.

```ts
import type { Stripe } from "stripe";

export const STRIPE_WEBHOOK_PATH = "/webhooks/payments";

export const STRIPE_WEBHOOK_EVENTS = [
    "checkout.session.completed",
    "checkout.session.async_payment_succeeded",
    "checkout.session.async_payment_failed",
    "charge.refunded",
    "customer.subscription.created",
    "customer.subscription.updated",
    "customer.subscription.deleted",
    "invoice.paid",
    "invoice.payment_failed",
    "mandate.updated",
    "entitlements.active_entitlement_summary.updated",
] as const satisfies readonly Stripe.WebhookEndpointCreateParams.EnabledEvent[];

export type StripeWebhookEvent = (typeof STRIPE_WEBHOOK_EVENTS)[number];

export const PORTAL_CONFIGURATION_METADATA_KEY = "kickoff_portal";
```

### 7.2 `packages/payments/client.ts` (novo) e `index.ts`

```ts
import Stripe from "stripe";

export const STRIPE_API_VERSION = "2025-09-30.clover";

export const createStripeClient = (secretKey: string): Stripe =>
    new Stripe(secretKey, { apiVersion: STRIPE_API_VERSION });
```

`index.ts:1-24` mantém o `server-only`, perde a constante e usa `client ??= createStripeClient(secretKey)`. O script importa
`@repo/payments/client.ts`, então a versão continua num lugar só e a `apps/api` não ganha dependência.

`keys.ts:13` passa a `z.string().regex(/^(sk|rk)_/).optional()`, com a regex numa constante, e o comentário do arquivo
continua valendo (`pk_` segue recusada).

### 7.3 `webhooks/payments/route.ts`

```ts
type HandledEvent = Extract<Stripe.Event, { type: StripeWebhookEvent }>;

const isHandledEvent = (event: Stripe.Event): event is HandledEvent =>
    (STRIPE_WEBHOOK_EVENTS as readonly string[]).includes(event.type);
```

`dispatch` começa com `if (!isHandledEvent(event)) { logEvent(..."webhook-unhandled-event"...); return; }`. O `switch` fica
igual, e o `default` vira `const unhandled: never = event; return unhandled;`. Importe de
`@repo/payments/account-setup`, não de `@repo/payments`: os testes da rota fazem mock do segundo.

Provado com `tsc` contra os tipos instalados: evento da lista sem `case` dá TS2322; `case` fora da lista dá TS2678. O
gate é o `typecheck`, que já roda no CI. Não precisa de teste de contagem.

### 7.4 `scripts/kickoff/`

`documents.mjs`:

```js
export const KICKOFF_VERSION = 4;

export const currencyDigits = (currency) => (currency === "CLP" ? 0 : 2);

export const isCatalogPlan = ({ interval, unitAmount }) =>
    interval !== "one_time" && unitAmount > 0;

export const assignLookupKeys = (plans) => {
    const taken = new Set(plans.map((plan) => plan.lookupKey).filter(Boolean));
    return plans.map((plan) => {
        if (plan.lookupKey || !isCatalogPlan(plan)) {
            return plan;
        }
        const base = `${slugify(plan.name) || "plan"}_${plan.currency.toLowerCase()}_${plan.interval}`;
        let lookupKey = base;
        for (let suffix = 2; taken.has(lookupKey); suffix += 1) {
            lookupKey = `${base}_${suffix}`;
        }
        taken.add(lookupKey);
        return { ...plan, lookupKey };
    });
};
```

`restoreLookupKeys(plans, savedPlans)`: separa os planos salvos cuja chave não está em `plans`; para cada plano sem
chave, usa e consome o primeiro com o mesmo nome, moeda e intervalo. `plans` ainda não foi validado nesse ponto do
salvar, então um item que não é objeto passa intacto. Sem import do Node: o módulo roda no navegador.

O comentário de `currencyDigits` sobre `Intl` sai. Entra um curto: o `Intl` muda as casas de COP entre versões e a
Stripe cobra com duas.

| Arquivo | Mudança |
|---------|---------|
| `kickoff.schema.json:3,17` | `kickoff:4`, `const: 4` |
| `kickoff.schema.json:192-225` | propriedade `lookupKey` (fora do `required`), com descrição: identifica o preço na Stripe, gravada pelo `stripe-setup`, não mude à mão depois de aplicar |
| `kickoff.schema.json:273-312` | exemplo em v4, com `lookupKey: "pro_brl_month"` |
| `server.mjs:135-155` | `readSavedAppLayout` vira `readSavedKickoff` (arquivo inteiro normalizado, vazio em erro); `saveKickoff` usa dele o `appLayout` e os planos de `restoreLookupKeys` |
| `public/app.js:1073-1092` | `load` passa os planos do rascunho por `restoreLookupKeys` |
| `public/app.js:1427-1469` | no `focus` da janela: `GET /api/kickoff`, `restoreLookupKeys` nos planos do estado. Falha é ignorada. Não redesenha nem marca como alterado |

### 7.5 `apps/api/scripts/`

`package.json`, depois de `seed`:

```json
"stripe-setup": "node --disable-warning=ExperimentalWarning --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --env-file-if-exists=.env scripts/stripe-setup.mjs"
```

O Node 22.12 do `.nvmrc` só lê `.ts` com a opção; medido também em 22.13 e 24.21, com o pacote ligado por symlink como no
pnpm. Os dois `--disable-warning` tiram avisos que confundiriam a saída.

| Módulo | Conteúdo |
|--------|----------|
| `stripeSetupPlan.mjs` | puro, sem import de fora: `parseArgs`, `stripeModeOf(key)`, `webhookTargetOf(apiUrl)`, `findPlanProblems(plans)`, `groupPlans(plans)` |
| `stripeSetupAccount.mjs` | recebe o cliente: `readAccount`, `buildSetupPlan(plans, account, target)` (puro), `applySetup(stripe, setupPlan, onEvent)` |
| `stripe-setup.mjs` | exporta `runStripeSetup(deps)`, que devolve o código de saída; o bloco `if (process.argv[1] === fileURLToPath(import.meta.url))` liga as dependências reais, como `emulator-tests.mjs:105` |

```js
export async function runStripeSetup({
    argv, env, kickoff /* { read, write } */, connect, webhookEvents,
    webhookPath, apiVersion, portalMetadataKey, print,
}) { /* seção 2.2, readAccount, buildSetupPlan, print, applySetup */ }
```

Os imports de `@repo/payments/*.ts`, de `scripts/kickoff/*.mjs` e a leitura do schema ficam no bloco final, com `await
import(...)`. Assim os testes rodam só com dependências falsas, e o cache do turbo da `apps/api` não passa a depender de
`scripts/kickoff/`, que está fora do workspace. `assignLookupKeys`, `formatPrice` e a validação entram por `deps.kickoff`.

```js
const products = await stripe.products
    .list({ active: true, limit: 100 }).autoPagingToArray({ limit: 1000 });
const prices = await stripe.prices.list({
    lookup_keys: chunk, active, limit: 100, expand: ["data.product"],
});
const configurations = await stripe.billingPortal.configurations.list({
    active: true, limit: 100, expand: ["data.features.subscription_update.products"],
});

await stripe.products.create({
    name, marketing_features: includes.map((item) => ({ name: item })),
    metadata: { kickoff_plan: lookupKey },
});
await stripe.prices.create({
    product, currency: currency.toLowerCase(), unit_amount: unitAmount,
    recurring: { interval }, lookup_key: lookupKey,
    metadata: { kickoff_plan: lookupKey },
});
await stripe.webhookEndpoints.create({
    url, enabled_events: [...webhookEvents], api_version: apiVersion,
});
```

`includes` é usado com `trim` e sem linhas vazias, tanto na criação quanto na comparação. `transfer_lookup_key` nunca é
enviado.

### 7.6 `apps/api/(shared)/lib/portal-configuration.ts` (novo) e `billing.ts`

Mesmo desenho do `plan-catalog-cache.ts`: promessa guardada com validade de uma hora, entrada descartada em falha,
`resetPortalConfigurationCache()`. `findPortalConfigurationId` nunca lança: em falha registra
`portal-configuration-unavailable` e devolve `null`.

```ts
export async function createPortalSession(stripe, customerId, locale) {
    const configuration = await findPortalConfigurationId(stripe);
    try {
        const session = await stripe.billingPortal.sessions.create({
            customer: customerId,
            return_url: billingReturnUrl(locale),
            locale: toStripeLocale(locale),
            ...(configuration ? { configuration } : {}),
        });
        return session.url;
    } catch (error) {
        resetPortalConfigurationCache();
        throw error;
    }
}
```

### 7.7 Documentação

| Arquivo | Mudança |
|---------|---------|
| `docs/FORKING.md:529-535` (§7.2) | começa pelo comando (simular, aplicar no teste, aplicar no real com `--allow-live-mode`); o caminho manual fica como alternativa e a lista de 5 eventos vira link para `packages/payments/account-setup.ts` |
| `docs/FORKING.md:69-71,100` | versão atual 4; v3 é migrada |
| `docs/PRE-PRODUCTION.md:641-648,734-756` (item 12) | o mesmo; sem contagem nem lista de eventos; checklist ganha o comando e o segredo na Vercel; `:759,767` citam `rk_` |
| `docs/PAYMENTS.md` | seção "Cadastro na Stripe pelo kickoff" (chave, agrupamento, retomada, portal e como voltar ao do Dashboard, permissões); tabela de peças; a frase do portal em "Checkout, portal e erros"; `:19` cita `rk_` |
| `docs/SETUP.md:109` | `sk_...` ou `rk_...` |
| `docs/delivery/cowork-infra-prompt.md:114-117` | a chave de cadastro é separada, com as quatro permissões, e não vai para a Vercel; Billing Portal em escrita na chave da API |
| `apps/api/.env.example:78-85` | aponta para o arquivo em vez de repetir a lista |
| `.claude/skills/payments-flow/SKILL.md:24,56-64` | evento novo entra primeiro em `STRIPE_WEBHOOK_EVENTS`; endpoint já criado precisa do evento no Dashboard |
| `.claude/commands/kickoff.md:28` | versão 4; preservar `lookupKey` ao editar `monetization.plans` |

O que o fork precisa saber: a landing guarda o catálogo por até uma hora; com Stripe Tax ligado, confira o comportamento
de imposto do preço, que o comando deixa sem definir.

## 8. Testes

Nenhum pede emulador, app de pé ou conta Stripe. O cliente falso é um objeto em memória no arquivo de teste, com
`autoPagingToArray` onde o código usa, que registra as chamadas de escrita e lança sob comando.

| Arquivo | Nível | Casos |
|---------|-------|-------|
| `packages/payments/__tests__/keys.test.ts` | unitário | aceita `rk_live_`/`rk_test_`; segue recusando `pk_` |
| `packages/payments/__tests__/getStripe.test.ts` | unitário | os atuais continuam verdes (a versão fixada já é coberta) |
| `scripts/kickoff/__tests__/documents.test.mjs` | unitário (`node:test`) | `assignLookupKeys`: formato, acento, nome não latino, sufixo, chave existente preservada após renomear, `one_time` e zero sem chave. `restoreLookupKeys`: aba antiga, remoção proposital, chave não duplicada, item inválido. `currencyDigits`: COP 2, CLP 0 |
| `scripts/kickoff/__tests__/validate.test.mjs` | unitário | aceita e omite `lookupKey`; recusa vazio, espaço e mais de 200; exemplo do schema valida |
| `scripts/kickoff/__tests__/server.test.mjs` | servidor local, padrão da pasta | salvar sem a chave a devolve do disco; renomear com a chave a mantém; v3 vira v4 sem perder campo; `CURRENT_VERSION` 4 |
| `apps/api/__tests__/stripeSetupPlan.test.ts` | unitário | argumentos; prefixos `sk_`/`rk_`/`sk_org_`/`pk_`; URL https, http, com barra, localhost; cada problema, e todos juntos; 15 e 16 itens, 80 e 81 caracteres; agrupamento por nome, moeda e itens |
| `apps/api/__tests__/stripeSetupAccount.test.ts` | cliente falso | tabela da seção 2.4; mais de 10 chaves em blocos; produto reaproveitado pelo metadado; intervalo ocupado não reaproveita; órfão; aviso de produto homônimo; webhook com evento a menos, `*`, versão nula, desativado; portal nosso, do Dashboard, ausente, com plano a mais, com produto alheio preservado, 11 produtos |
| `apps/api/__tests__/stripeSetupCommand.test.ts` | cliente falso, `runStripeSetup` | simulação não escreve em lugar nenhum; `--apply` e de novo resulta em zero escrita; falha em cada ponto da seção 2.8 e retomada sem duplicar; arquivo gravado antes da primeira criação; segredo impresso uma vez e ausente na segunda; chave da Stripe nunca na saída; real sem `--allow-live-mode` não escreve; `simple`, sem plano, sem arquivo e sem chave não conectam |
| `apps/api/__tests__/portalConfiguration.test.ts` | unitário | acha pelo metadado; ignora as outras; guarda acerto e ausência; expira; falha não fica guardada |
| `apps/api/__tests__/paymentsPortalRoute.test.ts` | rota com mock | com configuração, a sessão a recebe; sem, os parâmetros atuais exatos; consulta falhando, 200 sem `configuration`; sessão falhando, 503 e releitura no clique seguinte. O mock de `:112` ganha `configurations.list` e o `beforeEach` limpa o cache |
| `apps/api/__tests__/paymentsWebhookRoute.test.ts` | rota com mock | os atuais continuam verdes, inclusive os dois de evento não tratado (`:417`, `:475`) |

`pnpm kickoff:test` não está no CI. Rode à mão no `/develop`, no `/review` e no `/test`.

## 9. O que o `/test` mede

Sem mudança visual: o formulário do kickoff não ganha elemento. Não sobe `app` nem `web`.

| Medir | Como |
|-------|------|
| Saídas sem rede | `pnpm --filter api stripe-setup` com `KICKOFF_PRODUCT_DIR` temporário: sem arquivo, inválido, `simple`, só avulso, sem chave, `pk_`, real sem a opção. Conferir código de saída e arquivo intacto (`shasum`) |
| Opções do Node | o script no Node do `.nvmrc`: sem aviso experimental, com o import de `@repo/payments/*.ts` funcionando |
| Conversa HTTP | servidor local que imita a Stripe e um cliente `new Stripe(chave falsa, { host, port, protocol: "http" })` passado a `runStripeSetup`, fora do repositório: corpo das criações como a Stripe os recebe, simulação só com `GET`, segunda execução sem `POST` |
| Aba antiga do formulário | `pnpm kickoff` numa pasta temporária, com `agent-browser`: abrir, gravar a chave no arquivo por fora, voltar o foco, renomear, salvar, reler o arquivo. O `app.js` não tem teste automatizado |
| Divergência de eventos | apagar um `case` e depois um item da lista; o `typecheck` tem de falhar nos dois; restaurar |
| Regressão do portal | suíte da rota |

**🔒 Não verificado sem conta de teste da Stripe** (roteiro para o item 12 do `PRE-PRODUCTION.md`):

1. conta vazia, dois planos mensais, `--apply`: dois cards na `/pricing` com os itens; segunda execução com
   `Nothing to create.`;
2. pagamento de teste ativa a assinatura pelo webhook criado;
3. o botão abre o portal com cancelamento, troca de plano, cartão, e-mail e faturas;
4. conta com portal salvo no Dashboard: o comando não cria configuração e o botão abre a padrão;
5. as quatro hipóteses da seção 1.4;
6. chave `rk_test_` com as quatro permissões completa o cadastro.

## 10. Critérios de aceite

# Critérios de Aceite (Checklist)

- [ ] **Simulação não escreve nada**
  Sem opção, o comando mostra o que existe, o que falta e o que difere, incluindo a `lookupKey` que seria gravada. Nenhum
  `POST` sai para a Stripe e o `kickoff.json` fica idêntico byte a byte.

- [ ] **Aplicar cria o catálogo**
  Com `--apply` e a conta vazia, cada plano mensal ou anual pago ganha um preço com `lookup_key`, e os itens de `includes`
  vão para `marketing_features`. Mensal e anual de mesmo nome, moeda e itens dividem o produto; com itens diferentes, cada um
  tem o seu.

- [ ] **A chave nasce uma vez e sobrevive**
  A primeira aplicação grava `lookupKey` no arquivo antes de criar na Stripe. Renomear, trocar valor, moeda ou intervalo e
  salvar pelo formulário não a apaga, e a execução seguinte não cria outro plano.

- [ ] **Aba aberta antes do comando não apaga a chave**
  Salvar uma página carregada antes da aplicação mantém a chave no arquivo. Renomear depois de voltar o foco para a aba
  também mantém. Remover o plano de propósito remove a chave.

- [ ] **Nomes difíceis**
  Nome com acento, sem caractere latino ou igual ao antigo de um plano renomeado gera chave válida e única. Nome vazio, ou
  dois planos com o mesmo nome, moeda e intervalo, é recusado antes de qualquer escrita.

- [ ] **Rodar de novo não duplica**
  A segunda execução com `--apply` responde `Nothing to create.` e não envia `POST`. O segredo do webhook não aparece.

- [ ] **Retomada no meio**
  Falha simulada depois do arquivo, entre produto e preço, entre planos, depois do webhook e antes do portal: a execução
  seguinte cria só o que falta. A saída da que falhou é 1 e diz para rodar de novo.

- [ ] **Preço diferente ou arquivado é só relatado**
  Preço com a chave e valor, moeda ou intervalo diferentes aparece com os dois valores e não é recriado. Preço ou produto
  arquivado aparece como arquivado. Os outros planos seguem.

- [ ] **Webhook criado com os eventos certos**
  Com `--api-url` pública, cria o endpoint em `<url>/webhooks/payments`, versão `2025-09-30.clover`, com os 11 eventos, e
  imprime o segredo uma vez com o destino dele. Barra no fim da URL não cria um segundo endpoint.

- [ ] **Webhook existente é conferido**
  O comando diz quais eventos faltam, se a versão é outra e se está desativado, e não altera nada. Um endpoint com `*` não
  acusa falta. Sem `--api-url`, confere os que terminam em `/webhooks/payments`; em localhost, explica o `dev:with-stripe`.

- [ ] **Portal criado e usado**
  Sem portal na conta, cria a configuração com cancelamento no fim do período, troca entre os planos, cartão, e-mail e
  faturas. `POST /payments/portal` abre a sessão com ela, com uma consulta por processo por hora.

- [ ] **Portal do Dashboard preservado**
  Com configuração padrão na conta e nenhuma do comando, nada é criado e a sessão abre com os mesmos parâmetros de hoje.
  Se a consulta das configurações falha, a sessão também abre assim, com 200.

- [ ] **Plano novo entra no portal**
  Acrescentar um plano e aplicar de novo cria o preço e o inclui na configuração do comando. Produto de fora do kickoff que
  estava nela continua.

- [ ] **Modo real pede confirmação**
  `sk_live_` ou `rk_live_` com `--apply` e sem `--allow-live-mode` sai com 1 sem escrever. A opção com chave de teste também
  é recusada. Prefixo desconhecido, `pk_` e `sk_org_` são recusados sem chamar a Stripe.

- [ ] **Catálogo feito à mão não duplica sem aviso**
  Com um produto ativo de mesmo nome criado no Dashboard, a simulação avisa ao lado do plano que seria criado. Com a
  `lookup_key` do preço existente escrita no `kickoff.json`, o comando o adota e não cria outro.

- [ ] **Avulso e gratuito**
  Plano `one_time` ou de valor zero aparece como não criado, com o motivo, sem chave no arquivo. Só com planos assim, o
  comando termina com 0 sem chamar a Stripe.

- [ ] **Limites antes de escrever**
  Dezesseis itens, item com 81 caracteres ou 11 produtos no portal param a execução com todos os problemas listados.
  Quinze itens de 80 caracteres passam.

- [ ] **Entradas ausentes**
  Sem `kickoff.json`, fora do schema ou sem `STRIPE_SECRET_KEY`: mensagem do que fazer e saída 1. `product.mode: "simple"`:
  saída 0 sem conectar.

- [ ] **Uma fonte para os eventos**
  A lista vive em `packages/payments/account-setup.ts`. Tirar um `case` ou acrescentar um fora da lista quebra o
  `typecheck`. `FORKING.md`, `PRE-PRODUCTION.md` e `.env.example` apontam para ela, sem cópia.

- [ ] **Formato 4 do kickoff**
  Arquivo v1, v2 ou v3 abre e é gravado como v4 sem perder campo. Versão maior é recusada. O schema, o exemplo e os guias
  dizem 4.

- [ ] **Chave restrita e COP**
  A API sobe com `STRIPE_SECRET_KEY` `rk_` e segue recusando `pk_`. COP 50.000 no formulário grava `5000000` em qualquer
  navegador.

- [ ] **Nada sensível na saída**
  A chave da Stripe não aparece em nenhuma mensagem, inclusive em erro de autenticação. O segredo do webhook aparece só na
  criação.

## 11. Perguntas em aberto e decisões

Nenhuma pergunta impede a implementação. Decisões tomadas, com a regra da escada (`policy`, `spec`, `repo_pattern`,
`least_impact`) e se é de produto:

| # | Decisão | Regra | Produto? | Descartado |
|---|---------|-------|----------|------------|
| 1 | Comando `stripe-setup`; opções `--apply`, `--allow-live-mode`, `--api-url=` | `repo_pattern` (`backfill-*`, `create-dev-admin`) | sim, nome visível | `stripe-catalog`: ele também cadastra webhook e portal |
| 2 | Mensal e anual iguais dividem o produto; itens diferentes separam | `spec` (itens no card) e documentação da Stripe | sim | um produto por plano: o recurso teria de ser ligado duas vezes, e esquecer uma nega acesso a quem paga |
| 3 | Troca de plano com `create_prorations`; cancelamento no fim do período | `least_impact` | sim | `none` (upgrade sem pagar a diferença até renovar); `always_invoice` (cobra na hora) |
| 4 | Conta com portal salvo no Dashboard: não cria configuração | `spec` | sim | criar e trocar o botão para ela |
| 5 | Plano novo entra na configuração de portal do comando | `spec` ("troca entre os planos criados") | sim | só relatar: o Dashboard não edita essa configuração |
| 6 | Nome e itens alterados depois da criação são só relatados | `least_impact` | sim | atualizar o produto na Stripe |
| 7 | Campo `lookupKey`, opcional, formato versão 4 | `repo_pattern` (regra do schema) | não | manter v3: ferramenta antiga acusaria campo desconhecido sem explicar |
| 8 | Chave gravada no arquivo antes de criar na Stripe | `least_impact` | não | gravar depois: parar no meio perderia o vínculo |
| 9 | Botão acha a configuração por metadado, com cache de 1 h | `spec` (nenhuma env nova) | não | variável de ambiente: esquecê-la abriria o portal sem troca de plano, em silêncio |
| 10 | Identidade do webhook é a URL | `least_impact` | não | metadado: duplicaria um endpoint criado à mão |
| 11 | Lista em `@repo/payments`, garantida por tipo | `spec` e `policy` (integração fica no pacote) | não | teste que lê o fonte da rota |
| 12 | Saída do comando em inglês | `repo_pattern` | sim | português |
| 13 | Aceitar `rk_` em `keys.ts` | `policy` (defeito no caminho) | não | só registrar |
| 14 | Fixar as casas decimais das 12 moedas no kickoff | `policy` (defeito no caminho) | não | só registrar |

**Para o backlog:** `formatPlanPrice.ts:28-46` com COP; atualização da configuração do portal em `admin-plan-prices`
(seção 6). **Referências não lidas:** nenhuma.

## 12. Ordem de implementação e commits

| # | Commit | Conteúdo |
|---|--------|----------|
| 1 | `fix(payments): accept restricted Stripe keys` | `keys.ts` e teste |
| 2 | `feat(payments): add the account setup constants and client factory` | `account-setup.ts`, `client.ts`, `index.ts` |
| 3 | `refactor(api): type the webhook switch from the shared event list` | `route.ts` |
| 4 | `fix(kickoff): pin currency decimals to the ones Stripe charges` | `documents.mjs` e teste |
| 5 | `feat(kickoff): keep a stable lookup key per plan` | v4, schema, servidor, página, testes |
| 6 | `feat(api): add the stripe-setup command` | três módulos, `package.json`, testes |
| 7 | `feat(api): open the portal with the configuration created by stripe-setup` | `portal-configuration.ts`, `billing.ts`, testes |
| 8 | `docs: point Stripe setup to the command` | seção 7.7 |
| 9 | `docs(features): stripe-catalog-setup` | artefatos |

Gates: `pnpm check`, `pnpm --filter api typecheck`, `pnpm --filter @repo/payments typecheck`, testes dos dois,
`pnpm kickoff:test`.

## 13. Pós-entrega

Nenhuma variável, índice ou regra nova no core. Cada fork que cobra: roda a simulação, aplica no teste com `--api-url`,
copia o segredo para `STRIPE_WEBHOOK_SECRET` da `apps/api`, faz o deploy e repete no modo real. Fork que já cadastrou tudo
à mão não precisa rodar; se rodar com chaves derivadas que não existem na conta, **o comando propõe criar planos ao lado dos
atuais**. Antes de aplicar, ele grava em cada preço do Dashboard uma `lookup_key` e a mesma chave no `kickoff.json`. O
`docs/PAYMENTS.md` diz isso com destaque.

Rollback: reverter os commits. O que foi criado na Stripe fica, e o portal volta à configuração padrão. O `kickoff.json` em
v4 seria recusado pela ferramenta v3: apague `lookupKey` e volte `version` para 3.
