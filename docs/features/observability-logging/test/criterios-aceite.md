# Critérios de Aceite (Checklist)

Origem: §9 do [`analyze/plan.md`](../analyze/plan.md), critérios 1 a 10. Os critérios 11 e 12 vieram da
lista "Verificar no `/test`" do [`review/review.md`](../review/review.md): a correção do DSN com `%`
inválido e o gancho no runtime edge não tinham gate próprio. O 13 é a pendência de infra da §11 do plano.

Caixa marcada quer dizer verificado nesta rodada. Caixa vazia com 🔒 depende de infra externa e não
reprova. O status item a item, com o meio de verificação e o número medido, está em
[`report.md`](report.md).

A feature não tem tela, não cria `error.code`, não acrescenta chave de i18n e não muda guard. Por isso
ficam de fora os eixos de autorização (comum, admin, personificação), ownership, modo de produto, tema,
responsivo e os três idiomas: nenhum deles tem superfície neste diff.

- [x] **Sem `SENTRY_DSN`, os três apps sobem, compilam e não chamam a rede**
  Com a variável ausente ou com `SENTRY_DSN=""` (o valor que o `.env.example` publica), `api`, `app` e
  `web` compilam em build de produção e sobem em dev. Um erro não tratado escreve a linha de log e o stack
  no stdout, como antes, e nenhum `fetch` sai do `onRequestError` nem do webhook. O boot da API não
  escreve nenhuma linha sobre o coletor, porque ausência é escolha e não erro de configuração.

- [x] **A linha `[request] failed` só ganha o campo `app`**
  Sem DSN, a linha estruturada de erro não tratado continua com `method`, `path`, `routeType`, `digest` e
  `requestId`, nessa ordem, e passa a começar por `app=<api|app|web>`. O `digest` só aparece quando o
  erro o carrega (erro de render), e o caminho sai sem query string. Quem filtra log por regex com
  `[request] failed method=` precisa ajustar o padrão.

- [x] **Com DSN válido, cada app envia um envelope ao coletor**
  Um erro não tratado em qualquer um dos três apps gera um `POST` em `{proto}://{host}/api/{projeto}/envelope/`
  com `content-type: application/x-sentry-envelope` e `x-sentry-auth` contendo `sentry_key`. O envelope tem
  três linhas JSON e quebra final; o `length` do cabeçalho do item é igual ao tamanho em bytes do evento.
  O evento traz o tipo do erro, os frames do mais antigo ao mais recente, `transaction` com método e
  caminho sem query, e as tags `app`, `routeType`, `method`, `requestId` e `digest` quando existem.

- [x] **O corpo enviado nunca leva a mensagem do erro, a query, cookie nem cabeçalho**
  A mensagem do erro pode conter e-mail, id de documento ou endereço, então ela fica só no stdout da
  plataforma. O corpo do envelope também não leva query string, cookie, corpo da requisição nem cabeçalho
  de entrada. O único identificador de correlação é o `requestId`, que sai como tag e bate com o da linha
  de log. O caminho pode levar o id do registro pedido (por exemplo `/users/<id>`), como a
  `SUBPROCESSORS.md` documenta.

- [x] **Coletor fora do ar, lento ou recusando não muda a resposta ao cliente**
  Com o coletor desligado, respondendo com status ≥ 400 ou demorando mais de 2 s, o cliente recebe o mesmo
  status e o mesmo corpo, e o log ganha `[request] collector-failed reason=network|status|timeout`. O
  `onRequestError` nunca lança de volta para o Next. A espera tem teto de 2 s (`AbortSignal.timeout`), e a
  resposta de erro espera esse envio: com coletor lento, o erro chega ao cliente até 2 s mais tarde. O
  plano aceitou esse custo (decisão D7) para não perder o evento em função serverless congelada.

- [x] **DSN malformado avisa uma vez no boot e desliga o envio**
  Um `SENTRY_DSN` preenchido mas ilegível (sem chave, sem projeto, protocolo que não é http/https) faz a API
  escrever uma única linha `[request] error reporting is DISABLED (SENTRY_DSN is set but is not a valid DSN).`
  no boot. A linha não repete o valor, porque o DSN carrega a chave do projeto. Nenhum envio acontece
  depois, em nenhum dos três apps, e a API sobe normalmente.

- [x] **Falha de processamento do webhook vira alerta no coletor**
  Quando o processamento de um evento da Stripe falha, a rota escreve
  `[payments] webhook-handler-failed eventType=<tipo> requestId=<id>`, envia um evento com
  `logentry.formatted = "[payments] webhook-handler-failed"`, tags `scope` e `event`, `eventType` e
  `requestId` em `extra` e `fingerprint` por escopo e evento, e responde
  `500 PAYMENTS_WEBHOOK_HANDLER_FAILED`. Sem DSN, só a linha de log. Falha de assinatura não gera evento:
  é tráfego que não veio da Stripe, e alertar sobre ele seria ruído.

- [x] **Cliente desconectado gera só `[request] aborted`**
  Os dois erros do React para stream fechado ("The destination stream errored while writing data." e
  "The destination stream closed early.") e os erros com nome `AbortError` ou `ResponseAborted` viram uma
  linha curta `[request] aborted app=… method=… path=… routeType=…`, sem stack, sem `console.error` e sem
  envio ao coletor, mesmo com DSN. O pico continua contável no log. Qualquer outro erro segue o caminho de
  `[request] failed`.

- [x] **Nenhuma dependência nova**
  O coletor usa só `fetch`, `crypto.randomUUID`, `TextEncoder` e `AbortSignal.timeout`, que existem no
  runtime Node e no edge. Nenhum `package.json` muda e o `pnpm-lock.yaml` fica igual.

- [x] **A variável está documentada nos três apps e nas docs de operação**
  Os três `.env.example` declaram `SENTRY_DSN=""` com comentário sobre o que sai e o que nunca sai.
  `PRE-PRODUCTION.md` §11 lista os passos para ligar o coletor em produção, `SETUP.md` explica a
  variável, e `SUBPROCESSORS.md` e `ROPA.md` (registro 12) tratam o coletor como subprocessador opcional.

- [x] **DSN com codificação percentual inválida não derruba nada**
  Uma chave com `%` sem dois hexadecimais depois (`https://a%zz@host/1`) ou uma parte secreta no mesmo
  estado conta como DSN malformado. `collectorDsnState` devolve `"malformed"` sem lançar, a API sobe com
  a linha de aviso, um erro não tratado é registrado sem envio e o webhook com falha continua respondendo
  `500 PAYMENTS_WEBHOOK_HANDLER_FAILED`. Uma chave com codificação válida (`a%2Bb`) é decodificada.

- [x] **O gancho funciona no runtime edge**
  Uma rota com `runtime = "edge"` que lança, na `app` e na `web`, produz a linha `[request] failed` e um
  envelope bem formado, sem `Error in instrumentation.onRequestError` no log. As APIs que o coletor usa
  existem no edge, e a leitura de `process.env.SENTRY_DSN` funciona lá.

- [ ] 🔒 **Um coletor real aceita o evento**
  Com uma conta no Sentry ou no GlitchTip e o DSN de um projeto, um erro provocado aparece agrupado no
  painel com o tipo, os frames e as tags, e o alerta do webhook aparece como evento de mensagem. Depende
  de conta e de configurar a regra de alerta no coletor (§11 do plano, `PRE-PRODUCTION.md` §11). Não
  reprova a feature.
