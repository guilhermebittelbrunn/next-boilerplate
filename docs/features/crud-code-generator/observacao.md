---

### Observação

Criar um recurso para as organizações (lista, cadastro, edição, exclusão e exportação da conta) exigia copiar à mão o exemplo de entidade para dezenas de arquivos. Era lento e fácil de errar.

Agora `pnpm crud` gera o conjunto a partir do nome e dos campos. Com `product` e os campos nome, preço e situação, sai a tela de produtos nos três idiomas, com busca, edição, interruptor na lista e exclusão com "Desfazer". Cada produto fica na organização de quem o criou, e a exclusão e a exportação da conta já o incluem. Nome repetido ou campo inválido é recusado antes de qualquer escrita. Diferente do previsto, o servidor ganhou um registro de recursos que a exclusão e a exportação consultam; sem recursos gerados, o resultado de hoje não muda.

⚠️ **Responsável pelo fork:** publicar no Firebase o índice de cada recurso gerado, conforme o trecho que o comando imprime. Sem ele, a lista do recurso não abre e mostra erro.
