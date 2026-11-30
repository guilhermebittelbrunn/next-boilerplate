# Critérios de Aceite (Checklist)

Feature: atividade da conta visível para a própria pessoa (`GET /account/activity` e bloco "Atividade da conta" no
fim da aba Segurança). O status medido de cada critério está em `test/report.md`.

- [x] **A pessoa comum vê a própria atividade no fim da aba Segurança**
  Em `/<locale>/account?tab=security`, o último bloco da página se chama "Atividade da conta" e lista os eventos em que
  a pessoa aparece em `involvedUserIds`, do mais recente ao mais antigo, com a frase do evento e a data. Ações da
  própria pessoa usam a forma "Você ..." e ações de outra pessoa usam a frase de `byOthers` ("Um administrador acessou
  sua conta para dar suporte"), com o ícone de escudo só na linha de `impersonation.session`. Ação que o app ainda não
  conhece mostra `unknownAction`, nunca a chave crua.

- [x] **A resposta não carrega dado de terceiros**
  Cada item tem só `id`, `action`, `actorRole` (`self` ou `operator`) e `createdAt`. O `id` é um hash de 32 caracteres
  hexadecimais do id do documento, então o id `imp_<uid do admin>_<uid do titular>_<início>` do evento de personificação
  nunca chega ao cliente. A resposta não traz e-mail, uid, id de perfil, `actorLabel`, `targetLabel`, `requestId` nem
  `involvedUserIds`, e isso vale também para o `nextCursor` decodificado.

- [x] **Escopo vem da sessão, não do cliente**
  A rota usa `ctx.subjectProfile.id`. Um `?userId=<outra pessoa>` na URL é ignorado e a resposta continua sendo a
  lista de quem está autenticado. Sem sessão a API responde 401 `AUTH_INVALID_TOKEN`.

- [x] **Admin personificando vê a trilha do personificado, sem vazamento**
  Com o painel do usuário e um usuário selecionado, o admin abre a aba Segurança e vê a mesma lista que o titular veria,
  incluindo a janela `impersonation.session` que a própria leitura gravou. Nenhum campo nem cursor expõe o uid, o e-mail
  ou o id de perfil do admin, nem o prefixo `imp_`.

- [x] **Admin sem personificação não tem o bloco nem a rota**
  Em `/admin/account?tab=security` a aba mostra só "Senha" e não chama `/account/activity`. Uma chamada direta à rota
  com a sessão do admin no painel admin responde 403 `COMMON_PANEL_FORBIDDEN`.

- [x] **"Carregar mais" continua exatamente de onde a página anterior parou**
  A primeira página tem 20 itens e o botão "Carregar mais" aparece quando há mais. A segunda página começa no item
  seguinte ao último exibido, sem repetir nem pular evento, inclusive quando vários eventos foram gravados no mesmo
  milissegundo e o empate cai na fronteira entre páginas. Na última página o botão some.

- [x] **Cursor inválido ou adulterado responde 400 e a tela oferece nova tentativa**
  Trocar um caractere do `ref`, mandar base64 inválido, versão diferente de 1, ou o id cru de um documento como cursor
  devolve 400 `PAGINATION_CURSOR_INVALID`. Um cursor que aponta para evento de outra pessoa no mesmo instante também é
  recusado, porque a âncora só é procurada entre os eventos do próprio usuário. No app, o bloco troca a tabela pelo
  estado de erro com a mensagem traduzida ("A navegação expirou. Recarregue a lista.") e o botão "Tentar de novo", que
  recarrega a primeira página.

- [x] **`limit` fora da faixa é validado na borda**
  `limit=0` responde 400 `VALIDATION_FAILED`; um `limit` acima do teto é limitado pelo servidor e responde 200.

- [ ] **Sem índice composto publicado, o bloco degrada sem derrubar a aba**
  Se o Firestore recusar a consulta por falta do índice `involvedUserIds` + `createdAt`, a rota responde 503
  `PAGINATION_INDEX_MISSING` e o bloco mostra o estado de erro com a mensagem de `apiErrors`, enquanto o resto da aba
  Segurança segue funcionando. O emulador serve a consulta sem índice, então este caso só se observa num projeto real.

- [x] **Estados vazio e carregando**
  Sem nenhum evento, a tabela mostra "Nenhuma atividade registrada ainda." com o ícone de caixa vazia. Durante a
  primeira carga, a tabela fica com `aria-busy="true"` e linhas de esqueleto.

- [x] **Evento novo aparece no topo depois de recarregar**
  Encerrar uma sessão em outro dispositivo (ou na mesma aba) e recarregar a página coloca "Você encerrou uma sessão" na
  primeira linha. A lista não se atualiza sozinha depois da mutação, o que o plano deixou fora do corte.

- [x] **Textos nos três idiomas, tema e foco**
  Título, descrição, colunas, frases, vazio e botões existem em pt-br, en e es. O bloco funciona em light e dark, o
  estado de erro não desenha um cartão dentro do outro, e o foco por teclado em "Carregar mais" mostra o anel visível.

- [x] **Leitura em 375 px**
  Em 375 px a página não ganha rolagem horizontal e a frase quebra em várias linhas. A data e a hora ficam em dois
  trechos que não quebram por dentro: no mobile a hora desce para a linha de baixo da data, sem rolagem dentro da
  tabela, em pt-br, en e es. No desktop a célula continua numa linha só, com o mesmo texto de antes
  (`30 de nov. de 2026, 03:17`).

## Roteiro de teste manual

1. `pnpm emulators`, `pnpm seed`, `pnpm --filter api dev` e `pnpm --filter app dev` com os `.env.example`.
2. Entrar como `user@example.com` e abrir `/pt-br/account?tab=security`. Esperado: bloco "Atividade da conta" no fim.
   Sem eventos, a mensagem de vazio.
3. Encerrar uma sessão no painel "Sessões ativas" e recarregar. Esperado: "Você encerrou uma sessão" no topo.
4. Com mais de 20 eventos, clicar em "Carregar mais". Esperado: as linhas seguintes, sem repetição, e o botão some
   na última página.
5. No DevTools, copiar o `nextCursor`, trocar um caractere do `ref` e chamar a rota. Esperado: 400
   `PAGINATION_CURSOR_INVALID`.
6. Entrar como admin, trocar o ambiente para "Painel do usuário", selecionar o usuário e abrir a aba Segurança.
   Esperado: a lista do usuário com "Um administrador acessou sua conta para dar suporte". A resposta da rede não
   contém e-mail, uid nem `imp_`, e o cursor decodificado (`atob`, trocando `-`/`_` por `+`/`/`) tem só `v`, `at`, `ref`.
7. Voltar ao ambiente "Administração" e abrir `/admin/account?tab=security`. Esperado: sem o bloco.
8. Repetir os passos 2 e 4 em `/en` e `/es`, em light e dark, e com a janela em 375 px.
