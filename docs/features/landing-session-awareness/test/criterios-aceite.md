# Critérios de Aceite (Checklist)

Status medido no `/test` de 2026-12-17, rodadas 1 e 2. `[x]` passou; `[ ]` falhou ou ficou sem medição. O detalhe de
cada item, com o meio e o valor medido, está em `test/report.md` (seção 2 e "Rodada 2").

- [x] **Landing mostra a sessão no cabeçalho**
  Com sessão válida, a landing troca "Entrar" e "Cadastrar" pelo gatilho do avatar e, a partir de 768 px, pelo botão
  da área. Abaixo de 768 px aparece só o avatar, e o botão da área fica no menu do avatar e no painel móvel, no lugar
  do "Entrar". Sem sessão, com cookie inválido ou com a API fora do ar, o cabeçalho é o de visitante. O caso
  `prelaunch` com sessão (o estado logado vence o "Entrar na lista") não foi exercitado nesta rodada.

- [x] **Rótulo e destino do botão da área por modo e papel**
  Usuário comum vê "Ir para o painel" no `split`, levando a `{NEXT_PUBLIC_APP_URL}/{locale}`, e "Minha área" no
  `single`, levando a `/{locale}/dashboard`. O admin vê "Área admin" nos dois modos, levando ao `/admin` do painel. No
  `split` sem `NEXT_PUBLIC_APP_URL`, o botão some e o menu fica só com "Sair" (coberto por teste unitário).

- [x] **Menu do avatar da landing**
  O menu mostra nome e e-mail no topo (só o e-mail quando não há nome), o botão da área, "Configurações da conta" e
  "Sair". "Configurações da conta" leva a `/{locale}/account` para o usuário comum e a `/{locale}/admin/account` para o
  admin. Um nome com 61 caracteres fica truncado no menu e o gatilho continua com 32 px. Sem foto, aparecem as iniciais
  do nome ou do e-mail.

- [x] **Links da landing para o painel no `single`**
  No `single`, o botão da área e os itens do menu são `<a>` com caminho relativo e carregam um documento novo, sem
  transição do roteador da landing. Voltar do navegador depois de ir para a área logada devolve a landing com o
  cabeçalho logado e sem erro de página.

- [x] **"Ir para o painel" no `split` não abre aba nova**
  No `split`, "Ir para o painel" abre o painel na própria aba da landing, sem `target`. A aba do painel de onde a
  pessoa veio continua aberta.

- [x] **Sessão descoberta sem Firebase e depois da página pronta**
  A landing logada não carrega nenhum chunk do SDK do Firebase nem chama `identitytoolkit` ou `securetoken`. A
  requisição `GET /api/auth/session` sai depois do evento `load`, e até ela responder o cabeçalho de visitante fica na
  tela. O build mantém `/{locale}`, `/{locale}/contact`, as páginas legais e o `sign-up` como `●` (SSG); `pricing`
  segue `ƒ`, como já era antes.

- [x] **Rota de leitura da sessão**
  `GET /api/auth/session` com `Sec-Fetch-Site: same-origin` ou `Origin` do próprio host responde 200 `{ "data": null }`
  sem cookie e 200 com `displayName`, `email`, `avatarUrl` e `kind` com cookie válido. De outra origem, com
  `Sec-Fetch-Site` `same-site` ou `cross-site` sem `Origin`, ou sem nenhum dos dois cabeçalhos, responde 403 com
  `error.code` `AUTH_FORBIDDEN_ORIGIN`. Um cookie inválido recebe `{ "data": null }` e não é apagado. No `single`, a
  rota servida pela porta pública é respondida pela `apps/app`.

- [x] **Nada de sessão em cache**
  Toda resposta da rota de leitura, inclusive a 403, sai com `Cache-Control: private, no-store` e com `Cookie` no
  `Vary` (o Next acrescenta os seus próprios valores ao mesmo cabeçalho). O HTML servido da landing não traz nome,
  e-mail nem avatar. Duas pessoas em navegadores diferentes veem cada uma o próprio cabeçalho.

- [x] **Sem salto de layout na troca**
  Quando a resposta chega, idioma, tema e o resto do cabeçalho não se mexem e o conteúdo abaixo não desce. O CLS medido
  na home logada até 3 s depois do `load` fica abaixo de 0,01 em 390 e 1440 px, nos três idiomas, para usuário comum e
  admin, nos dois modos.

- [x] **Lighthouse da landing não piora**
  `pnpm lighthouse` depois da mudança dá o mesmo CLS (0), a mesma nota de "Best Practices" e de acessibilidade, nenhum
  erro de console e uma única requisição a `/api/auth/session` por página. A performance fica dentro da variação da
  ferramenta medida nesta máquina. O visitante anônimo recebe 200 na leitura, nunca 401.

- [x] **Sair pela landing encerra a sessão nos dois apps**
  "Sair" no menu da landing chama `DELETE /api/auth/session` uma vez (mesmo com duplo clique), volta o cabeçalho ao
  visitante e leva o foco a "Entrar", ou ao `#main-content` abaixo de 768 px. Abrir o painel em seguida leva ao
  sign-in. Se o `DELETE` falhar, o cabeçalho continua logado, o menu fica aberto e aparece o toast "Não foi possível
  sair. Tente de novo.".

- [x] **"Ver o site" no `split`**
  No `split`, o painel comum e o admin têm "Ver o site" no rodapé da barra lateral (com tooltip quando a barra está
  recolhida) e no menu do avatar. O link abre `{NEXT_PUBLIC_WEB_URL}/{locale}` numa aba nova, com
  `rel="noopener noreferrer"`, e o nome acessível inclui "(abre em nova aba)".

- [x] **"Voltar ao site" no `single`**
  No `single`, a área comum mostra o ícone do site com `aria-label` e tooltip "Voltar ao site" entre o idioma e o
  avatar, o item no menu recolhido abaixo do breakpoint e o item no menu do avatar. O `/admin` tem o link no rodapé
  da barra lateral e no menu do avatar. Todos levam a `/{locale}` na mesma aba.

- [x] **Cabeçalho do `single` cabe com o ícone novo**
  Com o ícone do site, a 1024 px (usuário comum) e a 1280 px (admin personificando), nos três idiomas, a página não
  ganha rolagem horizontal e o avatar fica dentro da tela. A 390 px o ícone sai da barra e o link aparece no menu
  recolhido, com 44 px de altura.

- [x] **Ir ao site encerra a impersonação**
  Um admin personificando que clica no link do site deixa de personificar. No `single`, a landing abre na mesma aba e
  "Área admin" leva ao `/admin` com barra lateral. Com Cmd ou Ctrl no clique, a landing abre em outra aba e a aba atual
  vai ao `/admin`. No `split`, a landing abre numa aba nova e a aba do painel vai para o `/admin`. A landing mostra o
  nome e o avatar do admin, nunca os da pessoa personificada.

- [x] **Formulário alterado ao sair para o site**
  No `single`, com um formulário alterado, clicar em "Voltar ao site" dispara o aviso nativo de saída da página. Se a
  pessoa escolher ficar, o painel continua como estava: personificando, com "Atuando como" e o aviso de somente
  leitura, o "Salvar" desabilitado e os cookies do papel comum e do alvo intactos. Se ela aceitar, a landing carrega e
  a impersonação termina. A primeira interação com a página depois de ficar desarma a saída, então sair por outro
  caminho mais tarde mantém a impersonação. Voltar do navegador depois de chegar à landing leva ao `/admin`, sem dado
  da pessoa personificada. No `split` o link abre outra aba e o formulário fica como estava.

- [ ] **`split` e visitante sem regressão**
  Sem sessão, a landing não muda em nenhuma largura nem idioma. No painel do `split`, a barra lateral, o `Navbar` e o
  menu do avatar continuam iguais, com o item novo a mais. A suíte E2E (com o caso novo de sair pela landing) não rodou
  nesta máquina; o fluxo foi percorrido à mão.

- [x] **Três idiomas em paridade**
  "Abrir menu da conta", "Ir para o painel", "Minha área", "Área admin", "Configurações da conta", "Sair", a mensagem de
  falha ao sair, "Ver o site", "Voltar ao site" e "(abre em nova aba)" existem em pt-br, en e es, e o teste de paridade
  passa. Os `aria-label` e tooltips medidos no navegador saíram traduzidos nos três idiomas.

- [x] **Tema claro e escuro**
  Em claro e escuro, o menu da landing passa 4,5:1 (texto principal 15,4:1 no escuro e 17,8:1 no claro; e-mail 6,9:1 e
  6,0:1), o botão da área passa 6,2:1 no claro e o anel de foco aparece por `:focus-visible` no gatilho e no item da
  barra lateral. Com `prefers-reduced-motion`, o estado logado entra sem animação.
