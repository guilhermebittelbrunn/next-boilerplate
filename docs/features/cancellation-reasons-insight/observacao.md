---

### Observação

O painel do admin não mostrava por que as pessoas cancelavam. Cancelamentos agendados pelo portal da Stripe também nem sempre eram reconhecidos, e a aba de cobrança de quem já tinha saído dizia "Renova em" em vez da data de término.

Agora a home do admin tem o cartão "Cancelamentos nos últimos 90 dias", com duas listas: quem pediu para sair, por motivo, e outros encerramentos, como falha no pagamento ou conta excluída. Cada pessoa conta uma vez, pela data do pedido, e sai da contagem se desistir antes do fim do período. Só entram cancelamentos a partir da entrega; os anteriores não aparecem.

⚠️ **CTO:** ligar a pergunta de motivo no portal de cliente da Stripe, em teste e em produção, senão tudo cai em "Não informado". Depois, rodar em conta de teste o roteiro de cancelamento de pré-produção: o formato do agendamento e o momento em que o motivo chega ainda não foram vistos com a Stripe real.
