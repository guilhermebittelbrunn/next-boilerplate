# Revisão: tarefas em segundo plano com nova tentativa

Revisão de `git diff origin/main...HEAD` (82 arquivos) contra `docs/review-checklist.md`, em 2026-12-23. Nada
bloqueante. Cinco problemas de código ou de documentação foram corrigidos; os commits estão no fim deste arquivo.
A suíte de testes não rodou depois das correções; isso é do `/test`.

## Branch

`feat/background-job-queue`, nomeada pelo board e reutilizada. Passou no regex de validação (`branch OK`).
`origin/main` já está contida nela.

## Achados

| Severidade | Onde | Problema | Ação |
|------------|------|----------|------|
| 🟡 | `apps/api/(shared)/lib/jobs/queue.ts` (`runDueJobs`) | o cron apagava no máximo 100 trabalhos expirados por dia. Um fork com 300 inscrições por dia acumularia 200 documentos por dia, e o prazo de 7 dias do `docs/ROPA.md` deixaria de valer | corrigido: lotes de 100 até esvaziar ou até o limite de 40 s |
| 🟡 | `apps/api/(shared)/repositories/job.repository.ts` (`purgeExpired`) | a limpeza lia os expirados e apagava sem conferir. Um falho no 30º dia, repetido pelo admin entre a leitura e o lote, respondia 200, entrava na auditoria e era apagado antes de rodar | corrigido: cada exclusão exige o `updateTime` lido. Se um documento mudou, o lote é recusado e fica para o próximo cron |
| 🟡 | `apps/api/(shared)/lib/account-erasure.ts:251-255` | apagar os trabalhos vinha antes de apagar o perfil, no mesmo passo. Uma falha na coleção `job` deixava o perfil no banco, e o passo seguinte apagava a conta no Firebase Auth: a pessoa não conseguiria entrar para pedir de novo | corrigido: os trabalhos são apagados depois do perfil. Se falhar, sobra um documento com o uid, que termina `obsolete` |
| 🟡 | `docs/PRE-PRODUCTION.md` (item 26), `docs/FORKING.md`, `docs/ROPA.md`, `apps/api/.env.example` | os textos diziam que, sem `CRON_SECRET`, restava a repetição pelo admin. A falha temporária deixa o trabalho `pending`, e `/admin/jobs` lista só `failed`. Os prazos de 7 e 30 dias também dependem do cron ou de uma TTL | corrigido nos quatro arquivos |
| 🟡 | `apps/api/(shared)/lib/jobs/queue.ts` (`execute`) | exceção no handler virava `UNEXPECTED` sem nenhum registro da causa. O admin via "Erro inesperado" e o log não ajudava | corrigido: evento `job-threw` com tipo, id e o código ou nome do erro. A mensagem fica de fora porque pode trazer endereço |
| 🟢 | `apps/app/__tests__/failedJobs.test.tsx` | `cleanup()` repetia o que o `vitest.setup.ts` já faz | corrigido |
| 🟢 | `docs/FORKING.md`, "Tarefas em segundo plano" | o roteiro de tipo novo não dizia que `subjectId` precisa ser o uid. Com o id do perfil, a exclusão de conta não acharia os trabalhos | corrigido |
| 🟢 | `job.repository.ts` (`enqueue`) | boas-vindas `failed` volta a `pending` quando a pessoa entra de novo por login social. A linha some da tela do admin, e cinco novas tentativas começam | mantido: está na decisão da seção 4.4 do plano, e o envio se recupera sozinho quando a causa foi corrigida |
| 🟢 | `job.repository.ts` (`enqueue`) | gatilho que chega com o boas-vindas `running` é ignorado. Se aquela execução leu a conta antes da confirmação do e-mail, termina `obsolete` e o envio não sai | mantido: a janela é a duração de um handler. O handoff já registra |
| 🟢 | `waitlist-confirmation.ts` | se o provedor aceita e o resultado não é gravado, a pessoa recebe dois e-mails, ambos com link válido | mantido: o token muda a cada tentativa, então a chave de idempotência não serve |
| 🟢 | tela de auditoria | o alvo do evento `job.retry` aparece como `welcomeEmail`, sem tradução | mantido: a coluna mostra o rótulo gravado |

Conferido e correto por leitura:

- `claim` e `settle` rodam em transação. Quem perdeu a reserva não grava, e documento apagado no meio é ignorado.
- A tentativa conta no início. Reserva vencida na quinta vira `failed` com `LEASE_EXPIRED`, então nada fica preso em
  `running` enquanto o cron roda. A reserva de 15 minutos é maior que os 800 s do Pro.
- `requeueFailed` é transacional: o segundo pedido recebe 409, e só o primeiro grava auditoria.
- `expiresAt` e `dueAt` são `Date`, gravados como `Timestamp`. Ativos têm `expiresAt: null` e não entram na limpeza
  nem numa TTL.
- O índice `job (status ASC, createdAt DESC)` corresponde ao `paginate`. As outras consultas usam campo único.
- `scheduleWelcomeEmail` não lança: falha ao gravar cai no envio direto. Na lista de espera, entrada e trabalho vão
  no mesmo lote.
- Resend com variável malformada não cria um erro novo nas rotas: o `env.ts` já recusa o módulo na importação.

### Segurança (`security-audit`, modo de orientação)

Nenhum achado com principal, recurso e efeito concretos.

- `GET /cron/jobs`: 503 sem segredo, 401 com segredo errado, comparação em tempo constante já existente.
- `jobs/failed` e `jobs/[id]/retry`: `requireAdminApi`; mutação recusada durante impersonação; limite padrão do proxy.
- O documento guarda uid ou hash do e-mail e um código de lista fechada. Token, e-mail e mensagem do provedor não
  entram, e o DTO omite `payload`, `subjectId` e `leaseId`.
- Token de saída: 256 bits, só o hash no banco, gravado antes do envio.
- `firestore.rules` nega a coleção nova por padrão.

### Interface

`FailedJobsClient.tsx` segue a composição da auditoria. `web-design-guidelines` não rendeu correção: botão com
`aria-label` que contém o texto visível, `tabular-nums` herdado da `Table`, código com `translate="no"`, estados de
carregando, vazio e erro presentes. O `sloplint` repete 1 `FAIL` e 2 `REFLEX` do gate 26, falsos positivos: foco,
`active` e `disabled` vêm do `Button` (`button.tsx:8`). O handoff responde as seis perguntas do `DESIGN.md` e lista as
skills puladas com motivo.

## Corte de MVP da spec

| Item | No código |
|------|-----------|
| registro e primeira tentativa após a resposta | `enqueue`/`stage` e `after(() => jobQueue.run(id))` |
| repetição pelo cron, espera crescente, máximo | `policy.ts`: 5, 30, 120 e 720 min, 5 tentativas |
| exclusão mútua | `claim` com `leaseId` |
| marcado como falho | `failedFields` |
| admin vê e repete | `/admin/jobs`, `jobs/failed`, `jobs/[id]/retry`, auditoria |
| dois consumidores | lista de espera e boas-vindas nas três rotas de `auth` |
| concluídos expiram | `purgeExpired`, com `CRON_SECRET`; ou TTL |

Sem divergência de escopo.

## Correções aplicadas

| Arquivo | Mudança |
|---------|---------|
| `apps/api/(shared)/lib/jobs/queue.ts` | limpeza em lotes que não derruba o cron (`job-purge-failed`), log `job-threw` |
| `apps/api/(shared)/lib/jobs/policy.ts` | `JOB_PURGE_PER_RUN` virou `JOB_PURGE_BATCH` |
| `apps/api/(shared)/repositories/job.repository.ts` | pré-condição `lastUpdateTime` na exclusão |
| `apps/api/(shared)/lib/account-erasure.ts` | perfil antes dos trabalhos |
| `apps/api/__tests__/accountErasure.test.ts` | ordem esperada acompanha a mudança; nenhuma asserção saiu |
| `apps/app/__tests__/failedJobs.test.tsx` | sem `cleanup()` redundante |
| `apps/api/.env.example`, `docs/{FORKING,PRE-PRODUCTION,ROPA}.md` | comportamento sem `CRON_SECRET`, `subjectId` e caminhos novos no ROPA |

Mudança de comportamento: falha na limpeza não responde mais 500 no cron. As contagens saem, com `purged` parcial, e o
log registra o motivo.

## Raio de impacto

- `AuditAction.JOB_RETRY`: `AUDIT_ACTION_LEVEL` e os rótulos de auditoria e de atividade da conta estão completos.
- `sendEmail`: a chave é opcional. Os outros envios chamam a Resend com um argumento, como antes.
- `waitlistEntryRepository.join` e `leaveByTokenHash` mudaram de assinatura; só as duas rotas da lista os usam.
- `claimWelcomeEmail`, `releaseWelcomeEmail` e `deliverWelcomeEmailOnce` saíram, e o typecheck da `api` passa.
- Todo fork com deploy na Vercel ganha um segundo cron diário, que responde 503 sem `CRON_SECRET`.
- Reverter o deploy quebra os links de saída emitidos pela versão nova até ela voltar (`tokenHashes`).

## Verificar no `/test`

1. **Maior risco: ciclo de falha e recuperação.** Token inválido da Resend no `.env` local e inscrição na lista:
   `job` com `pending`, `attempts: 1`, `PROVIDER_ERROR` e `dueAt` cerca de 5 min à frente. Voltar o `dueAt` no
   emulador e chamar o cron: `attempts: 2`. Repetir até `failed` na quinta, com `expiresAt` 30 dias à frente.
2. **Limpeza alterada nesta revisão.** No emulador, 250 trabalhos `done` com `expiresAt` no passado e uma chamada ao
   cron: `purged: 250`. Um trabalho `pending` e um `failed` recente continuam lá.
3. **Pré-condição da limpeza.** No emulador, alterar um documento expirado entre a leitura e o commit: ele sobrevive.
4. **Exclusão de conta.** Rodar `accountErasure.test.ts` e excluir uma conta com trabalho `pending`: perfil e `job`
   somem.
5. **Reserva vencida.** Documento `running` com `dueAt` no passado: `attempts: 4` executa; `attempts: 5` vira
   `failed` com `LEASE_EXPIRED`.
6. **Cron por `curl`.** Sem cabeçalho e com segredo errado, 401; sem a variável, 503; duas chamadas em paralelo com
   um vencido, um envio.
7. **`GET /jobs/failed` contra o emulador**, com mais de 20 falhos e "carregar mais". A consulta só foi testada com
   repositório mockado.
8. **Retry em duas abas.** A segunda recebe 409 traduzido e recarrega; um evento `job.retry` na auditoria.
9. **Tela `/admin/jobs`.** Claro, escuro, 375 px, três idiomas, vazio, carregando, erro, título da aba e menu no
   celular. Conferir se o botão fora da vista em 375 px é alcançável por rolagem.
10. **Tempo de resposta.** Login social com boas-vindas pendente e confirmação por código agora esperam uma
    transação do Firestore.
11. **`pnpm --filter api build` e `pnpm --filter app build`.** O handoff não rodou nenhum dos dois.

## Lacunas de teste

| Lacuna | Veredito |
|--------|----------|
| `proxy.ts` limitar o `POST` do retry (handoff) | fora de escopo: a regra é genérica por método e não mudou |
| `listFailedPage` e `requeueFailed` no emulador (handoff) | continua aberta |
| envio real e disparo pela Vercel (handoff) | continua aberta, depende de deploy |
| limpeza com mais de um lote, parada pelos 40 s e erro que não derruba o resumo | nova |
| pré-condição de `purgeExpired` com documento alterado | nova, no emulador |
| `job-threw` registra código ou nome, nunca a mensagem | nova |
| `scheduleWelcomeEmail` sem Resend não grava nem agenda nada | nova: o caso existia para `deliverWelcomeEmailOnce` e saiu com ela |
| boas-vindas sem `displayName` e sem `NEXT_PUBLIC_APP_URL` | nova: caso perdido na mesma remoção |

## Decisões tomadas sem perguntar

| Decisão | Regra | Produto |
|---------|-------|---------|
| documentar que pendentes sem `CRON_SECRET` não aparecem, em vez de listá-los na tela | spec (só falhos no corte) | sim |
| manter o rearme do boas-vindas falho no login social | least_impact | não |
| apagar os trabalhos depois do perfil, no mesmo passo | least_impact | não |
| falha na limpeza vira log e não 500 | least_impact | não |

## Gates

| Comando | Resultado |
|---------|-----------|
| `pnpm check` | 1547 arquivos, nada a corrigir |
| `pnpm turbo run typecheck` em `api`, `app`, `sdk`, `email`, `shared`, `internationalization` | 6 de 6 |
| `pnpm --filter @repo/internationalization test` | 8 arquivos, 74 testes |

## Plano de commits

1. `fix(api): drain expired jobs and log why a handler threw`: `queue.ts`, `policy.ts`, `job.repository.ts`
2. `fix(api): erase the profile before its background jobs`: `account-erasure.ts`, `accountErasure.test.ts`
3. `docs(api): explain background jobs without the cron secret`: `.env.example`
4. `test(app): drop redundant cleanup from failed jobs test`: `failedJobs.test.tsx`
5. `docs: correct background jobs behaviour without the cron secret`: `FORKING.md`, `PRE-PRODUCTION.md`, `ROPA.md`
6. `docs(features): background-job-queue`: `review/review.md`, `STATE.md`

## Commits realizados

- `72b95ca8` fix(api): drain expired jobs and log why a handler threw
- `2c9ec239` fix(api): erase the profile before its background jobs
- `e3114277` docs(api): explain background jobs without the cron secret
- `059f947d` test(app): drop redundant cleanup from failed jobs test
- `f8be1262` docs: correct background jobs behaviour without the cron secret

O commit `docs(features): background-job-queue` leva este arquivo e o `STATE.md`. Todos vão para
`origin/feat/background-job-queue` no mesmo push.
