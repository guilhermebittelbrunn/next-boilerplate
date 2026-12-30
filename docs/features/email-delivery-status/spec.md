---
id: email-delivery-status
title: Saber quando o e-mail não chegou
status: done
value: alto
effort: M
audience: confianca
area: [apps/api, apps/app, packages/email, packages/sdk, packages/internationalization]
mode: ambos
depends_on: []
contends_on: [apps/api/env.ts]
feature: email-delivery-status
updated: 2026-12-30
---

# Saber quando o e-mail não chegou

> **Resumo**
> - **O quê:** o produto registra e-mail devolvido ou marcado como spam e age sobre isso.
> - **Por quê:** hoje "enviado" quer dizer só "o provedor aceitou"; quem errou o endereço espera um código que não vem.
> - **Status:** `done` · valor alto · esforço M · confianca
> - **Próximo passo:** abrir a PR

## Problema

Código de confirmação, redefinição de senha, convite de equipe e aviso de troca de e-mail dependem de a mensagem
chegar. Quando o endereço não existe, o servidor de destino devolve a mensagem minutos depois, e o produto não fica
sabendo. A pessoa pede o código de novo, o dono da organização reenvia o convite, e o suporte não tem o que olhar.

Há também um risco para o fork inteiro: o Resend pode encerrar a conta que passa do limite de devoluções, e aí nenhum
e-mail sai.

## O que já existe no repo

- `packages/email/index.ts:113` e `:126`: o envio devolve sucesso com o id da mensagem quando o provedor aceita.
- `packages/email/index.ts:122`: a falha imediata é registrada em log, sem o endereço.
- `apps/api/(shared)/lib/lifecycle-emails.ts`: o lembrete a inativos respeita a preferência da pessoa e um teto por
  execução. Não conhece endereço que devolve.
- `apps/api/app/(routes)/webhooks/payments/route.ts:278`: o webhook da Stripe já tem o desenho a seguir, com assinatura
  conferida, descarte de evento repetido e 503 enquanto falta configuração.
- **Lacuna:** nenhuma rota recebe eventos do Resend e nenhum lugar guarda a situação de um endereço.

## Evidência de mercado

- A política de uso do Resend (atualizada em 2026-12-09) exige taxa de devolução abaixo de 4% e de reclamação abaixo de
  0,08%, e diz que a conta pode ser encerrada sem aviso acima disso.
- O Resend avisa por webhook quando o servidor recusa a mensagem de vez (`email.bounced`) e quando a pessoa a marca como
  spam (`email.complained`). Os eventos são assinados, e a entrega é tentada 8 vezes.
- O Resend deixa de enviar para endereços da lista de supressão dele. A lista vale para a equipe inteira da conta.
- O plano gratuito inclui 1 endpoint de webhook.
- Prevalência entre starters: não medida. A justificativa é a exigência do provedor que o core adota.
- Fontes, consultadas em 2026-12-23: <https://resend.com/legal/acceptable-use> ·
  <https://resend.com/docs/webhooks/emails/bounced> · <https://resend.com/docs/dashboard/emails/suppression-list> ·
  <https://resend.com/docs/webhooks/retries-and-replays.md> · <https://resend.com/pricing>

## Proposta: corte de MVP

- [ ] A API recebe os eventos de devolução permanente, reclamação e supressão do Resend, com a assinatura conferida.
- [ ] A situação do endereço fica guardada sem o endereço em claro.
- [ ] Quem entra com um endereço que devolveu vê um aviso no painel com o caminho para trocar o e-mail.
- [ ] A lista de convites da organização mostra que aquele convite não foi entregue.
- [ ] A lista de usuários do admin marca as contas nessa situação.
- [ ] O lembrete a inativos pula esses endereços.
- [ ] Trocar o e-mail da conta tira o aviso.
- [ ] Sem o segredo do webhook, o produto funciona como hoje.

### Fora do corte

- Abertura e clique em e-mail: rastreio de comportamento, já descartado no backlog.
- Tela com o histórico de todos os envios: o painel do Resend já tem.
- Retirar um endereço da supressão pelo admin: feito no painel do Resend.
- Outro provedor de e-mail.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | situação de entrega na conta, no convite e no usuário do admin |
| `apps/api` | rota de webhook, coleção de situação por endereço, consulta no lembrete e nos convites |
| `apps/app` | aviso no painel, marca nos convites e na lista de usuários |
| `apps/web` | N/A |
| `packages/*` | `email`: conferência da assinatura; textos nos 3 idiomas |
| Infra/env | um segredo opcional e o cadastro do endpoint no Resend, com passo no `PRE-PRODUCTION.md` |

## Riscos e trade-offs

- O Gmail não devolve o evento de reclamação, segundo a documentação do Resend. O número de reclamações fica abaixo do
  real, e a tela não pode prometer o contrário.
- A supressão vale para a conta inteira do Resend. Forks que dividem a conta dividem a lista.
- Um defeito temporário do servidor de destino não pode marcar o endereço: só a devolução permanente conta.
- O dado é pessoal, mesmo sem o endereço em claro. Entra na exclusão de conta e no `ROPA.md`.
- Quem não consegue entrar, porque o código não chega, não vê o aviso do painel. A tela que pede o código não pode
  revelar se o endereço existe; no máximo, sugere conferir a digitação.

## Sinais de pronto

- Um evento de devolução assinado marca a conta, e o aviso aparece no próximo acesso.
- Um evento com assinatura errada é recusado e não muda nada.
- O mesmo evento entregue duas vezes deixa um registro só.
- O lembrete a inativos conta o endereço como pulado.

## Perguntas em aberto

Nenhuma. A proposta perguntava se o aviso no painel deve bloquear o uso. Vale a recomendação dela: não bloqueia, é um
aviso com link para trocar o e-mail. Quem fizer a triagem pode mudar isso.

## Entrega

Conferida em 2026-12-30, na branch `feat/email-delivery-status`. PR: pendente de merge.

| Item do corte | Onde está |
|---|---|
| Recebe devolução permanente, reclamação e supressão, com assinatura conferida | `apps/api/app/(routes)/webhooks/email/route.ts:41`, `apps/api/(shared)/validation/email-event.schema.ts:5` |
| Situação guardada sem o endereço em claro | `apps/api/(shared)/lib/email-delivery.ts:7`, `apps/api/(shared)/repositories/email-delivery-issue.repository.ts:23` |
| Aviso no painel com caminho para trocar o e-mail | `apps/app/shared/components/ui/EmailDeliveryNotice.tsx:23`, `apps/app/app/[locale]/(authenticated)/(common)/layout.tsx:97` |
| Convite não entregue marcado na lista | `apps/api/app/(routes)/organization/invitations/route.ts:49`, `apps/app/app/[locale]/(authenticated)/(common)/(pages)/organization/(components)/OrganizationInvitationsTable.tsx:45` |
| Contas marcadas na lista de usuários do admin | `apps/api/app/(routes)/users/route.ts:51`, `apps/app/app/[locale]/(authenticated)/(admin)/admin/(pages)/users/(pages)/(home)/UsersListClient.tsx:126` |
| Lembrete a inativos pula o endereço | `apps/api/(shared)/lib/lifecycle-email-delivery.ts:143` |
| Trocar o e-mail tira o aviso | `apps/api/app/(routes)/account/route.ts:35` (a marca é procurada pelo e-mail atual) |
| Sem o segredo, funciona como antes | `apps/api/app/(routes)/webhooks/email/route.ts:26`, `apps/api/(shared)/lib/email-delivery-issues.ts:18` |

O `/test` terminou com 20 critérios aprovados, nenhum reprovado e 1 não verificado: o comportamento contra o Resend e a
infraestrutura publicada. O relatório está em [`test/report.md`](test/report.md).

Falta fazer fora do código, conforme [`docs/PRE-PRODUCTION.md`](../../PRE-PRODUCTION.md), seção 3: cadastrar o endpoint no
Resend, gravar `RESEND_WEBHOOK_SECRET`, publicar os índices e conferir uma devolução real e a troca de e-mail com o
endereço suprimido.
