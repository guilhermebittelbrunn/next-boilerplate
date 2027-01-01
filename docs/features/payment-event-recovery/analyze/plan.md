# Recuperar eventos de pagamento perdidos: análise e blueprint

Spec: `specs/features/payment-event-recovery.md` (o corte de MVP dela vale inteiro). Branch:
`feat/payment-event-recovery`.

Nos caminhos abaixo, `(shared)/` é `apps/api/(shared)/` e `routes/` é `apps/api/app/(routes)/`. As linhas foram
conferidas no código depois do merge de `origin/main` (`8b8b0616`).

# Etapa 1: análise

## 1. Contexto e escopo

A Stripe reentrega um evento por até três dias. Se o webhook ficar fora do ar mais do que isso (segredo errado, endpoint
desativado, deploy quebrado), o evento some e o perfil guarda um estado antigo: quem cancelou mantém o acesso, a fatura
paga não entra na receita. Uma tarefa diária passa a buscar na Stripe os eventos que a API não registrou e a processá-los
pelo mesmo código do webhook. Um comando faz a mesma busca à mão.

**Entra** o corte da spec:

| Item do corte | Onde fica neste plano |
|---|---|
| Busca diária dos eventos não entregues, só dos tipos que o webhook trata | seções 4 e 8 |
| Ligada sempre que a cobrança está configurada, sem variável própria | seção 10 |
| Mesmo processamento do webhook, do mais antigo ao mais novo | seções 6 e 8 |
| Evento já processado é ignorado; um que falha não impede o seguinte | seções 6 e 8 |
| Aviso ao coletor de erros com quantidade e tipos, sem dado pessoal | seção 7 |
| Comando manual com um modo que só mostra | seção 9 |
| Cobrança desligada: a tarefa responde que não há nada a fazer | seção 10 |

**Fica fora:** comparar cada assinatura gravada com a Stripe, tela no admin e eventos com mais de 30 dias. O plano
acrescenta à lista: aplicar a conferência de versão da seção 5 ao próprio webhook.

| Área | Impacto |
|---|---|
| `apps/api` | rota `GET /cron/payment-events`, dois arquivos em `(shared)/lib`, um método no repositório, uma regra em `billing-state.ts`, um cron, um script |
| `docs/` | cobrança, pré-produção, forking, segurança, ROPA, backup e entrega |
| `packages/*`, `apps/app`, `apps/web`, `apps/email` | nenhum |
| i18n | nenhum. `CRON_NOT_CONFIGURED`, `CRON_UNAUTHORIZED` e `PAYMENTS_PROVIDER_UNAVAILABLE` já existem em `apiErrors` nos 3 idiomas |
| Firestore | nenhuma coleção, regra ou índice novo |
| Env | nenhuma nova. A tarefa usa `CRON_SECRET` e as duas chaves da Stripe |

Funciona em `subscription` e em `simple`, porque o webhook também depende só das duas chaves. Não há sessão, painel,
impersonação, formulário nem CRUD: as seções 3, 5 e 6 do guia são N/A.

## 2. O que já existe e será reaproveitado

| Peça | Onde | Uso aqui |
|---|---|---|
| Processamento de cada tipo de evento | `dispatch`, `routes/webhooks/payments/route.ts:117` | sai da rota e passa a servir às duas entradas |
| Lista dos 11 tipos tratados | `STRIPE_WEBHOOK_EVENTS`, `packages/payments/account-setup.ts` | filtro `types` da busca (a Stripe aceita até 20) |
| Marca de evento processado | `paymentEventRepository`, `(shared)/repositories/payment-event.repository.ts:27` e `:36` | dizer o que falta |
| Leitura em lote com `getAll` | `(shared)/repositories/weekly-digest.repository.ts:29` | molde de `findProcessedIds` |
| Rota de cron que responde 200 com o recurso desligado | `routes/cron/weekly-digest/route.ts:23` | molde da rota e da ordem das respostas |
| `isCronAuthorized`, em tempo constante | `(shared)/lib/lifecycle-emails.ts:105` | conferir o segredo |
| Orçamento de 40 s numa rota de 60 s | `JOB_RUN_BUDGET_MS`, `(shared)/lib/jobs/policy.ts:13` | parar antes de a Vercel cortar |
| `alertEvent`, log mais coletor | `packages/shared/utils/helpers/errorCollector.ts:311` | aviso |
| `isPaymentsConfigured()` e `getStripe()` com a versão fixada | `packages/payments/index.ts`, `client.ts` | ligar a tarefa e falar com a Stripe |
| Script com simulação por padrão e `--apply` | `apps/api/scripts/stripe-setup.mjs`, `stripeSetupPlan.mjs` | molde do comando |

## 3. Divergências entre a spec e o código atual

1. **A escrita da assinatura não compara o instante em todos os casos.** A spec se apoia nisso para dizer que um evento
   antigo não desfaz um novo. `decideSubscriptionWrite` compara `lastEventAt` só quando o evento é da mesma assinatura
   que está gravada (`(shared)/lib/billing-state.ts:383`). Com outra assinatura no evento, ele aplica sempre que as duas
   estão vivas (`:364-371`). A seção 6 mostra como a recuperação transforma isso em perda de acesso para quem paga, e o
   conserto entra nesta tarefa.
2. As linhas que a spec cita mudaram. As deste plano são as atuais.
3. `apps/api/vercel.json` tem hoje três crons: `/cron/reengagement` às 12h, `/cron/jobs` às 13h e `/cron/weekly-digest` às
   11h UTC.
4. O comentário de `payment-event.repository.ts` justifica os 30 dias de retenção pelos três dias de reentrega. Com a
   recuperação, o motivo passa a ser a janela da lista de eventos.
5. `docs/ROPA.md:310` cita a constante pelo nome, e `apps/api/__tests__/firestoreRetention.test.ts` compara a tabela com o
   código. Renomear a constante sem mudar a linha quebra a suíte.

## 4. Filtro da Stripe ou lista completa

A API de eventos tem o filtro `delivery_success=false`. A documentação diz que ele devolve eventos "still pending or have
failed all delivery attempts to a webhook endpoint". O cenário principal da spec é o endpoint desativado, e nesse caso a
Stripe para de tentar. **Nenhuma página lida diz se um evento criado com o endpoint desativado ou apagado, sem nenhuma
tentativa de entrega, entra no filtro.** Não há chave nem CLI da Stripe nesta máquina, então isso não foi medido.

O plano usa a alternativa que a própria spec prevê: listar todos os eventos dos 11 tipos nos últimos 30 dias e descartar
pelo id os que já têm marca em `paymentEvent`. Os motivos:

- o resultado é correto qualquer que seja a resposta da pergunta acima;
- o filtro olha qualquer endpoint da conta. Se outro endpoint do fork falha, eventos que a nossa API processou viriam na
  lista, e o contrário também vale: um tipo que falta no nosso endpoint pode ter sido entregue a outro;
- a documentação da Stripe manda listar por tipo, sem o filtro de entrega, para recuperar tipos que faltavam no endpoint.

O preço é ler uma marca por evento da janela. Com 3 a 4 eventos por assinante em 30 dias (estimativa), mil assinantes dão
perto de 4.000 leituras por dia, cerca de 8% da cota gratuita de 50 mil, e 40 páginas de 100.

O que falta medir com uma chave de teste está na seção 17. O resultado pode, no futuro, trocar a lista completa pelo
filtro e baratear a execução. Ele não muda o que a tarefa recupera.

## 5. Versão da API no conteúdo do evento

A documentação da lista diz: "Each event data is rendered according to Stripe API version at its creation time [...] not
according to your current Stripe API version or `Stripe-Version` header". O evento entregue ao webhook usa a versão do
endpoint, que o `stripe-setup` fixa em `2025-09-30.clover`. O evento da lista usa a versão padrão **da conta** no dia em
que nasceu. Numa conta antiga, as duas diferem.

A versão `2025-03-31.basil` mudou de lugar campos que o código lê. Processar um evento anterior a ela sem cuidado grava:

| Campo lido | Onde | Efeito com o formato antigo |
|---|---|---|
| fim do período no item | `(shared)/lib/billing-state.ts:76`, `:101` | `currentPeriodEnd: null`; um `cancel_at` distante conta como cancelamento agendado |
| preço da linha da fatura | `billing-state.ts:273` | `priceId: null`: a contratação fica sem nome de plano |
| impostos da fatura | `billing-state.ts:276` | `taxAmount: 0`: a receita inclui o imposto |

Os dois últimos ficam errados para sempre, porque `paidInvoiceRepository.recordOnce` nunca sobrescreve.

**Regra.** Se a família da versão do evento (o nome depois do ponto, `clover`) é diferente da família de
`STRIPE_API_VERSION`, ou `api_version` é `null`, a recuperação busca o objeto de novo com o cliente de versão fixada antes
de processar:

- `customer.subscription.*`: `stripe.subscriptions.retrieve(id)`;
- `invoice.paid`: `stripe.invoices.retrieve(id)`.

Dentro da mesma família a Stripe não faz mudança incompatível, então o evento é usado como veio. Os outros sete tipos não
precisam da busca: os campos que `dispatch` lê neles (sessão de checkout, cobrança estornada, resumo de recursos) não
mudaram na `basil`, e `invoice.payment_failed` e `mandate.updated` só registram log.

**Consequência.** A assinatura buscada de novo traz o estado de hoje, não o do instante do evento. O estado final fica
certo. Uma passagem intermediária (ficou `past_due` e voltou) pode não gerar o aviso no sino nem o fato de auditoria.

Não confirmado: a página do changelog veio truncada. As versões posteriores à `clover` que foram lidas não tocam nos
campos acima, e a leitura não cobriu todas.

## 6. Corrida com o webhook e evento antigo depois de um novo

O mesmo evento pode chegar pelo webhook e pela tarefa ao mesmo tempo, e um evento de dias atrás pode ser aplicado depois
de um de hoje.

| Tipo | O que protege | Mesmo evento duas vezes | Antigo depois de novo |
|---|---|---|---|
| `customer.subscription.*`, perfil | transação e `decideSubscriptionWrite` | reaplica o mesmo estado; `previous` já é igual ao novo, então não há aviso nem auditoria; as chaves levam o id do evento (`billing-sync.ts:308`, `:324`) | mesma assinatura: `skip("stale")`. Outra assinatura: **defeito, ver abaixo** |
| `customer.subscription.*`, cancelamento | transação e `decideCancellationWrite`; o encerramento é final | sem efeito | ignorado pelo instante |
| `checkout.session.*`, `checkoutPayment` | transação; `paid` e `failed` são finais | segunda aplicação é ignorada e não avisa | sessão mais antiga que a gravada é ignorada |
| `checkout.session.*`, compra e créditos | transação; ordem pelo estado; lançamento com id `purchase_<sessão>` por `create` | um crédito só | compra já `paid` ou `refunded` não volta |
| `charge.refunded` | transação e marca na compra | sem efeito | estorno é final |
| `invoice.paid` | `create()` com o id da fatura e o da assinatura | não escreve nada | independe de ordem |
| `entitlements.*` | transação; o mais novo vence | reaplica a mesma lista | ignorado pelo instante |
| `invoice.payment_failed`, `mandate.updated` | só log | uma linha a mais | nada a desfazer |

**O defeito.** Caso concreto, com o webhook fora do ar no começo:

1. Durante a queda a pessoa assina A, fecha a aba antes da volta do checkout e cancela A. Nada chega ao perfil.
2. O webhook volta. A pessoa assina B, que é gravada viva.
3. A tarefa recupera os eventos de A, do mais antigo ao mais novo. O `updated` de A, viva, é de outra assinatura, então
   passa por cima de B. O `deleted` de A agora encontra A gravada e aplica `canceled`.
4. A pessoa paga B e perde o acesso. Os eventos de B já têm marca, e nada os traz de volta.

O webhook tem o mesmo defeito hoje com reentregas atrasadas. A recuperação aplica eventos antigos em lote e o torna
provável, por isso o conserto vem no mesmo pacote.

**Regra nova.** Quando a assinatura gravada está viva e o evento é de outra, um evento mais antigo que o `lastEventAt`
gravado é ignorado como `stale`. Com instantes iguais, com a gravada encerrada ou com instante gravado ilegível, o
comportamento atual continua. O resultado passa a ser o mesmo de processar tudo em ordem cronológica.

**Ordem no mesmo segundo.** `created` tem resolução de um segundo. A tarefa inverte a lista que a Stripe devolve (mais
novo primeiro) em vez de ordenar por `created`, para manter a ordem que ela dá aos empates.

**Folga de 15 minutos.** A busca ignora eventos dos últimos 15 minutos. Um evento recém-criado ainda pode estar em
entrega normal, e recuperá-lo geraria um alerta falso.

**Conferência final.** `processPaymentEvent` relê a marca logo antes de processar. Só o que ele processa conta como
recuperado.

Um aviso no sino pode chegar dias depois do fato, como "pagamento confirmado" de uma compra da semana passada. O conteúdo
é verdadeiro, e suprimi-lo deixaria a pessoa sem saber.

## 7. Aviso ao coletor

| Situação | Evento | Campos |
|---|---|---|
| Algo foi recuperado | `payment-events-recovered` | `count`, `types`, `remaining`, `truncated`, `mayPredateWindow`, `requestId` |
| Algum evento falhou | `payment-event-recovery-failed` | `count`, `types`, `requestId` |
| A lista da Stripe não respondeu | `payment-event-recovery-unavailable` | `reason` (o tipo do erro), `requestId` |

- `types` é um texto sem espaço, como `invoice.paid:2,customer.subscription.deleted:1`, porque `alertEvent` só aceita
  valores simples e o log troca espaço por `_`.
- Sai no máximo um alerta de cada por execução, depois do laço. Uma queda de uma semana gera um alerta, não centenas.
- Nenhum id de evento, cliente ou assinatura vai para o log nem para o coletor. A falha de um evento registra
  `payment-event-recovery-event-failed` com o tipo do evento e o nome do erro, sem a mensagem.
- Um evento que falha sempre volta a alertar todo dia até alguém corrigir ou ele sair da janela de 30 dias. É proposital:
  ele representa um estado errado que ninguém consertou.
- Um tipo ausente do endpoint aparece recuperado todo dia. O alerta diz qual é, e a correção é acrescentá-lo ao endpoint.
- O coletor agrupa por `[scope, event]`. Se a regra de alerta do fork só avisa em issue nova, a segunda queda não avisa
  enquanto a issue da primeira estiver aberta. A documentação manda resolver a issue depois de tratar.
- Na primeira execução de um fork antigo, eventos sem marca dos últimos 30 dias são recuperados e geram um alerta.

A simulação não alerta.

## 8. Tempo, volume e progresso

A rota tem 60 s. A execução não guarda ponto de parada: a própria marca de cada evento é o progresso.

1. Pagina do mais novo ao mais antigo, 100 por vez, com `created` entre agora menos 30 dias e agora menos 15 minutos.
2. A cada página, lê as marcas em lote e guarda em memória só os eventos sem marca.
3. Para de listar ao fim da lista ou aos 20 s. No segundo caso, `truncated: true`. A simulação não processa nada, então
   lista por até 40 s.
4. Inverte e processa do mais antigo ao mais novo até 40 s do começo.
5. O que sobrou vira `remaining`. A execução seguinte continua, porque o que foi processado já tem marca.

Cada chamada da lista tem limite de 10 s e uma nova tentativa. O padrão do SDK é
80 s com duas tentativas novas, acima do limite da rota.

Com `remaining` no log e na resposta, quem opera sabe que falta, e o comando manual pode ser repetido até zerar.

**Limite aceito: lista truncada.** A parte coberta é sempre a mais nova, então repetir a execução não alcança os eventos
mais antigos. A 300 ms por página (suposição), 20 s cobrem perto de 6.000 eventos, o que daria 30 dias de uns 1.500 a
2.000 assinantes. Num fork maior a tarefa diária continua cobrindo o último dia com folga, e uma queda só do webhook é
recuperada dia a dia enquanto ela roda. O que pode escapar é uma queda longa em que a tarefa também não rodou. `truncated`
vai no alerta, no log e na saída do comando, e a documentação diz qual constante aumentar.

**Limite aceito: falha repetida.** Se os eventos mais antigos falham sempre e cada um demora, eles gastam o orçamento e
atrasam os seguintes.
O alerta de falha aponta isso no primeiro dia.

Não medido: o tempo de cada página da Stripe. Os limites de 20 s e 40 s valem qualquer que seja ele.

## 9. Comando manual

```bash
pnpm --filter api recover-payment-events --api-url=https://api.exemplo.com            # só mostra
pnpm --filter api recover-payment-events --api-url=https://api.exemplo.com --apply    # processa
```

O comando chama a rota publicada com `CRON_SECRET`. Rodar o processamento no próprio terminal exigiria a credencial de
produção do Firebase no computador de quem opera, e o código da API usa o alias `@/`, `server-only` e `env.ts`, que o
Node não resolve sozinho. Assim o comando e a tarefa também executam o mesmo código, na mesma versão publicada.

- **A simulação é o padrão**, como em `stripe-setup` e nos backfills. `--apply` processa.
- `CRON_SECRET` vem do terminal ou de `apps/api/.env`. O valor nunca é impresso.
- `--api-url` é obrigatório e exige `https`, com `http` só em localhost. O script recusa redirecionamento, para o segredo
  não ir a outro host.
- A simulação imprime data, tipo e id de cada evento. Id de evento não é dado pessoal, e serve para achar o evento no
  painel da Stripe.
- Com `remaining` maior que zero, o comando pede para rodar de novo.

**Aviso da janela.** O comando sempre imprime desde quando a busca alcança. Ele acrescenta um aviso quando o evento mais
antigo da lista também está sem marca (`mayPredateWindow`), sinal de que a queda pode ter começado antes. O texto diz
"pode": um fork cujo primeiro evento da vida foi perdido recebe o mesmo aviso. O sinal vai também no alerta da tarefa,
porque depois de ela processar os antigos o comando não tem mais como percebê-lo.

## 10. Respostas da rota

| Ordem | Condição | Resposta |
|---|---|---|
| 1 | `CRON_SECRET` existe e o cabeçalho falta ou não confere | 401 `CRON_UNAUTHORIZED` |
| 2 | cobrança não configurada (falta uma das duas chaves) | 200 `{ "data": { "enabled": false } }`, mesmo sem segredo |
| 3 | cobrança configurada e sem `CRON_SECRET` | 503 `CRON_NOT_CONFIGURED` |
| 4 | a Stripe não respondeu à lista | 503 `PAYMENTS_PROVIDER_UNAVAILABLE` |
| 5 | execução concluída, com ou sem falha em algum evento | 200 com os contadores |

É a ordem do resumo semanal. O fork sem cobrança não acumula falha no painel da Vercel, e o fork com cobrança e sem
segredo vê a falha, porque a recuperação dele não roda.

A condição usa `isPaymentsConfigured()` e não `isBillingEnabled()`: o webhook também processa em qualquer modo de
produto. Se alguém remover o segredo do webhook, a tarefa responde que não há nada a fazer. Ao recolocá-lo dentro de 30
dias, ela recupera o período.

Falha de evento responde 200 porque a execução terminou e o alerta já saiu. Um 5xx faria a Vercel registrar o cron como
quebrado sem dizer o motivo.

## 11. Fila de tarefas em segundo plano

Não é usada. `JobType` faz parte do contrato do SDK e tem rótulo no admin, cada tarefa exige `subjectId` e vira um
documento, e a fila processa 25 por execução num cron que também é diário. A Stripe já guarda os eventos e `paymentEvent`
já diz o que falta.

## 12. Retenção

Um evento criado em `c` e processado em `p` tem `p ≥ c`, e a marca vence em `p + 30 dias`. A lista só devolve
`c ≥ agora − 30 dias`, logo `p + 30 dias ≥ agora`: a marca sempre dura mais que o evento na lista. A exclusão por TTL
acontece depois do vencimento, o que aumenta a folga. Sem TTL publicado, a marca não vence.

A janela da busca passa a usar a mesma constante da retenção, e o comentário diz que ela não pode ser menor que a janela.
Depois de restaurar um backup, a tarefa reprocessa os eventos de até 30 dias cujas marcas se perderam, o que aproxima o
perfil do estado da Stripe.

Nenhum dado pessoal novo é gravado. O coletor passa a receber quantidade e tipos de eventos, e a ROPA registra isso.

## 13. Segurança

- A rota não tem sessão. O segredo é comparado em tempo constante, e a rota não lê nada antes de validá-lo.
- Fork sem cobrança e sem segredo responde `{ enabled: false }` a qualquer um, sem ler o banco nem chamar a Stripe.
- Os eventos vêm da API da Stripe com a chave secreta, por TLS, então não há assinatura a verificar.
- Quem tem o segredo pode disparar a tarefa várias vezes. O efeito é leitura extra, porque a segunda execução não grava
  nada.
- `proxy.ts` não muda: `GET` não passa pelo limite de requisições, como nos outros crons.

# Etapa 2: blueprint técnico

## 14. Arquivos

```
apps/api/
  vercel.json                                             + cron
  package.json                                            + script recover-payment-events
  (shared)/lib/billing-state.ts                           ~ decideSubscriptionWrite
  (shared)/lib/payment-events.ts                          + processPaymentEvent (código vindo da rota)
  (shared)/lib/payment-event-recovery.ts                  + runPaymentEventRecovery
  (shared)/repositories/payment-event.repository.ts       ~ findProcessedIds, constante exportada
  app/(routes)/webhooks/payments/route.ts                 ~ só assinatura, 503/400/500 e alerta
  app/(routes)/cron/payment-events/route.ts               +
  scripts/recover-payment-events.mjs                      +
  __tests__/billingState.test.ts                          ~
  __tests__/paymentEventRepository.test.ts                ~
  __tests__/paymentEventRecovery.test.ts                  +
  __tests__/cronPaymentEventsRoute.test.ts                +
  __tests__/recoverPaymentEventsScript.test.ts            +
  __tests__/paymentEventRecovery.emulator.test.ts         +
```

### 14.1 `billing-state.ts`

```diff
     if (current.subscriptionId !== next.subscriptionId) {
         // A late `deleted` for a subscription the customer already replaced must not
         // take down the one they are paying for now.
         if (isLiveSubscription(current) && !isLiveSubscription(next)) {
             return skip("older-subscription-ended");
         }
+        // Neither may an older event of the replaced one: once it is on file again, its own
+        // `deleted` would apply.
+        if (
+            isLiveSubscription(current) &&
+            next.lastEventAt.getTime() < current.lastEventAtMs
+        ) {
+            return skip("stale");
+        }
         return APPLY;
     }
```

Instante gravado ilegível vira `NaN`, a comparação dá `false` e o evento é aplicado, como hoje.

### 14.2 `payment-event.repository.ts`

```ts
/**
 * Also the window the recovery asks Stripe about. A shorter retention would drop the mark of
 * an event the list still returns, and the recovery would handle it again.
 */
export const PAYMENT_EVENT_RETENTION_DAYS = 30;

async findProcessedIds(eventIds: string[]): Promise<Set<string>> {
    if (eventIds.length === 0) {
        return new Set();
    }
    const collection = this.db.collection(this.table);
    const snapshots = await this.db.getAll(
        ...eventIds.map((id) => collection.doc(id))
    );
    return new Set(
        snapshots.filter(({ exists }) => exists).map(({ id }) => id)
    );
}
```

A linha de `paymentEvent` em `docs/ROPA.md:310` muda no mesmo commit, porque `firestoreRetention.test.ts` compara as duas.

### 14.3 `payment-events.ts`

`revokeRefundedPurchase`, `recordPaidInvoice`, `isHandledEvent` e `dispatch` saem da rota sem mudança de corpo. Só uma
função é exportada:

```ts
/** Marked only after the handler finished, so a failure leaves the event for the next attempt. */
export async function processPaymentEvent(
    stripe: Stripe,
    event: Stripe.Event,
    requestId: string | null
): Promise<"processed" | "duplicate"> {
    if (await paymentEventRepository.wasProcessed(event.id)) {
        return "duplicate";
    }
    await dispatch(stripe, event, requestId);
    await paymentEventRepository.markProcessed(event);
    return "processed";
}
```

Na rota do webhook:

```diff
     try {
-        if (await paymentEventRepository.wasProcessed(event.id)) {
-            return NextResponse.json({ ok: true, duplicate: true });
-        }
-
-        await dispatch(stripe, event, requestId);
-        await paymentEventRepository.markProcessed(event);
+        const outcome = await processPaymentEvent(stripe, event, requestId);
+        if (outcome === "duplicate") {
+            return NextResponse.json({ ok: true, duplicate: true });
+        }
     } catch {
```

As linhas de log continuam `webhook-*` quando quem processa é a tarefa. Renomeá-las quebraria alarmes que um fork já
tenha. O `requestId` separa as origens.

### 14.4 `payment-event-recovery.ts`

```ts
const MS_PER_SECOND = 1000;
const SECONDS_PER_DAY = 86_400;
const WINDOW_SECONDS = PAYMENT_EVENT_RETENTION_DAYS * SECONDS_PER_DAY;
/** A younger event may still be on its way through the webhook. */
const GRACE_SECONDS = 15 * 60;
const PAGE_SIZE = 100;
const LISTING_BUDGET_MS = 20_000;
const RUN_BUDGET_MS = 40_000;
const LIST_OPTIONS = { timeout: 10_000, maxNetworkRetries: 1 };

export type PaymentEventRecoverySummary = {
    dryRun: boolean;
    since: string;
    listed: number;
    recovered: number;
    failed: number;
    remaining: number;
    truncated: boolean;
    mayPredateWindow: boolean;
    events?: { id: string; type: string; created: string }[];
};

/** Thrown when Stripe does not answer the list, before anything is written. */
export class PaymentEventListingError extends Error {}

export async function runPaymentEventRecovery(
    stripe: Stripe,
    options: { dryRun: boolean; requestId: string | null; now?: () => number }
): Promise<PaymentEventRecoverySummary>;
```

Passos internos:

- `listMissing` pagina com `starting_after` e devolve `{ missing, listed, truncated, mayPredateWindow }`, com `missing` já
  do mais antigo ao mais novo. `mayPredateWindow` é `!truncated` e o último evento da última página sem marca. Lista vazia
  dá `false`. Só a chamada à Stripe vira `PaymentEventListingError`; uma falha do Firestore sobe e responde 500.
- Na simulação, devolve `events` com todos os pendentes, `recovered: 0`, `failed: 0` e `remaining: missing.length`.
- Fora dela, para cada evento dentro do orçamento: `withPinnedVersion`, `processPaymentEvent`, contagem por tipo. O `catch`
  é por evento.
- No fim, `alertEvent` no máximo uma vez por nome, conforme a seção 7.

```ts
const releaseOf = (version: string | null | undefined) =>
    version?.split(".")[1] ?? null;

/**
 * A listed event keeps the account's API version, not the endpoint's. Another release puts the
 * period, the price and the tax elsewhere, and a recorded invoice is never rewritten.
 */
async function withPinnedVersion(stripe: Stripe, event: Stripe.Event) {
    if (releaseOf(event.api_version) === releaseOf(STRIPE_API_VERSION)) {
        return event;
    }
    // customer.subscription.* → subscriptions.retrieve; invoice.paid → invoices.retrieve
    // demais tipos → o próprio evento
}
```

`STRIPE_API_VERSION` vem de `@repo/payments/client`. O pacote não tem `exports`, então o caminho resolve como o de
`@repo/payments/account-setup`, que a rota já importa.

### 14.5 `cron/payment-events/route.ts`

```ts
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
    const secret = env.CRON_SECRET;
    if (secret && !isCronAuthorized(req.headers.get("authorization"), secret)) {
        return refuse("CRON_UNAUTHORIZED", HTTP_STATUS.UNAUTHORIZED);
    }
    const stripe = getStripe();
    if (!(stripe && isPaymentsConfigured())) {
        return Response.json({ data: { enabled: false } });
    }
    if (!secret) {
        return refuse("CRON_NOT_CONFIGURED", HTTP_STATUS.SERVICE_UNAVAILABLE);
    }
    const dryRun = new URL(req.url).searchParams.get("dry-run") === "true";
    // try: runPaymentEventRecovery → log `payment-event-recovery-run` com os contadores → 200
    // catch PaymentEventListingError: 503 PAYMENTS_PROVIDER_UNAVAILABLE; alerta só fora da simulação
}
```

Sem o parâmetro a rota processa, porque a Vercel chama o caminho puro. O log não leva `events`.

Resposta de uma execução:

```json
{
  "data": {
    "enabled": true,
    "dryRun": false,
    "since": "2026-11-28T10:00:03.000Z",
    "listed": 412,
    "recovered": 7,
    "failed": 0,
    "remaining": 0,
    "truncated": false,
    "mayPredateWindow": false
  }
}
```

### 14.6 Agendamento

```json
{ "path": "/cron/payment-events", "schedule": "0 10 * * *" }
```

Às 10h UTC, uma hora antes do resumo semanal, para que as faturas recuperadas entrem nos números dele.

### 14.7 `recover-payment-events.mjs`

`runRecoverPaymentEvents({ argv, env, fetch, print })` devolve o código de saída, no molde de `stripe-setup.mjs`. O
arquivo só executa quando chamado direto. `webhookTargetOf` não serve inteiro, porque devolve `kind: "local"` sem URL;
o script valida a própria URL com as mesmas regras.

| Caso | Saída | Código |
|---|---|---|
| argumento desconhecido, URL ausente ou inválida, sem `CRON_SECRET` | motivo e `USAGE` | 1 |
| 200 `enabled: false` | avisa que a cobrança não está configurada nesta API e que não há nada a recuperar | 0 |
| simulação com pendentes | uma linha por evento, total e como aplicar | 0 |
| `--apply` | recuperados, falhas, restantes | 0, ou 1 se houve falha |
| 401, 503, redirecionamento, sem conexão, resposta que não é JSON | mensagem própria com o que conferir | 1 |

As mensagens saem em inglês, como nos outros scripts do repo. Limite de 65 s por chamada, acima dos 60 s da rota.

## 15. Testes

| Arquivo | Nível | O que prova |
|---|---|---|
| `billingState.test.ts` | unitário | outra assinatura viva e evento mais antigo: `stale`; mais novo: aplica; instante igual: aplica (caso atual em `:345`); gravada encerrada e evento mais antigo: aplica; instante gravado ilegível: aplica |
| `paymentEventRepository.test.ts` | unitário | `findProcessedIds` devolve só os existentes e não chama o banco com lista vazia; a retenção continua 30 dias |
| `paymentsWebhookRoute.test.ts` | unitário, **sem editar** | a extração não mudou o webhook: a suíte existente passa como está |
| `paymentEventRecovery.test.ts` | unitário, com Stripe e repositório simulados | paginação e parâmetros enviados (11 tipos, janela, folga, sem `delivery_success`); ordem do mais antigo ao mais novo, com empate no segundo; ignora processados; falha no meio não para; orçamento de tempo da lista e do total; `remaining` e `truncated`; simulação não processa, não marca e não alerta; campos do alerta e ausência de ids; um alerta por execução; versão de outra família busca assinatura e fatura de novo; mesma família não busca; `api_version: null` busca; `mayPredateWindow` nos quatro casos; segunda execução recupera zero e não alerta |
| `cronPaymentEventsRoute.test.ts` | unitário | as cinco linhas da seção 10, inclusive segredo errado com cobrança desligada; `dry-run=true` repassado; `dry-run=1` não simula |
| `recoverPaymentEventsScript.test.ts` | unitário, `fetch` injetado | cada linha da tabela 14.7; simulação por padrão; o segredo nunca aparece na saída |
| `paymentEventRecovery.emulator.test.ts` | emulador, com Stripe simulada | ver abaixo |

O teste de emulador se justifica porque o objeto é a disputa de transação e a comparação de `Timestamp` gravado, que o
repositório simulado não reproduz. Ele cobre: assinatura A perdida e B viva continua B; assinatura cancelada com o webhook
desligado perde o acesso; webhook e tarefa no mesmo evento ao mesmo tempo deixam um aviso e um crédito; a segunda execução
não altera nenhum documento.

`pnpm check`, `typecheck` da `api` e a linha do CI (`pnpm turbo run lint typecheck test test:emulator`) fecham a etapa.

## 16. O que o `/test` percorre

Não há UI, então não há browser, tema, viewport nem idioma. Com a API de pé:

1. Sem chaves da Stripe e sem `CRON_SECRET`: `curl` na rota responde 200 com `enabled: false`.
2. Com `CRON_SECRET`: sem cabeçalho e com segredo errado, 401.
3. Com as duas chaves preenchidas com valores falsos do prefixo certo e sem segredo: 503 `CRON_NOT_CONFIGURED`.
4. O mesmo com segredo correto: a Stripe recusa a chave e a rota responde 503 `PAYMENTS_PROVIDER_UNAVAILABLE`.
5. O comando contra a API local nos casos 1, 2 e 4, com as mensagens e o código de saída.
6. Suíte do emulador para o resto do comportamento.

O roteiro com a Stripe real fica 🔒, por falta de chave de teste.

## 17. Critérios de aceite

# Critérios de Aceite (Checklist)

- [ ] **Assinatura cancelada durante a queda perde o acesso**
  Com o webhook desligado, um `customer.subscription.deleted` fica sem marca em `paymentEvent`. Depois da execução, o
  perfil guarda `status: "canceled"` e o evento tem marca. A regra de acesso é a mesma do webhook, porque o código é o
  mesmo.

- [ ] **Rodar duas vezes não muda nada**
  A segunda execução lista os mesmos eventos e encontra a marca de todos. Ela responde `recovered: 0` e `failed: 0`, não
  altera perfil, fatura, crédito nem notificação e não envia alerta.

- [ ] **A ordem é do mais antigo ao mais novo**
  Um `updated` e um `deleted` perdidos da mesma assinatura são aplicados nessa ordem. Eventos criados no mesmo segundo
  seguem a ordem da lista da Stripe, invertida.

- [ ] **Um evento que falha não impede o seguinte**
  Se o segundo de três eventos lança, o primeiro e o terceiro são processados e marcados. O segundo fica sem marca, conta
  em `failed`, volta na execução seguinte e a resposta continua 200.

- [ ] **Só os tipos que o webhook trata**
  A chamada à Stripe leva os 11 tipos de `STRIPE_WEBHOOK_EVENTS` e não leva `delivery_success`. Um tipo ausente do
  endpoint, mas tratado pelo código, também é recuperado.

- [ ] **Evento antigo de outra assinatura não derruba a atual**
  Com B viva no perfil, os eventos perdidos de A, mais antigos, são ignorados e B continua. Um evento de outra assinatura
  mais novo que o gravado segue sendo aplicado, e uma assinatura gravada já encerrada continua podendo ser substituída.

- [ ] **Webhook e tarefa no mesmo evento**
  Os dois processam o mesmo evento ao mesmo tempo. O resultado tem um só aviso no sino, um só lançamento de crédito e uma
  só marca, sem erro em nenhum dos dois lados.

- [ ] **Evento recente não é tocado**
  Um evento criado há menos de 15 minutos não entra na busca. Ele é recuperado na execução seguinte se continuar sem
  marca.

- [ ] **Evento com versão de API de outra família**
  A assinatura e a fatura são buscadas de novo na versão fixada antes de gravar. O perfil fica com `currentPeriodEnd`
  preenchido e a fatura com `priceId` e imposto corretos. `api_version: null` recebe o mesmo tratamento.

- [ ] **Alerta quando algo é recuperado**
  O coletor recebe um `payment-events-recovered` por execução, com quantidade e tipos. Id de evento, de cliente ou de
  assinatura, e-mail e nome não aparecem no alerta nem no log. Sem nada recuperado, nada é enviado.

- [ ] **Alerta quando algum evento falha**
  Sai um `payment-event-recovery-failed` por execução, com quantidade e tipos, separado do anterior. Ele se repete a cada
  dia enquanto o evento falhar e estiver na janela.

- [ ] **Chamada sem segredo ou com segredo errado**
  Com `CRON_SECRET` definido, a rota responde 401 `CRON_UNAUTHORIZED` antes de chamar a Stripe ou ler o banco. Isso vale
  também com a cobrança desligada e com `dry-run=true`.

- [ ] **Cobrança desligada**
  Sem uma das duas chaves, a rota responde 200 `{ "data": { "enabled": false } }`, mesmo sem `CRON_SECRET`. A Stripe não
  é chamada e o painel da Vercel não registra falha.

- [ ] **Cobrança ligada sem segredo**
  A rota responde 503 `CRON_NOT_CONFIGURED` e não processa nada. O painel da Vercel mostra o cron como falho, que é o
  sinal de que falta a variável.

- [ ] **Stripe fora do ar**
  Se a lista não responde, a rota devolve 503 `PAYMENTS_PROVIDER_UNAVAILABLE` sem gravar nada. Sai um alerta com o tipo do
  erro, exceto na simulação. Uma chave restrita sem leitura de eventos cai no mesmo caso.

- [ ] **Volume acima do que cabe numa execução**
  A execução para em 40 s e informa `remaining`, e a seguinte continua sem repetir o que já foi processado. Se a lista não
  termina em 20 s, a resposta traz `truncated: true` e a parte mais nova é processada.

- [ ] **Simulação do comando**
  Sem `--apply`, o comando lista data, tipo e id de cada evento pendente. Nada é gravado, nenhum alerta sai e uma segunda
  simulação mostra a mesma lista. Sem pendentes, ele diz que não há nada a recuperar.

- [ ] **Comando com `--apply`**
  Ele processa e mostra recuperados, falhas e restantes. Com restantes, pede para rodar de novo; com falhas, sai com
  código 1.

- [ ] **O comando não expõe o segredo**
  `CRON_SECRET` não aparece em nenhuma saída, nem em erro. URL `http` fora de localhost e redirecionamento são recusados,
  e sem segredo o comando para antes de chamar a rota.

- [ ] **Aviso de janela**
  O comando sempre diz desde quando a busca alcança. Se o evento mais antigo da lista também está sem marca, ele avisa que
  a queda pode ter começado antes dos 30 dias. Com lista vazia ou truncada, esse aviso não aparece.

- [ ] **O webhook continua igual**
  As respostas 200, 200 `duplicate`, 400, 500 e 503 não mudam. `paymentsWebhookRoute.test.ts` passa sem edição.

- [ ] 🔒 **Medição na sandbox da Stripe**
  Desativar o endpoint, cancelar uma assinatura de teste, reativar e rodar a simulação: o evento aparece. Anotar também se
  `delivery_success=false` o devolve, a `api_version` dele e o tempo de uma página de 100. Exige chave de teste.

## 18. Documentação

| Arquivo | Mudança |
|---|---|
| `docs/PAYMENTS.md` | seção "Eventos perdidos" (tarefa, comando, janela, alertas, limites); linha na tabela de peças; regra 1 de "Idempotência e ordem"; a frase sobre o segredo errado, que hoje limita a recuperação aos três dias; "Versão de API do endpoint" |
| `docs/PRE-PRODUCTION.md` | no item 12: `CRON_SECRET`, `curl` de conferência e a medição 🔒 da seção 17; no item 23, "os outros dois" crons viram três |
| `docs/FORKING.md` | `:908`, quarta rota na linha de `CRON_SECRET`, com a exceção da cobrança desligada |
| `docs/SECURITY.md` | contagem de 101, 74 e 27 para 102, 74 e 28, data da medição e linha de `/cron/payment-events` |
| `docs/ROPA.md` | `:310` no commit do código; `:83` com o arquivo novo; registro do coletor (`:204`) com quantidade e tipos recuperados |
| `docs/SUBPROCESSORS.md` | `:41`, mesmo acréscimo; a linha de `route.ts` citada ali está desatualizada e muda junto |
| `docs/BACKUP.md` | na nota sobre a Stripe: depois da restauração, a tarefa reprocessa até 30 dias |
| `docs/SETUP.md` | na parte da Stripe: a recuperação usa `CRON_SECRET` |
| `docs/delivery/02-infra-hardening.md`, `docs/delivery/cowork-infra-prompt.md` | leitura de eventos, assinaturas e faturas entre as permissões da chave restrita |
| `apps/api/.env.example`, `apps/api/env.ts` | comentários de `CRON_SECRET`; no exemplo, também o da Stripe |

`CHANGELOG.md`, a spec e o `BACKLOG.md` ficam para o `/spec --close`.

## 19. Decisões tomadas sem você

| # | Decisão | Regra | Produto | Alternativa descartada |
|---|---|---|---|---|
| 1 | Lista completa com descarte por id | `spec` | não | `delivery_success=false`: não medido com endpoint desativado e afetado por outros endpoints da conta |
| 2 | Buscar assinatura e fatura de novo quando a família da versão difere | `least_impact` | não | comparar a versão exata: buscaria sempre em conta mais nova e perderia o estado do instante; ler também os campos antigos: mais código para manter |
| 3 | Corrigir `decideSubscriptionWrite` nesta tarefa | `spec` | não | abrir spec à parte: a recuperação sairia capaz de tirar o acesso de quem paga |
| 4 | Folga de 15 minutos | `least_impact` | não | sem folga: alerta falso com evento ainda em entrega |
| 5 | Aviso atrasado no sino continua saindo | `spec` | sim | suprimir em evento antigo: a spec pede o mesmo processamento do webhook |
| 6 | Um alerta de recuperação e um de falha por execução; a falha se repete a cada dia | `spec` | sim | um por evento: centenas numa queda longa; só na primeira vez: exigiria guardar estado |
| 7 | Sem ponto de parada gravado; a marca é o progresso | `least_impact` | não | coleção com o último instante: um evento que falha prende o avanço |
| 8 | 20 s de lista e 40 s no total; em fork grande a lista pode sair truncada | `repo_pattern` | não | ir até os 60 s: a Vercel corta sem resposta nem alerta; retomar a lista de onde parou: exigiria gravar estado ou processar os mais novos antes dos antigos |
| 9 | O comando chama a rota publicada | `least_impact` | não | processar no terminal: pede credencial de produção do Firebase no computador |
| 10 | Nome `recover-payment-events`, simulação por padrão e `--apply` | `repo_pattern` | sim | `--dry-run` opcional: um esquecimento grava em produção |
| 11 | Ordem 401, 200 desligado, 503 sem segredo | `repo_pattern` | não | 503 antes: fork sem cobrança acumularia falhas no painel |
| 12 | `isPaymentsConfigured()` como condição | `repo_pattern` | não | `isBillingEnabled()`: no modo `simple` o webhook processa e a recuperação não |
| 13 | Sem a fila de tarefas | `least_impact` | não | um job por evento: muda o SDK e o admin e duplica o que a Stripe guarda |
| 14 | Janela e retenção na mesma constante de 30 dias | `least_impact` | não | duas constantes: podem divergir e reprocessar eventos |
| 15 | Cron às 10h UTC | `least_impact` | não | depois das 11h: o resumo semanal sairia sem as faturas recuperadas |
| 16 | `env-doctor` não passa a exigir `CRON_SECRET` da cobrança | `least_impact` | não | exigir: marcaria como incompleta a cobrança que funciona sem a recuperação |

## 20. Ordem de implementação e commits

1. `fix(api): keep the current subscription over an older event of another one`: `billing-state.ts` e teste.
2. `refactor(api): move payment event processing out of the webhook route`: `payment-events.ts` e a rota do webhook.
3. `feat(api): recover missed payment events on a schedule`: repositório, biblioteca, rota, `vercel.json`, testes e a linha
   `docs/ROPA.md:310`, que o teste de retenção compara.
4. `feat(api): add the recover-payment-events command`: script, `package.json` e teste.
5. `docs: document the payment event recovery`: seção 18, com os comentários de env.
6. `docs(features): payment-event-recovery`.

## 21. Pendências de infraestrutura

- `CRON_SECRET` na `apps/api` da Vercel. Com a cobrança ligada e sem ele, a rota responde 503 todo dia e nada é
  recuperado.
- Com chave restrita (`rk_`), liberar leitura de eventos e dos recursos dos tipos tratados, incluindo assinaturas e
  faturas.
- `SENTRY_DSN` na `apps/api`, se o fork quer o aviso fora do log.
- 🔒 Medição na sandbox da Stripe (seção 17).

## 22. Riscos e pontos não confirmados

- O comportamento de `delivery_success` com endpoint desativado. O plano não depende dele.
- O tempo de resposta de cada página da lista e o que uma chave restrita sem permissão num dos tipos recebe: a lista
  inteira pode ser recusada ou aquele tipo pode faltar.
- As mudanças de versão da Stripe depois da `clover`, lidas em parte.
- O limite de crons do plano da Vercel não foi conferido de novo. Este é o quarto, com frequência diária como os outros.
- Mover `dispatch` mexe no arquivo que a spec marca em `contends_on`. Outra tarefa que edite o webhook ao mesmo tempo vai
  conflitar.

## Perguntas em aberto

Nenhuma. As decisões com efeito visível (5, 6 e 10) seguem a spec ou o padrão do repo e estão marcadas na seção 19.

## Referências

Lidas em 2026-12-28:

- [Listar eventos](https://docs.stripe.com/api/events/list)
- [Processar eventos não entregues](https://docs.stripe.com/webhooks/process-undelivered-events)
- [Como os eventos funcionam](https://docs.stripe.com/events/how-events-work)
- Changelog da Stripe, versão `2025-03-31.basil`

## Referências não lidas

- O changelog completo entre a `clover` e a versão atual: a página veio truncada.
- Relatos de terceiros sobre `delivery_success` com endpoint desativado: a busca na web não estava liberada nesta sessão.
