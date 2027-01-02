---

### Observação

Quem publicava o produto na Vercel podia errar a chave de pagamento sem perceber. Um preview com a chave real da Stripe subia normalmente e podia cobrar pessoas de verdade, e uma produção com chave de teste liberava planos pagos sem pagamento de verdade.

Agora o preview e o ambiente de desenvolvimento com chave real não sobem, e a mensagem de subida diz qual variável trocar. Produção com chave de teste sobe, mas para de vender: checkout e compra avulsa mostram que a cobrança não está disponível, e a aba de cobrança mostra "Cobrança em breve". Eventos de teste da Stripe recebidos nesse estado são ignorados, então não liberam plano nem crédito, e quem já assinava mantém o acesso. Para demonstrar com chave de teste, defina `BILLING_TEST_KEY_IN_PRODUCTION_ENABLED` como `"true"` na API.

⚠️ **Quem publica na Vercel:** antes de atualizar, troque a chave real por uma de teste no ambiente Preview da API, senão o preview deixa de subir. Em Production, mantenha essa variável vazia, salvo para demonstração.
