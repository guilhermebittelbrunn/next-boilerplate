---

### Observação

Um fork que divulga a landing em vários canais não sabia de onde vinha cada cadastro. O Google Analytics só conta quem aceitou cookies, e a lista de espera não guardava o canal. Sem isso, o admin não tinha base para decidir onde divulgar.

Agora cadastro e lista de espera guardam a campanha do link que a pessoa abriu ou, sem campanha, o site de onde ela veio. Quem abre a landing com `?utm_source=newsletter`, passa por preços, troca de idioma e se cadastra depois fica marcado como "newsletter". Na home do admin, a seção "Origem dos cadastros" mostra, em 7, 30 ou 90 dias, quantos cadastros e inscrições veio de cada origem. Cadastros anteriores aparecem como "Sem origem identificada". Diferente do pedido, a inscrição na lista de espera não some junto com a conta excluída, porque fica em outro registro.

⚠️ **CTO:** a criação de perfil ainda pode duplicar quando duas chamadas chegam juntas, problema anterior a esta entrega. Abrir spec própria para criar o perfil de forma atômica.
