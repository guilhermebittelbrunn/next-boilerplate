# Critérios de Aceite (Checklist)

Marcado significa medido nesta rodada. Caixa vazia com 🔒 significa que não deu para medir aqui. O meio de
verificação está na tabela do `report.md`.

- [x] **A lista abre com uma página, da conta mais nova para a mais antiga**
  Com cerca de 300 contas, abrir `/admin/users` faz um `GET /users` no servidor e mostra 20 contas mais os convites. O
  navegador não repete a chamada. A ordem com empate de data é coberta pelo teste no emulador.

- [x] **"Carregar mais" traz a página seguinte sem repetir nem pular**
  Cada clique acrescenta contas ao fim. Na última página há 308 contas e 2 convites, sem e-mail repetido, e o botão
  some. Um clique duplo dispara uma requisição só.

- [x] **Cada página faz uma chamada ao Firebase Auth**
  Uma página de 20 perfis gera um `accounts:lookup` com 20 identificadores. O aviso de entrega de e-mail continua
  calculado por página (teste de rota).

- [x] **Perfil sem conta no Auth fica fora e não encerra a lista**
  A página pode vir curta ou vazia e ainda oferecer "Carregar mais". Vazia no seletor, o texto é "Ninguém para mostrar
  nesta página. Carregue mais para continuar."

- [x] **O filtro por tipo acontece na consulta**
  `?type=admin` devolve só administradores (7) e `?type=common` uma página cheia de contas comuns. Com o admin no
  painel comum, `?type=admin` responde só contas comuns.

- [x] **O e-mail completo encontra qualquer pessoa**
  Uma conta antiga é achada com maiúsculas e espaços em volta. Endereço sem conta, conta arquivada e conta apagada no
  Auth respondem "Nenhum resultado". Endereço malformado responde `400 VALIDATION_FAILED`.

- [x] **No painel comum, a busca só devolve usuário comum**
  O e-mail de um admin responde `200` com lista vazia, igual a um endereço que não existe.

- [x] **A tela avisa o alcance da busca parcial**
  O texto aparece enquanto há página por carregar, na lista e no seletor, em pt-br, en e es, e some com tudo carregado.

- [x] **Nenhuma tela busca usuários antes de o seletor ser aberto**
  `/admin`, `/admin/audit`, `/admin/feature-flags` e a área comum personificada não geram `GET /users`. A primeira
  página sai ao abrir o seletor.

- [x] **A personificação salva sobrevive à pessoa estar fora da primeira página**
  Escolhida uma conta antiga pelo e-mail, o recarregamento mantém pessoa, nome e cookie. Abrir o seletor e fechar com
  Escape não troca ninguém.

- [x] **O nome aparece no topo mesmo com o armazenamento local limpo**
  O topo mostra por um instante o começo do uid e depois o nome. Nunca mostrou outra pessoa nem "selecione". O aviso
  de somente leitura dentro da página continua com o começo do uid (ver o relatório, fora do escopo).

- [x] **Ir ao painel comum sem escolha salva continua funcionando**
  Entra na conta comum mais nova, atravessando páginas vazias. O seletor de ambiente fica desabilitado durante a busca.
  Com a API parada ou sem usuário comum, o admin fica onde estava e vê a mensagem.

- [x] **Pessoa personificada arquivada não prende o admin nem troca a conta**
  O seletor recebe `403` e mostra "Esta conta não está mais disponível. Volte para Administração e escolha outra
  pessoa." Voltar funciona e limpa os cookies.

- [x] **O filtro da auditoria mostra quem está filtrado**
  O campo mostra o e-mail da pessoa escolhida e a URL leva o id dela. Aberto pela URL, faz só `GET /users/:id`. Id
  inexistente mostra o próprio id. "Limpar" volta a "Todos os usuários".

- [x] **Uma feature flag pode ser liberada a qualquer conta comum**
  Uma conta fora da primeira página é achada pelo e-mail e salva. Quem está na lista em edição não volta como opção, e
  salvar com escolha pendente é recusado. Depois de salvar, a conta salva volta a aparecer nas opções, como já
  acontecia antes desta entrega.

- [x] **Ativar ou desativar uma conta funciona em qualquer página carregada**
  Na segunda página, o interruptor muda na hora e a lista continua com as mesmas linhas. Com a API recusando, a linha
  volta e aparece o erro. `USERS_SESSIONS_NOT_REVOKED` só foi verificado por teste automatizado.

- [x] **Convites pendentes continuam no topo**
  Os dois convites aparecem antes das contas e são achados por nome ou e-mail.

- [ ] 🔒 **Índice ausente responde um erro tratado**
  O `503 PAGINATION_INDEX_MISSING` está coberto por teste de rota, e o teste estático confere os dois índices no
  arquivo. A tela com esse erro e a publicação dos índices não podem ser medidas no emulador.

- [x] **O seletor funciona por teclado e toque**
  Abrir, navegar, escolher e fechar funcionam sem mouse, com o foco de volta ao gatilho. No celular, Escape fecha só o
  seletor de dentro. Em 390 px não há rolagem horizontal, o campo tem 16 px e cada item 44 px.

- [ ] 🔒 **O seletor é anunciado por leitor de tela**
  A pessoa escolhida tem `aria-checked="true"`, os estados usam `status` e `alert`, e o axe não achou violação no
  seletor. Nenhum leitor de tela real foi usado.

- [x] **Só administrador lê a lista**
  Sem token, `401 AUTH_INVALID_TOKEN`; usuário comum, `403 ADMIN_FORBIDDEN`.

- [x] **Cursor inválido responde um código tratado**
  Cursor ilegível ou de registro apagado responde `400 PAGINATION_CURSOR_INVALID`, com o texto "A navegação expirou.
  Recarregue a lista."

- [x] **Tema e largura**
  Claro e escuro em 1440 px e 390 px, sem rolagem horizontal e sem violação de contraste no axe. A exceção visual é a
  seta do seletor (ver o relatório).

# Roteiro de teste manual

Preparo: emuladores (`pnpm emulators`, com JDK 21), seed (`pnpm seed`), mais de 20 contas comuns, API e app de pé. Entre
como o admin da seed (senha em `docs/SETUP.md`).

1. Abra `/admin/users`. Esperado: 20 contas, as mais novas primeiro, o aviso sobre a busca parcial e "Carregar mais".
2. Clique em "Carregar mais" até o fim. Esperado: nenhuma conta repetida; o botão e o aviso somem.
3. Recarregue e digite parte do nome de uma conta antiga. Esperado: "Nada encontrado no que já foi carregado."
4. Digite o e-mail completo dela, com maiúsculas. Esperado: só essa conta.
5. Digite `ninguem@example.com`. Esperado: "Nenhum resultado" e "Limpar busca".
6. Digite `a..b@x.com`. Esperado: "Dados inválidos" com "Tentar de novo".
7. Carregue a segunda página e desative uma conta dela. Esperado: o interruptor muda e a lista não volta à primeira
   página.
8. Em "Ambiente", escolha o painel do usuário. Esperado: entra na conta comum mais nova, em modo somente leitura.
9. Abra "Atuando como", digite o e-mail de um admin. Esperado: "Nenhum resultado".
10. Digite o e-mail de uma conta antiga, tecle Enter e recarregue. Esperado: a mesma pessoa no topo.
11. Arquive essa conta em outra sessão e abra o seletor. Esperado: "Esta conta não está mais disponível". Volte para
    Administração.
12. Abra `/admin/audit` com a aba de rede aberta. Esperado: nenhum `GET /users` até abrir "Usuário".
13. Escolha uma pessoa e clique em "Aplicar". Esperado: `?userId=` na URL e o e-mail no campo. Em "Limpar", volta a
    "Todos os usuários".
14. Em `/admin/feature-flags`, marque "Ligada para contas escolhidas", busque uma conta pelo e-mail, clique em
    "Adicionar" e "Salvar". Esperado: "Chave salva."
15. Pare a API e clique em "Carregar mais" na lista. Esperado: erro com "Tentar de novo". Suba a API e tente de novo.
16. Em 390 px, no painel do usuário, abra o controle do topo e o seletor, e tecle Escape. Esperado: só o seletor fecha.
17. Repita os passos 1, 4 e 12 em `/en` e `/es`, e no tema escuro.
18. Publique os índices num projeto Firebase de teste e abra a lista. Sem eles, o esperado é o erro de índice.
