# Critérios de aceite: recuperar eventos de pagamento perdidos

Status: ✅ aprovado, ❌ falhou, 🔒 não verificado. "Runtime" quer dizer API de pé contra o emulador do Firestore, com a
Stripe trocada por um stub HTTP local.

## Autorização e configuração

- [x] ✅ **Chamada sem o segredo é recusada**
  Com `CRON_SECRET` definido, a rota responde 401 `CRON_UNAUTHORIZED` sem cabeçalho ou com segredo errado, antes de
  consultar a Stripe. (rota, runtime)

- [x] ✅ **Cobrança desligada não é falha**
  Sem as chaves da Stripe a rota responde 200 `{ "enabled": false }` e o comando sai com código 0. (rota, runtime)

- [x] ✅ **Cobrança ligada sem segredo avisa a configuração**
  A rota responde 503 `CRON_NOT_CONFIGURED`, com e sem `?dry-run=true`. (rota, runtime)

- [x] ✅ **Stripe que não responde a lista não grava nada**
  A rota responde 503 `PAYMENTS_PROVIDER_UNAVAILABLE`. O coletor é avisado na execução real e só há log na simulação.
  (unit, rota; o 503 também em runtime)

## Recuperação

- [x] ✅ **Cancelamento perdido tira o acesso**
  Um `customer.subscription.deleted` sem marca leva o perfil a `canceled` e cria um aviso `subscriptionCanceled`.
  (emulador, runtime; na Stripe real, ver o último critério)

- [x] ✅ **A segunda execução não muda nada**
  `updateTime` do perfil, marcas e avisos ficam iguais, e `recovered` é 0. Evento que falha continua sendo contado em
  `failed`. (emulador, runtime)

- [x] ✅ **Simulação lista e não grava**
  `?dry-run=true` devolve os eventos do mais antigo ao mais novo. Perfil, `paymentEvent`, avisos e `paidInvoice`
  continuam iguais. (unit, runtime)

- [x] ✅ **Falha em um evento não barra os seguintes**
  Vale para erro no processamento e para busca de assinatura ou fatura que não responde. A resposta é 200 com `failed`
  maior que 0, e o comando sai com código 1. (unit, runtime)

- [x] ✅ **Evento antigo de cada tipo não sobrescreve o estado mais novo**
  Assinatura, motivo do cancelamento, recursos do plano, pagamento pendente, compra estornada, saldo de créditos e
  fatura registrada continuam como estavam. `invoice.payment_failed` e `mandate.updated` só escrevem log. (emulador)

- [ ] ❌ **Evento antigo de uma assinatura já encerrada não devolve acesso**
  Falha em um caso estreito: o `deleted` de A já tem marca, o perfil guarda outra assinatura B em `canceled` ou
  `incomplete`, e um `updated` antigo de A ainda está pendente. O perfil passa a A em `active` e nada a encerra depois.
  Medido no emulador nos dois status de B.

- [x] ✅ **Webhook e tarefa no mesmo evento deixam um aviso e um crédito**
  Três rodadas simultâneas no emulador. Três chamadas simultâneas à rota também deixaram um único aviso. (emulador,
  runtime)

- [x] ✅ **Alerta conta o que foi processado e não leva dado pessoal**
  `count`, `types`, sinalizadores e `requestId`; nenhum id de evento, cliente ou perfil nas linhas do log. Em chamadas
  simultâneas, cada uma conta o mesmo evento. (unit, runtime)

- [x] ✅ **Limites de tempo**
  A lista para aos 20 s e marca `truncated`; o processamento para aos 40 s e informa `remaining`. (unit, relógio
  simulado)

## Comando

- [x] ✅ **Só mostra por padrão e não expõe o segredo**
  Sem `--apply` envia `dry-run=true`. Recusa `http` fora de localhost, URL inválida e opção desconhecida. O segredo não
  aparece na saída. (unit, runtime)

- [ ] 🔒 **Comportamento na Stripe de teste**
  Não verificado, por falta de chave: endpoint desativado, `api_version` dos eventos listados, tempo por página, chave
  restrita sem permissão e o cancelamento de ponta a ponta com o webhook desligado.

Idiomas, tema e responsivo não se aplicam: a mudança não tem UI e não cria `error.code`.

## Roteiro de teste manual (Stripe de teste)

Pré-requisito: API publicada ou local com `STRIPE_SECRET_KEY` de teste, `STRIPE_WEBHOOK_SECRET` e `CRON_SECRET`, e uma
conta de QA com assinatura ativa.

| # | Entrada | Resultado esperado |
|---|---|---|
| 1 | `curl -i <api>/cron/payment-events` | 401 `CRON_UNAUTHORIZED` |
| 2 | Desativar o endpoint na Stripe, cancelar a assinatura no painel da Stripe e esperar 15 minutos | o app ainda mostra a assinatura ativa |
| 3 | `pnpm --filter api recover-payment-events --api-url=<api>` | lista o `customer.subscription.deleted`; nada muda no app |
| 4 | o mesmo comando com `--apply` | `Recovered:` maior que 0, `Failed: 0`, código 0; o app perde o acesso e mostra um aviso |
| 5 | repetir o passo 4 | `Recovered: 0`; nenhum aviso novo |
| 6 | reativar o endpoint e esperar as novas tentativas da Stripe | 200 no painel; nenhum aviso repetido |
| 7 | chave restrita sem leitura de eventos, repetir o passo 4 | 503 `PAYMENTS_PROVIDER_UNAVAILABLE` |

Os eventos com menos de 15 minutos ficam de fora de propósito.
