# Plano: motivos de cancelamento na home do admin (`cancellation-reasons-insight`)

Spec de origem: [`specs/features/cancellation-reasons-insight.md`](../../../../specs/features/cancellation-reasons-insight.md),
aprovada no board em 2026-12-24. Problema, evidência e corte de MVP são da spec. Este plano trata do como. As decisões tomadas sem perguntar estão em "Perguntas em aberto", com a opção
descartada e a regra usada.

O que o `/develop` precisa saber antes de começar:

1. A Stripe agenda o cancelamento do portal de dois jeitos, e o código de hoje só lê um deles (seção 1.3). Esse defeito é
   corrigido primeiro, porque o registro depende do mesmo teste.
2. O registro nunca guarda vínculo com a pessoa. Por isso o expurgo de conta não ganha passo novo, ao contrário do que a
   tabela de impacto da spec previa.
3. Um cancelamento feito pelo próprio produto leva uma marca na chamada à Stripe e aparece como "Conta excluída ou
   arquivada".

## Etapa 1. Análise

### 1. Contexto

#### 1.1 Objetivo

Guardar cada cancelamento uma vez (causa, motivo, plano, data) e mostrar na home do admin os últimos 90 dias agrupados
por motivo, com quantidade.

#### 1.2 Escopo

| Item | Valor |
|------|-------|
| Apps e pacotes | `packages/sdk`, `apps/api`, `apps/app`, `packages/internationalization` |
| `apps/web`, `apps/email` | N/A |
| Área | painel admin, seção "Cobrança" |
| Modo de produto | `subscription`; em `simple` a seção não existe (`BillingInsightsSection.tsx:46-48`) |
| Dependência de assinatura | nenhuma para quem vê; a rota já exige admin |

Fora de escopo, pela spec: comentário livre no painel, oferta de desconto, taxa e coortes, motivos personalizados do
portal com nome próprio, cancelamentos anteriores à entrega.

#### 1.3 O que o código faz hoje

- `apps/api/app/(routes)/webhooks/payments/route.ts:184-194`: os três eventos `customer.subscription.*` vão para
  `reconcileSubscription`. Um erro no handler vira 500 e a Stripe reentrega (`:282-289`); evento repetido é barrado por
  `wasProcessed` (`:278`).
- `apps/api/(shared)/lib/billing-sync.ts:239-298`: grava o estado no perfil, avisa a pessoa, audita e garante o nome do
  plano. Sem perfil, só registra `webhook-profile-not-found` (`:292`) e continua até o fim. Não há retorno antecipado.
- `apps/api/(shared)/lib/billing-state.ts:90`: do cancelamento, só `cancel_at_period_end` é lido.
- `apps/api/(shared)/lib/billing.ts:400`: o produto cancela com `stripe.subscriptions.cancel(subscriptionId)`, chamado
  pelo expurgo (`account-erasure.ts:185-208`) e pelo arquivamento (`users/[id]/route.ts:77-99`).

**Defeito encontrado.** O repo usa a API `2025-09-30.clover` (`packages/payments/index.ts`) e cria a sessão de checkout
sem `billing_mode` (`billing.ts:288-305`). A partir dessa versão o padrão da Stripe é o modo `flexible`,
e nele o cancelamento agendado pelo portal chega com `cancel_at` preenchido e `cancel_at_period_end: false`
([modos de cobrança](https://docs.stripe.com/billing/subscriptions/billing-mode),
[comparação](https://docs.stripe.com/billing/subscriptions/billing-mode/compare),
[portal](https://docs.stripe.com/customer-management/integrate-customer-portal), lidos em 2026-12-25). Pela
documentação, `billing-state.ts:90` grava `false` nesses casos. O efeito vai além desta feature:

- a aba de cobrança diz "renova em" para quem já cancelou (`AccountBillingPanel.tsx:171`);
- a trilha não registra "cancelamento agendado" (`subscription-audit.ts:39-45`);
- o aviso de reativação não sai (`subscription-notifications.ts:67-72`).

Não houve conta da Stripe para reproduzir. A correção aceita os dois formatos, então serve mesmo que uma conta esteja em
`classic`. `cancel_at` só vale como agendamento quando cai até o fim do período corrente. O dono pode marcar no Dashboard
um término para daqui a seis meses, e um *subscription schedule* também preenche o campo; nesses casos a assinatura ainda
renova, e a aba de cobrança, que mostra o fim do período corrente, diria "termina em" com a data errada.

### 2. Dados (Firestore)

#### 2.1 Coleção `subscriptionCancellation`

| Campo | Tipo | `null`? | Por quê |
|-------|------|---------|---------|
| id do documento | sha256 hex do `subscription.id` | não | um registro por assinatura, sem o id em claro |
| `cause` | `requested` \| `payment_failed` \| `payment_disputed` \| `account_closed` | não | separa quem pediu para sair |
| `feedback` | string crua da Stripe | sim | `null` é "não informado"; o valor cru permite rever o mapeamento depois |
| `priceId` | string | sim | o plano, pedido pela spec; não aparece no cartão |
| `canceledAt` | Timestamp | sim | campo da janela; `null` quando a pessoa desistiu do cancelamento |
| `ended` | boolean | não | assinatura encerrada não volta para agendada |
| `lastEventAt` | Timestamp | não | ordena os eventos deste registro |
| `recordedAt` | Timestamp | não | primeira gravação, como em `paidInvoice` |

Não entram: `customerId`, `profileId`, id da assinatura em claro, comentário, e-mail. Não há `userId` nem soft delete: o
registro é do negócio, não da pessoa, como `paidInvoice`.

#### 2.2 Chave e vínculo

| Opção | A favor | Contra |
|-------|---------|--------|
| Id da assinatura em claro | é o padrão de `subscriptionActivation` (`subscription-activation.repository.ts:33`) | `subscriptionActivation` guarda `customerId` na mesma chave e sobrevive ao expurgo: o motivo continuaria ligado ao cliente na Stripe |
| Id em claro, removido no expurgo | segue a letra da spec | o evento `deleted` chega depois do expurgo e recria o documento com o id; evitar isso pede uma lápide, que também é vínculo |
| **Hash do id (adotada)** | idempotente, sem vínculo para remover e nada a recriar | quem tem a lista de ids consegue recalcular o hash |

O hash é pseudonimização, não anonimização. Quem tiver acesso ao banco e aos ids da Stripe ainda consegue casar os
dois, inclusive a partir dos ids que `subscriptionActivation` já mantém. O `ROPA.md` precisa dizer isso. O repo já usa
`createHash("sha256")` como id em `email-unsubscribe-token.repository.ts:9-10`.

#### 2.3 O que conta como cancelamento

| Situação no evento | Conta? | Causa |
|--------------------|--------|-------|
| Viva, com `cancel_at_period_end`, ou com `cancel_at` até o fim do período corrente | sim, desde o agendamento | `requested` |
| Viva, com `cancel_at` depois do período corrente | ainda não: entra no último período ou quando terminar | `requested` |
| `status: canceled` | sim | pela `cancellation_details.reason` |
| Viva, sem agendamento | não; se havia registro aberto, sai da conta | |
| `incomplete_expired` | não: a primeira cobrança nunca foi paga | |
| `incomplete` cancelada pelo produto | sim, se a Stripe mandar `canceled`; causa `account_closed` | |
| Teste grátis cancelado pela pessoa | sim: a desistência no teste é informação que o dono quer | `requested` |
| `past_due`, `unpaid`, `paused`, sem agendamento | não: a assinatura ainda pode ser recuperada | |

Um término marcado para longe conta pela data do pedido. Se o pedido tiver mais de 90 dias quando a assinatura entrar no
último período, o cancelamento fica registrado mas não aparece no cartão. Só acontece com data escolhida pelo dono no
Dashboard ou com um *subscription schedule* de fim fixo, que o repo não cria.

**Data.** `canceled_at ?? ended_at ?? event.created`. Num cancelamento agendado, a Stripe define `canceled_at` como o momento
do pedido mais recente de alteração, não o do fim (`Subscriptions.d.ts:68-70`). A primeira data gravada fica até a pessoa desistir. Assim o cancelamento entra na
janela no dia da decisão, que é quando o motivo foi dado.

**Causa.** Nesta ordem: `payment_failed` e `payment_disputed` vêm da Stripe; a marca do produto sem motivo informado vira
`account_closed`; todo o resto é `requested`, inclusive `reason: null` e um valor que a Stripe venha a criar.

**Motivo.** Os oito valores de `feedback` (`Subscriptions.d.ts:347-379`). Valor desconhecido vira `other` e ausência vira
`not_informed`, os dois só na leitura.

#### 2.4 Ordem dos eventos

A gravação fica dentro de `reconcileSubscription`, depois do bloco do perfil e antes de `ensurePlanLabel`, e propaga o
erro. Três razões:

- Precisa rodar com e sem perfil: `findByStripeCustomerId` ignora perfil arquivado (`user.repository.ts:90-101`) e o
  expurgado não existe mais. Dentro do `if (profile)`, um evento de fim que chegasse depois do expurgo se perderia.
- Precisa do `result` do perfil para descartar evento atrasado.
- Se falhar, o 500 faz a Stripe reentregar, e aviso e auditoria já saíram (o comentário em `billing-sync.ts:261-262`
  explica por que o aviso não volta numa reentrega). É o que `recordPaidInvoice` já faz (`route.ts:75-106`).

| Caso | Resultado |
|------|-----------|
| Mesmo evento duas vezes | barrado por `wasProcessed`; se passar, a mesma chave recebe os mesmos valores |
| Motivo chega num evento posterior | completa o registro, sem criar outro |
| Desistência depois do agendamento | `canceledAt: null`, e a consulta por faixa deixa de achar o documento |
| Agendamento atrasado depois da desistência | registro existente: `lastEventAt` recusa. Sem registro: o perfil responde `skipped` e nada é gravado |
| `updated` atrasado depois de `deleted` | `ended` recusa |
| `deleted` com o perfil em `skipped`, `missing` ou inexistente | grava: o fim é definitivo |
| Assinatura encerrada e recontratada | assinatura nova, registro novo; a anterior continua contada |

Sobra uma corrida. Se não existe perfil nem registro e a desistência é processada antes do agendamento, o cancelamento
conta até a assinatura mudar de novo. Exige perda de vínculo e inversão de ordem ao mesmo tempo; fica documentada.

A volta do checkout (`syncCheckoutSession`, `billing-sync.ts:403`) também chama `reconcileSubscription`. Ela não grava
cancelamento: a assinatura acabou de nascer, e uma falha nessa coleção derrubaria a confirmação do pagamento.

#### 2.5 Consulta

`where("canceledAt", ">=", início)` com `.select("cause", "feedback")`. É um campo só, então vale o índice automático e
`firestore.indexes.json` não muda. `null` não entra em filtro de faixa do Firestore. Lê um documento por cancelamento em
90 dias, sem limite, como `listPaidBetween` (`paid-invoice.repository.ts:69-80`) faz com as faturas do mês.
`firestore.rules` nega tudo ao cliente e não muda.

#### 2.6 Dados existentes

Nada é migrado. Quem já tinha cancelamento agendado no dia do deploy entra na conta no próximo evento da assinatura, no
mais tardar quando ela terminar, com a data do pedido. O seed do emulador (`seed-emulator.mjs`) não cria cobrança e fica
como está; o QA insere documentos.

### 3. Contrato `@repo/sdk`

`BillingSummaryDataDTO` (`packages/sdk/src/types/payments/payments.ts`) ganha `cancellations`. A action
`payments.summary()` não muda. O campo é obrigatório, então o `typecheck` acusa toda fixture que monta o resumo.

### 4. API

| Item | Valor |
|------|-------|
| Rota | `GET /payments/summary`, existente |
| Guard | `requireAdminApi`, existente |
| Validação Zod | N/A, sem corpo nem query nova |
| `error.code` novo | nenhum |
| Falha na leitura | derruba o resumo inteiro, como as outras leituras do `Promise.all` (`billing-summary.ts:152-166`) |

### 5. Front-end

Um cartão novo, `BillingCancellationsCard`, na grade da seção, depois de "Planos mais vendidos" e em
`lg:col-span-2`. Sem rota, hook, `queryKey` ou prefetch novos.

**Direção visual** (`docs/DESIGN.md`). O propósito da tela é operar, e o que vence no cartão é a contagem por motivo.
Lista simples em linhas, no mesmo desenho de `BillingPlansCard.tsx:84-115`, sem gráfico, sem cor por motivo e sem
percentual: com três ou quatro casos, barra e porcentagem sugerem uma precisão que não existe. Sem animação: o dado
aparece no carregamento e nada muda por ação da pessoa. Nenhuma biblioteca nova, nenhum toast. É componente novo, então
passa pela `hallmark` (escopo de componente) no `/develop`, e a home do admin passa por `/impeccable audit` no `/test`.

Dentro do cartão, duas listas com título próprio:

- **Pediram para sair**: motivos por quantidade, "Não informado" incluído.
- **Outros encerramentos**: falha de pagamento, disputa, conta excluída ou arquivada.

Linha com zero não aparece, e lista vazia some com o título.

| Estado | Comportamento |
|--------|---------------|
| Carregando | mais um `Skeleton` na grade existente |
| Erro | o `LoadErrorState` da seção, sem mudança |
| Sem venda e sem cancelamento | o `Empty` geral da seção, com o texto citando também os cancelamentos |
| Com venda, sem cancelamento | o cartão com texto próprio, que explica de onde os dados virão e o que conferir no portal |
| Sem venda, com cancelamento | a grade aparece: `isWithoutAnySale` passa a exigir cancelamentos vazios |
| `simple` ou cobrança desligada | a seção não existe |

**Acessibilidade.** Cada `<ul>` tem `aria-labelledby` apontando para o seu `<h3>` (a seção é `h2`). O número é texto na
linha, com `tabular-nums`. Rótulo longo quebra com `[overflow-wrap:anywhere]`.

**"O painel leva à assinatura na Stripe"** está em "Fora do corte" e se apoia num id que o registro não guarda. Vira uma
frase no rodapé do cartão dizendo onde ler o comentário. Ver decisão 7.

### 6. Autorização e segurança

- A rota já é só de admin. Em impersonação o admin opera o painel comum e não vê a home do admin; nada muda.
- O DTO leva contagens e rótulos fixos. O valor cru desconhecido de `feedback` nunca chega ao cliente.
- O comentário livre não é lido para fora da comparação com a marca, não é gravado e não vai para log.
- O log novo leva tipo do evento, resultado e `requestId`. Não leva id de assinatura nem motivo.

### 7. Testes (Vitest)

Tudo em nível unitário com mock. Nenhum teste de emulador: a consulta é de campo único e a lógica da transação é função
pura.

| Arquivo | O que prova |
|---------|-------------|
| `apps/api/__tests__/subscriptionCancellation.test.ts` (novo) | `isCancellationScheduled` nos dois formatos; causa, motivo e data; tabela de `decideCancellationWrite`; agregação com desconhecido, ausente e empate |
| `apps/api/__tests__/subscriptionCancellationRepository.test.ts` (novo, no molde de `subscriptionActivationRepository.test.ts`) | id é o hash e o id em claro não aparece no documento; `skip` não escreve; filtro e `select` da leitura |
| `apps/api/__tests__/billingState.test.ts` | `cancel_at` igual ao fim do período marca `cancelAtPeriodEnd: true`; `cancel_at` depois dele mantém `false`; sem fim de período no payload, marca `true` |
| `apps/api/__tests__/billingSync.test.ts` | grava sem perfil; ignora não terminal com `skipped`; grava terminal com `skipped`; erro propaga; volta do checkout não grava |
| `apps/api/__tests__/paymentsWebhookRoute.test.ts` | falha do repositório responde 500 e não marca o evento |
| `apps/api/__tests__/billingSummary.test.ts` | janela de 90 dias a partir de `now` e o campo no resultado |
| `apps/app/__tests__/billingInsightsSection.test.tsx` | duas listas, zeros omitidos, vazio do cartão, sem venda com cancelamento, 3 idiomas |

Fixtures e mocks que quebram:

| Arquivo | Motivo |
|---------|--------|
| `billingSync.test.ts`, `paymentsWebhookRoute.test.ts`, `paymentsCheckoutConfirmRoute.test.ts` | carregam o `billing-sync` real: precisam de `vi.mock` do repositório novo |
| `billingSummary.test.ts` | `vi.mock` do repositório novo |
| `paymentsSummaryRoute.test.ts` | fixture `SUMMARY` |
| `accountErasure.test.ts:727,741`, `usersAdminDeleteBilling.test.ts:180,196`, `organizationOwnerExitArchivedMember.test.ts:349` | conferem os argumentos exatos de `cancel` |
| `billingInsightsSection.test.tsx` | fixture do resumo habilitado (duas montagens, `:149` e `:431`) |

`useBillingSummary.test.tsx` usa `{ enabled: false }`, e `adminHomeClient.test.tsx` e
`adminHomeActivityDegraded.test.tsx` mockam a seção: não quebram.

### 8. O que o `/test` percorre

**Webhook assinado contra o emulador**, com chaves de mentira, como em `admin-billing-insights` e
`conversion-funnel-metrics`:

1. Agendado com `cancel_at` igual ao fim do período e `cancel_at_period_end: false`, `feedback: too_expensive`. Conferir o cartão e, no painel
   comum, "termina em" na aba de cobrança.
2. O mesmo com `cancel_at_period_end: true`.
3. Reentrega do mesmo evento, e um evento novo com o mesmo conteúdo: conta uma vez.
4. Agendado sem motivo e, depois, outro evento com motivo: um documento só, motivo atualizado.
5. Desistência: sai da conta. Depois, o agendamento antigo de novo com outro id de evento: continua fora.
6. Fim por `payment_failed` e por `payment_disputed`.
7. Fim sem perfil, com a marca do produto: "Conta excluída ou arquivada".
8. Fim com a marca para quem já tinha agendado com motivo: o motivo da pessoa fica.
9. `feedback` inventado: "Outro".
10. `incomplete_expired`: não conta.
11. `cancel_at` seis meses depois do fim do período: não conta, e a aba de cobrança continua em "renova em".

**Documentos inseridos no emulador**, para a tela: os oito motivos mais "não informado"; só outras causas; um cancelamento
de 91 dias atrás; lista vazia com e sem venda; contagem de quatro dígitos.

**Tela**: pt-br, en e es; claro e escuro; 390 e 1440 px; carregando, erro, vazio; `NEXT_PUBLIC_PRODUCT_MODE=simple`.
`GET /payments/summary` com usuário comum responde 403.

**🔒 Precisa de conta real da Stripe** (não reprova a entrega):

- cancelar pelo portal escolhendo "muito caro" soma um nesse grupo;
- em qual formato o portal agenda, se `cancel_at` é igual a `current_period_end` do item, e se `reason` e `canceled_at` já vêm no agendamento;
- se o motivo chega no mesmo evento ou num posterior;
- se a marca enviada em `cancel` volta em `cancellation_details.comment` do evento `deleted`, e se enviar só o comentário
  preserva o `feedback` anterior;
- que valor um motivo personalizado do portal traz.

### 9. Critérios de aceite

# Critérios de Aceite (Checklist)

- [ ] **Cada cancelamento gera um registro só**
  Um cancelamento agendado cria um documento em `subscriptionCancellation` com causa, motivo, plano e data. Reentrega do
  mesmo evento, evento novo com o mesmo conteúdo e o fim da assinatura atualizam esse documento, e a contagem do cartão
  continua em 1.

- [ ] **Agendamento é reconhecido nos dois formatos da Stripe**
  Uma assinatura viva com `cancel_at` no fim do período corrente e `cancel_at_period_end: false` conta igual a uma com
  `cancel_at_period_end: true`. Nos dois casos a aba de cobrança da pessoa mostra a data de término, não a de renovação, e
  a trilha registra "cancelamento agendado". Com `cancel_at` depois do período corrente, a assinatura ainda renova: a aba
  mostra a renovação e o cancelamento não conta por enquanto.

- [ ] **Motivo que chega depois completa o registro**
  Se o primeiro evento vem sem `feedback` e um posterior traz o motivo, o cancelamento sai de "Não informado" e entra no
  grupo certo. O total não muda. Um evento mais antigo que o último processado não altera o registro.

- [ ] **Quem desiste sai da conta**
  Quando a pessoa reativa a assinatura antes do fim do período, o cancelamento deixa de aparecer no cartão na próxima
  leitura. Se o evento de agendamento chegar de novo, atrasado, a contagem não volta. Se ela cancelar outra vez, conta uma
  vez, com a data nova.

- [ ] **Falta de pagamento e disputa ficam separadas**
  Assinatura encerrada com `reason` `payment_failed` ou `payment_disputed` aparece em "Outros encerramentos", cada uma na
  sua linha, e nunca em "Pediram para sair". Assinatura em `past_due` ou `unpaid` ainda não conta.

- [ ] **"Não informado" é um grupo próprio**
  Pedido de cancelamento sem `feedback` aparece em "Não informado" dentro de "Pediram para sair". Um `feedback` que o
  código não conhece aparece em "Outro", a tela não quebra e o valor cru não vai para o navegador.

- [ ] **Cancelamento feito pelo produto é reconhecido**
  Excluir a própria conta ou ter o usuário arquivado pelo admin soma em "Conta excluída ou arquivada", não em "Não
  informado". Vale mesmo quando o evento de fim chega depois do expurgo, sem perfil. Se a pessoa já tinha pedido o
  cancelamento antes, ficam a causa e o motivo dela.

- [ ] **O registro não aponta para a pessoa**
  O documento não tem id de perfil, de cliente nem de assinatura em claro, nem comentário. O evento de fim que chega depois
  da exclusão da conta grava causa, plano e data e não recria vínculo.

- [ ] **A janela é de 90 dias pela data do pedido**
  Cancelamento pedido há 89 dias conta e há 91 dias não conta, mesmo que a assinatura tenha terminado ontem. A data é a do
  pedido (`canceled_at`), e só na falta dela a do fim ou a do evento.

- [ ] **Primeira cobrança que nunca foi paga não conta**
  Assinatura em `incomplete_expired` não gera registro, porque a pessoa nunca chegou a assinar. Teste grátis cancelado pela
  pessoa conta.

- [ ] **Estado vazio explica a origem dos dados**
  Com vendas e sem cancelamentos, o cartão diz que os dados vêm do webhook da Stripe a partir de agora e que a pergunta de
  motivo precisa estar ligada no portal. Sem venda nenhuma, o estado vazio da seção cita também os cancelamentos.

- [ ] **Cancelamento sem venda registrada aparece**
  Se não há plano vigente, contratação nem fatura, mas existe cancelamento na janela, o cartão aparece no lugar do estado
  vazio geral. É o caso de todo mundo ter saído, ou de `invoice.paid` não estar cadastrado no endpoint.

- [ ] **Falha não perde cancelamento nem repete aviso**
  Se a gravação falhar, o webhook responde 500 `PAYMENTS_WEBHOOK_HANDLER_FAILED`, o evento não é marcado como processado e
  a reentrega grava o registro. O aviso no sino e o registro de auditoria não se duplicam. A confirmação da volta do
  checkout não depende dessa gravação.

- [ ] **Só admin vê, e só no modo assinatura**
  `GET /payments/summary` com usuário comum responde 403. Com `NEXT_PUBLIC_PRODUCT_MODE=simple` ou a cobrança desligada, a
  seção não aparece. Erro na leitura mostra o estado de erro da seção com "Tentar de novo".

- [ ] **Textos nos 3 idiomas, claro e escuro, 390 e 1440 px**
  Todos os rótulos trocam com o idioma, sem chave crua nem texto em português no inglês ou espanhol. O cartão mostra
  quantidades, sem percentual. Rótulo longo quebra a linha sem empurrar o número para fora.

## Etapa 2. Blueprint técnico

### 10.1 SDK

`packages/sdk/src/types/payments/payments.ts`:

```ts
/** The provider's own values, plus `not_informed` for people who skipped the question. */
export type BillingCancellationReason =
    | "customer_service"
    | "low_quality"
    | "missing_features"
    | "other"
    | "switched_service"
    | "too_complex"
    | "too_expensive"
    | "unused"
    | "not_informed";

export type BillingCancellationOtherCause =
    | "payment_failed"
    | "payment_disputed"
    | "account_closed";

/** Counted by the day the cancellation was requested, over the last `windowDays` days. */
export type BillingCancellationsDTO = {
    windowDays: number;
    /** People who asked to leave. Sorted by count; groups with none are left out. */
    requested: { reason: BillingCancellationReason; count: number }[];
    /** Subscriptions that ended for another cause, same rules. */
    otherCauses: { cause: BillingCancellationOtherCause; count: number }[];
};

export type BillingSummaryDataDTO = {
    // ...
    conversion: BillingConversionDTO;
    cancellations: BillingCancellationsDTO;
};
```

`packages/sdk/src/types/payments/index.ts` já reexporta `payments.ts` com `*`; nada muda ali.

Trecho novo da resposta de `GET /payments/summary`:

```json
{
  "cancellations": {
    "windowDays": 90,
    "requested": [
      { "reason": "too_expensive", "count": 3 },
      { "reason": "not_informed", "count": 2 }
    ],
    "otherCauses": [{ "cause": "payment_failed", "count": 1 }]
  }
}
```

### 10.2 API: agendamento nos dois formatos

`apps/api/(shared)/lib/billing-state.ts`:

```ts
/**
 * Flexible billing schedules the end through `cancel_at` and leaves `cancel_at_period_end`
 * false; classic billing sets the flag. A `cancel_at` past the current period still renews.
 */
export function isCancellationScheduled(
    subscription: Stripe.Subscription
): boolean {
    if (subscription.cancel_at_period_end) {
        return true;
    }
    if (!subscription.cancel_at) {
        return false;
    }
    const periodEnd = subscription.items?.data?.[0]?.current_period_end;
    return !periodEnd || subscription.cancel_at <= periodEnd;
}

-        cancelAtPeriodEnd: subscription.cancel_at_period_end ?? false,
+        cancelAtPeriodEnd: isCancellationScheduled(subscription),
```

O nome `cancelAtPeriodEnd` fica: renomear mexeria no documento do perfil e em todos os consumidores.

### 10.3 API: lógica pura

`apps/api/(shared)/lib/subscription-cancellation.ts` (novo). Importa de `billing-state.ts` e não importa repositório.

```ts
export const PRODUCT_CANCELLATION_COMMENT = "account_closed_by_product";
export const CANCELLATION_WINDOW_DAYS = 90;

export type CancellationCause = "requested" | BillingCancellationOtherCause;

export type CancellationRecord = {
    cause: CancellationCause;
    feedback: string | null;
    priceId: string | null;
    canceledAt: Date;
    ended: boolean;
};

export type StoredCancellation = {
    cause: CancellationCause;
    feedback: string | null;
    priceId: string | null;
    canceledAt: Date | null;
    ended: boolean;
    lastEventAt: Date;
};

/** `null` when the subscription is not on its way out. */
export function toCancellationRecord(
    subscription: Stripe.Subscription,
    eventCreatedSeconds: number
): CancellationRecord | null {
    const ended = subscription.status === "canceled";
    const expiredUnpaid = subscription.status === "incomplete_expired";
    if (expiredUnpaid || !(ended || isCancellationScheduled(subscription))) {
        return null;
    }
    const canceledSeconds =
        subscription.canceled_at ?? subscription.ended_at ?? eventCreatedSeconds;
    return {
        cause: causeOf(subscription.cancellation_details),
        feedback: subscription.cancellation_details?.feedback ?? null,
        priceId: subscription.items?.data?.[0]?.price?.id ?? null,
        canceledAt: new Date(canceledSeconds * MS_PER_SECOND),
        ended,
    };
}

function causeOf(
    details: Stripe.Subscription.CancellationDetails | null
): CancellationCause {
    if (
        details?.reason === "payment_failed" ||
        details?.reason === "payment_disputed"
    ) {
        return details.reason;
    }
    return details?.comment === PRODUCT_CANCELLATION_COMMENT && !details.feedback
        ? "account_closed"
        : "requested";
}
```

Decisão de escrita, com `incoming = null` para "não está saindo":

```ts
export function decideCancellationWrite(
    stored: StoredCancellation | null,
    incoming: CancellationRecord | null,
    eventAt: Date
): StoredCancellation | null {
    if (!stored) {
        return incoming ? { ...incoming, lastEventAt: eventAt } : null;
    }
    if (stored.ended && !incoming?.ended) {
        return null;
    }
    const closesIt = Boolean(incoming?.ended) && !stored.ended;
    if (eventAt < stored.lastEventAt && !closesIt) {
        return null;
    }
    if (!incoming) {
        return {
            ...stored,
            cause: "requested",
            feedback: null,
            canceledAt: null,
            lastEventAt: eventAt,
        };
    }

    const wasCounted = stored.canceledAt !== null;
    const keepsOwnRequest =
        wasCounted &&
        stored.cause === "requested" &&
        incoming.cause === "account_closed";
    return {
        cause: keepsOwnRequest ? stored.cause : incoming.cause,
        feedback: incoming.feedback ?? (wasCounted ? stored.feedback : null),
        priceId: incoming.priceId ?? stored.priceId,
        canceledAt: stored.canceledAt ?? incoming.canceledAt,
        ended: incoming.ended,
        lastEventAt: new Date(
            Math.max(eventAt.getTime(), stored.lastEventAt.getTime())
        ),
    };
}
```

O retorno é o documento inteiro ou `null` para não escrever. `incomplete_expired` sem registro cai no primeiro `if` e não
grava.

A agregação fica no mesmo arquivo, `summarizeCancellations(rows): BillingCancellationsDTO`:

- `requested` → motivo conhecido como está, `null` → `not_informed`, desconhecido → `other`;
- as demais causas → `otherCauses`;
- quantidade decrescente; no empate, `other` e `not_informed` por último, e o resto em ordem alfabética do código.

### 10.4 API: repositório

`apps/api/(shared)/repositories/subscription-cancellation.repository.ts` (novo). Sem mapper: o documento não sai da API
como DTO, como em `purchase.repository.ts:82` e `email-unsubscribe-token.repository.ts`. A conversão de `Timestamp` fica
numa função do arquivo, com `normalizeFirestoreInstant`.

```ts
const documentIdOf = (subscriptionId: string): string =>
    createHash("sha256").update(subscriptionId).digest("hex");

class SubscriptionCancellationRepository extends BaseRepository<CancellationRow> {
    constructor() {
        super(db, "subscriptionCancellation");
    }

    reconcile(
        subscriptionId: string,
        incoming: CancellationRecord | null,
        eventAt: Date
    ): Promise<"written" | "skipped"> {
        const ref = this.db
            .collection(this.table)
            .doc(documentIdOf(subscriptionId));

        return this.db.runTransaction(async (transaction) => {
            const snapshot = await transaction.get(ref);
            const raw = snapshot.data();
            const next = decideCancellationWrite(
                raw ? toStoredCancellation(raw) : null,
                incoming,
                eventAt
            );
            if (!next) {
                return "skipped";
            }
            transaction.set(ref, {
                ...next,
                recordedAt: raw?.recordedAt ?? new Date(),
            });
            return "written";
        });
    }

    async listRequestedSince(start: Date): Promise<CancellationRow[]> {
        const snapshot = await this.db
            .collection(this.table)
            .where("canceledAt", ">=", start)
            .select("cause", "feedback")
            .get();
        return snapshot.docs.map((docSnap) => toCancellationRow(docSnap.data()));
    }
}
```

Custo: cada evento de assinatura passa a ler um documento a mais, mesmo sem cancelamento. É assim que a desistência é
percebida.

Documento de exemplo:

```json
{
  "cause": "requested",
  "feedback": "too_expensive",
  "priceId": "price_qa",
  "canceledAt": "Timestamp(2026-12-20T14:00:00Z)",
  "ended": false,
  "lastEventAt": "Timestamp(2026-12-20T14:00:02Z)",
  "recordedAt": "Timestamp(2026-12-20T14:00:03Z)"
}
```

### 10.5 API: ligação no `billing-sync.ts`

```ts
     const state = toSubscriptionState(subscription, origin.createdSeconds);
     const profile = await findSubscriptionOwner(subscription);
+    let outdated = false;

     if (profile) {
         const { result, previous } = await userRepository.applySubscriptionState(...);
+        outdated = result === "skipped";
         // ...aviso e auditoria, sem mudança
     } else {
         logProfileNotFound(origin.type, requestId);
     }

+    if (origin.type !== CHECKOUT_RETURN_ORIGIN_TYPE) {
+        await recordCancellation(origin, subscription, outdated, requestId);
+    }

     if (state.priceId) {
         await ensurePlanLabel(stripe, state.priceId, requestId);
     }
```

```ts
/**
 * Throws on failure, so the provider delivers the event again. An event the profile refused
 * as outdated is ignored unless it ends the subscription: an ending is never undone.
 */
async function recordCancellation(
    origin: BillingSyncOrigin,
    subscription: Stripe.Subscription,
    outdated: boolean,
    requestId: string | null
): Promise<void> {
    const cancellation = toCancellationRecord(subscription, origin.createdSeconds);
    if (outdated && !cancellation?.ended) {
        return;
    }
    const result = await subscriptionCancellationRepository.reconcile(
        subscription.id,
        cancellation,
        new Date(origin.createdSeconds * MS_PER_SECOND)
    );
    if (result === "written") {
        logEvent("payments", "webhook-cancellation-recorded", {
            eventType: origin.type,
            requestId,
        });
    }
}
```

`MS_PER_SECOND` hoje é declarado na linha 358 do arquivo; subir a constante para o topo se o lint reclamar.

### 10.6 API: marca do cancelamento feito pelo produto

`apps/api/(shared)/lib/billing.ts:400`:

```ts
-        await stripe.subscriptions.cancel(subscriptionId);
+        await stripe.subscriptions.cancel(subscriptionId, {
+            cancellation_details: { comment: PRODUCT_CANCELLATION_COMMENT },
+        });
```

`SubscriptionCancelParams` aceita `comment` e `feedback`, e não aceita `metadata` (`SubscriptionsResource.d.ts:1956-2002`).
A marca viaja na mesma chamada que cancela, então não existe estado intermediário, e chega no evento mesmo com o perfil já
apagado. Efeito colateral: substitui na Stripe um comentário que a pessoa tenha deixado antes, só para conta excluída ou
arquivada.

Se o teste com conta real mostrar que o comentário não volta no evento, esses casos caem em "Não informado". Nada quebra,
mas o critério falha, e a saída é `subscriptions.update` com `metadata` antes do `cancel`.

### 10.7 API: resumo

`apps/api/(shared)/lib/billing-summary.ts`:

```ts
+    const cancellationsStart = new Date(
+        now.getTime() - CANCELLATION_WINDOW_DAYS * MS_PER_DAY
+    );
     // no Promise.all
+    subscriptionCancellationRepository.listRequestedSince(cancellationsStart),
     // no retorno
+    cancellations: summarizeCancellations(cancellationRows),
```

### 10.8 App

```
apps/app/app/[locale]/(authenticated)/(admin)/admin/(pages)/(components)/
  BillingCancellationsCard.tsx     novo
  BillingInsightsSection.tsx       cartão na grade, skeleton, isWithoutAnySale
```

`BillingInsightsSection.tsx`:

```tsx
 function isWithoutAnySale(summary: BillingSummaryDataDTO): boolean {
     return (
         summary.plans.length === 0 &&
         summary.recentActivations.length === 0 &&
-        summary.revenue.trackingSince === null
+        summary.revenue.trackingSince === null &&
+        summary.cancellations.requested.length === 0 &&
+        summary.cancellations.otherCauses.length === 0
     );
 }
```

O nome deixa de descrever a função; trocar para `hasNoBillingData`. Na grade, depois de `BillingPlansCard`:

```tsx
<BillingCancellationsCard
    cancellations={summary.cancellations}
    className="lg:col-span-2"
    copy={billingCopy.cancellations}
    locale={locale}
/>
```

Skeleton novo, `h-72 w-full rounded-xl lg:col-span-2`; o `/develop` ajusta à altura medida do cartão com dados.

`BillingCancellationsCard.tsx`:

```tsx
export function BillingCancellationsCard({
    cancellations,
    copy,
    locale,
    className,
}: BillingCancellationsCardProps) {
    const { requested, otherCauses, windowDays } = cancellations;
    const isEmpty = requested.length === 0 && otherCauses.length === 0;

    return (
        <Card className={className}>
            <CardHeader>
                <CardTitle>
                    {copy.title.replace("{days}", String(windowDays))}
                </CardTitle>
                <CardDescription>{copy.description}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-6">
                {isEmpty ? (
                    <p className="text-pretty text-muted-foreground text-sm">
                        {copy.empty}
                    </p>
                ) : (
                    <>
                        <div className="grid gap-6 lg:grid-cols-2">
                            <CancellationGroup
                                locale={locale}
                                rows={requested.map(({ reason, count }) => ({
                                    key: reason,
                                    label: copy.reasons[reason],
                                    count,
                                }))}
                                title={copy.requestedTitle}
                            />
                            <CancellationGroup
                                locale={locale}
                                rows={otherCauses.map(({ cause, count }) => ({
                                    key: cause,
                                    label: copy.causes[cause],
                                    count,
                                }))}
                                title={copy.otherCausesTitle}
                            />
                        </div>
                        <p className="text-pretty text-muted-foreground text-xs">
                            {copy.commentNote}
                        </p>
                    </>
                )}
            </CardContent>
        </Card>
    );
}
```

`CancellationGroup` fica no mesmo arquivo: devolve `null` sem linhas; senão, `<h3 id>` e
`<ul aria-labelledby className="flex flex-col divide-y divide-border">`, com o `<li>` de `BillingPlansCard.tsx:88-112` sem
o quadrado de cor. Número com `Intl.NumberFormat(locale)`. O id do `<h3>` vem de `useId()`.

### 10.9 i18n

`packages/internationalization/translations/apps/app/pages/admin/home.ts`, bloco `billing.cancellations`, com a mesma
estrutura nos três idiomas. As chaves de `reasons` e `causes` são os valores do DTO, como `billing.status` já faz na aba de
cobrança (`AccountBillingPanel.tsx`).

| Chave | pt-br | en | es |
|-------|-------|----|----|
| `title` | Cancelamentos nos últimos {days} dias | Cancellations in the last {days} days | Cancelaciones en los últimos {days} días |
| `description` | Pela data do pedido. Quem desiste do cancelamento antes do fim do período sai da conta. | By request date. Anyone who changes their mind before the period ends is not counted. | Por fecha de solicitud. Quien se arrepiente antes de que termine el período no se cuenta. |
| `requestedTitle` | Pediram para sair | Asked to leave | Pidieron irse |
| `otherCausesTitle` | Outros encerramentos | Ended for other causes | Otros cierres |
| `reasons.too_expensive` | Muito caro | Too expensive | Demasiado caro |
| `reasons.missing_features` | Faltam recursos | Missing features | Faltan funciones |
| `reasons.switched_service` | Trocou por outro serviço | Switched to another service | Cambió a otro servicio |
| `reasons.unused` | Não usa mais | No longer uses it | Ya no lo usa |
| `reasons.customer_service` | Atendimento ruim | Poor customer service | Mala atención |
| `reasons.too_complex` | Difícil de usar | Too hard to use | Difícil de usar |
| `reasons.low_quality` | Qualidade abaixo do esperado | Lower quality than expected | Calidad inferior a la esperada |
| `reasons.other` | Outro | Other | Otro |
| `reasons.not_informed` | Não informado | Not given | No informado |
| `causes.payment_failed` | Falha no pagamento | Payment failed | Pago fallido |
| `causes.payment_disputed` | Cobrança contestada | Disputed charge | Cargo disputado |
| `causes.account_closed` | Conta excluída ou arquivada | Account deleted or archived | Cuenta eliminada o archivada |
| `commentNote` | Se a pessoa deixou um comentário, ele fica na página da assinatura, no painel da Stripe. | If someone left a comment, it is on the subscription page in the Stripe Dashboard. | Si la persona dejó un comentario, está en la página de la suscripción, en el panel de Stripe. |
| `empty` | Nenhum cancelamento registrado neste período. Os próximos chegam pelo webhook da Stripe; os anteriores a esta contagem não entram. Para receber o motivo, deixe ligada a pergunta de cancelamento no portal do cliente da Stripe. | No cancellations recorded in this period. New ones arrive through the Stripe webhook; earlier ones are not included. To receive the reason, keep the cancellation question on in the Stripe customer portal. | Ninguna cancelación registrada en este período. Las próximas llegan por el webhook de Stripe; las anteriores a este conteo no se incluyen. Para recibir el motivo, mantén activada la pregunta de cancelación en el portal del cliente de Stripe. |

`billing.empty.description` passa a citar os cancelamentos: em pt-br, "...as contratações, os planos, o valor recebido e os
cancelamentos aparecem aqui."; em en e es, o equivalente no texto já existente. O espanhol do arquivo
trata por tú ("Comprueba que"), e a tabela segue isso. `apiErrors`: nada novo.

### 10.10 Documentação

| Arquivo | Mudança |
|---------|---------|
| `docs/PAYMENTS.md:25` e `:32` | resumo do admin e seção de cobrança citam os cancelamentos |
| `docs/PAYMENTS.md:140-154` | "Três coleções" vira quatro, com a linha de `subscriptionCancellation` e a exceção do índice por hash |
| `docs/PAYMENTS.md`, linha `customer.subscription.*` | grava também o cancelamento, com e sem perfil |
| `docs/PAYMENTS.md`, exclusão e exportação de conta | a marca enviada à Stripe e por que o registro fica |
| `docs/PAYMENTS.md`, "Churn, MRR e coortes na Stripe" | uma frase: motivos aparecem na home; taxa continua na Stripe |
| `docs/PAYMENTS.md`, limitações | término marcado para depois do período corrente só conta no último período; cancelamento feito pelo dono no Dashboard cai em "Não informado" |
| `docs/ROPA.md:78,79,81,83` | coleção nova, o que guarda, hash como pseudonimização, sobrevive à exclusão |
| `docs/SUBPROCESSORS.md:33` | coleção nova na lista do Firestore |
| `docs/PRE-PRODUCTION.md`, passo 2 do Stripe | ligar a pergunta de cancelamento, em sandbox e em live |
| `docs/PRE-PRODUCTION.md`, passo 6 | "Não aplique TTL" inclui a coleção nova, ou a janela de 90 dias perde documentos |
| `docs/PRE-PRODUCTION.md`, checklist | roteiro 🔒 da seção 8 |

`CHANGELOG.md`, `specs/BACKLOG.md` e a spec ficam para o `/spec --close`.

### 10.11 Ordem de implementação e commits

1. `fix(api): read scheduled cancellations from flexible billing`
2. `feat(sdk): add cancellations to the billing summary`
3. `feat(api): record subscription cancellations from the payments webhook`
4. `feat(api): mark subscriptions canceled by the product`
5. `feat(api): group recent cancellations in the billing summary`
6. `feat(internationalization): add cancellation reason labels`
7. `feat(app): show cancellation reasons on the admin home`
8. `docs: describe cancellation tracking and its portal setup`
9. `docs(features): cancellation-reasons-insight`

Entre o 2 e o 5 o `typecheck` da API falha, porque o DTO já exige o campo. Se o `/review` quiser cada commit verde, o 2 vai
junto do 5. O i18n vem antes da app porque a app não compila sem as chaves.

### 10.12 Env e configuração

Nenhuma variável, dependência, índice, regra ou evento de webhook novo: os três `customer.subscription.*` já estão entre
os dez eventos cadastrados.

## Perguntas em aberto (decididas)

| # | Questão | Adotada | Descartada | Regra | Produto? |
|---|---------|---------|------------|-------|----------|
| 1 | Chave do registro | hash do id da assinatura, sem vínculo | id em claro; id em claro com passo no expurgo | `spec` (não pode apontar para a pessoa) | não |
| 2 | Leitura de `cancel_at` em todo o repo | corrigir `billing-state.ts:90` nesta entrega, em commit próprio, só para término até o fim do período corrente | só no registro novo, deixando a aba de cobrança errada; aceitar qualquer `cancel_at`, que erraria a data de término distante | `policy` (§3, defeito no caminho) | não |
| 3 | Reconhecer cancelamento do produto | marca em `cancellation_details.comment` | `metadata` em chamada separada; gravação local ao lado do cancelamento | `least_impact` | não |
| 4 | Onde mostrar conta excluída ou arquivada | linha própria em "Outros encerramentos" | esconder do cartão; somar em "Não informado" | `spec` (não inflar "não informado") | **sim** |
| 5 | Data que vale na janela | a do pedido | a do fim da assinatura | `spec` ("quem desiste antes do fim sai da conta" supõe contar desde o pedido) | **sim** |
| 6 | Teste grátis cancelado e cobrança nunca paga | o primeiro conta, `incomplete_expired` não | contar os dois; excluir os dois | `least_impact` | **sim** |
| 7 | "O painel leva à assinatura na Stripe" | frase dizendo onde ler o comentário | link por assinatura, que exigiria guardar o id em claro | `spec` (está fora do corte e conflita com o vínculo) | **sim** |
| 8 | Quem já tinha pedido para sair e depois excluiu a conta | mantém a causa e o motivo da pessoa | trocar por "conta excluída" | `least_impact` | **sim** |
| 9 | Falha na leitura dos cancelamentos | derruba o resumo, como as outras leituras | degradar só o cartão | `repo_pattern` | não |
| 10 | Nomes visíveis | textos da seção 10.9 | | `repo_pattern` | **sim** |
| 11 | Formato do cartão | duas listas, sem gráfico nem percentual | barras por motivo | `spec` (quantidade, não percentual) | não |

### Divergências com a spec

- A tabela de impacto pede um "passo no expurgo da conta", e `contends_on` lista `account-erasure.ts`. Com a chave por hash
  não há vínculo a remover, e o arquivo não muda. Os arquivos tocados no lugar são `apps/api/(shared)/lib/billing.ts` e
  `billing-state.ts`; o `contends_on` da spec já reflete a troca.
- A spec descreve o cancelamento agendado por `billing-state.ts:90`, que lê só `cancel_at_period_end`. Pela documentação da
  Stripe, isso não cobre assinaturas no modo `flexible`, o padrão da versão de API do repo.
- "Índice novo no Firestore, se a consulta exigir": não exige.

### Pendências de infra

- Conferir, em sandbox e em live, se a pergunta de motivo está ligada no portal: Settings → Billing → Customer portal →
  Cancellations. A documentação da Stripe se contradiz sobre o padrão: a página de
  [configuração do portal](https://docs.stripe.com/customer-management/configure-portal) diz ligada, e a de
  [cancelamento](https://docs.stripe.com/customer-management/cancellation-page) ensina a ligar (lidas em 2026-12-25).
- Rodar o roteiro 🔒 da seção 8 numa conta de sandbox.

### Referências não lidas

- Conta real ou sandbox da Stripe: sem acesso. Tudo que depende do comportamento do portal está marcado como 🔒.
- A busca na web não estava liberada; as páginas da Stripe citadas foram abertas direto pelo endereço.
- ClickUp, Figma e prints: não há para esta tarefa.
