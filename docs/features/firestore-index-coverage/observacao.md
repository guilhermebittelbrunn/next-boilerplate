---

### Observação

Uma consulta nova com filtro e paginação passava em todos os testes, porque o ambiente de teste aceita busca sem configuração prévia. No projeto real, o banco recusava a busca até alguém cadastrar a configuração dela, e a listagem respondia erro para o usuário.

A suíte agora lê as consultas do código, descobre a configuração que cada uma exige e reprova quando ela falta, com o trecho pronto para colar. Exemplo: se a configuração de notificações por usuário sumir, o teste falha apontando essa consulta, em vez de a tela quebrar em produção. Configuração sobrando só gera aviso.

⚠️ **QA:** no projeto Firebase real, com a configuração publicada, conferir a criação de entidade com limite de plano, a contagem de entidades por organização e a segunda página da atividade da conta, e registrar o resultado no card. Caso raro, sem uso hoje: configuração repetida em outra ordem reprova em vez de avisar; fica para o time da API.
