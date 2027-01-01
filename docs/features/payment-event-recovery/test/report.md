# Recuperar eventos de pagamento perdidos: QA

A recuperação funciona de ponta a ponta contra o emulador do Firestore, com a Stripe trocada por um stub. Há um defeito
conhecido e agora medido (assinatura antiga devolve acesso em um caso estreito). O `pnpm test` do root não passou em uma
execução só, com a máquina com carga acima de 50; os workspaces passaram depois, em execuções separadas.

## Defeito confirmado

`apps/api/(shared)/lib/billing-state.ts:367-376` (`decideSubscriptionWrite`). Cenário: o perfil guarda a assinatura B em
`canceled` ou `incomplete`, o `deleted` de A já tem marca e um `updated` antigo de A ainda está pendente. A recuperação
grava A como `active`, e nenhum evento posterior a encerra. Uma sonda temporária no emulador mostrou `stored=a
status=active` para os dois status de B. É o achado 2 da revisão. Recomendação dela, que mantenho: tarefa própria,
buscando a assinatura na Stripe em todo `customer.subscription.*` recuperado.

## Verificar no `/test`

| # | Item | Veredito |
|---|---|---|
| 1 | Suíte da `api` depois da correção | confirmado: 248 arquivos, 3539 testes |
| 2 | Aviso e crédito únicos; assinatura perdida não derruba a atual | confirmado no emulador |
| 3 | As cinco respostas da rota com a API de pé | confirmado; `@repo/payments/client` resolve na rota em execução |
| 4 | Comando com e sem `--apply` | confirmado: mensagens, códigos de saída, segredo ausente da saída e dos logs |
| 5 | Simulação sem escrita | confirmado: perfil com o mesmo `updateTime`, sem marca, aviso ou fatura |
| 6 | Medição na sandbox da Stripe | 🔒 não verificado, sem chave |

## Testes

| Comando | Resultado |
|---|---|
| `pnpm --filter api test` (antes dos testes novos) | 248 arquivos, 3539 testes, todos passaram |
| Suíte de emulador inteira, em emulador próprio (antes do teste novo de emulador) | 30 arquivos, 569 testes, todos passaram |
| `paymentEventRecovery.emulator.test.ts` com o teste novo | 4 passaram |
| 3 arquivos unitários editados | 43 passaram |
| 7 arquivos isolados no fim (pagamento, cron e `googleSignInProfile`) | 7 arquivos passaram |
| `tsc --noEmit` na `api` (depois dos testes novos) | sem erro |
| `pnpm check` e `biome check apps/api/__tests__` | sem correção pendente |
| `pnpm --filter @repo/internationalization test` | 108 passaram |
| `//#test:scripts` | 205 passaram |
| `pnpm test` no root | falhou, ver abaixo |

`pnpm test` parou em `@repo/internationalization#test` com `Timeout starting forks runner`; o pacote passa sozinho. A
segunda tentativa, `pnpm turbo run test //#test:scripts --continue --concurrency=3`, teve 2 falhas em `api`, 2 em `app` e
9 em `web`, várias com 20 a 27 s de duração, com carga média 69. Interrompi a execução antes do fim por causa do prazo. As
duas da `api` estão em `googleSignInProfile.test.ts`, que passou isolado. O diff não toca `apps/app` nem `apps/web`; a nova execução está no parágrafo seguinte. O `test:emulator` pelo script do pacote não
foi usado: a porta 8080 era de outro worktree e o script recusa esse estado. Rodei a mesma suíte com uma configuração
temporária apontando para as minhas portas, já apagada.

Depois disso, `pnpm turbo run test --filter=app --filter=web --concurrency=1` terminou com 10 de 10 tasks: `app` com
264 arquivos e 2266 testes, `web` com 65 e 592, e os pacotes de que os dois dependem, todos sem falha. As 11 falhas
anteriores não se repetiram.

### Testes criados

| Arquivo | O que prova | Nível |
|---|---|---|
| `paymentEventRecovery.test.ts` | busca de fatura que falha conta em `failed` e o laço segue | unit |
| `cronPaymentEventsRoute.test.ts` | erro fora da lista sobe (500), sem alerta | rota |
| `recoverPaymentEventsScript.test.ts` | aviso de `truncated` e dica de `PAYMENTS_PROVIDER_UNAVAILABLE` | unit |
| `paymentEventRecovery.emulator.test.ts` | evento antigo de cada tipo não sobrescreve o estado mais novo | emulador |

O último precisa do emulador porque as guardas rodam dentro de transações do Firestore. Não precisaram de teste novo: rota
sem segredo, cobrança desligada, simulação, segunda execução e concorrência, já cobertos.

### Lacunas herdadas

| Lacuna | Veredito |
|---|---|
| Erro que não é da lista sobe como 500 | fechada |
| `catch` por evento com falha real do Firestore | fora de escopo; um evento sem id de fatura falhou em runtime e os outros seguiram |
| `test:emulator` completo | fechada |
| Falha de `retrieve` conta em `failed` e não para o laço | fechada |
| Avisos de `truncated` e `PAYMENTS_PROVIDER_UNAVAILABLE` no comando | fechada |

## Runtime

Sem `agent-browser` nem screenshot: o diff não tem UI. A Stripe foi um **stub HTTP local**, ligado por um preload fora do
repositório que desvia `api.stripe.com`. As chaves e o segredo eram falsos, e nenhum `.env` foi lido.

| Caso | Observado |
|---|---|
| Sem chaves e sem segredo | 200 `{"enabled":false}`; comando com código 0 |
| Chaves falsas sem segredo | 503 `CRON_NOT_CONFIGURED`; comando com código 1 |
| Sem cabeçalho ou segredo errado | 401, sem nenhuma chamada ao stub |
| Stripe recusando a lista | 503 `PAYMENTS_PROVIDER_UNAVAILABLE`, `reason=StripeAuthenticationError` |
| Simulação com 3 eventos | `listed=3 remaining=3`, do mais antigo ao mais novo, nada gravado |
| 1ª execução | `recovered=1 failed=2`; perfil `canceled`, um aviso, marca só no evento que passou |
| 2ª execução | `recovered=0 failed=2`; `updateTime` igual |
| 3 chamadas simultâneas | um aviso; cada resposta com `recovered=1` |

Na consulta ao stub foram os 11 tipos do webhook, a janela de 30 dias com folga de 15 minutos e
`stripe-version=2025-09-30.clover`. O evento com versão `2024-06-20` gerou `GET /v1/invoices/<id>`.

### Observações sem bloqueio

- `payment-event-recovery.ts:224`: execuções simultâneas contam o mesmo evento, então o alerta pode sair repetido.
- `payment-event-recovery.ts:116`: `mayPredateWindow` fica verdadeiro sempre que o evento mais antigo listado está
  pendente, mesmo com horas de idade. Numa conta com poucos eventos, o comando avisa de uma queda anterior a 30 dias que
  não houve.
- Evento que falha sempre gera o alerta de falha em toda execução até sair da janela.

## Ambiente

Subi, em portas livres: Firestore 28080 e Storage 29199 (hub 24400, logging 24500, websocket 29150), `next dev` da API em
3471 e o stub em 3472. Derrubei tudo por PID e conferi as portas vazias. Não toquei nos processos de outros worktrees em
3000, 3002 e 8080. Apaguei `apps/api/.next`, criado por mim, e a configuração temporária do Vitest. Os dados ficaram só no
emulador. No fim, encerrei a minha execução do turbo.

## Pendências de infraestrutura para produção

- `CRON_SECRET` na `apps/api` da Vercel.
- Deploy da `apps/api` para registrar o cron.
- Chave restrita da Stripe, se usada: leitura de eventos, assinaturas e faturas.
- `SENTRY_DSN` na `apps/api`, se o fork quer o alerta fora do log.
- Medir na sandbox da Stripe os itens do último critério de aceite.
