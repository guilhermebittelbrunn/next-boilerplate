---

### Observação

Para ver no ambiente local as telas de cobrança e de equipe, era preciso ter uma conta na Stripe e forçar a falha de pagamento, ou montar os dados à mão. O comando de dados de exemplo criava só três contas, todas sem plano, sem créditos e sem equipe, então quem desenvolvia não via o que um cliente vê.

O comando `pnpm seed` agora cria dez contas: assinatura ativa, em atraso, em período de teste e cancelada; uma com saldo de créditos, uma compra paga e uma reembolsada; e um dono com um membro e um convite pendente. O painel de cobrança do admin passa a mostrar receita, planos e cancelamentos coerentes com esses dados. A conta em atraso, por exemplo, mostra o aviso de pagamento pendente. A suíte de testes ponta a ponta também roda com a cobrança ligada, sem chamar a Stripe de verdade.
