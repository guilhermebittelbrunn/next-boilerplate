# Plano: período de teste e código promocional no checkout

Spec de origem: `specs/features/checkout-trial-promotion-codes.md` (status `approved`, valor médio, esforço P).
Rodada autônoma do `/cycle` de 2026-11-29. As decisões seguem a escada spec → padrão do repo → menor raio de
impacto; as que não vieram da spec estão em "Perguntas em aberto", cada uma com a opção adotada e a descartada.

Branch atual: `guilhermebittelbrunn/claude-cycle-remaining-backlog`. O working tree tem só mudanças de backlog
(`specs/`, `docs/features/checkout-return-sync/spec.md`); nenhum arquivo de código que este plano toca está
modificado. A feature anterior, `checkout-return-sync`, já está em `main` (PR #83) e é a base deste plano: mesmo
`billing.ts`, mesma aba de cobrança.

---

## Etapa 1: análise

### 1. Contexto

**Problema.** A sessão de Checkout de assinatura é criada sem `subscription_data.trial_period_days` e sem
`allow_promotion_codes` (`apps/api/(shared)/lib/billing.ts:260-272`). Um fork que quer dar 14 dias grátis ou
distribuir cupom de lançamento precisa editar essa função. O Customer Portal não resolve: ele não cria teste, e o
código promocional dele só vale na troca de plano (fontes citadas na spec). A aba de cobrança já trata `trialing`
como ativa (`AccountBillingPanel.tsx:58`) e mostra "Renova em {date}" com `currentPeriodEnd`
(`AccountBillingPanel.tsx:155-185`), mas não diz que aquilo é o fim do teste.

**Objetivo.** O fork liga por configuração, sem editar código:

- dias de teste por plano, num metadado do preço na Stripe (decisão da triagem registrada na spec);
- o campo de código promocional no checkout de assinatura, por uma variável de ambiente da `apps/api`.

A assinatura nova começa em `trialing`, a aba mostra "Teste grátis até {date}", quem já teve assinatura não
ganha um segundo teste, e sem configuração o checkout é exatamente o de hoje.

**Fora de escopo** (o "Fora do corte" da spec vale inteiro):

- teste sem cartão (`payment_method_collection: "if_required"`);
- aviso próprio antes do fim do teste (a Stripe manda o lembrete quando configurado no Dashboard);
- cupom aplicado automaticamente por link ou campanha.

Também fica fora deste corte:

- mostrar os dias de teste no card do plano, na aba ou na `/pricing` da landing (pergunta 4);
- código promocional na compra avulsa (pergunta 3);
- mostrar o valor com desconto no card "Plano atual": o snapshot continua com o preço de lista (pergunta 6);
- separar teste de contratação paga no resumo do admin (pergunta 7).

**Corte de MVP.** Os quatro itens da spec, nesta forma:

1. Preço com `metadata.trial_period_days` inteiro entre 1 e 730 → a sessão leva
   `subscription_data.trial_period_days` com esse valor, se a pessoa for elegível. O snapshot da assinatura ganha
   `trialEnd`, e a aba troca "Renova em {date}" por "Teste grátis até {date}" enquanto o status é `trialing`.
2. Elegível é quem nunca teve assinatura: perfil sem `subscription` gravada e, quando já existe customer na
   Stripe, nenhuma assinatura em `stripe.subscriptions.list({ customer, status: "all", limit: 1 })`.
3. `BILLING_PROMOTION_CODES_ENABLED="true"` → a sessão de assinatura leva `allow_promotion_codes: true`. O
   desconto é da Stripe: aparece no Checkout, na assinatura e na fatura.
4. Sem metadado, com metadado inválido e com a variável vazia ou diferente de `"true"`, o objeto passado a
   `checkout.sessions.create` é idêntico ao de hoje (o `TODAY_SESSION` de `paymentsCheckoutRoute.test.ts:512-524`).

### 1.1 Fontes

- Spec `specs/features/checkout-trial-promotion-codes.md`, lida inteira, com as âncoras corrigidas pela
  auditoria do dia.
- `docs/PAYMENTS.md` (dados `:104-152`, checkout `:251-278`, confirmação da volta `:280-314`, Stripe Tax
  `:355-370`, fora do corte `:485-497`), `docs/PRE-PRODUCTION.md` item 12 (`:631-…`), `.claude/cycle-policy.md`.
- Feature anterior `docs/features/checkout-return-sync/` (plano e `STATE.md`).
- As três URLs da Stripe que a spec cita (free trials, discounts, configure portal) não foram relidas nesta etapa.
  Os limites de `trial_period_days` (mínimo 1) e o máximo de 730 dias vêm do conhecimento da API da Stripe e
  precisam ser conferidos pelo `/develop` na referência da API antes de fixar a constante (pergunta 2).

**Referências não lidas:** a página de conformidade das bandeiras de cartão para teste e promoção, que a spec
também não leu (risco da spec, repetido em "Riscos").

### 1.2 Apps impactados, área e modo

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | campo opcional `trialEnd` em `SubscriptionState` e `SubscriptionStateDTO` |
| `apps/api` | leitura do metadado (`billing-state.ts`), elegibilidade e parâmetros da sessão (`billing.ts`), rota do checkout, `trialEnd` no snapshot e no mapper, env nova |
| `apps/app` | uma linha condicional no card "Plano atual" |
| `apps/web` | N/A (pergunta 4) |
| `packages/internationalization` | uma chave `trialEndsOn` nos 3 idiomas; nenhum `apiErrors` novo |
| Infra/env | metadado `trial_period_days` no preço; `BILLING_PROMOTION_CODES_ENABLED` na `apps/api`; cupom e código promocional criados no Dashboard |

- Área: painel comum, aba `/account?tab=billing`. Guard `requireCommonPanelApi`, o mesmo de hoje
  (`checkout/route.ts:27`). Nenhuma rota nova.
- Modo de produto: só `subscription`. Em `simple`, `isBillingEnabled()` é falso (`billing.ts:28-34`) e o checkout
  já responde `503 PAYMENTS_NOT_CONFIGURED`.
- Não depende de plano: é a porta de entrada do plano.

### 2. Dados (Firestore)

Nenhuma coleção nova. Um campo novo dentro do mapa `user.subscription`:

| Campo | Tipo | Default | `null`? | Justificativa |
|-------|------|---------|---------|---------------|
| `subscription.trialEnd` | `Timestamp` | ausente em snapshots antigos | sim, `null` quando a assinatura não tem teste | `subscription.trial_end` da Stripe; é o que a aba mostra. Fica ao lado de `currentPeriodEnd`, como a spec aponta (`billing-state.ts:67-90`) |

- Escrito por `toSubscriptionState`, usado pelo webhook e pela confirmação da volta (`billing-sync.ts`), então
  os dois caminhos gravam o campo sem mudança neles.
- Mapper: `NESTED_INSTANTS.subscription` passa a incluir `"trialEnd"` (`user.mapper.ts:132`), para o
  `Timestamp` virar `Date` como `currentPeriodEnd`.
- A Stripe mantém `trial_end` depois que o teste acaba. A UI só usa o campo com status `trialing`.
- Sem backfill: perfil gravado antes lê `trialEnd` ausente, e a aba mostra a linha de hoje.
- Elegibilidade lê `subscription` do perfil já carregado pelo guard (`ctx.subjectProfile`). Nenhuma consulta
  nova ao Firestore; o `BaseRepository` não entra.
- `firestore.rules`: o perfil já cai na negação padrão para escrita do cliente; nada muda.

### 3. Contrato `@repo/sdk`

Em `packages/sdk/src/types/payments/payments.ts:30-52`:

```ts
export type SubscriptionState = {
    // ...campos atuais
    currentPeriodEnd: Date | null;
    /** End of the free trial; absent on snapshots written before the field existed. */
    trialEnd?: Date | null;
    cancelAtPeriodEnd: boolean;
    lastEventAt: Date;
};

export type SubscriptionStateDTO = Omit<
    SubscriptionState,
    "currentPeriodEnd" | "trialEnd" | "lastEventAt"
> & {
    currentPeriodEnd: string | null;
    trialEnd?: string | null;
    lastEventAt: string;
};
```

Opcional porque snapshots antigos não têm o campo; isso também evita mexer nas fixtures tipadas de teste que
não falam de teste grátis. Nenhuma action nova. Ninguém quebra.

### 4. API

#### 4.1 Rota e guard

Sem rota nova. `POST /payments/checkout` (`apps/api/app/(routes)/payments/checkout/route.ts`) continua com
`requireCommonPanelApi`. Sob personificação o guard já recusa com `403 AUTH_REQUEST_IMPERSONATION_READ_ONLY`
antes de ir à Stripe (`paymentsCheckoutRoute.test.ts:471`).

#### 4.2 Dias de teste (`billing-state.ts`)

Função pura ao lado de `toPlanDTO`:

```ts
const TRIAL_DAYS_PATTERN = /^\d+$/;
const TRIAL_DAYS_MIN = 1;
const TRIAL_DAYS_MAX = 730;

/** `null` when the price carries no trial or a value Stripe would refuse. */
export function trialDaysOf(price: Pick<Stripe.Price, "metadata">): number | null
```

- Lê `price.metadata?.trial_period_days`, aplica `trim()`, exige só dígitos e o intervalo 1 a 730.
- `""`, `"0"`, `"-1"`, `"14.5"`, `"abc"`, `"731"` ou ausente → `null` (plano sem teste). Valor inválido não vira
  503: o checkout segue como hoje, e o `PAYMENTS.md` documenta a regra.
- A rota já recupera o preço com `findRecurringPrice` (`checkout/route.ts:67`), e o metadado vem junto. Nenhuma
  chamada nova à Stripe para ler os dias.

O mesmo arquivo ganha `trialEnd` em `toSubscriptionState` (`billing-state.ts:67-90`):

```ts
trialEnd: subscription.trial_end
    ? new Date(subscription.trial_end * MS_PER_SECOND)
    : null,
```

#### 4.3 Elegibilidade (`billing.ts`)

```ts
/**
 * One trial per customer: a profile that ever stored a subscription, or a customer Stripe
 * already billed, starts paying on day one.
 */
export async function isTrialEligible(
    stripe: Stripe,
    profile: Pick<UserDTO, "subscription" | "stripeCustomerId">
): Promise<boolean> {
    if (profile.subscription?.subscriptionId) return false;
    if (!profile.stripeCustomerId) return true;
    const history = await stripe.subscriptions.list({
        customer: profile.stripeCustomerId,
        status: "all",
        limit: 1,
    });
    return history.data.length === 0;
}
```

- A rota já recusou assinatura viva antes (`checkout/route.ts:48-53`), então qualquer `subscription` gravada aqui
  é encerrada (`canceled`, `incomplete_expired`) e conta como histórico. É o que cobre o sinal de pronto
  "cancelar e assinar de novo não reabre o teste", sem chamada à Stripe.
- A consulta à Stripe cobre o perfil que não tem o snapshot mas tem customer com assinatura (webhook perdido e
  volta do checkout não confirmada). Ela só roda quando o preço tem teste, o perfil não tem `subscription` e já
  existe `stripeCustomerId`. Customer novo, criado nesta requisição, não tem histórico e não gera chamada.
- `status: "all"` inclui `incomplete_expired`: quem abandonou um Boleto também perde o teste (pergunta 1).
- Falha da listagem cai no `catch` da rota e responde `503 PAYMENTS_PROVIDER_UNAVAILABLE`, como qualquer outra
  falha da Stripe no checkout.

#### 4.4 Parâmetros da sessão (`billing.ts`)

```ts
export function isPromotionCodesEnabled(): boolean {
    return env.BILLING_PROMOTION_CODES_ENABLED === "true";
}
```

`createCheckoutSession` ganha `trialPeriodDays?: number` no `input`. O objeto da sessão muda assim:

```diff
     subscription_data: {
         metadata: { profileId: input.profileId },
+        ...(input.trialPeriodDays ? { trial_period_days: input.trialPeriodDays } : {}),
     },
     ...
     ...(isAutomaticTaxEnabled() ? AUTOMATIC_TAX_SESSION_PARAMS : {}),
+    ...(isPromotionCodesEnabled() ? { allow_promotion_codes: true } : {}),
```

Sem teste e sem a variável, as chaves não aparecem, e o objeto é igual ao de hoje.

#### 4.5 Validação (Zod)

Nada novo no corpo. `CreateCheckoutRequest` continua `{ priceId, locale? }`; o cliente não escolhe teste nem
cupom. O código promocional é digitado na página da Stripe, que valida.

#### 4.6 Erros

| Caso | Status | `error.code` |
|------|--------|--------------|
| Stripe ou cobrança desligada, modo `simple` | 503 | `PAYMENTS_NOT_CONFIGURED` (existente) |
| Assinatura viva | 409 | `PAYMENTS_SUBSCRIPTION_ALREADY_ACTIVE` (existente) |
| Preço inexistente ou não vendável | 404 | `PAYMENTS_PLAN_NOT_FOUND` (existente) |
| Falha da Stripe, incluindo a listagem de histórico | 503 | `PAYMENTS_PROVIDER_UNAVAILABLE` (existente), log `checkout-failed` |
| Metadado de teste inválido | 200 | nenhum: o checkout segue sem teste |

Nenhum código novo, então nenhuma entrada nova em `apiErrors`. Nunca 500: o `try/catch` atual da rota
(`checkout/route.ts:65-108`) envolve as chamadas novas.

#### 4.7 Env

Em `apps/api/env.ts`, ao lado de `BILLING_AUTOMATIC_TAX_ENABLED` (`:42-43`, `:80-81`):

```ts
// "true" shows the promotion code field in subscription checkout. Anything else, empty
// included, keeps it off.
BILLING_PROMOTION_CODES_ENABLED: z.string().optional(),
...
BILLING_PROMOTION_CODES_ENABLED: process.env.BILLING_PROMOTION_CODES_ENABLED || undefined,
```

String vazia vira `undefined` pelo `||`, como as vizinhas. `apps/api/.env.example` ganha a linha
`BILLING_PROMOTION_CODES_ENABLED=""` com o comentário no padrão do bloco de Stripe Tax (`:94-97`).

#### 4.8 O que já funciona sem mudança

- `trialing` conta como viva no checkout (`LIVE_SUBSCRIPTION_STATUSES`, `payments.ts:20-26`) e como ativa em
  avisos e auditoria (`subscription-notifications.ts:11-14`).
- A sessão de teste volta com `payment_status: "no_payment_required"`. Webhook (`route.ts:115-131`) e
  confirmação da volta (`billing-sync.ts:379`) só tratam `unpaid` como pendente, então o teste segue o caminho do
  pagamento aprovado: grava a assinatura `trialing` e os recursos.
- Auditoria: `trialing` sem anterior grava `subscription.activate`; `trialing` → `active` no fim do teste não
  grava nada (`subscription-audit.ts:20-27`). Nenhum aviso novo no sino.
- Desconto: `invoice.paid` grava `amountPaid` já descontado, então a receita do admin soma o valor cobrado.

### 5. Front-end (`apps/app`)

Nenhuma tela, rota, hook ou `queryKey` novo. Só o card "Plano atual" em `AccountBillingPanel.tsx:155-185`:

```diff
-    const periodEnd = subscription.currentPeriodEnd
-        ? formatPeriodEnd(subscription.currentPeriodEnd, locale)
-        : null;
-    const periodTemplate = subscription.cancelAtPeriodEnd
-        ? billingCopy.endsOn
-        : billingCopy.renewsOn;
+    const inTrial =
+        subscription.status === "trialing" &&
+        Boolean(subscription.trialEnd) &&
+        !subscription.cancelAtPeriodEnd;
+    const periodDate = inTrial ? subscription.trialEnd : subscription.currentPeriodEnd;
+    const periodEnd = periodDate ? formatPeriodEnd(periodDate, locale) : null;
+    let periodTemplate = billingCopy.renewsOn;
+    if (inTrial) periodTemplate = billingCopy.trialEndsOn;
+    else if (subscription.cancelAtPeriodEnd) periodTemplate = billingCopy.endsOn;
```

- Uma linha só, no mesmo lugar e com as mesmas classes (`text-muted-foreground tabular-nums`). No teste,
  `currentPeriodEnd` é igual a `trialEnd`, então trocar o texto evita duas datas iguais.
- Teste com cancelamento agendado mostra "Termina em {date}", como hoje: no fim do teste a assinatura acaba.
- Snapshot antigo sem `trialEnd` mostra "Renova em {date}", como hoje.
- O badge "Em teste" (`account.ts:280`) continua.
- Estados vazio, carregando e erro: os da aba, sem mudança.

### 5.4 i18n

Em `packages/internationalization/translations/apps/app/pages/common/account.ts`, ao lado de `renewsOn`
(pt-br `:288`, en `:676`, es `:1065`):

| Chave | pt-br | en | es |
|-------|-------|----|----|
| `billing.trialEndsOn` | `"Teste grátis até {date}"` | `"Free trial until {date}"` | `"Prueba gratis hasta el {date}"` |

Nenhum `apiErrors` novo.

### 6. Autorização e segurança

- Comum: assina com teste se elegível. A decisão é toda no servidor: o corpo não tem campo de teste nem de cupom.
- Admin no painel comum (conta própria): mesmo guard, mesmo comportamento.
- Admin personificando: 403 do guard, como hoje. A aba já desabilita os botões.
- Não autenticado: 401 do guard.
- Teste repetido pela mesma conta: bloqueado por snapshot e pela Stripe. Teste repetido com outra conta (outro
  e-mail, outro customer) não é bloqueado; ver "Riscos".
- Código promocional: a Stripe valida validade, limite de uso, restrição a primeiro pedido e cliente. O core não
  guarda nem loga o código.
- Log: nenhuma linha nova. `checkout-failed` continua levando só `requestId`.

### 7. Testes

Tudo no nível unitário, com `vi.mock` de `@repo/payments`, do repositório e do `@/env`, no setup que os arquivos
já usam. Nenhum teste de emulador: o campo novo passa pelo mesmo mapper que `currentPeriodEnd`, e o teste do
mapper prova a conversão.

| Arquivo | Nível | Prova |
|---------|-------|-------|
| `apps/api/__tests__/billingState.test.ts` | unit | `trialDaysOf`: `"14"` → 14, `" 14 "` → 14, `"1"` e `"730"` aceitos; ausente, `""`, `"0"`, `"-1"`, `"14.5"`, `"abc"`, `"731"` → `null`. `toSubscriptionState`: `trial_end` vira `Date`; sem `trial_end` → `null`. A asserção `toEqual(state())` (`:141-145`) ganha `trialEnd: null` na fixture |
| `apps/api/__tests__/paymentsCheckoutRoute.test.ts` | rota, guard passthrough | metadado 14 + customer novo → `subscription_data.trial_period_days: 14` e `subscriptions.list` não chamado; customer existente sem histórico → `list` com `{ customer, status: "all", limit: 1 }` e teste aplicado; customer com histórico → sem teste; perfil com `subscription` cancelada → sem teste e sem `list`; sem metadado ou metadado inválido → `TODAY_SESSION` exato e sem `list`; `list` rejeitando → 503 `PAYMENTS_PROVIDER_UNAVAILABLE`; `BILLING_PROMOTION_CODES_ENABLED="true"` → `allow_promotion_codes: true`; `""` e `"yes"` → chave ausente; código promocional junto com Stripe Tax e com teste → os três conjuntos de campos presentes |
| `apps/api/__tests__/userMapper.test.ts` | unit | `subscription.trialEnd` em `Timestamp` vira `Date`; ausente continua ausente |
| `apps/api/__tests__/billingSync.test.ts` | unit, repositórios mockados | sessão `complete` com `payment_status: "no_payment_required"` e assinatura `trialing` grava o snapshot com `status: "trialing"` e `trialEnd`, sem `checkoutPayment` pendente |
| `apps/app/__tests__/accountBillingPanel.test.tsx` | componente | `trialing` com `trialEnd` → "Teste grátis até {data}" e nenhum "Renova em"; `trialing` com `cancelAtPeriodEnd` → "Termina em"; `trialing` sem `trialEnd` → "Renova em", como hoje; `active` com `trialEnd` antigo → "Renova em" |
| paridade de i18n | unit (existente) | `trialEndsOn` nos 3 idiomas; `pnpm --filter @repo/internationalization test` |

### 8. O que o `/test` vai percorrer

A superfície visual é uma linha de texto no card "Plano atual". O resto do comportamento está na sessão da
Stripe, que só a sandbox mostra.

- **F1 (sem sandbox):** produzir o estado com a conta de QA `qa-checkout-trial@example.com`, gravando no
  emulador do Firestore um `user.subscription` com `status: "trialing"` e `trialEnd` 14 dias à frente (e
  `currentPeriodEnd` igual). Abrir `/account?tab=billing`. Esperado: badge "Em teste" e a linha "Teste grátis até
  {data}", nos 3 idiomas, light, dark e mobile. Repetir com `cancelAtPeriodEnd: true` (esperado "Termina em") e
  sem `trialEnd` (esperado "Renova em").
- **F2 (sem sandbox):** com `STRIPE_SECRET_KEY` vazia, a aba mostra o placeholder de hoje e o checkout responde
  `503 PAYMENTS_NOT_CONFIGURED`. A suíte de rota cobre o objeto exato da sessão sem configuração.
- **F3 (🔒 sandbox):** preço com `trial_period_days=14`, conta nova, assinar com `4242 4242 4242 4242`. Esperado:
  o Checkout anuncia 14 dias grátis, a volta mostra "Teste grátis até {data}", e a assinatura aparece como
  `trialing` no Dashboard.
- **F4 (🔒 sandbox):** cancelar a assinatura de F3 no portal, esperar o `customer.subscription.deleted` e assinar
  de novo. Esperado: o Checkout cobra no primeiro dia, sem teste.
- **F5 (🔒 sandbox):** com `BILLING_PROMOTION_CODES_ENABLED="true"` e um código ativo criado no Dashboard, o
  Checkout mostra o campo; aplicar o código reduz o total, e a fatura no Dashboard mostra o desconto. Com a
  variável vazia, o campo não aparece.
- Gate de 6 perguntas do `DESIGN.md`: só para o card "Plano atual" em F1. Não há componente novo.
- Sem sandbox, F3 a F5 viram 🔒 (não verificado), não reprovação.

### 9. Critérios de aceite

# Critérios de Aceite (Checklist)

- [ ] **Sem configuração, o checkout é o de hoje**
  Com o preço sem `metadata.trial_period_days` e `BILLING_PROMOTION_CODES_ENABLED` vazia ou ausente, o objeto
  passado a `checkout.sessions.create` é idêntico ao atual, sem `trial_period_days` nem `allow_promotion_codes`.
  Nenhuma chamada a `subscriptions.list` acontece. A app sobe e o build passa sem a variável no `.env`.

- [ ] **Metadado válido liga o teste para quem nunca assinou**
  Preço com `trial_period_days` entre `"1"` e `"730"` (espaços nas pontas aceitos) e conta sem assinatura gravada
  nem histórico na Stripe gera a sessão com `subscription_data.trial_period_days` igual ao número e mantém
  `subscription_data.metadata.profileId`. Um customer criado na mesma requisição não dispara a consulta de
  histórico.

- [ ] **Metadado inválido não quebra o checkout**
  `""`, `"0"`, `"-1"`, `"14.5"`, `"abc"` e `"731"` são tratados como ausência: a sessão é criada sem teste e a
  resposta é `200` com a URL. Nenhum desses casos responde 4xx, 503 ou 500.

- [ ] **Quem já teve assinatura não ganha segundo teste**
  Perfil com `subscription` gravada em qualquer status encerrado (`canceled`, `incomplete_expired`) assina sem
  teste, sem consultar a Stripe. Perfil sem snapshot mas com `stripeCustomerId` consulta
  `subscriptions.list({ customer, status: "all", limit: 1 })`; com qualquer resultado, a sessão sai sem teste.
  Assinatura viva continua recusada antes, com `409 PAYMENTS_SUBSCRIPTION_ALREADY_ACTIVE`.

- [ ] **Falha ao consultar o histórico responde por código**
  Se `subscriptions.list` falhar (rede, chave recusada, 5xx), o checkout responde
  `503 PAYMENTS_PROVIDER_UNAVAILABLE`, registra `checkout-failed` e não cria sessão. A mensagem já tem tradução
  nos 3 idiomas em `apiErrors`.

- [ ] **Código promocional por variável de ambiente**
  Com `BILLING_PROMOTION_CODES_ENABLED="true"`, a sessão de assinatura leva `allow_promotion_codes: true`, junto
  do teste e do Stripe Tax quando estes também estão ligados. Qualquer outro valor (`""`, `"yes"`, `"TRUE"`)
  deixa a chave fora. A sessão de compra avulsa não muda em nenhum caso.

- [ ] **O fim do teste fica no snapshot**
  `toSubscriptionState` grava `trialEnd` a partir de `subscription.trial_end`, ou `null` sem teste, pelo webhook
  e pela confirmação da volta. O mapper converte o `Timestamp` em `Date`, e a conta devolve ISO no DTO. Perfil
  gravado antes do campo continua lendo sem ele, sem erro.

- [ ] **A aba mostra a data do fim do teste**
  Com status `trialing`, `trialEnd` preenchido e sem cancelamento agendado, o card "Plano atual" mostra "Teste
  grátis até {data}" (en "Free trial until {date}", es "Prueba gratis hasta el {date}") no lugar de "Renova em".
  Com cancelamento agendado mostra "Termina em {data}"; sem `trialEnd` ou fora de `trialing`, a linha é a de
  hoje.

- [ ] **Personificação e acesso sem mudança**
  Admin personificando recebe `403 AUTH_REQUEST_IMPERSONATION_READ_ONLY` antes de qualquer chamada à Stripe, e
  quem não está autenticado recebe 401. Em modo `simple` ou sem chaves, `503 PAYMENTS_NOT_CONFIGURED`.

- [ ] **Interface igual nos temas e idiomas**
  A linha nova renderiza com o mesmo estilo da linha de renovação em light, dark e mobile, nos 3 idiomas, sem
  quebra de layout com a data longa do espanhol. O badge "Em teste" continua com a variante de sucesso.

- [ ] **Assinatura nova começa em teste (🔒 sandbox)**
  Com 14 dias no metadado do preço e conta nova, assinar com o cartão de teste mostra o teste no Checkout, a
  assinatura fica `trialing` no Dashboard e a aba mostra a data do fim na volta. Sem sandbox no `/test`, fica
  não verificado.

- [ ] **Cancelar e assinar de novo não reabre o teste (🔒 sandbox)**
  Depois de cancelar a assinatura de teste e o webhook gravar `canceled`, um novo checkout cobra no primeiro dia.
  Sem sandbox, fica não verificado; a regra é coberta pelo teste de rota.

- [ ] **Código criado no Dashboard dá desconto (🔒 sandbox)**
  Com a variável ligada e um código promocional ativo, o campo aparece no Checkout, o desconto reduz o total e a
  fatura mostra o desconto. Sem sandbox, fica não verificado.

---

## Etapa 2: blueprint técnico

### 10.1 Rota

Sem rota nova. Pseudo-diff de `apps/api/app/(routes)/payments/checkout/route.ts`:

```diff
 import {
     createCheckoutSession,
     ensureStripeCustomer,
     findRecurringPrice,
     isBillingEnabled,
+    isTrialEligible,
 } from "@/(shared)/lib/billing";
-import { isLiveSubscription } from "@/(shared)/lib/billing-state";
+import { isLiveSubscription, trialDaysOf } from "@/(shared)/lib/billing-state";
 ...
         if (!price) {
             return refuse("PAYMENTS_PLAN_NOT_FOUND", HTTP_STATUS.NOT_FOUND);
         }
+
+        const trialDays = trialDaysOf(price);
+        const trialPeriodDays =
+            trialDays && (await isTrialEligible(stripe, ctx.subjectProfile))
+                ? trialDays
+                : undefined;
 ...
         const customerId = await ensureStripeCustomer(...);
         const url = await createCheckoutSession(stripe, {
             customerId,
             priceId: price.id,
             profileId: ctx.subjectProfile.id,
             locale,
             currency,
+            trialPeriodDays,
         });
```

`isTrialEligible` roda antes de `ensureStripeCustomer`, então lê o `stripeCustomerId` de antes da requisição.

Exemplo de sessão criada com teste e código promocional (o que a suíte confere):

```json
{
  "mode": "subscription",
  "customer": "cus_new",
  "line_items": [{ "price": "price_pro", "quantity": 1 }],
  "client_reference_id": "profile-1",
  "metadata": { "profileId": "profile-1" },
  "subscription_data": { "metadata": { "profileId": "profile-1" }, "trial_period_days": 14 },
  "success_url": "http://localhost:3000/en/account?tab=billing&checkout=success&session_id={CHECKOUT_SESSION_ID}",
  "cancel_url": "http://localhost:3000/en/account?tab=billing&checkout=canceled",
  "locale": "en",
  "allow_promotion_codes": true
}
```

A resposta da rota não muda: `200 { "data": { "url": "https://checkout.stripe.com/..." } }`.

### 10.2 Persistência

```diff
 // apps/api/(shared)/lib/billing-state.ts — toSubscriptionState
         currentPeriodEnd: item?.current_period_end
             ? new Date(item.current_period_end * MS_PER_SECOND)
             : null,
+        trialEnd: subscription.trial_end
+            ? new Date(subscription.trial_end * MS_PER_SECOND)
+            : null,
         cancelAtPeriodEnd: subscription.cancel_at_period_end ?? false,

 // apps/api/(shared)/mappers/user.mapper.ts
-    subscription: ["currentPeriodEnd", "lastEventAt"],
+    subscription: ["currentPeriodEnd", "trialEnd", "lastEventAt"],
```

Documento resultante em `user/{id}`:

```json
"subscription": {
  "subscriptionId": "sub_123",
  "status": "trialing",
  "priceId": "price_pro",
  "currentPeriodEnd": "<Timestamp 2026-12-13>",
  "trialEnd": "<Timestamp 2026-12-13>",
  "cancelAtPeriodEnd": false,
  "lastEventAt": "<Timestamp>"
}
```

`decideSubscriptionWrite`, `applySubscriptionState` e `billing-sync.ts` não mudam.

### 10.3 Front

Árvore: nenhum arquivo novo. Só
`apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountBillingPanel.tsx`
(`CurrentPlanCard`, pseudo-diff na seção 5). `queryKeys` e hooks sem mudança.

### 10.4 i18n

```ts
// translations/apps/app/pages/common/account.ts, em billing
renewsOn: "Renova em {date}",
endsOn: "Termina em {date}",
trialEndsOn: "Teste grátis até {date}",        // pt-br
trialEndsOn: "Free trial until {date}",        // en
trialEndsOn: "Prueba gratis hasta el {date}",  // es
```

### 10.5 Documentação

- `docs/PAYMENTS.md`: seção nova "Período de teste e código promocional" depois de "Impostos (Stripe Tax)",
  com o metadado e seus limites, a regra de elegibilidade (snapshot e listagem na Stripe), a variável, o que
  aparece na aba e o efeito no resumo do admin (fatura de valor `0` e contratação contada no início do teste).
  `trialEnd` entra na lista de campos de `subscription` (`:110-113`). "Trial" e "cupom" saem do primeiro
  parágrafo de "Fora do corte" (`:487`), que passa a citar teste sem cartão, aviso próprio antes do fim do teste
  e cupom automático. O "cupom" da compra avulsa (`:491`) continua.
- `docs/PRE-PRODUCTION.md` item 12: uma linha opcional para teste e código promocional e uma linha 🔒 para o
  roteiro F3 a F5 (ver "Pré-requisitos manuais de infra").
- `apps/api/.env.example`: a variável nova com comentário.

### 10.6 Ordem de implementação e commits

1. `feat(sdk): add trialEnd to the subscription state`, com `payments.ts`.
2. `feat(api): start subscriptions in trial from price metadata`, com `billing-state.ts` (`trialDaysOf`,
   `trialEnd`), `user.mapper.ts`, `billing.ts` (`isTrialEligible`, `trialPeriodDays`), `checkout/route.ts` e os
   testes de `billingState`, `userMapper`, `billingSync` e os casos de teste de `paymentsCheckoutRoute`.
3. `feat(api): allow promotion codes in subscription checkout`, com `env.ts`, `.env.example`,
   `isPromotionCodesEnabled` e os casos de código promocional de `paymentsCheckoutRoute`.
4. `feat(app): show the trial end on the current plan card`, com `AccountBillingPanel.tsx` e o teste.
5. `feat(internationalization): add the trial end label`.
6. `docs: document checkout trial and promotion codes`, com `PAYMENTS.md` e `PRE-PRODUCTION.md`.
7. `docs(features): checkout-trial-promotion-codes`, sempre o último.

### 10.7 Env e configuração por fork

| Onde | O quê | Sem ele |
|------|-------|---------|
| Preço recorrente na Stripe | `metadata.trial_period_days`, inteiro de 1 a 730 | plano sem teste |
| `apps/api` | `BILLING_PROMOTION_CODES_ENABLED="true"` | checkout sem campo de código |
| Dashboard da Stripe | cupom + código promocional ativo | o campo aparece, mas nenhum código vale |
| Dashboard da Stripe (opcional) | e-mail de lembrete antes do fim do teste | sem lembrete |

---

## Pré-requisitos manuais de infra

O `/develop` não consegue satisfazer nenhum destes; o `/test` deve marcar como 🔒 os critérios que dependem
deles, não como reprovados. Todos vão para o item 12 do `docs/PRE-PRODUCTION.md`.

1. **Chaves de sandbox da Stripe** (`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`) e `stripe listen` ou endpoint
   com os eventos de assinatura. Já é pré-requisito da feature anterior.
2. **Metadado no preço:** num preço recorrente de teste, em Product catalog → preço → Metadata, a chave
   `trial_period_days` com o valor `14`.
3. **Cupom e código promocional:** em Product catalog → Coupons, criar um cupom (por exemplo 20% uma vez) e um
   código promocional ativo para ele.
4. **Variável:** `BILLING_PROMOTION_CODES_ENABLED="true"` no `.env.local` da `apps/api` para F5.
5. **Opcional:** lembrete de fim de teste em Settings → Billing → Subscriptions and emails.
6. **Antes de anunciar teste ou promoção em produção:** ler a página de conformidade das bandeiras de cartão
   que a Stripe aponta na documentação de free trials.

---

## Riscos

- **Conformidade das bandeiras.** A spec e este plano não leram as regras de Visa e Mastercard para teste e
  promoção. O fork que liga o teste precisa ler antes de vender.
- **Teste com outra conta.** A elegibilidade é por perfil e customer. Uma pessoa com dois e-mails ganha dois
  testes. Barrar isso exige impressão digital do cartão ou do dispositivo, fora de um MVP.
- **Resumo do admin.** Com teste, a primeira fatura é de valor `0` e tem `billing_reason = subscription_create`.
  `subscriptionActivation` conta a contratação no início do teste, mesmo que ela nunca converta, e `paidInvoice`
  ganha uma fatura de `0` na contagem do mês (`webhooks/payments/route.ts:75-95`). A receita não muda. O plano
  só documenta (pergunta 7).
- **Métodos de pagamento no teste.** O teste com cartão exige método que aceite cobrança futura. A Stripe filtra
  os métodos dinâmicos do Checkout; Boleto e Pix podem não aparecer numa sessão com teste. Comportamento da
  Stripe, a ser observado em F3.
- **Corrida de duas abas.** Duas abas abertas antes do primeiro webhook podem criar duas assinaturas, ambas com
  teste. É o risco aceito já documentado (`PAYMENTS.md:262-264`), não um risco novo.
- **Máximo de 730 dias.** O limite vem do conhecimento da API, não de leitura nesta etapa. Se a referência
  disser outro valor, o `/develop` ajusta a constante (pergunta 2).

---

## Perguntas em aberto

Decididas sem perguntar, pela escada. Cada uma pode ser revertida sem retrabalho grande.

1. **O que conta como "já teve assinatura"?**
   Opções: (a) qualquer assinatura no snapshot do perfil ou na Stripe, em qualquer status; (b) só assinaturas
   que chegaram a `trialing` ou `active`; (c) só o snapshot do perfil, sem consultar a Stripe.
   **Adotada: (a).** É a regra mais simples de explicar e a que a Stripe responde numa chamada com
   `status: "all"`. Efeito colateral: quem abandonou um Boleto (`incomplete_expired`) perde o teste. (c) foi
   descartada porque um webhook perdido daria um segundo teste; (b) exige percorrer o histórico inteiro.

2. **Onde fica o limite de dias e o que fazer com valor inválido?**
   Opções: (a) aceitar 1 a 730 e ignorar o resto; (b) responder 503 com valor inválido; (c) logar um aviso.
   **Adotada: (a), sem log.** Valor inválido não pode derrubar a venda (modo degradado), e o `PAYMENTS.md`
   documenta a regra. Log com o id do preço ajudaria o fork a achar o erro, mas acrescenta linha que nenhum
   painel lê hoje. O `/develop` confere o máximo de 730 na referência da API.

3. **Código promocional também na compra avulsa?**
   Opções: (a) só assinatura; (b) as duas sessões com a mesma variável.
   **Adotada: (a).** A spec fala do checkout de assinatura, e o "Fora do corte" do `PAYMENTS.md` lista cupom na
   compra avulsa como fora. Estender é uma linha em `createPurchaseCheckoutSession` se o produto pedir.

4. **Mostrar "14 dias grátis" no card do plano e na `/pricing` da landing?**
   Opções: (a) não neste corte; (b) `PlanDTO.trialDays` no catálogo e copy nos dois lugares.
   **Adotada: (a).** O catálogo é público e cacheado por uma hora, sem saber quem está vendo; ele anunciaria
   teste para quem não é elegível. O Checkout da Stripe já mostra o teste antes do pagamento. A spec deixa a
   landing como decisão do `/analyze`.

5. **Variável de ambiente ou metadado para o código promocional?**
   Opções: (a) `BILLING_PROMOTION_CODES_ENABLED` na `apps/api`; (b) metadado no preço, por plano.
   **Adotada: (a).** Segue o padrão de `BILLING_AUTOMATIC_TAX_ENABLED` (`env.ts:42-43`, `billing.ts:36-38`). O
   código é da conta, não do plano; cupom restrito a um produto se configura na própria Stripe.

6. **O card "Plano atual" mostra o preço com desconto?**
   Opções: (a) não, continua o preço de lista do snapshot; (b) ler `subscription.discounts` e mostrar o valor
   descontado.
   **Adotada: (a).** O corte pede o desconto na Stripe e na fatura, não na aba. (b) muda o snapshot e a regra de
   preço do card, e cupom com duração limitada exigiria lógica de expiração.

7. **O resumo do admin deve separar teste de contratação paga?**
   Opções: (a) só documentar; (b) não gravar `subscriptionActivation` com fatura de valor `0`; (c) contar a
   ativação no fim do teste.
   **Adotada: (a).** (b) perderia as contratações com cupom de 100%, e (c) exige outro evento e outra coleção.
   Fica como pendência de produto no `PAYMENTS.md`.

8. **Desacordo com o corte da spec:** nenhum.
