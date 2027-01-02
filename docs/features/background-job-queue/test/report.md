# Relatório de QA: tarefas em segundo plano com nova tentativa

Executado em 2026-12-23 na branch `feat/background-job-queue`, contra emuladores e um servidor local no lugar da
Resend. Nenhum defeito de código confirmado. Gates verdes. Ficam sem verificação o envio real, o disparo pela Vercel
e o índice publicado.

## Gates

| Comando | Resultado |
|---------|-----------|
| `pnpm test` (root, JDK 21) | 15 de 15 tasks; 13 vieram do cache na última execução |
| `pnpm --filter api test` | 191 arquivos, 2890 testes |
| `pnpm --filter app test` | 223 arquivos, 2012 testes |
| `pnpm --filter @repo/internationalization test` | 8 arquivos, 74 testes |
| `pnpm --filter @repo/sdk test` | 8 arquivos, 43 testes |
| `pnpm --filter @repo/email test` | 8 arquivos, 261 testes |
| `pnpm --filter @repo/shared test` | 8 arquivos, 128 testes |
| `test:emulator` (dentro do `pnpm test`) | 20 arquivos, 439 testes |
| `pnpm turbo run typecheck` (api, app, sdk, email, shared, internationalization) | 6 de 6 |
| `pnpm check` | 1547 arquivos, nada a corrigir |
| `pnpm --filter api build` e `pnpm --filter app build` | os dois passam |

O `build` da `api` exige as três variáveis `FIREBASE_ADMIN_*`; usei uma chave RSA descartável, gerada em `/tmp` e
apagada depois.

A porta 8080 estava ocupada por um emulador de outro worktree. Para o `pnpm test`, troquei as portas do
`firebase.json` para 8180, 9199 e 9299 durante a execução e restaurei o arquivo com `git checkout`.

## Testes criados

| Arquivo | Casos novos |
|---------|-------------|
| `apps/api/__tests__/jobQueue.test.ts` | limpeza em vários lotes, parada aos 40 s, erro na limpeza, `job-threw` sem a mensagem |
| `apps/api/__tests__/welcomeEmail.test.ts` | conta sem nome, sem `NEXT_PUBLIC_APP_URL`, sem Resend |
| `apps/api/__tests__/jobsAdminRoutes.test.ts` | `400 PAGINATION_CURSOR_INVALID` |
| `apps/api/__tests__/jobQueue.emulator.test.ts` | paginação dos falhos, repetição simultânea, limpeza contra documento que voltou à fila, trabalho apagado durante a execução |
| `apps/app/__tests__/failedJobs.test.tsx` | toast de sucesso com recarga, "Carregar mais" |

Os quatro casos de emulador se justificam porque o objeto é a consulta paginada, a transação e a pré-condição
`lastUpdateTime` do Firestore. Um repositório mockado devolveria o que o teste mandasse. O resto ficou em unitário,
rota mockada ou componente. SDK, `sendEmail`, cron, política, mapper e lista de espera já tinham cobertura e não
ganharam casos.

## Verificar no `/test`

| Item | Veredito | O que medi |
|------|----------|------------|
| 1. Ciclo de falha e recuperação | confirmado | `pending`, 1 tentativa, `dueAt` em 4,94 min; depois 30, 120 e 720 min; na quinta, `failed`, expira em 30 dias. Recuperação: `done` na segunda tentativa, expira em 7 dias. Usei um servidor local com 500 no lugar do token inválido, então nada saiu para a Resend |
| 2. Limpeza de 250 | confirmado | `purged: 250`; o `pending` e o `failed` recente continuaram |
| 3. Pré-condição da limpeza | confirmado | teste de emulador: o lote é recusado e o documento fica `pending` |
| 4. Exclusão de conta | confirmado | `POST /account/deletion` com trabalho `pending`: 0 trabalhos, 0 perfis, conta de Auth removida |
| 5. Reserva vencida | confirmado | com 4 tentativas executou e terminou `done` (5); com 5 virou `failed` `LEASE_EXPIRED` |
| 6. Cron por `curl` | confirmado | 401 sem cabeçalho e com segredo errado; 503 sem a variável; duas chamadas paralelas: uma `done`, outra `skipped`, 1 e-mail |
| 7. `GET /jobs/failed` no emulador | confirmado | 25 falhos: 20 e depois 5, sem repetição; na tela, 60 linhas em três páginas |
| 8. Retry em duas abas | confirmado | a segunda mostrou "Esta tarefa já voltou para a fila." e recarregou; um evento por repetição aceita. Na API, duas chamadas paralelas deram 200 e 409 |
| 9. Tela `/admin/jobs` | confirmado | ver "Tela". Em 375 px o botão começa em x = 739 px; depois de rolar a tabela fica entre 220 e 343 px |
| 10. Tempo de resposta | confirmado, sem demora perceptível | login social que agenda o boas-vindas: 168 ms (os seguintes, 30 e 19 ms). Confirmação por código: 256 ms com o provedor demorando 2,5 s. Medido em `next dev` contra emulador; a latência do Firestore real não foi medida |
| 11. Builds | confirmado | os dois passam |

Do handoff, fora da lista acima: resposta da inscrição igual para endereço novo, repetido e robô (confirmado) e
impersonação redirecionando a tela (confirmado). O que depende de infraestrutura externa é impossível de verificar
aqui.

## Critérios de aceite

PASS 22, FALHOU 0, não verificável 2.

| Critério | Status | Meio |
|----------|--------|------|
| Inscrição registra o trabalho junto da entrada | PASS | emulador, e2e (`payload` só com `entryId`) |
| Resposta não revela endereço existente | PASS | e2e |
| Primeira tentativa após a resposta | PASS | e2e |
| Falha do provedor deixa pendente | PASS | e2e |
| 5 tentativas | PASS | e2e; falha definitiva por unit |
| Execuções simultâneas, um envio | PASS | e2e, emulador |
| Processo que morre | PASS | e2e |
| Processo atrasado não sobrescreve | PASS | emulador |
| Boas-vindas sai uma vez | PASS | e2e para código e login social; confirmação por link e conta criada pelo admin por unit e rota |
| Falha ao registrar não derruba | PASS | unit |
| Conta não confirmada recebe depois | PASS | e2e |
| Link de saída | PASS | e2e (link de tentativa falha e `tokenHash` antigo) |
| Cron exige o segredo | PASS | e2e, rota |
| Vencidos apagados | PASS | e2e, unit, emulador |
| Admin vê os falhos | PASS | e2e, componente |
| Admin tenta de novo | PASS | e2e, rota |
| Clique duplo e duas abas | PASS | e2e, componente |
| Não admin não acessa | PASS | e2e, rota |
| Exclusão de conta | PASS | e2e; trabalho em execução por emulador |
| Sem Resend segue como antes | PASS | e2e; sem `NEXT_PUBLIC_WEB_URL` por teste existente |
| Três idiomas | PASS | e2e, paridade |
| Tema, celular, teclado, estados | PASS | e2e |
| Envio real e disparo pela Vercel | não verificável | depende de deploy |
| Índice publicado | não verificável | depende do projeto Firebase real |

## Tela

O que vence a tela é o par tipo e erro de cada linha.

- Desktop 1440 px, claro e escuro, pt-br, en e es: título da aba, item de menu, colunas, erros e botão traduzidos.
  Código desconhecido aparece como `UNEXPECTED` com o texto genérico.
- Contraste medido no claro e no escuro: descrição 5,76 e 7,81; cabeçalho 5,57 e 6,88; data e código 6,02 e 7,32;
  botão 17,76 e 13,63.
- 375 px: a página não rola na horizontal, a tabela rola dentro do cartão, o menu lateral mostra o item novo.
- Teclado: o Tab chega ao primeiro "Tentar de novo" com anel de foco visível.
- Carregando: com a `api` suspensa, a navegação pelo menu mostrou o esqueleto. Vazio: a frase nos três idiomas.
  Erro: "Um erro inesperado aconteceu" com "Tentar de novo", que recuperou a lista quando a `api` voltou.
- Pior caso: tipo de 51 caracteres sem espaço, 999999 tentativas e `failedAt` nulo, sem estouro em 375 px.
- "Carregar mais": com a ferramenta de automação, o clique se perdeu duas vezes enquanto a rolagem suave ainda
  andava. Com a página parada, 20, 40, 60 e o botão some.
- Sem animação nova no diff.
- A ação nova na atividade da conta (`account.security.activity.actions["job.retry"]`) não aparece em tela alguma
  que percorri: a área do admin não tem a lista de atividade, e o evento não aponta um usuário comum. Só a paridade
  de textos a cobre.

## Impeccable

Só `audit`, por leitura mais as medidas acima. Não há `docs/product/` neste repo. Não rodei `critique` nem gravei o
relatório da skill, que escreveria arquivo no projeto.

| Dimensão | Nota |
|----------|------|
| Acessibilidade | 3 |
| Performance | 4 |
| Tema | 4 |
| Responsivo | 3 |
| Integridade da implementação | 4 |
| Total | 18/20 |

Nenhum P0 ou P1. O detector da skill rodou só por regex e não apontou nada. O `sloplint` repete 1 FAIL e 2 REFLEX do
gate 26 (foco, `:active`, `:disabled`); o foco foi visto na tela, então o FAIL é falso positivo. A rodada com `--url`
não foi feita porque a tela exige sessão.

### Sugestões de design (não bloqueiam)

- P2: em 375 px a ação fica fora da área visível.
- P3: botão de 124 x 32 px, acima do mínimo AA de 24 e abaixo de 44.
- P3: a auditoria mostra o alvo como `waitlistConfirmation`, sem tradução (já registrado na revisão).
- P3: o toast do 409 anexa "Código do erro: <uuid>". É o comportamento geral do tratamento de erro, não desta entrega.

## Lacunas herdadas

| Lacuna | Veredito |
|--------|----------|
| `proxy.ts` limitar o `POST` do retry | fora de escopo: a regra vale por método e não mudou |
| `listFailedPage` e `requeueFailed` no emulador | fechada |
| Envio real e disparo pela Vercel | aberta: depende de deploy |
| Limpeza com vários lotes, parada aos 40 s, erro que não derruba | fechada |
| Pré-condição de `purgeExpired` | fechada |
| `job-threw` sem a mensagem | fechada |
| `scheduleWelcomeEmail` sem Resend | fechada |
| Boas-vindas sem `displayName` e sem `NEXT_PUBLIC_APP_URL` | fechada |

## Pendências de infraestrutura

Estão em `docs/PRE-PRODUCTION.md`, item 26.

- `CRON_SECRET` na `apps/api` publicada.
- Publicar o índice `job (status ASC, createdAt DESC)`.
- Opcionais: `schedules` para repetir de hora em hora e TTL em `job.expiresAt`.
- Depois do deploy, conferir a rota e o cron e fazer um envio real.
- Antes de recomendar a agenda de hora em hora, confirmar o que a Resend faz com uma chave de idempotência cujo
  pedido falhou.

## Ambiente do e2e

Subi, em portas livres: `api` 3102, `app` 3100, emuladores de Auth 9199, Firestore 8180 e Storage 9299 (configuração
copiada para `/tmp`) e o servidor no lugar da Resend em 8899. Não reutilizei serviço algum. O emulador em 8080 e os
servidores de outros worktrees ficaram como estavam.

Derrubei tudo o que subi e fechei a sessão do `agent-browser`. As portas 3100, 3102, 8899, 8180, 9199 e 9299 ficaram
livres. Apaguei os arquivos temporários.

## Dados criados

Só nos emuladores, apagados junto com o processo: as contas do seed, `qa-jobs-welcome@example.com`,
`qa-jobs-social@example.com` e `qa-jobs-delete@example.com` (excluída no teste), inscrições `qa-jobs-*@example.com` e
documentos `job` semeados. Nada em projeto Firebase, Resend ou Stripe real.

Prints em `test/e2e/` (ignorados pelo git) e 10 enviados ao board: `/admin/jobs` em desktop e 375 px, vazia e com
erro, e a auditoria, cada um em claro e escuro.
