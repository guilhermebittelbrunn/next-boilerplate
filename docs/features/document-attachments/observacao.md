---

### Observação

Não dava para anexar documentos (contrato, laudo, nota) a um registro: o sistema só aceitava uma imagem de até 4 MB, e o arquivo ainda passava pelo servidor, que recusa envios acima de cerca de 4,5 MB.

Agora cada registro aceita até 10 documentos, em PDF ou imagem, enviados direto ao armazenamento de arquivos. Um PDF de 6 MB, por exemplo, é anexado, o registro é salvo e o arquivo baixa com o nome original. Tipo não permitido e arquivo vazio são recusados na hora. Quem personifica um cliente baixa os anexos, mas não altera. Excluir o registro ainda não apaga os arquivos.

⚠️ **CTO:** antes de liberar em produção, configurar em cada ambiente a regra de CORS e a regra de expurgo do armazenamento de arquivos (a de expurgo substitui as que já existirem), no console do Firebase, com o plano de cobrança ativo. Definir `FIREBASE_STORAGE_BUCKET` na API e `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` no app, com o mesmo valor, na Vercel.
