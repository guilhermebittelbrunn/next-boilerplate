# Critérios de Aceite (Checklist)

Feature: teto diário de envios do código de confirmação de e-mail. Status medido no `/test` de 2026-11-30;
o meio de cada verificação está em `test/report.md`.

- [x] **A 21.ª solicitação em 24 horas recebe 429 com o tempo até o fim da janela diária**
  Com `sendsInDailyWindow: 20` e `dailyWindowStartedAt` aberto há 4 horas, o `POST /auth/email-verification/code`
  responde `429` com `{ "error": { "code": "EMAIL_VERIFICATION_CODE_SEND_LIMIT" } }` e `Retry-After` perto de
  72.000, mesmo com a janela por hora vencida e sem envio recente. O documento não muda: a recusa acontece antes da
  escrita na transação, então o contador continua em 20 e nenhum e-mail sai.

- [x] **O teto por hora continua valendo e mostra minutos**
  Com `sendsInWindow: 5` e a janela por hora aberta há 10 minutos, o `POST` responde o mesmo
  `429 EMAIL_VERIFICATION_CODE_SEND_LIMIT` com `Retry-After: 3000`. A tela mostra o botão desabilitado com
  "Reenviar em 50 min" (en "Resend in 50 min", es "Reenviar en 50 min") e a mesma mensagem neutra do limite. O teto
  por hora nunca passa de 3.600 s de espera, então nunca cai na faixa de horas.

- [x] **Com as duas janelas cheias, vale o fim que demora mais**
  Quando a janela por hora e a diária estão cheias ao mesmo tempo, o `Retry-After` é o fim da janela cheia que
  fecha por último, e nunca menor que o intervalo de 60 s entre envios. Uma janela aberta mas não cheia não entra
  na conta.

- [x] **A janela fecha no instante exato em que termina**
  Com a janela diária aberta há exatamente 24 horas (ou a por hora há exatamente 60 minutos), o envio seguinte é
  aceito e abre uma janela nova com contagem 1. Um milissegundo antes, a resposta é `limit-reached` com
  `retryAfterSeconds: 1`. Quem espera o `Retry-After` inteiro consegue enviar na hora.

- [x] **Documento antigo, sem os campos novos, funciona sem migração**
  Um `emailVerificationCode/{uid}` gravado antes do deploy não tem `dailyWindowStartedAt` nem
  `sendsInDailyWindow`. O mapper lê esses campos como `null` e `0`, o envio seguinte é aceito, e a transação grava
  `dailyWindowStartedAt` como `Timestamp` e `sendsInDailyWindow: 1`, mantendo a contagem da janela por hora em
  andamento. Os envios anteriores ao deploy não entram no teto diário; nas primeiras 24 horas uma conta pode
  passar de 20 envios, como o plano aceita.

- [x] **A virada da janela diária deixa passar no máximo 39 envios em sequência**
  Com janelas fixas, uma conta que manda 1 envio, espera quase 24 horas e então envia o máximo possível consegue
  19 envios no fim da primeira janela e 20 no começo da seguinte: 39 envios em 7 h 03 min, com o teto por hora
  segurando o ritmo. A tentativa seguinte é recusada até o fim da nova janela diária. É o número que
  `docs/SECURITY.md` cita.

- [x] **A tela no teto diário mostra horas, botão desabilitado e mensagem neutra**
  Em `/[locale]/confirm-email`, com a diária cheia aberta há 4 horas, o botão aparece desabilitado com
  "Reenviar em 20 h" (en "Resend in 20 h", es "Reenviar en 20 h") e, abaixo dele, a mensagem
  "Você pediu códigos demais. Espere para pedir outro." (en "You asked for too many codes. Wait before asking for
  another.", es "Pediste demasiados códigos. Espera para pedir otro."). A mensagem não cita "última hora" nem
  prazo em nenhum idioma; o prazo fica no botão. O arredondamento é para cima, então 3.601 s aparece como "2 h".

- [x] **O rótulo passa de horas para minutos com a página aberta**
  Com a espera logo acima de 3.600 s, o contador que roda a cada segundo troca "Reenviar em 2 h" por
  "Reenviar em 60 min" sem recarregar a página. O botão continua desabilitado e a mensagem do limite continua
  visível, porque a espera ainda é maior que o intervalo de 60 s.

- [x] **O botão não quebra em nenhum idioma, tema ou largura**
  Nos três estados (teto diário, teto por hora, normal), em pt-br, en e es, claro e escuro, a 375 px e a 1280 px,
  o botão de reenvio mantém uma linha só (`white-space: nowrap`, sem overflow do conteúdo) e a página não ganha
  rolagem horizontal. O botão de largura total do estado de limite mede 36 px de altura nos 36 cenários.

- [x] **O caminho normal de envio continua funcionando**
  Sem teto atingido, "Enviar código" manda o código, a tela passa a pedir os 6 dígitos com "O código vale por
  10 minutos." e o botão de reenvio conta "Reenviar em N s" até 60 s. O documento grava as duas janelas com
  contagem 1 quando ambas tinham vencido.

- [x] **Prazo de validade e intervalo de reenvio têm uma fonte só**
  `VERIFICATION_CODE_TTL_MINUTES` (10) e `VERIFICATION_CODE_RESEND_COOLDOWN_SECONDS` (60) existem só em
  `packages/shared/utils/helpers/emailVerificationCode.ts`. A lib da API, a entrega do e-mail e
  `ConfirmEmailClient.tsx` importam de lá, sem constante local para nenhum dos dois.

- [ ] **Autorização e personificação não mudam**
  As rotas continuam resolvendo o ator real. Sem token, a resposta é `401 AUTH_INVALID_TOKEN`; conta sem perfil
  recebe `403 COMMON_PANEL_FORBIDDEN`; admin personificando não envia código em nome de outra conta. O teto é por
  UID, nenhum guard novo entrou e nenhum `error.code` novo foi criado. Status: 401, 403 e admin passam no teste de
  rota; a personificação não tem teste nesta rota e não foi percorrida (o diff não toca o ator), então fica não
  verificada.

- [x] **Tradução em paridade nos três idiomas**
  A chave nova `apps.app.pages.emailVerification.code.resendInHours` e o texto novo de
  `EMAIL_VERIFICATION_CODE_SEND_LIMIT` existem em pt-br, en e es, e o teste de paridade passa.

- [x] **Documentação cita o teto diário**
  `docs/SECURITY.md` descreve as duas janelas fixas (5 por hora, 20 em 24 horas), os números das viradas
  (9 envios em menos de 10 minutos, 39 em pouco mais de 7 horas) e o `Retry-After` da janela cheia que mais demora.
  `docs/PRE-PRODUCTION.md` cita os dois tetos sem depender de `ARCJET_KEY`.

## Roteiro manual

1. Suba os emuladores, a API (com `RESEND_FROM`/`RESEND_TOKEN` preenchidos) e a app, e entre com uma conta comum
   não confirmada.
2. No emulador, grave em `emailVerificationCode/{uid}` `sendsInDailyWindow: 20` e `dailyWindowStartedAt` 4 horas
   atrás. Abra `/pt-br/confirm-email`: botão desabilitado "Reenviar em 20 h" e a mensagem do limite.
3. Chame `POST /auth/email-verification/code` com o token da conta: `429`, `EMAIL_VERIFICATION_CODE_SEND_LIMIT`,
   `Retry-After` perto de 72.000.
4. Grave `sendsInWindow: 5` com a janela por hora aberta há 10 minutos e a diária livre: "Reenviar em 50 min".
5. Grave `dailyWindowStartedAt` 24 horas atrás com 20 envios: "Enviar código" fica habilitado; o envio grava
   `sendsInDailyWindow: 1`.
6. Apague `dailyWindowStartedAt` e `sendsInDailyWindow` do documento: o envio sai e os dois campos voltam,
   `Timestamp` e `1`.
7. Repita os passos 2 e 4 em `/en` e `/es`, claro e escuro, a 375 px.
