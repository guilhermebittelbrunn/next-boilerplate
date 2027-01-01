---

### Observação

Quando a Stripe não conseguia entregar os avisos de pagamento por mais de três dias (chave errada, destino dos avisos desativado no painel, publicação quebrada), esses avisos se perdiam e o cadastro ficava desatualizado: quem cancelou mantinha o acesso, e uma fatura paga podia faltar na receita.

Agora uma tarefa diária busca na Stripe os avisos dos últimos 30 dias que não chegaram e os aplica na ordem original; um comando manual faz o mesmo e tem modo de simulação. Exemplo: uma assinatura cancelada durante uma queda de dois dias aparece como cancelada na execução seguinte, sem ação do suporte. Um aviso antigo de outra assinatura deixou de derrubar a atual, exceto num caso raro que ainda pode reativar o acesso de quem cancelou.

⚠️ **Infra e QA:** cadastrar a variável `CRON_SECRET` na Vercel da API e publicar a API para a tarefa existir; sem ela, com a cobrança ligada, a tarefa falha todo dia. Medir na sandbox da Stripe a busca com o destino dos avisos desativado, que ainda não foi testada.
