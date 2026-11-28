# Critérios de Aceite (Checklist)

Confirmação do e-mail por código no cadastro. Marcado `[x]` o que foi medido e passou, `[ ]` o que falhou ou não
pôde ser medido. Cada item termina com o veredito: ✅ passou, ❌ falhou, 🔒 não verificável neste ambiente. O
número medido e o meio de cada item estão em [`report.md`](report.md). Ambiente: emulador (Auth + Firestore),
`next dev` de `api`, `app` e `web`, `RESEND_FROM=qa@example.com` e um `RESEND_TOKEN` fictício no processo da API,
o que liga o recurso e faz a Resend recusar todo envio.

**Volta 2.** O revisor corrigiu o endereço longo e o teto por hora; medi os dois de novo sobre `next build && next
start` da app e reclassifiquei a troca de e-mail depois de medir em produção e em `main`. Os três itens que tinham
falhado na volta 1 estão marcados abaixo com o resultado da volta 2.

- [x] **Cadastro com senha pela app termina na tela do código** ✅
  Com o e-mail ligado, o cadastro em `/pt-br/sign-up` leva a `/pt-br/confirm-email`, nunca ao painel. Como o
  envio falha com o token fictício, a API registra `verification-code-send-failed`, o cadastro responde 201 e a
  tela abre no estado "Peça um código para confirmar q•••1@example.com." com o botão "Enviar código". O documento
  `emailVerificationCode/{uid}` fica com `codeHash`, `codeSalt`, `expiresAt` e `lastSentAt` nulos e
  `sendsInWindow: 1`.

- [x] **Envio recusado pela Resend mostra `EMAIL_SEND_FAILED` traduzido** ✅
  "Enviar código" chama `POST /auth/email-verification/code`, que responde 503 `EMAIL_SEND_FAILED`. O alerta diz
  "Não foi possível enviar o e-mail agora. Tente de novo em instantes." com o código da requisição, e a tela
  continua oferecendo o envio. O desafio não fica com código vivo, então o reenvio não é bloqueado pelos 60 s.

- [x] **Painel comum, onboarding e convite desviam a conta não confirmada** ✅
  Com a conta não confirmada, `/pt-br/entities` vai para `/pt-br/confirm-email?redirect=%2Fpt-br%2Fentities`,
  `/pt-br/onboarding` para `?redirect=%2Fpt-br%2Fonboarding` e `/pt-br` para `/pt-br/confirm-email` sem
  `redirect`. O cadastro iniciado no convite cai em `confirm-email?redirect=` com o caminho do convite. Sem sessão,
  `/pt-br/confirm-email` manda para o login com `redirect` de volta à tela.

- [x] **Rotas guardadas respondem 403 `AUTH_EMAIL_VERIFICATION_REQUIRED`** ✅
  Com o ID token da conta não confirmada, `GET /entities`, `/entities/summary`, `/account`, `/account/export` e
  `/notifications/unread-count` respondem 403 com `{"error":{"code":"AUTH_EMAIL_VERIFICATION_REQUIRED"}}`.
  `GET /auth/me` responde 200 com `emailVerificationRequired: true` e `GET /auth/email-verification/code` responde
  200 com `required: true`. A exportação e a exclusão da conta ficam bloqueadas até confirmar, como o plano aceitou.

- [x] **Código certo abre o destino sem novo login e grava a auditoria uma vez** ✅
  Com o desafio semeado, o código certo leva a `/pt-br/onboarding?redirect=%2Fpt-br%2Fentities` (a conta ainda
  não tinha onboarding) e, depois dele, a `/pt-br/entities`. A conta fica com `emailVerified: true`, o documento
  do desafio é apagado e a trilha tem um único `account.email.verify`. Um segundo `POST .../confirm` com a conta já
  confirmada responde 200 `confirmed: true` e não grava outro evento.

- [x] **A sessão aberta antes da confirmação continua aceita** ✅
  O ID token emitido antes da confirmação, reutilizado depois dela, recebe 200 em `GET /entities`, `/account` e
  `/auth/me`. Nenhuma tela pediu login de novo depois do código certo.

- [x] **O aviso de e-mail não confirmado não pisca depois da confirmação** ✅
  Um observador de DOM registrado antes de cada carga procurou o texto do aviso ("ainda não foi confirmado") em
  todas as mutações de `/pt-br/entities` depois da confirmação e não o encontrou. O mesmo observador encontrou o
  aviso no modo degradado, com `user2@example.com` não confirmada, o que prova que a medição funciona.

- [x] **Código errado fica no campo e o certo continua valendo** ✅
  O código `111111` mostra no campo "Código incorreto. Confira os 6 dígitos e tente de novo." seguido do código da
  requisição, limpa as seis posições, marca `aria-invalid` e soma uma tentativa (`failedAttempts: 1`). Nenhum
  alerta aparece e a URL não muda.

- [x] **Quinta tentativa errada bloqueia o código (`EMAIL_VERIFICATION_CODE_LOCKED`)** ✅
  Com `failedAttempts: 4`, um código errado em `/en/confirm-email` (tema escuro) mostra o alerta "Too many attempts
  with this code. Request a new code." e a tela volta a "Request a code to confirm q•••2@example.com." com "Send
  code". O documento fica com `failedAttempts: 5` e `codeHash` nulo.

- [x] **Código vencido com a tela aberta (`EMAIL_VERIFICATION_CODE_EXPIRED`)** ✅
  Com a tela aberta em espanhol a 390 px e o desafio vencido no meio do caminho, o código certo mostra "Este código
  ya no es válido. Solicita un código nuevo." e a tela volta a oferecer "Enviar código". Ao recarregar com o
  desafio vencido ou bloqueado, a tela já abre no estado sem código.

- [x] **Reenvio antes de 60 s responde `EMAIL_VERIFICATION_CODE_RECENTLY_SENT`** ✅
  Com `lastSentAt` de agora, a tela mostra o botão desabilitado "Reenviar em 57 s", contando de segundo em
  segundo. Pela API, o `POST` do envio responde 429 `EMAIL_VERIFICATION_CODE_RECENTLY_SENT` com `Retry-After: 47`.
  A mensagem existe nos 3 idiomas; a tela não chega a exibi-la porque desabilita o botão antes.

- [x] **Teto de 5 envios por hora (`EMAIL_VERIFICATION_CODE_SEND_LIMIT`)** ✅ (volta 2; ❌ na volta 1)
  A API responde 429 `EMAIL_VERIFICATION_CODE_SEND_LIMIT` com `Retry-After: 2996`, como o contrato pede. Na volta 1
  a tela mostrava "Reenviar em 2997 s" e nunca a mensagem do teto. Na volta 2, com `sendsInWindow: 5` e a janela
  aberta há 10 min, o botão desabilitado diz "Reenviar em 50 min" ("Resend in 50 min", "Reenviar en 50 min") e logo
  abaixo aparece "Você pediu códigos demais na última hora. Tente de novo mais tarde." ("You asked for too many
  codes in the last hour. Try again later.", "Pediste demasiados códigos en la última hora. Inténtalo más tarde."),
  com e sem código, em claro e escuro, a 390 e a 1440 px. Contraste da mensagem: 6,02:1 no claro e 7,32:1 no escuro.

- [x] **Perto do fim do teto, a contagem volta para segundos** ✅ (volta 2)
  Com a janela terminando em 65 s, o botão mostra "Reenviar em 2 min" com a mensagem do teto; ao passar de 60 s, muda
  para "Reenviar em 59 s" e a mensagem some. O arredondamento para cima faz 61 s aparecer como "2 min".

- [x] **Logo depois de um envio, contagem de 60 s sem a mensagem do teto** ✅ (volta 2)
  Com `lastSentAt` de agora e `sendsInWindow: 1`, o botão mostra "Reenviar em 57 s" desabilitado, contando de segundo
  em segundo, e a mensagem do teto não aparece. O envio real não foi usado porque a Resend fictícia recusa todo
  envio e libera o intervalo.

- [x] **Conta antiga não confirmada ao ligar a Resend** ✅
  `user2@example.com`, do seed, com `emailVerified: false` e sem documento de desafio, entra pelo login e cai em
  `/pt-br/confirm-email` com "Peça um código para confirmar u•••2@example.com." e "Enviar código". O envio cria o
  documento (`sendsInWindow: 1`; o código fica nulo porque a Resend recusou).

- [x] **"Sair e usar outro e-mail" leva ao login** ✅
  O link secundário encerra a sessão e leva a `/pt-br/sign-in?redirect=%2Fpt-br`. Voltar a
  `/pt-br/confirm-email` sem sessão leva ao login com `redirect` para a tela.

- [x] **Fechar a aba e entrar de novo volta à tela do código** ✅
  Com o navegador fechado e reaberto, o login com a conta não confirmada termina em `/pt-br/confirm-email`, com o
  campo do código, porque o desafio semeado continuava vivo.

- [x] **Google não passa pela tela do código** ✅
  A conta Google criada no emulador (`qa-signup-email-verification-4@example.com`) chega com `emailVerified: true`
  e vai direto a `/pt-br/onboarding`. Nenhum documento de desafio é criado.

- [x] **Cadastro pela landing termina na tela do código da app** ✅
  Com `NEXT_PUBLIC_APP_URL` preenchido na landing, o cadastro em `localhost:3001/pt-br/sign-up` termina em
  `localhost:3000/pt-br/confirm-email`. A navegação completa vence o `router.push` do provider.

- [x] **Convite: cadastro, código e volta ao convite** ✅
  Do convite `/pt-br/invite?token=…`, "Criar conta" leva ao cadastro com `redirect` do convite. Depois do código
  certo a pessoa volta ao convite, vê "Você está conectado como qa-signup-email-verification-3@example.com." e
  "Aceitar convite". Aceitar grava `organization.invitation.accept`, e `GET /organization` passa a responder
  `viewerRole: "member"`.

- [x] **Admin entra sem a tela e personifica conta não confirmada em leitura** ✅
  `admin@example.com` entra direto em `/pt-br/admin`. No painel comum, personificando `user2@example.com` (não
  confirmada), vê o resumo com 2 entidades e nenhum aviso. Pela API, personificando a conta não confirmada,
  `GET /entities`, `/entities/summary` e `/account` respondem 200, e `POST /entities` responde 403
  `AUTH_REQUEST_IMPERSONATION_READ_ONLY`.

- [x] **Admin personificando não confirma o e-mail da pessoa** ✅
  `POST /auth/email-verification/code/confirm` com o token do admin e os cabeçalhos de personificação responde 200
  `confirmed: true` sobre a conta do próprio admin, que já é verificada. A conta personificada continua com
  `emailVerified: false` e `failedAttempts: 0`.

- [x] **Modo degradado com `RESEND_*=""`** ✅
  Com a API reiniciada sem o recurso: `/auth/me` devolve `emailVerificationRequired: false`, `GET /entities`
  responde 200 para conta não confirmada, `GET /auth/email-verification/code` responde 200 `required: false`, e os
  dois `POST` respondem 503 `EMAIL_NOT_CONFIGURED`, inclusive com corpo inválido. O cadastro pela app vai direto a
  `/pt-br/onboarding` sem documento de desafio, o cadastro pela landing fica na home da landing como antes,
  `/pt-br/confirm-email` redireciona, e o painel mostra o aviso "ainda não foi confirmado" sem botão nem link.
  Nenhuma resposta 500 nos logs.

- [x] **Modo degradado sem as variáveis `RESEND_*`** ✅
  Com a API reiniciada sem as duas variáveis no ambiente, as mesmas rotas dão o mesmo resultado: 200 nas leituras,
  503 `EMAIL_NOT_CONFIGURED` nos dois `POST`, cadastro 201 com `emailVerificationRequired: false`. Nenhuma resposta
  500.

- [x] **O código não aparece em resposta, log nem documento em claro** ✅
  Os três códigos usados (`246810`, `135790`, `864209`) não aparecem em nenhum dos logs da API e da app. O
  documento guarda só `addressHash`, `codeSalt`, `codeHash` e contadores, e nenhuma resposta das rotas novas traz o
  código.

- [x] **Troca de e-mail pelo link continua funcionando** ✅ em produção (volta 2; ❌ na volta 1)
  O link `verifyAndChangeEmail` lido do emulador muda o endereço, deixa `emailVerified: true` e o endereço novo acessa
  o painel. Com a app em `next build && next start`, a tela `/pt-br/verify-email` mostra "E-mail alterado", "Entre de
  novo usando o novo endereço. As sessões abertas desta conta foram encerradas." e o link "Entrar". Em `next dev` ela
  fica em "Confirmando o novo e-mail…" (volta 1, mais de 20 s). O mesmo acontece em `main` (`48c4995`) em `next dev`,
  medido num worktree à parte, então o defeito de desenvolvimento é anterior a esta rodada. Ficou registrado como
  `verify-email-strict-mode-pending` nas tarefas diretas candidatas de `specs/reference/AUDIT.md`.

- [x] **Tela do código em claro, escuro, 390 px e 1440 px, nos 3 idiomas** ✅
  Medido em pt-br claro 1440, en escuro 1440, es claro 390 e pt-br escuro 390. Sem rolagem horizontal com endereço
  comum (`scrollWidth` 390 em 390). Contraste medido: descrição 6,02:1 no claro e 7,32:1 no escuro; "Confirmar"
  6,17:1 e 7,59:1; "Sair e usar outro e-mail" 6,16:1 e 7,78:1. Foco visível por Tab no campo (anel na primeira
  posição) e no "Confirmar". O título da aba é "Confirme seu e-mail | next-boilerplate".

- [x] **Endereço longo sem hífen cabe na tela a 390 px** ✅ (volta 2; ❌ na volta 1)
  Na volta 1, `q•••3@alunos.universidadefederaldoriograndedosul.edu.br` fazia o parágrafo medir 377 px num espaço de
  310 px e a página rolar na horizontal (`scrollWidth` 417 em 390). Na volta 2, com uma conta real de domínio longo
  sem hífen (`q•••0@universidadefederaldoriograndedosulcampusportoalegre.example.com`), o parágrafo usa
  `overflow-wrap: anywhere`, mede 310 de 310 px e a página fica com `scrollWidth` 390, nos estados sem código e com
  código. A 1440 px o endereço quebra em três linhas legíveis dentro do cartão de 440 px, sem rolagem.

- [x] **Campo do código aceita o preenchimento do sistema** ✅
  O campo tem `autocomplete="one-time-code"`, `inputmode="numeric"`, `maxlength="6"` e `pattern="^\d+$"`. O teclado
  numérico e a sugestão do código no aparelho ficam como 🔒 no item seguinte.

- [ ] **Sugestão do código pelo teclado do celular** 🔒
  Depende de um aparelho real recebendo o e-mail ou SMS. O emulador do navegador não reproduz a sugestão do sistema.

- [ ] **Entrega real do e-mail com o código** 🔒
  Exige Resend com domínio verificado. O template foi conferido no preview local (porta 3003) nos 3 idiomas, com o
  código em destaque e "O código vale por 10 minutos." / "The code is valid for 10 minutes." / "El código es válido
  por 10 minutos.".

- [x] **Falha do Firebase ao marcar a conta mantém o código (`EMAIL_VERIFICATION_CODE_CONFIRM_FAILED`)** ✅
  Coberto por teste de rota (503, desafio mantido, sem auditoria) e por teste novo do componente: o alerta traz o
  texto traduzido, o código digitado continua no campo, sem `aria-invalid`, a tela não recarrega o status e o mesmo
  código, enviado de novo, conclui a confirmação.

- [x] **Duplo clique em "Enviar código" e "Confirmar" faz uma chamada só** ✅
  Coberto pelo `confirmEmailClient.test.tsx`: dois cliques no mesmo quadro resultam em uma chamada de envio e uma de
  confirmação.
