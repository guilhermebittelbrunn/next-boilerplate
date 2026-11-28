# Critérios de Aceite (Checklist)

Dois itens da tarefa: (A) landing e app de pé sem as variáveis `NEXT_PUBLIC_FIREBASE_*` em build de produção e
(B) `/verify-email` saindo de "Confirmando…" no `next dev`. A base são as seções 1, 5, 8 e 9 do plano e o item
de configuração parcial que o `/review` acrescentou. O veredito e o meio de cada item estão em
[`report.md`](report.md).

- [x] **Landing em build sem as variáveis do Firebase termina de pé**
  Em `next build && next start` sem nenhuma `NEXT_PUBLIC_FIREBASE_*` e sem `*_AUTH_EMULATOR_HOST`, toda carga de
  `/pt-br`, `/en`, `/es`, `/pt-br/pricing` e `/pt-br/sign-in` termina com o `h1` da própria página, nunca com
  "Ops, algo deu errado" (en "Oops, something went wrong", es "Ups, algo salió mal"). O header mostra os CTAs de
  visitante ("Entrar" e "Cadastrar"), porque o `AuthProvider` termina com `user = null` e `loading = false`. O
  console de cada carga traz exatamente um `warn` com os quatro nomes de variável obrigatórios e nenhum
  `Missing Firebase client configuration` como erro. O mesmo procedimento em `48c4995` precisa mostrar a tela de
  erro, senão o instrumento não distingue os dois estados.

- [x] **Configuração parcial é tratada como deploy quebrado, com a página de pé**
  Num build com só `NEXT_PUBLIC_FIREBASE_API_KEY` definida, a página carrega com o hero e o console registra um
  único `console.error` listando `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID` e
  `NEXT_PUBLIC_FIREBASE_APP_ID`, sem citar a variável presente e sem nenhum `warn` do Firebase. Duas assinaturas
  na mesma carga não duplicam a mensagem. O login nesse estado responde com a mesma mensagem traduzida do caso
  sem variáveis.

- [x] **Login por senha sem cliente configurado responde com mensagem traduzida e sem rede**
  Enviar o formulário de `/{locale}/sign-in` sem configuração do cliente mostra um toast com a frase da chave
  `auth/client-not-configured`: "O login não está disponível neste ambiente." (pt-br), "Sign-in is not
  available in this environment." (en) e "El inicio de sesión no está disponible en este entorno." (es). A
  página continua em `/{locale}/sign-in`, sem error boundary. Nenhuma requisição sai para `identitytoolkit`,
  `securetoken` ou outro host do Google, e `signInWithEmailAndPassword` não é chamado.

- [x] **Login com Google sem cliente configurado responde igual**
  O clique em "Continuar com Google" (en "Continue with Google", es "Continuar con Google") mostra o mesmo
  toast nos 3 idiomas, não abre popup nem aba nova e não dispara requisição a host do Firebase ou do Google.
  `signInWithPopup` não é chamado. Vale para a landing e para a app, que usa `signInWithGoogleViaApi`.

- [x] **Landing em `next dev` sem as variáveis segue no caminho de desenvolvimento**
  Com `pnpm --filter web dev` e o env vazio, as cargas de `/pt-br` terminam no hero, sem tela de erro e sem
  overlay. O console mostra o aviso antigo de desenvolvimento ("Firebase client not fully configured…") com os
  quatro nomes. O comportamento com `MOCK_CONFIG` não muda nesta tarefa.

- [x] **App em build sem as variáveis abre o login e responde traduzido**
  Em `next build && next start` da `apps/app` sem as `NEXT_PUBLIC_FIREBASE_*`, `/pt-br/sign-in` abre com o `h1`
  "Entrar" em toda carga. O envio do formulário e o botão do Google mostram o toast traduzido nos 3 idiomas.
  Se o build exigisse outra variável ausente no ambiente de QA, o item ficaria não verificado com o nome dela.

- [x] **Com o Firebase configurado (emulador), o login continua funcionando**
  Com o emulador e o env de `.env.example`, o login por senha na landing grava a sessão
  (`POST /api/auth/session` 200) e leva para `/pt-br`, onde o header passa a mostrar o usuário. Na app, o
  cadastro e o login levam ao onboarding. Nenhuma das duas cargas registra o aviso de cliente não configurado.

- [x] **Link de verificação de e-mail em `next dev` mostra o resultado e gasta o código uma vez**
  Aberto como `/{locale}/verify-email?oobCode=…` em `next dev` (StrictMode ligado), o link `VERIFY_EMAIL`
  mostra o cartão "E-mail confirmado" (en "Email confirmed") em até 5 s, com um único
  `POST /auth/email-verification/confirm` respondendo 200. A conta fica com `emailVerified = true`. O efeito
  duplo do StrictMode não dispara um segundo `POST`.

- [x] **Link de troca de e-mail em `next dev` mostra o resultado e encerra a sessão local**
  Aberto como `/{locale}/verify-email?mode=verifyAndChangeEmail&oobCode=…`, o link mostra "E-mail alterado"
  (en "Email changed", es "Correo cambiado") em até 5 s, com um único `POST /auth/email-change/confirm`
  respondendo 200. O endereço novo passa a existir e verificado no emulador, e o usuário do Firebase guardado
  no navegador é removido pelo `logout()` da mutation.

- [x] **Reabrir um link já gasto mostra o cartão de erro**
  O mesmo link aberto de novo resulta em um `POST` de confirmação respondendo 400 e no cartão de erro: "Não foi
  possível confirmar" para verificação e "Não foi possível trocar o e-mail" para troca. A tela nunca fica
  parada em "Confirmando…".

- [x] **Link sem `oobCode` mostra "Link inválido" sem chamar a API**
  `/{locale}/verify-email` sem `oobCode`, com ou sem `mode=verifyAndChangeEmail`, mostra o cartão "Link
  inválido" e não dispara nenhum `POST` de confirmação.

- [x] **Os mesmos links em `next start` continuam funcionando**
  Em build de produção da app contra o mesmo emulador, os links novos de verificação e de troca mostram o
  cartão de sucesso com um `POST` cada, reabrir mostra o cartão de erro e o link sem código mostra "Link
  inválido". É o caminho de produção, que já funcionava antes da tarefa.

- [x] **Idiomas, tema escuro e 390 px no cartão de troca**
  O cartão de sucesso da troca aparece em `/en` no tema escuro e em `/es` a 390 px de largura, sem rolagem
  horizontal (`scrollWidth` 390) e com o botão "Entrar"/"Sign in" visível. O markup dos componentes não mudou;
  a passada confere que a troca da fonte de estado não perdeu nada.

- [x] **Lighthouse da home sem variáveis sem entrada do Firebase**
  Em 5 rodadas mobile da home do build sem variáveis, `errors-in-console` não traz nenhuma entrada do
  Firebase e o elemento de LCP nunca é o `h1` do cartão de erro. O 401 de `POST /api/auth/custom-token`
  aparece ali e fica registrado sem reprovar, porque é anterior à tarefa e está fora de escopo.
