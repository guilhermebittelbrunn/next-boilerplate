# Critérios de Aceite (Checklist)

Status medidos no `/test` de 2026-12-02: ✅ aprovado, ❌ reprovado, 🔒 não verificado. O meio de cada
verificação está entre parênteses. A passada de browser rodou no build de produção (`next build` +
`next start`) da app e da landing, contra o emulador. Números e detalhes no `report.md`.

Os quatro itens do corte de MVP da spec são os critérios 1 a 6 e 8 (gravar), 2 e 3 (selo nos 3 idiomas
com texto acessível), 7 (só no login) e 9 (sair não apaga).

- [x] **Entrar com senha grava `password` e marca o botão "Entrar" da app**
  Depois de entrar com e-mail e senha na app, o navegador passa a ter o cookie `bp:last-sign-in-method=password`,
  com `path=/`, `SameSite=Lax`, sem `HttpOnly` e validade de 180 dias. Ao voltar ao login, só o botão de envio
  ganha o selo; nenhum botão social nem o link por e-mail aparece marcado. A conta usada foi criada no
  emulador e passou pelo onboarding antes de sair.
  ✅ (`agent-browser` no build; T3 no provider)

- [x] **O selo aparece nos três idiomas e entra no nome acessível do botão**
  O texto do selo é "Usado da última vez" em pt-br, "Last used" em en e "Usado por última vez" em es. Ele é
  texto dentro do botão, separado do rótulo por um espaço, então o nome acessível na árvore do Chrome fica,
  por exemplo, "Entrar Usado da última vez", "Sign In Last used" e "Iniciar sesión Usado por última vez".
  O mesmo vale para os botões sociais ("Continue with GitHub Last used") e para o link por e-mail.
  ✅ (árvore de acessibilidade do `agent-browser`, 8 combinações de método e app × 3 idiomas; T5 e T6)

- [x] **Provedor social marca o botão daquele provedor**
  Com `github.com`, `microsoft.com` ou `google.com` no cookie, só o botão do provedor correspondente mostra o
  selo na app. Pelo popup falso do emulador, entrar com GitHub na app gravou `github.com`, e depois de sair o
  botão "Continuar com GitHub" apareceu marcado. Com provedores reais (OAuth de verdade) não houve teste.
  ✅ no emulador (`agent-browser`, popup do Auth emulator); 🔒 provedor real sem credencial

- [x] **Entrar pelo link por e-mail grava `emailLink` e marca o link**
  Pedir o link na app, abrir a URL com o `oobCode` emitido pelo emulador e entrar grava `emailLink`. Depois de
  sair, o link "Receber link de acesso por e-mail" é o único elemento marcado. O envio real pelo Resend não
  foi testado: a chave era fictícia e o código foi lido do emulador.
  ✅ (`agent-browser` no build, código lido do emulador)

- [x] **Conta com segundo fator grava o método antes do desafio**
  O método é gravado quando o primeiro fator é aceito, então quem abandona o desafio do segundo fator volta ao
  login com o selo no método usado. Credencial recusada não grava nada.
  ✅ segundo fator só em teste unitário (T3, T4); ✅ credencial recusada também no browser: senha errada com
  `github.com` no cookie manteve `github.com`

- [x] **A landing mostra o selo para senha e Google e ignora os outros métodos**
  Na landing, `password` marca o botão de envio e `google.com` marca "Continuar com Google". `github.com`,
  `microsoft.com` e `emailLink` não mostram selo, porque a landing só tem esses dois caminhos. Entrar com senha
  e com Google (popup do emulador) na própria landing gravou o cookie, e sair pela landing não o apagou.
  ✅ (`agent-browser` no build; T6; teste de página novo `signInPageLastMethod.test.tsx`)

- [x] **O cadastro nunca mostra selo**
  Com cada um dos cinco métodos gravados, `/pt-br/sign-up` da app e da landing renderizou zero selos e nenhum
  texto "Usado da última vez". O cadastro grava o método quando chama o login por dentro, mas não o exibe.
  ✅ (`agent-browser`, 10 combinações; teste de página da app)

- [x] **O cookie é compartilhado entre as portas da app e da landing em localhost**
  O login com senha na app (`localhost:3000`) fez o selo aparecer no envio da landing
  (`localhost:3001/pt-br/sign-in`) sem nenhum login na landing. Cookie de host não separa portas. Em produção,
  com domínios diferentes, cada front-end lembra só os logins feitos nele (decisão do plano).
  ✅ (`agent-browser` no build)

- [x] **Sair não apaga a indicação; apagar o cookie remove o selo**
  Sair pelo menu do perfil na app e pelo botão "Sair" da landing removeu o `access-token` e manteve
  `bp:last-sign-in-method`. Recarregar o login mostrou o selo. Com o cookie apagado, nenhuma das duas telas
  mostra selo.
  ✅ (`agent-browser` no build, após senha, link por e-mail, GitHub e Google; T3)

- [x] **Valor desconhecido ou forjado no cookie não mostra selo nem quebra a página**
  Os valores `xyz`, `GitHub.com`, `PASSWORD`, vazio, `<img src=x onerror=alert(1)>` e
  `<script>alert(1)</script>` (cru e codificado) deixaram as duas páginas de login em 200, com o `h1` normal,
  zero selos e nenhum erro no console. O payload RSC passa `lastSignInMethod: null` e o valor do cookie não
  aparece no HTML.
  ✅ (`agent-browser`, `curl` no build; T1; teste de página da app e da landing)

- [x] **O selo some enquanto o login está em andamento**
  Durante o envio, a opacidade efetiva do selo cai para 0 junto com o rótulo e volta a 1 quando a requisição
  termina.
  ✅ (`MutationObserver` no `agent-browser`, senha errada)

- [x] **Layout: o selo não estoura a tela, não cobre o rótulo e não invade o botão de cima**
  Em 320, 375, 390 e 1280 px, nos dois temas e nos 3 idiomas, nenhuma página teve rolagem horizontal e o selo
  ficou dentro do cartão e da viewport em todas as 168 medições. A base do selo encosta no topo da caixa de
  linha do rótulo (0 a 1 px), sem tocar nas letras. Na app, o topo do selo coincide com a borda inferior do
  botão de cima (0 px de sobreposição), e não os 2 px que o handoff estimou.
  ✅ (`agent-browser`, medição por `getBoundingClientRect`)

- [x] **Contraste do selo legível em light e dark**
  O texto do selo mede 5,54:1 no light e 5,68:1 no dark, igual no botão primário e nos outline, porque o
  fundo `bg-card` atrás do selo isola o tom do botão. O texto tem 12 px, então a referência é 4,5:1.
  ✅ (`agent-browser`, contraste calculado com as cores computadas)

- [x] **A política de privacidade lista `bp:last-sign-in-method` nos três idiomas**
  `/pt-br/legal/privacy`, `/en/legal/privacy` e `/es/legal/privacy` da landing respondem 200 e citam
  `bp:last-sign-in-method` e `x-timezone`.
  ✅ (`curl` no build; T7 em `legalSections.test.ts`)

- [x] **O E2E de login continua achando o botão com o selo**
  `apps/e2e/support/signIn.ts` procura o envio por `^Entrar\b` dentro do `form`. O `signIn.spec.ts` passou
  em desktop e mobile. A regex casa com "Entrar Usado da última vez", o nome medido no Chrome, e o único
  outro botão do formulário é "Mostrar senha".
  ✅ (`pnpm e2e`; nome acessível medido no browser)
