---

### Observação

Na abertura do produto, o admin exportava a lista de espera, mandava o aviso por outra ferramenta e apagava a lista pelo terminal.

Agora a home do admin tem o botão "Enviar aviso" na seção Lista de espera. O admin vê o e-mail no idioma de cada inscrição, manda um teste para si e confirma. Cada pessoa recebe uma vez, com links para criar conta e sair. O envio anda 50 por dia: 500 inscritos levam cerca de 10 dias. O painel mostra enviados, faltantes e falhas, e a lista pode ser apagada depois de uma confirmação.

⚠️ **CTO:** antes do primeiro envio, configurar na Vercel da API o segredo do envio automático, os endereços públicos do app e do site e a chave do provedor de e-mail com domínio verificado, e publicar a API.
⚠️ **Dev:** depois de enviar ou apagar, o foco do teclado volta ao topo da página; levá-lo ao título da seção Lista de espera.
