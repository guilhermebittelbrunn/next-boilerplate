---

### Observação

Quem trocava a senha, vinculava ou desvinculava um método de login, ligava ou desligava a verificação em duas etapas, usava um código de recuperação ou entrava por um navegador ou sistema que nunca tinha aparecido na conta não recebia nenhum aviso por e-mail.

Agora cada um desses eventos envia um e-mail ao endereço da conta, com o que mudou, o horário em UTC e um botão para a aba Segurança. Exemplo: o primeiro acesso pelo Chrome no Windows gera um aviso, e os seguintes pelo mesmo navegador não geram. Confirmar dez vezes o mesmo vínculo de Google envia um só e-mail. Um administrador que age na conta de outra pessoa não avisa o titular.

⚠️ **CTO:** antes de ir para produção, publicar o índice composto de auditoria no Firestore, configurar `NEXT_PUBLIC_APP_URL` no projeto da API (sem ela, o e-mail sai sem os links) e confirmar o domínio verificado na Resend. Sem o índice, a confirmação repetida de vínculo volta a enviar e-mail.
