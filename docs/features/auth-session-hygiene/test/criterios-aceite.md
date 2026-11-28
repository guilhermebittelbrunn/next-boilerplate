# Critérios de Aceite (Checklist)

Higiene da sessão no login: o `Authorization` depois da sessão recusada, os `POST /api/auth/session` duplicados e a
remoção de `getMergedUserFromIdToken`. Marcado `[x]` o que foi medido e passou; `[ ]` o que falhou. O número medido e
o meio de cada item estão em [`report.md`](report.md). Os itens marcados "(volta 2)" foram medidos depois da correção
do provider; os demais foram medidos de novo na volta 2 com o mesmo resultado, salvo onde o texto diz outra coisa.

- [x] **Login aceito pelo provider grava a sessão uma vez** ✅
  Login por senha na app (F1), link por e-mail na app (F2), cadastro por senha na app (F3), login por senha na landing
  (F5) e Google da landing (F6) fazem exatamente um `POST /api/auth/session` no origin da própria tela, contado na
  rede do clique até o destino e mais 4 s. As duas chamadas que pedem a gravação (o observador do ID token, depois de a
  renovação responder `401 AUTH_NO_SESSION`, e o `onAuthSuccess`) usam o mesmo token e recebem o mesmo resultado. A
  linha de base anterior era 2 em todos esses fluxos.

- [x] **Google da app segue com duas gravações** ✅
  O login com Google na app (F4) continua fazendo dois `POST /api/auth/session`, um do helper `googleSignInApi` e um do
  observador. Está fora do escopo desta tarefa e fica registrado como número, sem mudança esperada. A pessoa chega ao
  onboarding por carga completa.

- [x] **Sessão recusada na app não deixa `Authorization` no `apiClient`** ✅
  Com o `POST /api/auth/session` respondendo `401 AUTH_INVALID_TOKEN`, o login por senha na app (F7) fica no
  formulário. A próxima chamada do `apiClient` no mesmo documento, o `POST /auth/password/reset-request` disparado por
  "Esqueci a senha" com navegação client-side, sai sem o header `Authorization`. Vale para a recusa imediata, atrasada
  em 300 ms e com o tempo real do servidor.

- [x] **Sessão recusada na landing não deixa `Authorization` no `apiClient`** ✅
  Na landing (F8), com a mesma recusa, o envio do formulário de `/pt-br/contact`, aberto pelo link do menu sem recarga,
  sai sem `Authorization`. O `ClientLayout` acompanha o `accessToken` do provider, que vai a `null` na recusa. A
  resposta do `/contact` não importa aqui (sem e-mail de suporte configurado na API, ela responde 503).

- [x] **Recusa mostra um alerta, numa carga, e devolve o formulário** ✅
  Em F7 e F8 aparece um único alerta de cada vez, com o texto "Não foi possível iniciar sua sessão. Tente entrar
  novamente." (`packages.auth.provider.session.notEstablished`). Não há navegação de documento depois do clique e a URL
  continua em `/pt-br/sign-in`. Nenhum alerta de sucesso aparece.

- [x] **Recusa grava uma vez quando a resposta chega no tempo do servidor** ✅
  F7 e F8 contam um `POST /api/auth/session` em qualquer tempo de resposta: recusa instantânea, atrasada em 300 ms ou
  no tempo real do servidor. Na volta 1 a recusa instantânea dava 2, porque o observador pedia a gravação de novo
  depois de a primeira falhar; com a correção da volta 2 o pedido do observador é descartado quando o `logout` chega
  antes.

- [x] **Nova tentativa depois da recusa grava de novo e entra** ✅
  Com só o primeiro `POST` recusado (F9), a segunda tentativa com o mesmo e-mail e senha faz um `POST` aceito e chega
  ao painel `/pt-br` numa carga completa. A primeira tentativa recusada faz um único `POST` e não deixa cookie.

- [x] **Landing logada continua mandando `Authorization`** ✅ (volta 2)
  Depois de um login aceito na landing (F5), o envio do contato leva `Authorization: Bearer <token>`, inclusive quando
  o login termina antes de a tentativa inicial de SSO (`POST /api/auth/custom-token`, que responde
  `401 AUTH_NO_SESSION` para quem não tem cookie) voltar. Na volta 1 esse caso falhava: o provider zerava o
  `accessToken` depois do login e o `ClientLayout` removia o header. Com a correção, o trabalho de um evento antigo do
  observador não desfaz o do mais novo; medido com Bearer em 2/2 com o `custom-token` atrasado 2,5 s e em 3/3 no
  primeiro login depois de subir a landing.

- [x] **Recusa não deixa cookie válido com a pessoa deslogada** ✅ (volta 2)
  Quando a gravação da sessão é recusada, a pessoa fica deslogada no formulário e nenhum `access-token` válido sobra no
  navegador, mesmo que a renovação pedida pelo observador volte depois do `logout`. Antes da correção, com a recusa
  instantânea, o observador gravava de novo e deixava o cookie (`session-write-after-sign-out`).

- [x] **SSO entre apps continua funcionando** ✅ (volta 2)
  Entrar na app e abrir a landing no mesmo navegador: a landing adota a sessão pelo `custom-token` (200), mostra o
  botão "Sair", preenche o e-mail do contato com o da conta e manda `Authorization` no envio. A saída numa app encerra
  a sessão na outra, como prova o `crossAppSignOut.spec.ts`.

- [x] **`getMergedUserFromIdToken` não existe mais** ✅
  `git grep -n getMergedUserFromIdToken -- apps packages` não encontra nada. Os seis casos de `getMergedUserByUid` em
  `userMergeArchivedProfile.test.ts` continuam verdes, e a suíte da `api` passa inteira.

- [x] **Suítes existentes do provider verdes sem mudar asserção** ✅
  `sessionExpiredSignOut`, `authProviderSessionNotEstablished`, `postLoginFullPageNavigation`,
  `authProviderLanguageSwitch`, `useSignedInRedirect` e `authHeaderOwnership` passam sem diff no arquivo. Os testes
  novos `authProviderSessionWriteOnce`, `signInFormAuthHeader`, `clientLayoutAuthHeader` e o caso novo de
  `signInFormRedirect` também passam.

- [x] **Renovação de hora em hora sem mudança** ✅
  A renovação não passa pela gravação, salvo quando o cookie sumiu; nesse caso grava com o token novo. Coberto por
  teste (caso de token diferente em `authProviderSessionWriteOnce` e `sessionExpiredSignOut`), sem passada de
  navegador, como o plano previa.

- [x] **Regressão do login, cadastro e saída entre apps** ✅
  `signIn.spec.ts`, `signUp.spec.ts` e `crossAppSignOut.spec.ts` passam em desktop e mobile, incluindo sair na landing
  encerrando a sessão da app e o inverso.
