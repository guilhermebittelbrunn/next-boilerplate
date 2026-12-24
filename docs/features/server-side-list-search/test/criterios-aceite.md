# Critérios de Aceite (Checklist)

Status: ✅ verificado nesta rodada, ❌ falhou, 🔒 não verificado (depende de algo que este ambiente não tem).

- [x] ✅ **A busca encontra um registro que não foi carregado**
  Com centenas de registros e 20 na tela, buscar o mais antigo pelo nome o traz na primeira resposta. Meio: e2e e teste de emulador.

- [x] ✅ **Prefixo de qualquer palavra do nome**
  "zaca" encontra "Zacarias Antigo" e "silva joao" encontra "João da Silva", em qualquer ordem. O meio da palavra ("ilva") e a descrição ("flagship") não encontram nada, como a spec define. Meio: e2e e unitário.

- [x] ✅ **Acentos e maiúsculas são ignorados**
  "joao" e "JOÃO" encontram "João da Silva". Meio: e2e e unitário.

- [x] ✅ **Isolamento entre organizações**
  O usuário comum não encontra registros da segunda conta ("alex", "other"), e a segunda conta não encontra "zacarias" (resposta `items: []`). `GET /entities/{id}` de outra organização devolve 404 `ENTITY_NOT_FOUND`. Sem token, a busca devolve 401 `AUTH_INVALID_TOKEN`. Meio: e2e, API e emulador.

- [x] ✅ **Termo sem nada pesquisável, vazio ou longo demais**
  "@@" e um emoji devolvem lista vazia, sem cair na listagem inteira. Termo só com espaços devolve a listagem. 255 caracteres são aceitos e 256 devolvem 400 `VALIDATION_FAILED`. Cursor inválido devolve 400 `PAGINATION_CURSOR_INVALID`. Meio: API e rota.

- [x] ✅ **Espera a digitação parar**
  Seis teclas em "pagina" e onze em "comprimento" (150 ms entre elas) geraram uma requisição cada. Meio: e2e.

- [x] ✅ **Paginação dentro da busca**
  45 resultados chegam em 20, 20 e 5, sem repetição, e o botão some na última página. Meio: e2e, hook e componente.

- [x] ✅ **Teto de leitura por requisição**
  Com 320 registros que têm só a palavra mais longa, buscar "comprimento zulu" devolve página vazia com o texto de continuar e o botão "Carregar mais". Um clique traz os três registros que combinam. Meio: e2e e unitário.

- [x] ✅ **Limpar devolve a listagem**
  O X, o botão do estado vazio e apagar o texto voltam para a listagem na hora. Os dois botões devolvem o foco ao campo. Meio: e2e e componente.

- [x] ✅ **Estado de carregando**
  Durante a troca de termo as linhas anteriores ficam com opacidade 0,6, a tabela tem `aria-busy="true"`, os switches ficam desabilitados e o campo mantém o foco. Meio: e2e e componente.

- [x] ✅ **Estado vazio**
  A tela mostra "Nenhum resultado para “termo”." com "Limpar busca". Termo longo sem espaço quebra a linha, sem estouro horizontal em 390 px. Meio: e2e.

- [x] ✅ **Estado de erro**
  Com 503 `PAGINATION_INDEX_MISSING`, o campo continua na tela e o bloco de erro mostra "A listagem está indisponível no momento. Tente de novo em instantes.". "Tentar de novo" e "Atualizar" tiram o erro enquanto a nova consulta roda. Depois de "Tentar de novo" o foco vai para o `body` (ver `report.md`, defeito P2). Meio: e2e e componente.

- [x] ✅ **Falha no "Carregar mais" dentro da busca**
  O erro ocupa o lugar das linhas e "Tentar de novo" traz as 20 primeiras de volta, com o botão de carregar mais. Meio: e2e e componente.

- [x] ✅ **Editar, excluir, desfazer e alternar dentro da busca**
  Excluir pela busca leva ao vazio e "Desfazer" traz o registro. Depois de renomear "Marcos" para "Marcelo", a busca acha o nome novo e não o antigo. O switch alterado na busca aparece alterado na listagem. Com a API recusando, o switch volta ao valor anterior na busca e na lista. Meio: e2e e hook.

- [x] ✅ **Admin personificando**
  A busca mostra só os registros do usuário personificado, os switches e "Novo" ficam desabilitados. Meio: e2e.

- [x] ✅ **Troca de usuário personificado com busca respondida**
  Aparece o esqueleto, sem linha do usuário anterior e sem "Nenhum resultado" antes da resposta. Meio: e2e e componente.

- [x] ✅ **Troca de usuário com a busca em voo, conforme a decisão da revisão**
  As linhas do usuário anterior ficam esmaecidas até a resposta nova chegar, depois somem. Nenhum resultado da consulta antiga é exibido. Meio: e2e.

- [x] ✅ **Gravação dos termos e campo interno**
  `POST`, `PUT` com nome e seed gravam `searchTerms`. `PUT` com `searchTerms` no corpo não altera o gravado. `POST`, `GET` por id, listagem, busca, resumo e exportação da conta não devolvem o campo. Meio: API e unitário.

- [x] ✅ **Preenchimento de registros antigos**
  Com 230 registros sem termos, um deles excluído: dry-run conta 230, `--apply` grava 230, novo dry-run e novo `--apply` informam 0, `updatedAt` não muda. `--collection=user` é recusado. Meio: emulador e unitário.

- [x] ✅ **Anúncio para leitor de tela**
  A região de status passa por "Carregando…", vazio e um anúncio final, sem repetir a cada tecla. Medido no DOM. Meio: e2e e componente.

- [x] ✅ **Três idiomas, dois temas e duas larguras**
  Placeholder, vazio, continuar e contagem saem em pt-br, en e es, em claro e escuro, em 390 e 1440 px. Contraste do placeholder e do texto de vazio: 6,02 no claro e 7,32 no escuro. Meio: e2e.

- [x] ✅ **Telas com `searchFields` seguem iguais**
  Em `/admin/users`, filtro sem diferenciar maiúsculas, contagem, vazio e limpar funcionam. O caminho sem a prop `search` não mudou de lógica e os testes antigos do `Table` passam. Não houve comparação lado a lado com `main`. Meio: e2e e testes.

- [ ] 🔒 **Índice composto publicado e erro real do Firestore**
  O emulador não exige índice composto. Só um projeto Firebase mostra o índice em construção e o 503 legítimo; o 503 desta rodada foi injetado por um proxy.

- [ ] 🔒 **Leitor de tela e teclado virtual em aparelho real**
  Não há leitor de tela nem telefone neste ambiente. O que se mediu foi o texto no DOM e a fonte de 16 px no campo em 390 px.

- [ ] 🔒 **Modo de produto `simple`**
  A passada rodou em `subscription`. A busca não lê o modo de produto no código.

## Roteiro de teste manual

Pré-requisitos: JDK 21, `pnpm emulators`, `pnpm seed`, `pnpm --filter api dev`, `pnpm --filter app dev`. Contas do seed em `docs/SETUP.md`.

1. Entre com o usuário comum, abra `/pt-br/entities` e crie "João da Silva". Esperado: aparece no topo.
2. Crie mais de 20 registros com nomes começando por "Pagina". Esperado: a listagem mostra 20 e "Carregar mais".
3. Digite "joao". Esperado: só "João da Silva" depois de uma pausa curta.
4. Digite "silva joao". Esperado: o mesmo resultado.
5. Digite "ilva". Esperado: "Nenhum resultado para “ilva”.".
6. Clique em "Limpar busca". Esperado: listagem normal e foco no campo.
7. Digite "pagina" e use "Carregar mais" até sumir. Esperado: total igual ao criado, sem repetição.
8. Busque "joao", alterne o switch, limpe. Esperado: o switch continua alterado.
9. Busque "joao", exclua e clique em "Desfazer". Esperado: o registro volta.
10. Pare a API e busque um termo novo. Esperado: bloco de erro com "Tentar de novo" e campo na tela. Religue a API e clique no botão. Esperado: resultado.
11. Entre como admin, escolha "Painel do usuário", atue como o segundo usuário e busque "joao". Esperado: nenhum resultado, switches e "Novo" desabilitados.
12. Troque o usuário pelo seletor do topo com uma busca na tela. Esperado: esqueleto e depois o resultado do novo usuário.
13. Repita os passos 3 a 6 em `/en` e `/es`, no tema escuro e em 390 px.
14. Contra o emulador, apague `searchTerms` de um registro. Esperado: some da busca e continua na listagem. Rode `pnpm --filter api backfill-search-terms`, depois com `--apply`, depois sem. Esperado: 1, 1 e 0.
