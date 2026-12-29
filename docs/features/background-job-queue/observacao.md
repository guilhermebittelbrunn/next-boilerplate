---

### Observação

Antes, a confirmação da lista de espera e o e-mail de boas-vindas saíam uma única vez. Se o provedor de e-mail recusava naquele momento, a mensagem se perdia sem aviso e sem nova tentativa.

Agora cada envio é registrado: sai na hora e, se o provedor recusar, é repetido sozinho em até cinco tentativas. Com a agenda diária padrão, cada repetição acontece no dia seguinte, então o prazo total é de cerca de quatro dias. Quem esgota as tentativas aparece na tela Tarefas em segundo plano, no painel do admin, e pode ser reenviado com um clique, sempre registrado na auditoria. Exemplo: se o provedor recusa a confirmação de uma inscrição na segunda e aceita na terça, a pessoa recebe na terça sem fazer nada.

⚠️ **CTO:** antes de liberar, cadastrar `CRON_SECRET` na Vercel da API (sem ela, nenhuma repetição automática roda) e publicar no Firestore o índice da coleção `job` por status e data de criação (sem ele, a tela de falhos dá erro).
