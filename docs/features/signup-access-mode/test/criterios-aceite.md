# Critérios de Aceite (Checklist)

Status: ✅ aprovado · ❌ reprovado · 🔒 não verificado. O meio de cada verificação está no `report.md`.

- [x] ✅ **Sem a variável, nada muda**
  Com `SIGNUP_ACCESS_MODE` vazia ou `open`, o cadastro por e-mail e o login social criam conta e perfil como antes. As
  telas de cadastro da app e da web não mostram texto de convite nem link para a lista dentro do cartão, mesmo com a
  lista ligada. Nenhuma leitura de convite é feita.

- [x] ✅ **Modo fechado recusa o formulário**
  Com `closed`, `POST /auth/sign-up` responde `403 AUTH_SIGN_UP_CLOSED` para qualquer e-mail, com conta ou sem. Nenhuma
  conta aparece no Firebase Auth e a senha não é consultada.

- [ ] ❌ **Modo fechado recusa o login social sem deixar rastro**
  Uma conta Google nova recusada recebe o toast traduzido, some do Firebase Auth, não ganha perfil e não deixa documento
  em `session`. A tela continua utilizável, com um aviso só. Reprovado em dois pontos: em parte das recusas sobra um
  documento em `session`, e na web uma recusa que demora mais de 3 s aparece como "Login realizado com sucesso!".

- [x] ✅ **Modo com convite aceita o convidado**
  Com `invite`, o e-mail com convite de organização aberto, ou com convite do admin aberto, cria conta com senha ou com
  Google. Maiúsculas no e-mail não mudam o resultado, e a conta nasce como usuário comum.

- [x] ✅ **Modo com convite recusa os outros**
  E-mail sem convite, com convite vencido, já aceito ou de organização sem dono recebe
  `403 AUTH_SIGN_UP_INVITE_REQUIRED`. Convite de organização não vale com membros desligados. No login social a conta
  recém-criada é apagada.

- [x] ✅ **Quem já tem conta entra em qualquer modo**
  Com `closed`, uma conta com perfil entra por senha e por Google, na app e na web. O convite não é consultado, e a conta
  arquivada continua recebendo a recusa de antes.

- [ ] 🔒 **Quem já tem conta entra por link de e-mail nos modos restritos**
  O login por link só atende conta existente e exige Resend, que a pilha de emulador não tem. Nada foi medido em
  execução.

- [x] ✅ **Conta antiga sem perfil não é apagada nem entra em laço**
  Uma conta criada fora do produto não ganha perfil nos modos restritos e continua no Firebase. Na app, a pessoa termina
  no login com o formulário utilizável e a mensagem de sessão encerrada. Convidada depois, entra com a mesma conta.
  Ressalva: no login da web, que não consulta a API no caminho por senha, a pessoa vê "Login realizado com sucesso!" e
  vai para a home da landing.

- [x] ✅ **Admin continua criando usuário**
  Com `closed`, `POST /users` cria a conta e a pessoa é reconhecida como usuário comum. Um uid sem perfil responde
  `404 USERS_NOT_FOUND`. Convidar um e-mail que já tem conta sem perfil responde `409 USERS_AUTH_EMAIL_ALREADY_IN_USE`,
  e criar com senha responde `400` com o mesmo código.

- [ ] 🔒 **Convite do admin por e-mail é aceito no modo fechado**
  O link `/invite/account` define a senha e leva ao painel. Emitir o convite exige Resend, então a tela não foi
  percorrida. O aceite não passa pela regra nova (leitura).

- [x] ✅ **A página de cadastro explica o modo**
  Em `invite` o formulário aparece com a explicação do convite. Em `closed` não há formulário nem botão social, só o
  texto e o botão de entrar, que na app preserva o `redirect`. Nenhum estado errado pisca, nos três idiomas.

- [x] ✅ **Lista de espera oferecida quando está ligada**
  Em `invite` e `closed` o link abre a home da landing na altura do formulário da lista. Com a lista desligada o link não
  existe. Em `open` com a lista ligada, o cadastro continua aberto.

- [x] ✅ **Convite de organização segue funcionando**
  Em `invite`, a pessoa abre o link, cria a conta com o e-mail convidado, volta e aceita. Em `closed`, quem não tem conta
  vê o cartão de cadastro fechado, com o `redirect` preservado no botão de entrar.

- [ ] 🔒 **Botão de plano da landing leva ao cadastro e à cobrança**
  A cobrança estava desligada na pilha e a página de preços não tinha botão de plano. O diff não toca em preços.

- [x] ✅ **Valor inválido fecha o cadastro e avisa**
  Com `invit`, a API sobe, registra uma linha que nomeia `SIGNUP_ACCESS_MODE` e os valores aceitos, sem repetir o valor,
  e se comporta como `closed`.

- [x] ✅ **Falha na leitura do modo não derruba a página**
  Com a API fora do ar ou lenta, `/sign-up` mostra o formulário em no máximo 3 s. Quando a API volta em modo restrito, o
  envio é recusado com a mensagem certa. A leitura não consome o limite por IP do cadastro.

## Roteiro de teste manual

Preparação: emuladores de Auth e Firestore com o seed, os três apps no ar. A variável `SIGNUP_ACCESS_MODE` fica na
`apps/api` e vale depois de reiniciá-la. A lista de espera usa `NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED="true"` na `api` e
na `web`. Membros de organização exigem `NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED="true"` na `api` e na `app`. Convites
sem Resend são gravados direto em `userInvitation` ou `organizationInvitation`.

| # | Modo e entrada | Resultado esperado |
|---|----------------|--------------------|
| 1 | variável vazia; abrir `/pt-br/sign-up` na app e na web | formulário e botão do Google, sem texto de convite |
| 2 | `closed`; abrir `/pt-br/sign-up` | "Cadastro fechado", botão "Entrar na minha conta", sem formulário |
| 3 | `closed`, lista ligada; clicar em "Entrar na lista de espera" | home da landing na altura do formulário da lista |
| 4 | `closed`; `POST /auth/sign-up` com e-mail novo | `403 AUTH_SIGN_UP_CLOSED`, nenhuma conta no emulador |
| 5 | `closed`; "Continuar com Google" no login com conta nova | toast "O cadastro está fechado no momento..."; conta some do Auth; conferir a coleção `session` |
| 6 | `closed`; entrar com `user@example.com` (senha do seed, em `docs/SETUP.md`) | painel na app, home na web |
| 7 | `closed`; repetir o 5 na web atrasando `POST /auth/sign-in/provider` em 4 s | hoje aparece "Login realizado com sucesso!" (defeito); o esperado é o toast de recusa |
| 8 | `invite`; abrir `/pt-br/sign-up` | formulário com "O cadastro é só por convite..." |
| 9 | `invite`; cadastrar e-mail com convite aberto | conta criada, usuário comum |
| 10 | `invite`; cadastrar e-mail sem convite, com convite vencido ou aceito | `403 AUTH_SIGN_UP_INVITE_REQUIRED` |
| 11 | `invite`; abrir `/pt-br/invite?token=<token>`, "Criar conta", cadastrar, "Aceitar" | "Você entrou na equipe." |
| 12 | `closed`; conta criada direto no Auth entra pela app | volta ao login com "Esta sessão foi encerrada...", sem laço |
| 13 | `closed`; admin cria usuário com senha | usuário criado e consegue entrar |
| 14 | `invit`; subir a API | linha `[auth] sign-up is CLOSED (...)` e cadastro fechado |
| 15 | API parada; abrir `/pt-br/sign-up` | formulário em até 3 s |
| 16 | `invite` e `closed` em `en` e `es`, claro, escuro, 390 px | textos traduzidos, sem corte nem rolagem lateral |
