---

### Observação

Montar um plano pago exigia cadastrar tudo à mão no painel da Stripe: produto, preços, o aviso de pagamento que libera o acesso e a tela em que o cliente troca ou cancela o plano. Se faltava um evento nesse aviso, o pagamento entrava e o acesso não era liberado, sem erro visível.

Agora um comando lê os planos do formulário de cadastro e cria na conta da Stripe o que falta. Sem opção, só mostra o que faria. Com a opção de aplicar, cria produtos, preços, o aviso com a lista completa de eventos e o portal do cliente. Rodar de novo não duplica nada. Um plano mensal e anual vira um produto com dois preços. Se o portal não aceitar a combinação de preços, o comando para antes de criar qualquer coisa e aponta os planos em conflito.

⚠️ **Quem configura o fork:** rodar o comando numa conta de teste da Stripe e confirmar que o botão de gerenciar assinatura abre o portal com troca de plano; depois copiar o segredo do aviso de pagamento para `STRIPE_WEBHOOK_SECRET` na Vercel, antes de cobrar em produção.
