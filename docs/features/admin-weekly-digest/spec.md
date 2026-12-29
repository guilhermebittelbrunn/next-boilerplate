---
id: admin-weekly-digest
title: Resumo semanal do produto por e-mail
status: done
value: médio
effort: P
audience: produto
area: [apps/api, packages/email, packages/internationalization]
mode: ambos
depends_on: []
contends_on: [apps/api/vercel.json, apps/api/env.ts]
feature: admin-weekly-digest
updated: 2026-12-25
---

# Resumo semanal do produto por e-mail

> **Resumo**
> - **O quê:** um e-mail por semana com os números do produto, comparados com a semana anterior.
> - **Por quê:** quem mantém vários produtos pequenos não abre o admin de cada um para saber se algo mudou.
> - **Status:** `done` · valor médio · esforço P · produto
> - **Próximo passo:** nenhum, entregue

## Problema

O painel do admin mostra cadastros, funil, receita e lista de espera, mas só para quem entra nele. Este core existe para
gerar um portfólio de produtos, e o dono de cinco deles teria de abrir cinco painéis toda semana. Na prática, ele não
abre, e descobre tarde que os cadastros pararam ou que a primeira venda aconteceu.

## O que já existe no repo

- `apps/api/(shared)/lib/billing-summary.ts:44`: conta cadastros, assinaturas novas e compras avulsas entre duas datas.
  Hoje só é chamada com meses fechados em UTC.
- `apps/api/(shared)/lib/billing-summary.ts:67`: soma a receita por moeda, sem converter. A origem são as faturas pagas
  (`apps/api/(shared)/repositories/paid-invoice.repository.ts:69`), que já aceitam qualquer intervalo.
- `apps/api/(shared)/repositories/user.repository.ts:398`: cadastros criados num intervalo. Perfis excluídos continuam na
  conta.
- `apps/api/app/(routes)/waitlist/summary/route.ts`: total da lista de espera e entradas dos últimos 7 dias, contados a
  partir de agora.
- `apps/api/app/(routes)/cron/reengagement/route.ts` e `apps/api/vercel.json`: tarefa agendada protegida por
  `CRON_SECRET`.
- `packages/email/templates/`: templates com a marca do fork e textos nos 3 idiomas.
- **Lacuna:** os números não saem do painel, e a lista de espera não tem contagem de uma semana fechada nem da anterior.

## Evidência de mercado

- O Plausible envia o relatório toda segunda-feira, no primeiro dia do mês ou nos dois, com os números no corpo da
  mensagem e sem exigir login. Página atualizada em 2026-12-08.
- O plano Hobby da Vercel aceita tarefas que rodam até uma vez por dia, disparadas em algum momento dentro da hora
  marcada em UTC. Página de 2026-11-05.
- Prevalência entre starters: não medida. O argumento é o uso do core como base de portfólio, registrado na
  [rodada de 2026-12-04](../../../specs/reference/AUDIT.md#spec-dirigida-de-2026-12-04-portfólio-de-forks) do backlog.
- Fontes, consultadas em 2026-12-23: <https://plausible.io/docs/email-reports> ·
  <https://vercel.com/docs/cron-jobs/usage-and-pricing>

## Proposta: corte de MVP

- [ ] Toda segunda-feira sai um e-mail com a semana fechada: cadastros, assinaturas novas, compras avulsas, receita de
      assinaturas por moeda e entradas na lista de espera.
- [ ] Cada número vem com o da semana anterior ao lado.
- [ ] O assunto traz o nome do produto, para separar um fork do outro na caixa de entrada.
- [ ] O e-mail tem um link para o painel do admin e nenhum dado de cliente.
- [ ] O e-mail diz que a semana fecha em UTC e que a receita não inclui compras avulsas.
- [ ] Seções desligadas no fork (cobrança, lista de espera) não aparecem.
- [ ] Semana sem movimento também é enviada, com zeros: a ausência do e-mail deve significar problema.
- [ ] Os destinatários vêm de uma variável opcional, com um limite de endereços. Sem ela, nada é enviado.
- [ ] O e-mail sai no idioma padrão do produto. Quem recebe é o dono, que não tem preferência de idioma gravada.

### Fora do corte

- Escolha de frequência e de métricas pela tela.
- Reunir vários produtos num e-mail só: exige um serviço fora do fork.
- Gráficos no e-mail.
- Receita de compras avulsas: o core não a soma hoje nem no painel do admin (`docs/PAYMENTS.md:454`). O e-mail traz a
  quantidade de compras.
- Churn e receita recorrente: a Stripe já calcula, e a decisão de não repetir isso está na
  [mesma rodada](../../../specs/reference/AUDIT.md#avaliadas-e-não-especificadas) do backlog.
- Visitas da landing: o core não mede visitas no servidor.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | nenhum |
| `apps/api` | tarefa semanal que reúne as contagens existentes; contagem da lista de espera por intervalo; registro da semana já enviada |
| `apps/app` | nenhum |
| `apps/web` | N/A |
| `packages/*` | `email`: template novo; textos nos 3 idiomas |
| Infra/env | variável opcional com os destinatários e uma entrada de cron; usa o `CRON_SECRET` que já existe |

## Riscos e trade-offs

- A API guarda datas em UTC. A semana fecha em UTC, e o e-mail precisa dizer isso, ou os números não batem com os de
  quem confere pelo horário local.
- Quem sai da lista de espera tem o registro apagado. A contagem mostra quem entrou naquela semana e continua na lista
  no momento do envio, então o número de uma mesma semana pode cair de um e-mail para o outro.
- O teto de envios do plano gratuito do Resend é dividido com os códigos de acesso. Um e-mail por destinatário por
  semana pesa pouco, desde que a lista seja curta; por isso o corte limita a quantidade.
- A tarefa pode rodar duas vezes na mesma semana. O envio precisa de uma marca por semana para não repetir, e uma falha
  no envio não pode deixar a semana marcada como enviada.
- Num fork que não configurou os destinatários ou o `CRON_SECRET`, a tarefa agendada roda mesmo assim. Se ela recusar
  com erro, como faz o lembrete a inativos, a Vercel registra uma falha por semana.
- As contagens usam agregações do Firestore, cobradas por entrada de índice lida; a receita lê uma fatura por vez. O
  custo por semana é próximo ao de abrir o painel do admin duas vezes.
- Quem recebe pode não ser admin do produto. Por isso, nenhum nome ou e-mail de cliente entra na mensagem.
- A Vercel chama os Cron Jobs de recurso legado, a ser migrado para Schedules. O lembrete a inativos já depende deles, e
  esta spec acrescenta mais uma entrada à mesma migração.

## Sinais de pronto

- Com a variável preenchida, o e-mail chega na segunda com os números da semana fechada.
- Os totais conferem com os registros criados naquele intervalo.
- Rodar a tarefa de novo no mesmo dia não manda outro e-mail.
- Num fork sem cobrança, o e-mail não fala de assinatura nem de receita.
- Sem a variável de destinatários, nenhum e-mail sai e o resto da API funciona como antes.

## Perguntas em aberto

Nenhuma. A do idioma foi resolvida pela recomendação da proposta e está no corte: idioma padrão do produto.

## Conferência da entrega

Conferido em 2026-12-25 na branch `feat/admin-weekly-digest`. PR: pendente de merge.

| Item do corte | Evidência |
|---------------|-----------|
| Semana fechada, toda segunda, com os cinco números | `apps/api/(shared)/lib/weekly-digest.ts:24`, `apps/api/(shared)/lib/weekly-digest-delivery.ts:161`, cron diário em `apps/api/vercel.json` |
| Semana anterior ao lado | `packages/email/templates/weekly-digest.tsx:158` |
| Assunto com o nome do produto | `packages/email/templates/weekly-digest.tsx:230` |
| Link para o admin, sem dado de cliente | `apps/api/(shared)/lib/weekly-digest-delivery.ts:97` |
| Semana em UTC e receita sem compras avulsas | `packages/email/templates/weekly-digest.tsx:217` e `:221` |
| Seções desligadas não aparecem | `apps/api/(shared)/lib/weekly-digest-delivery.ts:29` e `:72` |
| Semana sem movimento sai com zeros | `apps/api/(shared)/lib/weekly-digest-delivery.ts:161`, `packages/email/templates/weekly-digest.tsx:108` |
| Destinatários opcionais, com limite de 5 | `apps/api/(shared)/lib/weekly-digest.ts:14`, `apps/api/app/(routes)/cron/weekly-digest/route.ts:28` |
| Idioma padrão do produto | `apps/api/(shared)/lib/weekly-digest-delivery.ts:177` |

**`/test`:** 22 critérios aprovados, nenhum reprovado e 3 não verificados (entrega em caixa real, disparo pela
Vercel, janela de idempotência e limite de envio da Resend). Relatório em [`test/report.md`](test/report.md).

**Deriva:** a tarefa roda todo dia, e a marca por destinatário impede o reenvio. O e-mail continua saindo uma vez
por semana, e uma falha é tentada de novo no dia seguinte.

**Aberto:** em inglês e tela estreita, um valor grande de receita quebra no meio do número, sem rolagem horizontal.

**Pendências de infra:** item 30 de [`docs/PRE-PRODUCTION.md`](../../PRE-PRODUCTION.md), só para o fork que liga o
resumo.

