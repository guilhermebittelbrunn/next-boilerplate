# Critérios de Aceite (Checklist)

Situação depois da 2ª rodada de QA: 19 ✅, 1 ❌, 0 🔒. O meio de cada verificação está no `report.md`.

- [x] ✅ **Publicar um aviso sem deploy**
  O admin preenche nível, texto no idioma padrão, início e fim, e salva. Em até 30 segundos, quem abrir ou recarregar o
  painel comum vê o aviso no topo. Clique duplo ou Enter repetido em "Salvar" cria um aviso só.

- [x] ✅ **Texto do idioma padrão obrigatório**
  Sem o texto do idioma padrão, o formulário mostra o erro no campo e não envia. A API responde `400 VALIDATION_FAILED`,
  inclusive no `PUT` que apaga esse texto ou troca o `defaultLocale` para um idioma vazio. Texto só com espaços conta como
  vazio, e o limite é de 200 caracteres.

- [x] ✅ **Texto no idioma de cada pessoa**
  Com os três textos preenchidos, `/pt-br`, `/en` e `/es` mostram cada um o seu. Com um deles vazio, aparece o texto do
  idioma padrão com o atributo `lang` desse idioma. Trocar o idioma do painel troca o texto.

- [x] ✅ **Janela de exibição e fuso**
  O aviso só aparece entre o início e o fim. Fim igual ou anterior ao início, ou no passado, devolve
  `400 ANNOUNCEMENT_WINDOW_INVALID`, e início no passado é aceito. As datas usam o fuso do navegador, e o formulário diz
  qual é.

- [x] ✅ **O aviso some sozinho no fim**
  Passado o fim, uma página recarregada não traz o aviso, mesmo com o cache da API ainda válido. Numa aba aberta, a faixa
  sai no horário sem recarregar, inclusive depois de trocar de idioma ou voltar no navegador. A lista do admin passa a
  mostrar "Encerrado".

- [x] ✅ **Encerrar antes do prazo**
  Encerrar pede confirmação e tira o aviso do ar em até 30 segundos. Vale também para um aviso agendado, que nunca chega a
  aparecer. Encerrar de novo, ou editar um encerrado, devolve `409 ANNOUNCEMENT_ENDED`.

- [x] ✅ **Aviso encerrado só para leitura**
  Na lista, as linhas encerradas não oferecem editar nem encerrar. Pela URL, a edição abre com os campos desabilitados, uma
  explicação e sem "Salvar". Um id inexistente mostra "Aviso não encontrado" (`404 ANNOUNCEMENT_NOT_FOUND`).

- [x] ✅ **Um aviso por vez**
  Com um aviso de atenção e um de informação no ar, aparece o de atenção, mesmo sendo mais antigo. Entre dois do mesmo
  nível, aparece o que entrou no ar por último. Fechar o que está na tela não faz o outro aparecer.

- [x] ✅ **Fechar vale para aquele navegador**
  Depois de fechar, o aviso não volta ao recarregar, navegar, trocar de idioma ou usar o botão voltar do navegador. Em outro
  navegador ele continua aparecendo. Fechar um segundo aviso não traz o primeiro de volta.

- [x] ✅ **Texto novo reaparece, prazo novo não**
  Mudar o texto em qualquer idioma faz o aviso voltar para quem tinha fechado. Mudar início, fim, nível ou link não faz.
  Salvar sem alterar nada não reabre o aviso nem gera evento na trilha.

- [x] ✅ **Link seguro**
  O formulário e a API aceitam `https` ou caminho interno. `http://`, `javascript:`, `mailto:`, `//host`, caminho com `\` e
  endereço com usuário e senha são recusados (`400 VALIDATION_FAILED`). Link interno mantém o idioma da pessoa, o externo
  abre em nova aba, e sem link não há "Saiba mais". No `single`, um caminho da landing abre com carga completa.

- [x] ✅ **Falha na leitura do aviso não afeta o painel**
  Se só a rota do aviso falhar ou demorar, o painel abre sem a faixa e sem mensagem de erro sobre ela. A espera extra não
  passa de 1 segundo.

- [ ] ❌ **Painel com a API inteira fora do ar**
  Com a API parada, o painel deve abrir sem o aviso, com os erros próprios de cada tela. Hoje o navegador entra em laço de
  redirecionamento entre o painel e o login. `origin/main` faz o mesmo, então a falha é anterior a esta feature e está fora
  do corte dela.

- [x] ✅ **Sem salto de layout nos dois arranjos**
  A faixa vem no HTML do servidor, em `split` e `single`, acima da faixa de e-mail não confirmado. O conteúdo não se move
  depois da pintura. Em telas estreitas, 200 caracteres sem espaço não criam rolagem horizontal.

- [x] ✅ **Faixa acessível**
  O nível aparece em palavra, e o contraste passa em claro e escuro. O botão de fechar tem nome acessível e funciona pelo
  teclado. Depois de fechar, o foco vai para "Aviso fechado", e não para o começo da página.

- [x] ✅ **Só o admin gerencia**
  Pessoa comum recebe `403 ADMIN_FORBIDDEN` nas rotas de gestão, e quem não está autenticado recebe 401. O admin
  personificando vê o aviso como a pessoa, e escrever nesse estado responde `403 AUTH_REQUEST_IMPERSONATION_READ_ONLY`. A
  rota do aviso ativo não devolve id do aviso nem do admin.

- [x] ✅ **Trilha de auditoria**
  Criar, editar e encerrar geram um evento cada, com quem fez e os nomes dos campos alterados. O texto e o link não aparecem.
  Os rótulos existem nos três idiomas em `/admin/audit`.

- [x] ✅ **Rótulos na atividade da conta**
  As três ações têm frase nos três idiomas na lista de atividade da conta. A lista só existe no painel comum, então o admin
  não a alcança pela interface; para ver, mude o tipo do perfil dele para `common` no emulador.

- [x] ✅ **Lista do admin**
  A lista mostra a situação de cada aviso, do mais novo para o mais antigo, com 20 por página e "Carregar mais". Tem estado
  de carregamento, vazio com atalho para criar, erro com nova tentativa e busca sem resultado.

- [x] ✅ **Cookie declarado**
  `bp:dismissed-announcements` consta na política de privacidade nos três idiomas e em `docs/PRE-PRODUCTION.md`, como
  preferência. O cookie guarda só as chaves dos avisos fechados, no máximo dez.

## Roteiro de teste manual

Preparo: `pnpm emulators` (JDK 21), `pnpm seed`, `api` e `app` de pé. Use a conta de admin do seed num navegador e a de
pessoa comum em outro.

| # | Ação | Resultado esperado |
|---|------|--------------------|
| 1 | Admin: menu "Avisos" sem nenhum aviso | "Nenhum aviso publicado." e botão "Criar aviso" |
| 2 | "Criar aviso" e "Salvar" sem preencher | Erros no texto em português, na data de fim e na hora de fim; nada é enviado |
| 3 | Link `//evil.example.com`, depois `http://example.com` | "Use um endereço https:// ou um caminho que comece com /." |
| 4 | Fim no mesmo dia, antes do início; depois início `00:00` e fim já passado | "O fim precisa ser depois do início." e "O fim precisa ser no futuro." |
| 5 | Texto em português, fim amanhã `11:00`, link `/account`, clique duplo em "Salvar" | Um aviso na lista, "No ar" |
| 6 | Pessoa: recarregar o painel | Faixa "Informação" com o texto e "Saiba mais" |
| 7 | Pessoa: abrir `/en` e `/es` | Título e link traduzidos; sem texto próprio, fica o português |
| 8 | Pessoa: clicar em "Saiba mais" | Abre a conta no mesmo idioma |
| 9 | Pessoa: fechar com Tab e Enter, recarregar, ir a "Entidades" | A faixa não volta |
| 10 | Pessoa: cookie limpo; ir a "Entidades", fechar, trocar para inglês, voltar no navegador | A faixa não volta |
| 11 | Admin: editar só o fim; depois editar o texto | No primeiro caso a faixa segue fechada; no segundo, reaparece |
| 12 | Admin: criar um aviso "Atenção" | Ele substitui o de informação |
| 13 | Admin: "Mais ações", "Encerrar", "Sim" | Toast "Aviso encerrado."; linha sem ações; some do painel na recarga |
| 14 | Admin: abrir `/admin/announcements/edit/<id>` do encerrado | Campos desabilitados e sem "Salvar" |
| 15 | Fim daqui a 2 minutos, com a aba da pessoa aberta | A faixa sai sozinha e não volta na recarga |
| 16 | Fim daqui a 2 minutos; pessoa troca de idioma e, passado o fim, volta no navegador | A faixa não aparece |
| 17 | Admin: ambiente "Painel do usuário" | Vê a mesma faixa e o "Modo somente leitura" |
| 18 | Admin: "Auditoria" | "Aviso publicado", "Aviso alterado", "Aviso encerrado", sem o texto |
| 19 | Repetir 6 e 9 com `NEXT_PUBLIC_APP_LAYOUT=single` | Mesmo comportamento, com o painel em `/pt-br/dashboard` |
| 20 | `single` com a `web` de pé e `APP_ZONE_URL`; aviso com link `/pricing`; clicar em "Saiba mais" | A landing abre em `/pt-br/pricing`, sem 404 |
