---
id: background-job-queue
title: Tarefas em segundo plano com nova tentativa
status: done
value: médio
effort: M
audience: dx
area: [apps/api, apps/app, packages/sdk, packages/internationalization]
mode: ambos
depends_on: []
contends_on: [firestore.indexes.json, apps/api/vercel.json]
feature: background-job-queue
updated: 2026-12-23
---

# Tarefas em segundo plano com nova tentativa

> **Resumo**
> - **O quê:** trabalhos importantes ficam registrados, são repetidos se falharem e podem ser vistos pelo admin.
> - **Por quê:** hoje um e-mail que falha depois da resposta se perde, e só o log sabe.
> - **Status:** `done` · valor médio · esforço M · dx
> - **Próximo passo:** abrir a PR

## Problema

Parte do trabalho da API acontece depois da resposta. Se o provedor de e-mail oscila nesse momento, a mensagem não sai.
A pessoa acha que o produto falhou, e o dono do fork não fica sabendo. Importação grande, chamada de IA e integração
externa trariam o mesmo problema.

## O que já existe no repo

- `apps/api/app/(routes)/auth/password/reset-request/route.ts:27`: envio dentro de `after()`; a falha vira só log.
- `apps/api/app/(routes)/waitlist/route.ts:65`: confirmação da lista de espera no mesmo padrão. O erro é engolido em
  `apps/api/(shared)/lib/waitlist.ts:69`.
- `apps/api/app/(routes)/auth/email-verification/confirm/route.ts:109`: boas-vindas no mesmo padrão. O mesmo envio parte
  também de `auth/email-verification/code/confirm/route.ts:112` e de `auth/sign-in/provider/route.ts:80`.
- `apps/api/(shared)/lib/lifecycle-email-delivery.ts`: as boas-vindas já reservam o envio antes de mandar e devolvem a
  reserva se ele falhar. Isso evita duplicata, mas ninguém tenta de novo.
- `apps/api/app/(routes)/cron/reengagement/route.ts:22`: cron autenticado por segredo, com um único trabalho.
- `apps/api/vercel.json`: agenda esse cron uma vez por dia.
- **Lacuna:** registro durável, nova tentativa, limite de tentativas e visão das falhas.

O core recusou antes uma infraestrutura de jobs por falta de consumidor. Aqui há consumidores reais: os envios acima.

## Evidência de mercado

- Coletada em 2026-12-23, sem nota gravada em `reference/research/`.
- O guia do Next.js diz que o callback de `after()` não é repetido nem salvo. Quando perder o trabalho for um defeito,
  indica um workflow durável.
- Prevalência: 2 de 3 kits lidos citam tarefas em segundo plano (Supastarter e Open SaaS). O Makerkit cita só no kit
  para Cloudflare.
- O Vercel Queues está em beta em todos os planos e entrega ao menos uma vez.
- Fontes: <https://nextjs.org/docs/app/guides/background-jobs> · <https://supastarter.dev/> ·
  <https://docs.opensaas.sh/> · <https://vercel.com/docs/queues> · <https://vercel.com/docs/schedules/limits> ·
  <https://vercel.com/docs/cron-jobs/usage-and-pricing>

## Proposta — corte de MVP

- [ ] O código registra um trabalho com tipo e dados mínimos, e a primeira tentativa ocorre logo após a resposta.
- [ ] Um trabalho que falha é repetido pelo cron, com espera crescente e número máximo de tentativas.
- [ ] Dois processos não executam o mesmo trabalho ao mesmo tempo.
- [ ] Esgotadas as tentativas, ele fica marcado como falho.
- [ ] O admin vê os falhos, com tipo, horário e código do erro, e pode tentar de novo.
- [ ] A confirmação da lista de espera e as boas-vindas usam o mecanismo.
- [ ] Trabalhos concluídos expiram sozinhos.

### Fora do corte

- Trabalho com várias etapas, prioridade e agendamento por usuário.
- Processamento mais longo que a duração máxima de uma função.
- Redefinição de senha: o link é sensível e expira. Só entra se puder ser recriado a cada tentativa, sem ser gravado.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | leitura dos falhos e nova tentativa, só para admin |
| `apps/api` | registro, execução, rota de cron e dois consumidores |
| `apps/app` | lista de falhos no painel admin |
| `apps/web` | N/A |
| `packages/*` | textos e `apiErrors` nos três idiomas |
| Infra/env | coleção com expiração, índice novo e o segredo de cron já existente |

## Riscos e trade-offs

- A execução pode se repetir. Cada trabalho precisa tolerar isso, ou a pessoa recebe e-mail duplicado.
- No plano gratuito, a nova tentativa pode demorar até um dia. A página do Vercel Cron Jobs, que o repo usa hoje, limita
  o Hobby a uma execução por dia. O intervalo de 15 minutos é do Vercel Schedules, produto novo para o qual a Vercel diz
  que vai migrar os Cron Jobs. As páginas não dizem qual limite vale para um cron declarado no `vercel.json`. O
  `/analyze` confirma antes de prometer prazo.
- O link de saída da lista de espera leva um token do qual o banco guarda só o hash. Gravar o token no trabalho
  quebraria essa proteção. A nova tentativa precisa gerar outro token, com a mesma regra da redefinição de senha.
- Dados do trabalho podem conter e-mail. A coleção entra na exclusão de conta e guarda o mínimo.
- Sem o segredo de cron, há só a primeira tentativa, como hoje.

## Sinais de pronto

- Com o provedor de e-mail fora do ar, o trabalho fica pendente e a mensagem sai quando ele volta.
- Duas execuções simultâneas do cron resultam em um envio.
- O admin encontra um trabalho esgotado e consegue repetir.

## Perguntas em aberto

Nenhuma impede o `/analyze`. Sem outra resposta na triagem, vale a recomendação.

- Firestore com cron ou serviço de fila? — **recomendação:** Firestore com cron; a troca fica atrás da mesma interface.
- O admin pode repetir pela tela? — **recomendação:** sim, com registro na auditoria.
- Por quanto tempo guardar os falhos? — **recomendação:** 30 dias.

## Conferência da entrega

Conferida em 2026-12-23 na branch `feat/background-job-queue`. PR: pendente de merge. Os caminhos partem de `apps/api/`.

| Item do corte | Onde está |
|---------------|-----------|
| Registro com tipo e dados mínimos, primeira tentativa após a resposta | `(shared)/lib/jobs/queue.ts:83`, `app/(routes)/waitlist/route.ts:66`, `(shared)/lib/schedule-welcome-email.ts:42` |
| Nova tentativa pelo cron, com espera crescente e máximo de tentativas | `app/(routes)/cron/jobs/route.ts:14`, `(shared)/lib/jobs/policy.ts:5` e `:7` |
| Dois processos não executam o mesmo trabalho | `(shared)/repositories/job.repository.ts:101` |
| Esgotadas as tentativas, fica falho | `(shared)/lib/jobs/policy.ts:73` |
| Admin vê os falhos e repete | `app/(routes)/jobs/failed/route.ts:11`, `app/(routes)/jobs/[id]/retry/route.ts:17`, tela `/admin/jobs` em `apps/app` |
| Confirmação da lista de espera e boas-vindas usam a fila | `(shared)/repositories/waitlist-entry.repository.ts:55`, `(shared)/lib/schedule-welcome-email.ts:32` |
| Concluídos expiram sozinhos | `(shared)/lib/jobs/policy.ts:70`, `(shared)/repositories/job.repository.ts:233` |

`/test`: 22 critérios aprovados, nenhum reprovado, 2 não verificados (envio real e disparo pela Vercel; índice
publicado). Deriva: a limpeza dos expirados e a nova tentativa dependem do `CRON_SECRET`; sem ele só há a primeira
tentativa, e os pendentes não aparecem na tela, que lista os falhos. Infra pendente no item 26 do
[`PRE-PRODUCTION.md`](../../PRE-PRODUCTION.md).
