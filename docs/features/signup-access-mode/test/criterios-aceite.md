# Critérios de Aceite (Checklist)

Status: ✅ aprovado · ❌ reprovado · 🔒 não verificado. Estado depois da segunda rodada. O meio de cada verificação está no
`report.md`.

- [x] ✅ **Sem a variável, nada muda**
  Com `SIGNUP_ACCESS_MODE` ausente, vazia ou `open`, o cadastro por e-mail e o login social criam conta e perfil como
  antes. As telas de cadastro não mostram texto de convite. Com a lista ligada, o cadastro continua aberto e a landing
  mantém o link da lista no cabeçalho. Nenhuma leitura de convite é feita.

- [x] ✅ **Modo fechado recusa o formulário**
  Com `closed`, `POST /auth/sign-up` responde `403 AUTH_SIGN_UP_CLOSED` para e-mail novo e para e-mail que já tem conta.
  Nenhuma conta aparece no Firebase Auth e a senha não é consultada.

- [x] ✅ **Modo fechado recusa o login social sem deixar rastro**
  Uma conta Google nova recusada recebe um toast traduzido, some do Firebase Auth, não ganha perfil e não deixa documento
  em `session`, mesmo quando a recusa demora 4 s. A tela continua utilizável. Na app, o cookie `access-token` da conta
  apagada fica no navegador quando a recusa demora 200 ms ou mais. O plano prevê isso e o cookie não dá acesso.

- [x] ✅ **Modo com convite aceita o convidado**
  Com `invite`, o e-mail com convite de organização aberto, ou com convite do admin aberto, cria conta com senha ou com
  Google. Maiúsculas no e-mail não mudam o resultado, e a conta nasce como usuário comum.

- [x] ✅ **Modo com convite recusa os outros**
  E-mail sem convite, com convite vencido, já aceito ou de organização sem dono recebe
  `403 AUTH_SIGN_UP_INVITE_REQUIRED`. Convite de organização não vale com membros desligados. No login social a conta
  recém-criada é apagada.

- [x] ✅ **Quem já tem conta entra em qualquer modo**
  Com `invite` e `closed`, uma conta com perfil entra por senha e por Google, na app e na web. A conta arquivada continua
  recebendo a recusa de antes (coberta por teste unitário).

- [ ] 🔒 **Quem já tem conta entra por link de e-mail nos modos restritos**
  O login por link só atende conta existente e exige Resend, que a pilha de emulador não tem.

- [x] ✅ **Conta antiga sem perfil não é apagada nem entra em laço**
  Uma conta social criada fora do produto, há meses, é recusada na app, continua no Firebase, tem a sessão encerrada e
  para no login sem laço. Na web, que não consulta a API para conta existente, a pessoa vê "Login realizado com sucesso!"
  e vai para a home da landing, sem perfil e sem acesso.

- [x] ✅ **Admin continua criando usuário**
  Com `closed`, `POST /users` responde 201 e cria conta e perfil. Um uid sem perfil responde `404 USERS_NOT_FOUND`.

- [ ] 🔒 **Convite do admin por e-mail é aceito no modo fechado**
  O link `/invite/account` define a senha e leva ao painel. Emitir o convite exige Resend, então a tela não foi
  percorrida.

- [x] ✅ **A página de cadastro explica o modo**
  Em `invite` o formulário aparece com a explicação do convite. Em `closed` não há formulário nem botão social, só o
  texto e o botão de entrar, que na app preserva o `redirect`. Vale nos três idiomas.

- [x] ✅ **Lista de espera oferecida quando está ligada**
  Em `invite` e `closed` o link abre a home da landing na altura do formulário da lista. Com a lista desligada o link do
  cartão não existe.

- [x] ✅ **Convite de organização segue funcionando**
  Em `invite`, a pessoa abre o link, cria a conta com o e-mail convidado, volta e aceita. Em `closed`, quem não tem conta
  vê o cartão de cadastro fechado, com o `redirect` preservado no botão de entrar.

- [ ] 🔒 **Botão de plano da landing leva ao cadastro e à cobrança**
  A cobrança exige Stripe. O diff não toca em preços.

- [x] ✅ **Valor inválido fecha o cadastro e avisa**
  Com `invit`, a API sobe, registra uma linha que nomeia `SIGNUP_ACCESS_MODE` e os valores aceitos, sem repetir o valor,
  e se comporta como `closed`.

- [x] ✅ **Falha na leitura do modo não derruba a página**
  Com a API parada, `/sign-up` responde 200 em 0,14 s na app e na web. O limite de 3 s com a API lenta foi medido na
  primeira rodada (3,04 s) e o código não mudou desde então.

## Roteiro de teste manual

Preparação: emuladores de Auth e Firestore com o seed e os três apps no ar. `SIGNUP_ACCESS_MODE` fica na `apps/api` e vale
depois de reiniciá-la. A lista de espera usa `NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED="true"` na `api` e na `web`. Membros
de organização exigem `NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED="true"` na `api` e na `app`. Sem Resend, grave os convites
direto em `userInvitation` ou `organizationInvitation`.

| # | Modo e ação | Resultado esperado |
|---|-------------|--------------------|
| 1 | variável vazia; abrir `/pt-br/sign-up` na app e na web | formulário e botão do Google, sem texto de convite |
| 2 | `closed`; abrir `/pt-br/sign-up` | "Cadastro fechado", botão "Entrar na minha conta", sem formulário |
| 3 | `closed`, lista ligada; clicar em "Entrar na lista de espera" | home da landing na altura do formulário da lista |
| 4 | `closed`; `POST /auth/sign-up` com e-mail novo | `403 AUTH_SIGN_UP_CLOSED`, nenhuma conta no emulador |
| 5 | `closed`; "Continuar com Google" no login com conta nova, app e web | toast "O cadastro está fechado no momento..."; conta some do Auth; nada em `session` |
| 6 | `closed`; repetir o 5 na web atrasando `POST /auth/sign-in/provider` em 4 s | botões desabilitados na espera, depois só o toast de recusa, sem navegação |
| 7 | `closed`; o mesmo com atraso de 18 s | aos 15 s, "Não foi possível iniciar sua sessão. Tente entrar novamente.", sem navegação |
| 8 | `open`; repetir o 7 e tentar de novo sem atraso | a segunda tentativa entra |
| 9 | `closed`; `POST /auth/sign-in/provider` respondendo 503 | hoje a web mostra sucesso e vai para a home; a conta fica sem perfil e sem acesso (decisão aceita) |
| 10 | `closed`; entrar com `user@example.com` (senha do seed, em `docs/SETUP.md`) | painel na app, home na web |
| 11 | `invite`; abrir `/pt-br/sign-up` | formulário com "O cadastro é só por convite..." |
| 12 | `invite`; cadastrar e-mail com convite aberto, por senha e por Google | conta criada, usuário comum |
| 13 | `invite`; cadastrar e-mail sem convite, com convite vencido ou aceito | `403 AUTH_SIGN_UP_INVITE_REQUIRED` |
| 14 | `invite`; abrir `/pt-br/invite?token=<token>`, "Criar conta", cadastrar, "Aceitar" | "Você entrou na equipe." |
| 15 | `closed`; conta antiga sem perfil entra pela app | recusa, sessão encerrada, login utilizável, sem laço |
| 16 | `closed`; admin cria usuário com senha | usuário criado |
| 17 | `invit`; subir a API | linha `[auth] sign-up is CLOSED (...)` e cadastro fechado |
| 18 | API parada; abrir `/pt-br/sign-up` | formulário em até 3 s |
| 19 | `invite` e `closed` em `en` e `es`, claro, escuro, 390 px | textos traduzidos, sem corte nem rolagem lateral |
