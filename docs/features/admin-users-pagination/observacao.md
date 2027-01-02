---

### Observação

A lista de usuários do admin e o seletor de personificação carregavam todas as contas de uma vez, com uma consulta de login para cada conta. Funcionava com poucos usuários, mas cada abertura ficaria mais cara e mais lenta conforme a base crescesse.

Agora a lista mostra 20 pessoas por vez, as mais novas primeiro, com "Carregar mais" para as demais. A busca por e-mail completo encontra qualquer conta; o nome parcial filtra só o que já apareceu na tela. O seletor de personificação fica no topo do painel, na auditoria e nas feature flags. Exemplo: com 310 usuários, abrir a lista agora lê 21 registros, e não 310.

⚠️ **CTO:** publicar os dois índices novos da coleção de usuários no Firestore antes do deploy, conforme a seção 1.18 do roteiro de pré-produção. Sem eles, a lista mostra erro ao carregar.
