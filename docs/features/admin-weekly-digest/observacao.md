---

### Observação

Quem mantém vários produtos feitos a partir deste core precisava abrir o painel de cada um para saber se cadastros, vendas ou lista de espera tinham mudado. Quase sempre descobria tarde, quando algo já tinha parado.

Agora, no começo de cada semana, cada endereço configurado recebe um e-mail com os números da semana fechada ao lado dos da semana anterior: cadastros, assinaturas, compras avulsas, receita e lista de espera. Por exemplo, 3 cadastros contra 2 na semana anterior aparecem na mesma linha. A receita soma faturas pagas, sem descontar reembolsos, e vem separada por moeda. Sem endereços configurados, nada é enviado e nenhum erro aparece. Em inglês, valores muito grandes podem quebrar no meio do número em telas de 320 px.

⚠️ **Dono do produto ou quem configura o fork:** na Vercel do projeto da API, definir `WEEKLY_DIGEST_RECIPIENTS` com até 5 e-mails e confirmar que `CRON_SECRET` existe. A entrega numa caixa de entrada real ainda não foi testada, então conferir o primeiro envio.
