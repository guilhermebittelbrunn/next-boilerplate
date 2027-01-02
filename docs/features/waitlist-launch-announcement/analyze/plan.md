# Plano: Avisar a lista de espera que o produto abriu

Spec de origem: [`specs/features/waitlist-launch-announcement.md`](../../../../specs/features/waitlist-launch-announcement.md).
Problema, evidência e corte de MVP já estão decididos lá. Este plano trata do como.

Ninguém respondeu perguntas durante a análise. As decisões seguiram a ordem `.claude/cycle-policy.md`, recomendação
da spec, padrão do repositório, menor impacto, e estão em "Perguntas em aberto", com a alternativa descartada.

Nada foi executado nesta etapa. O que está escrito sobre o código vem de leitura.

**Nome no código.** `announcement` já é o nome dos avisos do painel (`/announcements`, `/admin/announcements`,
`AuditAction.ANNOUNCEMENT_*`). Para não misturar os dois, esta feature usa `launchNotice`. A copy já fala em "aviso de
lançamento", "launch notice" e "aviso de lanzamiento" (`translations/apps/app/pages/admin/home.ts:39`, `:219`, `:399`).

---

## Etapa 1: Análise

### 1. Contexto

Hoje o dia do lançamento é manual: exportar o CSV, mandar o aviso por outra ferramenta e apagar a coleção pelo
terminal. Com esta entrega, o admin confere o e-mail no painel, confirma o envio, acompanha os números e apaga a lista.

**Corte de MVP (da spec, sem alteração)**

1. O admin vê o e-mail como ele vai sair e manda um teste para si mesmo.
2. Ao confirmar, cada inscrito recebe o aviso uma vez, no idioma da inscrição, com link para criar conta e para sair.
3. O envio respeita o limite diário do provedor e continua de onde parou.
4. O painel mostra enviados, faltantes e falhos.
5. Terminado o envio, o admin apaga a lista inteira, com confirmação.
6. A exportação continua disponível.

**Fora de escopo:** editor de campanha, segmentação, agendamento, métricas de abertura, levas, aprovação pessoa a
pessoa, criação automática de conta, outros avisos para a mesma lista e remoção automática da lista.

| Camada | O que muda |
|--------|------------|
| `packages/sdk` | tipos do aviso, quatro métodos em `apiClient.waitlist`, duas ações e um alvo na auditoria |
| `packages/email` | template `waitlist-launch`, `renderEmail` e o campo `status` na recusa do provedor |
| `apps/api` | estado do aviso por inscrito, documento do envio, quatro rotas de admin, uma rota de cron |
| `apps/app` | `WaitlistSection` com andamento e dois diálogos |
| `packages/internationalization` | e-mail, painel, auditoria e `apiErrors`, em três idiomas |
| `apps/web` | N/A. A página de saída já existe (`apps/web/app/[locale]/waitlist/leave/page.tsx`) |

- **Área do painel:** admin, na home (`/admin`). Nenhuma rota de página nova, então o contrato de zonas
  (`APP_ZONE_LOCALE_SEGMENTS`) não muda.
- **`NEXT_PUBLIC_PRODUCT_MODE`:** sem efeito. **Plano ou assinatura:** não depende. **Dependência npm nova:** nenhuma.
- **Genérico e específico:** o template fica em `packages/email`, como os outros. Estado e envio ficam em `apps/api`.

### 1.1 O que mudou desde a spec

A spec foi escrita em 2026-12-24 e `background-job-queue` entrou na base depois (PR #106).

| A spec diz | O código hoje |
|------------|---------------|
| `docs/FORKING.md:748-750` tem o roteiro manual | `docs/FORKING.md:1090-1092` |
| `docs/PRE-PRODUCTION.md:1039-1041` | `docs/PRE-PRODUCTION.md:1215-1217` |
| cada inscrição guarda "o hash do token" (`waitlist-entry.repository.ts:10-17`) | guarda `tokenHashes`, uma lista. `addTokenHash` acrescenta (`:75-91`) e `leaveByTokenHash` aceita também o `tokenHash` antigo (`:97-116`). O requisito "os dois links valem" já tem suporte |
| `lib/waitlist.ts:37-72` monta o link e envia a confirmação | o arquivo só tem as funções puras (31 linhas). O envio está em `lib/waitlist-confirmation.ts:41-74` e roda na fila |
| `packages/email/index.ts:89` envia um por chamada | `sendEmail` está em `:126-173` e aceita `idempotencyKey` (`:30`). Continua sem lote |
| a fila "está sem merge" e pode conflitar | está na base. Dos três arquivos de `contends_on`, nenhum conflita mais com ela |
| `cron/reengagement/route.ts:22-43` e `lifecycle-emails.ts:26` | iguais |
| `WaitlistSection.tsx:71-95` | o botão está em `:71-81` e os contadores em `:83-102` |

Há três coisas que a spec não conhecia. O webhook de entrega grava endereços com problema (`emailDeliveryIssue`), a
fila tem a tela `/admin/jobs`, e há quatro crons em `apps/api/vercel.json:10-15`.

### 1.2 Fontes externas

| Afirmação | Situação |
|-----------|----------|
| No Hobby, cada cron roda uma vez por dia, em qualquer minuto da hora marcada. O limite é de 100 crons por projeto. | Lida em 2027-01-01: <https://vercel.com/docs/cron-jobs/usage-and-pricing> (atualizada em 2026-11-05) |
| Resend grátis: 100 e-mails por dia e 3.000 por mês; acima disso, `429`. | Citada pela spec, lida em 2026-12-24 |
| Na Resend, `RESEND_BASE_URL` troca o endereço do provedor. | `resend@6.2.2`, `dist/index.mjs:456` |
| Os erros da Resend chegam ao SDK com `statusCode`. Falha de rede chega com `statusCode: null`. | `resend@6.2.2`, `dist/index.mjs:485-526` |

**Não confirmado.** O acesso a `resend.com` foi negado nesta execução. Ficaram sem leitura:

- se o limite de 100 por dia conta o dia do calendário ou as últimas 24 horas;
- quantas requisições por segundo a conta grátis aceita;
- por quanto tempo vale a chave de idempotência (a base registra 24 horas, `docs/FORKING.md:1186`) e o que ela faz
  com um pedido que falhou.

O desenho não depende dessas respostas: o intervalo entre lotes serve para as duas contagens, os envios saem com pausa
e todo `429` encerra a execução sem perder ninguém.

### 2. Dados (Firestore)

#### 2.1 Onde fica o estado do envio

A fila atual não serve para este envio. O estado fica no documento do inscrito, e um documento único guarda o envio.

| Critério | Um job por inscrito na fila | Estado no inscrito + documento do envio |
|----------|------------------------------|------------------------------------------|
| Ritmo | 25 por execução (`policy.ts:12`), uma execução por dia: 500 inscritos levam 20 dias | 50 por lote |
| Disputa | `listDueIds` ordena por `dueAt` (`job.repository.ts:178-187`): a nova tentativa de uma confirmação ou de um boas-vindas espera os jobs do aviso | rota própria, com os seus 60 s |
| Queda no meio | o job com reserva vencida é executado de novo (`policy.ts:28-38`): a pessoa pode receber duas vezes | a pessoa em dúvida não recebe de novo |
| `429` | gasta uma das 5 tentativas (`policy.ts:86-96`) | não gasta nada; continua no dia seguinte |
| Contadores | concluído some em 7 dias e falho em 30 (`policy.ts:10-11`) | somam no documento do envio |
| Confirmar com 10 mil inscritos | 10 mil documentos criados de uma vez | uma gravação |
| `/admin/jobs` | uma linha por falha, sem dizer de quem | não muda |

Gravações por pessoa: duas no inscrito e uma no documento do envio. Com 50 por dia, são 150 gravações diárias.

#### 2.2 `waitlistEntry` (campo novo)

| Campo | Tipo | Ausente quer dizer |
|-------|------|--------------------|
| `launchNotice` | `{ status: "sending" \| "sent" \| "failed"; reason: "refused" \| "undeliverable" \| "unconfirmed" \| null; at: Date }` | ainda não foi tratada |

Os documentos antigos continuam válidos, sem backfill. O nome alternativo era `announcement`, que colide com os avisos
do painel.

#### 2.3 `waitlistLaunchNotice/current` (documento novo, um só)

Sem nenhum dado pessoal.

| Campo | Tipo | Para quê |
|-------|------|----------|
| `phase` | `"sending" \| "deleting" \| "deleted"` | o que o servidor permite |
| `startedAt` | Date | quando o admin confirmou |
| `cursor` | Date \| null | `createdAt` da última pessoa tratada |
| `sent`, `failed` | number | contadores que só sobem |
| `windowStartedAt`, `windowSent` | Date \| null, number | orçamento do lote |
| `leaseId`, `leaseUntil` | string \| null, Date \| null | uma execução por vez |
| `lastRunAt` | Date \| null | mostra que o agendador está vivo |
| `pausedBy` | `"quota" \| "provider" \| null` | por que a última execução parou antes |
| `deletedAt` | Date \| null | quando a lista foi apagada |

Os contadores ficam aqui porque a contagem em `waitlistEntry` cairia quando alguém que já recebeu o aviso saísse da
lista. `remaining` é calculado na leitura: total de inscritos menos os que têm `launchNotice.status` em `sent` ou
`failed`. `sending` conta como faltante.

#### 2.4 Consultas

| Consulta | Índice |
|----------|--------|
| `createdAt >= X`, ordenada por `createdAt` e id, com limite | automático, campo único |
| contagem de `launchNotice.status in ["sent", "failed"]` | automático, campo único |
| `job` com `type == "waitlistConfirmation"` | automático, campo único |

Nenhum índice composto novo. `firestoreIndexes.test.ts` varre os repositórios e confirma. `firestore.rules` não muda: a
negação padrão cobre a coleção nova. Como nenhum campo se chama `expires*At`, `firestoreRetention.test.ts` também não
pede política (o teste procura esse padrão, `:20-21`).

### 3. Contrato (`@repo/sdk`)

- `WaitlistSummaryDTO` ganha `launchNotice`. Não há rota separada de andamento: a seção já lê `GET /waitlist/summary`.
- `WaitlistEntryDTO` ganha `launchNotice`, para o CSV dizer quem já recebeu.
- `WaitlistActions` ganha `launchNoticePreview`, `sendLaunchNoticeTest`, `startLaunchNotice` e `deleteAll`.
- `AuditAction` ganha `WAITLIST_LAUNCH_NOTICE_START` e `WAITLIST_DELETE`; `AuditTargetType` ganha `WAITLIST`.

As mudanças são aditivas. Consumidores a acertar: os mocks de `apps/app/__tests__/waitlistSection.test.tsx`,
`AUDIT_ACTION_LEVEL` (`audit-level.ts:12`, `Record` sobre o enum inteiro) e os rótulos de auditoria em `auditTrail.ts` e
`account.ts`. O deploy segue a ordem normal, API antes do app.

### 4. API

| Rota | Guard | Resposta |
|------|-------|----------|
| `GET /waitlist/summary` (existe) | `requireAdminApi` | `200 { data: WaitlistSummaryDTO }` |
| `GET /waitlist/launch-notice/preview?locale=en` | `requireAdminApi` | `200 { data: { subject, html } }` |
| `POST /waitlist/launch-notice/test` | `requireAdminApi` | `200 { data: { sent: true } }` |
| `POST /waitlist/launch-notice` | `requireAdminApi` | `200 { data: { started: true } }` |
| `DELETE /waitlist` (mesmo arquivo do `POST` público) | `requireAdminApi` | `204` |
| `GET /cron/waitlist-launch-notice` | `CRON_SECRET` | `200 { data: resumo }` |

- **Ownership:** N/A. A lista é do produto.
- **Impersonação:** `requireAdminApi` já recusa escrita com `403 AUTH_REQUEST_IMPERSONATION_READ_ONLY`
  (`app/(guards)/admin.ts:65`, `impersonation-read-only.ts:19-31`). A pré-visualização é `GET` e continua aberta.
- **Rate limit:** `POST /waitlist/launch-notice/test` entra em `STRICT_RATE_LIMITED_PATHS` (`proxy.ts:108`), porque
  manda e-mail a cada chamada. Confirmar e apagar ficam no orçamento padrão. `/waitlist` só conta o `POST` na lista
  estrita (`proxy.ts:154`), então o `DELETE` cai no padrão sem mudança.
- **Auditoria:** confirmar e apagar geram evento `sensitive`, que não expira (`audit-level.ts:63-66`). O evento de
  remoção serve de registro da data que a ROPA pede. O teste e a pré-visualização não geram evento.

#### 4.1 O que garante "uma vez por pessoa"

Quatro barreiras, na ordem em que agem:

1. **Um envio por lista.** Confirmar cria o documento do envio numa transação. O segundo clique, ou o segundo admin,
   encontra `phase: "sending"` e recebe `409 WAITLIST_LAUNCH_NOTICE_STARTED`.
2. **Uma execução por vez.** A execução pega uma reserva de 5 minutos no documento do envio. O clique já grava a
   reserva, então um cron no mesmo minuto não entra. Cinco minutos é mais que os 60 s da função, o mesmo critério de
   `weekly-digest.repository.ts:5-8`.
3. **Reserva por pessoa, antes do envio.** Uma transação grava `status: "sending"` e o hash do token novo. Se o campo
   `launchNotice` já existe, a transação recusa.
4. **Chave de idempotência.** `waitlist-launch/<hash do token>`. Ela vale para a repetição imediata descrita abaixo,
   em que o conteúdo é idêntico porque o token ainda está na memória.

Resultado de cada envio:

| O provedor respondeu | O que acontece com a pessoa | A execução |
|----------------------|------------------------------|------------|
| aceito | `sent` | continua |
| `400` ou `422` | `failed`, motivo `refused` | continua; para depois de 3 recusas seguidas |
| `429` | reserva desfeita, continua faltando | para, `pausedBy: "quota"` |
| outro `4xx` (chave, domínio) | reserva desfeita, continua faltando | para, `pausedBy: "provider"` |
| `5xx` ou sem resposta | repete uma vez, na hora, com a mesma chave | segue a linha "aceito" se a repetição passar |
| a repetição também não foi aceita | `failed`, motivo `unconfirmed` | para, `pausedBy: "provider"` |
| endereço marcado pelo webhook | `failed`, motivo `undeliverable`, sem envio | continua |

Depois de um primeiro pedido sem resposta, só "aceito" resolve a dúvida. Um `409` ou `429` na repetição não prova que o
primeiro pedido se perdeu, então a pessoa fica como `unconfirmed`.

**A janela que sobra.** Se o processo morre depois de o provedor aceitar e antes de a API gravar, a pessoa fica em
`sending`. A execução seguinte encontra esse registro com a reserva vencida e grava `failed`, motivo `unconfirmed`, sem
mandar de novo. O erro é sempre para o lado de não repetir. No pior caso, alguém que não recebeu é contado como falho, e
alguém que recebeu também. Cada interrupção deixa no máximo uma pessoa nesse estado, porque os envios são um por vez.

**Por que não reaproveitar o token entre execuções.** Com um token derivado de um segredo, a mesma chave valeria no dia
seguinte. Só que a execução seguinte vem cerca de 24 horas depois, no limite do prazo registrado para a chave, e o
link de saída passaria a depender de um segredo do servidor.

#### 4.2 Orçamento

- **50 envios por lote** (`LAUNCH_NOTICE_SENDS_PER_WINDOW`), constante. É o valor do reengajamento, pelo mesmo motivo
  (`lifecycle-emails.ts:21-26`). Quem recebe o aviso e cria conta gera código de confirmação e boas-vindas, então a
  outra metade da cota tem uso no próprio dia.
- **Um lote a cada 16 horas, no mínimo.** O primeiro começa na confirmação e os seguintes no cron. Com 16 horas, um
  envio confirmado depois da meia-noite UTC não ganha um segundo lote às 14h do mesmo dia. Quem confirma entre 23h e
  0h UTC espera o cron de dois dias depois.
- **Pausa de 600 ms entre o início de um envio e o do seguinte.** 50 envios levam pelo menos 30 s. A execução para de
  começar envios aos 40 s, como `JOB_RUN_BUDGET_MS` (`policy.ts:13`), dentro de `maxDuration = 60`.
- **Prazo mostrado antes de confirmar:** `ceil(inscritos / 50)` dias, com "cerca de". Com 500 inscritos, 10 dias.
- Recusado e não confirmado contam no lote, porque podem ter gasto cota. `undeliverable` não conta.

**Risco aceito:** com o reengajamento ligado no mesmo fork, os dois tetos somam 100. Num produto que acabou de abrir
quase ninguém está inativo há 30 dias. Se a cota acabar, o `429` para o envio e ninguém é perdido.

Para listas grandes, o admin usa a exportação, ou o fork aumenta a constante e chama a rota mais vezes por dia. Só
aumentar a constante não basta: os 40 s limitam a cerca de 60 envios por execução.

#### 4.3 Quem entra, quem sai, quem já tem conta

- **Quem entra depois da confirmação recebe o aviso.** O formulário da landing só fecha com um deploy novo, e a pessoa
  consentiu em receber exatamente esse e-mail. O percurso é por `createdAt` crescente, então ela fica no fim. Não há
  data de corte: o envio conta como terminado quando não falta ninguém, e volta a faltar se alguém entrar.
- **Quem sai no meio** é apagado por `leaveByTokenHash` e não aparece na leitura. Se sai entre a leitura e a reserva, a
  reserva não encontra o documento e a execução segue. Se sai entre a reserva e a gravação do resultado, o contador do
  envio sobe do mesmo jeito.
- **Quem já criou conta** recebe. O consentimento foi dado para o aviso de abertura, e conferir o Auth custaria uma
  consulta por lote para evitar um e-mail correto.
- **Inscrição sem idioma válido, ou com idioma que o fork despublicou,** recebe no idioma padrão. O mapper já cobre o
  ausente (`waitlist-entry.mapper.ts:23-25`). O envio passa o idioma por `resolveLocale` e usa o mesmo valor nos dois links.
- **Confirmação atrasada.** Uma confirmação que a fila repete depois do aviso diria "avisamos quando abrir" a quem já
  foi avisado. `runWaitlistConfirmation` passa a responder `obsolete` quando `entry.launchNotice` existe.

O cursor relê 1 minuto para trás e pula quem já foi tratado. Assim, uma inscrição gravada por outra instância com o
relógio um pouco atrasado não fica para trás.

#### 4.4 Webhook de entrega

- **Antes de enviar,** a execução lê `readEmailDeliveryIssues` para a página e não envia a quem tem problema registrado,
  como o reengajamento (`lifecycle-email-delivery.ts:133-145`). Sem `RESEND_WEBHOOK_SECRET`, a função devolve vazio
  (`email-delivery-issues.ts:18-20`) e nada é pulado.
- **Depois de enviar,** um endereço que devolve o e-mail vira registro em `emailDeliveryIssue`, e o contador do aviso
  não muda. "Enviados" quer dizer aceitos pelo provedor, e a dica na tela diz isso.

#### 4.5 Apagar a lista

`DELETE /waitlist`, nesta ordem:

1. Recusa com `409 WAITLIST_LAUNCH_NOTICE_IN_PROGRESS` se o envio começou e ainda falta alguém, ou se há uma execução
   com reserva viva.
2. Transação que grava `phase: "deleting"`. A partir daqui o cron não envia.
3. Evento de auditoria.
4. Apaga `waitlistEntry` em lotes de 500 (`purgeAll`, `base.repository.ts:606-624`, até 50 mil documentos).
5. Apaga os jobs de confirmação de qualquer estado, para não sobrar o hash do e-mail em `job.subjectId`.
6. Grava `phase: "deleted"` e `deletedAt`. Os contadores ficam.

Se a remoção não termina, a rota responde `503 WAITLIST_DELETE_INCOMPLETE` e a fase continua `deleting`. A tela mostra
quantos restam e o botão repete a operação. Se a função é encerrada no meio, a tela volta ao mesmo estado. Por isso
`waitlist/route.ts` passa a exportar `maxDuration = 60`, como as rotas de cron.

- **Sem envio nenhum,** apagar também é permitido, com um texto que diz que ninguém foi avisado. É o caminho de quem
  exportou para outra ferramenta ou desistiu do produto; hoje ele depende do terminal.
- **Depois de apagar,** novas inscrições formam outra lista, e o admin pode confirmar um envio novo. Sem isso, quem
  testasse com um inscrito em produção ficaria sem a função para sempre.
- **Formulário ainda aberto.** A tela avisa que a landing continua aceitando inscrições e que a variável precisa ser
  desligada. Isso também destrava a remoção: com a landing aberta, cada inscrição nova volta a contar como "falta" até o
  próximo lote, e a API recusa apagar nesse intervalo. O texto pede para fechar a landing antes de apagar.
- **Envio que não consegue terminar** (Resend desligada no meio, por exemplo). O painel não apaga enquanto falta
  alguém. O comando `firebase firestore:delete` continua no `FORKING.md` como saída.

**Efeito em outros números.** Apagar a lista zera a coluna da lista em "Origem dos cadastros"
(`users/signup-origins/route.ts:25`) e a contagem do resumo semanal (`weekly-digest-delivery.ts:68-83`), inclusive a da
semana anterior. Com a variável desligada, o resumo nem mostra a linha. O funil de cobrança não lê a lista. O diálogo
avisa e o `FORKING.md` registra.

#### 4.6 Modo degradado

| Falta | Painel | API |
|-------|--------|-----|
| Resend | botão de envio desabilitado, com o motivo; pré-visualização funciona | `503 EMAIL_NOT_CONFIGURED` no teste e na confirmação |
| `NEXT_PUBLIC_WEB_URL` ou `NEXT_PUBLIC_APP_URL` | idem; pré-visualização indisponível | `503 WAITLIST_LAUNCH_NOTICE_UNAVAILABLE` |
| `CRON_SECRET` | envio desabilitado; teste e pré-visualização funcionam | `503 WAITLIST_LAUNCH_NOTICE_UNAVAILABLE` na confirmação; cron responde `503 CRON_NOT_CONFIGURED` |

Exportar e apagar não dependem de nenhuma das quatro. Se uma delas some com o envio em andamento, o painel mostra o
mesmo motivo junto dos contadores.

**URL de criar conta:** `${NEXT_PUBLIC_APP_URL}/${locale}/sign-up`. Serve para os dois arranjos: no `single` a variável
já é o domínio público (`apps/api/.env.example:157-159`) e `sign-up` é caminho do painel (`app-layout.ts:55`).
`commonHomeSuffix` não entra, porque só vale para a home.

#### 4.7 Cron

Rota própria, às 14h UTC, depois das quatro que existem (10h a 13h). O limite do Hobby é de 100 por projeto. Dentro de
`/cron/jobs`, o aviso teria só os 20 s que sobram dos 60.

Sem `CRON_SECRET` a rota responde `503`, como `/cron/jobs` e `/cron/reengagement`. Com o segredo e sem envio em
andamento, responde `200 { data: { active: false } }` depois de ler um documento.

### 5. Front-end

**Direção.** O painel é superfície de operação (`docs/DESIGN.md` §2): variação 3, movimento 3, densidade 6. O fluxo cabe
na `WaitlistSection`, com dois diálogos. Uma página nova traria rota, item de menu e um segundo lugar para os mesmos
números, por uma ação que acontece uma vez na vida do produto.

- **Elemento que vence:** antes do envio, o botão primário "Enviar aviso". Durante e depois, a faixa de três números.
- **Movimento:** só o que `AlertDialog` e `Button` já fazem. Os números trocam sem animação.
- **Toast:** `useAlert()`. **Biblioteca nova:** nenhuma.
- **Skills:** as escolhas vêm de `docs/DESIGN.md`. `brainstorming`, `frontend-design`, `ui-ux-pro-max`,
  `design-taste-frontend-v1` e `find-animation-opportunities` não foram carregadas nesta etapa. ThinkUI e Uizze não
  foram consultados.

**Componentes novos** (o `/develop` passa pela `hallmark`, escopo de componente):

| Arquivo | O que é |
|---------|---------|
| `LaunchNoticeStatus.tsx` | faixa de enviados, faltam e falharam, com a linha de situação |
| `SendLaunchNoticeDialog.tsx` | idioma, assunto, pré-visualização, teste, prazo e confirmação |
| `DeleteWaitlistDialog.tsx` | confirmação destrutiva |

O `/test` audita `/admin` com `/impeccable audit`.

**Estados da seção**

| Estado | Condição | O que aparece |
|--------|----------|---------------|
| Carregando | consulta em curso | esqueleto do `MetricStrip`, como hoje |
| Erro | consulta falhou | `LoadErrorState` com tentar de novo, como hoje |
| Escondida | lista fechada e vazia | nada, como hoje (`WaitlistSection.tsx:29-31`) |
| Vazia | lista aberta, total 0 | contadores em zero; enviar, exportar e apagar desabilitados |
| Sem configuração | `missing` não vazio | enviar desabilitado e uma frase por item que falta |
| Pronta | `status: "idle"`, total > 0 | "Enviar aviso" (primário), "Exportar CSV", "Apagar lista" |
| Enviando | `status: "sending"` | três números, data da última execução e prazo; sem "Apagar lista" |
| Parado | `sending` com `pausedBy` | a linha acima com o motivo: cota do provedor ou recusa |
| Concluído | `status: "done"`, falhos 0 | três números e o lembrete "Apague a lista" com o botão |
| Concluído com falhas | `done`, falhos > 0 | idem, com a frase que aponta a coluna "Aviso" do CSV |
| Remoção pela metade | `status: "deleting"` | quantos restam e "Apagar lista" para repetir |
| Lista apagada | `status: "deleted"`, lista aberta | data da remoção e o aviso de desligar a variável |

`toLaunchNoticeDTO` decide o `status` nesta ordem:

| Documento do envio | Inscritos | `status` |
|--------------------|-----------|----------|
| não existe | qualquer | `idle` |
| `phase: "deleting"` | qualquer | `deleting` |
| `phase: "deleted"` | 0 | `deleted` |
| `phase: "deleted"` | mais de 0 | `idle`, com contadores zerados (é outra lista) |
| `phase: "sending"` | falta alguém, ou há reserva viva | `sending` |
| `phase: "sending"` | não falta ninguém | `done` |

**Pré-visualização.** A API devolve o HTML dentro do JSON e a tela usa `<iframe sandbox="" srcDoc={html} title="…">`.

- O HTML sai do mesmo template e da mesma marca que o envio usa, no servidor que envia.
- `sandbox=""` desliga script, formulário, popup e acesso à sessão do painel.
- Botão e link do React Email saem com `target="_blank"`; sem permissão de popup, o clique não leva a lugar nenhum.
  Quem quer conferir os links usa o teste.
- O `srcDoc` herda a CSP da página, que já aceita estilo inline e a origem do logo da marca (`apps/app/proxy.ts:65-71`).
  A leitura do padrão diz que `frame-src` não se aplica a `srcdoc`, porque não há requisição. Isso não foi medido: é o
  primeiro item que o `/develop` confere no smoke, com `frame-src 'none'`. Se o navegador bloquear, a alternativa é
  acrescentar `blob:` só nesse app.

**Teste.** Vai para o e-mail da conta do admin (`ctx.user.email`), que não escolhe o destino. O link de saída leva um
token que não foi gravado: a página abre, o clique responde "Você saiu da lista", como para qualquer token desconhecido
(`waitlist/leave/route.ts:8-12`), e nada é apagado, mesmo que o admin esteja na lista. O conteúdo é igual ao do envio,
sem marca de teste no assunto.

**Dados.** Mesma `queryKeys.waitlist.summary()`. Enquanto `running` for verdadeiro, a consulta repete a cada 5 s; fora
disso, não repete. As três mutações invalidam `queryKeys.waitlist.all` ao terminar, inclusive na recusa, e usam trava
com `useRef` contra duplo clique, como `useWaitlistExport.tsx:21`.

**Idiomas da pré-visualização:** os publicados (`getPublishedLocales()`). Com um só, o seletor não aparece.

### 6. Autorização e segurança

- Toda rota nova de negócio passa por `requireAdminApi`. A de cron compara o segredo com `isCronAuthorized`.
- Nenhum e-mail, token ou id de inscrito vai para log, auditoria ou documento do envio.
- O resumo da execução no log só tem contadores.
- O CSV passa por `buildCsv`, que já neutraliza fórmula.

### 7. Testes

| Teste | Nível | O que prova |
|-------|-------|-------------|
| `packages/email/__tests__/templates`, `previews`, `emailCopy` (estender) | unitário | template nos três idiomas, com os dois links |
| `packages/email/__tests__/sendEmail.test.ts` (estender) | unitário | `status` 429, 422, 500 e `null`; nada de mensagem do provedor no retorno nem no log |
| `packages/email/__tests__/renderEmail.test.ts` | unitário | assunto e HTML sem credencial da Resend |
| `apps/api/__tests__/launchNoticePolicy.test.ts` | unitário | cada linha da tabela de resultados, orçamento de 16 h, prazo, `missing`, cada linha da tabela de `status` |
| `apps/api/__tests__/launchNoticeRun.test.ts` | unitário, repositórios e `sendEmail` simulados | pula tratados, fecha `sending` vencido sem enviar, para no `429`, para no limite de 50 e no de 40 s, repete uma vez com a mesma chave, pula endereço com problema, solta a reserva quando algo lança |
| `apps/api/__tests__/launchNoticeRoutes.test.ts` | rota, repositório simulado | sem credencial, comum, admin, personificando; cada `error.code`; auditoria uma vez; teste só para o próprio admin |
| `apps/api/__tests__/cronLaunchNoticeRoute.test.ts` | rota | 503, 401, 200 inativo, 200 com resumo |
| `waitlistAdminRoutes`, `waitlistConfirmation`, `proxyWaitlistBudget`, `auditLevel` (estender) | rota/unitário | resumo, coluna nova, confirmação obsoleta, orçamento do teste de envio |
| `apps/api/__tests__/launchNotice.emulator.test.ts` | emulador | duas confirmações e duas execuções simultâneas têm um vencedor; a reserva por pessoa não repete; a remoção esvazia as duas coleções. O unitário não prova transação concorrente nem a leitura do `createdAt` gravado |
| `apps/app/__tests__/waitlistSection.test.tsx` (estender) | componente | os estados da tabela acima, duplo clique, `iframe` com `sandbox` vazio |

### 8. O que o `/test` vai percorrer

Ambiente: `pnpm emulators`, API com `CRON_SECRET` gerado na hora, `RESEND_FROM` e `RESEND_TOKEN` fictícios (`re_...`),
`RESEND_BASE_URL` num servidor local que grava os pedidos e troca a resposta sob comando, e inscritos `@example.com`.
É o roteiro já usado no resumo semanal (`docs/features/admin-weekly-digest/test/criterios-aceite.md:82`).

| Fluxo ou estado | Como produzir |
|-----------------|---------------|
| Pré-visualizar nos 3 idiomas e mandar teste | `/admin` → "Enviar aviso"; conferir o pedido no servidor falso e abrir os dois links |
| Enviar para inscritos em pt-br, en e es | três inscrições pela landing; confirmar; ver os três pedidos |
| Enviando, com sobra | 60 inscritos no emulador; confirmar; 50 pedidos e 10 faltando |
| Continuar no dia seguinte | recuar `windowStartedAt` 17 h no emulador e chamar o cron por `curl` |
| Parado por cota | servidor falso responde `429` no 5º pedido |
| Parado por recusa | servidor falso responde `403` |
| Falha de endereço | servidor falso responde `422` para um endereço |
| Interrupção no meio | servidor falso segura a resposta; encerrar a API; recuar `leaseUntil`; chamar o cron; conferir que não há segundo pedido para a pessoa |
| Duplo clique e dois admins | dois `POST` simultâneos por `curl` |
| Sair pelos dois links | um inscrito usa o link da confirmação, outro o do aviso |
| Apagar | com envio concluído, sem envio e durante o envio (`409`); conferir as coleções `waitlistEntry` e `job` |
| Sem configuração | subir a API sem `CRON_SECRET`, depois sem Resend, depois sem as URLs |
| Personificando | admin personifica um usuário; `POST` e `DELETE` por `curl` com os cabeçalhos da personificação |

Combinações de risco: claro, escuro, 390 px e 1440 px nos três idiomas, com atenção ao diálogo com `iframe` no celular e
aos três números no `MetricStrip`. Console sem violação de CSP ao abrir a pré-visualização.

**Não dá para observar sem infraestrutura externa:** entrega numa caixa real, `429` de verdade da Resend, disparo pela
Vercel e a aparência em cada cliente de e-mail.

### 9. Critérios de aceite

# Critérios de Aceite (Checklist)

- [ ] **Pré-visualização igual ao e-mail enviado**
  O diálogo mostra assunto e corpo no idioma escolhido, com a marca do fork. O HTML é o mesmo que sai no pedido ao
  provedor, exceto o token do link de saída. Com um idioma publicado, o seletor não aparece. Idioma inválido na URL da
  API responde `400 VALIDATION_FAILED`. Clicar num link da pré-visualização não sai da tela.

- [ ] **Teste só para quem pediu**
  "Enviar teste para mim" manda um e-mail ao endereço da conta do admin, no idioma escolhido, e mostra um toast. Corpo
  com outro endereço é ignorado. O link de saída do teste abre a tela de sucesso e não apaga ninguém, nem o próprio
  admin inscrito. Recusa do provedor responde `503 EMAIL_SEND_FAILED`.

- [ ] **Cada inscrito recebe uma vez, no próprio idioma**
  Com inscritos em pt-br, en e es, cada um gera um pedido ao provedor no seu idioma, com o link de criar conta e o de
  sair. Inscrição sem idioma válido ou com idioma despublicado sai no idioma padrão, e os dois links usam esse idioma.

- [ ] **Confirmar duas vezes não envia duas vezes**
  Duplo clique gera uma requisição. Dois pedidos simultâneos de admins diferentes resultam em um envio; o outro recebe
  `409 WAITLIST_LAUNCH_NOTICE_STARTED` e a tela se atualiza. Chamar o cron durante a primeira execução não envia nada.

- [ ] **Interromper e retomar não repete ninguém**
  Com a API encerrada depois de o provedor aceitar um pedido e antes da gravação, a execução seguinte não manda outro
  para a mesma pessoa. Ela aparece em "Falharam", e o CSV mostra `unconfirmed` na coluna "Aviso". As demais recebem.

- [ ] **Lote de 50 e continuação**
  Com 60 inscritos, a confirmação envia 50 e deixa 10 faltando. Um cron antes de 16 horas não envia. Depois disso, envia
  os 10. O diálogo estima "cerca de 2 dias" antes de confirmar.

- [ ] **Cota estourada não perde ninguém**
  Com `429` no 5º pedido, 4 ficam como enviados, nenhum como falho e o resto continua faltando. A tela diz que o
  provedor atingiu o limite. A execução seguinte começa pelo 5º.

- [ ] **Configuração recusada não queima a lista**
  Com `403` do provedor, a execução para no primeiro pedido, sem falhos, e a tela diz que o provedor recusou o envio.
  Com `422` em todos os pedidos, para depois de 3.

- [ ] **Contadores corretos**
  Enviados, faltam e falharam somam o total de inscritos enquanto ninguém sai. Quando sai alguém que já recebeu,
  "Enviados" não diminui. Endereço marcado pelo webhook conta em "Falharam" sem gerar pedido ao provedor.

- [ ] **Quem sai não recebe**
  Quem saiu antes do envio não gera pedido. Quem sai no meio é pulado sem interromper os outros. Os links do e-mail de
  confirmação, do aviso e de inscrições antigas com `tokenHash` funcionam.

- [ ] **Quem entra depois recebe**
  Uma inscrição feita com o envio em andamento entra em "Faltam" e recebe na execução seguinte. Se o envio já tinha
  terminado, a tela volta para "Enviando" com 1 faltando.

- [ ] **Apagar a lista**
  Com o envio concluído, o diálogo diz quantos registros serão apagados e que não há volta. Ao confirmar, `204`, total
  zero, coleção `waitlistEntry` vazia e nenhum job de confirmação. O evento aparece em `/admin/audit`. Cancelar não
  apaga. Repetir o pedido com a lista vazia responde `204`.

- [ ] **Apagar durante o envio é recusado no servidor**
  Com alguém faltando, `DELETE /waitlist` responde `409 WAITLIST_LAUNCH_NOTICE_IN_PROGRESS` e nada é apagado, mesmo por
  `curl`. O botão não aparece nesse estado.

- [ ] **Apagar sem ter enviado**
  Com a lista cheia e nenhum envio, o diálogo diz que ninguém recebeu o aviso. Depois da remoção, uma inscrição nova
  devolve a tela ao estado "Pronta", e um novo envio é aceito.

- [ ] **Remoção interrompida**
  Se a remoção não termina, a API responde `503 WAITLIST_DELETE_INCOMPLETE`, a tela mostra quantos restam e o botão
  conclui. O cron não envia para os que sobraram.

- [ ] **Autorização**
  Sem credencial, `401 AUTH_INVALID_TOKEN`. Usuário comum, `403 ADMIN_FORBIDDEN`. Admin personificando, `403
  AUTH_REQUEST_IMPERSONATION_READ_ONLY` nas escritas. `POST /waitlist` continua público. Cron sem segredo no cabeçalho,
  `401 CRON_UNAUTHORIZED`.

- [ ] **Modo degradado**
  Sem Resend, sem uma das URLs ou sem `CRON_SECRET`, a API sobe, a tela diz o que falta e cada rota responde `503` com o
  código da tabela 4.6. Nenhum caminho responde `500`. Exportar e apagar continuam funcionando.

- [ ] **Exportação**
  O CSV baixa antes, durante e depois do envio, com a coluna "Aviso" vazia, `sent`, `failed` ou `unconfirmed`. Com a
  lista vazia, o botão fica desabilitado.

- [ ] **Idiomas, tema e celular**
  Textos, toasts e os códigos novos aparecem traduzidos em pt-br, en e es. Nos dois temas e em 390 px, o diálogo rola
  por inteiro, os botões ficam alcançáveis e a página não ganha rolagem horizontal.

---

## Etapa 2: Blueprint técnico

### 10.1 SDK

`packages/sdk/src/types/waitlist/waitlist.ts`

```ts
export type WaitlistLaunchNoticeRequirement =
    | "email"
    | "webUrl"
    | "appUrl"
    | "scheduler";

export type WaitlistLaunchNoticeDTO = {
    status: "idle" | "sending" | "done" | "deleting" | "deleted";
    /** A batch is going out right now. */
    running: boolean;
    /** What the API needs before it can send. Empty when it is ready. */
    missing: WaitlistLaunchNoticeRequirement[];
    /** Accepted by the provider. Never goes down when someone leaves the list. */
    sent: number;
    failed: number;
    remaining: number;
    estimatedDays: number;
    pausedBy: "quota" | "provider" | null;
    lastRunAt: string | null;
    deletedAt: string | null;
};

export type WaitlistLaunchNoticePreviewDTO = { subject: string; html: string };
export type WaitlistLaunchNoticeLocaleRequest = { locale: string };

// WaitlistSummaryDTO += launchNotice: WaitlistLaunchNoticeDTO
// WaitlistEntryDTO   += launchNotice: "sent" | "failed" | "unconfirmed" | null
```

`packages/sdk/src/actions/waitlist/action.ts`

```ts
launchNoticePreview(locale: string): Promise<WaitlistLaunchNoticePreviewDTO>; // GET    /waitlist/launch-notice/preview
sendLaunchNoticeTest(body: WaitlistLaunchNoticeLocaleRequest): Promise<void>;  // POST   /waitlist/launch-notice/test
startLaunchNotice(): Promise<void>;                                           // POST   /waitlist/launch-notice
deleteAll(): Promise<void>;                                                   // DELETE /waitlist
```

`packages/sdk/src/types/audit/audit.ts`

```ts
WAITLIST_LAUNCH_NOTICE_START = "waitlist.launchNotice.start",
WAITLIST_DELETE = "waitlist.delete",
// AuditTargetType
WAITLIST = "waitlist",
```

### 10.2 `packages/email`

```ts
// index.ts
export type SendResult =
    | { sent: true; id: string | null }
    | {
          sent: false;
          reason: SendFailureReason;
          /** HTTP status of the refusal. `null` when the provider did not answer. */
          status?: number | null;
      };

// só nos dois ramos de "provider-error": `status: error.statusCode ?? null` e `status: null` no catch

export const renderEmail = async <TData>({ template, data, locale }: {
    template: EmailTemplate<TData>; data: TData; locale: Locale;
}): Promise<{ subject: string; html: string }> => ({
    subject: template.subject(emailCopy(locale), data),
    html: await render(template.render({ locale, data })), // render de @react-email/components
});
```

`reason` não muda, então `SEND_FAILURES` (`jobs/policy.ts:86`) e as rotas que leem o motivo ficam como estão.

`templates/waitlist-launch.tsx`, com `WaitlistLaunchData = { signUpUrl: string; leaveUrl: string }`. A estrutura é a do
`reengagement.tsx`: `ActionButton` para criar conta e `Link` no fim para sair. Acrescentar `previews/waitlist-launch.en.tsx`,
`.es.tsx` e `waitlistLaunchPreviewData`.

### 10.3 API: arquivos

```
apps/api/(shared)/lib/launch-notice.ts                            constantes e funções puras
apps/api/(shared)/lib/launch-notice-delivery.ts                   e-mail, execução do lote
apps/api/(shared)/repositories/waitlist-launch-notice.repository.ts
apps/api/(shared)/repositories/waitlist-entry.repository.ts       + leitura por cursor, reserva, resultado, remoção
apps/api/(shared)/repositories/job.repository.ts                  + purgeByType
apps/api/(shared)/mappers/waitlist-entry.mapper.ts                + launchNotice
apps/api/(shared)/validation/waitlist.schema.ts                   + parseLaunchNoticeLocale (idiomas publicados)
apps/api/(shared)/lib/waitlist-confirmation.ts                    obsoleto quando entry.launchNotice existe
apps/api/app/(routes)/waitlist/route.ts                           + DELETE
apps/api/app/(routes)/waitlist/summary/route.ts                   + launchNotice
apps/api/app/(routes)/waitlist/launch-notice/route.ts             POST
apps/api/app/(routes)/waitlist/launch-notice/preview/route.ts     GET
apps/api/app/(routes)/waitlist/launch-notice/test/route.ts        POST
apps/api/app/(routes)/cron/waitlist-launch-notice/route.ts        GET
apps/api/proxy.ts · apps/api/vercel.json · (shared)/lib/audit-level.ts
```

`launch-notice.ts`

```ts
export const LAUNCH_NOTICE_SENDS_PER_WINDOW = 50;
export const LAUNCH_NOTICE_WINDOW_HOURS = 16;
export const LAUNCH_NOTICE_LEASE_MINUTES = 5;
export const LAUNCH_NOTICE_RUN_BUDGET_MS = 40_000;
export const LAUNCH_NOTICE_PACE_MS = 600;
export const LAUNCH_NOTICE_MAX_REFUSALS = 3;
export const LAUNCH_NOTICE_CURSOR_OVERLAP_MS = 60_000;

export type SendVerdict =
    | { kind: "sent" }
    | { kind: "failed"; reason: "refused" | "unconfirmed"; pause: "provider" | null }
    | { kind: "release"; pause: "quota" | "provider" };

export const didNotAnswer = (result: SendResult): boolean => /* provider-error com status null ou >= 500 */;
export function verdictOf(result: SendResult, repeated: boolean): SendVerdict;
export function missingRequirements(): WaitlistLaunchNoticeRequirement[];
export function toLaunchNoticeDTO(record, counts, now): WaitlistLaunchNoticeDTO;
```

`waitlist-launch-notice.repository.ts`

| Método | O que faz |
|--------|-----------|
| `find()` | lê `current` |
| `start(now)` | transação: recusa se `phase` é `sending` ou `deleting`; grava o documento inteiro, zerado, já com a reserva; devolve `{ leaseId, … }` ou `null` |
| `acquire(now)` | transação: exige `phase: "sending"` e reserva livre; abre lote novo se passaram 16 h; devolve `null` quando não há o que fazer |
| `settle({ entryId, leaseId, result, cursor, now })` | transação: atualiza a inscrição se ela ainda existe, soma `sent` ou `failed`, soma `windowSent` e avança `cursor` |
| `release(leaseId, pausedBy, now)` | solta a reserva se ainda é a dona; grava `lastRunAt` e `pausedBy` |
| `startDeletion(now)` | transação: recusa com reserva viva; grava `phase: "deleting"` (cria o documento se não existe) |
| `finishDeletion(now)` | `phase: "deleted"`, `deletedAt`, `cursor: null` |

Em `waitlistEntryRepository`: `listForLaunchNotice({ from, after, limit })`, `claimLaunchNotice(id, tokenHash, now)`
(`"claimed" | "handled" | "gone"`), `releaseLaunchNotice(id, tokenHash)` (apaga o campo e tira o hash),
`countLaunchNoticeHandled()` e `purgeEntries()`.

Execução do lote (esqueleto):

```ts
export async function runLaunchNotice(run: LaunchNoticeRun): Promise<LaunchNoticeRunSummary> {
    const startedAt = Date.now();
    const summary = { sent: 0, failed: 0 };
    let pausedBy: "quota" | "provider" | null = null;
    try {
        pausedBy = await walk(run, summary, () =>
            Date.now() - startedAt < LAUNCH_NOTICE_RUN_BUDGET_MS
        );
    } finally {
        await waitlistLaunchNoticeRepository
            .release(run.leaseId, pausedBy, new Date())
            .catch(() => logEvent("email", "launch-notice-release-failed"));
    }
    return { ...summary, pausedBy };
}

// walk, por página de inscritos a partir de cursor - overlap:
//   sent | failed            → pula
//   sending (reserva morta)  → settle failed/unconfirmed, sem enviar
//   endereço com problema    → settle failed/undeliverable, sem enviar
//   resto                    → deliver(), respeitando pausa, lote e tempo

async function deliver(entry, now): Promise<SendVerdict | "gone"> {
    const token = generateWaitlistToken();
    const tokenHash = hashWaitlistToken(token);
    const claim = await waitlistEntryRepository.claimLaunchNotice(entry.id, tokenHash, now);
    if (claim !== "claimed") return "gone";

    const message = launchNoticeMessage(entry, token); // idempotencyKey: `waitlist-launch/${tokenHash}`
    const first = await sendEmail(message);
    const verdict = didNotAnswer(first)
        ? verdictOf(await sendEmail(message), true)
        : verdictOf(first, false);
    // release → releaseLaunchNotice; sent | failed → settle
    return verdict;
}
```

Se a gravação do resultado falhar, a execução para e a pessoa fica em `sending`; a seguinte a fecha como `unconfirmed`.

Confirmação:

```ts
export const maxDuration = 60;

export const POST = requireAdminApi(async (req, ctx) => {
    if (!isEmailEnabled()) return refuse("EMAIL_NOT_CONFIGURED", HTTP_STATUS.SERVICE_UNAVAILABLE);
    if (missingRequirements().length > 0)
        return refuse("WAITLIST_LAUNCH_NOTICE_UNAVAILABLE", HTTP_STATUS.SERVICE_UNAVAILABLE);
    const { total } = await waitlistEntryRepository.summary();
    if (total === 0) return refuse("WAITLIST_EMPTY", HTTP_STATUS.CONFLICT);

    const run = await waitlistLaunchNoticeRepository.start(new Date());
    if (!run) return refuse("WAITLIST_LAUNCH_NOTICE_STARTED", HTTP_STATUS.CONFLICT);

    await recordAuditEvent({ /* WAITLIST_LAUNCH_NOTICE_START, target WAITLIST, targetUserId null, targetLabel null */ });
    after(() => runLaunchNotice(run));
    return Response.json({ data: { started: true } });
});
```

Se o processo morrer antes do `after`, a reserva vence em 5 minutos e o cron começa o envio.

### 10.4 Erros

| `error.code` | Status | pt-br | en | es |
|--------------|--------|-------|----|----|
| `WAITLIST_EMPTY` | 409 | Não há ninguém na lista de espera. | There is no one on the waitlist. | No hay nadie en la lista de espera. |
| `WAITLIST_LAUNCH_NOTICE_STARTED` | 409 | O envio do aviso já começou. | The launch notice is already being sent. | El envío del aviso ya comenzó. |
| `WAITLIST_LAUNCH_NOTICE_UNAVAILABLE` | 503 | O envio do aviso não está configurado neste ambiente. | The launch notice is not configured in this environment. | El envío del aviso no está configurado en este entorno. |
| `WAITLIST_LAUNCH_NOTICE_IN_PROGRESS` | 409 | O aviso ainda está sendo enviado. Espere terminar para apagar a lista. | The notice is still being sent. Wait until it finishes to delete the list. | El aviso todavía se está enviando. Espera a que termine para borrar la lista. |
| `WAITLIST_DELETE_INCOMPLETE` | 503 | Parte da lista não foi apagada. Tente de novo. | Part of the list was not deleted. Try again. | Parte de la lista no se borró. Inténtalo de nuevo. |

Reaproveitados: `EMAIL_NOT_CONFIGURED`, `EMAIL_SEND_FAILED`, `VALIDATION_FAILED`, `CRON_NOT_CONFIGURED`,
`CRON_UNAUTHORIZED`, `ADMIN_FORBIDDEN`, `AUTH_REQUEST_IMPERSONATION_READ_ONLY`.

### 10.5 Exemplo de resposta

```json
{
  "data": {
    "enabled": true,
    "total": 120,
    "last7Days": 14,
    "launchNotice": {
      "status": "sending",
      "running": false,
      "missing": [],
      "sent": 49,
      "failed": 1,
      "remaining": 70,
      "estimatedDays": 2,
      "pausedBy": null,
      "lastRunAt": "2027-01-10T14:00:41.000Z",
      "deletedAt": null
    }
  }
}
```

### 10.6 App

```
(pages)/(components)/WaitlistSection.tsx             botões, LaunchNoticeStatus e diálogos
(pages)/(components)/LaunchNoticeStatus.tsx          novo
(pages)/(components)/SendLaunchNoticeDialog.tsx      novo
(pages)/(components)/DeleteWaitlistDialog.tsx        novo
(pages)/(hooks)/useLaunchNotice.tsx                  novo: start, sendTest, deleteAll
(pages)/(hooks)/useLaunchNoticePreview.tsx           novo: consulta por idioma, só com o diálogo aberto
(pages)/(hooks)/useWaitlistSummary.tsx               refetchInterval de 5 s enquanto running
(pages)/(hooks)/useWaitlistExport.tsx                coluna "Aviso"
shared/lib/queryKeys.ts                              waitlist.launchNoticePreview(locale)
```

- Diálogos com `AlertDialog`, o único diálogo que `apps/app` usa. O de envio vai a `sm:max-w-2xl`, com
  `max-h-[calc(100dvh-2rem)]` e rolagem; o `iframe` tem altura fixa e fundo branco nos dois temas.
- O de envio tem os quatro estados: esqueleto no lugar do `iframe`, `LoadErrorState` com tentar de novo, conteúdo, e
  envio pendente com o botão travado.
- O botão que confirma só habilita com a pré-visualização carregada. O rótulo leva o número de inscritos.
- `MetricStrip` com três itens já empilha no celular (`LAYOUT_BY_COUNT[3]`).

### 10.7 Textos

E-mail (`packages.email.waitlistLaunch`):

| Chave | pt-br | en | es |
|-------|-------|----|----|
| `subject` | {brand} abriu | {brand} is open | {brand} ya abrió |
| `preview` | Já dá para criar sua conta | You can create your account now | Ya puedes crear tu cuenta |
| `title` | {brand} abriu | {brand} is open | {brand} ya abrió |
| `body` | Você pediu para saber quando {brand} abrisse. Já dá para criar sua conta. | You asked to know when {brand} opened. You can create your account now. | Pediste saber cuándo abriría {brand}. Ya puedes crear tu cuenta. |
| `cta` | Criar conta | Create account | Crear cuenta |
| `leaveNote` | Este é o único aviso que mandamos para a lista. | This is the only notice we send to the list. | Este es el único aviso que enviamos a la lista. |
| `leaveLink` | Sair da lista e apagar meu e-mail | Leave the list and delete my email | Salir de la lista y borrar mi correo |
| `footerNote` | Você recebeu este e-mail porque entrou na lista de espera de {brand}. | You received this email because you joined the {brand} waitlist. | Recibiste este correo porque te uniste a la lista de espera de {brand}. |

Painel (`apps.app.pages.admin.home.waitlist`), mesma estrutura nos três idiomas:

```
description                     "Quem pediu o aviso de lançamento na landing. Envie o aviso por aqui ou exporte a lista."
export.columns.launchNotice     "Aviso"
launchNotice
  send                          "Enviar aviso"
  missing.{email,webUrl,appUrl,scheduler}
  metrics.{sent,remaining,failed}.{label,hint}
    sent      "Enviados"        "Aceitos pelo provedor de e-mail."
    remaining "Faltam"          "Recebem nos próximos envios. Inclui quem entrou depois."
    failed    "Falharam"        "Endereço recusado ou envio sem confirmação. Não repetimos."
  situation.{running,waiting,quota,provider,done,doneWithFailures,deleting,deleted}
  lastRun                       "Último envio: {date}"
  estimate.{one,other}          "Cerca de {days} dias para terminar"
  dialog.{title,description,language,subject,frameTitle,test,testSent,lateSignups,confirm,cancel,started}
delete
  button                        "Apagar lista"
  dialog.{title,description,notSent,stillOpen,metricsNote,confirm,cancel}
  deleted                       "A lista foi apagada."
```

Auditoria: `waitlist.launchNotice.start` e `waitlist.delete` em `auditTrail.ts` (`actionLabels`) e na versão em segunda
pessoa de `pages/common/account.ts`.

### 10.8 Ordem de commits

1. `feat(sdk): add waitlist launch notice contract`
2. `feat(email): report the provider status and render templates to html`
3. `feat(email): add waitlist launch template` (com os textos do e-mail, sem os quais o pacote não compila)
4. `feat(api): store the launch notice state` (repositórios, mapper, teste no emulador)
5. `feat(api): send the launch notice in batches` (política, execução, rota de cron, `vercel.json`)
6. `feat(api): add admin routes for the launch notice` (pré-visualização, teste, confirmação, auditoria, proxy)
7. `feat(api): delete the waitlist from the admin`
8. `feat(internationalization): add launch notice copy and api errors`
9. `feat(app): follow the launch notice in the waitlist section`
10. `feat(app): preview, send and delete from the waitlist section`
11. `docs: describe the launch notice`
12. `docs(features): waitlist-launch-announcement`

O texto do painel vem antes do app porque o dicionário é tipado. Se o typecheck do SDK exigir, o nível de auditoria e os
rótulos entram junto do commit 1.

### 10.9 Documentação no `/develop`

| Arquivo | Mudança |
|---------|---------|
| `docs/FORKING.md` | passo 5 de "Ligar a lista de espera" passa a citar o painel e o prazo; o comando fica como saída para envio que não termina. Nota em "Ligar o resumo semanal" sobre a contagem depois da remoção. Aviso de que, com `REENGAGEMENT_EMAILS_ENABLED` ligado, os dois envios somam até 100 por dia, a cota grátis inteira: desligue o reengajamento até o aviso terminar. `CRON_SECRET` (`:966`) ganha a rota nova |
| `docs/PRE-PRODUCTION.md` | item 22: pré-requisitos, `curl` do cron e o que nunca rodou num ambiente real. A frase do item 23 que conta os crons (`:1226-1227`) |
| `docs/ROPA.md` | registro 13: compartilhamento, retenção pelo painel, data da remoção na auditoria, campo novo e coleção `waitlistLaunchNotice` |
| `docs/SECURITY.md` | contagem das rotas sem guard e das protegidas (`:23`, `:44`), linha do cron e a lista estrita, que vai a 38 (`:286`) |
| `apps/api/.env.example` | comentário de `NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED` e de `CRON_SECRET` |
| `apps/api/env.ts` | comentário de `CRON_SECRET` (`:76-79`) |

**Variável de ambiente nova:** nenhuma. `CHANGELOG.md` e `specs/` são do fechamento da spec.

### 10.10 Pós-entrega

- Deploy da `api` para registrar o cron. `CRON_SECRET`, Resend com domínio verificado, `NEXT_PUBLIC_APP_URL` e
  `NEXT_PUBLIC_WEB_URL` na `apps/api`.
- Nenhum índice, regra ou backfill.
- **Rollback:** reverter o código para o envio. O campo `launchNotice` e o documento do envio ficam gravados sem uso.
  Republicar a feature continua de onde parou.

---

## Perguntas em aberto

Todas resolvidas nesta execução. "Produto" marca escopo, nome ou texto visível.

| # | Pergunta | Decisão aplicada | Regra | Alternativa descartada | Tipo |
|---|----------|------------------|-------|------------------------|------|
| 1 | Apagar a lista automaticamente depois do envio? | Não. O painel lembra o admin quando o envio termina | `spec` | apagar depois de N dias | produto |
| 2 | Quem entra depois da confirmação recebe? | Sim, na execução seguinte, até a lista ser apagada | `least_impact` | data de corte, que deixaria a pessoa inscrita sem nunca ser avisada; fechar a inscrição na API, que mostraria erro na landing até o deploy | produto |
| 3 | Quantos e-mails por dia? | 50 por lote, metade da cota grátis. 500 inscritos levam cerca de 10 dias | `repo_pattern` | 100, que bloquearia os e-mails de acesso; 80, com pouca folga no dia em que as contas são criadas | produto |
| 4 | O que acontece com os falhos? | Ficam como falhos. O que é culpa do provedor não vira falha: o envio para e continua no dia seguinte. Sem botão de repetir; a coluna "Aviso" do CSV mostra quem foi | `least_impact` | repetir pelo painel, que pode duplicar os não confirmados | produto |
| 5 | Apagar a lista sem ter enviado o aviso? | Permitido, com aviso de que ninguém foi avisado | `least_impact` | exigir envio, que manteria o terminal para quem exporta ou desiste | produto |
| 6 | Dá para enviar de novo depois de apagar? | Sim, para a lista nova. A mesma lista nunca recebe dois avisos | `spec` | bloquear para sempre, que prenderia quem testou em produção | produto |
| 7 | Quem já criou conta recebe? | Sim | `least_impact` | consultar o Auth a cada lote | produto |
| 8 | Onde mora a tela? | Na seção da home do admin, com dois diálogos | `least_impact` | página própria no menu | produto |
| 9 | O CSV muda? | Ganha a coluna "Aviso" | `least_impact` | não mostrar quem falhou em lugar nenhum | produto |
| 10 | Fila ou estado próprio? | Estado no inscrito e um documento do envio | `least_impact` | um job por inscrito (tabela 2.1) | técnica |
| 11 | Na dúvida, repetir ou não? | Não repetir. Erra para o lado de não entregar | `spec` | repetir como a fila faz | técnica |
| 12 | Teto em variável ou constante? | Constante, como `REENGAGEMENT_MAX_SENDS_PER_RUN` | `repo_pattern` | `*_DAILY_LIMIT` no env, que sozinho não acelera nada por causa dos 40 s | técnica |
| 13 | Como contar o dia? | Intervalo mínimo de 16 h entre lotes | `least_impact` | dia UTC, que permite dois lotes em poucas horas | técnica |
| 14 | Cron novo ou dentro de um existente? | Novo, às 14h UTC | `repo_pattern` | dentro de `/cron/jobs`, com 20 s de sobra | técnica |
| 15 | Como mostrar o e-mail? | HTML no JSON e `iframe` com `sandbox` vazio | `least_impact` | rota que serve HTML, que a CSP da API e o `frame-src` do app bloqueiam | técnica |
| 16 | Para onde vai o teste? | Só para o e-mail da conta do admin, com link de saída sem efeito | `least_impact` | campo de destinatário livre | técnica |
| 17 | `CRON_SECRET` é obrigatório? | Sim, para confirmar | `policy` | aceitar sem ele e deixar listas maiores que 50 paradas | técnica |
| 18 | Endereço com problema de entrega recebe? | Não; conta como falho | `repo_pattern` | tentar mesmo assim | técnica |
| 19 | Nome no código | `launchNotice` | `least_impact` | `announcement`, já usado pelos avisos do painel | técnica |

## Referências não lidas

- Documentação da Resend sobre cotas, erros e idempotência (acesso negado). Ver 1.2.
- ThinkUI e Uizze: não consultados.

## Achados fora de escopo

- A exclusão de conta não apaga a inscrição da mesma pessoa na lista de espera: `account-erasure.ts` não cita
  `waitlistEntry`. Depois desta feature, a inscrição fica até o admin apagar a lista.
- `GET /waitlist/export` entrega todos os e-mails e não gera evento de auditoria.
- O link "Criar conta" do aviso não leva origem. Um `utm_source=waitlist` mostraria quantos inscritos viraram conta,
  mas a captura de origem precisa ser conferida no painel.
