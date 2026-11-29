# Relatório de QA: observabilidade, fatia 2

Rodada autônoma do `/cycle`, 2026-11-28. Branch `feat/cycle-remaining-specs` (não protegida). Nada
commitado, nenhuma branch criada. Escopo: coletor de erro opt-in (`SENTRY_DSN`), linha
`[request] aborted` para cliente desconectado e alerta no webhook de pagamento.

Resultado: 12 critérios aprovados, nenhum reprovado, 1 não verificado por depender de conta num coletor.
Nenhum defeito de produção. Quatro achados menores, nenhum bloqueante (seção "Achados").

## Por que não abri browser

O diff não muda tela, copy nem i18n. As mudanças estão no `instrumentation.ts` dos três apps, num helper
de `@repo/shared` e numa linha do webhook. Por isso não houve passada de `agent-browser`, screenshot,
tema, responsivo nem idiomas. A pasta `test/e2e/` não foi criada.

## Verificar no `/test` (lista do `review.md`)

| # | item | veredito | o que medi |
|---|---|---|---|
| 1 | Envelope aceito por algo que lê o formato | **confirmado** | Servidor de captura em `127.0.0.1:9999`, `SENTRY_DSN=http://qa-public-key@127.0.0.1:9999/1`, rota-sonda na `api` que lança `TypeError` com e-mail e uid na mensagem, chamada com `?token=…`. Chegou `POST /api/1/envelope/`, `content-type: application/x-sentry-envelope`, `x-sentry-auth: Sentry sentry_version=7, sentry_client=repo-shared/1.0, sentry_key=qa-public-key`. Corpo com 3 linhas JSON e quebra final; `length` do item 9642 igual aos 9642 bytes da terceira linha; `event_id` do cabeçalho igual ao do evento. `transaction` = `GET /qa-probe-throw`, tags `app=api`, `routeType=route`, `method=GET` e `requestId` igual ao da linha de log. A mensagem, o e-mail e a query não aparecem no corpo. Mesmo resultado em `next start` (build de produção), com `environment: "production"` |
| 2 | A resposta ao cliente não espera o coletor | **derrubado** | A resposta espera. Coletor com 1,9 s de atraso: a sonda da `api` respondeu em 1,92 s, 1,94 s e 2,10 s em dev e em 1,91 s a 1,92 s em `next start`, contra 0,014 s a 0,027 s com o coletor respondendo na hora. É o comportamento que o plano escolheu (D7), com teto de 2 s; virou o achado 1 |
| 3 | Coletor fora do ar | **confirmado** | Porta 9999 fechada: sonda respondeu `500` com corpo vazio em 0,008 s a 0,026 s, igual à resposta sem coletor, e o log ganhou `[request] collector-failed reason=network`. Nenhum `Error in instrumentation.onRequestError` |
| 4 | Webhook espera até 2 s com coletor lento | **confirmado** | Sonda que chama `alertEvent("payments", "webhook-handler-failed", …)` e responde `500 PAYMENTS_WEBHOOK_HANDLER_FAILED`. Coletor com 5 s de atraso: 2,020 s e 2,023 s; erro de rota no mesmo cenário, 2,017 s e 2,044 s. O log mostra `[request] collector-failed reason=timeout`. O teto é o `AbortSignal.timeout(2000)` |
| 5 | DSN com `%` inválido | **confirmado** | Unitário criado (ver "Testes criados"). No runtime: `api` em dev com `SENTRY_DSN=https://a%zz@127.0.0.1:9999/1` subiu, escreveu uma vez `[request] error reporting is DISABLED (SENTRY_DSN is set but is not a valid DSN).`, não ecoou o valor, registrou o erro da sonda e respondeu `500 PAYMENTS_WEBHOOK_HANDLER_FAILED` na sonda de alerta. O servidor de captura recebeu 0 requisições |
| 6 | Desconexão real na `app` | **não reproduzido** | `pnpm e2e` completo: 45 testes passaram em 8,0 min, com 0 linhas `[request] failed`, 0 `[request] aborted` e 0 `destination stream`. Também tentei `curl --max-time` em `/pt-br/sign-in` (10 vezes) e numa página-sonda com `Suspense` de 3 s, fechando com FIN e com RST no meio do stream: o Next não chamou o `onRequestError` em nenhum caso. O ruído que a auditoria viu no CI não aparece nesta máquina. A classificação fica provada no unitário com as mensagens exatas do log do CI |
| 7 | Gancho no runtime edge | **confirmado** | Rota `runtime = "edge"` que lança, na `app` (3020) e na `web` (3021), com DSN: linha `[request] failed app=app method=GET path=/api/qa-probe-edge routeType=route` (e `app=web`), 4 envelopes recebidos, `length` correto, 10 frames, sem mensagem e sem query. Nenhum `Error in instrumentation.onRequestError` |
| 8 | Build e start da `api` sem `SENTRY_DSN` | **confirmado** | `next build` da `api` com o `.env.example` (emulador) e `SENTRY_DSN` ausente terminou com exit 0. Precisou de valores fictícios para `FIREBASE_ADMIN_*` (ver "Ambiente"). `next start` sem DSN: boot sem nenhuma linha de coletor, e a sonda gerou `[request] failed app=api method=GET path=/qa-probe-throw routeType=route requestId=…` seguido do stack no stdout |
| 9 | Coletor real (Sentry ou GlitchTip) | 🔒 | Depende de conta. Não reprova |

## Critérios de aceite, item a item

Texto completo em [`criterios-aceite.md`](criterios-aceite.md).

| # | critério | status | meio |
|---|---|---|---|
| 1 | Sem DSN, os três apps sobem, compilam e não chamam a rede | ✅ | `next build` sem `SENTRY_DSN`: `api`, `app` e `web` com exit 0. `api` em dev e em `next start` sem DSN: 0 requisições no servidor de captura. `pnpm e2e` com `SENTRY_DSN=""` (vem do `.env.example`): 45/45. Unitário: sem `fetch` para ausente, `""` e malformado |
| 2 | `[request] failed` só ganha `app=` | ✅ | runtime (linhas citadas nos itens 3, 7 e 8 acima) e testes de `instrumentation` dos três apps |
| 3 | Com DSN, cada app envia o envelope | ✅ | servidor de captura: `api` (Node, dev e produção), `app` e `web` (edge); `digest` só em erro de render, coberto no unitário |
| 4 | Corpo sem mensagem, query, cookie ou cabeçalho | ✅ | servidor de captura: `qa-secret-message`, o e-mail da mensagem, `token=`, `email=x` e `q=qa-query` ausentes dos corpos; o evento só tem as chaves `event_id`, `timestamp`, `platform`, `level`, `environment`, `transaction`, `tags`, `exception` |
| 5 | Coletor fora do ar, lento ou recusando não muda a resposta | ✅ | runtime para `network` e `timeout`; unitário para `status`. Status e corpo iguais; o atraso de até 2 s é o achado 1 |
| 6 | DSN malformado avisa uma vez e desliga | ✅ | runtime (`%zz`) e unitário de boot da `api` |
| 7 | Falha do webhook vira alerta | ✅ | teste de rota (`paymentsWebhookRoute.test.ts`, 4 casos de alerta, com Stripe e repositório mockados) e sonda no runtime: envelope com `logentry.formatted = "[payments] webhook-handler-failed"`, tags `scope=payments` e `event=webhook-handler-failed`, `extra` com `eventType` e `requestId`, `fingerprint` `["payments","webhook-handler-failed"]`. Não dirigi o webhook real com assinatura da Stripe |
| 8 | Cliente desconectado gera só `aborted` | ✅ | unitário (`requestErrorReporter.test.ts`). No runtime o caso não se reproduziu (item 6 acima) |
| 9 | Nenhuma dependência nova | ✅ | `git diff --stat -- '**/package.json' pnpm-lock.yaml` sem saída |
| 10 | Variável documentada | ✅ | leitura: `SENTRY_DSN=""` com comentário nos três `.env.example`; menções em `PRE-PRODUCTION.md` (3), `SETUP.md`, `SUBPROCESSORS.md` e `ROPA.md` |
| 11 | DSN com `%` inválido não derruba nada | ✅ | unitário novo e runtime (item 5 acima) |
| 12 | Gancho no edge | ✅ | runtime (item 7 acima) |
| 13 | Coletor real aceita o evento | 🔒 | depende de conta |

## Testes criados

`packages/shared/__tests__/errorCollector.test.ts`, 8 casos novos (31 → 39):

- três DSNs com codificação percentual inválida (`https://a%zz@host/1`, `https://key:b%zz@host/1`,
  `https://%@host/1`) devolvem `malformed` sem lançar, e `parseCollectorDsn` devolve `undefined`;
- chave com codificação válida é decodificada (`a%2Bb` → `a+b`, `c%40d` → `c@d`);
- `captureRequestError` com o DSN `%zz` resolve sem chamar `fetch`;
- `alertEvent` com o DSN `%zz` escreve a linha de log e não chama `fetch`;
- frames sem posição de arquivo (`at Array.map (<anonymous>)`, `at new Promise (native)`) são descartados
  e os outros ficam;
- stack só com frames sem posição sai sem `stacktrace`.

`apps/api/__tests__/instrumentation.test.ts`, 1 caso novo (18 → 19): DSN com `%zz` no boot gera uma linha
de aviso sem o valor e o `register` termina, chegando ao `getFirestoreAdmin`.

Conferi que os testes de `%` pegam a regressão: tirei o `try` em volta do `decodeURIComponent` numa cópia
temporária de `errorCollector.ts` e 5 casos de `@repo/shared` falharam. O arquivo foi restaurado e
comparado byte a byte com a cópia de segurança.

## Gates

| comando | resultado |
|---|---|
| `pnpm turbo run typecheck test --filter=api --filter=app --filter=web --filter=@repo/shared` | 17/17 tarefas. `@repo/shared` 125 testes, `api` 2076, `app` 1502, `web` 347, todos passando |
| `pnpm test` (raiz, com JDK 21) | 15/15 tarefas, 11 do cache. `api:test:emulator` 304 testes, 13 arquivos. `@repo/internationalization` 67 |
| `pnpm check` | `Checked 1227 files`, `No fixes applied` (depois de formatar um `it.each` do teste novo com `biome check --write`) |
| `pnpm e2e` | 45 passaram em 8,0 min |
| `next build` sem `SENTRY_DSN` | `api`, `app` e `web` com exit 0 |
| paridade de i18n | o diff não toca `@repo/internationalization`; a suíte do pacote passou dentro do `pnpm test` |

Sem `--force`. Nenhum `Timeout starting forks runner` nesta rodada.

## Decisões de custo de teste

- **Servidor de captura local e rotas-sonda (faixa cara).** Aqui o objeto do teste é o envio HTTP: o
  unitário confere o JSON montado, com `fetch` espionado, mas não prova que o Next chama o gancho, que o
  envio sai do processo com aquele formato, nem quanto a resposta espera. A latência (item 2), o teto de
  2 s (item 4) e o edge (item 7) só existem com um Next rodando e um socket do outro lado.
- **`pnpm e2e`.** Rodado só para contar as linhas de desconexão que a auditoria viu no CI. Não reproduziu.
- **DSN com `%` inválido.** Unitário basta para a regra; a medição em runtime confirmou o boot.
- **Webhook.** O teste de rota com Stripe e repositório mockados já cobre o `await alertEvent` dentro do
  `catch`. No runtime chamei só o `alertEvent`, sem assinar um evento da Stripe.
- **`requestErrorReporter`.** Os 8 casos do `/develop` cobrem a classificação de desconexão e o envio; não
  acrescentei caso.

## Achados

Nenhum é defeito de produção nem bloqueia a fatia.

1. 🟡 **A resposta de erro espera o coletor, até 2 s.** Medido: +1,9 s com coletor a 1,9 s, e resposta em
   2,02 s a 2,04 s com coletor a 5 s. Vale para o `onRequestError` dos três apps e para o `500` do webhook.
   O plano aceitou isso (D7) porque, em serverless, uma promessa solta morre quando a resposta sai. Se um
   fork achar o custo alto, o caminho é `after()`/`waitUntil` do Next, que mantém a função viva depois da
   resposta. Fica como decisão de produto, não de QA.
2. 🟢 **Frames `node:internal/…` saem com `in_app: true`.** Num erro de rota da `api` em dev, 4 dos 5
   frames marcados como do app eram `node:internal/async_local_storage/async_hooks`. O critério de
   `in_app` só olha `node_modules`. Isso pode atrapalhar o agrupamento no coletor. Sugestão: tratar
   filename que começa com `node:` como fora do app.
3. 🟢 **O frame de `eval` não é descartado.** O handoff dizia que frames com `eval`, `<anonymous>` ou
   `native` caem fora da regex. `<anonymous>` sem posição e `native` caem; a linha
   `at eval (eval at run (/srv/app/a.js:3:7), <anonymous>:1:1)` casa e sai com `function: "eval"` e
   filename `eval at run (/srv/app/a.js:3:7), <anonymous>`. Não carrega dado pessoal, só um nome de
   arquivo estranho. O teste novo fixa que o envelope continua bem formado e os outros frames ficam.
4. 🟢 **`platform: "node"` também no edge, e filename absoluto do servidor.** No edge o evento sai com
   `platform: "node"` e filename `file:///…/.next/dev/server/edge/chunks/…`. O caminho absoluto do
   servidor vai no frame (na Vercel, o diretório da função). Nada disso identifica quem fez a requisição.

## Lacunas herdadas

| lacuna | de onde | veredito |
|---|---|---|
| Nenhum teste prova que o Next aguarda a promessa do gancho | handoff | **fechada por medição**: o atraso de 1,9 s na resposta (item 2) só existe porque o Next aguarda |
| Frames com `eval`, `<anonymous>` ou `native` sem teste | handoff | **fechada**: teste criado; a afirmação sobre `eval` caiu (achado 3) |
| DSN com codificação percentual inválida | review | **fechada**: 8 casos unitários entre `@repo/shared` e `api`, mais o runtime |
| `AbortError` de código do servidor tratado como desconexão | review | **continua aberta**: depende da decisão 2 do `review.md`. O item 6 não trouxe o dado que ela pedia, porque nenhuma desconexão chegou ao gancho localmente |
| Build da `api` não medido por falta de service account | handoff | **fechada**: build passou com valores fictícios para `FIREBASE_ADMIN_*`, e o start sem DSN foi medido |
| `import-in-the-middle`, `logEmail` duplicado, `console` cru no boot da API | plano §12 | **fora de escopo**, seguem abertas |

## Ambiente do e2e

Portas 3000, 3001, 3002, 3020, 3021, 3022, 8080, 9099, 9199, 4001, 4400, 4500 e 9999 estavam livres no
início; nada do usuário estava de pé, então nada foi reutilizado.

- Subi e derrubei por PID: servidor de captura (`node`, porta 9999, com 0, 1,9 s e 5 s de atraso), `api`
  em `next dev -p 3022` (três vezes: DSN válido, DSN com `%zz`, sem DSN) e em `next start -p 3022` (sem
  DSN e com DSN), `app` em `next dev -p 3020` e `web` em `next dev -p 3021`.
- `pnpm e2e` subiu emuladores, `api`, `app` e `web` nas portas padrão; o Playwright derrubou tudo no fim
  (o log mostra o desligamento limpo dos emuladores).
- Os servidores leram o `.env.example` de cada app, que aponta para o emulador e o projeto
  `demo-next-boilerplate`. Para o build e o start de produção da `api` usei valores fictícios em
  `FIREBASE_ADMIN_*` (e-mail `qa-placeholder@…` e uma chave que não é chave), só no ambiente do processo.
  Não são credenciais e não foram gravados em arquivo. A API não falou com nenhum projeto Firebase real.
- No fim, todas as portas acima responderam vazio a `lsof -ti tcp:<porta>`.

Harness removido: as rotas `apps/api/app/(routes)/qa-probe-throw`, `apps/api/app/(routes)/qa-probe-alert`,
`apps/app/app/[locale]/(unauthenticated)/sign-in/qa-probe-stream`, `apps/app/app/api/qa-probe-edge` e
`apps/web/app/api/qa-probe-edge`. Os scripts do servidor de captura ficaram fora do repositório. Apaguei
também os artefatos gerados que ainda citavam as sondas (`apps/api/.next`, `apps/app/.next/dev`,
`apps/web/.next/dev`, todos no `.gitignore`); o Next os recria no próximo `dev` ou `build`. O
`git status` no fim é o do começo da etapa, mais os dois testes editados e estes dois artefatos.

## Estado de dev alterado

Nenhuma conta em projeto Firebase real. O `pnpm e2e` criou contas e dados no emulador, que morreram com
o processo. Nada foi acrescentado ao `PRE-PRODUCTION.md`.

## Roteiro manual (para quando houver conta num coletor)

1. Criar um projeto no Sentry ou no GlitchTip e copiar o DSN.
2. Pôr `SENTRY_DSN=<dsn>` no `.env.local` da `api` e subir com `pnpm --filter api dev`.
3. Provocar um erro não tratado numa rota (por exemplo, uma sonda temporária que lança) e chamar com
   `curl`. Esperado: o evento aparece no painel com o tipo do erro, os frames, `transaction` sem query e as
   tags `app`, `routeType`, `method` e `requestId`, sem a mensagem.
4. Pôr `SENTRY_DSN=https://a%zz@host/1` e reiniciar. Esperado: uma linha
   `[request] error reporting is DISABLED (…)` no boot, e nada chega ao painel.
5. Em produção, configurar a regra de alerta do coletor para o evento `[payments] webhook-handler-failed`
   (passos em `PRE-PRODUCTION.md` §11).

## Cross-check

`api` × `app` × `web`: os três mandam envelope e escrevem `app=` (medido). Node × edge: medido nos dois.
Dev × produção: medido na `api`. Comum, admin, personificação, `subscription` × `simple`, light × dark,
mobile × desktop e os 3 idiomas não se aplicam: o diff não tem tela nem regra de acesso.
