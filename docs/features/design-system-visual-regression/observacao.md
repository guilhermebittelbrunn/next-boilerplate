---

### Observação

Trocar um token ou atualizar um componente do design system muda dezenas de telas de uma vez, mas a revisão da PR só mostra o código alterado. Defeitos como um campo sem borda no tema escuro só apareciam quando alguém abria a tela.

Agora o comando `pnpm visual` abre cada seção do catálogo de componentes nos temas claro e escuro e na versão de celular, e compara com imagens de referência guardadas no repositório. Se algo mudou, a falha diz qual seção mudou e mostra antes, depois e a diferença. Em PRs que mexem na aparência, a comparação roda sozinha no CI e uma diferença aparece como aviso, sem bloquear o merge. Nenhuma tela do produto mudou, e a comparação passou sem diferença em cinco execuções completas seguidas.

⚠️ **QA:** abrir a PR e conferir se o job de comparação visual conclui sem diferença em até 25 minutos, porque ele ainda não rodou no CI. Quem for rodar `pnpm visual` na própria máquina precisa do Docker ligado.
