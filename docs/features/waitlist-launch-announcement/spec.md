---
id: waitlist-launch-announcement
title: Avisar a lista de espera que o produto abriu
status: done
value: médio
effort: M
audience: produto
area: [apps/api, apps/app, packages/sdk, packages/email, packages/internationalization]
mode: ambos
depends_on: []
contends_on: [packages/email/index.ts, packages/sdk/src/types/audit/audit.ts, apps/api/vercel.json, apps/api/proxy.ts, apps/api/(shared)/lib/audit-level.ts, apps/api/(shared)/repositories/waitlist-entry.repository.ts]
feature: waitlist-launch-announcement
updated: 2027-01-01
---

# Avisar a lista de espera que o produto abriu

> **Resumo**
> - **O quê:** o admin envia o aviso de lançamento a toda a lista de espera pelo painel e apaga a lista quando terminar.
> - **Por quê:** a lista existe para esse e-mail, e é justamente ele que o core deixa para o fork resolver por fora.
> - **Status:** `done` · valor médio · esforço M · produto
> - **Próximo passo:** entregue; ver [Entrega](#entrega)

## Problema

O core junta os e-mails antes do lançamento, mas o dia do lançamento é manual. O roteiro pede para exportar o CSV, mandar
o aviso por outra ferramenta, apagar a coleção pelo console ou por linha de comando e desligar a variável. A lista de
contatos sai do produto num arquivo, o idioma de cada pessoa depende de alguém separar a planilha, e o link de saída que
ela recebeu não vai junto. Se ninguém lembrar de apagar, dado pessoal sem finalidade fica guardado.

## O que já existe no repo

- `docs/FORKING.md:748-750` e `docs/PRE-PRODUCTION.md:1039-1041`: o roteiro manual descrito acima. A regra de retenção
  está no registro 13 da `docs/ROPA.md`.
- `apps/app/app/[locale]/(authenticated)/(admin)/admin/(pages)/(components)/WaitlistSection.tsx:71-95`: exportação e
  contadores, só.
- `apps/api/(shared)/repositories/waitlist-entry.repository.ts:10-17`: cada inscrição guarda e-mail, idioma, origem,
  versão do consentimento e o hash do token de saída.
- `apps/api/(shared)/lib/waitlist.ts:37-72`: link de saída e envio do e-mail de confirmação. A página de saída fica em
  `apps/web/app/[locale]/waitlist/leave/`.
- `packages/email/index.ts:89`: envio de um e-mail por chamada, com templates de marca nos três idiomas. Não há envio em
  lote.
- `apps/api/app/(routes)/cron/reengagement/route.ts:22-43`: job diário protegido por segredo, que já pagina
  destinatários e para em 50 envios por execução (`apps/api/(shared)/lib/lifecycle-emails.ts:26`).
- **Lacuna:** o envio do aviso, o acompanhamento e a remoção da lista.

A spec [`prelaunch-waitlist`](../prelaunch-waitlist/spec.md) deixou o envio pelo admin fora do corte
("exportar basta no MVP"). O argumento novo é o que sobrou para o roteiro: apagar dado pessoal à mão e mandar e-mail sem
o link de saída da pessoa. Num portfólio em que todo fork começa pela lista, o trabalho se repete em cada um.

## Evidência de mercado

- **Clerk:** no modo *Waitlist*, quem é aprovado recebe o convite por e-mail.
- **Makerkit:** o plugin de lista de espera avisa por e-mail quem é aprovado.
- **Resend:** até 100 e-mails por chamada. O plano gratuito tem 100 por dia e 3.000 por mês; acima disso responde `429`,
  sem fila nem nova tentativa.
- Lista de espera é recurso de nicho entre starters: 2 de 10 na medição do backlog.
- Notas: [`saas-starter-feature-benchmark.md`](../../../specs/reference/research/saas-starter-feature-benchmark.md) (prevalência) ·
  [`portfolio-validation-and-monetization.md`](../../../specs/reference/research/portfolio-validation-and-monetization.md) (Makerkit
  e LGPD)
- Fontes, lidas em 2026-12-24: <https://clerk.com/docs/guides/secure/restricting-access> ·
  <https://www.resend.com/docs/api-reference/emails/send-batch-emails> ·
  <https://resend.com/docs/knowledge-base/account-quotas-and-limits>

## Proposta — corte de MVP

- [ ] O admin vê o e-mail de lançamento como ele vai sair e manda um teste para si mesmo.
- [ ] Ao confirmar, cada inscrito recebe o aviso uma vez, no idioma em que se inscreveu, com link para criar conta e link
      para sair da lista.
- [ ] O envio respeita o limite diário do provedor e continua de onde parou.
- [ ] O painel mostra quantos foram enviados, quantos faltam e quantos falharam.
- [ ] Terminado o envio, o admin apaga a lista inteira pelo painel, com confirmação.
- [ ] A exportação continua disponível para quem prefere outra ferramenta.

### Fora do corte

- Editor de campanha, segmentação, agendamento e métricas de abertura: é trabalho de ferramenta de e-mail marketing.
- Liberar a lista em levas, ou aprovar pessoa por pessoa.
- Criar a conta automaticamente.
- Mandar outros avisos para a mesma lista.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | iniciar envio, ler andamento e apagar a lista, no recurso `waitlist` que já existe |
| `apps/api` | rotas de admin, estado por inscrito e retomada do envio |
| `apps/app` | seção da lista de espera no painel do admin |
| `apps/web` | nenhum; a página de saída já existe |
| `packages/*` | template novo e textos nos três idiomas |
| Infra/env | Resend configurada, `NEXT_PUBLIC_WEB_URL` na API e retomada diária pelo agendador que já existe (`CRON_SECRET`) |
| Docs | o roteiro de lançamento e a retenção no `FORKING.md`, no `PRE-PRODUCTION.md` e na `ROPA.md` passam a citar o painel |

## Riscos e trade-offs

- No plano gratuito, 500 inscritos levam ao menos cinco dias, e a cota é a mesma dos e-mails de acesso. O envio precisa
  deixar folga para eles, e a tela deve estimar o prazo antes de confirmar.
- O token de saída é guardado só como hash, então o link do e-mail original não pode ser remontado: o aviso leva um token
  novo. O link antigo precisa continuar valendo, porque a pessoa pode sair por qualquer um dos dois e-mails.
- O consentimento cobre o aviso de abertura, não campanhas futuras. Por isso o envio é único.
- Se a landing continuar aceitando inscrições durante o envio, o total muda no meio. O `/analyze` precisa definir o que
  acontece com quem entra depois da confirmação.
- A spec `background-job-queue` está entregue em branch própria, ainda sem merge em `main` (conferido em 2026-12-24).
  Ela traz fila com nova tentativa e muda o envio e o token da lista de espera. Se entrar antes, assume a retomada. Se as
  duas correrem em paralelo, há conflito nos três arquivos de `contends_on`.

## Sinais de pronto

- Numa lista com inscritos nos três idiomas, cada um recebe um e-mail no próprio idioma, sem repetição.
- Interromper o envio no meio e retomar não manda duas vezes para a mesma pessoa.
- Quem saiu da lista antes do envio não recebe nada.
- O link de saída do e-mail de confirmação e o do aviso funcionam.
- Apagar a lista zera o contador e nenhum documento sobra.

## Perguntas em aberto

Nenhuma impede o `/analyze`. Sem outra resposta na triagem, vale a recomendação.

- Apagar a lista automaticamente um tempo depois do envio? **Recomendação:** não no MVP; lembrar o admin no painel, porque
  a remoção é irreversível.

## Entrega

Conferida em 2027-01-01 na branch `feat/waitlist-launch-announcement`. PR: pendente de merge.

| Item do corte | Veredito | Evidência |
|---------------|----------|-----------|
| O admin vê o e-mail e manda um teste para si | implementado | `apps/app/app/[locale]/(authenticated)/(admin)/admin/(pages)/(components)/SendLaunchNoticeDialog.tsx:91`, `apps/api/app/(routes)/waitlist/launch-notice/preview/route.ts:12`, `apps/api/app/(routes)/waitlist/launch-notice/test/route.ts:19` |
| Cada inscrito recebe uma vez, no próprio idioma, com link de conta e de saída | implementado | `apps/api/(shared)/lib/launch-notice.ts`, `apps/api/(shared)/lib/launch-notice-delivery.ts:52-53`, `:85` |
| O envio respeita o limite diário e continua de onde parou | implementado | `apps/api/(shared)/lib/launch-notice.ts:11`, `apps/api/(shared)/repositories/waitlist-launch-notice.repository.ts:100`, `apps/api/vercel.json` (`/cron/waitlist-launch-notice`) |
| O painel mostra enviados, restantes e falhas | implementado | `apps/app/app/[locale]/(authenticated)/(admin)/admin/(pages)/(components)/LaunchNoticeStatus.tsx:64` |
| O admin apaga a lista pelo painel, com confirmação | implementado | `apps/app/app/[locale]/(authenticated)/(admin)/admin/(pages)/(components)/WaitlistActions.tsx:42`, `apps/api/app/(routes)/waitlist/route.ts:89` |
| A exportação continua disponível | implementado | `apps/app/app/[locale]/(authenticated)/(admin)/admin/(pages)/(components)/WaitlistActions.tsx:19-34` |

O `/test` não reprovou nenhum critério: 19 aprovados e 3 não verificados (Resend real, corte de tempo da Vercel e
clientes de e-mail). Fica um P2 de foco de teclado: depois de confirmar o envio ou a remoção, o foco vai para o
`body`. O relatório está em [`test/report.md`](test/report.md).

Pendências de infraestrutura: publicar a `api` para registrar o cron; `CRON_SECRET`, `NEXT_PUBLIC_APP_URL`,
`NEXT_PUBLIC_WEB_URL` e Resend com domínio verificado na `api`; conferir entrega real e disparo do cron depois do
deploy.
