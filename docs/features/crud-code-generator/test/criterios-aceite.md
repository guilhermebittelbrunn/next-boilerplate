# Critérios de aceite: gerador de CRUD (`pnpm crud`)

Status: ✅ verificado nesta etapa, ❌ falhou, 🔒 não verificado.

**✅ Gerar um recurso a partir de um arquivo de respostas**

`pnpm crud --args` cria o slice completo (SDK, API, painel, i18n, testes) e informa o índice do Firestore a publicar. Numa cópia descartável, `product` e `gadget` criaram 28 arquivos e alteraram 14 cada. O `lint`, `typecheck` e `test` do recurso gerado foram medidos pelo `/review` (`crud:check`, 32 de 32) e não repetidos aqui.

**✅ Cancelar as perguntas não altera arquivos**

Ctrl+C durante as perguntas sai com código 1 e o hash da árvore fica igual.

**✅ Perguntas do terminal e arquivo de respostas geram a mesma saída**

Um recurso com texto, seleção e switch saiu idêntico pelos dois caminhos (`diff -r` entre duas cópias).

**✅ Listar, criar, editar, alternar, excluir e desfazer**

As telas geradas percorrem o ciclo inteiro. A exclusão pede confirmação, mostra "Registro excluído." com "Desfazer", e o desfazer traz o registro de volta.

**✅ Campos obrigatórios, números e datas**

Rótulos obrigatórios têm asterisco, inclusive texto longo e data. Envio vazio mostra a mensagem em cada campo. `0,0004` aparece igual na lista e no formulário. `01/01/2026` no fuso de São Paulo continua sendo 1 de janeiro.

**✅ Estados vazio e de erro**

Lista sem registros mostra "Nenhum registro cadastrado.". Com a listagem respondendo 500, a tela mostra o erro e "Tentar de novo". Edição de id inexistente mostra "The record could not be loaded." e "Try again". O esqueleto de carregamento não foi observado.

**✅ Isolamento entre organizações**

Ler e excluir o produto de outra organização responde `PRODUCT_NOT_FOUND`, e alterar responde 404. Sem autenticação, 401. Admin sem personificação recebe `COMMON_PANEL_FORBIDDEN`.

**🔒 Admin personificando**

Não exercitado.

**✅ Exportação de conta**

`records.products` e `records.gadgets` trazem o que a pessoa criou, incluindo o registro em soft delete e o criado na organização de outra pessoa.

**✅ Exclusão de conta**

Os registros da organização da pessoa somem, inclusive o que estava em soft delete. O registro que ela criou na organização de outra pessoa e o registro da outra pessoa ficam.

**✅ Três idiomas**

pt-br, en e es exibem títulos, colunas, botões e mensagens traduzidos. Número e data seguem o idioma (`1,234,567.891` e `1/1/2026` em inglês).

**✅ Tema e celular**

Claro, escuro e 375 px sem rolagem horizontal da página; a tabela rola por dentro. Inputs com fonte de 16 px.

**🔒 Modo `simple`, `pnpm build` e tempo do job `generator` no GitHub Actions**

Não verificados.

## Roteiro manual

Numa cópia descartável do repositório, com `pnpm emulators`, `pnpm seed`, `api` e `app` de pé:

| Passo | Entrada | Resultado esperado |
|---|---|---|
| 1 | `pnpm crud --args turbo/generators/crud/fixtures/product.json` (caminho absoluto) | arquivos criados e aviso do índice |
| 2 | entrar como usuário comum do seed e abrir `/pt-br/products` | lista vazia |
| 3 | "Novo" e "Salvar" sem preencher | "Preencha este campo." em Nome e Preço |
| 4 | Preço `0,0004`, lançamento 01/01/2026, salvar | lista mostra `0,0004` e `01/01/2026` |
| 5 | ligar "Destaque" e recarregar | continua ligado |
| 6 | excluir, confirmar e "Desfazer" | registro volta |
| 7 | abrir `/en/products/edit/inexistente` | erro com "Try again" |
| 8 | exportar os dados da conta | `records.products` presente |
| 9 | excluir a conta | registros da organização própria somem |
