# Plano: Tarefas em segundo plano com nova tentativa

Spec de origem: [`specs/features/background-job-queue.md`](../../../../specs/features/background-job-queue.md).
Problema, evidência e corte de MVP já estão decididos lá. Este plano trata do como.

Ninguém respondeu perguntas durante a análise. As decisões seguiram a ordem `.claude/cycle-policy.md`,
recomendação da spec, padrão do repo, menor impacto, e estão na seção "Decisões", com a alternativa descartada.

Nada foi executado nesta etapa. O que está escrito sobre o código vem de leitura; o que depende de medição está
em "O que o `/test` vai percorrer" ou em "Não confirmado".

---

## Etapa 1: Análise

### 1. Contexto

Hoje, se a Resend falha depois da resposta, a confirmação da lista de espera e o e-mail de boas-vindas se perdem.
Com esta entrega, cada um desses envios vira um documento no Firestore. A primeira tentativa continua logo após a
resposta. Se falhar, o cron tenta de novo, e o que esgotar as tentativas aparece para o admin.

**Corte de MVP (da spec, sem alteração)**

1. Registrar um trabalho com tipo e dados mínimos, com a primeira tentativa logo após a resposta.
2. Repetir pelo cron, com espera crescente e número máximo de tentativas.
3. Impedir que dois processos executem o mesmo trabalho ao mesmo tempo.
4. Marcar como falho o que esgotou as tentativas.
5. Mostrar os falhos ao admin (tipo, horário, código do erro) e permitir nova tentativa, com auditoria.
6. Passar a confirmação da lista de espera e as boas-vindas para o mecanismo.
7. Expirar os trabalhos concluídos.

**Fora de escopo:** etapas múltiplas, prioridade, agendamento por usuário, trabalho mais longo que uma função,
redefinição de senha (`auth/password/reset-request/route.ts:27-49` fica como está) e o e-mail de reengajamento, que
já tem o próprio ciclo de repetição em `lifecycle-email-delivery.ts:remind`.

| Camada | O que muda |
|--------|------------|
| `packages/sdk` | tipos do trabalho, `apiClient.job.listFailed()` e `.retry(id)`, ação e alvo novos na auditoria |
| `packages/shared` | escopo `jobs` em `LogScope` (`utils/helpers/log.ts:5-16`, lista fechada) |
| `packages/email` | `idempotencyKey` opcional em `sendEmail` |
| `apps/api` | fila, dois handlers, rota de cron, duas rotas de admin, exclusão de conta |
| `apps/app` | tela `/admin/jobs` e item no menu do admin |
| `packages/internationalization` | tela, rota, ação de auditoria e dois `apiErrors`, em três idiomas |
| `apps/web`, `apps/email` | N/A |

**Área do painel:** admin. **Modo de produto:** igual em `subscription` e `simple`. **Plano ou assinatura:** não
depende. **Dependência npm nova:** nenhuma.

**Genérico e específico:** a fila fica em `apps/api`, e não em um pacote, porque só a API a usa e a política manda
manter escopo em `apps/*`. Um fork acrescenta um tipo, os dados dele e um handler.

### 1.1 Fontes externas, lidas em 2026-12-23

| Afirmação | Fonte |
|-----------|-------|
| No Hobby, `crons` do `vercel.json` roda no máximo uma vez por dia, em qualquer minuto da hora marcada. Expressão mais frequente **faz o deploy falhar**. São até 100 crons por projeto. | <https://vercel.com/docs/cron-jobs/usage-and-pricing> (atualizada em 2026-11-05) |
| A chave `schedules` do `vercel.json` é outro produto (Vercel Schedules, em beta). No Hobby ela aceita uma execução a cada 15 minutos e o time tem 5.000 execuções por período de cobrança; acima disso a Vercel pula as execuções. | <https://vercel.com/docs/schedules/limits> (2026-12-16) |
| `schedules` com `path` e `requestMethod: "GET"` envia o mesmo `Authorization: Bearer <CRON_SECRET>`. A mesma rota nas duas chaves roda em dobro. | <https://vercel.com/docs/schedules/migrate-from-cron-jobs> (2026-11-05) |
| A Vercel não repete cron que falhou, pode pular uma execução e pode entregar a mesma duas vezes. | <https://vercel.com/docs/cron-jobs/manage-cron-jobs> (2026-12-11) |
| Função dura até 300 s no Hobby. No Pro o padrão é 300 s e o máximo é 800 s (1.800 s em beta, só por configuração da função). | <https://vercel.com/docs/functions/limitations> (2026-12-11) |
| `after()` não é repetido e para se a função parar. A documentação indica trabalho em segundo plano para envio de e-mail. | <https://nextjs.org/docs/app/api-reference/functions/after> (2026-12-01) |

Isso responde à dúvida que a spec deixou: **o limite depende da chave usada no `vercel.json`**. Um item em `crons`
fica em um por dia no Hobby; um item em `schedules` pode rodar a cada 15 minutos.

### 1.2 Não confirmado

A sessão não teve permissão para abrir `resend.com` nem `firebase.google.com`. Ficam sem fonte:

- por quanto tempo a Resend guarda uma chave de idempotência (de memória, 24 horas);
- se a Resend repete para a mesma chave a resposta de um pedido que falhou. Se repetir, as novas tentativas dentro
  da janela recebem o mesmo erro;
- o comportamento atual da TTL do Firestore. O plano usa só o que `docs/PRE-PRODUCTION.md:112-138` já registra.

O pacote instalado (`resend` 6.2.2) aceita `idempotencyKey` e a envia em `Idempotency-Key`
(`dist/index.d.ts:73-79,316`, `dist/index.mjs:534-535`) e declara o erro 409 `invalid_idempotent_request`
(`dist/index.d.ts:18`). Quem implementar tenta conferir as duas primeiras dúvidas em
<https://resend.com/docs/dashboard/emails/idempotency-keys>. Sem acesso, segue com o desenho da seção 4.4 e registra a
dúvida no handoff. Se a Resend repetir a resposta de falha por 24 horas, a agenda diária ainda recupera o envio,
porque as cinco tentativas se espalham por cerca de 4 dias. Com `schedules` de hora em hora, as cinco cabem em cerca de
15 horas e poderiam falhar todas; por isso `docs/FORKING.md` só recomenda esse trecho depois da conferência.

### 1.3 Precedentes

| Precedente | Onde | O que se aproveita |
|------------|------|--------------------|
| Cron com segredo | `apps/api/app/(routes)/cron/reengagement/route.ts:12-29`, `lifecycle-emails.ts:105-116` | `isCronAuthorized`, os dois `error.code`, `maxDuration = 60` |
| Escrita que só vale para o dono atual | `email-verification-code.repository.ts:124-140` | comparar um valor guardado antes de gravar, dentro da transação |
| Expiração por documento | `payment-event.repository.ts:5-7,38-46` | `expiresAt` de 30 dias |
| Lista paginada do admin | `apps/api/app/(routes)/audit-events/route.ts`, tela `admin/(pages)/audit` | rota, SDK, hook, tela e estados |
| Id derivado por hash | `waitlist.ts:27` (`waitlistEntryId`) | id previsível sem expor o dado |
| Links antigos continuam valendo | `email-unsubscribe-token.repository.ts:12-15` | mesma regra para o link de saída da lista |
| Estado operacional apagado com o perfil | `account-erasure.ts:250-253` | onde apagar os trabalhos do titular |

### 2. Dados (Firestore)

Coleção nova `job`.

| Campo | Tipo | Conteúdo |
|-------|------|----------|
| `type` | string | `JobType` |
| `payload` | map | `{ uid }` ou `{ entryId }`. Nada além do id |
| `subjectId` | string | o mesmo id, para apagar por titular |
| `status` | string | `pending`, `running`, `done`, `failed` |
| `attempts` | number | tentativas iniciadas |
| `leaseId` | string ou `null` | id aleatório de quem está executando |
| `dueAt` | Timestamp ou `null` | próxima tentativa (`pending`), fim da reserva (`running`), `null` nos demais |
| `lastErrorCode` | string ou `null` | código de uma lista fechada |
| `failedAt` | Timestamp ou `null` | quando esgotou |
| `requestId` | string ou `null` | correlação com o log |
| `expiresAt` | Timestamp ou `null` | `done`: 7 dias; `failed`: 30 dias; ativos: `null` |
| `createdAt`, `updatedAt`, `deletedAt` | padrão do `BaseRepository` | |

E-mail, token e mensagem de erro do provedor não entram no documento. O id da entrada da lista de espera é o SHA-256
do e-mail (`waitlist.ts:27`): quem já suspeita de um endereço consegue confirmá-lo, então o campo é tratado como
dado pessoal, some quando a pessoa sai da lista e não aparece para o admin.

**Consultas e índices**

| Consulta | Índice |
|----------|--------|
| vencidos: `dueAt <= agora`, ordem `dueAt`, limite 25 | campo único, automático (`null` fica fora da comparação) |
| expirados: `expiresAt <= agora`, limite 100 | campo único, automático |
| por titular: `subjectId ==` | campo único, automático |
| falhos: `status ==`, `createdAt desc` e `__name__ desc` pelo `paginate` (`base.repository.ts:100-136`) | **composto novo**: `job (status ASC, createdAt DESC)` |

Um só campo `dueAt` cobre a espera e a reserva vencida. O cron precisa de uma única consulta, sem índice composto.

**`waitlistEntry`:** entra `tokenHashes: string[]`. `tokenHash` deixa de ser gravado e continua sendo lido, para os
links já enviados. Não há migração. Se o deploy for revertido, os links emitidos pela versão nova param de funcionar
até ela voltar, porque o código antigo só procura `tokenHash`.

**`user.lifecycleEmails.welcome`:** mantém `pending` e `sent`. Muda o momento da gravação (seção 4.4).

**Regras:** `firestore.rules` nega por padrão, então a coleção fica fechada ao cliente. O
`firestoreRules.emulator.test.ts` descobre as coleções pelos repositórios e cobre a nova sem edição.

### 3. Contrato do SDK

Dois métodos de admin e tipos novos. A resposta não traz `payload` nem `subjectId`. Nenhum tipo existente perde
campo. `AuditAction` e `AuditTargetType` ganham um valor cada, e isso quebra o typecheck de quem usa
`Record<AuditAction, …>` até o mapa ser completado (`audit-level.ts:12`).

### 4. API

#### 4.1 Registro e execução

A fila expõe três operações. Rotas e handlers não conhecem o Firestore.

| Operação | Uso |
|----------|-----|
| `enqueue(input)` | grava o trabalho e devolve o id, ou `null` se a gravação falhar. Não lança |
| `stage(batch, input)` | coloca o trabalho em um lote que o chamador vai confirmar e devolve o id |
| `run(id)` | tenta reservar e executar. Não lança |

Para trocar o Firestore por um serviço de fila, mudam `enqueue` e `run`, e os handlers ficam. `stage` é o ponto
acoplado: existe para a garantia "entrada e trabalho, ou nenhum dos dois" da lista de espera. Com uma fila externa
ele vira uma gravação intermediária que um processo repassa.

#### 4.2 Exclusão mútua

1. `claim` roda em transação. Aceita `pending` ou `running` com `dueAt <= agora`; qualquer outro caso devolve `null`.
2. Ao reservar, grava `status = running`, soma 1 em `attempts`, sorteia um `leaseId` e põe `dueAt = agora + 15 min`.
   A tentativa conta no início, então um processo que morre também gasta uma.
3. O resultado é gravado em outra transação, que exige `status === running` e o mesmo `leaseId`. Um processo antigo
   que termina depois de perder a reserva não altera nada. Documento apagado no meio também é ignorado.
4. Reserva vencida com 5 tentativas gastas vira `failed` com `LEASE_EXPIRED`, sem executar o handler.

Os 15 minutos cobrem o máximo de 800 s do Pro. Um fork que use o máximo estendido de 1.800 s precisa aumentar a
constante.

A reserva impede dois processos **com reserva válida**. Ela não impede que um processo morra depois que a Resend
aceitou o e-mail e antes da gravação do resultado. Esse caso é tratado em cada handler (4.4 e 4.5).

#### 4.3 Tentativas

Máximo de 5. As esperas são 5 min, 30 min, 2 h e 12 h. A última é menor que um dia para o trabalho estar vencido no
cron diário seguinte.

| Agenda | Quando a falha persiste, vira `failed` em |
|--------|--------------------------------------------|
| `crons` diário (padrão) | cerca de 4 dias, uma tentativa por dia |
| a cada 15 minutos (`schedules`) | cerca de 15 horas |

O handler devolve um resultado, e um lançamento inesperado conta como `retry` com `UNEXPECTED`.

| Resultado | Efeito | Casos |
|-----------|--------|-------|
| `done` | conclui | e-mail aceito |
| `obsolete` | conclui sem enviar | conta apagada, e-mail não confirmado, perfil que não está `pending`, pessoa que saiu da lista |
| `retry` | espera e tenta de novo; na 5ª vira `failed` | `PROVIDER_ERROR`, `UNEXPECTED` |
| `fail` | `failed` na hora | `EMAIL_NOT_CONFIGURED`, `LINK_NOT_CONFIGURED`, `INVALID_RECIPIENT`, `UNKNOWN_TYPE` |

`sendEmail` nunca lança (`packages/email/index.ts:89-132`). É por isso que hoje a falha da lista de espera passa em
silêncio: `waitlist.ts:63-68` ignora o retorno. Os handlers passam a ler `SendResult.reason`. A Resend devolve todo
erro como `provider-error`, inclusive os definitivos; esses gastam as 5 tentativas antes de aparecer.

#### 4.4 Boas-vindas

**Registro.** As três rotas (`email-verification/confirm:109`, `email-verification/code/confirm:112`,
`sign-in/provider:77-81`) chamam `scheduleWelcomeEmail({ uid, requestId })` com `await`, antes da resposta. A função
grava o trabalho e agenda a primeira tentativa com `after()`. Se a gravação falhar, ela registra
`welcome-enqueue-failed` e agenda o envio direto, sem registro, que é o comportamento de hoje. A confirmação do
e-mail e o login não falham por causa da fila.

O id do trabalho é o hash de `welcomeEmail:<uid>`, então dois disparos da mesma conta caem no mesmo documento.
`enqueue` com chave roda em transação:

| Documento existente | O que acontece |
|---------------------|----------------|
| nenhum | cria |
| `pending` ou `running` | mantém como está |
| `done` ou `failed` | volta a `pending`, com `attempts = 0` |

O último caso é necessário: uma conta social com e-mail não confirmado gera um trabalho `obsolete`, e a confirmação
feita depois precisa disparar de novo.

**Envio.** Hoje `claimWelcomeEmail` marca `sent` antes de enviar (`user.repository.ts:247-258`). Se o processo morre
nesse intervalo, o e-mail se perde, e uma nova tentativa encontraria `sent` e desistiria. A ordem passa a ser:
conferir `pending`, enviar com chave de idempotência, gravar `sent`. `claimWelcomeEmail` e `releaseWelcomeEmail` saem
e entra `markWelcomeSent`. Se essa gravação falhar, o handler lança e a próxima tentativa repete o envio.

A chave é `welcome/<profileId>/<resumo>`, em que o resumo é o SHA-256 do destinatário, do idioma, do nome e do link.
Com o mesmo conteúdo a chave se repete e a Resend não entrega de novo. Uma chave só com o id quebraria quando a pessoa
troca o nome ou o idioma entre duas tentativas: a Resend responderia 409 e o trabalho terminaria `failed` com o e-mail
já entregue. Com o resumo, essa troca gera outra chave e, no pior caso, um segundo e-mail.

**Duplicata que ainda pode acontecer.** O processo precisa morrer entre o aceite da Resend e a gravação, e a nova
tentativa precisa cair fora da janela da chave ou levar conteúdo diferente. Com o cron diário isso é possível. O resultado é um segundo e-mail
de boas-vindas; a alternativa era perder o primeiro.

#### 4.5 Confirmação da lista de espera

**Registro.** A entrada e o trabalho vão no mesmo lote (`batch.create` dos dois). O Firestore confirma os dois ou
nenhum. Uma falha do lote é uma falha da própria inscrição, que hoje já responde erro; não surge um modo novo de
falhar.

A resposta não revela se o endereço já estava na lista. Corpo e status seguem iguais (`waitlist/route.ts:27`), e o
endereço novo e o repetido fazem uma única ida ao Firestore. Gravar o trabalho em uma segunda ida, só para endereço
novo, criaria a diferença de tempo que o comentário de `route.ts:62-63` evita.

O id do trabalho é aleatório. Com id derivado da entrada, quem saísse e voltasse encontraria o trabalho antigo, o
lote falharia com `ALREADY_EXISTS` e `join` responderia `already-joined` sem gravar a pessoa.

**Envio.** O trabalho guarda só `entryId`. Cada tentativa:

1. lê a entrada; se não existe, `obsolete`;
2. gera um token e acrescenta o hash a `tokenHashes`; se a entrada sumiu entre os passos, `obsolete`;
3. envia o link com esse token.

O hash é gravado **antes** do envio. Se a ordem fosse a inversa, um e-mail entregue poderia ter um link que o banco
não conhece, e a rota de saída responderia sucesso sem remover ninguém (`waitlist/leave/route.ts:22-26` responde
igual para token desconhecido). Os hashes anteriores ficam, então um link que chegou em uma tentativa dada como
falha continua funcionando. Um hash cujo e-mail nunca saiu não dá acesso a ninguém, porque o token não foi guardado.

A chave de idempotência não serve aqui: o corpo muda a cada tentativa, e a Resend tem um erro 409 específico para a
mesma chave com pedido diferente (`invalid_idempotent_request`). Se o provedor aceitou e a resposta se perdeu, a
pessoa pode receber dois e-mails, os dois com link válido.

**Saída.** `leaveByTokenHash` procura em `tokenHashes` (`array-contains`) e depois em `tokenHash`. Devolve o id da
entrada, e a rota apaga os trabalhos dela sem deixar uma falha nisso mudar a resposta.

#### 4.6 Cron

`GET /cron/jobs`, com `force-dynamic`, `maxDuration = 60`, o mesmo `CRON_SECRET` e os mesmos dois códigos de erro.

- Lê até 25 vencidos e executa um por vez.
- Depois de 40 s não começa outro. O que sobrou continua vencido.
- Apaga até 100 documentos com `expiresAt` no passado. Assim a expiração funciona no plano Spark, sem TTL.
- Responde `{ data: { due, done, retried, failed, skipped, purged } }`, só contagens.

Duas execuções do cron leem a mesma lista; a transação de `claim` deixa cada trabalho com uma delas, e a outra conta
`skipped`.

O teto de 25 divide a cota da Resend com os códigos de login: o reengajamento já se limita a 50 por dia pelo mesmo
motivo (`lifecycle-emails.ts:26`).

**Agenda padrão:** `{ "path": "/cron/jobs", "schedule": "0 13 * * *" }` em `crons`, uma hora depois do reengajamento.
O deploy passa no Hobby. `docs/FORKING.md` traz o trecho para quem quer espera menor, também gratuito:

```json
{
  "schedules": {
    "background-jobs": {
      "schedule": "0 * * * *",
      "path": "/cron/jobs",
      "requestMethod": "GET"
    }
  }
}
```

Quem adota tira o item `/cron/jobs` de `crons` no mesmo deploy. De hora em hora são cerca de 740 execuções por mês;
a cada 15 minutos, cerca de 2.980 das 5.000 do time. Dois forks no mesmo time Hobby a cada 15 minutos passam do
limite, e por isso o exemplo usa uma hora.

#### 4.7 Admin e erros

`GET /jobs/failed` e `POST /jobs/[id]/retry`, ambas com `requireAdminApi`.

`retry` roda em transação: só aceita `failed`, volta para `pending` com `attempts = 0`, `dueAt = agora`,
`lastErrorCode`, `failedAt` e `expiresAt` nulos. Depois grava a auditoria e agenda `run(id)` com `after()`. No clique
duplo, a segunda transação encontra outro status e responde 409; há uma execução e um evento de auditoria.

| `error.code` | Status | Quando | Novo |
|--------------|--------|--------|------|
| `JOB_NOT_FOUND` | 404 | id inexistente, expirado ou apagado com a conta | sim |
| `JOB_NOT_RETRYABLE` | 409 | o trabalho não está `failed` | sim |
| `PAGINATION_CURSOR_INVALID` | 400 | cursor inválido | não |
| `PAGINATION_INDEX_MISSING` | 503 | índice composto não publicado | não |
| `CRON_NOT_CONFIGURED`, `CRON_UNAUTHORIZED` | 503, 401 | como no cron atual | não |
| `AUTH_INVALID_TOKEN`, `ADMIN_FORBIDDEN` | 401, 403 | guard (`admin.ts:30-87`) | não |
| `AUTH_REQUEST_IMPERSONATION_READ_ONLY` | 403 | `POST` durante impersonação | não |

`proxy.ts:143` já aplica o limite padrão a toda mutação; a rota nova não precisa de registro.

#### 4.8 Modo degradado

| Falta | Comportamento |
|-------|---------------|
| Resend | nada é registrado. A inscrição e a confirmação funcionam como hoje |
| `NEXT_PUBLIC_WEB_URL` na lista de espera | nada é registrado; fica o log `waitlist-confirmation-skipped` |
| `CRON_SECRET` | há a primeira tentativa e a repetição manual do admin. A rota responde 503, e trabalho pendente fica parado até o cron existir |
| Índice composto | só a lista do admin responde 503. Registro, execução e cron seguem |

### 5. Front-end

Tela `/admin/jobs`, com a composição de `admin/(pages)/audit`: `Header`, `Container` com `PageHeader`, `Table`.

| Coluna | Conteúdo |
|--------|----------|
| Tarefa | nome traduzido do tipo |
| Falhou em | data e hora |
| Erro | texto traduzido e, abaixo, o código em fonte mono |
| Tentativas | número |
| (ação) | botão "Tentar de novo" |

- **Carregando:** `PageSkeleton` com `TableSkeleton`. **Erro:** `LoadErrorState`. **Vazio:** frase que diz que não há
  tarefa falha.
- A lista usa prefetch no servidor, pulado durante impersonação, como em `audit/page.tsx`. O layout do admin já
  redireciona quem está impersonando (`layout.tsx:47-49`).
- Sem busca nem filtro: a tela serve para esvaziar uma lista curta.
- **Repetir:** `useMutation` e trava por `useRef`, como em `useWaitlistExport`. Só o botão daquela linha entra em
  `loading`. No sucesso, toast e recarga da lista. Em `JOB_NOT_FOUND` e `JOB_NOT_RETRYABLE`, toast com o texto do
  erro e recarga também, porque a linha ficou velha.
- Sem diálogo de confirmação: a ação não apaga nada e o clique repetido é recusado no servidor.
- O menu do admin ganha um item entre "Auditoria" e "Minha conta".

**Direção visual.** A tela serve para operar. O elemento principal é o par tipo e erro da linha; o botão é
secundário (`variant="outline"`, `size="sm"`), porque se repete.

| Skill | O que decidiu |
|-------|---------------|
| `brainstorming` | três formas avaliadas: seção na home do admin, filtro dentro da auditoria, tela própria. Ficou a tela própria: a home é de indicadores e a auditoria é só leitura. A aprovação que a skill pede não aconteceu, porque não havia ninguém para responder |
| `frontend-design` | sem elemento de assinatura; o sistema está travado em `docs/DESIGN.md`. Aproveitada a regra de texto: o botão e o toast usam o mesmo verbo |
| `ui-ux-pro-max` | botão com `loading` durante o pedido, rótulo com texto e não só ícone, erro com texto além da cor. Só o guia rápido foi lido; a busca não foi executada |
| `design-taste-frontend-v1` | variação 2, movimento 1, densidade 6. O padrão da skill (8, 6, 4) é de página de marketing |
| `find-animation-opportunities` | nenhuma animação nova. Entrada das linhas rejeitada por função (o admin está lendo) e saída da linha repetida rejeitada porque a recarga troca a lista toda. O `pressable` do botão já dá o retorno |
| `ask-sonner` | toast simples por `useAlert()`. `toast.promise` descartado: o pedido só devolve a tarefa à fila e não espera o envio |
| `pick-ui-library`, `thinkui` | não usadas: nenhuma biblioteca nova e nenhuma chave de ThinkUI |

**Telas novas (o `/develop` passa pela `hallmark`):** `/admin/jobs`. **Para `/impeccable audit` no `/test`:** a mesma.

### 6. Autorização, segurança e LGPD

- Todo acesso passa por `requireAdminApi`. Não há dono por documento, porque a tela é do operador.
- Impersonação: `GET` devolve a lista ao admin real e `POST` responde 403. A tela não abre.
- Auditoria: `job.retry`, nível sensível, `targetType: "job"`, `targetUserId: null`, `targetLabel` com o tipo. O
  evento não aponta a pessoa afetada, porque o admin não a vê.
- **Exclusão de conta:** `jobRepository.purgeBySubject(uid)` entra no passo `profile` (`account-erasure.ts:250-253`),
  antes de apagar o perfil. Um trabalho em execução nesse momento termina sem gravar.
- **Exportação de dados:** fora, como `emailUnsubscribeToken` e `emailVerificationCode`. É estado de operação com
  vida de até 30 dias.
- **Registro:** `docs/ROPA.md`, registros 13 e 14, recebem a coleção, o conteúdo e a retenção.
- Log: tipo, id do trabalho, tentativa e código. Sem `uid`, `entryId` ou mensagem do provedor.

### 7. Testes

Do mais barato para o mais caro. Todos em `apps/api/__tests__`, salvo indicação.

| Arquivo | Nível | O que prova |
|---------|-------|-------------|
| `jobPolicy.test.ts` | função pura | esperas, máximo de 5, prazos de expiração, `LEASE_EXPIRED` |
| `jobMapper.test.ts` | função pura | datas em ISO; `payload`, `subjectId` e `leaseId` fora do DTO; código desconhecido vira `UNEXPECTED` |
| `jobQueue.test.ts` | repositório mockado | cada resultado do handler, exceção vira `retry`, tipo desconhecido vira `fail`, `enqueue` e `run` não lançam |
| `waitlistConfirmation.test.ts` | mocks | hash antes do envio, token novo por tentativa, entrada ausente, cada `reason` |
| `welcomeEmail.test.ts` | mocks | envia antes de marcar, chave igual para o mesmo conteúdo e outra quando nome ou idioma mudam, falha ao marcar repete, casos `obsolete`, envio direto quando o registro falha |
| `cronJobsRoute.test.ts` | rota com mocks | 503, 401, contagens, parada aos 40 s, limite de 25 |
| `jobsAdminRoutes.test.ts` | rota com mocks | guard, paginação, 404, 409, auditoria uma vez, impersonação |
| `packages/sdk/__tests__/jobAction.test.ts` | cliente mockado | URL, método, parâmetros |
| `packages/email/__tests__/sendEmail.test.ts` | caso novo | a chave chega ao segundo argumento; sem ela a chamada não muda |
| `apps/app/__tests__/failedJobs.test.tsx` | componente | vazio, erro, clique duplo com uma chamada, recarga depois do 409 |
| `jobQueue.emulator.test.ts` | **emulador** | duas reservas simultâneas dão uma execução, conclusão com `leaseId` antigo é ignorada, `dueAt: null` fora da consulta, lote da lista grava os dois ou nenhum |

O teste de emulador se justifica porque o objeto é a transação e a semântica de consulta do Firestore; com mock, o
teste provaria só o mock. Segue `creditTransactions.emulator.test.ts`.

**Testes existentes que precisam mudar**

| Teste | Motivo |
|-------|--------|
| `auditLevel.test.ts:21` | `SENSITIVE_ACTION_COUNT` de 23 para 24 |
| `accountErasure.test.ts` | mock do repositório e a ordem das chamadas (`jobs` antes de `unsubscribeTokens`). A lista de passos do relatório não muda |
| `waitlistLib.test.ts`, `waitlistRoutes.test.ts` | a rota deixa de gerar o token; o envio muda de arquivo |
| `lifecycleEmailDelivery.test.ts`, `userRepositoryLifecycleEmails.test.ts`, `welcomeEmailLocale.test.ts` | sai a reserva antes do envio |
| `authEmailVerification.test.ts`, `authEmailVerificationCodeRoute.test.ts`, `authSignInProviderRoute.test.ts`, `googleSignInProfile.test.ts` | mockam `deliverWelcomeEmailOnce` |
| `apps/app`: `accountActivityCopy.test.ts`, `auditListFiltersSurvive.test.tsx`, `panelTitles.test.ts` | exigem texto e título para a ação e a tela novas |

`accountErasureStorage.emulator.test.ts` pode precisar do mock do repositório novo. `parity.test.ts` só ganha
conteúdo.

### 8. O que o `/test` vai percorrer

1. **Lista de falhos**, com três documentos `failed` no emulador (um por tipo e um com código desconhecido): claro,
   escuro, 375 px, pt-br, en, es.
2. **Vazio, carregando e erro.** O erro se produz parando a API com a tela aberta e usando "Atualizar".
3. **Repetir:** clique único, clique duplo rápido, e a mesma linha em duas abas (a segunda recebe o 409).
4. **Menu:** item novo no desktop e no celular, título da aba, impersonação redireciona.
5. **Lista de espera de ponta a ponta:** inscrição com token inválido da Resend no `.env` local. Esperado: trabalho
   `pending`, `attempts: 1`, `lastErrorCode: PROVIDER_ERROR`, e a resposta igual para endereço novo e repetido.
6. **Cron por `curl`:** sem cabeçalho, com segredo errado, com o certo; duas chamadas em paralelo com um só vencido.
7. **Pior caso:** 60 linhas e o texto de erro mais longo no celular.

O envio real e o disparo pela Vercel não são testáveis aqui.

### 9. Critérios de aceite

# Critérios de Aceite (Checklist)

- [ ] **Inscrição na lista registra o trabalho junto da entrada**
  Um endereço novo cria a entrada e um trabalho `waitlistConfirmation` no mesmo lote. Se o lote falha, nenhum dos
  dois existe. O trabalho contém só o id da entrada, sem e-mail e sem token.

- [ ] **A resposta da inscrição não revela se o endereço já existia**
  Endereço novo, repetido e robô recebem o mesmo status e o mesmo corpo. O endereço repetido não cria trabalho, e
  os dois casos fazem uma única gravação no Firestore.

- [ ] **A primeira tentativa acontece logo após a resposta**
  Com a Resend funcionando, o trabalho termina `done` com `attempts: 1`, sem o cron. A resposta não espera o envio.

- [ ] **Falha do provedor deixa o trabalho pendente**
  Com a Resend recusando, o trabalho fica `pending` com `PROVIDER_ERROR` e `dueAt` cerca de 5 minutos à frente. As
  esperas seguintes são 30 minutos, 2 horas e 12 horas. Quando o provedor volta, a próxima execução do cron envia.

- [ ] **Depois de 5 tentativas o trabalho fica falho**
  A quinta falha grava `failed`, `failedAt` e `expiresAt` 30 dias à frente, e o cron para de selecionar o documento.
  Uma falha definitiva, como `EMAIL_NOT_CONFIGURED`, chega a `failed` na primeira.

- [ ] **Duas execuções simultâneas geram um envio**
  Duas chamadas ao cron, ou o cron e o `after()`, disputam o mesmo trabalho e só uma executa. A outra conta
  `skipped` e não aumenta `attempts`.

- [ ] **Processo que morre não prende o trabalho**
  Um trabalho `running` com reserva vencida há mais de 15 minutos volta a ser executado, e a tentativa perdida
  conta. Se era a quinta, vira `failed` com `LEASE_EXPIRED`.

- [ ] **Processo atrasado não sobrescreve o resultado do novo**
  Quem perdeu a reserva e termina depois não altera status, tentativas nem código do erro. O mesmo vale quando o
  documento foi apagado durante a execução.

- [ ] **Boas-vindas sai uma vez para os três gatilhos**
  Confirmação por link, confirmação por código e primeiro login social usam o mesmo trabalho por conta. Dois gatilhos
  seguidos geram um e-mail. Conta criada pelo admin continua sem receber.

- [ ] **Falha ao registrar não derruba confirmação nem login**
  Se a gravação do trabalho falha, a rota responde o sucesso de sempre, registra `welcome-enqueue-failed` e tenta o
  envio uma vez, sem registro.

- [ ] **Conta não confirmada recebe depois que confirmar**
  Um login social com e-mail não confirmado conclui o trabalho sem enviar. A confirmação posterior rearma o mesmo
  documento e o e-mail sai.

- [ ] **Todo link de saída que chegou funciona**
  Com duas tentativas, os links das duas removem a pessoa. Links enviados antes desta versão, com `tokenHash`,
  também. Depois da saída não restam a entrada nem os trabalhos dela.

- [ ] **Cron exige o segredo**
  Sem `CRON_SECRET`, `503 CRON_NOT_CONFIGURED`. Com cabeçalho ausente ou errado, `401 CRON_UNAUTHORIZED`. Com o
  certo, `200` e só contagens, mesmo sem nada vencido.

- [ ] **Trabalhos vencidos são apagados**
  O cron remove concluídos com mais de 7 dias e falhos com mais de 30, até 100 por execução, sem depender da TTL.

- [ ] **O admin vê os falhos**
  A tela mostra tipo, horário, erro com código e tentativas, do mais novo para o mais antigo, com "carregar mais". Lista vazia
  mostra a frase de vazio. Código desconhecido mostra o texto genérico, sem quebrar.

- [ ] **O admin tenta de novo**
  O botão devolve o trabalho à fila, a linha sai da lista e um evento `job.retry` aparece na auditoria. Se falhar de
  novo de forma definitiva, a linha volta após atualizar.

- [ ] **Clique duplo e duas abas não duplicam**
  O segundo pedido recebe `409 JOB_NOT_RETRYABLE`, com texto traduzido, e a lista recarrega. Há uma execução e um
  evento de auditoria. Trabalho já apagado responde `404 JOB_NOT_FOUND`.

- [ ] **Quem não é admin não acessa**
  Usuário comum recebe `403 ADMIN_FORBIDDEN` nas duas rotas. Durante impersonação, o `POST` responde
  `AUTH_REQUEST_IMPERSONATION_READ_ONLY` e nada muda.

- [ ] **Excluir a conta apaga os trabalhos dela**
  A exclusão remove todos os documentos `job` com o `uid`. Um trabalho em execução nesse momento não recria nada e
  não envia para conta inexistente.

- [ ] **Sem Resend tudo segue como hoje**
  Inscrição, confirmação e login funcionam, nenhum trabalho é criado e o build passa. Sem `NEXT_PUBLIC_WEB_URL`, a
  lista de espera também não cria trabalho.

- [ ] **Textos nos três idiomas**
  Tela, menu, título, toasts, dois `apiErrors` e a ação nova na auditoria e na atividade da conta existem em pt-br,
  en e es. Nenhuma chave crua aparece.

---

## Etapa 2: Blueprint

### 10.1 SDK

`packages/sdk/src/types/job/job.ts`, exportado em `types/index.ts`:

```ts
/** biome-ignore-all lint/style/noEnum: stable string union for API */
export enum JobType {
    WELCOME_EMAIL = "welcomeEmail",
    WAITLIST_CONFIRMATION = "waitlistConfirmation",
}

export enum JobErrorCode {
    PROVIDER_ERROR = "PROVIDER_ERROR",
    EMAIL_NOT_CONFIGURED = "EMAIL_NOT_CONFIGURED",
    LINK_NOT_CONFIGURED = "LINK_NOT_CONFIGURED",
    INVALID_RECIPIENT = "INVALID_RECIPIENT",
    LEASE_EXPIRED = "LEASE_EXPIRED",
    UNKNOWN_TYPE = "UNKNOWN_TYPE",
    UNEXPECTED = "UNEXPECTED",
}

export type FailedJobDTO = {
    id: string;
    type: JobType;
    attempts: number;
    errorCode: JobErrorCode;
    failedAt: string | null;
    createdAt: string;
};
```

`packages/sdk/src/actions/job/action.ts`, registrado em `client/index.ts` como `job`:

```ts
listFailed(query?: PageQuery): Promise<PageDTO<FailedJobDTO>>  // GET  /jobs/failed
retry(id: string): Promise<{ id: string }>                      // POST /jobs/:id/retry
```

`types/audit/audit.ts`: `AuditAction.JOB_RETRY = "job.retry"` e `AuditTargetType.JOB = "job"`.

### 10.2 `packages/shared` e `packages/email`

```diff
 // packages/shared/utils/helpers/log.ts
     | "email"
+    | "jobs"
     | "notifications"
```

```diff
 // packages/email/index.ts
 export type SendEmailInput<TData> = {
     replyTo?: string;
+    /** Repeating a send with the same key does not deliver a second email while the provider remembers it. */
+    idempotencyKey?: string;
 };
-        const { data: sent, error } = await client.emails.send({ … });
+        const { data: sent, error } = await client.emails.send(
+            { … },
+            idempotencyKey ? { idempotencyKey } : undefined
+        );
```

Um teste atual que compare os argumentos exatos de `send` pode acusar o segundo `undefined`; nesse caso, só passe o
argumento quando houver chave.

### 10.3 API: arquivos

```
apps/api/
  (shared)/lib/jobs/types.ts               ← payloads, resultado, interface
  (shared)/lib/jobs/policy.ts              ← constantes e funções puras
  (shared)/lib/jobs/handlers.ts            ← registro por tipo
  (shared)/lib/jobs/queue.ts               ← enqueue, stage, run, runDue
  (shared)/lib/waitlist-confirmation.ts    ← handler da lista de espera
  (shared)/lib/welcome-email.ts            ← handler e scheduleWelcomeEmail
  (shared)/mappers/job.mapper.ts
  (shared)/repositories/job.repository.ts
  app/(routes)/cron/jobs/route.ts
  app/(routes)/jobs/failed/route.ts
  app/(routes)/jobs/[id]/retry/route.ts
```

O handler da lista fica fora de `waitlist.ts` porque o repositório importa de lá (`waitlist-entry.repository.ts:4`);
no mesmo arquivo haveria import circular. `welcome-email.ts` recebe o que hoje é `sendWelcome` e
`deliverWelcomeEmailOnce`; o reengajamento fica onde está, e `appLink` passa a ser exportado.

```ts
// types.ts
export type JobPayloads = {
    [JobType.WELCOME_EMAIL]: { uid: string };
    [JobType.WAITLIST_CONFIRMATION]: { entryId: string };
};

export type JobOutcome =
    | { kind: "done" }
    | { kind: "obsolete" }
    | { kind: "retry"; code: JobErrorCode }
    | { kind: "fail"; code: JobErrorCode };

export type JobHandler<T extends JobType> = (
    payload: JobPayloads[T]
) => Promise<JobOutcome>;

export type NewJob<T extends JobType = JobType> = {
    type: T;
    payload: JobPayloads[T];
    subjectId: string;
    requestId: string | null;
    /** One document per key: a repeat reuses it instead of queueing a second job. */
    dedupeKey?: string;
};

export interface JobQueue {
    enqueue<T extends JobType>(job: NewJob<T>): Promise<string | null>;
    run(id: string): Promise<void>;
}
```

```ts
// policy.ts
export const JOB_MAX_ATTEMPTS = 5;
export const JOB_RETRY_DELAYS_MINUTES = [5, 30, 120, 720] as const;
// Longer than the longest function run, so a live worker never loses its lease.
export const JOB_LEASE_MINUTES = 15;
export const JOB_DONE_RETENTION_DAYS = 7;
export const JOB_FAILED_RETENTION_DAYS = 30;
export const JOBS_PER_RUN = 25;
export const JOB_RUN_BUDGET_MS = 40_000;
export const JOB_PURGE_PER_RUN = 100;
```

Repositório (`BaseRepository<FailedJobDTO>`, `super(db, "job", jobMapper)`):

```ts
create(job: NewJob): Promise<string>;                 // com dedupeKey: transação da seção 4.4
stage(batch: WriteBatch, job: NewJob): string;        // id aleatório, batch.create
claim(id: string, now: Date): Promise<ClaimedJob | "exhausted" | null>;
settle(id: string, leaseId: string, outcome: JobOutcome, now: Date): Promise<JobStatus | null>;
listDueIds(now: Date, limit: number): Promise<string[]>;
listFailedPage(page: PageRequest): Promise<RepositoryPage<FailedJobDTO>>;
requeueFailed(id: string, now: Date): Promise<{ result: "requeued"; type: JobType } | { result: "missing" | "not-failed" }>;
purgeBySubject(subjectId: string): Promise<number>;
purgeExpired(now: Date, limit: number): Promise<number>;
```

```ts
// queue.ts, execução
async function execute(id: string, now: Date): Promise<JobStatus | "skipped"> {
    const claimed = await jobRepository.claim(id, now);
    if (claimed === "exhausted") {
        return "failed";
    }
    if (!claimed) {
        return "skipped";
    }
    const outcome = await runHandler(claimed).catch(
        (): JobOutcome => ({ kind: "retry", code: JobErrorCode.UNEXPECTED })
    );
    const status = await jobRepository.settle(id, claimed.leaseId, outcome, new Date());
    return status ?? "skipped";
}
```

### 10.4 Consumidores

```diff
 // waitlist/route.ts
-    const token = generateWaitlistToken();
-    const outcome = await waitlistEntryRepository.join({ …, tokenHash: hashWaitlistToken(token) });
-    if (outcome === "joined") {
-        after(() => deliverWaitlistConfirmation({ to: normalizedEmail, token, locale: resolvedLocale }));
-    }
+    const { outcome, jobId } = await waitlistEntryRepository.join(entry, confirmationJobFor(entry.id, requestId));
+    if (outcome === "joined" && jobId) {
+        after(() => jobQueue.run(jobId));
+    }
```

`confirmationJobFor` devolve `null` sem Resend ou sem `NEXT_PUBLIC_WEB_URL`; nesse caso `join` grava só a entrada.

```diff
 // waitlist-entry.repository.ts
-    tokenHash: string;                       // JoinWaitlistEntryInput
+    async addTokenHash(id, hash)             // update com FieldValue.arrayUnion; false em NOT_FOUND
-    async leaveByTokenHash(hash): Promise<boolean>
+    async leaveByTokenHash(hash): Promise<string | null>   // tokenHashes, depois tokenHash
```

```diff
 // as três rotas de auth
-after(() => deliverWelcomeEmailOnce({ uid, requestId }));
+await scheduleWelcomeEmail({ uid, requestId });
```

```ts
// welcome-email.ts
export async function scheduleWelcomeEmail({ uid, requestId }: WelcomeInput): Promise<void> {
    if (!isEmailEnabled()) {
        return;
    }
    const jobId = await jobQueue.enqueue({
        type: JobType.WELCOME_EMAIL,
        payload: { uid },
        subjectId: uid,
        requestId,
        dedupeKey: uid,
    });
    after(() => (jobId ? jobQueue.run(jobId) : sendWelcomeUnrecorded(uid, requestId)));
}
```

`sendWelcomeUnrecorded` chama o mesmo handler, não lança e registra `welcome-failed` quando o resultado é `retry` ou
`fail`. Em `sign-in/provider` a condição `isWelcomePending` fica, então login comum não grava nada.

`queue.ts` importa `handlers.ts`, que importa os handlers; `welcome-email.ts` importa `queue.ts`. Para não fechar um
ciclo, `scheduleWelcomeEmail` pode ficar em `schedule-welcome-email.ts`, separado do handler.

### 10.5 Rotas

```ts
// jobs/[id]/retry/route.ts
export const POST = requireAdminApi<RouteIdParamsContext>(async (req, ctx) => {
    const id = await resolveIdFromContext(ctx);
    if (!isUsableDocumentId(id)) {
        return refuse("JOB_NOT_FOUND", HTTP_STATUS.NOT_FOUND);
    }
    const requeued = await jobRepository.requeueFailed(id, new Date());
    if (requeued.result === "missing") {
        return refuse("JOB_NOT_FOUND", HTTP_STATUS.NOT_FOUND);
    }
    if (requeued.result === "not-failed") {
        return refuse("JOB_NOT_RETRYABLE", HTTP_STATUS.CONFLICT);
    }
    await recordAuditEvent({ action: AuditAction.JOB_RETRY, targetType: AuditTargetType.JOB, … });
    after(() => jobQueue.run(id));
    return Response.json({ data: { id } });
});
```

O modelo é `users/[id]/route.ts:187`, que recebe o guard e o id pelo mesmo `ctx`.

```json
// GET /jobs/failed?limit=20
{
  "data": {
    "items": [
      {
        "id": "b1f0c2",
        "type": "waitlistConfirmation",
        "attempts": 5,
        "errorCode": "PROVIDER_ERROR",
        "failedAt": "2026-12-23T13:04:11.000Z",
        "createdAt": "2026-12-19T18:20:02.000Z"
      }
    ],
    "nextCursor": null
  }
}
```

### 10.6 Infra versionada

```diff
 // apps/api/vercel.json
-  "crons": [{ "path": "/cron/reengagement", "schedule": "0 12 * * *" }]
+  "crons": [
+    { "path": "/cron/reengagement", "schedule": "0 12 * * *" },
+    { "path": "/cron/jobs", "schedule": "0 13 * * *" }
+  ]
```

`firestore.indexes.json`: `job (status ASCENDING, createdAt DESCENDING)`.

Nenhuma variável de ambiente nova. `.env.example:171-177` passa a citar as duas rotas.

### 10.7 App

```
apps/app/app/[locale]/(authenticated)/(admin)/admin/
  paths.ts, routes.tsx                       ← rota e item do menu (ícone ListRestartIcon)
  (pages)/jobs/(hooks)/useListFailedJobs.tsx
  (pages)/jobs/(hooks)/useRetryJob.tsx
  (pages)/jobs/(pages)/(home)/page.tsx
  (pages)/jobs/(pages)/(home)/loading.tsx
  (pages)/jobs/(pages)/(home)/FailedJobsClient.tsx
apps/app/shared/lib/queryKeys.ts             ← failedJobs: { all, list }
apps/app/shared/lib/panelTitles.ts           ← "/admin/jobs"
apps/app/shared/lib/pagination.ts            ← FAILED_JOBS_PAGE_SIZE = 20
```

Não há formulário.

### 10.8 i18n

`translations/apps/app/pages/admin/backgroundJobs.ts`, registrado em `admin/index.ts`:

```
backgroundJobs.list
  description, empty
  columns: { type, failedAt, error, attempts, actions }
  typeLabels: { welcomeEmail, waitlistConfirmation }
  errorLabels: { <um por JobErrorCode> }
  retry, retryLabel ("Tentar de novo: {type}, falhou em {date}"), retried
```

| Chave | pt-br | en | es |
|-------|-------|----|----|
| `admin.routes.platform.jobs.list` | Tarefas em segundo plano | Background jobs | Tareas en segundo plano |
| `retry` | Tentar de novo | Try again | Reintentar |
| `retried` | A tarefa voltou para a fila. Se falhar de novo, ela reaparece aqui. | The job is back in the queue. If it fails again, it will show up here. | La tarea volvió a la cola. Si falla otra vez, aparecerá aquí. |
| `empty` | Nenhuma tarefa falhou nos últimos 30 dias. | No jobs have failed in the last 30 days. | Ninguna tarea falló en los últimos 30 días. |
| `apiErrors.JOB_NOT_FOUND` | Esta tarefa não existe mais. | This job no longer exists. | Esta tarea ya no existe. |
| `apiErrors.JOB_NOT_RETRYABLE` | Esta tarefa já voltou para a fila. | This job is already back in the queue. | Esta tarea ya volvió a la cola. |
| `auditTrail.actionLabels["job.retry"]` | Tarefa em segundo plano repetida | Background job retried | Tarea en segundo plano reintentada |
| `account.security.activity.actions["job.retry"]` | Você repetiu uma tarefa em segundo plano | You retried a background job | Reintentaste una tarea en segundo plano |

### 10.9 Documentação

- `docs/FORKING.md`: linha de `CRON_SECRET` (:660), seção do cron (:757-779) com o trecho de `schedules` e como
  acrescentar um tipo de trabalho.
- `docs/PRE-PRODUCTION.md`: item 26, com as pendências abaixo, e o texto do item 23, que descreve um cron só.
- `docs/ROPA.md`: registros 13 e 14. `docs/BACKUP.md:46,135`: `job.expiresAt` na lista de TTL.

### 10.10 Ordem de implementação e commits

Um commit por linha, na branch `feat/background-job-queue`.

1. `feat(sdk): add background job contract and admin actions`
2. `feat(shared): add jobs log scope`
3. `feat(email): accept an idempotency key when sending`
4. `feat(api): add durable job queue with leases and retries` (com o índice e o teste de emulador)
5. `feat(api): send waitlist confirmation through the job queue`
6. `feat(api): send welcome email through the job queue`
7. `feat(api): run due jobs from a scheduled route` (com o `vercel.json`)
8. `feat(api): let admins list and retry failed jobs`
9. `feat(api): erase background jobs with the account`
10. `feat(app): add failed background jobs screen`
11. `feat(internationalization): add background jobs copy`
12. `docs: document background jobs setup and retention`
13. `docs(features): background-job-queue`

O typecheck da `api` e do `app` só fecha com os commits 8 e 11, porque a ação de auditoria nova entra no primeiro.
Os gates valem para a ponta da branch.

### 10.11 Pendências de infraestrutura

- [ ] `CRON_SECRET` na `apps/api` da Vercel, se o fork ainda não tem. Sem ele não há nova tentativa automática.
- [ ] Publicar o índice `job (status ASC, createdAt DESC)` antes de abrir a tela em produção.
- [ ] Opcional: trocar `crons` por `schedules` para repetir de hora em hora no Hobby (Vercel Schedules, beta).
- [ ] Opcional: TTL em `job.expiresAt` (exige Blaze). Só faz falta para quem não configura o cron.
- [ ] Depois do deploy, conferir a rota por `curl` e o cron no painel da Vercel. Envio real pela fila não rodou em
      nenhum ambiente.

---

## Decisões

| # | Decisão | Regra | Produto | Alternativa descartada |
|---|---------|-------|---------|------------------------|
| 1 | Firestore com cron, atrás de `JobQueue` | spec | não | Vercel Queues: em beta, e acopla o fork à Vercel |
| 2 | Admin repete pela tela, com auditoria sensível | spec | sim | lista só de leitura |
| 3 | Falhos por 30 dias | spec | sim | sem prazo |
| 4 | Concluídos por 7 dias | least_impact | não | apagar na hora: perde o rastro de "saiu?" logo após um relato |
| 5 | Agenda diária em `crons`; `schedules` documentado como opção | repo_pattern | sim | `schedules` de hora em hora por padrão: espera menor e também gratuito, mas em beta e com cota mensal por time |
| 6 | 5 tentativas: 5 min, 30 min, 2 h, 12 h | least_impact | não | mais tentativas: adiaria por dias o aviso ao admin no Hobby |
| 7 | Reserva de 15 minutos com `leaseId` | repo_pattern | não | trava global do cron: não cobre o `after()` |
| 8 | Entrada da lista e trabalho no mesmo lote | least_impact | não | segunda gravação: revela endereço novo pelo tempo e pode falhar sozinha |
| 9 | Boas-vindas marca `sent` depois do envio, com chave de idempotência derivada do conteúdo | spec | não | reservar antes: um processo morto perde o e-mail. Chave só com o id: 409 se nome ou idioma mudarem |
| 10 | Lista de espera guarda vários hashes | repo_pattern | não | trocar o hash: invalida um link que chegou |
| 11 | Falha ao registrar boas-vindas cai no envio direto | least_impact | não | responder erro: derrubaria a confirmação do e-mail |
| 12 | Trabalhos apagados dentro do passo `profile` | repo_pattern | não | passo novo: muda o relatório de exclusão sem ganho para quem lê |
| 13 | Fora da exportação de dados | repo_pattern | não | exportar estado de operação de até 30 dias |
| 14 | Nome "Tarefas em segundo plano", tela própria em `/admin/jobs` | spec | sim | "Fila" ou "Jobs": termo técnico; seção na home ou na auditoria |
| 15 | Sem confirmação antes de repetir | least_impact | sim | diálogo: a ação não destrói nada e o servidor recusa a repetição |
| 16 | Só os falhos aparecem; pendentes não | spec | sim | lista de todos os estados: fora do corte |
| 17 | Sem dependência nova e sem variável nova | policy | não | biblioteca de fila |

## Perguntas em aberto

Nenhuma. As dúvidas restantes são de fato, não de escolha, e estão em "Não confirmado".

## Referências não lidas

- <https://resend.com/docs/dashboard/emails/idempotency-keys> e <https://firebase.google.com/docs/firestore/ttl>:
  acesso negado nesta sessão.

## Fora de escopo, encontrado no caminho

- `translations/apps/app/pages/admin/routes/index.ts`: "Platforma" em pt-br e es (`platform.title`).
- `account-erasure.ts:223-261`: a exclusão de conta não remove a entrada da lista de espera do mesmo endereço.
- `apps/app/CLAUDE.md`, "Validação visual": manda quem altera a tela validar com `agent-browser`, o que contradiz a
  regra de ouro 11.
