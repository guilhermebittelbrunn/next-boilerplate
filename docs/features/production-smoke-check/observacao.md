---

### Observação

Conferir se o site publicado estava bem configurado dependia de uma lista de verificações feitas à mão a cada entrega, e algumas davam resposta errada: um bloqueio que barrava a leitura passava como se a proteção do banco de dados estivesse funcionando.

Agora um comando confere o produto de fora, sem login, em 21 pontos, e mostra uma tabela com aprovado, reprovado ou não verificado, a gravidade e o valor encontrado. Exemplo: se a política de privacidade deixar de avisar que o texto veio de um modelo de partida, em qualquer idioma, o item sai reprovado e o comando termina com erro. Quando a proteção do site barra a leitura, o item fica como não verificado, nunca como aprovado. Não há nada novo para configurar.

⚠️ **QA:** esta entrega ainda não foi conferida com a proteção contra robôs ligada, nem com o banco de dados e a conexão segura do ambiente de produção. No primeiro deploy de produção, rode o comando com o endereço publicado, o projeto do banco de dados e a chave pública, e trate os itens não verificados como pendentes até confirmar.
