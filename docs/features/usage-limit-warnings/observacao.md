---

### Observação

Quem chegava perto do limite do plano só descobria ao ser barrado: a criação de um item era recusada sem aviso antes.
Com os créditos acontecia o mesmo, o saldo acabava de repente e travava a próxima ação. A pessoa perdia o fio do
trabalho justo no momento em que um plano maior faria mais sentido.

Agora, ao usar 80% ou mais do limite, a listagem mostra quantos itens faltam para o máximo, com um link para ver os
planos, e a pessoa recebe um aviso no sino. Num plano de 10 itens, o aviso aparece no oitavo ("Faltam 2 itens") e no
nono ("Falta 1 item"), sem repetir a notificação; no décimo, o convite de limite atingido toma o lugar do aviso. Com
créditos, um uso que deixa o saldo abaixo do mínimo configurado mostra uma dica na aba de cobrança e gera um aviso no
sino. Quem está em plano sem limite, com cobrança desligada ou no modo simples não vê nada novo.

⚠️ **Quem publica o fork na Vercel:** definir `CREDITS_LOW_BALANCE` na API para ligar o aviso de créditos. O valor
precisa ser igual ou maior que o custo da ação mais cara. Sem a variável, só o aviso de 80% funciona.
