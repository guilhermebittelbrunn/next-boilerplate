---

### Observação

Quem usava o painel não tinha como sugerir uma melhoria ou relatar um problema sem sair da tela, e a equipe não sabia de qual página cada relato vinha.

Agora o menu do perfil tem "Enviar feedback": a pessoa escreve até 2.000 caracteres, escolhe o tipo, e a mensagem chega junto com a página de origem. Quem tentar enviar mais de 10 vezes no mesmo dia vê um aviso de limite. O admin acompanha tudo na nova tela Feedback, filtra por aberto ou resolvido e marca o que já foi tratado. Os envios saem na exportação de dados e são apagados junto com a conta.

⚠️ **CTO:** publicar o índice de busca da coleção `feedback` no projeto de referência e em cada fork (`firebase deploy --only firestore:indexes`). Sem ele, os filtros Abertas e Resolvidas mostram erro; a lista completa segue funcionando. Também falta definir, em cada fork, por quanto tempo os envios ficam guardados.
