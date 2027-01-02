# Plano: reagir quando o cliente contesta a cobrança no cartão

- **Spec:** `specs/features/payment-dispute-handling.md` · **Branch:** `feat/payment-dispute-handling` · **Base:** `main`
- Linhas citadas foram medidas nesta branch em 2027-01-01. A documentação da Stripe foi lida no mesmo dia.
- Nenhum teste nem app foi executado nesta etapa. O que vem da Stripe está dividido entre "confirmado na documentação"
  (com URL) e "não confirmado" (§9).

## 0. Resumo para quem implementa

1. A compra ganha o estado `disputed`, que **mantém o acesso**. Perder leva a `refunded` pelo caminho do estorno; ganhar
   volta a `paid`.
2. Uma coleção nova, `purchaseDispute`, guarda a situação de cada disputa de um pagamento. Ela resolve evento fora de
   ordem, disputa que chega antes da compra e várias disputas no mesmo pagamento.
3. O webhook ouve mais três eventos: `charge.dispute.created`, `.updated` e `.closed`. Ele decide pelo `status` da
   disputa e pelo relógio do evento, nunca pelo nome do evento, e não relê a Stripe.
4. Cada admin recebe um aviso (dois tipos: disputa e consulta do banco). Se a gravação de algum falhar, o webhook
   responde 500 e a reentrega completa o que faltou.
5. As quatro rotas de notificação passam ao guard `requireOwnAccountApi`, e o sino entra na `Navbar` do painel admin.

Regras que costumam escapar: o padrão é **não comentar** o código, e nem código nem mensagem de commit citam plano, spec,
etapa ou critério (`.claude/rules/code-comments.md`). Todo texto visível sai do dicionário. Nada de `any` nem de
refatoração fora da tarefa.

## 1. Produto

**Problema.** Na abertura da disputa a Stripe debita o valor e a tarifa da conta do fork
(<https://docs.stripe.com/disputes/how-disputes-work>). O produto só registra `webhook-unhandled-event`: a compra segue
paga, o acesso vitalício continua mesmo depois da derrota, e quem opera pode perder o prazo de resposta.

**Quem ganha o quê**

| Pessoa | Antes | Depois |
|--------|-------|--------|
| Admin | descobre pelo e-mail ou painel da Stripe | vê no sino o valor, o prazo e um link para o pagamento na Stripe |
| Comprador | compra "Paga" durante a disputa | compra "Em contestação", com o mesmo acesso |
| Comprador que vence a disputa no banco | fica com o dinheiro e o produto | perde o acesso; os créditos do pacote saem do saldo |

**Corte (o da spec, sem mudança):** aviso ao admin lido no painel dele; estado "em contestação" no histórico; derrota
retira acesso e créditos; vitória volta a "paga"; em assinatura só avisa; evento repetido ou atrasado não muda estado
mais novo.

**Fora:** enviar evidência pela aplicação, bloquear conta ou compra nova, alertas antecipados do Radar, cancelar
assinatura, tela de compras ou de disputas no admin. Também não entram página de notificações, preferências de aviso,
e-mail ao admin nem aviso ao comprador.

**Apps:** `packages/sdk`, `packages/payments`, `apps/api`, `apps/app`, `packages/internationalization`, docs.
`apps/web` e `apps/email`: N/A. Env nova: nenhuma. `error.code` novo: nenhum. Dependência nova: nenhuma.

**Modo de produto:** a disputa só existe com Stripe configurada. O sino do admin aparece sempre, inclusive em `simple` e
sem cobrança, porque a central de avisos não é só de pagamento.

## 2. Estado atual, com evidência

| Ponto | Onde | O que importa |
|-------|------|---------------|
| Entrada do webhook | `apps/api/app/(routes)/webhooks/payments/route.ts` | só valida a assinatura e chama `processPaymentEvent`; erro vira 500 `PAYMENTS_WEBHOOK_HANDLER_FAILED` |
| Despacho | `apps/api/(shared)/lib/payment-events.ts:139-271` | `switch` exaustivo com `never` no `default`: evento novo na lista sem `case` não passa no typecheck |
| Marca de processado | `payment-events.ts:274-285` | gravada só depois do handler |
| Lista de eventos | `packages/payments/account-setup.ts:5-20` | 14 tipos, fonte única do despacho, da recuperação e do `stripe-setup` |
| Recuperação | `apps/api/(shared)/lib/payment-event-recovery.ts` | usa a mesma lista; o tipo novo entra sozinho. `types` aceita até 20 (`EventsResource.d.ts:34-36` do SDK 19.1.0); ficamos com 17 |
| Estados da compra | `packages/sdk/src/types/payments/purchase.ts:4-12` | `pending`, `paid`, `failed`, `refunded` |
| Decisão de escrita | `apps/api/(shared)/lib/purchase-state.ts:118-139` | `paid` só vai para `refunded` |
| Acesso | `purchase-state.ts:156` | filtra `status === "paid"` |
| Créditos | `purchase-state.ts:191-207` | credita ao chegar a `paid`, debita em `paid → refunded` |
| Gravação da compra | `apps/api/(shared)/repositories/purchase.repository.ts:169-276` | lê tudo, depois escreve; a compra, o resumo no perfil e o lançamento de crédito vão juntos |
| `paidAt` | `purchase.repository.ts:71-74` | reescrito sempre que o registro chega como `paid`: a volta de `disputed` mudaria a data |
| Estorno antes da compra | `purchase.repository.ts:226-230`, `336-365` | marcador em `purchaseRefund/<payment_intent>` |
| Desistência | `apps/api/(shared)/lib/withdrawal-state.ts:91`, `purchase.repository.ts:328` | só compra `paid` |
| Ordem por relógio | `withdrawal-state.ts:155-185` (`decideRefundWrite`) | padrão do repo para status que vai e volta |
| Emissão de aviso | `apps/api/(shared)/lib/notifications.ts:20-51` | id `${type}_${dedupeKey}`; a mesma chave não gera dois avisos; expira em 90 dias |
| Rotas de aviso | `apps/api/app/(routes)/notifications/{route,unread-count/route,read-all/route,[id]/read/route}.ts` | as quatro usam `requireCommonPanelApi` |
| Guard que já serve | `apps/api/app/(guards)/common-panel.ts` (`requireOwnAccountApi`) | aceita o comum ou o próprio admin sem personificação; recusa escrita sob personificação |
| Sino | `apps/app/app/[locale]/(authenticated)/(common)/layout.tsx:92,109`; `apps/app/shared/components/ui/Navbar.tsx:11,31` | a `Navbar` já aceita `notifications`; o layout do admin não passa |
| Lista de avisos | `apps/app/shared/components/notifications/` | a lista completa mora no popover, com "Carregar mais"; não há página |
| Cache ao trocar de pessoa | `apps/app/shared/providers/AuthRequestPanelContext.tsx:185-198` | `resetQueries()`; o sino do admin não mostra aviso da pessoa personificada |
| Selo da compra | `apps/app/shared/lib/billingStatus.ts:7-15` | `Record<PurchaseStatus, …>`: o typecheck cobra o estado novo |
| Compras no admin | `apps/app/app/[locale]/(authenticated)/(admin)/admin/(pages)/users/(pages)/[id]/(components)/UserBillingSection.tsx:139-152` | o detalhe do usuário já lista compras com o mesmo selo |

### O que a spec traz desatualizado

- O tratamento dos eventos saiu de `webhooks/payments/route.ts` e mora em `(shared)/lib/payment-events.ts`. O
  `contends_on` da spec devia citar esse arquivo.
- As linhas citadas de `purchase.repository.ts`, `purchase-state.ts` e dos layouts mudaram.
- "Nenhuma tela do admin lista compras" não vale mais: `/admin/users/[id]` lista. O selo novo aparece lá de graça.
- "As rotas de notificação recusam o admin" continua certo, mas já existe um guard que aceita o próprio admin.
- "Fork que não acrescentar os eventos fica como hoje" é verdade só sem `CRON_SECRET`. Com o cron de recuperação ligado,
  as disputas são processadas em até cerca de 24 h e o alerta `payment-events-recovered` sai todo dia em que houver uma.
- A tabela de impacto não cita `packages/payments` (a lista de eventos).
- Depois da spec entrou a desistência da compra, que interage com a disputa (§3.4).

## 3. Regras de negócio

### 3.1 Situação da disputa (Stripe) → fase (nossa)

Estados de <https://docs.stripe.com/api/disputes/object>. `appeal_needs_response` e `appeal_under_review` existem na
documentação e **não** existem nos tipos do SDK 19.1.0, então a classificação compara texto e trata o desconhecido como
aberto.

| `dispute.status` | Fase | Efeito na compra | Aviso |
|------------------|------|------------------|-------|
| `warning_needs_response`, `warning_under_review` | `inquiry` | nenhum | `paymentInquiryOpened` |
| `needs_response`, `under_review`, `appeal_*`, qualquer valor desconhecido | `open` | `disputed` | `paymentDisputeOpened` |
| `lost` | `lost` | `refunded` | `paymentDisputeOpened` só se a disputa ainda não tinha sido avisada (pode nascer perdida) |
| `won`, `warning_closed`, `prevented` | `settled` | volta a `paid` se nada mais pesar | nenhum |

Com mais de uma disputa no pagamento: alguma `lost` → `refunded`; senão alguma `open` → `disputed`; senão `paid`.

### 3.2 Transições da compra

| De ↓ / para → | `pending` | `paid` | `disputed` | `failed` | `refunded` |
|---|---|---|---|---|---|
| (sem compra) | grava | grava, credita | grava, credita | grava | grava, sem crédito |
| `pending` | duplicado | grava, credita | grava, credita | grava | grava, sem crédito |
| `paid` | atrasado | duplicado | grava, **saldo intacto** | atrasado | grava, debita |
| `disputed` | atrasado | grava, **saldo intacto** | duplicado | atrasado | grava, debita |
| `failed` | terminal | terminal | terminal | terminal | terminal |
| `refunded` | terminal | terminal | terminal | terminal | terminal |

- `paid` e `disputed` dão acesso. `failed` e `refunded` são finais.
- Evento de disputa só mexe em compra `paid` ou `disputed`. Se a compra está `pending` ou não existe, grava só o documento
  da disputa; o `paid` que chegar depois já entra como `disputed` ou `refunded`.
- `paidAt` é gravado uma vez e nunca muda. Isso protege o prazo da desistência e a contagem de compras pagas da home.
- Um `checkout.session.completed` atrasado sobre compra `disputed` recalcula `disputed` e é ignorado.

### 3.3 Ordem e repetição

- O mesmo evento não roda duas vezes por causa de `paymentEvent`. Se rodar (falha antes da marca), o resultado é igual.
- Para a mesma disputa vale `event.created`: mais antigo que o gravado é ignorado. No mesmo segundo, um status final
  gravado (`won`, `lost`, `warning_closed`, `prevented`) não volta a não final. É a regra de `decideRefundWrite`.
- `closed` antes de `created`: o `created` é ignorado e não avisa ninguém.
- Mesmo `event.created` e mesmo status é `apply`, nunca `skip`. É o caso da reentrega depois de um 500: se fosse ignorada, o
  aviso que falhou não sairia mais. Cubra com teste em `disputeState.test.ts`.

### 3.4 Casos de borda

| Caso | Comportamento |
|------|---------------|
| Pacote já gasto e disputa perdida | saldo fica negativo, como no estorno |
| Disputa de parte do valor, perdida | retira o acesso inteiro. O valor da disputa pode vir em outra moeda e não serve para comparar |
| Estorno total com a compra `disputed` | `charge.refunded` leva a `refunded` e debita uma vez; a disputa depois não muda nada |
| Disputa de compra já estornada | compra intacta; o admin é avisado, porque o dinheiro ainda está em jogo |
| `lost → won` tardio | compra continua `refunded`. O log mostra `status: "won"` com `result: "skipped"`. Devolver acesso é decisão manual |
| Recurso (`appeal_*`) | continua `disputed`, sem aviso novo |
| Assinatura ou cobrança manual | não há compra para aquele pagamento: só o aviso. Assinatura, fatura e perfil não mudam |
| Desistência com compra `disputed` | a opção some da lista e o `POST` responde 409 `PAYMENTS_WITHDRAWAL_UNAVAILABLE`, que já existe. Volta se a disputa for ganha dentro do prazo |
| Desistência durante a consulta (`inquiry`) | continua possível: a compra segue `paid`, e a Stripe diz que o reembolso total pode resolver a consulta |
| Comprar de novo o produto em disputa | recusado (409 `PAYMENTS_PURCHASE_ALREADY_OWNED`), porque a pessoa ainda tem o acesso |
| Conta já excluída | `purchase` não existe mais; o admin é avisado, sem dado pessoal |
| Sem `payment_intent` | usa o id da cobrança como chave; só avisa |
| Nenhum admin cadastrado | estado gravado, nenhum aviso, resposta 200 |

### 3.5 Aviso ao admin

- Vai para todo perfil `type = ADMIN` com `deletedAt = null`. Custo: uma leitura e uma escrita por admin.
- Parâmetros: `amount`, `currency`, `respondBy`, `paymentId`, `livemode`. Sem nome, e-mail, motivo da disputa nem URL.
- Uma vez por fase. Consulta que vira disputa avisa de novo, porque o tipo muda.
- O documento da disputa guarda a última fase avisada (`noticedAs`). Sem isso, um evento que chegasse depois dos 90 dias
  de retenção, ou um admin criado no meio da disputa, geraria aviso de novo.
- O texto é genérico ("uma cobrança"). Dizer se era compra ou assinatura exigiria consultar a Stripe dentro do webhook:
  desde a API `2025-03-31.basil` a disputa não referencia a fatura
  (<https://docs.stripe.com/billing/subscriptions/webhooks>).
- Falha: o estado da compra é gravado antes. Todos os admins são tentados; se algum falhar, o handler lança, a API
  responde 500 e a Stripe reentrega. Quem já recebeu não recebe de novo.

### 3.6 Autorização

| Quem | Lê | Marca como lida |
|------|----|-----------------|
| Comum | as próprias | as próprias |
| Admin sem personificar | as próprias (novo) | as próprias (novo) |
| Admin personificando | as da pessoa (como hoje) | 403 `AUTH_REQUEST_IMPERSONATION_READ_ONLY` (como hoje) |
| Admin declarando painel comum sem alvo | 403 `AUTH_REQUEST_IMPERSONATION_REQUIRED`, como hoje (`auth-request-context.ts`, antes do guard) | idem |
| Segundo fator pendente | 401, como hoje | 401 |

`[id]/read` continua devolvendo 404 para aviso de outro dono, e isso inclui um admin tentando ler o de outro admin.

## 4. Blueprint

### 4.1 `packages/sdk`

`src/types/payments/purchase.ts`

```diff
 export const PURCHASE_STATUSES = [
     "pending",
     "paid",
+    "disputed",
     "failed",
     "refunded",
 ] as const;

-/** A purchase only moves forward: `failed` and `refunded` are final. */
+/**
+ * `failed` and `refunded` are final. `disputed` keeps the access: it goes back to `paid` when
+ * the dispute is won and to `refunded` when it is lost.
+ */
```

Ajuste os comentários de `PurchaseAccessState` e `productIds` no mesmo arquivo, que dizem "paid purchases": agora é "paid
or disputed".

`src/types/notification/notification.ts`

```diff
     "creditBalanceLow",
+    "paymentDisputeOpened",
+    "paymentInquiryOpened",
 ] as const;
+
+/** What an admin needs to answer a dispute. Names no customer. */
+export type PaymentDisputeParams = {
+    /** In the smallest unit of `currency`. */
+    amount: number;
+    currency: string;
+    /** ISO instant; `null` when the provider accepts no answer. */
+    respondBy: string | null;
+    /** The provider's payment id, or the charge id when there is no payment intent. */
+    paymentId: string;
+    livemode: boolean;
+};
```

E em `NotificationParamsByType`: `paymentDisputeOpened: PaymentDisputeParams; paymentInquiryOpened: PaymentDisputeParams;`.

### 4.2 `packages/payments`

`account-setup.ts`: acrescente `"charge.dispute.created"`, `"charge.dispute.updated"` e `"charge.dispute.closed"` depois de
`"refund.failed"`. Não inclua `funds_withdrawn` nem `funds_reinstated`: eles falam do saldo na Stripe e não trazem estado
novo.

### 4.3 `apps/api`: estado puro

**Arquivo novo** `apps/api/(shared)/lib/dispute-state.ts`, sem Firestore e sem Stripe:

```ts
export type DisputeNotice = "inquiry" | "dispute";
export type DisputePhase = "inquiry" | "open" | "lost" | "settled";

export type DisputeSnapshot = {
    id: string;
    /** `payment_intent`, or the charge id when there is none. */
    paymentId: string;
    paymentIntentId: string | null;
    status: string;
    amount: number;
    currency: string;
    respondBy: string | null;
    livemode: boolean;
    eventAt: Date;
};

export type StoredDispute = {
    status: string;
    eventAt: Date;
    noticedAs: DisputeNotice | null;
};
export type StoredDisputes = Record<string, StoredDispute>;

export function disputePhaseOf(status: string): DisputePhase;
export function decideDisputeWrite(
    stored: StoredDispute | undefined,
    next: Pick<DisputeSnapshot, "status" | "eventAt">
): "apply" | "skip";
/** What the disputes of one payment make of a purchase that was paid. */
export function disputedStatusOf(disputes: StoredDisputes): "paid" | "disputed" | "refunded";
export function dueNoticeOf(dispute: StoredDispute): DisputeNotice | null;
```

```ts
const FINAL_STATUSES = ["won", "lost", "warning_closed", "prevented"];

// disputePhaseOf
if (status === "lost") return "lost";
if (FINAL_STATUSES.includes(status)) return "settled";
return status.startsWith("warning_") ? "inquiry" : "open";

// dueNoticeOf
const phase = disputePhaseOf(dispute.status);
if (phase === "settled") return null;
if (phase === "inquiry") return dispute.noticedAs ? null : "inquiry";
return dispute.noticedAs === "dispute" ? null : "dispute";
```

`apps/api/(shared)/lib/purchase-state.ts`

```diff
+const ACCESS_STATUSES: readonly unknown[] = ["paid", "disputed"];
+
+export const grantsAccess = (status: unknown): boolean =>
+    ACCESS_STATUSES.includes(status);

 // decidePurchaseWrite, fim da função
-    return next === "refunded"
-        ? { kind: "apply" }
-        : { kind: "skip", reason: "stale" };
+    return next === "refunded" || grantsAccess(next)
+        ? { kind: "apply" }
+        : { kind: "skip", reason: "stale" };

 // toPurchaseAccess (renomeie a variável local `paid` para `granting`)
-    const paid = purchases.filter((purchase) => purchase.status === "paid");
+    const granting = purchases.filter((purchase) => grantsAccess(purchase.status));

 // creditDeltaOf
-    const wasPaid = storedStatus === "paid";
-    if (next === "paid" && !wasPaid) {
+    const hadAccess = grantsAccess(storedStatus);
+    if (grantsAccess(next) && !hadAccess) {
         return { kind: "purchase", amount: credits };
     }
-    if (next === "refunded" && wasPaid) {
+    if (next === "refunded" && hadAccess) {
```

Nesse ponto de `decidePurchaseWrite` o estado gravado só pode ser `paid` ou `disputed`, e os iguais já saíram como
duplicados. Atualize também os três comentários de JSDoc das funções alteradas: eles dizem que só `paid` dá acesso e que
a compra só avança.

### 4.4 `apps/api`: repositório

Documento `purchaseDispute/<paymentId>`. Cai na negação padrão do `firestore.rules`, é lido por id e não precisa de
índice:

```jsonc
{
  "disputes": {
    "dp_1": { "status": "needs_response", "eventAt": "<Timestamp>", "noticedAs": "dispute" }
  },
  "updatedAt": "<Timestamp>"
}
```

`apps/api/(shared)/repositories/purchase.repository.ts`:

1. `const DISPUTE_TABLE = "purchaseDispute";` e um leitor `readDisputes(data: unknown): StoredDisputes`, que usa
   `readFirestoreInstant` em `eventAt` e descarta item malformado.
2. `refundRecordOf` vira `storedRecordOf(id, row, status, eventAt)`. Os dois usos atuais passam `"refunded"`.
3. `toStoredPurchase`: `paidAt: stored?.paidAt ?? (record.status === "paid" ? record.eventAt : null)`.
4. `readTransition`: leia também `purchaseDispute/<record.paymentIntentId>` ao lado do marcador, e devolva
   `disputes: readDisputes(disputeSnap?.data())`. Deixe a leitura nova **depois** da de `purchaseRefund` no array; um teste
   confere a ordem.
5. `writeTransition`:

```diff
-        const refundedFirst =
-            record.status === "paid" && Boolean(markerSnap?.exists);
-        const nextStatus: PurchaseStatus = refundedFirst
-            ? "refunded"
-            : record.status;
+        const nextStatus: PurchaseStatus =
+            record.status === "paid"
+                ? paidStatusOf(Boolean(markerSnap?.exists), disputes)
+                : record.status;
```

   com `paidStatusOf(refunded, disputes) => refunded ? "refunded" : disputedStatusOf(disputes)`.

6. Métodos novos. Toda leitura vem antes da primeira escrita, e a disputa e a compra são gravadas na mesma transação:

```ts
export type DisputeWriteResult = {
    purchase: PurchaseTransitionResult | "unmatched";
    notice: DisputeNotice | null;
};

applyDispute(dispute: DisputeSnapshot): Promise<DisputeWriteResult> {
    const disputeRef = this.db.collection(DISPUTE_TABLE).doc(dispute.paymentId);
    return this.db.runTransaction(async (tx) => {
        const known = readDisputes((await tx.get(disputeRef)).data());
        const stored = known[dispute.id];
        if (decideDisputeWrite(stored, dispute) === "skip") {
            return { purchase: "skipped", notice: null };
        }
        const entry: StoredDispute = {
            status: dispute.status,
            eventAt: dispute.eventAt,
            noticedAs: stored?.noticedAs ?? null,
        };
        const disputes = { ...known, [dispute.id]: entry };

        const match = dispute.paymentIntentId
            ? (await tx.get(this.byPaymentIntent(dispute.paymentIntentId))).docs[0]
            : undefined;
        const row = match?.data() as PurchaseRow | undefined;
        const record =
            match && row && grantsAccess(row.status)
                ? storedRecordOf(match.id, row, "paid", dispute.eventAt)
                : null;
        const reads = record ? await this.readTransition(tx, record) : null;

        tx.set(disputeRef, { disputes, updatedAt: new Date() });
        const purchase =
            record && reads
                ? this.writeTransition(tx, record, { ...reads, disputes })
                : match ? "skipped" : "unmatched";
        return { purchase, notice: dueNoticeOf(entry) };
    });
}

markDisputeNoticed(paymentId: string, disputeId: string, notice: DisputeNotice): Promise<void>
// update(new FieldPath("disputes", disputeId, "noticedAs"), notice)
```

   O registro entra como `"paid"` e `writeTransition` o converte conforme `disputes`. Passe as disputas **novas** no
   lugar das lidas: com as antigas, a vitória recalcularia `disputed`. Extraia `byPaymentIntent(id)` da consulta que hoje
   está dentro de `markRefunded` e use nos dois. O Biome do repo pode recusar o ternário aninhado; troque por `if`.

`apps/api/(shared)/repositories/user.repository.ts`, perto de `summary()`:

```ts
async listActiveAdminIds(): Promise<string[]>
// collection("user").where("deletedAt","==",null).where("type","==",UserType.ADMIN).select().get()
```

O índice `user(deletedAt, type)` já está em `firestore.indexes.json`. O teste `firestoreIndexes.test.ts` confere.

### 4.5 `apps/api`: handler e avisos

**Arquivo novo** `apps/api/(shared)/lib/disputes.ts`:

```ts
const NOTIFICATION_TYPE = {
    dispute: "paymentDisputeOpened",
    inquiry: "paymentInquiryOpened",
} as const satisfies Record<DisputeNotice, NotificationType>;

function toDisputeSnapshot(dispute: Stripe.Dispute, eventSeconds: number): DisputeSnapshot;

export async function reconcileDispute(
    event: Stripe.Event,
    dispute: Stripe.Dispute,
    requestId: string | null
): Promise<void> {
    const snapshot = toDisputeSnapshot(dispute, event.created);
    const { purchase, notice } = await purchaseRepository.applyDispute(snapshot);
    logEvent("payments", "webhook-dispute-reconciled", {
        eventType: event.type, status: snapshot.status, result: purchase, requestId,
    });
    if (!notice) return;
    await notifyAdmins(notice, snapshot);
    await purchaseRepository.markDisputeNoticed(snapshot.paymentId, snapshot.id, notice);
}
```

- `paymentIntentId = idOf(dispute.payment_intent)` e `paymentId = paymentIntentId ?? idOf(dispute.charge)`. Use o `idOf` de
  `billing-sync.ts`. Sem nenhum dos dois, registre e retorne.
- `respondBy`: `due_by` é em segundos; `null`, `0` ou status `lost` viram `null`; o resto vira ISO.
- `notifyAdmins` mora neste arquivo, sem exportar. Lê `userRepository.listActiveAdminIds()` e chama `emitNotification`
  para cada um, com `dedupeKey` igual a `<id da disputa>_<id do perfil do admin>`, por `Promise.allSettled`. Se algum for rejeitado, lança um
  `Error` sem dado do evento na mensagem. Não use `emitNotificationQuietly`, que perderia o aviso.
- Não registre `paymentId`, `disputeId`, valor nem `customer` no log.

`payment-events.ts`, depois do bloco `refund.*`:

```ts
case "charge.dispute.created":
case "charge.dispute.updated":
case "charge.dispute.closed": {
    await reconcileDispute(event, event.data.object, requestId);
    break;
}
```

Payload de exemplo, só com os campos lidos:

```jsonc
{ "type": "charge.dispute.created", "created": 1798761600, "livemode": false,
  "data": { "object": {
    "id": "dp_1", "object": "dispute", "charge": "ch_1", "payment_intent": "pi_1",
    "status": "needs_response", "amount": 29900, "currency": "brl", "livemode": false,
    "evidence_details": { "due_by": 1799539200 } } } }
```

### 4.6 `apps/api`: guard das notificações

Nas quatro rotas, troque `requireCommonPanelApi` por `requireOwnAccountApi` (import e chamada). O corpo não muda: todas já
usam `ctx.subjectProfile.id`. Resposta, status e códigos continuam iguais.

Atualize o comentário de `requireOwnAccountApi` para dizer que serve também aos avisos da própria pessoa.

### 4.7 `apps/app`

`shared/lib/billingStatus.ts`: acrescente `"warning"` à união de variantes e `disputed: "warning"`.

**Arquivo novo** `shared/lib/stripeDashboard.ts`. `apps/app` não depende de `@repo/payments` e o `index.ts` de lá é só de
servidor, então a função fica no app:

```ts
const DASHBOARD_ORIGIN = "https://dashboard.stripe.com";
const PAYMENT_ID = /^(pi|ch|py)_\w+$/;

/** `null` for anything that is not a payment id, so stored data never picks the destination. */
export function stripePaymentUrl(paymentId: unknown, livemode: unknown): string | null {
    if (typeof paymentId !== "string" || !PAYMENT_ID.test(paymentId)) return null;
    return `${DASHBOARD_ORIGIN}${livemode === true ? "" : "/test"}/payments/${paymentId}`;
}
```

`shared/lib/notifications.ts`:

```diff
 type NotificationPresentation = {
     level: NotificationLevel;
     href?: (params: NotificationDTO["params"]) => string;
+    /** Full address outside the app, built from ids. Opens in a new tab. */
+    externalHref?: (params: NotificationDTO["params"]) => string | null;
 };
+    paymentDisputeOpened: { level: "error", externalHref: paymentHref },
+    paymentInquiryOpened: { level: "warning", externalHref: paymentHref },

+export type NotificationFormat = {
+    locale: string;
+    formatDateTime: (iso: string) => string;
+};
 export function describeNotification(
     copy: NotificationsCopy,
-    notification: …
+    notification: …,
+    format: NotificationFormat
 )
+export function notificationExternalHref(notification): string | null
```

- Com `paymentHref = (params) => stripePaymentUrl(params.paymentId, params.livemode)`.
- Em `describeNotification`, depois de `...notification.params`, sobrescreva `amount` e calcule `deadline`:
  `formatPlanPrice(amount, currency, locale) ?? copy.unknownAmount` e `formatDateTime(respondBy)` quando for uma data
  válida, senão `copy.noDeadline`. `formatDateTime` lança com data inválida, por isso confira com `Date.parse` antes.
- O único chamador fora dos testes é `NotificationItem.tsx:63`, que já tem `locale` e `formatDateTime`.

`shared/components/notifications/NotificationItem.tsx`: quando `externalHref` existir, o título é um `<a>` com
`target="_blank"`, `rel="noopener noreferrer"`, as mesmas classes do `<Link>`, `onClick={followLink}`, um
`<ExternalLinkIcon aria-hidden="true" className="size-3.5" />` e o texto `sr-only` de
`dictionary.apps.app.shared.siteLink.opensInNewTab`. É o mesmo molde de `UserBillingSection.tsx:206-222`. Sem
`useGuardedLinkNavigate`: a aba nova não descarta formulário. Os outros dois casos (link interno e texto) não mudam.

`app/[locale]/(authenticated)/(admin)/admin/layout.tsx`:

```diff
-<Navbar accountPath="/admin/account" />
+<Navbar accountPath="/admin/account" notifications={<NotificationsBell />} />
```

**Desenho** (`docs/DESIGN.md`): nenhuma tela nova. Muda um selo, um item de lista e um botão na barra, todos com
componentes existentes. Propósito: operar. O que vence na lista é o título do aviso, e a cor do ícone separa disputa
(`text-destructive`) de consulta (`text-warning`). Vazio, carregando e erro já existem em `NotificationsList`. Sem
animação nova. O corpo do item tem `line-clamp-3`, então valor e prazo ficam no começo do texto.

### 4.8 `packages/internationalization`

`translations/apps/app/pages/common/account.ts`, em `purchases.status`: `disputed` = "Em contestação" / "Disputed" /
"En disputa". As chaves ficam perto das linhas 473, 1033 e 1599.

`translations/apps/app/shared/notifications.ts`:

| Chave | pt-br | en | es |
|-------|-------|----|----|
| `unknownAmount` | valor não informado | an unknown amount | importe no informado |
| `noDeadline` | não há | none | no hay |
| `types.paymentDisputeOpened.title` | Cobrança contestada | Charge disputed | Cargo en disputa |
| `types.paymentDisputeOpened.body` | Valor: {amount}. Prazo para responder na Stripe: {deadline}. Um cliente contestou a cobrança no banco. | Amount: {amount}. Deadline to respond in Stripe: {deadline}. A customer disputed the charge with their bank. | Importe: {amount}. Plazo para responder en Stripe: {deadline}. Un cliente disputó el cargo en su banco. |
| `types.paymentInquiryOpened.title` | Banco pediu informações sobre uma cobrança | A bank asked about a charge | Un banco pidió información sobre un cargo |
| `types.paymentInquiryOpened.body` | Valor: {amount}. Prazo para responder na Stripe: {deadline}. Ainda não é uma contestação, mas pode virar uma. | Amount: {amount}. Deadline to respond in Stripe: {deadline}. It is not a dispute yet, but it can become one. | Importe: {amount}. Plazo para responder en Stripe: {deadline}. Todavía no es una disputa, pero puede convertirse en una. |

`apiErrors`: nada novo.

### 4.9 Documentação

| Arquivo | O que muda |
|---------|------------|
| `docs/PAYMENTS.md` | coleção `purchase` (l. 163-169) com `disputed` e a coleção `purchaseDispute`; linha da tabela de eventos (l. 219-231); "14 tipos" → 17 (l. 311); máquina de estados (l. 580-588) e um item "Contestação"; tabela de créditos (l. 728-738); tirar "e disputa" do fora do corte (l. ~940); na Desistência, a compra em disputa |
| `docs/PRE-PRODUCTION.md` | item 12: marcar os três `charge.dispute.*` no endpoint existente, ao lado do item de `refund.*` (l. 820); passo 11 (l. 1013); lista do item de créditos (l. 1273); roteiro de sandbox da §8 |
| `docs/FORKING.md` | "catorze tipos" → dezesseis (l. 1295); "sino do painel comum" passa a valer também para o admin; passo 3 explica `externalHref` |
| `docs/AUTH-PANEL.md` | §3, item de `requireOwnAccountApi` (l. 61-72): acrescentar `notifications/*` e tirar "notificações" da lista do que recusa o admin |
| `docs/SECURITY.md` | l. 54: `notifications/*` entra na lista de uso de `requireOwnAccountApi` (a contagem da l. 46 não muda) |
| `docs/review-checklist.md` | l. 70: o guard serve também aos avisos da própria pessoa |
| `apps/api/CLAUDE.md` | l. 12: o mesmo |
| `docs/ROPA.md` | cobrança (l. 85): `purchaseDispute` guarda só ids, situação e datas, e fica após a exclusão da conta, como `purchaseRefund`; notificações (l. 180-186): admin como titular e os parâmetros dos dois tipos |

## 5. Critérios de aceite

# Critérios de Aceite (Checklist)

- [ ] **Disputa aberta marca a compra e mantém o acesso**
  Um `charge.dispute.created` com `needs_response` leva a compra `paid` daquele `payment_intent` a `disputed`. Os recursos
  e produtos em `user.purchaseAccess` não mudam, o saldo e o extrato de créditos também não, e `paidAt` continua igual.

- [ ] **A pessoa vê "Em contestação" no histórico**
  Em `/account?tab=billing`, a compra mostra o selo de atenção com "Em contestação", "Disputed" ou "En disputa" conforme o
  idioma. O mesmo selo aparece para o admin que personifica a pessoa e em `/admin/users/[id]`. O produto continua como
  "Comprado" e uma nova tentativa de compra responde 409 `PAYMENTS_PURCHASE_ALREADY_OWNED`.

- [ ] **Disputa perdida retira acesso e créditos**
  Um `charge.dispute.closed` com `lost` leva a compra a `refunded`, tira os recursos do perfil e cria um único lançamento
  `refund_<sessionId>`. Se os créditos já foram gastos, o saldo fica negativo. Reentregar o evento não debita de novo.

- [ ] **Disputa ganha devolve a compra a "Paga"**
  Um `closed` com `won` leva de `disputed` a `paid` sem lançamento novo no extrato e sem mudar o saldo. `paidAt` mantém a
  data do pagamento original, e o prazo de desistência é contado a partir dela.

- [ ] **Evento fora de ordem não desfaz estado mais novo**
  Com `closed` (`lost`) processado antes de `created`, a compra termina `refunded` e o `created` atrasado não muda nada nem
  avisa. Um `checkout.session.completed` atrasado sobre compra `disputed` também é ignorado.

- [ ] **Disputa que chega antes da compra**
  Sem compra para o `payment_intent`, a API guarda a situação da disputa e responde 200. O `paid` que chegar depois entra
  como `disputed` e credita o pacote uma vez, ou como `refunded` e não credita se a disputa já estiver perdida.

- [ ] **Várias disputas no mesmo pagamento**
  Com duas disputas abertas, ganhar uma mantém a compra `disputed`. Perder qualquer uma leva a `refunded`, e ganhar a outra
  depois não devolve o acesso.

- [ ] **Cada admin recebe um aviso por disputa**
  Com dois admins ativos, um `created` gera um aviso para cada um, com valor na moeda da cobrança, prazo no idioma e fuso
  de quem lê e o nível de erro. Admin com `deletedAt` preenchido não recebe. Reentrega e eventos `updated` seguintes não
  geram aviso novo.

- [ ] **Consulta do banco só avisa**
  Um evento com `warning_needs_response` cria o aviso de consulta, com nível de atenção, e deixa a compra `paid`. Se a mesma
  disputa passar a `needs_response`, a compra vira `disputed` e sai um segundo aviso, o de contestação. `warning_closed`
  não muda nada.

- [ ] **Fatura de assinatura: aviso sem cancelamento**
  Uma disputa de pagamento sem compra avulsa gera o aviso aos admins. Assinatura, recursos do plano, faturas e perfil do
  assinante ficam iguais, e nada é chamado na Stripe.

- [ ] **Aviso sem prazo ou sem valor continua legível**
  Com `due_by` nulo ou `0`, ou com a disputa que nasce perdida, o texto mostra "não há" no lugar do prazo. Parâmetro ausente
  ou moeda inválida mostra "valor não informado". Nenhum `{marcador}` aparece na tela nos três idiomas.

- [ ] **Link leva ao pagamento na Stripe em aba nova**
  O título abre `https://dashboard.stripe.com/payments/<id>`, com `/test` antes de `/payments` em evento de teste, com `rel="noopener noreferrer"` e
  aviso de aba nova para leitor de tela. Um `paymentId` fora do formato esperado deixa o título como texto, sem link.
  Clicar marca o aviso como lido e fecha o popover.

- [ ] **Admin lê os próprios avisos no painel admin**
  O sino aparece na barra de `/admin` em todas as páginas, com contagem, lista, "Carregar mais", marcar uma e marcar todas.
  As quatro rotas respondem 200 ao admin sem personificação e usam o perfil dele. Um id de aviso de outro dono responde 404
  `NOTIFICATION_NOT_FOUND`.

- [ ] **Personificação não mistura avisos**
  Personificando, o admin vê o sino da pessoa e não consegue marcar como lida (403
  `AUTH_REQUEST_IMPERSONATION_READ_ONLY`). Ao sair da personificação, a lista volta a ser a do admin, sem item da pessoa
  que ficou no cache.

- [ ] **Falha ao avisar não perde a disputa**
  Se a gravação do aviso de um admin falhar, a compra já está no estado certo, os outros admins receberam e a API responde
  500 `PAYMENTS_WEBHOOK_HANDLER_FAILED`. A reentrega avisa só quem faltou e responde 200.

- [ ] **Desistência respeita a disputa**
  Com a compra `disputed`, a opção de desistir some e um `POST` direto responde 409 `PAYMENTS_WITHDRAWAL_UNAVAILABLE`. Se a
  disputa for ganha dentro do prazo, a opção volta. Durante uma consulta do banco, a desistência continua disponível.

- [ ] **Estorno e disputa juntos não debitam duas vezes**
  Estorno total de compra `disputed` leva a `refunded` com um único débito. Uma disputa perdida depois disso não altera
  compra nem saldo, mas o admin é avisado dela se ainda não tinha sido.

- [ ] **Sem Stripe configurada, nada muda**
  O webhook continua respondendo 503 `PAYMENTS_NOT_CONFIGURED`, a app sobe e o build passa sem variável nova. O sino do
  admin aparece com o estado vazio.

## 6. Testes, no nível mais barato

| Arquivo | Nível | O que cobre |
|---------|-------|-------------|
| `apps/api/__tests__/disputeState.test.ts` (novo) | puro | fase de cada status, incluindo `appeal_needs_response` e valor desconhecido; ordem por relógio e empate no segundo; agregação de várias disputas; quando avisar |
| `purchaseState.test.ts` | puro | `STATUSES` com `disputed` (l. 13); as linhas `paid` e `disputed` da tabela de transição; acesso e crédito nos dois sentidos |
| `purchaseRepository.test.ts` | fake em memória | `applyDispute`: abre, ganha, perde, antes da compra, duas disputas, compra `pending`; `paidAt` preservado. Ajuste a ordem de leituras (l. 185-190 ganha `read:purchaseDispute`) e a limpeza de tabelas (l. 152) |
| `purchaseTransactions.emulator.test.ts` | emulador | prova o que o fake não prova: `paid` e disputa perdida simultâneos terminam `refunded` sem crédito sobrando; `markDisputeNoticed` muda só o campo aninhado; `eventAt` volta de `Timestamp`. Limpe `purchaseDispute` no `afterAll` |
| `disputes.test.ts` (novo) | `vi.mock` de repositórios e emissão | parâmetros do aviso; `due_by` nulo e `0`; um aviso por admin; falha parcial lança e não chama `markDisputeNoticed`; nenhum id ou valor no log |
| `paymentsWebhookRoute.test.ts` | rota com mocks | os três eventos chegam a `applyDispute`; 500 e sem marca quando o aviso falha. O mock de `purchaseRepository` e de `userRepository` ganha os métodos novos |
| `notificationsRoute.test.ts` | rota | o próprio admin lista, conta, marca uma e marca todas |
| `notificationsRouteImpersonation.test.ts` | rota | nada muda: os quatro casos de personificação e a recusa da l. 168 (painel comum sem alvo é barrado no contexto da request, antes do guard). Acrescente o admin declarando o painel admin, que passa a ler os próprios |
| `firestoreIndexes.test.ts` | existente | tem de passar com `listActiveAdminIds` |
| `apps/app/__tests__/notificationCopy.test.ts` | puro | `describeNotification` com o terceiro argumento; valor e prazo formatados nos três idiomas; texto sem `{` com `params: {}`. O primeiro teste compara o corpo com `.replace("{name}", …)` e precisa trocar também `{amount}` e `{deadline}` |
| `stripeDashboard.test.ts` (novo) | puro | teste e produção; `ch_`; recusa `javascript:`, `../`, URL, id vazio e não texto |
| `notificationsBell.test.tsx` | componente | item externo com `target`, `rel` e texto de aba nova; clique marca como lido; id inválido vira texto |
| `adminAccountNavigation.test.tsx` | layout | a `Navbar` do admin recebe `notifications` (o arquivo já localiza o elemento) |
| `accountPurchasesSection.test.tsx`, `userOverviewBlocks.test.tsx` | componente | selo `disputed` |

`paymentEventRecovery.test.ts:105` e `stripeSetupAccount.test.ts` usam a lista importada ou uma lista própria e não devem
precisar de mudança.

**O que o `/test` percorre:** `/admin` e `/admin/users/[id]` como admin; `/account?tab=billing` como
`credits@example.com` e personificando essa conta. Claro e escuro, desktop e 360 px, três idiomas. Confira que valor e
prazo cabem antes do corte de três linhas. `/impeccable audit` no popover do sino no painel admin.

**Como produzir os estados sem Stripe:** com o emulador e as variáveis de `docs/SETUP.md` (l. ~655-672), a API aceita
evento assinado localmente. O seed já cria um pacote pago para `credits@example.com` com `payment_intent`
`pi_seed_pack_<créditos>` (`apps/api/scripts/seedScenarios.mjs:248-273`). Assine um evento com
`stripe.webhooks.generateTestHeaderString({ payload, secret })`, lendo o segredo da variável de ambiente, e envie para
`POST /webhooks/payments` com ids de evento e `created` diferentes a cada passo.

## 7. Fatias e commits

| # | Commit | Conteúdo |
|---|--------|----------|
| 1 | `feat(sdk): add disputed purchase status and dispute notification types` | §4.1 |
| 2 | `feat(payments): listen to charge dispute events` | §4.2 |
| 3 | `feat(api): keep access while a purchase is disputed` | `dispute-state.ts`, `purchase-state.ts`, `purchase.repository.ts` e testes |
| 4 | `feat(api): reconcile disputes and notify admins` | `disputes.ts`, `payment-events.ts`, `listActiveAdminIds` e testes |
| 5 | `feat(api): let admins read their own notifications` | quatro rotas, comentário do guard e testes |
| 6 | `feat(app): show disputed purchases and dispute notices` | selo, `stripeDashboard.ts`, `notifications.ts`, `NotificationItem` e testes |
| 7 | `feat(app): show the notification bell in the admin panel` | layout do admin e teste |
| 8 | `feat(internationalization): add dispute copy in three languages` | §4.8 |
| 9 | `docs: document payment dispute handling` | §4.9 |
| 10 | `docs(features): payment-dispute-handling` | artefatos da tarefa |

O typecheck só fecha no conjunto: o commit 2 exige o `case` do 4, e o 6 exige as chaves do 8. Implemente na ordem SDK →
payments → API → i18n → app, para ver erro de tipo só onde falta trabalho, e commite na ordem da tabela, que é a do
`git-commits.md`.

Gates: `pnpm turbo run lint typecheck test test:emulator` (o emulador exige JDK 21).

## 8. Riscos e o que só a Stripe real confirma

**Riscos**

- **Ordem do deploy.** A `apps/app` antiga não conhece `disputed` e mostra um selo sem texto. Publique a app antes da API,
  ou as duas juntas.
- **Disputas antigas.** Com o cron ligado, a primeira execução depois do deploy processa as disputas dos últimos 30 dias e
  avisa as que seguem sem aviso, na ordem em que aconteceram. Pode chegar aviso de uma disputa já encerrada.
- **Corrida com a desistência.** Se a pessoa desistir depois de a disputa abrir e antes de o evento chegar, a Stripe
  recusa o reembolso. O código já trata: marca como recusado e alerta (`withdrawal-refund-rejected`). O acesso já saiu e
  não volta sozinho. Esse limite já existia.
- **Muitos admins.** São N leituras e N escritas por disputa. Aceitável na escala do core.
- **Reversão do deploy.** O código antigo não dá acesso a `disputed`: uma compra nesse estado perderia o acesso no próximo
  recálculo do perfil.
- **Admin promovido.** Pode ter avisos antigos da área comum. Os links deles caem no redirecionamento para `/admin`.

**Roteiro de sandbox** (cartões de <https://docs.stripe.com/testing>; entra no `PRE-PRODUCTION.md`)

| Cartão | O que medir |
|--------|-------------|
| `4000000000000259` | disputa por fraude: aviso, selo, link. Encerrar com `losing_evidence` e com `winning_evidence` no campo `uncategorized_text` |
| `4000000000001976` | consulta; escalar com `escalate_inquiry_evidence` e anotar qual evento chega e se o id é o mesmo |
| `4000000404000079` | várias disputas no mesmo pagamento |
| `4000000001000050` | estornada e depois contestada |
| `4000000404004816` | resolução automática: anotar se `charge.refunded` chega junto com `prevented` |

Meça também uma disputa em fatura de assinatura e confira o link no modo de teste e no de produção.

## 9. Fontes da Stripe

**Confirmado, lido em 2027-01-01**

- Estados, `payment_intent` que pode ser nulo, `evidence_details.due_by` nulo ou `0`, `amount` diferente da cobrança:
  <https://docs.stripe.com/api/disputes/object>
- Débito na abertura, sem outro reembolso durante a disputa, prazo de 7 a 21 dias, consulta (`warning_*`), disputa que
  nasce `lost`, várias disputas por pagamento, `lost → won` raro: <https://docs.stripe.com/disputes/how-disputes-work>
- Recurso por `charge.dispute.updated`, com fim em `closed`: <https://docs.stripe.com/disputes/arbitration>
- `closed` sai quando o status vira `lost`, `warning_closed` ou `won`; `funds_*` tratam de saldo:
  <https://docs.stripe.com/api/events/types>
- A resposta é aberta na página de detalhes do pagamento: <https://docs.stripe.com/disputes/responding>
- `charge_disputed` ao tentar reembolsar: <https://docs.stripe.com/error-codes>

**Não confirmado**

- O formato `https://dashboard.stripe.com[/test]/payments/<id>` (o repo já usa o mesmo padrão em `customers/<id>`).
- Qual evento sai quando a consulta vira disputa e quando `lost` vira `won`. O desenho não depende disso, porque decide
  pelo status, desde que o id da disputa seja o mesmo.
- Se `prevented` vem acompanhado de `charge.refunded`. Se não vier, a compra fica `paid` com o dinheiro devolvido.
- Prevalência em outros produtos: não pesquisada, a busca na web não estava disponível.

## 10. Perguntas em aberto (todas decididas)

Ninguém estava disponível para responder. Ordem usada: política do ciclo, spec, padrão do repositório, menor impacto.
Nenhuma ficou sem saída. "Produto" marca decisão de produto, escopo ou nome visível.

| # | Decisão | Alternativa descartada | Regra | Produto |
|---|---------|------------------------|-------|---------|
| 1 | Estado novo `disputed`, que mantém o acesso | campo separado na compra; suspender na abertura | `spec` | sim |
| 2 | Perda vira `refunded`, com o rótulo "Estornada" | estado `lost` com rótulo próprio | `spec` | sim |
| 3 | Selo "Em contestação" / "Disputed" / "En disputa", cor de atenção | cor de erro | `spec` | sim |
| 4 | Situação por disputa em `purchaseDispute`, um documento por pagamento | campos na compra, que não cobrem disputa antes dela nem várias | `repo_pattern` | não |
| 5 | Ouvir `created`, `updated` e `closed` | ouvir também `funds_*` | `least_impact` | não |
| 6 | Decidir por status e relógio do evento, com o payload | reler a disputa na Stripe | `repo_pattern` | não |
| 7 | Vitória depois de perda não devolve o acesso sozinha | restaurar acesso e créditos | `repo_pattern` | sim |
| 8 | Disputa parcial perdida retira o acesso inteiro | ignorar como no estorno parcial | `spec` | sim |
| 9 | Dois tipos de aviso: disputa e consulta; a consulta que escala avisa de novo | um tipo só com parâmetro | `spec` | sim |
| 10 | Texto genérico, sem dizer se é compra ou assinatura | consultar a Stripe no webhook | `repo_pattern` | sim |
| 11 | Falha ao avisar responde 500 e a reentrega completa | engolir o erro; fila de tarefas | `repo_pattern` | não |
| 12 | Todos os admins ativos recebem | só o primeiro; papel específico | `spec` | sim |
| 13 | Link para o pagamento, montado na app a partir do id | gravar a URL; link para a lista de disputas | `repo_pattern` | sim |
| 14 | `requireOwnAccountApi` nas quatro rotas | rotas `/admin/notifications` próprias | `repo_pattern` | não |
| 15 | Sino do admin sempre visível, sem página nova | só com cobrança ligada; página "ver todas" | `least_impact` | sim |
| 16 | Desistência indisponível durante a disputa, disponível na consulta | permitir e deixar a Stripe recusar | `repo_pattern` | sim |
| 17 | Não avisar o comprador | avisar que o acesso pode sair | `spec` | sim |
| 18 | `purchaseDispute` fica após a exclusão da conta, só com ids e datas | apagar junto com a conta | `repo_pattern` | não |
| 19 | `prevented` conta como encerrada, sem efeito na compra | tratar como perda | `least_impact` | sim |
