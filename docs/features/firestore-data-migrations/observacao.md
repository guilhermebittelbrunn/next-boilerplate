---

### Observação

Cada mudança na forma dos dados trazia um script avulso para rodar no banco, sem registro de quem já tinha rodado. Um projeto que atualizasse o sistema meses depois não sabia quais scripts faltavam, em que ordem rodar, nem se algum já tinha sido aplicado.

Agora um único comando lista as mudanças pendentes de cada projeto e mostra, sem gravar nada, quantos registros cada uma alteraria. Só grava com confirmação explícita: em projeto real, é preciso digitar o id do projeto. Cada mudança aplicada fica registrada e não roda de novo. Se uma falhar no meio, o comando para, diz onde parou, e repetir não duplica nada. As três conversões que já existiam entram como as primeiras dessa lista.

⚠️ **CTO:** depois do deploy da API, rodar as pendentes em cada projeto de produção, conferindo as contagens antes de aplicar. Num projeto real, o comando ainda não foi executado.
