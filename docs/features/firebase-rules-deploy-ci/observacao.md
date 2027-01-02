---

### Observação

Publicar as regras de acesso e os índices do banco Firebase era um passo manual, rodado à mão por quem fazia a entrega. Nada avisava quando a versão no ar ficava para trás do código.

Agora, cada mudança que entra na branch principal publica sozinha as regras do banco, os índices e as regras de arquivos, só depois que os testes passam. Um índice retirado do arquivo não é apagado, então nenhum dado some por engano. Exemplo: uma regra nova aprovada no merge já vale para os usuários logo depois, sem ninguém lembrar de publicar. Sem a configuração, a etapa é pulada com um aviso e nada muda.

⚠️ **Quem administra o fork:** para ligar a publicação, crie no Google Cloud a identidade com os quatro papéis do Firebase, cadastre as variáveis no GitHub e proteja a branch principal, seguindo o roteiro em docs/FORKING.md. Só um deploy num projeto real confirma que os papéis bastam.
