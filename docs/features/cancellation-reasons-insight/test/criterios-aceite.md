# Critérios de Aceite (Checklist)

Status: ✅ verificado nesta etapa, ❌ falhou, 🔒 não verificável sem infra externa. O meio de cada um está no fim
do parágrafo. "Webhook" é evento assinado enviado à API local, com Firestore no emulador.

- [x] ✅ **Cada cancelamento gera um registro só**
  Um cancelamento agendado cria um documento em `subscriptionCancellation` com causa, motivo, plano e data. Reentrega
  com o mesmo `event.id`, outro evento com o mesmo conteúdo, seis eventos simultâneos e o fim da assinatura atualizam
  esse documento, e o cartão continua em 1. Meio: webhook e unitário.

- [x] ✅ **Agendamento reconhecido nos dois formatos da Stripe**
  `cancel_at` igual ao fim do período com `cancel_at_period_end: false` conta igual a `cancel_at_period_end: true`. A
  aba de cobrança da pessoa mostra "Termina em", e a trilha grava `subscription.cancellation.schedule`. Meio: webhook,
  navegador e unitário.

- [x] ✅ **Término marcado para depois do período ainda renova**
  Com `cancel_at` sete meses à frente, o cancelamento não entra na conta, o perfil fica com
  `cancelAtPeriodEnd: false` e a aba mostra "Renova em". Meio: webhook e navegador.

- [x] ✅ **Motivo que chega depois completa o registro**
  Primeiro evento sem `feedback` conta em "Não informado"; o seguinte, com motivo, move para o grupo certo sem mudar
  o total. Um evento mais antigo que o último processado não altera o registro. Meio: webhook.

- [x] ✅ **Quem desiste sai da conta, e quem cancela de novo volta**
  Depois da reativação, `canceledAt` fica `null` e o resumo não conta. O agendamento antigo reentregue não traz o
  cancelamento de volta. Um novo pedido conta uma vez, com a data nova, com e sem perfil. Meio: webhook e teste de
  repositório novo.

- [x] ✅ **Falta de pagamento e disputa ficam separadas**
  `payment_failed` e `payment_disputed` aparecem em "Outros encerramentos", cada um na sua linha. Assinatura em
  `past_due` ou `unpaid` sem agendamento não conta. Meio: webhook.

- [x] ✅ **"Não informado" e "Outro" são grupos próprios**
  Pedido sem `feedback` aparece em "Não informado". Um `feedback` inventado aparece em "Outro", fica gravado cru no
  documento e não vai para a resposta da API. Meio: webhook.

- [x] ✅ **Cancelamento feito pelo produto é reconhecido**
  A exclusão da própria conta chama a Stripe com `cancellation_details[comment]=account_closed_by_product`, e o evento
  de fim que chega depois do expurgo soma em "Conta excluída ou arquivada". Quem já tinha pedido para sair mantém causa
  e motivo. O arquivamento pelo admin usa a mesma função e só foi verificado por teste unitário. Meio: navegação da API
  com stub da Stripe, webhook e unitário.

- [x] ✅ **O registro não aponta para a pessoa**
  O documento tem só `cause`, `feedback`, `priceId`, `canceledAt`, `ended`, `lastEventAt` e `recordedAt`, com id igual
  ao sha256 da assinatura. Depois da exclusão de conta não há id de perfil, uid, cliente ou assinatura nele, e nenhum
  perfil é recriado. Meio: webhook.

- [x] ✅ **Janela de 90 dias pela data do pedido**
  Pedido de 89 dias atrás conta e o de 91 não conta, mesmo com a assinatura encerrada hoje. Meio: webhook e unitário.

- [x] ✅ **Primeira cobrança nunca paga não conta, teste grátis conta**
  `incomplete_expired` não gera documento. Assinatura `trialing` com agendamento conta em "Pediram para sair".
  Meio: webhook.

- [x] ✅ **Estado vazio explica a origem dos dados**
  Com assinatura vigente e sem cancelamento, o cartão diz que os dados chegam pelo webhook e pede a pergunta ligada no
  portal. Sem nada, o vazio da seção cita os cancelamentos. Meio: navegador, 3 idiomas.

- [x] ✅ **Cancelamento sem venda registrada aparece**
  Sem plano vigente, contratação nem fatura, mas com cancelamento na janela, o cartão aparece no lugar do vazio geral.
  Meio: navegador.

- [x] ✅ **Falha na gravação não perde o cancelamento**
  Se o repositório falhar, o webhook responde 500 `PAYMENTS_WEBHOOK_HANDLER_FAILED`, o evento não é marcado como
  processado e a volta do checkout não depende dessa gravação. Meio: só unitário (`paymentsWebhookRoute`,
  `billingSync`); não forcei a falha na pilha local.

- [x] ✅ **Só admin lê o resumo**
  `GET /payments/summary` responde 403 `ADMIN_FORBIDDEN` para usuário comum e 401 `AUTH_INVALID_TOKEN` sem token.
  Meio: chamada HTTP.

- [x] ✅ **Modo simples esconde a seção**
  Com `NEXT_PUBLIC_PRODUCT_MODE=simple` no app, a home não tem a seção de cobrança nem chama o resumo. Cobrança
  desligada (`enabled: false`) está coberta por teste unitário. Meio: navegador e unitário.

- [x] ✅ **Carregamento e erro**
  Durante a busca no browser aparecem cinco esqueletos. Na falha, a seção mostra a mensagem com "Tentar de novo", e o
  botão recupera o cartão (200). Meio: navegador, com proxy de teste atrasando e derrubando o resumo.

- [x] ✅ **3 idiomas, claro e escuro, 390 e 1440 px**
  Os rótulos trocam com o idioma, o cartão mostra só quantidades, não há rolagem horizontal nem texto cortado, e o
  menor contraste medido no cartão foi 6,02. Também passou com fonte a 200% em 390 px. Meio: navegador.

- [ ] 🔒 **Comportamento do portal real da Stripe**
  Falta confirmar em que formato o portal agenda, em que evento o motivo chega, se o comentário do produto volta no
  `deleted` sem apagar o `feedback` anterior e em que status termina uma assinatura `incomplete` cancelada na exclusão
  de conta. Não há conta de teste; o roteiro está em `docs/PRE-PRODUCTION.md`, item 12, passo 2.

## Roteiro de teste manual

Precisa de conta de sandbox da Stripe com o webhook apontado para a API e a pergunta de cancelamento ligada no portal.
Sem a Stripe, os passos 2 a 8 valem com eventos assinados localmente.

| # | Passo | Resultado esperado |
|---|-------|--------------------|
| 1 | Entre como admin e abra a home sem nenhum cancelamento, com uma assinatura vigente | Cartão "Cancelamentos nos últimos 90 dias" com o texto de estado vazio |
| 2 | Como usuário assinante, cancele pelo portal escolhendo "muito caro" | Aba Cobrança mostra "Termina em <data>"; o cartão mostra "Muito caro 1" |
| 3 | Reative a assinatura no portal | Aba mostra "Renova em <data>"; o cancelamento some do cartão |
| 4 | Cancele de novo, pulando a pergunta | "Não informado 1" em "Pediram para sair" |
| 5 | Reenvie o mesmo evento pelo Dashboard | A contagem continua em 1 |
| 6 | Com cartão de teste que falha, deixe a Stripe encerrar a assinatura | "Falha no pagamento 1" em "Outros encerramentos" |
| 7 | Exclua a conta de um segundo assinante | "Conta excluída ou arquivada 1" |
| 8 | Repita o passo 7 arquivando um usuário pelo admin | A mesma linha soma mais 1 |
| 9 | Troque para inglês e espanhol, tema escuro e largura de 390 px | Rótulos traduzidos, listas empilhadas, sem rolagem horizontal |
| 10 | Chame `GET /payments/summary` com o token de um usuário comum | 403 `ADMIN_FORBIDDEN` |
