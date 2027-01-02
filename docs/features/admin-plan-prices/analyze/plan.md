# Editar o preço dos planos pelo admin

Spec: `admin-plan-prices` · Branch: `feat/admin-plan-prices` · Modo: `subscription`

Um preço da Stripe não muda de valor. "Alterar o preço", aqui, é criar outro preço no mesmo produto e arquivar o
antigo. São várias chamadas a um provedor externo, sem transação. O erro que custa caro é ficar com dois preços à
venda, ou com nenhum. A seção 5 fixa a ordem das chamadas por isso: siga-a ao pé da letra.

Abreviação usada nos caminhos: `ADMIN` = `apps/app/app/[locale]/(authenticated)/(admin)/admin`.

---

# Etapa 1: análise

## 1. Contexto e corte de MVP

Hoje o catálogo é só leitura (`apps/api/(shared)/lib/billing.ts:145`, `listPlans`). Para mudar um preço, a pessoa entra
no Dashboard da Stripe, cria outro e desativa o antigo à mão. Quem esquece a segunda parte mostra os dois valores na
página de preços.

**Entra:**

- item "Preços" no menu do admin e tela com nome, valor, moeda e intervalo de cada plano;
- mudar o valor num diálogo que explica quem paga o quê;
- troca na Stripe com transferência da `lookup_key`, arquivamento do antigo e limpeza do cache;
- evento de auditoria com plano, valor anterior e valor novo;
- estado "cobrança desligada", bloqueio em impersonação, erros traduzidos, três idiomas.

**Fora:** criar ou apagar plano; mudar o que o plano libera; migrar quem já assina; preço avulso e pacote de créditos;
editar valores por moeda. Com o catálogo regional ligado, a tela só mostra os planos e diz por quê.

## 2. O que muda para cada pessoa

| Quem | Efeito |
|------|--------|
| Admin | Muda o valor no painel. A lista mostra o valor novo na hora |
| Visitante da landing | Vê o valor novo logo na instância da API que fez a troca; nas outras, em até uma hora |
| Quem está com a aba de cobrança aberta | O botão ainda leva o id antigo. O checkout responde 404 `PAYMENTS_PLAN_NOT_FOUND` e a lista se atualiza (seção 7.5) |
| Quem já assina | Continua pagando o valor antigo. Sem correção, perderia o nome do plano na tela (seção 7.4) |

**Quem já assina, conferido no código:** o acesso depende do status e dos recursos do produto, não do preço
(`apps/api/(shared)/lib/plan-access.ts:26-35`); a auditoria de troca de plano só dispara se o preço da *assinatura*
mudar (`subscription-audit.ts:28-37`); o valor exibido vem do snapshot do perfil (`docs/PAYMENTS.md:146-148`). Resumo
da home do admin, ficha do usuário e desistências usam o rótulo gravado por `priceId`, que continua lá.

## 3. O que a Stripe afirma e o que só se mede

**Está na documentação** (lida em 2027-01-01):

| Fato | Página |
|------|--------|
| `currency`, `unit_amount` e `recurring` não mudam. O caminho é criar outro e pôr `active=false` no antigo | `products-prices/manage-prices` |
| Assinaturas no preço arquivado continuam. Payment Links que usam o preço são desativados | idem |
| "The default price must be an active price." | idem |
| `transfer_lookup_key=true` passa a chave para o preço novo na própria criação | `api/prices/create` |
| A chave de idempotência guarda a resposta por pelo menos 24 h, inclusive erro 500. Mesma chave com outro parâmetro dá erro. Parâmetro inválido, chave de API inválida e limite de taxa não ficam guardados | `error-low-level` |
| Depois de um 500, recupere o objeto antes de tentar com outra chave | idem |
| Uma configuração do portal não aceita dois preços do mesmo produto e intervalo, e vai até 10 produtos | `customer-management` |
| ISK e UGX se enviam com duas casas, sempre `00`. Moeda de três casas usa múltiplo de 10 | `currencies` |
| O valor mínimo de cobrança depende da moeda de liquidação da conta | `currencies` |
| Permissões: `plan_write` (preços), `product_write` (produtos), `customer_portal_write` (portal) | referência da API |

**Só se mede com conta de teste** (pendência de infra, seção 12): o erro exato ao arquivar um preço que é
`default_price`; se o `update` parcial do portal preserva `enabled`, `default_allowed_updates` e `proration_behavior`;
o que o portal faz com um preço arquivado; se uma Checkout Session já aberta ainda conclui depois do arquivamento.

O código não depende de nenhuma dessas respostas: troca o padrão antes de arquivar, e trata o portal como acessório.

## 4. Quando um preço pode ser editado

A API decide e devolve `lock`. A tela só exibe. Primeiro caso que bater:

| `lock` | Condição |
|--------|----------|
| `regional_catalog` | `isRegionalCurrencyEnabled()` |
| `multi_currency` | `currency_options` tem alguma chave diferente de `price.currency` |
| `unsupported_billing` | `billing_scheme !== "per_unit"`, `recurring.usage_type !== "licensed"`, `unit_amount === null` (inclui fração de centavo), `custom_unit_amount` ou `transform_quantity` preenchidos |
| `null` | editável |

O `multi_currency` existe porque a API só devolve `currency_options` com `expand`. Um preço multimoeda, com o catálogo
regional desligado, perderia as outras moedas em silêncio. **Sempre expanda `currency_options`** na listagem e na
leitura desta feature, mesmo que `listPlans` não faça isso.

**Copiados para o preço novo:**

| Campo | Observação |
|-------|------------|
| `product`, `currency` | |
| `recurring.interval`, `interval_count`, `usage_type` | mais `recurring.trial_period_days` quando não for nulo |
| `metadata` inteiro | **obrigatório**: o teste grátis mora em `metadata.trial_period_days` do preço (`billing-state.ts`, `trialDaysOf`) e o `stripe-setup` marca o plano em `metadata.kickoff_plan`. Sem a cópia, o plano perde o teste grátis |
| `nickname`, `tax_behavior` | quando não nulos |
| `lookup_key` | quando houver, com `transfer_lookup_key: true` |

O preço novo ganha `metadata.replaces_price = <id do antigo>`, sobrescrevendo o que veio na cópia. É por essa marca que
a API reconhece uma troca interrompida. Nome, recursos e entitlements são do produto e não mudam.

---

# Etapa 2: blueprint

## 5. O algoritmo da troca

Arquivo novo `apps/api/(shared)/lib/plan-price.ts`. A rota cuida de guard, validação e resposta. A lib fala com
a Stripe e recebe da rota uma função `onPriceLive(change)`, que grava a auditoria no passo 5: se ela ficasse para depois
do retorno, uma falha nos passos 6 a 8 deixaria um preço à venda sem registro.

Entrada: `oldId` (o preço que o admin viu) e `unitAmount` (o valor pedido, na menor unidade). O id do preço já
identifica a versão, porque preço é imutável. Não é preciso mandar o valor esperado no corpo.

**Leitura**

1. `prices.retrieve(oldId, { expand: ["product", "currency_options"] })`. Recurso inexistente, preço avulso ou produto
   arquivado: 404 `PAYMENTS_PLAN_NOT_FOUND`. Não use `findRecurringPrice`, que devolve `null` para preço inativo, e
   aqui inativo tem tratamento próprio.
2. `prices.list({ product, active: true, type: "recurring", limit: 100 })`, uma chamada só. Dela saem:
   - **sucessor**: o preço com `metadata.replaces_price === oldId`;
   - **antecessor vivo**: o preço cujo id é `old.metadata.replaces_price`.

**Decisão**, nesta ordem:

| Situação | Resultado |
|----------|-----------|
| Antigo inativo, sucessor ativo com o valor pedido | 200: a troca já terminou. Limpa o cache e devolve o sucessor |
| Antigo inativo, qualquer outro caso | 409 `PAYMENTS_PLAN_PRICE_CHANGED` |
| Antecessor vivo | 409 `PAYMENTS_PLAN_PRICE_CHANGED`: antes é preciso concluir a troca anterior |
| Sucessor ativo com o valor pedido | retoma do passo 5 |
| Sucessor ativo com outro valor | 409 `PAYMENTS_PLAN_PRICE_CHANGED` |
| `lock` não nulo | 409 `PAYMENTS_PLAN_PRICE_NOT_EDITABLE` |
| Valor igual ao atual ou inválido para a moeda (seção 6) | 400 `PAYMENTS_PLAN_PRICE_AMOUNT_INVALID` |
| Nenhum dos anteriores | cria |

**Escrita**

3. `prices.create(...)` com `idempotencyKey: "plan-price-" + oldId`. **O valor não entra na chave, de propósito.** Dois
   cliques caem no mesmo preço. Dois admins com valores diferentes ao mesmo tempo: o segundo recebe
   `StripeIdempotencyError`, em vez de criar um terceiro preço. Nesse erro, repita a listagem do passo 2: com sucessor,
   409 `PAYMENTS_PLAN_PRICE_CHANGED`; sem, 503 `PAYMENTS_PROVIDER_UNAVAILABLE`.
4. Releia o preço criado com `prices.retrieve`. Uma resposta repetida pela chave traz o corpo da primeira execução, que
   pode estar velho. Se não estiver `active`, pare com 409 `PAYMENTS_PLAN_PRICE_CHANGED`. **Nunca arquive o antigo sem
   ter lido o novo como ativo**: é isso que impede o plano de ficar sem preço.
5. O valor novo está à venda. Grave a auditoria com `recordAuditEventOnce` e chame `resetPlanCatalogCache()`.
6. Se `product.default_price` for o antigo: `products.update(productId, { default_price: newId })`. Compare como string
   ou objeto.
7. Portal (abaixo). Não lança.
8. `prices.update(oldId, { active: false })`. É **sempre a última escrita na Stripe**: enquanto o antigo estiver ativo,
   a tela sabe que a troca ficou pela metade e pode refazer os passos 5 a 8, todos repetíveis.
9. `resetPlanCatalogCache()` de novo, porque outra visita pode ter guardado a lista com os dois preços.

Falha nos passos 6 ou 8: 503 `PAYMENTS_PLAN_PRICE_INCOMPLETE`, ou `PAYMENTS_PROVIDER_PERMISSION_DENIED` se for de
permissão. O antigo continua ativo, a lista mostra "troca incompleta" e o admin conclui por ali.

**Portal.** `billingPortal.configurations.list({ active: true, limit: 100, expand:
["data.features.subscription_update.products"] })`, como em `apps/api/scripts/stripeSetupAccount.mjs:42`.

| Caso | Retorno |
|------|---------|
| Configuração própria (metadata `PORTAL_CONFIGURATION_METADATA_KEY`) lista o antigo | Troca o id no mesmo item, sem duplicar, e manda `{ features: { subscription_update: { products } } }` com **todos** os itens. Devolve `"updated"` |
| Não há configuração própria e a padrão (`is_default`) lista o antigo | `"manual"`: a configuração do Dashboard não é nossa para alterar |
| Nenhuma lista o antigo | `"unchanged"` |
| A chamada falha | `"manual"`, com log |

Monte cada item como `toPortalProduct` (`stripeSetupAccount.mjs:260`), que preserva `adjustable_quantity`. Não importe
o script: reescreva em TypeScript. O cache de `portal-configuration.ts` guarda só o id, que não muda.

**Erros da Stripe.** Decida por `error.type` e `error.code`, nunca pela mensagem:

| Erro | Resposta |
|------|----------|
| `StripePermissionError`, `StripeAuthenticationError` | 503 `PAYMENTS_PROVIDER_PERMISSION_DENIED` |
| `code: "resource_missing"` no passo 1 | 404 `PAYMENTS_PLAN_NOT_FOUND` |
| `code` `amount_too_small` ou `amount_too_large`, ou `param: "unit_amount"` | 400 `PAYMENTS_PLAN_PRICE_AMOUNT_INVALID` |
| Falha nos passos 6 ou 8 | 503 `PAYMENTS_PLAN_PRICE_INCOMPLETE` |
| O resto | 503 `PAYMENTS_PROVIDER_UNAVAILABLE` |

Log: `logEvent("payments", "plan-price-update-failed", { requestId, step, type })`. Sem mensagem da Stripe.

O SDK já repete 409 e 5xx até duas vezes (`maxNetworkRetries` padrão 2). Não acrescente outra repetição.

## 6. Valor e moeda

O `unit_amount` é inteiro na menor unidade. `formatPlanPrice.ts:25` tira as casas decimais do `Intl`, e o `Intl`
discorda da Stripe:

| Moeda | Stripe | `Intl` |
|-------|--------|--------|
| COP | 2 casas | 2 no Node 22; 0 em navegadores mais novos |
| ISK, UGX | 2 casas, centavos sempre `00` | 0 |

Hoje isso é erro de exibição. Com um formulário que grava, viraria preço cobrado 100 vezes errado. Corrija na fonte.

`packages/shared/utils/helpers/currencyMinorUnit.ts` (novo):

```ts
export type CurrencyMinorUnit = { decimals: 0 | 2 | 3; step: number };
export function currencyMinorUnit(currency: string): CurrencyMinorUnit;
export const PLAN_PRICE_MAX = 99_999_999;
export function isChargeableAmount(unitAmount: number, currency: string): boolean;
/** Texto digitado no idioma da tela para a menor unidade; null se for ambíguo ou inválido. */
export function parseMajorAmount(text: string, currency: string, locale: string): number | null;
```

- Zero casas: BIF CLP DJF GNF JPY KMF KRW MGA PYG RWF VND VUV XAF XOF XPF. Três casas, `step: 10`: BHD JOD KWD OMR TND.
  ISK e UGX: duas casas, `step: 100`. As outras: duas casas, `step: 1`. As duas primeiras listas **não foram
  confirmadas**: `docs.stripe.com/currencies` monta a lista por componente, e duas leituras da página vieram sem ela
  (ISK e UGX vieram e conferem). Se você também não conseguir lê-la, use as listas acima e registre no handoff que
  continuam sem confirmação.
- `scripts/kickoff/documents.mjs:48` (`currencyDigits`) já trata COP com duas casas e CLP com zero, igual a esta regra.
  Não o altere.
- `isChargeableAmount`: inteiro, de 1 a `PLAN_PRICE_MAX`, múltiplo de `step`.
- `parseMajorAmount`: `pt-br` e `es` usam vírgula decimal e ponto de milhar; `en`, o contrário. Milhar só vale em grupos
  de três. Assim "49.90" em português devolve `null`, e não 4990. Monte o inteiro por texto (`padEnd` na parte
  decimal), sem multiplicar ponto flutuante.
- `formatPlanPrice` e `toMajorUnits` passam a dividir por `currencyMinorUnit`. Moeda que o `Intl` recusa continua
  devolvendo `null`. Se sobrar parte fracionária e o `Intl` usar menos casas, formate com as casas da regra, para não
  arredondar o valor exibido.

A API usa `isChargeableAmount`; o formulário usa as duas. O mínimo da Stripe não é conferido, porque depende da conta.

## 7. Arquivos, na ordem de implementação

### 7.1 `packages/shared` e `packages/sdk`

- `packages/shared`: seção 6, mais os testes.
- `packages/sdk/src/types/payments/payments.ts`:

```ts
export type PlanPriceLock =
    | "regional_catalog"
    | "multi_currency"
    | "unsupported_billing";

export type PlanPriceDTO = Pick<
    PlanDTO,
    | "priceId" | "productId" | "name" | "unitAmount"
    | "currency" | "interval" | "intervalCount"
> & {
    lock: PlanPriceLock | null;
    /** Valor do preço que já substitui este, quando a troca parou antes de arquivar o antigo. */
    pendingUnitAmount: number | null;
};

export type PlanPricesDTO = { enabled: boolean; plans: PlanPriceDTO[] };
export type UpdatePlanPriceRequest = { unitAmount: number };
export type PlanPricePortal = "updated" | "unchanged" | "manual";
export type UpdatedPlanPriceDTO = { plan: PlanPriceDTO; portal: PlanPricePortal };
```

- `packages/sdk/src/actions/payments/action.ts`: `listPlanPrices(): Promise<PlanPricesDTO>` e
  `updatePlanPrice(priceId: string, body: UpdatePlanPriceRequest): Promise<UpdatedPlanPriceDTO>`, com
  `encodeURIComponent` no id. `client/index.ts` não muda: `PaymentsActions` já está registrada.
- `packages/sdk/src/types/audit/audit.ts`: `AuditAction.PLAN_PRICE_UPDATE = "plan.price.update"`,
  `AuditTargetType.PLAN = "plan"` e um campo opcional no `AuditEventDTO`:

```ts
export type AuditPriceChange = {
    currency: string;
    from: number;
    to: number;
    interval: PlanDTO["interval"];
    intervalCount: number;
};
// em AuditEventDTO
priceChange?: AuditPriceChange;
```

`changedFields` é documentado como "Field names only, never the values that changed" e continua assim, com
`["unitAmount"]`. O campo é opcional para não quebrar fixture nem evento já gravado.

### 7.2 `apps/api`

| Arquivo | Mudança |
|---------|---------|
| `(shared)/lib/plan-price.ts` | novo: `listPlanPrices(stripe)`, `planPriceLockOf(price)` e a troca da seção 5 |
| `(shared)/validation/payments.schema.ts` | `updatePlanPriceSchema` (`unitAmount` inteiro positivo, `strict`), `parseUpdatePlanPrice` e a regra do id, com o mesmo `startsWith("price_").max(255)` do checkout |
| `app/(routes)/payments/plan-prices/route.ts` | novo `GET` |
| `app/(routes)/payments/plan-prices/[id]/route.ts` | novo `PUT` |
| `(shared)/lib/audit-recorder.ts` | `priceChange?` em `AuditEventInput` e em `buildAuditEvent`, só quando existir (o Firestore recusa `undefined`) |
| `(shared)/mappers/audit-event.mapper.ts` | `priceChange` em `toDTO`, conferindo os tipos (malformado some), **e** na lista de chaves do `toPersistence`. Fora dessa lista, o campo some em silêncio |
| `(shared)/lib/audit-level.ts` | `PLAN_PRICE_UPDATE: SENSITIVE` (o typecheck cobra) |
| `(shared)/lib/plan-catalog-cache.ts` | o comentário "Test seam" deixa de valer |

`GET /payments/plan-prices`, `requireAdminApi`. Sem `getStripe()` ou com `isSellingEnabled()` falso: 200
`{ enabled: false, plans: [] }`. Lê a Stripe **sem cache**, com `toPlanDTO` para descartar o que não é plano, e ordena
por valor. Se o antigo e o sucessor estão ativos, devolve só a linha do antigo, com `pendingUnitAmount`.

```json
{ "data": { "enabled": true, "plans": [
  { "priceId": "price_A", "productId": "prod_1", "name": "Pro", "unitAmount": 4990, "currency": "brl",
    "interval": "month", "intervalCount": 1, "lock": null, "pendingUnitAmount": null } ] } }
```

`PUT /payments/plan-prices/:id`, `requireAdminApi<RouteIdParamsContext>`. Ordem: cobrança ligada, id, corpo, troca.
Corpo `{ "unitAmount": 5990 }`; resposta `{ "data": { "plan": { ... }, "portal": "updated" } }`.

| `error.code` | Status | Novo |
|--------------|--------|------|
| `AUTH_INVALID_TOKEN` / `ADMIN_FORBIDDEN` / `AUTH_REQUEST_IMPERSONATION_READ_ONLY` | 401 / 403 / 403 | não, são do guard |
| `PAYMENTS_NOT_CONFIGURED` | 503 | não |
| `VALIDATION_FAILED` | 400 | não |
| `PAYMENTS_PLAN_NOT_FOUND` | 404 | não |
| `PAYMENTS_PROVIDER_UNAVAILABLE` | 503 | não |
| `PAYMENTS_PLAN_PRICE_AMOUNT_INVALID` | 400 | sim |
| `PAYMENTS_PLAN_PRICE_NOT_EDITABLE` | 409 | sim |
| `PAYMENTS_PLAN_PRICE_CHANGED` | 409 | sim |
| `PAYMENTS_PLAN_PRICE_INCOMPLETE` | 503 | sim |
| `PAYMENTS_PROVIDER_PERMISSION_DENIED` | 503 | sim |

Auditoria, com o ator lido como em `feature-flags/[id]/route.ts`:

```ts
recordAuditEventOnce(`plan-price_${newPriceId}`, {
    action: AuditAction.PLAN_PRICE_UPDATE,
    targetType: AuditTargetType.PLAN,
    targetUserId: null,
    targetLabel: planName,
    changedFields: ["unitAmount"],
    priceChange: { currency, from, to, interval, intervalCount },
    // actorUserId, actorUid, actorLabel, requestId
});
```

Sem reautenticação: nenhuma rota admin do repo pede. O limite padrão do `proxy.ts` já cobre a rota. Não há coleção,
índice nem `firestore.rules` novos.

### 7.3 `apps/app`: tela

| Arquivo | Conteúdo |
|---------|----------|
| `ADMIN/paths.ts` e `shared/lib/panelTitles.ts` | rota `prices.list`, em `/admin/prices` |
| `ADMIN/routes.tsx` | item "Preços" (`TagIcon`) entre Avisos e Minha conta, se `isSubscriptionMode()` **e** `useMyAccount().data?.planAccess.enforced`. Ponha a condição na lista de dependências do `useMemo` |
| `shared/lib/queryKeys.ts` | `payments.planPrices()` |
| `ADMIN/(pages)/prices/(pages)/(home)/page.tsx` | `notFound()` fora do modo assinatura; prefetch como em `feedback/(pages)/(home)/page.tsx` |
| `.../(home)/loading.tsx` e `PlanPricesClient.tsx` | modelo: `jobs/(pages)/(home)` |
| `ADMIN/(pages)/prices/(hooks)/useListPlanPrices.tsx` e `useUpdatePlanPrice.tsx` | `useAuthorizedQuery`; mutação |
| `ADMIN/(pages)/prices/(components)/PlanPriceDialog.tsx` | modelo: `AccountEmailChangeDialog.tsx` |
| `ADMIN/(pages)/prices/(validations)/planPriceFormSchema.ts` | fábrica Zod com `parseMajorAmount` |

O `planAccess.enforced` é `isBillingEnabled()` no servidor, e a barra do topo já busca a conta em toda página
(`ProfileDropdown.tsx:62`). Não há requisição nova. O item aparece quando a conta carrega; por isso fica no fim.

**Direção visual.** Superfície de operação, montada com `PageHeader`, `Container`, `Table` e `LoadErrorState`. O que
vence a tela é o valor, em `tabular-nums`. Nada anima além do que o design system já faz, e não entra biblioteca nova.
Sem consulta a referência paga.

- **Colunas:** plano, valor, moeda (código em maiúsculas), intervalo, ação.
- **Bloqueado:** sem botão; no lugar, o motivo em texto. Motivo `regional_catalog` aparece uma vez, num `Alert` acima da
  tabela.
- **Troca incompleta:** `Badge` e botão "Concluir troca", que abre o diálogo em modo de conclusão, sem campo, com o
  `pendingUnitAmount`. Vence o bloqueio: com `pendingUnitAmount` preenchido, o botão aparece mesmo que `lock` não seja
  nulo, porque a API retoma a troca antes de olhar o bloqueio (seção 5).
- **Vazio:** plano nenhum, com a instrução de criar na Stripe. Cobrança desligada é outro `Empty`, com texto próprio.
- **`portal: "manual"`:** `Alert` na página, que fica até a pessoa sair. Um toast sumiria antes de ela agir.

**Diálogo**, um só: `HookFormInput` com `inputMode="decimal"`, `autoComplete="off"` e o código da moeda no rótulo;
campo **vazio** ao abrir, com o valor atual escrito acima; linha "De {from} para {to}", que aparece assim que o texto é
válido e reage ao que foi digitado; a explicação da spec; o aviso de até uma hora na página de preços; botão "Alterar
preço". Enquanto a mutação está pendente, botão em `loading` e diálogo sem fechar. Devolva o foco ao botão da linha.

**Mutação:** no sucesso, invalide `queryKeys.payments.all` e avise. No erro, mostre o texto do código e invalide
`planPrices()` **sempre**: quase todo erro daqui quer dizer que a lista está velha. Em `CHANGED`, `INCOMPLETE` e
`PLAN_NOT_FOUND`, feche o diálogo.

**Auditoria:** na coluna "Campos alterados" de `AuditListClient.tsx:118-132`, quando houver `priceChange`, mostre
"R$ 49,90 / mês → R$ 59,90 / mês" com `describePlanPrice` no lugar do nome do campo.

### 7.4 `apps/app`: nome do plano de quem já assina

`AccountBillingPanel.tsx:155-157` acha o nome pelo `priceId` no catálogo. Arquivado o preço, todo assinante antigo
passaria a ver "Plano contratado" no lugar de "Pro". Procure pelo `priceId` e, sem achar, pelo `productId`, que o
snapshot já guarda (pode ser `null`; aí fica o texto genérico de hoje).

Use o segundo caminho **só para o nome**. `priceOfSubscription` (`:116-129`) continua só com `priceId`: pelo produto,
ela mostraria ao assinante o valor novo, que ele não paga.

### 7.5 `apps/app`: lista de planos velha

`usePaymentsMutations.tsx`, `onError` do checkout: se `apiErrorCodeOf(error) === "PAYMENTS_PLAN_NOT_FOUND"`, invalide
`queryKeys.payments.plans(locale)`, além do toast. Sem isso a pessoa clica no mesmo botão e recebe o mesmo erro: o
`QueryProvider` usa `staleTime` de 1 minuto e `refetchOnWindowFocus: false`.

`apps/web` não muda. O link da `/pricing` com id antigo abre a aba de cobrança com a lista certa e sem destaque.

### 7.6 i18n

Use `/i18n-sync`. Nos três idiomas:

- `translations/apps/app/pages/admin/planPrices.ts` (novo, registrado em `admin/index.ts`): `list` (descrição, colunas,
  ação, vazio, desligado, `locks`, troca incompleta, aviso do portal) e `dialog`;
- `admin/routes/index.ts`: `platform.prices.list` ("Preços", "Prices", "Precios");
- `admin/auditTrail.ts`: `actionLabels["plan.price.update"]`;
- `common/account.ts`: rótulo da mesma ação na atividade da conta, que enumera todas (`:225`, `:788`, `:1354`);
- `packages/shared/utils.ts`, `apiErrors`: os cinco códigos novos.

Textos de referência em português; o sentido é obrigatório, a redação pode melhorar:

| Chave | Texto |
|-------|-------|
| explicação do diálogo | Quem já assina continua pagando o valor atual. O valor novo vale para novas assinaturas. |
| aviso de prazo | A página de preços pode levar até uma hora para mostrar o valor novo. |
| `locks.regional_catalog` | O catálogo por moeda está ligado. Altere estes preços no Dashboard da Stripe. |
| portal `manual` | O preço mudou, mas o portal do cliente pode continuar oferecendo o antigo. Confira em Settings → Billing → Customer portal, na Stripe. |
| `..._CHANGED` | Este preço já foi alterado. A lista foi atualizada. |
| `..._INCOMPLETE` | O valor novo já está à venda, mas o antigo não foi arquivado. Conclua a troca na lista. |
| `..._AMOUNT_INVALID` | Informe um valor diferente do atual e aceito para esta moeda. |
| `..._PERMISSION_DENIED` | A chave da Stripe foi recusada ou não tem permissão para esta ação. Confira as permissões de preços e produtos. |

### 7.7 Documentação

| Arquivo | O quê |
|---------|-------|
| `docs/PAYMENTS.md` | seção da tela (ordem da troca, troca incompleta, portal); as duas linhas novas nas tabelas de `:46-50` e `:65-69`; em "Página de preços", o cache limpo na instância que editou; em "Cadastro na Stripe pelo kickoff", a reexecução |
| `docs/PRE-PRODUCTION.md` | item 12: permissões da chave e roteiro de medição (seção 12) |
| `docs/delivery/cowork-infra-prompt.md:121-122` | hoje pede Prices e Products em leitura; passam a escrita |
| `docs/SECURITY.md:44-48` | contagem: `payments/*` ×10 vira ×12 e o total sobe dois |
| `README.md:149` | `payments/plan-prices` na lista |
| `.claude/skills/payments-flow/SKILL.md` e `apps/api/.env.example:88-95` | a tela e o comportamento sem cobrança |

**Reexecução do `stripe-setup`:** acha o plano pela `lookup_key`, que foi transferida, e relata a diferença de valor
contra o `kickoff.json` sem recriar (`stripeSetupAccount.mjs:52-88`). Escreva em `PAYMENTS.md` que, depois da primeira
edição pelo admin, o valor do `kickoff.json` é só o inicial. Com `--apply`, o comando também conserta o portal próprio
que não lista o preço novo.

**Ordem de trabalho e de commit:** `shared` → `sdk` → `api` (auditoria; lib e rotas) → `internationalization` → `app`
(tela; trilha de auditoria; aba de cobrança) → docs. A i18n vem antes da `app`, fora da ordem usual, porque a tela não
passa no typecheck sem as chaves.

## 8. Testes

Tudo em nível de unidade, sem emulador: a feature não muda consulta nem regra do Firestore.

| Arquivo | O que prova |
|---------|-------------|
| `packages/shared/__tests__/currencyMinorUnit.test.ts` | casas e `step`; COP, ISK e UGX; "49,90", "49.90", "1.234,50", vazio, negativo, letras, nos três idiomas; limite de 99.999.999 |
| `packages/shared/__tests__/formatPlanPrice.test.ts` | COP e ISK divididos por 100; os casos de hoje seguem iguais |
| `packages/sdk/__tests__/planPriceAction.test.ts` | URL, método e corpo |
| `apps/api/__tests__/planPrice.test.ts` | a troca, com Stripe falsa que **registra a ordem das chamadas** |
| `apps/api/__tests__/planPriceRoutes.test.ts` | guard real, códigos e status; modelo `featureFlagsRoute.test.ts` |
| `apps/api/__tests__/auditEventMapper.test.ts` | ida e volta do `priceChange`; evento antigo sem o campo |
| `apps/app/__tests__/planPrices.test.tsx` | bloqueios, troca incompleta, desligado, diálogo, erro que refaz a lista |
| `apps/app/__tests__/adminPricesRoute.test.ts` | menu e `notFound()`; modelo `adminFeedbackRoute.test.ts` |
| `accountBillingPanel`, `usePaymentsMutations`, `auditListFiltersSurvive` | nome pelo produto **e valor antigo mantido**; lista refeita; "de → para" |

Casos obrigatórios em `planPrice.test.ts`: arquivar vem depois de ler o novo como ativo e depois do `default_price`;
falha em cada passo de 3 a 8 e a repetição que conclui sem criar outro preço; metadata copiado com
`trial_period_days`; `lookup_key` ausente não manda `transfer_lookup_key`; os dois ramos do `StripeIdempotencyError`;
portal que falha não derruba a troca; cada `lock`.

`adminFeedbackRoute.test.ts` e `sidebarSiteLink.test.tsx` renderizam o menu do admin: precisam do mock de
`@/shared/hooks/useMyAccount`.

## 9. Critérios de aceite (checklist)

- [ ] **Item "Preços" e lista dos planos**
  Com cobrança ligada, o admin vê "Preços" no menu e a tela lista cada plano recorrente ativo, com nome, valor, moeda e
  intervalo. Produto arquivado e preço avulso não aparecem. Sem planos, a tela diz que eles são criados na Stripe.

- [ ] **Mudar o valor com explicação**
  O diálogo mostra o valor atual, "de X para Y" e a explicação de que quem já assina continua no valor antigo. Ao
  confirmar, a lista mostra o valor novo sem recarregar a página. Cancelar não chama a API.

- [ ] **Troca completa na Stripe**
  O preço novo tem o mesmo produto, moeda, intervalo, metadata, apelido e comportamento de imposto, e recebe a
  `lookup_key`, se houver. O antigo termina arquivado. Se ele era o preço padrão do produto, o padrão passa a ser o novo
  antes do arquivamento.

- [ ] **Teste grátis preservado**
  Um plano com `trial_period_days` no metadata do preço continua oferecendo o mesmo teste depois da mudança. O
  checkout de quem tem direito ao teste abre com a mesma quantidade de dias.

- [ ] **Valor inválido**
  Zero, negativo, texto, valor igual ao atual, acima de 99.999.999 na menor unidade ou com casas demais param no
  formulário. "49.90" em português é recusado, e não lido como 4.990. Uma chamada direta à API recebe 400
  `PAYMENTS_PLAN_PRICE_AMOUNT_INVALID`, ou `VALIDATION_FAILED` se o corpo estiver malformado.

- [ ] **Clique duplo e repetição**
  Dois envios do mesmo valor para o mesmo preço deixam um só preço novo e um só evento de auditoria. O segundo envio
  responde sucesso, mesmo que o primeiro já tenha terminado.

- [ ] **Dois admins**
  Se outro admin já mudou o plano para outro valor, o segundo recebe 409 `PAYMENTS_PLAN_PRICE_CHANGED`, e a lista se
  atualiza. Nunca ficam três preços ativos para o mesmo plano.

- [ ] **Falha no meio**
  Se o preço novo foi criado e o antigo não foi arquivado, a resposta é 503 `PAYMENTS_PLAN_PRICE_INCOMPLETE` e a linha
  mostra "troca incompleta". "Concluir troca" termina sem criar outro preço e sem repetir a auditoria. Em nenhum momento
  o plano fica sem preço ativo.

- [ ] **Planos bloqueados**
  Com o catálogo regional ligado, nenhum plano tem botão e a tela explica o motivo. Preço com mais de uma moeda, por
  faixa, por uso ou de valor livre também aparece sem edição. A chamada direta recebe 409
  `PAYMENTS_PLAN_PRICE_NOT_EDITABLE`.

- [ ] **Auditoria com os dois valores**
  A trilha mostra quem mudou, quando, qual plano e "de → para", com a moeda. O evento é de nível sensível. Os valores não
  aparecem na atividade da conta do admin, só o rótulo da ação.

- [ ] **Cobrança desligada**
  Em modo `simple` o item some e `/admin/prices` responde 404. Em modo assinatura sem Stripe, o item some, a URL mostra
  "cobrança desligada", o `GET` responde 200 `{ enabled: false, plans: [] }` e o `PUT`, 503 `PAYMENTS_NOT_CONFIGURED`.
  Chave de teste em produção dá as mesmas respostas; nesse caso o item continua no menu.

- [ ] **Permissão**
  Sem sessão, 401. Usuário comum, 403 `ADMIN_FORBIDDEN`. Admin atuando como outra pessoa, 403
  `AUTH_REQUEST_IMPERSONATION_READ_ONLY` no `PUT`, sem chamada à Stripe.

- [ ] **Erro da Stripe traduzido**
  Chave sem permissão, chave recusada e Stripe fora do ar mostram texto do dicionário nos três idiomas. Nem a tela nem o
  log trazem a mensagem do provedor.

- [ ] **Quem já assina**
  A pessoa continua vendo o nome do plano e o valor que paga, não o novo. Acesso, limites e status não mudam.

- [ ] **Checkout com a lista velha**
  Quem clica em "Assinar" num preço já arquivado vê "Este plano não está mais disponível." e a lista passa a mostrar o
  valor atual. O clique seguinte abre o checkout com o preço novo.

- [ ] **Portal do cliente**
  Se a configuração criada pelo `stripe-setup` listava o preço antigo, passa a listar o novo, e os outros planos ficam
  como estavam. Se o portal é o do Dashboard ou a atualização falhou, a troca vale e a tela avisa o que conferir.

## 10. Verificar no `/test`

Sem conta Stripe, o sucesso se vê interceptando `**/payments/plan-prices**` no browser. O prefetch do servidor falha com
a chave fictícia e a busca do cliente cai na interceptação. A mesma chave fictícia produz a recusa real da Stripe.

1. `/admin/prices` em claro, escuro, 390 px e 1440 px, nos três idiomas: lista, vazio, desligado, erro, bloqueado, troca
   incompleta. Uma passada de `/impeccable audit`; é tela nova, então `hallmark` já passou no `/develop`.
2. Diálogo: foco ao abrir e ao fechar, Esc, Enter, teclado decimal no celular, clique duplo, erro 409 com a lista refeita.
3. Nome de plano muito longo e valor de oito dígitos na tabela e na linha "de → para".
4. Item do menu: aparece depois da conta, sem trocar a ordem dos outros; some em `simple` e sem Stripe.
5. `curl` real: sem sessão, usuário comum, impersonação, corpo inválido, chave fictícia.
6. Trilha de auditoria com um evento de preço semeado; evento antigo, sem o campo, continua igual.
7. Aba de cobrança de um assinante cujo `priceId` saiu do catálogo e cujo `productId` continua nele.

O que depende de conta Stripe fica registrado como não medido. Não marque como aprovado.

## 11. Riscos

| Risco | Tratamento |
|-------|------------|
| Outras instâncias da API mostram o valor antigo por até uma hora | A tela avisa. O checkout confere o preço na Stripe e recusa o arquivado. A exceção possível é a sessão já aberta antes da troca, a medir |
| Um 500 da Stripe na criação fica guardado na chave por 24 h | Se o preço nasceu, a busca do sucessor acha e retoma. Se não nasceu, a edição desse plano espera a chave vencer, ou se faz no Dashboard |
| Alguém arquiva no Dashboard o preço novo de uma troca incompleta | A chave de idempotência devolve o preço arquivado e a edição responde 409 por até 24 h. O plano segue à venda no valor antigo; reativar o preço no Dashboard destrava |
| Portal com o preço antigo | `"manual"` e aviso; `stripe-setup --apply` conserta a configuração própria |
| Payment Links do preço antigo são desativados pela Stripe | O core não cria Payment Links; registrar em `PAYMENTS.md` |
| Valor abaixo do mínimo da Stripe passa na criação e falha no checkout | Depende da conta; registrar em `PAYMENTS.md` |
| A home do admin mostra duas linhas "Pro", uma por preço | Contagem correta; agrupar fica fora do escopo |
| Conta com mais de 100 preços ativos | Limite que `listPlans` já tem |

## 12. Pendências de infraestrutura

- A chave da Stripe da `apps/api`, se for restrita, precisa de escrita em preços (`plan_write`), produtos
  (`product_write`) e portal (`customer_portal_write`). Chave `sk_` já pode tudo. Nenhuma variável nova.
- Medir em conta de teste: arquivar depois de trocar o `default_price`; transferência da `lookup_key`; `update` parcial do
  portal; portal com preço arquivado, inclusive para quem assina o antigo; Checkout Session aberta antes da troca; chave
  sem cada uma das permissões; assinatura existente que renova no valor antigo.

## 13. Decisões tomadas sem perguntar

| # | Decisão | Descartado | Regra | Produto |
|---|---------|------------|-------|---------|
| 1 | Catálogo regional ligado: planos só leitura, com explicação | editar só a moeda principal | `spec` | sim |
| 2 | Bloquear também preço multimoeda, por faixa, por uso e de valor livre, mesmo com o regional desligado | editar e perder a configuração em silêncio | `least_impact` | sim |
| 3 | Avisar que a página de preços leva até uma hora | invalidar o cache entre instâncias, com infra nova | `spec` | sim |
| 4 | Troca incompleta vira estado da linha, com "Concluir troca" | desfazer, arquivando o preço novo que já pode ter sido vendido | `spec` | sim |
| 5 | O portal próprio é atualizado; o do Dashboard só gera aviso | alterar configuração que o core não criou | `repo_pattern` | sim |
| 6 | Falha no portal não falha a troca | responder erro depois de o preço mudar | `least_impact` | não |
| 7 | Quem já assina continua vendo o nome do plano, pelo `productId` | deixar "Plano contratado" | `policy` | não |
| 8 | Campo opcional `priceChange` na auditoria | valores em `changedFields`, que os proíbe, ou no rótulo do alvo | `least_impact` | não |
| 9 | Item no menu conforme `planAccess.enforced`, que a conta já traz | requisição nova só para o menu | `least_impact` | não |
| 10 | Rota `/admin/prices` e nome "Preços" | "Planos", que sugere criar e apagar | `spec` | sim |
| 11 | Um diálogo, com campo vazio e "de → para" | segunda confirmação em outro diálogo | `repo_pattern` | sim |
| 12 | Sem reautenticação | pedir senha; nenhuma rota admin pede | `repo_pattern` | não |
| 13 | Chave de idempotência pelo preço antigo, sem o valor | incluir o valor, que deixa dois admins criarem dois preços | `least_impact` | não |
| 14 | Casas decimais pela regra da Stripe, corrigindo `formatPlanPrice` | tratar só no formulário | `policy` | não |
| 15 | O mínimo de cobrança da Stripe não é conferido | tabela fixa, errada para parte das contas | `least_impact` | não |
| 16 | `kickoff.json` não é reescrito; vale como valor inicial | sincronizar o arquivo a partir do admin | `repo_pattern` | não |

## 14. Onde a spec diverge do código

- `contends_on` cita `packages/sdk/src/client/index.ts`, que não muda.
- `billing.ts:133-151` hoje é `:145-166`.
- "Permissão de escrita em preços" não basta: faltam produtos e portal.
- A spec não previa o preço padrão do produto, o portal, a perda do nome do plano para quem assina nem a regra de
  auditoria que proíbe guardar valores. As seções 5, 7.1 e 7.4 cobrem esses pontos sem mudar o corte.

## 15. Referências não lidas

- Listas de moedas de zero e de três casas: a página da Stripe não as trouxe no texto, em duas leituras (seção 6).
- Comportamento de Checkout Session aberta com preço arquivado: a documentação lida não responde.
