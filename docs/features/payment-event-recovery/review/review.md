# Recuperar eventos de pagamento perdidos: revisão

Nenhum achado bloqueante. A feature segue para o `/test`.

Escopo: `git diff origin/main...HEAD`, 31 arquivos. Nesta revisão rodaram os gates estáticos e o único arquivo de
teste editado.

Nos caminhos abaixo, `(shared)/` é `apps/api/(shared)/` e `routes/` é `apps/api/app/(routes)/`.

## Branch

`feat/payment-event-recovery`, nomeada pelo board e reutilizada. Sai de `origin/main` e passa na regex de nomes, na forma
sem projeto. Pela convenção, uma branch só da API seria `api/feat/...`; no modo board o nome é do board e não foi alterado.

## O webhook mudou?

Não. O trecho movido (`revokeRefundedPurchase`, `recordPaidInvoice`, `isHandledEvent` e `dispatch`) foi comparado por
`diff` entre `origin/main` e `(shared)/lib/payment-events.ts:26-237`, e as linhas são idênticas. A ordem conferir marca,
processar e marcar continua a mesma (`payment-events.ts:245-249`), e as três operações seguem dentro do mesmo `try` da
rota. As respostas 200, `duplicate`, 400, 500 e 503 e o alerta não mudaram.

A única mudança de comportamento é a regra nova de `decideSubscriptionWrite` (`(shared)/lib/billing-state.ts:372-377`),
que é proposital e vale também para o webhook e para a volta do checkout.

## Riscos da spec

| Risco | Resposta | Onde |
|---|---|---|
| Evento antigo sobre estado novo: assinatura | Mesma assinatura: ignora encerrada, `created` tardio e instante menor. Outra assinatura: ignora se a gravada está viva e é mais nova. Resta o caso do achado 2 | `(shared)/lib/billing-state.ts:367-392` |
| Idem: motivo do cancelamento | Encerramento é final; o resto compara o instante | `(shared)/lib/subscription-cancellation.ts`, `decideCancellationWrite` |
| Idem: pagamento pendente do checkout | Outra sessão compara o instante; `paid` e `failed` são finais | `(shared)/lib/checkout-payment-state.ts:88-117` |
| Idem: compra, créditos e estorno | A ordem vem do estado; estorno que chega antes da compra deixa marca | `(shared)/lib/purchase-state.ts:118` e `purchase.repository.ts` |
| Idem: recursos do plano | O instante mais novo vence | `(shared)/lib/billing-state.ts:417` |
| Idem: fatura paga e primeira contratação | `create()` com id fixo, sem sobrescrita | `paid-invoice.repository.ts`, `subscription-activation.repository.ts` |
| Idem: `invoice.payment_failed`, `mandate.updated` | Só escrevem log | `payment-events.ts` |
| Webhook e tarefa no mesmo evento | O estado é decidido em transação. O segundo a gravar lê o estado já atualizado e não vê transição. O aviso tem id derivado do evento, então não duplica | `user.repository.ts:124-141`, `billing-sync.ts:164` e `:308` |
| Evento que falha trava os seguintes | Não. O `catch` é por evento e inclui a busca do objeto na Stripe | `(shared)/lib/payment-event-recovery.ts:213-235` |
| Evento que falha trava os dias seguintes | Não por si só: ele é tentado primeiro todo dia, e os outros seguem depois. Muitas falhas lentas no começo da fila gastam os 40 s; limite aceito no plano | idem |
| Tempo da execução | Lista para aos 20 s, processamento aos 40 s, rota com 60 s. A busca do objeto não tinha limite próprio (achado 1) | `payment-event-recovery.ts:20-25`, `:214` |
| Alerta conta só o recuperado agora | Sim. `duplicate` não entra na conta | `payment-event-recovery.ts:224-226` |
| Alerta sem dado pessoal | Sim. Leva quantidade, tipos, sinalizadores e `requestId`; o erro só leva a classe | `payment-event-recovery.ts:228-255` |
| Simulação não grava | Sim. Retorna antes do laço e dos alertas; até ali só há leitura | `payment-event-recovery.ts:195-207` |
| Rota sem segredo | 401 antes de ler query, banco ou Stripe; comparação em tempo constante | `routes/cron/payment-events/route.ts:55-58` |
| Cobrança desligada | 200 `{ enabled: false }` | `routes/cron/payment-events/route.ts:60-63` |

## Achados

| # | Severidade | Onde | Problema | Ação |
|---|---|---|---|---|
| 1 | 🟡 Atenção | `(shared)/lib/payment-event-recovery.ts:142-153` | `subscriptions.retrieve` e `invoices.retrieve` usavam o padrão do SDK, 80 s e duas novas tentativas. Uma resposta lenta passaria dos 60 s da rota, e a Vercel cortaria a execução sem log final nem alerta | corrigido |
| 2 | 🟡 Atenção | `(shared)/lib/billing-state.ts:372-377` | Um `updated` antigo e perdido de A pode devolver acesso cancelado. Exige que o `deleted` de A já tenha sido processado e que a assinatura gravada seja outra (B), já encerrada ou `incomplete`. O evento de A é aplicado como viva e nada mais a encerra | em aberto, não bloqueia |
| 3 | 🟡 Atenção | `docs/PAYMENTS.md:30`, `.claude/skills/payments-flow/SKILL.md:60` | Os dois ainda apontavam a rota do webhook como dona do `dispatch`, e faltava a linha da recuperação na tabela de peças, prevista no plano | corrigido |
| 4 | 🟢 Sugestão | `docs/ROPA.md:209` | O registro do coletor não citava os dois arquivos novos que enviam alerta | corrigido |
| 5 | 🟢 Sugestão | `docs/PRE-PRODUCTION.md:759` | A medição na sandbox usava ⛔; as outras do mesmo item usam 🔒 | corrigido |
| 6 | 🟢 Sugestão | `(shared)/lib/payment-event-recovery.ts:16-18` | O comentário da folga de 15 minutos estava sobre `SECONDS_PER_MINUTE` | corrigido |
| 7 | 🟢 Sugestão | `(shared)/lib/payment-event-recovery.ts:249-255` | O alerta de falha não leva `remaining`. Se só houver falhas e a fila não andar, o número aparece apenas no log e na resposta | registrado |
| 8 | 🟢 Sugestão | `(shared)/lib/billing.ts:428` | `listActiveEntitlementKeys` também usa o tempo limite padrão. Só é chamada com mais de 10 recursos no resumo, e o webhook já se comporta assim em `main` | registrado |

A revisão de segurança cobriu a rota, o segredo e o script e não encontrou violação de fronteira. O script exige `https` fora
de localhost, recusa redirecionamento e não imprime o segredo. A rota sem guard está na tabela de `docs/SECURITY.md`, e a
contagem de 102 rotas, 74 com guard e 28 sem, foi refeita e confere.

## Correções aplicadas

- `apps/api/(shared)/lib/payment-event-recovery.ts`: `RETRIEVE_OPTIONS`, com 10 s e sem nova tentativa, nas duas buscas.
  Com nova tentativa, um evento iniciado perto dos 40 s ainda chegaria aos 60 s. O evento que estoura o tempo conta como
  falha e volta na execução seguinte. O comentário da folga foi para a constante certa.
- `apps/api/__tests__/paymentEventRecovery.test.ts`: as duas asserções existentes de `retrieve` passaram a esperar as
  opções. Depois da edição, só esse arquivo foi executado: 14 testes passam. A suíte inteira fica para o `/test`.
- `docs/PAYMENTS.md`: linha do webhook atualizada; linhas novas para o processamento do evento e para a recuperação.
- `docs/ROPA.md`, `docs/PRE-PRODUCTION.md` e `.claude/skills/payments-flow/SKILL.md`: achados 3, 4 e 5.

## Raio de impacto

- `decideSubscriptionWrite` atende o webhook, a volta do checkout e a recuperação, sempre por `applySubscriptionState`.
- `processPaymentEvent` tem dois consumidores: o webhook e a recuperação.
- Não há mudança em `packages/*`, no contrato do SDK nem na i18n. Os três `error.code` da rota já existem em `apiErrors` nos
  três idiomas.
- A implementação corresponde ao corte de MVP da spec. A lista completa no lugar do filtro de não entregues é a alternativa
  que a própria spec prevê.

## Decisões em aberto

Achado 2. Exemplo: o `updated` de A se perde, o `deleted` de A chega, a pessoa assina B e B é cancelada. A recuperação
encontra B encerrada, aplica A como viva, e o `deleted` de A já tem marca. Tudo isso precisa ocorrer entre duas
execuções, ou dentro dos 30 dias quando é a primeira execução do fork.

Ignorar o evento antigo também seria errado: se A estiver viva de verdade e B for uma tentativa que não se completou, a
pessoa paga e fica sem acesso. O que resolve os dois lados é buscar a assinatura na Stripe em todo evento
`customer.subscription.*` recuperado, e não só quando a versão da API difere. Isso custa uma chamada por evento perdido e
pode omitir o aviso de uma passagem intermediária.

Recomendação: fazer essa mudança em tarefa própria. Ela contraria a decisão 2 do plano e muda o que os testes de emulador
simulam, e a revisão não os executa. O caso é raro, e o webhook tem a mesma lacuna com reentregas atrasadas.

## Verificar no `/test`

1. Suíte da `api` depois da correção: `pnpm --filter api test`, com atenção a `paymentEventRecovery.test.ts` e a
   `paymentsWebhookRoute.test.ts`, que não foi editado.
2. "Webhook e tarefa no mesmo evento deixam um aviso e um crédito" e "eventos de uma assinatura perdida não derrubam a
   atual": `pnpm --filter api test:emulator`, com Firestore e Storage de pé. O handoff só rodou o arquivo novo.
3. Resposta da rota com a API de pé, por `curl -i http://localhost:3002/cron/payment-events`:
   - sem chaves da Stripe e sem `CRON_SECRET`: 200 com `enabled: false`;
   - com `CRON_SECRET`, sem cabeçalho e com segredo errado: 401;
   - com as duas chaves falsas de prefixo válido e sem segredo: 503 `CRON_NOT_CONFIGURED`;
   - com as chaves falsas e o segredo certo: 503 `PAYMENTS_PROVIDER_UNAVAILABLE`. Este caso também prova que
     `@repo/payments/client` resolve na rota em execução.
4. O comando contra a API local nos mesmos casos, com e sem `--apply`: mensagem, código de saída e ausência do segredo na
   saída.
5. Simulação sem escrita: com um evento pendente e a lista da Stripe simulada, comparar `paymentEvent` e o perfil antes e
   depois.
6. 🔒 Na sandbox da Stripe: endpoint desativado, `delivery_success`, `api_version` do evento listado, tempo por página e o
   que recebe uma chave restrita sem permissão.

## Lacunas de teste

| Lacuna | Situação |
|---|---|
| Erro que não é da lista sobe como 500 na rota (handoff) | aberta; um caso em `cronPaymentEventsRoute.test.ts` resolve |
| `catch` por evento com falha real do Firestore (handoff) | fora de escopo; o mock já prova que o laço segue |
| `test:emulator` completo (handoff) | aberta, item 2 acima |
| Falha de `subscriptions.retrieve` ou `invoices.retrieve` conta em `failed` e não para o laço | aberta, nova |
| Comando: avisos de `truncated` e de `PAYMENTS_PROVIDER_UNAVAILABLE` | aberta, nova, prioridade baixa |

## Gates

Rodados depois das correções, com cache.

| Gate | Resultado |
|---|---|
| `pnpm --filter api typecheck` | sem erro |
| `pnpm check` | 1969 arquivos, nenhuma correção pendente |
| Paridade de i18n | não se aplica; nenhuma tradução mudou |

## Pendências de infraestrutura

- `CRON_SECRET` na `apps/api` da Vercel. Com a cobrança ligada e sem ele, a rota responde 503 todo dia.
- Deploy da `apps/api` para a Vercel registrar o quarto cron.
- Chave restrita da Stripe, se usada: leitura de eventos, assinaturas e faturas.
- `SENTRY_DSN` na `apps/api`, se o fork quer o alerta fora do log.
- 🔒 Medição na sandbox da Stripe.

## Plano de commits

1. `fix(api): bound the Stripe lookups of the payment event recovery`
2. `docs: list the payment event recovery in the payments and privacy docs`
3. `docs(claude): point the payments skill to the event dispatcher`
4. `docs(features): review payment-event-recovery`

## Commits realizados

- `a6afccb1` fix(api): bound the Stripe lookups of the payment event recovery
- `cd655050` docs: list the payment event recovery in the payments and privacy docs
- `cc68cb86` docs(claude): point the payments skill to the event dispatcher
- Este arquivo e o `STATE.md` entram no commit seguinte, `docs(features): review payment-event-recovery`.

Os quatro commits sobem juntos para `origin/feat/payment-event-recovery`.
