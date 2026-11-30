# Critérios de Aceite (Checklist)

Marcação: `[x]` aprovado com medição própria do `/test`; `[ ]` reprovado ou não verificado, com o motivo no
parágrafo. O status de cada item, com o meio de verificação, está em [`report.md`](report.md).

- [x] **Conta não confirmada exporta os próprios dados**
  Com o envio de e-mail ligado (`RESEND_FROM` e `RESEND_TOKEN` preenchidos), uma conta comum com senha que não
  confirmou o código recebe `200` em `GET /account/export`, com o arquivo JSON no formato
  `account-data-export` versão 1. O arquivo traz só o que a conta guardou (perfil, registros, eventos, sessões,
  notificações, vínculo, consentimento de cookies) e não lê nada pelo endereço de e-mail. Pela tela, o botão
  "Baixar meus dados" baixa o arquivo, mostra o toast "Os seus dados foram baixados." e a pessoa continua em
  `/confirm-email`.

- [x] **Conta não confirmada exclui a conta com a senha atual**
  `POST /account/deletion` com `currentPassword` correto responde `200` com `{ confirmed: true }`, apaga o perfil
  no Firestore e a conta no Firebase Auth, encerra a sessão e leva ao login com o toast "A sua conta foi
  excluída.". Um novo login com o mesmo e-mail e senha falha. Sem senha válida nada é apagado.

- [x] **Senha errada recusa a exclusão sem apagar nada**
  Com a senha errada a rota responde `400` com `ACCOUNT_CURRENT_PASSWORD_INVALID`. A tela mostra o toast
  traduzido ("La contraseña actual es incorrecta." em es; equivalentes em pt-br e en vêm de `apiErrors`), o
  diálogo continua aberto e o foco volta para o campo de senha com o texto selecionado. Perfil, conta e
  convites permanecem.

- [x] **Exclusão de conta não confirmada preserva convites endereçados ao e-mail dela**
  Quando a conta excluída nunca confirmou o endereço, `runAccountErasure` recebe `email: null` e não apaga os
  convites de organização enviados para aquele e-mail. Assim, quem cadastra o e-mail de outra pessoa não
  consegue apagar os convites pendentes dela ao se excluir. Convites de organizações que a própria conta possui
  continuam sendo apagados por `purgeByOrganization`, que não depende do e-mail.

- [x] **Conta confirmada mantém a varredura de convites**
  Para uma conta comum confirmada, ou com o envio de e-mail desligado no fork, a exclusão segue passando o
  e-mail a `runAccountErasure` e os convites enviados para ele são apagados, como antes da mudança.

- [x] **O resto do painel continua fechado para a conta não confirmada**
  Toda rota sob `requireCommonPanelApi` e `requireOwnAccountApi` segue respondendo
  `403 AUTH_EMAIL_VERIFICATION_REQUIRED` para essa conta (por exemplo `GET /account`, `GET /account/sessions`,
  `GET /entities`, `POST /account/password`). Só `GET /account/export` e `POST /account/deletion` usam o guard
  `requireAccountDataRightsApi`.

- [x] **Guard novo mantém as outras recusas**
  `requireAccountDataRightsApi` só desliga a checagem de e-mail confirmado. Sem credencial a resposta é
  `401 AUTH_INVALID_TOKEN`; admin na própria conta recebe `403 COMMON_PANEL_FORBIDDEN`; escrita sob
  personificação recebe `AUTH_REQUEST_IMPERSONATION_READ_ONLY`.

- [x] **Personificação continua sem exportar nem excluir**
  Admin personificando uma conta recebe `403 ACCOUNT_EXPORT_IMPERSONATION_FORBIDDEN` ao exportar, e a exclusão,
  por ser escrita, é recusada pelo guard. A tela `/confirm-email` não abre para o admin.

- [x] **Seção recolhida em `/confirm-email`**
  Abaixo do cartão do código e acima de "Sair e usar outro e-mail" aparece o botão "Exportar dados ou excluir a
  conta", fechado por padrão (`aria-expanded="false"`, sem os botões de exportar e excluir no DOM). Aberto, mostra
  a descrição ("Você pode levar seus dados ou excluir a conta mesmo sem confirmar o e-mail."), o link da política
  de privacidade e os blocos "Baixar meus dados" e "Excluir minha conta". O vermelho de exclusão só aparece dentro
  da seção aberta. A seção só é renderizada quando `emailVerificationRequired` é verdadeiro.

- [x] **Textos nos três idiomas**
  O gatilho e a descrição vêm de `emailVerification.code.dataRights` em pt-br ("Exportar dados ou excluir a
  conta"), en ("Export data or delete the account") e es ("Exportar datos o eliminar la cuenta"). Os textos do
  painel e dos erros já existiam no dicionário. Nenhum `error.code` novo.

- [x] **Tema e largura**
  A seção aberta funciona em light e dark, a 1280 px e a 375 px, sem rolagem horizontal (`scrollWidth` 360 com
  viewport de 375 e barra de rolagem). Os cartões ocupam 328 px a 375 px e não estouram a coluna.

- [ ] **Conta não confirmada sem senha recebe `ACCOUNT_DELETION_REAUTH_UNSUPPORTED`**
  Conta sem provedor de senha e com e-mail não confirmado vê o diálogo de senha e recebe o toast traduzido de
  `ACCOUNT_DELETION_REAUTH_UNSUPPORTED` (decisão adotada no plano). Não verificado pela tela: o caso exige um
  provedor social que entregue e-mail não verificado, e Google e link por e-mail já chegam confirmados. A recusa
  na rota tem teste com mock.
