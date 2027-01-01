# Plano: desistir da compra dentro do prazo legal

Spec: `docs/features/purchase-withdrawal/spec.md`. Âncoras `arquivo:linha` conferidas no commit `2c4f23f7`.
Caminhos abreviados: `API` = `apps/api`, `CONTA` =
`apps/app/app/[locale]/(authenticated)/(common)/(pages)/account`.

# Etapa 1: análise

## 1. Contexto e escopo

A pessoa que compra ou assina precisa conseguir desistir sozinha, na aba de cobrança, e receber o dinheiro de volta.
Hoje nenhum código chama `refunds.create`. O webhook retira o acesso da compra avulsa reembolsada
(`API/app/(routes)/webhooks/payments/route.ts:38-71`), mas uma fatura de assinatura reembolsada não encerra nada: a
assinatura continua cobrando.

**Entra:** os seis itens do corte de MVP da spec.

**Fica de fora:** reembolso parcial, proporcional ou de renovação; disputa; painel de reembolsos no admin; descontar
reembolso da receita; texto jurídico pronto.

| Item | Valor |
|---|---|
| Apps | `apps/api`, `apps/app` (área comum, `/account?tab=billing`). `apps/web`: N/A, nenhuma página atribui reembolso ao portal |
| Pacotes | `sdk`, `payments`, `email`, `internationalization` |
| Modo de produto | `subscription`. Em `simple` ou sem Stripe, nada novo aparece |
| Dependência nova | nenhuma |
| Env nova | `BILLING_WITHDRAWAL_DAYS` (API, opcional) |
| Índice composto novo | nenhum |

### Fontes

Documentação da Stripe lida em 2026-12-29: `docs.stripe.com/refunds`, `/payments/boleto`, `/payments/pix`,
`/api/idempotent_requests` e `/api/subscriptions/cancel`. Tipos conferidos no pacote `stripe` 19.1.0, com a API em
`2025-09-30.clover` (`packages/payments/client.ts:3`). O que ficou sem confirmação está na seção 13.

## 2. Respostas aos pontos em aberto

### 2.1 Quando um pacote conta como gasto

O saldo é um número único por pessoa (`creditBalance/<userId>`,
`API/(shared)/repositories/credit.repository.ts:58-68`). O extrato tem quatro tipos: `purchase`, `debit`, `reversal` e
`refund`. O core não tem crédito de plano, bônus nem ajuste.

**Regra:** o pacote pode ser devolvido quando `saldo atual >= créditos do pacote`. O consumo é atribuído primeiro aos
outros créditos.

| Situação | Resultado |
|---|---|
| Pacote de 100, saldo 100 | devolve |
| Pacote de 100, saldo 70 | recusa, `PAYMENTS_WITHDRAWAL_CREDITS_SPENT` |
| Dois pacotes de 100, gastou 100, saldo 100 | devolve um; depois dele o saldo é 0 e o outro é recusado |
| Fork soma 50 de bônus, pacote de 100, gastou 50, saldo 100 | devolve |
| Saldo negativo | recusa |
| Débito em voo que depois é revertido (`chargeCredits`, `API/(shared)/lib/credits.ts:35-63`) | recusa enquanto o débito vale; volta a aceitar com a reversão |

A corrida entre gastar e desistir se resolve na transação que aceita o pedido. Ela lê e escreve o mesmo documento de
saldo que `stageDebit` (`credit.repository.ts:99-128`), então o Firestore repete a que perder. Quem perde relê o saldo
novo: ou o débito é recusado por falta de saldo, ou a desistência é recusada. A desistência nunca deixa saldo negativo.

### 2.2 Primeira cobrança com valor da assinatura

**Fonte: consulta à Stripe.** `paidInvoice` não guarda a pessoa nem o `payment_intent`
(`API/(shared)/repositories/paid-invoice.repository.ts:37-66`), e o payload de `invoice.paid` também não traz o
`payment_intent`. Gravar um dado novo não atenderia quem pagou antes do deploy.

```ts
stripe.invoices.list(
    { subscription, status: "paid", limit: 100, expand: ["data.payments"] },
    { timeout: 5000, maxNetworkRetries: 0 }
)
```

1. Descarta faturas com `amount_paid === 0` (teste grátis, cupom de 100%).
2. A primeira cobrança é a de menor `created` entre as que sobraram.
3. A data é `invoice.status_transitions.paid_at`. No boleto, é a compensação.
4. Dessa fatura, filtra `payments.data` com `status === "paid"` e `amount_paid > 0`. Tem de restar exatamente um
   pagamento, com `payment.type === "payment_intent"`. Fora disso (paga fora da Stripe, em duas partes, `charge` sem
   intent), não há reembolso automático.
5. `has_more: true` significa mais de 100 faturas pagas. A primeira já passou do teto de 90 dias. Não elegível.

| Caso | Resultado |
|---|---|
| Teste grátis | não elegível durante o teste; elegível a partir da primeira cobrança com valor |
| Troca de plano | é a mesma assinatura: o prazo não recomeça e só a primeira cobrança volta. Se existir outra cobrança com valor, a confirmação avisa que ela não entra (`hasLaterCharges`) |
| Reassinar depois de desistir | assinatura nova, prazo novo, elegível de novo. Não ganha outro teste (`isTrialEligible`, `API/(shared)/lib/billing.ts:53-69`) |
| Pagou antes do deploy | elegível se estiver no prazo. A compra avulsa já guarda `paidAt` e `paymentIntentId` (`purchase.repository.ts:45-72`) |
| Assinatura agendada para terminar | ainda está viva: elegível |
| Assinatura já encerrada | não aparece e a API responde 404. O caminho é o suporte |

### 2.3 Idempotência e retomada

O estado fica em `purchaseWithdrawal/<payment_intent>` (seção 3). A rota e o webhook chegam à mesma chave.

Ordem das operações, sem compensação:

1. **Aceite**, numa transação. Cria o documento com `refundStatus: "requested"`. Na compra avulsa, a mesma transação
   muda a compra para `refunded`, recalcula `user.purchaseAccess` e estorna os créditos.
2. **Assinatura:** cancela na Stripe e chama `reconcileSubscription` com a resposta. O acesso sai antes de a rota
   responder. Depois apaga as prorratas pendentes dessa assinatura (seção 6.5).
3. **Reembolso:** `refunds.list({ payment_intent })`; se algum tem `metadata.withdrawalId`, adota. Senão,
   `refunds.create` com chave de idempotência `withdrawal-refund_<payment_intent>`.
4. Grava `refundId` e a situação.

| Falha | O que acontece |
|---|---|
| Dois cliques ou duas abas | uma transação cria o documento; a outra encontra a compra já `refunded` (ou o documento) e retoma. Os dois lados usam a mesma chave de idempotência |
| Cancelou e o reembolso não saiu | o documento segue `requested`; a retomada pula o cancelamento, já marcado em `accessEndedAt` |
| Cancelou e a limpeza das prorratas falhou | `accessEndedAt` continua vazio; a retomada passa de novo pelo cancelamento, encontra a assinatura `canceled` e segue |
| Cancelamento falhou | o reembolso não é tentado; a retomada recomeça pelo cancelamento |
| Reembolso saiu e a gravação falhou | a retomada encontra o reembolso pelo `metadata` na listagem. O webhook também o grava |
| Chave de idempotência expirada (a Stripe pode apagá-la depois de 24 h) | a listagem por `metadata` vem antes de todo `create` |
| Prazo venceu entre o aceite e a retomada | a retomada não confere prazo |

Quem retoma: um novo `POST` da pessoa ("Tentar de novo") e a fila de tarefas que já existe
(`API/(shared)/lib/jobs/queue.ts`), com esperas de 5 min, 30 min, 2 h e 12 h. A fila só repete com `CRON_SECRET`; sem
ele, sobra o botão. Se as tentativas se esgotam, a tarefa aparece em `/admin/jobs`.

### 2.4 Situação do reembolso

`refundStatus`: `requested` (ainda não criado na Stripe) mais os cinco da Stripe: `pending`, `requires_action`,
`succeeded`, `failed` e `canceled`. A sequência **não é monotônica**: `requires_action` pode ir a `pending` e voltar, e
um `succeeded` pode virar `failed` dias depois. A ordem vem do relógio do evento.

Eventos novos em `STRIPE_WEBHOOK_EVENTS`: `refund.created`, `refund.updated` e `refund.failed`. `charge.refunded` fica
como está. `charge.refund.updated` é obsoleto e não entra.

Regra de escrita (`decideRefundWrite`):

| Gravado | Evento | Decisão |
|---|---|---|
| sem `refundId`, em `requested` | `metadata.withdrawalId` diferente do id do documento **e** `amount` menor que o gravado | ignora |
| sem `refundId` | demais | aplica |
| mesmo id | `event.created` anterior ao gravado | ignora |
| mesmo id, mesmo segundo | gravado final, evento não final | ignora |
| mesmo id | demais | aplica |
| outro id | reembolso criado antes do gravado | ignora |
| outro id | reembolso criado no mesmo segundo ou depois | aplica (reembolso refeito no Dashboard) |

A primeira linha cobre o reembolso parcial que o dono fez no Dashboard antes do pedido: um evento atrasado dele encerraria
a desistência como "Reembolsada" sem devolver o resto.

Finais, só para o desempate: `succeeded`, `failed` e `canceled`. A rota grava com `refund.created` como hora do evento.

**O acesso sai na rota.** O webhook posterior não retira nada de novo: `charge.refunded` encontra a compra terminal
(`decidePurchaseWrite`, `API/(shared)/lib/purchase-state.ts:118-139`), então os créditos saem uma vez só.
`customer.subscription.deleted` encontra a assinatura `canceled` e cai em `terminal`
(`API/(shared)/lib/billing-state.ts:353-388`).

**Reembolso que falha não devolve o acesso.** A tela mostra "Reembolso falhou" e aponta o suporte. Se o dono refizer o
reembolso no Dashboard, o webhook atualiza a linha.

### 2.5 Interações

| Peça | Efeito |
|---|---|
| Churn no admin | sem mudança, a desistência cairia em "Não informado". Ganha a causa `withdrawal`, pelo mesmo mecanismo de comentário de `account_closed` (`API/(shared)/lib/subscription-cancellation.ts:36-49`) |
| Sino | o aviso `subscriptionCanceled` sai uma vez, por `reconcileSubscription`. Texto atual serve ("A sua assinatura terminou"). Nenhum tipo novo |
| E-mails | nenhum e-mail do core dispara no cancelamento. Sai um só, o de confirmação |
| Auditoria e atividade | a assinatura registra `SUBSCRIPTION_END` como hoje. Compra avulsa não é auditada hoje e continua assim |
| Entitlements | nenhuma escrita: o acesso por plano exige assinatura viva (`API/(shared)/lib/plan-access.ts:26-36`) |
| Resumo semanal e receita | não descontam o reembolso, como já avisam |
| Conversão no admin | a compra desfeita continua no mês em que foi paga (`countPaidBetween` usa `paidAt`) |
| Exclusão de conta | completa as desistências `requested` antes de apagar qualquer coisa; o passo `purchases` apaga também os documentos novos |
| Exportação LGPD | bloco opcional `purchaseWithdrawals` |

### 2.6 Autorização

- `requireCommonPanelApi` no `GET` e no `POST`. Personificando, o `GET` funciona e o `POST` recebe 403
  `AUTH_REQUEST_IMPERSONATION_READ_ONLY`, do próprio guard.
- Compra de outra pessoa, inexistente, ou assinatura que não é a do perfil: 404 com o mesmo código. A resposta não
  confirma que o id existe.
- O corpo só diz o alvo. Valor, prazo e `payment_intent` vêm do Firestore ou da Stripe.
- A cobrança é por pessoa, não por organização: `stripeCustomerId` e `subscription` ficam no perfil. Papel na equipe não
  muda nada.
- Rate limit estrito: `/payments/withdrawals`, só `POST` (`API/proxy.ts:95` e `:132`). O casamento é por caminho exato,
  por isso o id vai no corpo.

### 2.7 Modo degradado

| Falta | Comportamento |
|---|---|
| Stripe, `NEXT_PUBLIC_APP_URL` ou modo `simple` | `POST` responde 503 `PAYMENTS_NOT_CONFIGURED`; `GET` responde 200 com `options: []` e as desistências gravadas; a aba continua no placeholder atual |
| Resend | o pedido vale; o e-mail não sai |
| Contato de suporte | o texto pede para falar com o suporte, sem link |
| Eventos `refund.*` no endpoint | a situação fica na última resposta da rota |
| `CRON_SECRET` | sem repetição automática; o botão "Tentar de novo" resolve |
| Stripe fora do ar no `GET` | compras avulsas aparecem; `subscriptionCheckFailed: true` mostra um aviso com "Tentar de novo" |

### 2.8 Prazo

`BILLING_WITHDRAWAL_DAYS`, lida só na API. Inteiro de 0 a 90. Vazia, malformada ou acima de 90 vale 7. `0` desliga:
nenhuma opção aparece, a API recusa com `PAYMENTS_WITHDRAWAL_UNAVAILABLE`, e as desistências já feitas continuam na tela.
O teto é 90 porque o reembolso de Pix só pode ser feito em até 90 dias.

O dia do pagamento não conta. O último dia é `paidAt + N dias`, e a API aceita enquanto

```
agora < paidAt + (N + 1) × 24 h
```

Isso cobre o fim do último dia em qualquer fuso, ao custo de até 24 h a favor da pessoa. Teste com N = 7:
`paidAt + 8 dias − 1 ms` aceita; `paidAt + 8 dias` recusa. O DTO leva `lastDay = paidAt + N dias`, e a tela formata a
data no fuso do navegador (`formatPeriodEnd`).

| Pagamento | Particularidade |
|---|---|
| Cartão | com saldo insuficiente na Stripe, fica `pending` por até 45 dias e depois falha |
| Pix | com saldo insuficiente, falha |
| Boleto | entra em `requires_action`; a Stripe pede os dados bancários por e-mail. A documentação diverge sobre o suporte (seção 13) |
| Moeda sem decimais | `formatPlanPrice` já trata (`packages/shared/utils/helpers/formatPlanPrice.ts`) |
| Valor zero | nada a devolver: não elegível |

## 3. Dados (Firestore)

Coleção nova `purchaseWithdrawal`. Id do documento: `payment_intent`. Fechada ao cliente pela negação padrão das rules.

| Campo | Tipo | Observação |
|---|---|---|
| `userId` | string | dono |
| `kind` | `"purchase" \| "subscription"` | |
| `targetId` | string | `cs_…` ou `sub_…` |
| `invoiceId` | string \| null | só assinatura |
| `name` | string \| null | nome no momento do pedido |
| `amount` | number | menor unidade; passa a ser `refund.amount` quando o reembolso existe |
| `currency` | string | |
| `requestedAt` | Date | |
| `accessEndedAt` | Date \| null | compra: igual a `requestedAt`; assinatura: depois do cancelamento |
| `refundId` | string \| null | |
| `refundStatus` | string | seção 2.4 |
| `refundCreatedAt` | Date \| null | |
| `refundEventAt` | Date \| null | ordenação |
| `failureReason` | string \| null | código da Stripe; nunca sai da API |
| `updatedAt` | Date | |

Consultas: por id (webhook) e por `userId` (igualdade, índice automático). Não tem `deletedAt`. Não aplicar TTL. Não há
backfill.

## 4. Interface

Superfície de operação. Nenhuma tela nova. As skills de design não decidiram nada além do que `docs/DESIGN.md` já fixa:
nenhuma animação nova (o `AlertDialog` já anima) e nenhuma biblioteca. ThinkUI e Uizze não foram consultados.

**Onde fica a ação**

- Compra avulsa e pacote: na tabela "Suas compras", dentro da célula do produto, abaixo do nome. A tabela rola na
  horizontal (`packages/design-system/components/ui/table.tsx:434`), e uma quinta coluna esconderia a ação no celular.
- Assinatura: no `CurrentPlanCard`, segundo botão do `CardFooter`, com uma linha no conteúdo dizendo valor e prazo.
- Situação: seção "Desistências", abaixo do plano e acima dos créditos. Só existe quando há desistência.

**Duas etapas:** o botão "Desistir da compra" abre um `AlertDialog`; o botão destrutivo "Confirmar desistência" envia.

**O que a confirmação diz:** valor, o que se perde (texto por tipo) e que o dinheiro volta pela forma de pagamento usada.
Com `hasLaterCharges`, avisa que as outras cobranças não entram.

**Créditos gastos:** o mesmo botão abre o diálogo explicando o motivo, com o contato do suporte e só "Fechar".

**Selo na tabela:** uma compra desistida já está `refunded`, e a tabela diria "Estornada" mesmo com o reembolso pendente
ou falho. Quando há desistência para a compra, o selo usa a situação do reembolso.

| `refundStatus` | Selo | Texto de apoio | Botão |
|---|---|---|---|
| `requested` | `secondary` | pedido recebido, reembolso ainda não enviado | "Tentar de novo" |
| `pending` | `secondary` | em andamento | não |
| `requires_action` | `warning` | a Stripe mandou e-mail pedindo os dados bancários | não |
| `succeeded` | `success` | devolvido; o banco pode levar alguns dias | não |
| `failed`, `canceled` | `destructive` | suporte | não |

**Foco:** um único diálogo, montado no painel, fora da linha que vai sumir. Cancelar devolve o foco ao botão que abriu.
Depois do sucesso, o foco vai para o título "Desistências" (`tabIndex={-1}`). Durante o envio, `Esc` e o cancelar não
fecham.

**Carregando:** a opção aparece quando a consulta termina, sem esqueleto próprio: o resto da aba não espera por ela.

**Erro da consulta inteira:** `LoadErrorState` no lugar da seção, com nova tentativa.

# Etapa 2: blueprint

## 5. Contrato (`packages/sdk`)

Novo `src/types/payments/withdrawal.ts`, exportado em `types/payments/index.ts`:

```ts
export const WITHDRAWAL_REFUND_STATUSES = [
    "requested",
    "pending",
    "requires_action",
    "succeeded",
    "failed",
    "canceled",
] as const;

/** `requested` means the provider has not created the refund yet; the rest are its own values. */
export type WithdrawalRefundStatus = (typeof WITHDRAWAL_REFUND_STATUSES)[number];

export type WithdrawalKind = "purchase" | "subscription";

/** Something the person can still give back. */
export type WithdrawalOptionDTO = {
    /** The checkout session of a purchase, or the subscription. */
    targetId: string;
    kind: WithdrawalKind;
    name: string | null;
    /** In the smallest unit of `currency`. */
    amount: number;
    currency: string;
    /** Last calendar day to ask, meant for display. */
    lastDay: string;
    /** Credits that leave the balance; `null` when it is not a pack. */
    credits: number | null;
    /** The balance no longer covers the pack, so the refund is not automatic. */
    creditsSpent: boolean;
    /** Charges after the first one stay out of this refund. */
    hasLaterCharges: boolean;
};

export type WithdrawalDTO = {
    targetId: string;
    kind: WithdrawalKind;
    name: string | null;
    amount: number;
    currency: string;
    requestedAt: string;
    refundStatus: WithdrawalRefundStatus;
};

export type WithdrawalsDTO = {
    options: WithdrawalOptionDTO[];
    /** Newest first. */
    withdrawals: WithdrawalDTO[];
    /** The provider did not answer, so a subscription may be missing from `options`. */
    subscriptionCheckFailed: boolean;
};

export type RequestWithdrawalRequest = { targetId: string };
```

Outras mudanças no SDK:

```diff
 // src/types/payments/payments.ts
 export type BillingCancellationOtherCause =
     | "payment_failed"
     | "payment_disputed"
-    | "account_closed";
+    | "account_closed"
+    | "withdrawal";

 // src/types/job/job.ts
     WAITLIST_CONFIRMATION = "waitlistConfirmation",
+    PURCHASE_WITHDRAWAL = "purchaseWithdrawal",

 // src/types/account/account.ts, em AccountDataExportDTO, depois de `purchases`
+    /** Present only for someone who ever withdrew from a purchase. */
+    purchaseWithdrawals?: { items: WithdrawalDTO[]; truncated: boolean };
```

Em `src/actions/payments/action.ts`, `listWithdrawals(): Promise<WithdrawalsDTO>` (`GET`) e
`requestWithdrawal(body): Promise<WithdrawalDTO>` (`POST`), ambos em `/payments/withdrawals`, no molde de `listPurchases`
e `createPurchase`.

## 6. API

### 6.1 Rota `app/(routes)/payments/withdrawals/route.ts`

```jsonc
// GET 200
{ "data": {
  "options": [{ "targetId": "cs_1", "kind": "purchase", "name": "Pacote 100", "amount": 4900, "currency": "brl",
    "lastDay": "2027-01-05T13:00:00.000Z", "credits": 100, "creditsSpent": false, "hasLaterCharges": false }],
  "withdrawals": [{ "targetId": "sub_1", "kind": "subscription", "name": "Pro", "amount": 2990, "currency": "brl",
    "requestedAt": "2026-12-29T12:00:00.000Z", "refundStatus": "pending" }],
  "subscriptionCheckFailed": false } }

// POST { "targetId": "cs_1" } → 200, um WithdrawalDTO
```

| `error.code` | Status | Quando |
|---|---|---|
| `PAYMENTS_NOT_CONFIGURED` | 503 | cobrança desligada |
| `VALIDATION_FAILED` | 400 | `targetId` sem prefixo `cs_` ou `sub_`, ou com mais de 255 caracteres |
| `PAYMENTS_WITHDRAWAL_NOT_FOUND` (novo) | 404 | alvo inexistente ou de outra pessoa; assinatura que não está viva |
| `PAYMENTS_WITHDRAWAL_EXPIRED` (novo) | 409 | fora do prazo |
| `PAYMENTS_WITHDRAWAL_CREDITS_SPENT` (novo) | 409 | saldo menor que o pacote |
| `PAYMENTS_WITHDRAWAL_UNAVAILABLE` (novo) | 409 | recurso desligado, compra não paga ou já estornada, valor zero, sem `payment_intent`, cobrança não identificável |
| `PAYMENTS_PROVIDER_UNAVAILABLE` | 503 | falha antes do aceite |
| `AUTH_REQUEST_IMPERSONATION_READ_ONLY` | 403 | personificação (guard) |

Falha **depois** do aceite não é erro: responde 200 com `refundStatus: "requested"`.

```ts
const REFUSALS: Record<WithdrawalRefusal, [code: string, status: number]> = {
    notFound: ["PAYMENTS_WITHDRAWAL_NOT_FOUND", HTTP_STATUS.NOT_FOUND],
    expired: ["PAYMENTS_WITHDRAWAL_EXPIRED", HTTP_STATUS.CONFLICT],
    creditsSpent: ["PAYMENTS_WITHDRAWAL_CREDITS_SPENT", HTTP_STATUS.CONFLICT],
    unavailable: ["PAYMENTS_WITHDRAWAL_UNAVAILABLE", HTTP_STATUS.CONFLICT],
};

export const GET = requireCommonPanelApi(async (req, ctx) =>
    Response.json({
        data: await listWithdrawals(ctx.subjectProfile, requestIdFrom(req)),
    })
);

export const POST = requireCommonPanelApi(async (req, ctx) => {
    // getStripe() + isBillingEnabled() → 503; parseRequestJson; parseRequestWithdrawal
    const profile = ctx.subjectProfile;
    try {
        const outcome = await acceptWithdrawal(stripe, profile, targetId, new Date());
        if (outcome.kind === "refused") {
            return refuse(...REFUSALS[outcome.reason]);
        }
        if (outcome.kind === "accepted") {
            scheduleWithdrawalConfirmation({ to: ctx.user.email, name: ctx.user.displayName,
                profile, withdrawal: outcome.withdrawal, requestId });
        }
        await advanceWithdrawal(outcome, profile.reference_id, requestId);
        const current = await withdrawalRepository.find(outcome.withdrawal.id);
        return Response.json({ data: toWithdrawalDTO(current ?? outcome.withdrawal) });
    } catch {
        logEvent("payments", "withdrawal-failed", { requestId });
        return refuse("PAYMENTS_PROVIDER_UNAVAILABLE", HTTP_STATUS.SERVICE_UNAVAILABLE);
    }
});
```

`parseRequestWithdrawal` em `(shared)/validation/payments.schema.ts`, com
`z.string().trim().regex(/^(cs|sub)_/).max(255)` e o molde de `parseConfirmCheckout`.

`advanceWithdrawal` fica no arquivo da rota, porque importar a fila dentro de `lib/withdrawals.ts` criaria um ciclo (a
fila importa os handlers):

- `accepted`: `jobQueue.enqueue({ type: PURCHASE_WITHDRAWAL, payload: { withdrawalId }, subjectId: uid, requestId,
  dedupeKey: withdrawalId })` e, com id, `await jobQueue.run(jobId)`. É a primeira tentativa, dentro da requisição. Se
  `enqueue` devolver `null`, chama `completeWithdrawal` direto, engolindo o erro.
- `resumed`: chama `completeWithdrawal` direto, engolindo o erro. **Não use `jobQueue.run` aqui**: uma tarefa em espera
  tem `dueAt` no futuro e seria ignorada, e o botão não faria nada.

`completeWithdrawal` já registra e alerta a própria falha.

### 6.2 Regras puras: `(shared)/lib/withdrawal-state.ts`

```ts
export type WithdrawalRefusal = "notFound" | "expired" | "creditsSpent" | "unavailable";

export type WithdrawablePurchase = {
    id: string; status: string; paidAt: Date | null; paymentIntentId: string | null;
    productName: string; amountTotal: number | null; currency: string | null; credits: number | null;
};

export type StoredWithdrawal = { id: string /* + os campos da seção 3, com Date */ };

export function withdrawalDays(): number;                       // env, seção 2.8
export function lastDayOf(paidAt: Date, days: number): Date;    // paidAt + days
export function isWithinWindow(paidAt: Date, days: number, now: Date): boolean;

/** Ordem: unavailable (dias 0, status !== "paid", sem paidAt, intent, moeda ou valor > 0) → expired → creditsSpent. */
export function purchaseRefusal(purchase: WithdrawablePurchase, balance: number, days: number, now: Date):
    Exclude<WithdrawalRefusal, "notFound"> | null;

export type RefundSnapshot = { id: string; status: WithdrawalRefundStatus; amount: number;
    failureReason: string | null; withdrawalId: string | null /* metadata */; createdAt: Date; eventAt: Date };
export function toRefundSnapshot(refund: Stripe.Refund, eventSeconds: number): RefundSnapshot; // status null ou desconhecido → "pending"
export function decideRefundWrite(stored: StoredWithdrawal, next: RefundSnapshot): "apply" | "skip"; // tabela 2.4
export function toWithdrawalDTO(stored: StoredWithdrawal): WithdrawalDTO;
```

`withdrawalDays` copia o molde de `resolveReengagementConfig` (`(shared)/lib/lifecycle-emails.ts:37-48`).

### 6.3 Repositório: `(shared)/repositories/withdrawal.repository.ts`

`class WithdrawalRepository extends BaseRepository<StoredWithdrawal>`, tabela `purchaseWithdrawal`. Instantes lidos com
`readFirestoreInstant`, como em `subscription-cancellation.repository.ts`.

| Método | O que faz |
|---|---|
| `find(id)` | lê por id ou devolve `null` |
| `stage(tx, withdrawal)` | `tx.create` do documento, para a transação da compra |
| `createOnce(withdrawal)` | transação: devolve `"created"` ou `"exists"` (assinatura) |
| `listByUserId(userId, limit)` | molde de `purchaseRepository.listByUserId`, mais novo primeiro |
| `markAccessEnded(id, at)` | grava `accessEndedAt` |
| `applyRefund(id, snapshot)` | transação com `decideRefundWrite`; devolve `"applied"`, `"skipped"` ou `"missing"`. Atualiza `amount` |
| `markRejected(id, reason, at)` | transação: só se ainda `requested`, grava `failed` e `failureReason` |
| `purgeAllByUserId(userId)` | expurgo |

### 6.4 `purchase.repository.ts`

Refatoração sem mudar comportamento: divida o corpo de `applyTransition` (`:99-182`) em `readTransition(tx, record)`
(todas as leituras) e `writeTransition(tx, record, reads)` (decisão e escritas, devolve `PurchaseTransitionResult`). Tire
de `markRefunded` (`:211-235`) o objeto montado a partir da linha para `refundRecordOf(id, row, eventAt)`.

```ts
/**
 * Takes a paid purchase back at the owner's request. `stage` writes in the same transaction,
 * so the request and the access it removes land together or not at all.
 */
withdraw(input: {
    purchaseId: string; userId: string; at: Date;
    refuse: (purchase: WithdrawablePurchase, balance: number) => WithdrawalRefusal | null;
    stage: (tx: Transaction, purchase: WithdrawablePurchase) => void;
}): Promise<"withdrawn" | WithdrawalRefusal> {
    return this.db.runTransaction(async (tx) => {
        const snap = await tx.get(this.db.collection(this.table).doc(input.purchaseId));
        const row = snap.data();
        if (!row || row.userId !== input.userId) return "notFound";
        const record = refundRecordOf(snap.id, row, input.at);
        const reads = await this.readTransition(tx, record);
        if (!reads.userSnap.exists) return "notFound";
        const purchase = toWithdrawablePurchase(snap.id, row);
        const refusal = input.refuse(purchase, balanceOf(reads.balanceSnap));
        if (refusal) return refusal;
        this.writeTransition(tx, record, reads);
        input.stage(tx, purchase);
        return "withdrawn";
    });
}

listWithdrawable(userId: string): Promise<WithdrawablePurchase[]>; // status "paid" da pessoa, filtrado em memória
```

Todas as leituras vêm antes da primeira escrita, exigência do Firestore. A transação pode rodar mais de uma vez, então
`refuse` e `stage` não têm efeito fora dela.

### 6.5 Orquestração: `(shared)/lib/withdrawals.ts`

```ts
const REFUND_KEY_PREFIX = "withdrawal-refund_";
export type AcceptOutcome =
    | { kind: "accepted" | "resumed"; withdrawal: StoredWithdrawal }
    | { kind: "refused"; reason: WithdrawalRefusal };

export async function acceptWithdrawal(stripe, profile, targetId, now): Promise<AcceptOutcome> {
    const known = await findByTarget(profile.id, targetId);   // listByUserId + find
    if (known) return { kind: "resumed", withdrawal: known };

    const result = targetId.startsWith("cs_")
        ? await acceptPurchase(profile, targetId, now)
        : await acceptSubscription(stripe, profile, targetId, now);
    if (result.kind !== "refused") return result;

    // Two clicks: the loser finds the purchase already taken back by the winner.
    const raced = await findByTarget(profile.id, targetId);
    return raced ? { kind: "resumed", withdrawal: raced } : result;
}
```

- `acceptPurchase`: `purchaseRepository.withdraw` com `refuse: (p, balance) => purchaseRefusal(p, balance,
  withdrawalDays(), now)` e `stage` chamando `withdrawalRepository.stage`, com `accessEndedAt = now`.
- `acceptSubscription`, nesta ordem:
  1. `subscriptionId` do perfil diferente do alvo ou assinatura não viva (`isLiveSubscription`): `notFound`.
  2. Prazo 0: `unavailable`.
  3. `findFirstCharge` (seção 2.2). `null`: `unavailable`. Fora do prazo: `expired`. Erro da Stripe propaga e a rota
     responde 503.
  4. Nome de `planLabelRepository.find(priceId)`, ou `null`.
  5. `createOnce`. `"exists"` vira `resumed`.

```ts
export async function completeWithdrawal(id: string, requestId: string | null): Promise<void> {
    const withdrawal = await withdrawalRepository.find(id);
    if (!withdrawal || withdrawal.refundStatus !== "requested") return;
    try {
        const stripe = getStripe();
        if (!stripe) throw new Error("payments-not-configured");
        if (withdrawal.kind === "subscription" && !withdrawal.accessEndedAt) {
            await endSubscription(stripe, withdrawal, requestId);
        }
        await refund(stripe, withdrawal, requestId);
    } catch (error) {
        await alertEvent("payments", "withdrawal-incomplete", { requestId, reason: /* error.type ?? error.name */ });
        throw error;
    }
}

/** Throwing is what sends the job back to the queue. */
export const runPurchaseWithdrawal: JobHandler<JobType.PURCHASE_WITHDRAWAL> = async ({ withdrawalId }) => {
    await completeWithdrawal(withdrawalId, null);
    return { kind: "done" };
};
```

`endSubscription`:

1. `stripe.subscriptions.cancel(id, { cancellation_details: { comment: WITHDRAWAL_CANCELLATION_COMMENT } })`.
2. Se lançar: `subscriptions.retrieve(id)`. Status `canceled`, usa a resposta e segue. Se o erro original for
   `resource_missing` e o `retrieve` também falhar assim, segue sem assinatura. Outro caso, relança o erro original.
3. Com a assinatura em mãos, `reconcileSubscription(stripe, { type: "withdrawal", createdSeconds, dedupeKey:
   "withdrawal_<id>" }, subscription, requestId)`.
   ⚠️ `createdSeconds` é `subscription.ended_at ?? agora`. **Não use `canceled_at`**: numa assinatura com término
   agendado ele guarda a data do agendamento, a escrita seria descartada como `stale` e o acesso não sairia.
4. Com a assinatura em mãos, `dropPendingProrations(stripe, subscription)`. A Stripe mantém itens de fatura pendentes
   depois do cancelamento imediato e os cobra no fim do período (comentário de `subscriptions.cancel` nos tipos do SDK).
   O portal criado pelo `stripe-setup` usa `create_prorations` (`API/scripts/stripeSetupAccount.mjs:420`), então quem
   trocou de plano dentro do prazo tem um item desses.
5. `markAccessEnded`.

```ts
const pending = await stripe.invoiceItems.list({ customer: idOf(subscription.customer), pending: true, limit: 100 });
for (const item of pending.data) {
    if (item.parent?.subscription_details?.subscription === subscription.id) {
        await stripe.invoiceItems.del(item.id); // resource_missing conta como apagado; outro erro propaga
    }
}
```

Não troque isso por `invoice_now` com `prorate` no cancelamento: os dois geram uma fatura final, que pode ser cobrada.

`refund`:

```ts
const listed = await stripe.refunds.list({ payment_intent: withdrawal.id, limit: 100 });
let refund = listed.data.find((item) => item.metadata?.withdrawalId === withdrawal.id);
try {
    refund ??= await stripe.refunds.create(
        { payment_intent: withdrawal.id, reason: "requested_by_customer", metadata: { withdrawalId: withdrawal.id } },
        { idempotencyKey: `${REFUND_KEY_PREFIX}${withdrawal.id}` }
    );
} catch (error) {
    // Só type === "StripeInvalidRequestError" é definitivo. Os demais (rede, 5xx, 401, 403, 429, idempotência) relançam.
    // code === "idempotency_key_in_use" também relança, seja qual for o type: outro pedido está criando este reembolso.
    // code === "charge_already_refunded": lista de novo e adota o mais recente que não esteja failed nem canceled.
    // Sem o que adotar, ou outro code: markRejected(id, code) + alertEvent("payments", "withdrawal-refund-rejected"), e retorna.
}
await withdrawalRepository.applyRefund(withdrawal.id, toRefundSnapshot(refund, refund.created));
```

Sem `amount`, a Stripe devolve o que resta da cobrança.

`listWithdrawals(profile, requestId)`:

- lê as desistências sempre;
- com cobrança desligada ou prazo 0, `options: []`;
- compras: `listWithdrawable`, sem as que já têm desistência. Lê o saldo só se houver pacote. `purchaseRefusal` igual a
  `null` ou `"creditsSpent"` vira opção; o resto some;
- assinatura viva sem desistência: `findFirstCharge` no prazo vira opção. Erro da Stripe: `subscriptionCheckFailed: true`
  e log `withdrawal-check-failed`.

### 6.6 Arquivos existentes

```diff
 // packages/payments/account-setup.ts
     "charge.refunded",
+    "refund.created",
+    "refund.updated",
+    "refund.failed",

 // API/app/(routes)/webhooks/payments/route.ts, em dispatch
+        case "refund.created":
+        case "refund.updated":
+        case "refund.failed": {
+            await recordRefund(event, event.data.object, requestId);
+            break;
+        }
```

`recordRefund`: `idOf(refund.payment_intent)`; sem intent ou com resultado `missing`, só registra
`webhook-refund-unmatched`. Senão, `applyRefund(intent, toRefundSnapshot(refund, event.created))` e o log
`webhook-refund-reconciled` com `eventType`, `status`, `result` e `requestId`.

```diff
 // API/(shared)/lib/subscription-cancellation.ts
 export const PRODUCT_CANCELLATION_COMMENT = "account_closed_by_product";
+export const WITHDRAWAL_CANCELLATION_COMMENT = "withdrawn_within_legal_period";
+const CAUSE_BY_COMMENT = new Map<string, BillingCancellationOtherCause>([
+    [PRODUCT_CANCELLATION_COMMENT, "account_closed"],
+    [WITHDRAWAL_CANCELLATION_COMMENT, "withdrawal"],
+]);
 // causeOf: sem `feedback`, usa CAUSE_BY_COMMENT.get(details?.comment ?? "") ?? "requested"
 // mergeCancellation: keepsOwnRequest vale para "account_closed" e "withdrawal"

 // API/(shared)/lib/jobs/{types,handlers}.ts
+    [JobType.PURCHASE_WITHDRAWAL]: { withdrawalId: string };
+    [JobType.PURCHASE_WITHDRAWAL]: runPurchaseWithdrawal,

 // API/proxy.ts
     "/payments/portal",
+    "/payments/withdrawals",
 // STRICT_RATE_LIMITED_METHODS
+    ["/payments/withdrawals", ["POST"]],

 // API/env.ts, server e runtimeEnv (`|| undefined`)
+        // Whole days, 0 to 90, a person has to give a purchase back. 0 turns it off. Empty or
+        // malformed means 7.
+        BILLING_WITHDRAWAL_DAYS: z.string().optional(),
```

`account-erasure.ts`, no começo de `cancelBilling` (`:210`):

```ts
const open = await withdrawalRepository.listOpenByUserId(profile.id); // refundStatus === "requested"
for (const withdrawal of open) await completeWithdrawal(withdrawal.id, requestId);
// qualquer uma ainda "requested", ou erro → { step: "billing", status: "failed", reason: "withdrawal-pending" }
```

- Precisa de `requestId` como segundo argumento de `cancelBilling` e de `listOpenByUserId` no repositório (filtro em
  memória sobre a consulta por `userId`).
- Se uma das desistências era da assinatura do perfil, pula o `cancelSubscriptionForErasure`: `input.profile` é um
  retrato antigo e ainda diz que ela está viva.
- Passo `purchases` (`:275-277`): soma `purchaseRepository.purgeAllByUserId` e `withdrawalRepository.purgeAllByUserId`.
  Nenhum nome de passo novo.

`account-export.ts`: lê `withdrawalRepository.listByUserId(profile.id, EXPORT_MAX_RECORDS)` no `Promise.all` e acrescenta
`purchaseWithdrawals`, com itens passados por `toWithdrawalDTO`, só quando houver algum.

### 6.7 E-mail

- `packages/email/templates/withdrawal-confirmation.tsx`, no molde de `security-alert.tsx`:
  `WithdrawalConfirmationData = { name; kind: WithdrawalKind; productName: string | null; amount: number; currency:
  string; requestedAt: string; billingUrl?: string }`. Declare a união de `kind` no próprio arquivo: `@repo/email` não
  depende do SDK. O valor usa `formatPlanPrice`.
- `previews/withdrawal-confirmation.{en,es}.tsx`, `withdrawalConfirmationPreviewData` em `preview-data.ts`, e as entradas
  em `__tests__/previews.test.tsx` e `__tests__/templates.test.tsx`.
- `API/(shared)/lib/withdrawal-email.ts`: `scheduleWithdrawalConfirmation(input)`, no molde de `security-alerts.ts`:
  retorna cedo sem `isEmailEnabled()` ou sem endereço, envia em `after()`, nunca lança. Idioma por `lifecycleEmailLocale`,
  `billingUrl` por `billingReturnUrl(locale)`, `idempotencyKey: "withdrawal/<id>"`.

## 7. App

```
apps/app/shared/lib/queryKeys.ts                    + payments.withdrawals()
CONTA/(hooks)/useListWithdrawals.tsx                novo: fetchWithdrawals + useListWithdrawals (useAuthorizedQuery)
CONTA/(hooks)/useWithdrawalMutation.tsx             novo
CONTA/(components)/WithdrawalButton.tsx             novo
CONTA/(components)/WithdrawalDialog.tsx             novo
CONTA/(components)/AccountWithdrawalsSection.tsx    novo
CONTA/(components)/withdrawalStatus.ts              novo: selo por situação
CONTA/(components)/AccountBillingPanel.tsx          consulta, diálogo único, botão no plano, seção
CONTA/(components)/AccountPurchasesSection.tsx      botão e selo na linha
```

- `useWithdrawalMutation`: `mutationFn: (targetId) => apiClient.payments.requestWithdrawal({ targetId })`. `onSuccess`
  mostra `successAlert(requested)`; `onError`, `errorAlert` com `FormattedError`/`handleClientError`. `onSettled`
  **devolve** o `Promise.all` de `invalidateQueries` para `payments.withdrawals()`, `payments.purchases()`,
  `payments.credits()` (prefixo do extrato) e `account.me()`. Assim `isPending` só acaba com a tela atualizada, e uma
  recusa por prazo ou crédito também atualiza as opções. Não invalide `payments.all`: refaria o catálogo na Stripe.
- `AccountBillingPanel` guarda `const [selected, setSelected] = useState<WithdrawalOptionDTO | null>(null)`. Os hooks vêm
  antes dos `return` antecipados (`:470-475`).
- `WithdrawalButton` recebe `option`, `name`, `disabled` e `onSelect`. `size="sm" variant="outline"` na tabela;
  `variant="ghost"` no plano. `aria-label` com o nome do produto. `disabled` = `actionsDisabled`, que já cobre
  personificação.
- No plano, `name` é o `planName` que o card já calcula. O diálogo e a seção usam `option.name ?? billingCopy.unknownPlan`.
  O pai passa o nome da tela para o diálogo.
- `WithdrawalDialog` é um `AlertDialog` controlado. Confirmar é `Button` com `loading`, e não `AlertDialogAction`, que
  fecharia antes da resposta (mesmo desenho de `packages/design-system/components/ui/action-menu.tsx`).
  `onCloseAutoFocus` com `preventDefault`: sucesso foca o título da seção; nos demais casos, o botão de origem, se ainda
  estiver no documento, ou o título da aba.
- `CardFooter` do plano ganha `flex-wrap gap-2`.
- Suporte: `getBrand().supportEmail` de `@repo/next-config/brand`, como link `mailto:`. Sem valor, o texto sem link.
- `AccountPurchasesSection` ganha as props obrigatórias `withdrawals: WithdrawalsDTO | undefined` e `onWithdraw`.
  Atualize os `render` do teste existente.

## 8. Textos nos três idiomas

### `billing.withdrawals`, em `translations/apps/app/pages/common/account.ts`

| Chave | pt-br | en | es |
|---|---|---|---|
| `action` | Desistir da compra | Withdraw from purchase | Desistir de la compra |
| `actionLabel` | Desistir da compra: {name} | Withdraw from purchase: {name} | Desistir de la compra: {name} |
| `availableUntil` | Você pode desistir até {date}. | You can withdraw until {date}. | Puedes desistir hasta el {date}. |
| `planAvailableUntil` | Até {date}, você pode desistir e receber {amount} de volta. | Until {date}, you can withdraw and get {amount} back. | Hasta el {date}, puedes desistir y recuperar {amount}. |
| `checkError` | Não foi possível verificar o prazo de desistência da assinatura. | We couldn't check the withdrawal period of your subscription. | No pudimos comprobar el plazo para desistir de la suscripción. |
| `loadError` | Não foi possível carregar as desistências. | We couldn't load your withdrawals. | No pudimos cargar tus desistimientos. |
| `requested` | Pedido de desistência recebido. | Withdrawal request received. | Recibimos tu solicitud de desistimiento. |
| `dialog.title` | Desistir de {name}? | Withdraw from {name}? | ¿Desistir de {name}? |
| `dialog.refund` | Você recebe {amount} de volta, pela mesma forma de pagamento. | You get {amount} back through the same payment method. | Recuperas {amount} por el mismo medio de pago. |
| `dialog.losesPurchase` | O acesso ao que a compra liberou termina agora. | Access to what this purchase unlocked ends now. | El acceso a lo que habilitó la compra termina ahora. |
| `dialog.losesCredits` | Os créditos do pacote ({count}) saem do seu saldo agora. | The credits in this pack ({count}) leave your balance now. | Los créditos del paquete ({count}) salen de tu saldo ahora. |
| `dialog.losesSubscription` | A assinatura e o acesso aos recursos do plano terminam agora. Não haverá nova cobrança. | Your subscription and access to the plan's features end now. You won't be charged again. | La suscripción y el acceso a las funciones del plan terminan ahora. No habrá más cobros. |
| `dialog.laterCharges` | Só a primeira cobrança é devolvida. Para as outras, fale com o suporte. | Only the first charge is refunded. Contact support about the others. | Solo se devuelve el primer cobro. Para los demás, contacta con soporte. |
| `dialog.confirm` | Confirmar desistência | Confirm withdrawal | Confirmar desistimiento |
| `dialog.cancel` | Manter a compra | Keep purchase | Mantener la compra |
| `spent.title` | Este pacote já foi usado | This pack has been used | Este paquete ya se usó |
| `spent.description` | Seu saldo é menor que os créditos do pacote, então o reembolso não é automático. Fale com o suporte para pedir uma análise. | Your balance is lower than the credits in this pack, so the refund isn't automatic. Contact support to have it reviewed. | Tu saldo es menor que los créditos del paquete, así que el reembolso no es automático. Contacta con soporte para que lo revisen. |
| `spent.close` | Fechar | Close | Cerrar |
| `support` | Falar com o suporte | Contact support | Contactar con soporte |
| `section.title` | Desistências | Withdrawals | Desistimientos |
| `section.requestedOn` | Pedido em {date} | Requested on {date} | Solicitado el {date} |
| `section.retry` | Tentar de novo | Try again | Intentar de nuevo |
| `section.retryLabel` | Tentar de novo o reembolso: {name} | Try the refund again: {name} | Intentar de nuevo el reembolso: {name} |
| `status.requested` | Pedido recebido | Request received | Solicitud recibida |
| `status.pending` | Reembolso em andamento | Refund in progress | Reembolso en curso |
| `status.requires_action` | Faltam seus dados | Details needed | Faltan tus datos |
| `status.succeeded` | Reembolsada | Refunded | Reembolsada |
| `status.failed` | Reembolso falhou | Refund failed | El reembolso falló |
| `status.canceled` | Reembolso cancelado | Refund canceled | Reembolso cancelado |
| `hints.requested` | Seu pedido está registrado, mas o reembolso ainda não foi enviado. | Your request is on record, but the refund hasn't been sent yet. | Tu solicitud está registrada, pero el reembolso aún no se envió. |
| `hints.pending` | O reembolso está sendo processado. | The refund is being processed. | El reembolso se está procesando. |
| `hints.requires_action` | Confira seu e-mail: a Stripe pediu os dados bancários para devolver o valor. | Check your email: Stripe asked for the bank details needed to return the money. | Revisa tu correo: Stripe te pidió los datos bancarios para devolver el importe. |
| `hints.succeeded` | O valor foi devolvido. O banco pode levar alguns dias para mostrar. | The money was returned. Your bank may take a few days to show it. | El importe fue devuelto. El banco puede tardar unos días en mostrarlo. |
| `hints.failed` | O valor não foi devolvido. Fale com o suporte para receber de outra forma. | The money was not returned. Contact support to receive it another way. | El importe no fue devuelto. Contacta con soporte para recibirlo de otra forma. |
| `hints.canceled` | O reembolso foi cancelado e o valor não foi devolvido. Fale com o suporte. | The refund was canceled and the money was not returned. Contact support. | El reembolso se canceló y el importe no fue devuelto. Contacta con soporte. |

### `apiErrors`, em `translations/packages/shared/utils.ts`

| Código | pt-br | en | es |
|---|---|---|---|
| `PAYMENTS_WITHDRAWAL_NOT_FOUND` | Não encontramos esta compra na sua conta. | We couldn't find this purchase in your account. | No encontramos esta compra en tu cuenta. |
| `PAYMENTS_WITHDRAWAL_EXPIRED` | O prazo para desistir desta compra terminou. | The period to withdraw from this purchase has ended. | El plazo para desistir de esta compra terminó. |
| `PAYMENTS_WITHDRAWAL_CREDITS_SPENT` | Os créditos deste pacote já foram usados. Fale com o suporte para pedir uma análise. | The credits in this pack have been used. Contact support to have it reviewed. | Los créditos de este paquete ya se usaron. Contacta con soporte para que lo revisen. |
| `PAYMENTS_WITHDRAWAL_UNAVAILABLE` | Esta compra não aceita desistência automática. Fale com o suporte. | This purchase can't be withdrawn automatically. Contact support. | Esta compra no admite el desistimiento automático. Contacta con soporte. |

### Admin

| Arquivo e chave | pt-br | en | es |
|---|---|---|---|
| `admin/home.ts`, `causes.withdrawal` | Desistência no prazo legal | Withdrawal within the legal period | Desistimiento dentro del plazo legal |
| `admin/backgroundJobs.ts`, `typeLabels.purchaseWithdrawal` | Reembolso de desistência | Withdrawal refund | Reembolso por desistimiento |
| `admin/backgroundJobs.ts`, `description` | Tarefas que esgotaram as tentativas. Corrija a causa e tente de novo. | Jobs that ran out of attempts. Fix the cause, then try again. | Tareas que agotaron los intentos. Corrige la causa e inténtalo de nuevo. |

### `withdrawalConfirmation`, em `translations/packages/email/index.ts`

| Chave | pt-br | en | es |
|---|---|---|---|
| `subject` | Recebemos sua desistência em {brand} | We received your withdrawal at {brand} | Recibimos tu desistimiento en {brand} |
| `preview` | Seu pedido de desistência em {brand} foi registrado | Your withdrawal request at {brand} is on record | Tu solicitud de desistimiento en {brand} quedó registrada |
| `title` | Olá, {name} | Hi, {name} | Hola, {name} |
| `bodyPurchase` | Recebemos seu pedido para desistir de {product}. O acesso ao que a compra liberou terminou. | We received your request to withdraw from {product}. Access to what the purchase unlocked has ended. | Recibimos tu solicitud para desistir de {product}. El acceso a lo que habilitó la compra terminó. |
| `bodySubscription` | Recebemos seu pedido para desistir de {product}. A assinatura será encerrada e não haverá nova cobrança. | We received your request to withdraw from {product}. The subscription will end and you won't be charged again. | Recibimos tu solicitud para desistir de {product}. La suscripción terminará y no habrá más cobros. |
| `unnamedProduct` | sua assinatura | your subscription | tu suscripción |
| `amount` | Valor a devolver: {amount} | Amount to be returned: {amount} | Importe a devolver: {amount} |
| `requestedAt` | Pedido registrado em {when} (UTC) | Request recorded on {when} (UTC) | Solicitud registrada el {when} (UTC) |
| `refundNote` | O dinheiro volta pela mesma forma de pagamento. Se você pagou com boleto, a Stripe pode pedir seus dados bancários por e-mail. | The money goes back through the same payment method. For some methods, Stripe may ask for your bank details by email. | El dinero vuelve por el mismo medio de pago. Para algunos medios, Stripe puede pedirte los datos bancarios por correo. |
| `cta` | Acompanhar o reembolso | Follow the refund | Seguir el reembolso |

## 9. Documentação

| Arquivo | Mudança |
|---|---|
| `docs/PAYMENTS.md:841-843` | troque "Reembolso programático" e a frase do Customer Portal pela seção "Desistência da compra": prazo, elegibilidade, ordem, situações, modo degradado |
| `docs/PAYMENTS.md:829-839` | tire "reembolso" e "reembolso pela UI" de "Fora do corte"; deixe parcial, proporcional, de renovação e painel no admin |
| `docs/PAYMENTS.md` (Dados `:129-150`, eventos `:178-192`, cancelamentos `:158-176`, exclusão e exportação) | coleção `purchaseWithdrawal`, três eventos, causa `withdrawal`, passo `billing` e bloco novo |
| `docs/PAYMENTS.md` ("Créditos por uso") | regra da seção 2.1 e o aviso para o fork que criar crédito de outra origem |
| `docs/PRE-PRODUCTION.md:757`, `:862` | tire o reembolso da configuração do portal |
| `docs/PRE-PRODUCTION.md`, item 12 | acrescente as pendências da seção 12 |
| `docs/PRE-PRODUCTION.md:786`, `:940`, `:1195-1197` | cite os `refund.*`; "Nenhum evento novo" deixa de valer |
| `docs/PRE-PRODUCTION.md:1699` | passo `billing` também completa desistências |
| `docs/delivery/05-legal-policies.md:155-166` | o core tem desistência em 7 dias; reembolso fora dela continua manual |
| `docs/FORKING.md` | linha da env na tabela (`:918`); subseção curta com o aviso de que a UE pede 14 dias; `NEXT_PUBLIC_APP_SUPPORT_EMAIL` (`:308`, `:899`) agora é lida pela `app` |
| `docs/SECURITY.md:250` | 34 caminhos; inclua `/payments/withdrawals`, só `POST` |
| `docs/ROPA.md:78-81` | coleção nova, apagada com a conta |
| `.claude/skills/payments-flow/SKILL.md:3`, `:83-86` | portal não reembolsa; aponte para `lib/withdrawals.ts` |
| `apps/api/.env.example`, `scripts/vercel-provision/.env.example` | `BILLING_WITHDRAWAL_DAYS=""`, com comentário só no primeiro |
| `scripts/vercel-provision/variables.mjs:39`, `scripts/env-doctor/rules.mjs:248` | nome da env nas duas listas |
| `scripts/env-doctor/rules.mjs:185-190` | `empty` do suporte: "o formulário de contato fica indisponível e a desistência de compra não mostra contato" |

Não edite a spec, `specs/reference/AUDIT.md` nem o `BACKLOG.md`.

## 10. Regressão

| O que muda | Chamadores | Risco |
|---|---|---|
| `purchaseRepository.applyTransition` e `markRefunded` (divisão interna) | `billing-sync.ts`, webhook | mesma assinatura; `purchaseRepository.test.ts` e `purchaseTransactions.emulator.test.ts` têm de passar sem edição |
| `STRIPE_WEBHOOK_EVENTS` | `dispatch` (o `never` do `default` quebra o `typecheck` sem os `case`), `stripe-setup.mjs`, `stripeSetupAccount.mjs` | endpoint existente passa a acusar `missing events` |
| `BillingCancellationOtherCause` | dicionário `causes` e `BillingCancellationsCard.tsx` | `typecheck` cobra o texto |
| `JobType` | `jobHandlers`, `typeLabels` | `typecheck` cobra os dois |
| `jobHandlers` importa `withdrawals.ts` | tudo que importa a fila: `welcomeEmail*.test.ts`, `waitlistRoutes.test.ts`, `jobQueue.test.ts`, `cronJobsRoute.test.ts`, `jobsAdminRoutes.test.ts` e os de cadastro | a fila passa a puxar `@repo/payments` e repositórios. Onde quebrar, acrescente `vi.mock("@/(shared)/lib/withdrawals", …)` |
| `cancelBilling` e passo `purchases` | `accountErasure.test.ts`, `accountDeletionRoute.test.ts`, `accountErasureStorage.emulator.test.ts`, `organizationRecordsAccount.test.ts`, `organizationOwnerExitArchivedMember.test.ts` | mock do repositório novo |
| `buildAccountDataExport` | `accountExportRoute.test.ts`, `organizationRecords*.test.ts` | idem; sem desistência o arquivo é o mesmo de hoje |
| `causeOf`, `mergeCancellation` | webhook, exclusão, arquivamento | os casos de `account_closed` não mudam |
| `AccountPurchasesSection`, `AccountBillingPanel` | testes do app | props novas e mock de `useListWithdrawals` |

`cancelSubscriptionForErasure` não muda. O arquivamento pelo admin não completa desistências; a tarefa da fila continua.

## 11. Testes e ordem de trabalho

| Nível | Arquivo | Prova |
|---|---|---|
| unitário | `API/__tests__/withdrawalState.test.ts` | prazo (limites ± 1 ms, N = 0, 7, 14, 90), env vazia e malformada, cada recusa e a ordem delas, toda a tabela de `decideRefundWrite`, status desconhecido |
| unitário | `API/__tests__/withdrawals.test.ts` (Stripe falsa e repositórios mockados) | primeira cobrança: teste grátis, duas faturas, `has_more`, dois pagamentos, sem intent. Ordem cancelar e reembolsar. Falha do cancelamento não reembolsa. Prorrata pendente da assinatura é apagada, e a de outra assinatura fica. Retomada não cancela de novo. Adoção por `metadata`. `charge_already_refunded`. Erro definitivo × transitório, com `idempotency_key_in_use` entre os transitórios. `ended_at`, não `canceled_at` |
| rota | `API/__tests__/paymentsWithdrawalsRoute.test.ts` | cada linha da tabela de erros, personificação, 200 com `requested`, retomada fora do prazo, e-mail só no aceite, `GET` com cobrança desligada e com Stripe fora |
| rota | `paymentsWebhookRoute.test.ts` | três eventos, sem documento, payload assinado de `refund.failed` |
| rota | `proxyFeedbackBudget.test.ts` como molde | `POST` estrito, `GET` fora |
| emulador | `API/__tests__/withdrawalTransactions.emulator.test.ts` | prova o que o mock não prova, a serialização das transações: dois aceites simultâneos (um documento, um lançamento de estorno); débito contra desistência em rodadas repetidas (saldo nunca negativo); aceite contra `markRefunded` (créditos saem uma vez) |
| existentes | cancelamento, exclusão, exportação, `stripeSetup*` | linhas novas |
| componente | `apps/app/__tests__/withdrawalDialog.test.tsx`, `accountWithdrawalsSection.test.tsx`, os dois de cobrança | textos por tipo, créditos gastos com e sem suporte, clique duplo, foco, selo falho na tabela, botão desabilitado na personificação |
| hook | `apps/app/__tests__/withdrawalHooks.test.tsx` | invalidações no sucesso e no erro |
| e-mail | `previews` e `templates` | três idiomas, valor em BRL e JPY, sem nome de produto |
| i18n | `parity.test.ts` | paridade |

Commits, um por pacote:

1. `feat(sdk): add purchase withdrawal contract`
2. `feat(payments): subscribe to refund events`
3. `feat(internationalization): add purchase withdrawal texts`
4. `feat(email): add withdrawal confirmation email`
5. `feat(api): add withdrawal window and refund rules` (env, `withdrawal-state`, schema)
6. `feat(api): record withdrawals with the purchase transition` (repositórios)
7. `feat(api): add withdrawals route with retry` (orquestração, fila, e-mail, rate limit, causa do cancelamento)
8. `feat(api): track refund status from webhooks`
9. `feat(api): cover withdrawals in account erasure and export`
10. `feat(app): let people withdraw from a purchase`
11. `chore: declare BILLING_WITHDRAWAL_DAYS in env tooling`
12. `docs(payments): document purchase withdrawal`

Os textos vêm antes da API e do app porque o `typecheck` depende das chaves. O commit 2 sozinho não passa no `typecheck`
da API; o 8 fecha.

## 12. Critérios de aceite, roteiro do `/test` e pendências

### Critérios de aceite

- [ ] **1. Ação visível no prazo**
  Compra avulsa paga, pacote pago e assinatura viva com primeira cobrança no prazo mostram "Desistir da compra" e a
  data do último dia. Compra pendente, falha, estornada ou de valor zero não mostra nada.

- [ ] **2. Fora do prazo, sem ação e com recusa na API**
  Com N = 7, uma compra paga há 9 dias não mostra a ação. Um `POST` direto responde 409 `PAYMENTS_WITHDRAWAL_EXPIRED` e
  nenhum documento é criado. O limite exato é `paidAt + 8 dias`: um milissegundo antes aceita, no instante recusa.

- [ ] **3. Confirmação em duas etapas**
  O primeiro clique não chama a API. O diálogo diz o valor formatado no idioma e o que a pessoa perde, com texto próprio
  para compra, pacote e assinatura. "Manter a compra" e `Esc` fecham sem efeito e devolvem o foco ao botão.

- [ ] **4. Compra avulsa desfeita pela pessoa**
  Uma compra de hoje é desfeita sem suporte. A Stripe recebe um `refunds.create` sem `amount`, a compra vira `refunded`,
  os recursos somem de `purchaseAccess` e o produto volta a poder ser comprado.

- [ ] **5. Pacote desfeito**
  Com saldo suficiente, os créditos saem na mesma transação, com um lançamento `refund_<sessionId>` no extrato. O
  `charge.refunded` que chega depois não cria outro lançamento.

- [ ] **6. Créditos já gastos**
  Com saldo menor que o pacote, o botão abre a explicação e o contato do suporte, sem botão de confirmar. A API responde
  409 `PAYMENTS_WITHDRAWAL_CREDITS_SPENT`. Sem e-mail de suporte configurado, o texto aparece sem link.

- [ ] **7. Gasto e desistência simultâneos**
  Um débito e uma desistência ao mesmo tempo nunca deixam saldo negativo. Só uma das operações vale.

- [ ] **8. Assinatura desfeita**
  A assinatura é cancelada na Stripe na mesma requisição, o perfil fica `canceled` antes da resposta e a rota que exige
  plano passa a negar. Vale também para assinatura com término já agendado. Nenhuma cobrança nova é gerada, nem a
  prorrata pendente de uma troca de plano feita dentro do prazo.

- [ ] **9. Primeira cobrança depois do teste grátis**
  Durante o teste, a ação não aparece. Depois da primeira fatura com valor, aparece com a data e o valor dela, e a
  fatura de valor zero é ignorada.

- [ ] **10. Troca de plano e nova assinatura**
  Trocar de plano não reabre o prazo; com outra cobrança com valor, o diálogo avisa que ela não entra. Quem desiste e
  assina de novo tem prazo novo, sem outro teste grátis.

- [ ] **11. Um reembolso só**
  Clique duplo, duas abas e dois `POST` simultâneos geram um documento e um reembolso. Os dois recebem 200 com o mesmo
  alvo.

- [ ] **12. Falha parcial é completada**
  Se o cancelamento ou o reembolso falha por erro transitório, a resposta é 200 com `requested`. "Tentar de novo"
  executa só o que faltou, mesmo com o prazo vencido. Com `CRON_SECRET`, `GET /cron/jobs` completa sozinho.

- [ ] **13. Situação do reembolso na aba**
  "Desistências" lista compra e assinatura com a situação atual. `requires_action` manda conferir o e-mail. Eventos
  repetidos ou fora de ordem não fazem a situação voltar. O evento de um reembolso parcial anterior ao pedido não
  encerra a desistência.

- [ ] **14. Reembolso que falhou aparece como falho**
  Depois de `refund.failed`, inclusive após um `succeeded`, a seção e o selo da tabela dizem "Reembolso falhou", com o
  contato do suporte. O acesso não volta. Uma recusa definitiva da Stripe na criação leva ao mesmo estado e gera alerta.

- [ ] **15. E-mail de confirmação**
  Sai um e-mail por desistência, no idioma da pessoa, com produto, valor e horário. Retomar não manda outro. Sem Resend,
  o pedido é aceito do mesmo jeito.

- [ ] **16. Autorização**
  Alvo de outra pessoa responde 404 igual ao inexistente. Admin personificando vê as opções com o botão desabilitado, e
  o `POST` responde 403 `AUTH_REQUEST_IMPERSONATION_READ_ONLY`.

- [ ] **17. Prazo configurável**
  Vazia, `abc`, `-1` ou `91` valem 7. `14` muda a data. `0` remove as ações e mantém as desistências antigas na tela.

- [ ] **18. Modo degradado**
  Sem Stripe ou em `simple`, a aba fica como hoje, o `GET` responde 200 e o `POST`, 503 `PAYMENTS_NOT_CONFIGURED`. Com a
  Stripe fora do ar, as compras avulsas continuam e um aviso cobre a assinatura.

- [ ] **19. Admin**
  Uma assinatura desfeita aparece em "Outros encerramentos" como "Desistência no prazo legal", e não em "Não informado".
  Quem já tinha informado um motivo mantém o motivo.

- [ ] **20. Conta e dados**
  Excluir a conta completa a desistência em aberto antes de apagar; se não conseguir, responde 503
  `ACCOUNT_DELETION_BILLING_FAILED` e nada é apagado. A exportação traz `purchaseWithdrawals` só para quem desistiu.

- [ ] **21. Interface**
  O fluxo funciona só com teclado, em 390 px e 1440 px, claro e escuro, nos três idiomas, com nome de produto longo e
  sem a ação ficar fora da tela no celular.

- [ ] **22. Documentação**
  `PAYMENTS.md`, `PRE-PRODUCTION.md` e a skill `payments-flow` não atribuem reembolso ao Customer Portal. `FORKING.md`
  avisa dos 14 dias da União Europeia. Uma busca por "Customer Portal" perto de "reembolso" não acha a orientação antiga.

### Como produzir cada estado sem sandbox

Suba os emuladores e uma Stripe falsa em Node. O redirecionador já existe:
`scripts/kickoff/__tests__/stripe-redirect.mjs` desvia `api.stripe.com` para `127.0.0.1:$FAKE_STRIPE_PORT` e recusa
qualquer outro HTTPS. Carregue-o na API com `NODE_OPTIONS="--import <caminho>"` e chaves fictícias com os prefixos
`sk_test_` e `whsec_`. O uso com `next dev` não foi testado: confirme primeiro. Como ele recusa outros HTTPS, mantenha
Resend, Arcjet e Sentry vazios.

A Stripe falsa precisa responder `GET /v1/prices`, `GET /v1/prices/:id`, `GET /v1/invoices`, `GET` e `POST /v1/refunds`,
`GET` e `DELETE /v1/subscriptions/:id`, `GET /v1/invoiceitems` e `DELETE /v1/invoiceitems/:id`. Ela guarda as chamadas, para contar reembolsos.

| Estado | Como |
|---|---|
| compra no prazo, vencida, pacote | grave `purchase`, `creditBalance` e `user` no Firestore emulado, com `paidAt` variável |
| créditos gastos | reduza `creditBalance.balance` |
| assinatura, teste, segunda cobrança | `user.subscription` no emulador e faturas na Stripe falsa |
| `pending`, `requires_action`, `succeeded`, `failed` | `POST /webhooks/payments` assinado com `stripe.webhooks.generateTestHeaderString` |
| falha parcial | a Stripe falsa responde 500 no `DELETE` ou no `POST /v1/refunds` |
| repetição automática | `CRON_SECRET` fictício, `dueAt` recuado no emulador, `GET /cron/jobs` |
| personificação | admin do seed |
| conteúdo do e-mail | `pnpm --filter email dev` e o teste do template |

Percorra com `agent-browser`: compra, pacote gasto, assinatura, falha e nova tentativa, situação falha. Rode
`/impeccable audit` na aba de cobrança e no diálogo. Componentes novos para a `hallmark` no `/develop`:
`WithdrawalDialog` e `AccountWithdrawalsSection`.

**Não verificável sem conta da Stripe:** dinheiro voltando, ausência real de nova fatura, comportamento de boleto e Pix,
situação inicial por forma de pagamento, permissões da chave restrita e entrega do e-mail real.

### Pendências de infra

1. Inscrever `refund.created`, `refund.updated` e `refund.failed` no endpoint de webhook. O `stripe-setup` não altera
   endpoint existente, só relata a falta: edite no Dashboard.
2. Chave restrita (`rk_`): conceder escrita em reembolsos, assinaturas e itens de fatura, e leitura em faturas.
3. Decidir `BILLING_WITHDRAWAL_DAYS`. Quem vende para a União Europeia usa 14.
4. `NEXT_PUBLIC_APP_SUPPORT_EMAIL` também na `apps/app`, com novo build.
5. `CRON_SECRET` e o agendamento de `/cron/jobs`, para repetir o reembolso sozinho.
6. Roteiro de sandbox: cartão, Pix e boleto nos três tipos de compra; `refund.failed`; trocar de plano, desistir e
   conferir o próximo ciclo sem fatura.
7. Revisão jurídica do prazo, da regra de créditos e do texto de reembolso dos termos.

## 13. Não confirmado

- Boleto: a página de reembolsos descreve o fluxo com dados bancários; a do boleto marca reembolso total como não
  suportado. O código trata a recusa como `failed`.
- `charge_already_refunded` existe nos tipos do SDK como código de erro, mas não vi a resposta de `refunds.create` com
  ele.
- O tipo de erro que acompanha `idempotency_key_in_use`. O código existe nos tipos do SDK; a classe não está documentada
  ali, por isso a regra olha o `code`.
- O erro da Stripe ao cancelar uma assinatura já cancelada. Por isso `endSubscription` consulta a assinatura antes de
  desistir.
- Se a Stripe cobra mesmo a prorrata pendente de uma assinatura cancelada. O comentário do SDK diz que sim; a limpeza
  cobre os dois casos.
- Se `charge.refunded` já sai enquanto o reembolso está em `requires_action`. O desenho não depende disso.
- Contagem do prazo excluindo o dia do pagamento e aplicação do art. 49 a SaaS e a teste grátis: leitura jurídica de cada
  fork.

## 14. Limites aceitos

- Se o dono já fez um reembolso parcial no Dashboard, a confirmação mostra o valor cheio e a Stripe devolve o que resta.
  A seção corrige o valor depois.
- Assinatura encerrada pela própria pessoa antes de desistir não tem reembolso automático.
- Com duas assinaturas vivas (risco já descrito no `PRE-PRODUCTION.md`), só a do perfil aparece.
- O e-mail de confirmação tem uma tentativa. Se o provedor falhar, a confirmação fica na tela.
- Na exclusão de conta, o texto de `ACCOUNT_DELETION_BILLING_FAILED` fala só de assinatura.

# Perguntas em aberto

Nenhuma espera resposta: ninguém responde dentro do ciclo. Cada linha já está aplicada acima.

| # | Decisão | Regra | Tipo |
|---|---|---|---|
| D1 | O pacote é devolvido quando o saldo atual cobre os créditos dele; o gasto conta primeiro contra os outros créditos. Alternativa: consumir na ordem de compra, que recusaria mais e exigiria reprocessar o extrato | `least_impact` | produto |
| D2 | Sair do prazo significa passar do fim do último dia em qualquer fuso, com até 24 h a favor da pessoa | `least_impact` | produto |
| D3 | Trocar de plano não reabre o prazo e só a primeira cobrança volta | `spec` | produto |
| D4 | Nova assinatura depois de desistir pode ser desfeita de novo. Alternativa: uma desistência por pessoa, que limitaria abuso | `spec` | produto |
| D5 | Reembolso falho não devolve o acesso; a pessoa é mandada ao suporte | `spec` | produto |
| D6 | `BILLING_WITHDRAWAL_DAYS=0` desliga o recurso. Um fork no Brasil que use isso assume o risco legal | `repo_pattern` | produto |
| D7 | A ação se chama "Desistir da compra" também na assinatura, como na spec | `spec` | produto |
| D8 | O admin ganha a causa "Desistência no prazo legal" | `repo_pattern` | produto |
| D9 | O selo da compra desistida mostra a situação do reembolso, e não "Estornada" | `spec` | produto |
| D10 | Assinatura já encerrada não tem desistência automática | `least_impact` | produto |
| D11 | O sino avisa o fim da assinatura com o texto atual; compra avulsa não gera aviso nem evento de auditoria | `least_impact` | produto |
| D12 | A primeira cobrança vem de consulta à Stripe, e não de dado novo | `least_impact` | técnica |
| D13 | O estado fica numa coleção própria, com o `payment_intent` como id | `repo_pattern` | técnica |
| D14 | O acesso sai antes do reembolso, e o que falhar é completado pela fila de tarefas ou pelo botão | `repo_pattern` | técnica |
| D15 | Prazo em variável de ambiente da API, de 0 a 90; valor inválido vale 7 | `policy` | técnica |
| D16 | Falha depois do aceite responde 200 com `requested`, porque o pedido já vale | `least_impact` | técnica |
| D17 | Caminho único `/payments/withdrawals`, com o id no corpo, para entrar no limite estrito | `repo_pattern` | técnica |
| D18 | A exclusão de conta completa a desistência em aberto antes de apagar os dados | `repo_pattern` | técnica |
| D19 | Desistir da assinatura também apaga as prorratas pendentes dela na Stripe, para cumprir "sem nova cobrança" | `spec` | técnica |
