---

### Observação

Quem cria um produto a partir do núcleo herda as sobras dele: bibliotecas instaladas sem uso e código que ninguém chama mais. Achar isso dependia de revisão manual, e algumas bibliotecas eram usadas sem estarem declaradas, o que funcionava por acaso.

Agora o CI reprova quando há biblioteca sem uso ou usada sem declaração, com a instrução do que corrigir. Por exemplo, um pacote instalado e não usado derruba a verificação com o nome dele e o arquivo onde aparece. Código e arquivos sem uso só geram aviso. Nesta entrega, saíram 20 bibliotecas sem uso e entraram 8 declaradas. Para quem usa o produto, nada muda: senha errada continua mostrando erro e senha certa, sucesso.

⚠️ **CTO:** forks que receberem esta versão do núcleo podem ter o CI reprovado por biblioteca sem uso que já tinham. Avise os times no anúncio da atualização; o caminho para corrigir está na seção de CI do guia de forks.
