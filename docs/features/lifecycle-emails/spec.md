---
id: lifecycle-emails
title: E-mails de boas-vindas e de reengajamento, com descadastro, e os avisos de cobrança da Stripe ligados
status: done
value: médio
effort: M
audience: produto
area: [apps/api, apps/app, packages/email, packages/sdk, packages/internationalization, docs]
mode: ambos
depends_on: []
contends_on: [apps/api/vercel.json, apps/api/env.ts, packages/sdk/src/types/user/user.ts]
feature: lifecycle-emails
updated: 2026-12-17
---

# E-mails de boas-vindas e de reengajamento, com descadastro, e os avisos de cobrança da Stripe ligados

> **Resumo**
> - **O quê:** a pessoa recebe o e-mail de boas-vindas depois de confirmar a conta; quem fica um tempo sem entrar
>   recebe um e-mail de retorno, uma vez por período, com link para não receber mais; e a documentação do fork liga os
>   e-mails de cobrança que a Stripe já manda (pagamento falho, fim de trial, renovação, cartão vencendo).
> - **Por quê:** retenção é a fase do plano em que o fork deixa de perder cliente por esquecimento, e hoje o core não
>   manda nenhum e-mail fora das ações da própria pessoa.
> - **Status:** `done` (fechada na branch em 2026-12-17; em `main` pela PR #96, `39ea92b`) · valor médio · esforço M · produto
> - **Próximo passo:** nenhum. O `/spec --sync` de 2026-12-17 confirmou o merge e o CI verde nos seis jobs

## Problema

Um app pequeno perde usuário de dois jeitos: o que paga e tem o cartão recusado, e o que se cadastra, usa uma vez e
esquece. O primeiro caso a Stripe resolve sozinha, desde que alguém ligue os e-mails no Dashboard, e nada no roteiro do
fork manda fazer isso. O segundo caso ninguém resolve: o core sabe quem não entra há mais de 30 dias, mas só mostra o
número no admin. O modelo de boas-vindas existe e nunca é enviado.

**Por que o descarte anterior foi revisto.** O `AUDIT.md` descartou "Jobs agendados (Vercel Cron)" por "infra sem
consumidor" e "Preferências de e-mail · descadastro" porque "o core só manda e-mail transacional". O e-mail de
reengajamento é o consumidor que faltava ao job, e ele não é transacional, o que traz o descadastro junto. O plano de
portfólio põe retenção como fase de todo fork.

## O que já existe no repo

- `packages/email/templates/welcome.tsx:50`: modelo `welcomeEmail` traduzido; só aparece em `preview-data.ts` e nos
  testes, nenhum código de produção envia.
- `apps/api/(shared)/lib/activity-windows.ts:14`: inativo é quem não acessa há mais de 30 dias; `lastAccessAt` no perfil
  (`packages/sdk/src/types/user/user.ts:62`), gravado pelos guards no máximo uma vez a cada 15 minutos.
- `apps/api/vercel.json`: só `ignoreCommand`; não há cron, rota de cron nem segredo de cron.
- `apps/api/app/(routes)/webhooks/payments/route.ts:168-174`: `invoice.payment_failed` só é registrado em log;
  `apps/api/(shared)/lib/subscription-notifications.ts:7-10`, `:53-57`: assinatura `past_due` gera notificação no app,
  não e-mail.
- `packages/sdk/src/types/user/user.ts:12-15`: `UserPreferences` guarda tema e idioma; nenhuma preferência de e-mail.
- `apps/api/(shared)/lib/email-verification-code-delivery.ts:40` e as rotas de `auth/`: o envio de e-mail pela Resend
  já está montado.
- **Lacuna:** envio do boas-vindas, envio agendado de reengajamento com descadastro, e o passo de ligar os e-mails da
  Stripe no roteiro do fork.

## Evidência de mercado

- Nota: [`reference/research/portfolio-validation-and-monetization.md`](../../../specs/reference/research/portfolio-validation-and-monetization.md)
- A Stripe manda, configurado no Dashboard e sem código: pagamento falho, lembrete de fim de trial 7 dias antes,
  renovação, cartão vencendo um mês antes e confirmação de pagamento (3D Secure, Boleto). O core não deve duplicar.
- Vercel Cron no plano Hobby: uma execução por dia por job, precisão de uma hora. Um envio diário cabe no gratuito.
- LGPD art. 8º, § 5º: consentimento revogável a qualquer momento. Se o reengajamento pode usar legítimo interesse:
  não confirmado; o core entrega desligado e com descadastro.
- Prevalência de e-mails de ciclo de vida entre starters: não medida.
- Fontes: <https://docs.stripe.com/billing/revenue-recovery/customer-emails> ·
  <https://vercel.com/docs/cron-jobs/usage-and-pricing> ·
  <https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm>

## Proposta — corte de MVP

- [ ] A pessoa recebe o e-mail de boas-vindas, no idioma dela, uma vez, depois de confirmar a conta; a conta criada
      pelo admin não recebe.
- [ ] Um job diário, desligado por padrão, manda um e-mail de retorno a quem passou do limite de inatividade, no máximo
      uma vez por período de inatividade, e registra o envio para não repetir.
- [ ] Todo e-mail de reengajamento tem um link de descadastro que funciona sem login; a aba de preferências da conta
      mostra e altera a mesma opção.
- [ ] A rota do job só aceita chamada com o segredo do cron; sem o segredo configurado, responde indisponível.
- [ ] O `docs/FORKING.md` e o `docs/PRE-PRODUCTION.md` mandam ligar os e-mails de cobrança da Stripe e apontar o link
      deles para o Customer Portal; a ROPA registra o reengajamento e a preferência.

### Fora do corte

- E-mail próprio de pagamento falho ou de fim de trial: a Stripe manda.
- Sequência de onboarding com vários e-mails, segmentação e testes A/B: ferramenta de marketing de terceiros faz melhor.
- E-mail de reengajamento para quem nunca confirmou a conta.
- Newsletter e campanha manual pelo admin.
- Rastreio de abertura e clique.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | preferência de e-mail no perfil |
| `apps/api` | envio do boas-vindas na confirmação, rota do job protegida, rota pública de descadastro por token, registro de envio |
| `apps/app` | opção de receber e-mails de retorno nas preferências da conta |
| `apps/web` | página de confirmação do descadastro, se o link cair na landing |
| `packages/*` | modelo de e-mail de retorno; textos nos três idiomas |
| Infra/env | cron diário na Vercel e segredo do cron, ambos opcionais; limite de inatividade configurável |

## Riscos e trade-offs

- Um job que manda e-mail em lote consome cota da Resend; com muitos inativos, o envio precisa ser em lotes e o fork
  precisa ver o volume antes de ligar.
- E-mail de retorno mal calibrado vira spam e queima a reputação do domínio de envio, que é o mesmo dos e-mails de
  login. O padrão desligado e o limite de um envio por período existem por isso.
- A Stripe só manda os e-mails dela em modo live (a sandbox manda só para membros do time); o fork não vê o efeito em
  teste.
- Cron na Vercel é recurso marcado como legado, a migrar para Schedules; o job precisa ser chamável por qualquer
  agendador.

## Sinais de pronto

- Confirmar uma conta nova entrega um boas-vindas, e confirmar de novo não entrega outro.
- Com o job ligado e um usuário inativo, uma execução manda um e-mail; a segunda execução no mesmo período não manda.
- O link de descadastro, sem login, tira a pessoa da lista, e a aba de preferências mostra a opção desligada.
- Chamar a rota do job sem o segredo é recusado.

## Decisões

Tomadas pelo usuário na triagem de 2026-12-04.

- **O reengajamento vem desligado por padrão**, com descadastro em todo envio. A base legal (consentimento ou legítimo
  interesse) é registrada pelo fork na ROPA; se o legítimo interesse serve segue não confirmado e continua nos riscos.
- **O limite de inatividade padrão é de 30 dias**, o mesmo que o admin já usa como "inativo".
- **O boas-vindas sai na confirmação da conta**, que existe em todo fork; o onboarding pode estar desligado.

## Conferência da entrega

Conferida no working tree da branch em 2026-12-17, item por item do corte, contra o código. O
[`test/report.md`](test/report.md) serviu de pista.

| Item do corte | Evidência |
|---------------|-----------|
| Boas-vindas no idioma da pessoa, uma vez, depois de confirmar a conta; conta criada pelo admin não recebe | `apps/api/(shared)/lib/user-merge.ts:76-77` (só o cadastro feito pela própria pessoa nasce com `lifecycleEmails.welcome: "pending"`); `apps/api/(shared)/repositories/user.repository.ts:247-264` (`claimWelcomeEmail` troca `pending` por `sent` numa transação); `apps/api/(shared)/lib/lifecycle-email-delivery.ts:28-80` (`deliverWelcomeEmailOnce` nunca lança erro); chamado com `after()` em `apps/api/app/(routes)/auth/email-verification/confirm/route.ts:109`, `.../email-verification/code/confirm/route.ts:112` e `.../auth/sign-in/provider/route.ts:80` (primeiro login social); idioma por `lifecycleEmailLocale` em `apps/api/(shared)/lib/lifecycle-emails.ts:75-85` (preferência da pessoa, senão `lifecycleEmails.locale` do cadastro); template `packages/email/templates/welcome.tsx` |
| Job diário, desligado por padrão, manda um retorno por período de inatividade e registra o envio | `apps/api/vercel.json` (`crons`: `/cron/reengagement`, `0 12 * * *`); `apps/api/(shared)/lib/lifecycle-emails.ts:19-48` (janela de 7 dias, teto de 50 envios por execução, `REENGAGEMENT_INACTIVE_DAYS` com padrão de 30), `:87-99` (`isReengagementDue`: devido só se nunca enviou ou se a pessoa entrou depois do último envio); `user.repository.ts:271-289` (consulta dos candidatos), `:313-345` (`claimReengagementEmail` grava `reengagementSentAt` numa transação e desfaz quando o envio falha); `lifecycle-email-delivery.ts:203` (`runReengagementJob`); template `packages/email/templates/reengagement.tsx` |
| Todo retorno tem link de descadastro que funciona sem login; a aba de preferências mostra e altera a mesma opção | `lifecycle-email-delivery.ts:25-26` (link para `/<idioma>/email-preferences/unsubscribe?token=`); `apps/api/(shared)/repositories/email-unsubscribe-token.repository.ts:8-50` (token guardado só como hash, `issue`, `findUserIdByToken`, `revoke`); `apps/api/app/(routes)/email-preferences/unsubscribe/route.ts:12-40` (`POST` público, `404 EMAIL_UNSUBSCRIBE_LINK_INVALID`, `setReengagementEmails(false)`); página `apps/web/app/[locale]/email-preferences/unsubscribe/`; SDK `packages/sdk/src/actions/account/action.ts:55-61`, tipos em `packages/sdk/src/types/user/user.ts:15-24` e `packages/sdk/src/types/account/account.ts:33`, `:46`; switch em `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountPreferencesForm.tsx:64-75`, `:142-149` |
| A rota do job só aceita o segredo do cron; sem segredo, responde indisponível | `apps/api/app/(routes)/cron/reengagement/route.ts:22-38`: sem `CRON_SECRET`, `503 CRON_NOT_CONFIGURED`; segredo errado, `401 CRON_UNAUTHORIZED` (conferido antes do interruptor, para quem não tem o segredo não saber se o job está ligado); desligado, `503 REENGAGEMENT_UNAVAILABLE`; sem Resend, `503 EMAIL_NOT_CONFIGURED`. Variáveis em `apps/api/env.ts:53-59`, `:107-111` e `apps/api/.env.example:155-162` |
| `FORKING.md` e `PRE-PRODUCTION.md` mandam ligar os e-mails de cobrança da Stripe e apontar o link para o Customer Portal; a ROPA registra o reengajamento e a preferência | `docs/FORKING.md:470-473` (Settings → Billing → Customer emails, link para o Customer Portal), `:686` ("Ligar o e-mail de retorno a inativos"); `docs/PRE-PRODUCTION.md:642` (item 12), `:1047-1068` (item 23); `docs/ROPA.md:226-241` (registro 14) |

**Placar do `/test`:** nenhum critério reprovado na rodada 2. A rodada 1 reprovou o boas-vindas, que saía sempre em
pt-br. O `/review` corrigiu guardando o idioma do cadastro em `lifecycleEmails.locale`, sem gravar
`preferences.locale`, e apagando o token de descadastro quando o envio falha. A rodada 2 mediu o boas-vindas e o
retorno em en e es e encontrou zero tokens órfãos em três falhas de envio. Contagem, idioma e links foram medidos com um
provedor de e-mail falso (`RESEND_BASE_URL`) e emuladores. Ficaram sem medição:

- entrega real numa caixa de entrada, que exige domínio verificado na Resend;
- disparo agendado pela Vercel;
- a consulta dos candidatos contra o índice composto num Firestore real, porque o emulador não exige índice;
- a ordem entre apagar o token da URL e o `page_view` do GA, porque não havia GA configurado;
- o primeiro login Google pela interface: o popup do emulador não voltou à aba no `agent-browser`, e o mesmo caminho
  passou por API;
- a exclusão de conta apagando os tokens ponta a ponta, coberta só por teste de unidade.

Os e-mails de cobrança da Stripe não têm teste no core: na sandbox a Stripe só envia para membros do time da conta, e
o teste com cliente real fica para o modo live. Detalhe em [`test/criterios-aceite.md`](test/criterios-aceite.md) e
[`test/report.md`](test/report.md).

**Deriva.** Nenhuma contra o corte. A spec deixava em aberto alguns pontos, que a implementação decidiu assim:

- conta criada por login social recebe o boas-vindas no primeiro login, porque o provedor já confirmou o e-mail;
- o job olha só quem cruzou o limite de inatividade nos últimos 7 dias e manda no máximo 50 e-mails por execução, o que
  limita o custo da Resend num fork com muitos inativos antigos;
- o switch da aba de preferências só aparece quando o retorno está ligado nesta implantação
  (`reengagementEmailsAvailable`);
- o descadastro é só pelo link no corpo do e-mail. O cabeçalho `List-Unsubscribe` de um clique (RFC 8058) ficou como
  item do `PRE-PRODUCTION.md` para quando o volume passar de alguns milhares de e-mails por dia.

**Pendências de infra:** [`docs/PRE-PRODUCTION.md`](../../PRE-PRODUCTION.md), item 12 (e-mails de cobrança no
Dashboard da Stripe) e item 23:

- `CRON_SECRET` na `apps/api`;
- domínio verificado na Resend, com `NEXT_PUBLIC_APP_URL` e `NEXT_PUBLIC_WEB_URL` na `apps/api`;
- o índice composto `user (deletedAt ASC, lastAccessAt ASC)` publicado; já existe em `firestore.indexes.json`;
- `REENGAGEMENT_EMAILS_ENABLED="true"` só depois de registrar a base legal na ROPA.

O cron do `vercel.json` roda em todo fork que faz deploy da `api` na Vercel; sem `CRON_SECRET`, a Vercel registra uma
falha por dia, e isso é esperado.

**Branch:** `guilhermebittelbrunn/spec-passive-income-systems`. **PR:** #96, mergeada em 2026-12-17 como `39ea92b`, CI verde nos seis jobs no SHA de merge (`gh run 50060554069`).
