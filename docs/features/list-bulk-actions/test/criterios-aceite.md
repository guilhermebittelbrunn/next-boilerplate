# Critérios de Aceite (Checklist)

Marcação: ✅ verificado e correto, ❌ falhou, 🔒 não verificável neste ambiente. O meio de verificação fica no fim de
cada critério. "Navegador" é a passada com `agent-browser` sobre emuladores, descrita no
[`report.md`](report.md).

- ✅ **Seleção por linha e pelo cabeçalho, com estado parcial**
  Cada linha da lista de `entity` tem uma caixa, e a do cabeçalho age sobre as linhas visíveis. Com parte marcada, o
  cabeçalho fica em `aria-checked="mixed"` e desenha o traço; com todas, marcado; clicar de novo desmarca. Lista vazia
  desabilita a caixa do cabeçalho. Meio: componente e navegador.

- ✅ **Barra de ações só com seleção**
  Sem nada marcado não há barra. Ao marcar, aparece no rodapé com a contagem ("1 selecionada", "5 selecionadas") e os
  botões ativar, desativar, excluir e limpar. Limpar remove a barra e leva o foco à caixa do cabeçalho. Meio:
  componente e navegador.

- ✅ **Exclusão em lote com uma confirmação que diz a quantidade**
  Um só diálogo: "Excluir 5 entidades?" ou "Excluir 1 entidade?", com "Depois de excluir, você tem alguns segundos para
  desfazer." O foco abre em "Cancelar", e cancelar devolve o foco ao botão "Excluir" sem enviar nada. Meio:
  componente e navegador.

- ✅ **Desfazer devolve os registros à lista e ao dashboard**
  Excluir cinco e clicar em "Desfazer" no aviso restaura os cinco ("5 entidades restauradas.") e o painel inicial volta a
  8 registros e 7 ativas. O desfazer continua valendo depois de ir para outra tela pela navegação lateral. Meio: hook,
  emulador e navegador.

- ✅ **Desfazer devolve só o que este lote excluiu**
  Com um registro marcado já excluído por fora, o aviso conta todos como excluídos, sem alerta de parcial, e o desfazer
  restaura apenas os que o lote tirou. Meio: hook e navegador.

- ✅ **Ativar e desativar em lote**
  Os interruptores mudam sem recarregar a lista (um `POST /entities/bulk/status`, nenhum `GET`), e o total de ativas
  confere com `GET /entities/summary`. Um registro que outra sessão já tinha desativado também aparece desativado.
  Registro que já está no estado pedido conta como aplicado. Meio: hook, emulador e navegador.

- ✅ **Teto de 100 por lote na tela**
  Com 101 ou mais marcadas, a barra mostra "Máximo de 100 por vez", os três botões ficam com `aria-disabled` e
  `aria-describedby` apontando para o aviso, e nenhum pedido sai. "Limpar seleção" continua ativo. Com exatamente 100, o
  lote é aplicado. Meio: componente e navegador.

- ✅ **Teto de 100 por lote na API**
  101 ids nas três rotas respondem 400 `BULK_LIMIT_EXCEEDED`, contando repetidos, e nada é gravado. 100 ids passam. Meio:
  rota e `curl`.

- ✅ **Corpo inválido**
  `ids` ausente, vazio, com item que não é texto, corpo que não é JSON ou `enabled` ausente ou não booleano respondem 400
  `VALIDATION_FAILED`; corpo acima de 100 KiB responde 413. Id malformado (`a/b`, `__x__`) é ignorado, sem 500. Meio:
  rota e `curl`.

- ✅ **Registro de outra organização fica intacto**
  Um id alheio nas três rotas responde 200 com `applied: 0` e `changedIds: []`, igual a um id inexistente. O documento
  mantém `enabled`, `deletedAt` e `updatedAt`. Meio: emulador e `curl`.

- ✅ **Sem sessão não há escrita**
  As três rotas respondem 401 `AUTH_INVALID_TOKEN` sem token. Meio: rota e `curl` (exclusão).

- ✅ **Personificação sem seleção e sem escrita**
  O admin atuando como usuário comum não vê caixas, barra nem região de anúncio, e os interruptores ficam desabilitados.
  As três rotas respondem 403 `AUTH_REQUEST_IMPERSONATION_READ_ONLY`. Meio: componente, rota, navegador e `curl`.

- ✅ **Resultado parcial na ação**
  Se um registro marcado sumiu, o aviso diz "Entidades desativadas: 2 de 3. Não encontradas: 1." e a lista se atualiza.
  Meio: hook e navegador.

- ✅ **Resultado parcial no desfazer por limite do plano**
  Com `ENTITY_FREE_LIMIT=8`, excluir 8, criar 5 e desfazer mostra "Entidades restauradas: 3 de 8. Não voltaram: 5.", e o
  uso para em 8 de 8. Voltam os do topo da lista. Meio: rota, emulador e navegador.

- ✅ **Busca limpa a seleção e "Carregar mais" mantém**
  Digitar na busca zera as marcas e anuncia "Seleção limpa". "Carregar mais" acrescenta linhas, mantém as marcadas e o
  cabeçalho passa a parcial. Um registro marcado, excluído pelo menu da linha e restaurado com a busca preenchida volta
  sem marca. Meio: componente e navegador.

- ✅ **Falha na ação mantém a seleção**
  Com a API fora, cada ação mostra "Um erro inesperado aconteceu", as linhas continuam marcadas e o foco fica no botão
  acionado. Na exclusão, o diálogo fecha e o foco volta a "Excluir". Meio: componente e navegador.

- ✅ **Falha ao carregar esconde a barra**
  Quando o recarregamento termina em erro, a tabela dá lugar a "Tentar de novo" e a barra sai junto. Ao tentar de novo
  com a API de pé, as marcas voltam. Enquanto o React Query ainda está tentando, tabela e barra continuam na tela. Meio:
  componente e navegador.

- ✅ **Uma requisição por ação**
  Clique duplo em ativar, desativar e na confirmação de exclusão gera um único `POST`. Durante a requisição os três
  botões ignoram o clique, o acionado mostra o spinner e os interruptores das linhas enviadas ficam desabilitados.
  Marcar outra linha nesse intervalo é permitido, e ela continua marcada depois. Meio: componente e navegador.

- ✅ **Teclado**
  Espaço marca e desmarca; Tab chega à barra; Enter aciona. Depois de ação concluída, o foco vai para a caixa do
  cabeçalho, ou para a busca quando a lista esvazia. Se a pessoa já saiu da barra, o foco não muda. A linha focada não
  fica atrás da barra. Meio: componente e navegador.

- ✅ **Nomes acessíveis e anúncio da contagem**
  A árvore de acessibilidade mostra "Selecionar todas as linhas visíveis", "Selecionar {nome}" por linha, a região "Ações
  em lote" e botões com nome mesmo quando só há ícone. A região de status, fora da barra, diz a contagem, o limite e
  "Seleção limpa". Nome com `$&` aparece literal na caixa. Meio: componente, navegador e snapshot.

- 🔒 **Leitura por leitor de tela real**
  O ambiente não tem VoiceOver nem NVDA dirigíveis. O conteúdo da região de status e os nomes foram conferidos, mas não a
  fala.

- 🔒 **Toque em aparelho real**
  As caixas medem 16 px e a classe `hit-area` amplia a área para 28 px com ponteiro grosso, o que foi lido no CSS e não
  exercitado em aparelho. Os botões da barra medem 36 por 36 px.

- ✅ **Mobile de 390 px nos três idiomas**
  A barra fica em uma linha, com 69 px, ícones centrados e contagem legível mesmo com 110 marcadas. Avatar e nome
  aparecem sem rolar, a página não rola na horizontal e o aviso não cobre a barra. Em 320 px, em inglês acima do teto, o
  texto do limite quebra e a barra vai a 85 px. Meio: navegador.

- ✅ **Tablet e desktop**
  Em 768 px os botões mostram só o ícone; em 1024, 1280 e 1440 px mostram o rótulo, em uma linha de 69 px. No desktop,
  com a página rolada até o fim, o aviso cobre os 12 px de cima de três botões enquanto está na tela; o achado está como
  P2 no `report.md`. Meio: navegador.

- ✅ **Claro e escuro**
  Traço do estado parcial com contraste de 6,17 (claro) e 7,59 (escuro); texto de "Excluir" com 6,38 e 5,72, e 5,43 e
  4,51 com o mouse em cima; texto secundário na linha marcada com 5,46 e 6,66. Meio: navegador.

- ✅ **Outras listagens sem mudança**
  Usuários do admin e as tabelas do playground não têm caixa nem barra. Membros, convites, sessões e auditoria não foram
  abertos no navegador; o teste de componente cobre a ausência das caixas quando `selection` não é passada. Meio:
  componente e navegador.

- 🔒 **Rate limit nas rotas novas**
  Sem `ARCJET_KEY` o limite fica desligado, então o 429 não foi provocado.

## Roteiro de teste manual

Preparação: `pnpm emulators` (JDK 21), `pnpm seed`, `pnpm --filter api dev`, `pnpm --filter app dev`. Entre com
`user@example.com` do seed e crie ao menos 8 entidades.

| # | Passos | Resultado esperado |
|---|--------|--------------------|
| 1 | Marque cinco linhas, clique em "Excluir" e confirme | Diálogo "Excluir 5 entidades?"; aviso "5 entidades excluídas." com "Desfazer" |
| 2 | Clique em "Desfazer" e abra o painel inicial | "5 entidades restauradas." e os totais de antes |
| 3 | Marque uma linha | Barra, diálogo e aviso no singular |
| 4 | Desligue um interruptor, marque esse e outro e clique em "Ativar" | Os dois ligados sem recarregar; "2 entidades ativadas." |
| 5 | Marque três, exclua uma delas em outra aba e clique em "Desativar" | "Entidades desativadas: 2 de 3. Não encontradas: 1." |
| 6 | Com mais de 20 registros, marque duas e clique em "Carregar mais" | Marcas mantidas; cabeçalho parcial |
| 7 | Digite na busca | Barra some; nada marcado |
| 8 | Com mais de 100 registros carregados, use a caixa do cabeçalho | "Máximo de 100 por vez"; só "Limpar seleção" responde |
| 9 | Com `ENTITY_FREE_LIMIT=8` e as duas chaves da Stripe preenchidas, exclua tudo, crie 5 e desfaça | "Entidades restauradas: 3 de 8. Não voltaram: 5." |
| 10 | Só com teclado: Tab até uma caixa, Espaço, Tab até "Excluir", Enter, Tab, Enter | Exclusão feita; foco na caixa do cabeçalho, ou na busca se a lista esvaziou |
| 11 | Entre como admin, use "Ver conta" num usuário comum e abra Entidades | Sem caixas e sem barra; aviso de somente leitura |
| 12 | Derrube a API com linhas marcadas e clique em "Desativar" | Aviso de erro; marcas mantidas |
| 13 | `POST /entities/bulk/delete` com 101 ids | 400 `BULK_LIMIT_EXCEEDED`; nada excluído |
| 14 | Repita 1 e 3 em 390 px, no escuro, em `/en` e `/es` | Barra em uma linha e textos no idioma |
