# Handoff: tarefas em segundo plano com nova tentativa

A confirmação da lista de espera e o boas-vindas agora viram um documento em `job`, com primeira tentativa em
`after()`, repetição por `GET /cron/jobs` e tela `/admin/jobs` para os falhos. O corte de MVP do plano foi
implementado inteiro. Nada foi commitado.

## Blueprint e arquivos

| Item | Arquivos |
|------|----------|
| 10.1 SDK | `packages/sdk/src/types/job/{job,index}.ts`, `types/index.ts`, `types/audit/audit.ts`, `actions/job/action.ts`, `client/index.ts`, `__tests__/jobAction.test.ts` |
| 10.2 shared e email | `packages/shared/utils/helpers/log.ts`, `packages/email/index.ts`, `__tests__/sendEmail.test.ts` |
| 10.3 fila | `apps/api/(shared)/lib/jobs/{types,policy,handlers,queue}.ts`, `mappers/job.mapper.ts`, `repositories/job.repository.ts`, `firestore.indexes.json` |
| 10.4 consumidores | `lib/{waitlist-confirmation,welcome-email,schedule-welcome-email}.ts`, `lib/{waitlist,lifecycle-email-delivery}.ts`, `repositories/{waitlist-entry,user}.repository.ts`, rotas `waitlist`, `waitlist/leave` e as três de `auth` |
| 10.5 rotas | `app/(routes)/cron/jobs`, `jobs/failed`, `jobs/[id]/retry`, `lib/audit-level.ts` |
| 4.x exclusão | `lib/account-erasure.ts` |
| 10.6 infra | `apps/api/vercel.json`, `apps/api/.env.example` |
| 10.7 app | `admin/(pages)/jobs/**`, `admin/{paths,routes}`, `shared/lib/{queryKeys,panelTitles,pagination}.ts`, `__tests__/failedJobs.test.tsx` |
| 10.8 i18n | `pages/admin/backgroundJobs.ts`, `admin/index.ts`, `admin/routes/index.ts`, `admin/auditTrail.ts`, `common/account.ts`, `packages/shared/utils.ts` |
| 10.9 docs | `docs/{FORKING,PRE-PRODUCTION,ROPA,BACKUP}.md` |

## Contrato

`apiClient.job.listFailed(PageQuery)` e `apiClient.job.retry(id)`; `FailedJobDTO`, `JobType`, `JobErrorCode`.
`AuditAction.JOB_RETRY` e `AuditTargetType.JOB` são valores novos: quem usa `Record<AuditAction, …>` precisa do
mapa completo (o typecheck de `api` e `app` passa). Nenhum campo existente saiu.

Códigos de erro novos, com `apiErrors` em pt-br, en e es: `JOB_NOT_FOUND` (404) e `JOB_NOT_RETRYABLE` (409).

## Desvios do plano

- A fila não expõe `stage`. `waitlistEntryRepository.join` chama `jobRepository.stage` direto, porque passar pela
  fila fecharia o ciclo repositório, fila, handlers, repositório.
- `jobRepository.create` do plano se chama `enqueue`: `create` colide com a assinatura do `BaseRepository`.
- `scheduleWelcomeEmail` ficou em `schedule-welcome-email.ts`, alternativa que o próprio plano previa.
- `claim` exige `dueAt <= agora` também para `pending`. Um segundo gatilho não fura a espera da nova tentativa.
- A tela recarrega a lista depois de qualquer resposta do retry (`onSettled`), não só nos dois códigos citados.
- `retry` não valida o id na rota: `requeueFailed` já devolve `missing` para id inutilizável.
- `send` da Resend só recebe o segundo argumento quando há chave.

## Atalhos deliberados

- O log `job-failed` por `LEASE_EXPIRED` não traz o tipo, só o id. Se precisar filtrar por tipo, `claim` passa a
  devolvê-lo.
- `runDueJobs` executa um trabalho por vez, até 25 por execução. Com mais volume que isso por dia, a fila cresce;
  o caminho é encurtar a agenda ou trocar o `JobQueue` por um serviço.
- Boas-vindas com trabalho `running` é mantido como está. Se essa execução terminar `obsolete` enquanto a pessoa
  confirma o e-mail, o envio só volta no próximo gatilho.
- A exclusão de usuário pelo admin (`DELETE /users/[id]`) não apaga os trabalhos. O plano só pede a exclusão pelo
  titular; o trabalho termina `obsolete` e expira.

## Resend: o que foi conferido

Lido em 2026-12-23 em <https://resend.com/docs/dashboard/emails/idempotency-keys>: a chave vale 24 horas; o
mesmo pedido devolve a mesma resposta sem novo envio; chave igual com corpo diferente dá `409
invalid_idempotent_request`; pedido concorrente dá `409 concurrent_idempotent_requests`.

A página não diz se um pedido que **falhou** também é repetido dentro das 24 horas. Continua pendente. Com o cron
diário não bloqueia; antes de recomendar a agenda de hora em hora, conferir.

## Tela nova: hallmark

`/admin/jobs`, escopo app, `docs/DESIGN.md` como sistema travado: composição de `admin/audit` (`Header`,
`Container`, `PageHeader`, `Table`, `LoadErrorState`), sem filtro, botão `outline` `sm` por linha, sem animação.

`sloplint --scope app` nos `.tsx` da tela e em `routes.tsx`: 1 `FAIL`, 2 `REFLEX`, 0 `WARN`. Os três são do gate
26 (foco, active e disabled ausentes) em `FailedJobsClient.tsx`, e foram dispensados: o lint lê só o arquivo, e
os estados vêm do `Button` do design system (`focus-visible:ring-[3px]`, `pressable`, `disabled:opacity-50`,
conferidos por `grep` em `button.tsx`). Nada foi corrigido no código.

## Skills de design

| Skill | Efeito |
|-------|--------|
| `hallmark` | manteve a composição da auditoria; o lint está acima |
| `break-ui` | revisão por leitura, sem toggle de dados. Sem correção; o ponto aberto é a ação fora da vista em 375 px (abaixo) |
| `web-design-guidelines` | regras lidas em `references/command.md`; botão com `aria-label` por linha e `translate="no"` no código do erro |
| `humanizer` | redação deste arquivo e dos trechos de `docs/` |
| `brainstorming`, `frontend-design`, `ui-ux-pro-max`, `design-taste-frontend-v1`, `find-animation-opportunities`, `ask-sonner` | não repetidas: já decidiram a tela na análise (plano, seção 5) |
| `anti-ui-slop`, `emil-design-eng`, `thinkui-anti-slop` | **não carregadas**. A tela reusa os componentes da auditoria sem estilo novo de interação. O `/review` pode cobrar |
| `animate`, `choreograph`, `review-animations` | não houve animação no diff |
| `mobile-native`, `pick-ui-library` | sem gesto, teclado virtual ou biblioteca nova |

Gate da seção 5 do `DESIGN.md`: específico, sim (tipo e erro da fila deste produto); evidência, passo pulado (sem
chave de ThinkUI); estados, vazio e erro em teste de componente, nenhum renderizado; conteúdo, sem dado falso no
markup; hierarquia, tipo e erro da linha; limites, nada foi renderizado.

## Validação

| Comando | Resultado |
|---------|-----------|
| `pnpm check` | 1547 arquivos, sem correção pendente |
| `pnpm turbo run lint typecheck test` | 30 de 30 tasks, sem cache |
| `pnpm --filter api test` | 191 arquivos, 2881 testes |
| `pnpm --filter app test` | 223 arquivos |
| `pnpm --filter @repo/internationalization test` | 8 arquivos, 74 testes |
| `test:emulator` (JDK 21) | 20 arquivos, 435 testes, incluindo os 6 de `jobQueue.emulator.test.ts` |

O emulador de Firestore usado foi um que já estava de pé na porta 8080 (processo órfão de 2026-12-11), mantido
assim. O de Storage foi subido só para a execução e encerrou junto.

O teste de emulador mede: duas reservas simultâneas dão uma (4 rodadas); resultado com `leaseId` antigo é
ignorado; concluído sai da consulta de vencidos e é apagado ao expirar; chave repetida mantém aberto e rearma
concluído; entrada e trabalho entram juntos; `tokenHashes` e `tokenHash` antigo removem a entrada.

Não houve smoke com app no ar nem `next build`.

## A verificar no `/test`

- `/admin/jobs` com três falhos (um com código desconhecido): claro, escuro, 375 px, três idiomas, título da aba,
  item do menu no desktop e no celular.
- Em 375 px o botão "Tentar de novo" deve ficar fora da área visível, alcançável por rolagem horizontal da tabela.
- Vazio, carregando e erro renderizados; "Atualizar"; "carregar mais" com mais de 20 falhos.
- Retry: toast, linha some, evento `job.retry` na auditoria; duas abas dão 409 com texto traduzido.
- Inscrição na lista com token inválido da Resend: trabalho `pending`, `attempts: 1`, `PROVIDER_ERROR`, `dueAt`
  cerca de 5 min à frente; resposta igual para endereço novo e repetido.
- `curl` no `GET /cron/jobs` sem cabeçalho, com segredo errado e certo; duas chamadas em paralelo.
- `jobs/failed` contra o emulador (a consulta paginada só foi testada com repositório mockado).
- Login social não passou a demorar de forma perceptível: a rota agora espera a gravação do trabalho.
- Impersonação redireciona a tela.

## Lacunas de teste

- `proxy.ts` limitar o `POST` do retry: não testado.
- `listFailedPage` e `requeueFailed` não têm caso no emulador.
- Envio real e disparo pela Vercel: fora do alcance local.

## Pendências de infraestrutura

`docs/PRE-PRODUCTION.md`, item 26: `CRON_SECRET`, índice `job (status ASC, createdAt DESC)`, `schedules` e TTL
opcionais, conferência da rota e do cron depois do deploy. Nenhuma variável de ambiente nova.
