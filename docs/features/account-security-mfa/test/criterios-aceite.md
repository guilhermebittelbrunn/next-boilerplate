# Critérios de Aceite (Checklist): segundo fator TOTP com códigos de recuperação

Fatia 3 de `account-security-mfa`. Status de cada critério e o meio de verificação estão em
[`report.md`](report.md). Legenda usada lá: ✅ verificado, ❌ falhou, 🔒 não verificado.

- [ ] **Sem `AUTH_SECOND_FACTOR_KEY` a aba Segurança e o login ficam como antes**
  Com a variável ausente ou vazia, a API sobe sem erro, o painel "Verificação em duas etapas" não aparece na aba
  Segurança e o login por senha vai direto ao painel. `GET /account/second-factor` responde `200` com
  `available: false`, e as escritas (`setup`, `enable`, `disable`, `recovery-codes`) respondem
  `404 AUTH_SECOND_FACTOR_UNAVAILABLE`, nunca 500.

- [ ] **Chave malformada avisa no boot sem ecoar o valor**
  Com a variável preenchida com algo que não são 32 bytes em base64, a API sobe, registra uma vez
  `[auth] second factor is DISABLED ...` e trata o fator como desligado. O valor da chave não aparece no log. Com a
  chave vazia, nenhum aviso.

- [ ] **Ativação em três passos com chave, link `otpauth://` e códigos de recuperação**
  O primeiro passo mostra a chave em grupos de 4, "Copiar chave" e um link `otpauth://totp/...` com `issuer`,
  `algorithm=SHA1`, `digits=6` e `period=30`, cujo `secret` é a mesma chave exibida. O segundo passo pede o código de
  6 dígitos; código errado mostra `AUTH_SECOND_FACTOR_INVALID_CODE` traduzido no campo e não liga o fator. Com o
  código certo aparecem 10 códigos de recuperação no formato `XXXXX-XXXXX`, "Concluir" só habilita com a caixa
  marcada e Esc não fecha esse passo.

- [ ] **Download e cópia dos códigos de recuperação**
  "Baixar .txt" gera um arquivo com os 10 códigos exibidos, um por linha. O comportamento vale para Chrome, Firefox e
  Safari; o download não pode ser cancelado pela revogação da URL do blob.

- [ ] **Segredo e códigos nunca ficam em claro no Firestore**
  O documento `userSecondFactor/<uid>` guarda o segredo cifrado e os códigos como HMAC. Nem o segredo em base32 nem
  qualquer código de recuperação, com ou sem hífen, aparece no documento. A API nunca devolve o documento.

- [ ] **Ativar encerra as outras sessões e mantém a atual**
  Ao confirmar a ativação, toda outra sessão da conta recebe `revokedReason: "others"`, e a sessão atual é marcada
  como liberada (`secondFactorVerifiedAt`). Se o encerramento falhar, a resposta ainda traz os códigos e o log
  registra `[auth] session-revoke-failed`.

- [ ] **Login por senha com fator ligado vai ao desafio sem cookie de sessão**
  Depois da senha, a app leva a `/<locale>/sign-in/second-factor` preservando `?redirect=`. Até o código ser aceito
  não existe cookie `access-token`; `POST /api/auth/session` responde `401 AUTH_SECOND_FACTOR_REQUIRED` sem
  `Set-Cookie`; toda rota com guard responde `401 AUTH_INVALID_TOKEN` ao bearer da sessão pendente, e
  `GET /auth/session` responde `401 AUTH_SECOND_FACTOR_REQUIRED`.

- [ ] **Desafio aceita o TOTP certo e recusa o errado**
  O campo recebe foco ao carregar. Código errado mostra `AUTH_SECOND_FACTOR_INVALID_CODE` traduzido no campo e mantém
  a tela. Código certo grava o cookie e leva ao `redirect` (ou ao destino padrão), e o contador de falhas da conta
  volta a zero.

- [ ] **O mesmo código não libera duas sessões**
  Um TOTP já aceito numa sessão, enviado em outra sessão dentro da mesma janela, responde
  `400 AUTH_SECOND_FACTOR_INVALID_CODE`. Duas requisições simultâneas com o mesmo TOTP ou o mesmo código de
  recuperação, em sessões diferentes, liberam exatamente uma.

- [ ] **Código de recuperação vale uma vez, em qualquer formatação**
  "Usar um código de recuperação" troca o campo; o código aceita minúsculas e sem hífen. Depois de usado, o painel
  mostra 9 restantes e o mesmo código noutra sessão responde `400 AUTH_SECOND_FACTOR_INVALID_CODE`.

- [ ] **Cinco erros encerram a sessão pendente**
  Na 5.ª tentativa errada da mesma sessão a API responde `401 AUTH_SECOND_FACTOR_TOO_MANY_ATTEMPTS`, a tela volta a
  `/sign-in` com o alerta traduzido e o documento `session` fica com `revokedReason: "second-factor"`.

- [ ] **Limite por conta somando sessões, só para o código do app**
  Dez falhas de TOTP espalhadas por logins diferentes deixam a conta esperando 15 minutos; nesse intervalo o código
  do app, mesmo certo, responde `401 AUTH_SECOND_FACTOR_TOO_MANY_ATTEMPTS` e o documento mostra `failedAttempts: 10`.
  Cada falha depois da 10.ª dobra a espera até 24 horas, e um acerto zera o contador. O código de recuperação não
  sofre a espera: um código válido responde `200`, libera a sessão e zera `failedAttempts` e `lastFailedAt`; um
  código de recuperação errado conta no limite de 5 da sessão, mas não no contador da conta.

- [ ] **Trocar ou redefinir a senha zera a espera do segundo fator**
  Com a conta em `failedAttempts: 10` e espera ativa, redefinir a senha pelo link do e-mail
  (`POST /auth/password/reset`) ou trocá-la logado (`POST /account/password`) zera `failedAttempts` e
  `lastFailedAt`. Logo depois, o login com a senha nova e o TOTP certo entra na hora, e a senha antiga deixa de
  funcionar.

- [ ] **"Cancelar e sair" encerra a sessão pendente**
  Na tela de desafio, o botão encerra a sessão pendente na API (`revokedReason: "signed-out"`), desloga o cliente do
  Firebase e volta a `/sign-in`.

- [ ] **Login social com fator ligado vai ao desafio**
  Pelo popup do provedor (Google no emulador), na tela de login e na de cadastro com conta existente, a conta com
  fator vai ao desafio sem `signOut` do Firebase e sem alerta de erro. Outras falhas do login social continuam
  mostrando o erro e não vão ao desafio. O bearer dessa sessão recebe `401 AUTH_INVALID_TOKEN` em `/account`.

- [ ] **Voltar a `/sign-in` com login pendente leva ao desafio**
  Com o usuário do Firebase pendente persistido no navegador, abrir `/<locale>/sign-in` redireciona para
  `/<locale>/sign-in/second-factor`, no idioma da URL.

- [ ] **Login na web com fator ligado**
  Na `apps/web`, que não tem tela de desafio, o login mostra o alerta `secondFactorElsewhere`, não grava cookie e
  desloga o cliente do Firebase.

- [ ] **Ligar, desligar e regenerar exigem login recente**
  `setup`, `disable` e `recovery-codes` respondem `400 ACCOUNT_RECENT_SIGN_IN_REQUIRED` quando a sessão começou há
  mais de 5 minutos. O diálogo troca o formulário pelo aviso e pelo botão "Entrar de novo", que sai da conta e leva ao
  login com `redirect` de volta à aba; depois do login e do desafio a ação passa.

- [ ] **Regenerar só com TOTP e invalidar os códigos antigos**
  "Gerar novos códigos" aceita só o código do app; código errado aparece no campo. Depois de gerar, os códigos antigos
  respondem `AUTH_SECOND_FACTOR_INVALID_CODE` no desafio, e Esc não fecha a lista nova.

- [ ] **Desligar com TOTP ou código de recuperação**
  "Desativar" aceita os dois tipos de código, apaga o documento `userSecondFactor` e o painel volta ao botão "Ativar".
  Funciona mesmo com a conta no limite de falhas, porque exige sessão ativa e login recente.

- [ ] **Diálogos de código do painel**
  O diálogo envia o código sem espaços nas pontas, não envia campo vazio nem TOTP com menos de 6 dígitos, mostra o
  erro da API no campo, troca o formulário pelo resultado e desabilita a confirmação sob personificação.

- [ ] **Personificação**
  O admin personificando vê o status do titular, os botões ficam desabilitados e as escritas respondem
  `403 AUTH_REQUEST_IMPERSONATION_FORBIDDEN`.

- [ ] **Foco e teclado nos diálogos**
  Ao abrir qualquer diálogo do segundo fator o foco entra no diálogo; no de ativação, que abre com a chave ainda
  carregando, o foco vai para o título. Tab e Shift+Tab circulam só dentro do diálogo, sem passar pelos botões atrás
  do overlay, e o foco dos controles é visível. "Concluir" é alcançável e acionável por teclado.

- [ ] **Light, dark, 375 px e três idiomas**
  Desafio, painel, diálogo de ativação e aviso de login recente renderizam sem rolagem horizontal a 375 px, nos temas
  claro e escuro, com o texto traduzido em pt-br, en e es. O botão primário de cada passo é o elemento que domina a
  tela.

- [ ] **Rate limit estrito nas rotas de código**
  `verify`, `enable`, `disable` e `recovery-codes` estão na lista estrita do `proxy.ts`. A aplicação real depende de
  `ARCJET_KEY`.

- [ ] **Sete `error.code` novos traduzidos nos três idiomas**
  `AUTH_SECOND_FACTOR_REQUIRED`, `AUTH_SECOND_FACTOR_INVALID_CODE`, `AUTH_SECOND_FACTOR_TOO_MANY_ATTEMPTS`,
  `AUTH_SECOND_FACTOR_UNAVAILABLE`, `ACCOUNT_SECOND_FACTOR_ALREADY_ENABLED`, `ACCOUNT_SECOND_FACTOR_NOT_ENABLED`,
  `ACCOUNT_SECOND_FACTOR_SETUP_EXPIRED`, além de `ACCOUNT_RECENT_SIGN_IN_REQUIRED`, existem em `apiErrors` nos três
  idiomas, e o teste de paridade passa.
