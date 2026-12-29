# Critérios de Aceite (Checklist)

Status: ✅ medido e correto · ❌ falhou · 🔒 não verificado. Entre colchetes, o meio usado e a rodada: **R2** foi medido
agora, **R1** vem da rodada anterior e não foi repetido.

- [x] **✅ Cadastro por senha com UTM grava a origem** [navegador + emulador, R1 e R2]
  Chegar com `?utm_source=Newsletter&utm_medium=email&utm_campaign=Lancamento` e cadastrar por senha grava os três
  valores em minúsculas, sem domínio (R1). No layout `single`, `?utm_source=Zona` gravou `zona` (R2).

- [x] **✅ Origem sobrevive à navegação interna da landing** [navegador, R1]
  Passar por preços, trocar para inglês, abrir o login e seguir para o cadastro mantém a origem. O blog e o `redirect`
  de plano não foram percorridos no navegador.

- [x] **✅ Sem UTM, só o domínio é gravado** [navegador + emulador, R2]
  Uma página em `blog.exemplo.localhost` com link para a raiz da landing e para `/pricing` chegou com
  `document.referrer` preenchido. O perfil criado ficou com `{"referrer":"blog.exemplo.localhost"}`, sem caminho nem
  query. Isso falhava na R1.

- [x] **✅ O mesmo vale para quem chega direto no painel sem sessão** [navegador + emulador, R2]
  Link externo para a raiz do painel (que passa por `/pt-br/sign-in`) e para `/sign-up`. Os dois cadastros gravaram o
  domínio.

- [x] **✅ Nenhum redirect do proxy apaga o referrer** [curl no build de produção da landing e em `next dev` do painel, R2]
  Em `/`, `/pricing`, `/sign-up`, `/reset-password`, `/invite` e `/verify-email` sem idioma, nenhum salto 3xx trouxe
  `Referrer-Policy`. As páginas finais responderam com `no-referrer`.

- [x] **✅ Código de senha na URL não vai para terceiros** [navegador + curl, R2]
  Em `/reset-password?oobCode=...` sem idioma, a página final tem `no-referrer` e `document.referrer` vazio. A única
  requisição com o código no `Referer` foi a fonte do overlay de desenvolvimento do Next, na mesma origem. `/invite` e
  `/verify-email` foram conferidos só pelos cabeçalhos.

- [ ] **🔒 Domínio próprio não conta como origem** [unit]
  Navegar da landing para o painel não pode gravar o endereço do próprio produto. Coberto por teste do helper. No
  navegador, painel e landing ficaram em `localhost`, então o caso não se distingue.

- [ ] **🔒 Login social no painel grava a origem da conta nova** [API + unit, R1]
  A rota gravou a origem em um perfil único no emulador. O fluxo com popup no painel não foi percorrido.

- [x] **✅ Login social na landing grava a origem da conta nova** [navegador + emulador, R2]
  "Continuar com Google" em `/pt-br/sign-up?utm_source=Ads`, com conta nova, chegou ao onboarding com um perfil só e
  `{"source":"ads"}`.

- [x] **✅ Formulário visível durante o Google** [navegador, R2]
  Com a popup aberta, "Criar conta" (ou "Entrar") e "Continuar com Google" continuam na tela, desabilitados. Fechar a
  popup no login devolveu os dois botões. O cancelamento no cadastro não foi medido.

- [ ] **🔒 Login posterior não altera a origem** [rota]
  Conta antiga que entra por outro link mantém a origem do cadastro. Coberto por `signupOriginWrite.test.ts`.

- [x] **✅ Lista de espera grava a origem** [navegador + emulador, R1 e R2]
  `utm_source=Parceiro` gravou `parceiro` (R2, layout `single`). Repetir o e-mail com outra UTM não criou registro nem
  trocou a origem (R1).

- [x] **✅ Chegada direta ao painel com UTM** [navegador, R1 e R2]
  A raiz sem sessão com `?utm_source=ads` leva ao login com o parâmetro (R1). No `single`, `/sign-up?utm_source=Zona`
  manteve a query até o cadastro (R2).

- [x] **✅ Origem inválida nunca impede o cadastro** [API + unit, R1]
  `signupOrigin: 5` respondeu 201. Um `source` de 140 caracteres foi cortado em 100.

- [x] **✅ Nada é gravado no navegador** [navegador, R1]
  Na landing, só o cookie `x-locale`, com `localStorage` e `sessionStorage` vazios. A recusa explícita de cookies não
  foi exercitada.

- [x] **✅ Home do admin mostra a contagem por período** [navegador + unit, R2]
  Abre em 30 dias. Pelo teclado, o seletor foi para "Últimos 7 dias" e o foco ficou nele. Linhas em ordem
  decrescente e "Sem origem identificada" por último.

- [x] **✅ Mais de dez origens** [navegador, R2]
  A tabela mostrou dez origens e "Outras origens (5)", com 4 cadastros e 1 inscrição.

- [ ] **🔒 Limite de leitura avisado** [unit]
  Acima de 2.000 registros a resposta traz `truncated: true` e a tela avisa. Coberto por teste com mock.

- [x] **✅ Estados da seção** [navegador + unit, R1 e R2]
  Vazio com "Nenhum cadastro nos últimos 30 dias." e a dica de `utm_source` (R2). Erro com "Tentar de novo" (R1).
  O carregando não foi visto na tela.

- [x] **✅ Coluna da lista de espera só quando faz sentido** [navegador, R1 e R2]
  Sem inscrição, duas colunas (R1). Com inscrição, três (R2).

- [x] **✅ Origem exibida como texto** [navegador, R1 e R2]
  `<img src=x onerror=alert(1)>` apareceu escrito (R1). Um nome de 100 caracteres quebrou na célula, sem rolagem
  lateral em 390 px (R2).

- [x] **✅ Só o admin lê a contagem** [API, R1]
  Sem sessão: 401 `AUTH_INVALID_TOKEN`. Comum: 403 `ADMIN_FORBIDDEN`. `days=15`, `0` e `abc`: 400
  `VALIDATION_FAILED`. A leitura do admin personificando não foi exercitada.

- [x] **✅ Exportação traz a origem e a exclusão a remove** [API, R1]
  `GET /account/export` devolveu `signupOrigin`. Depois da exclusão, a contagem caiu em 1.

- [x] **✅ Texto de privacidade nos três idiomas** [navegador + unit, R1]
  A frase sobre campanha ou domínio apareceu em pt-br, en e es.

- [x] **✅ Tema, tela estreita, idiomas e teclado** [navegador, R2]
  Claro e escuro em 1440 px e 390 px, seção em pt-br, en e es, período trocado pelo teclado. Leitor de tela e
  contraste não foram medidos.

- [ ] **🔒 Páginas estáticas continuam estáticas** [build, R2]
  No `next build`, cadastro e páginas jurídicas saem pré-renderizados. Não houve build da base para comparar a tabela
  de rotas e o peso de JavaScript.

## Roteiro de teste manual

Preparo: `pnpm emulators`, `pnpm seed` e `pnpm dev` (contas em `docs/SETUP.md`). Para os passos 3 a 5, sirva uma
página estática em outro host, por exemplo `http://blog.exemplo.localhost:8081`, com os links indicados.

| # | Entrada | Resultado esperado |
|---|---|---|
| 1 | Abrir `http://localhost:3001/?utm_source=Newsletter`, ir a preços, trocar o idioma | Os links de conta levam `utm_source=newsletter` |
| 2 | Cadastrar `qa-signup-attribution-manual@example.com` por senha | Onboarding no painel; perfil com `source: "newsletter"` |
| 3 | Link externo para a raiz da landing (sem `/pt-br`), clicar e cadastrar | Perfil com `referrer` igual ao domínio da página externa |
| 4 | Link externo para `http://localhost:3000/` sem sessão, seguir para "Cadastrar" e criar a conta | Perfil com `referrer` |
| 5 | Com `NEXT_PUBLIC_APP_LAYOUT=single` e `APP_ZONE_URL`, link externo para `http://localhost:3001/sign-up` | Cadastro do painel no domínio da landing; perfil com `referrer` |
| 6 | Abrir `/reset-password?oobCode=teste` sem idioma e inspecionar os cabeçalhos | Redirect sem `Referrer-Policy`; página final com `no-referrer` |
| 7 | `/pt-br/sign-up?utm_source=ads` na landing, "Continuar com Google", conta nova | Botões desabilitados durante a popup; um perfil com `source: "ads"` |
| 8 | Repetir o passo 7 no login e fechar a popup | Os botões voltam |
| 9 | Lista de espera ligada: abrir com `?utm_source=parceiro` e inscrever; repetir com outra UTM | Um registro, origem `parceiro` |
| 10 | Entrar como admin, abrir a home e trocar o período pelo teclado | Seção "Origem dos cadastros" com as origens acima; foco no seletor |
| 11 | Derrubar a API e trocar o período | Mensagem de erro com "Tentar de novo", seletor visível |
| 12 | Painel: `/sign-up?utm_source=ads` e "Continuar com Google" com conta nova | Um perfil com `source: "ads"` |
| 13 | Exportar os dados da conta do passo 2 e excluí-la | O arquivo traz `signupOrigin`; a contagem cai em 1 |
| 14 | Política de privacidade em pt-br, en e es | Frase sobre campanha ou domínio de origem |
