# Critérios de Aceite (Checklist)

Medidos em 30/12/2026 nos emuladores, com API e app de pé. Legenda: ✅ aprovado, ❌ reprovado, 🔒 não verificado.

- [x] **Edição sobre versão antiga é recusada** ✅
  Com `expectedUpdatedAt` diferente do gravado, `PUT /entities/[id]` responde 409 `RECORD_CHANGED` e não altera campo
  nenhum, com ou sem mudança de anexos. Medido por chamada direta à API e pela tela em duas abas. Meio: e2e, API, teste
  de rota.

- [x] **Duas gravações simultâneas nunca passam as duas** ✅
  Com a mesma versão nas duas escritas, uma grava e a outra recebe o conflito, em quatro rodadas com e sem anexos.
  Retirando a comparação de versão, os dois testes falham com `['updated', 'updated']`. Meio: emulador.

- [x] **Quem não informa a versão continua como antes** ✅
  Sem `expectedUpdatedAt`, o `PUT` grava e responde 200 `{ data: { id } }`. O interruptor e o lote de status seguem por
  esse caminho. Meio: API, e2e.

- [x] **Versão malformada é recusada na borda** ✅
  Número, texto vazio, texto com 101 caracteres e corpo só com a versão respondem 400 `VALIDATION_FAILED`. Meio: API,
  teste de schema.

- [x] **Registro inalcançável responde 404** ✅
  Registro de outra organização responde 404 `ENTITY_NOT_FOUND` com a versão certa e com versão velha, então o 409 não
  revela que ele existe. Id inexistente e registro excluído também dão 404. Sem autenticação, a resposta é 401
  `AUTH_INVALID_TOKEN`. Meio: API, e2e.

- [x] **Conflito não apaga arquivo em uso** ✅
  Depois de um 409 e de "Salvar por cima", a foto trocada pela outra pessoa carrega na tela e os anexos dos dois lados
  existem no Storage com o conteúdo original. Meio: e2e com emulador de Storage, teste de rota.

- [x] **O diálogo explica e preserva o que foi digitado** ✅
  No conflito aparece o diálogo e nenhum toast, com o foco em "Continuar editando". Esse botão e Esc devolvem o
  formulário com o mesmo texto e o foco em "Salvar"; salvar de novo reabre o diálogo. Tab fica preso nos três botões,
  com anel de foco de 3 px. Meio: e2e, teste de componente.

- [x] **Carregar a versão atual** ✅
  O formulário recebe os valores salvos e o texto digitado é descartado. Uma foto trocada e não salva dá lugar, na
  prévia, à foto gravada. O salvamento seguinte responde 200. Meio: e2e, teste de componente.

- [x] **Salvar por cima** ✅
  Os campos do formulário substituem os salvos, inclusive o nome que a outra pessoa tinha mudado, e a tela volta para a
  lista. A foto que a pessoa não trocou não é enviada, e os arquivos anexados pela outra continuam. Meio: e2e, teste de
  componente.

- [x] **Falha em uma das saídas** ✅
  Com a requisição falhando na rede, "Carregar" e "Salvar por cima" fecham o diálogo, mostram "Um erro inesperado
  aconteceu" e mantêm o texto. Com o registro excluído, o toast é "Entidade não encontrada" com o código do erro. Durante
  a espera os três botões ficam desabilitados. Com o navegador marcado como offline, a gravação fica em pausa e o
  diálogo gira até a conexão voltar, como as outras gravações do app. Meio: e2e.

- [x] **Sem conflito com a própria pessoa** ✅
  Salvar, reabrir pela lista e salvar de novo não mostra aviso. O mesmo vale depois do interruptor e do lote de status.
  Clique duplo em "Salvar" envia um único `PUT`. Meio: e2e, teste de hook.

- [x] **Foto travada enquanto a gravação está no ar** ✅
  Durante o `PUT`, o seletor de arquivo, "Trocar imagem" e "Remover imagem" ficam desabilitados, e voltam depois do
  conflito. Meio: e2e, teste de componente.

- [x] **Renomear e anexar no mesmo salvamento** ✅
  A busca da listagem encontra o registro pelo nome novo. Meio: e2e, teste de repositório.

- [x] **Personificação não grava** ✅
  O botão de salvar fica desabilitado para o admin que personifica, então o diálogo não tem como abrir. O diff não mexe
  no guard nem nessa regra. Meio: teste de componente (`entityFormsReadOnly`); não repetido no navegador.

- [x] **Capacidade reaproveitável** ✅
  Um CRUD gerado numa cópia do repositório passa em lint, typecheck e nos testes gerados, e a tela dele mostra o diálogo,
  recarrega e salva por cima. Interruptor seguido de edição não gera aviso. Meio: cópia descartável e e2e.

- [x] **Três idiomas, temas e larguras** ✅
  Os textos aparecem em pt-br, en e es, em claro e escuro, a 320, 390 e 1440 px, sem corte nem rolagem lateral. Em es a
  1440 px o terceiro botão passa para a segunda linha, como o plano previu. O menor contraste medido é 4,8:1. Meio: e2e.

## Roteiro de teste manual

Preparação: `pnpm emulators`, `pnpm --filter api seed:emulator`, API e app com as variáveis do `.env.example` de cada um.
Entre com `user@example.com`; a senha do seed está em [`docs/SETUP.md`](../../../SETUP.md).

| # | Passos | Resultado esperado |
|---|--------|--------------------|
| 1 | Abra "Joana Ribeiro" em duas abas. Na aba A, mude o nome e salve. Na aba B, escreva uma descrição e salve | Diálogo "Este registro mudou enquanto você editava", sem toast, texto de B intacto |
| 2 | Em B, clique em "Continuar editando". Salve e aperte Esc | Formulário igual, foco em "Salvar", diálogo de volta a cada salvamento |
| 3 | Salve e escolha "Carregar a versão atual" | Valores de A no formulário. Salvar em seguida funciona sem aviso |
| 4 | Repita o passo 1 e escolha "Salvar por cima" | Volta para a lista; o registro fica com todos os campos de B |
| 5 | Salve um registro, reabra pela lista e salve. Depois ligue ou desligue na lista, abra e salve. Repita com o lote de status | Nenhum aviso |
| 6 | Abra em A e B. Em A, troque a foto e salve. Em B, mude só a descrição e salve por cima | A foto de A continua e aparece |
| 7 | Abra em A e B. Em A, anexe um PDF e salve. Em B, anexe outro, salve e escolha "Salvar por cima" | Os dois anexos aparecem e baixam |
| 8 | Troque a foto sem salvar, provoque o conflito em outra aba e carregue a versão atual | A prévia mostra a foto gravada |
| 9 | Com o diálogo aberto, exclua o registro em outra aba e use cada saída | Toast "Entidade não encontrada", diálogo fechado, formulário intacto |
| 10 | Com o diálogo aberto, derrube a API e use "Carregar" ou "Salvar por cima" | Toast de erro, diálogo fechado, formulário intacto |
| 11 | Repita o passo 1 em en e es, em claro e escuro, a 390 px | Três botões inteiros, empilhados no celular |
