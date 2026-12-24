---

### Observação

Atualizar um fork a partir do core exigia um roteiro manual de seis passos e a comparação, de cabeça, entre o que o core mudou e o que o produto já personalizou. Era lento, e um conflito mal resolvido podia apagar personalizações do produto.

Agora um único comando na raiz do fork mostra de qual versão o produto partiu, as versões novas com suas entregas e passos manuais, e os arquivos que vão pedir atenção. Exemplo: um fork na 1.0.0 com o core na 1.2.0 vê "Versões novas: 2" e três arquivos em conflito, sem nada alterado no produto. O guia agora começa por esse relatório e manda registrar a atualização no histórico, para que a próxima não repita conflitos já resolvidos.

⚠️ **Quem mantém o core:** publicar a versão 1.0.0 no repositório do core, apontando para o ponto em que ela foi fechada. Sem isso, o relatório diz que não há versão publicada em nenhum fork.
⚠️ **QA:** na PR, conferir que a verificação automática passou com a etapa nova, pois até aqui ela só foi medida na máquina de teste.
