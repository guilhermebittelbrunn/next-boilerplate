---

### Observação

Trocar o valor de um plano exigia entrar no painel da Stripe, criar outro preço e desativar o antigo à mão. Quem esquecia a segunda parte deixava dois valores à venda ao mesmo tempo.

Agora o admin troca o valor na tela Preços, num diálogo que mostra o valor atual e o novo antes de confirmar. Exemplo: o plano Pro sai de R$ 49,90 para R$ 59,90 por mês; a página de preços passa a mostrar o valor novo, e quem já assina segue pagando R$ 49,90. Cada troca fica registrada no histórico de auditoria com os dois valores.

⚠️ **CTO:** a chave da Stripe usada pela API precisa de permissão de escrita em preços, produtos e portal de cobrança; se faltar alguma, a troca para no meio e o plano mostra "Concluir troca" até alguém concluir. Além disso, a troca ainda não foi medida numa conta de teste da Stripe: rode-a lá antes de usar em produção, seguindo a lista da documentação de pré-produção.
