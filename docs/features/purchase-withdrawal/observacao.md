---

### Observação

Quem comprava um pacote ou assinava um plano precisava falar com o suporte para desistir, e alguém tinha que devolver o valor no painel do provedor de pagamento. A lei brasileira dá 7 dias para desistir de compra feita pela internet. Reembolsar à mão uma assinatura não bastava: a renovação seguia cobrando.

Agora a aba de cobrança da conta mostra o botão "Desistir da compra" dentro desse prazo. A pessoa confirma, perde o acesso na hora, recebe o valor de volta e a assinatura é encerrada sem nova cobrança. Exemplo: plano de R$ 49,90 pago ontem e desistido hoje gera a devolução dos R$ 49,90, sem renovação no mês seguinte. Se os créditos da compra já foram usados, a desistência é recusada com o motivo na tela.

⚠️ **CTO:** antes de ir ao ar, no Dashboard da Stripe, inscreva `refund.created`, `refund.updated` e `refund.failed` no endpoint de webhook de produção, senão a situação do reembolso não atualiza. Defina `CRON_SECRET` na Vercel e agende `/cron/jobs`, para que reembolsos com falha sejam tentados de novo.
