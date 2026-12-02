# Critérios de Aceite (Checklist)

Escopo: `DELETE /users/[id]` (admin) e `POST /auth/email-verification/confirm` (confirmação pelo link), na
`apps/api`, mais os registros 1 e 4 de `docs/ROPA.md`. Não há tela, SDK nem chave de tradução nova.

- [x] **O arquivamento pelo admin apaga o documento do segundo fator**
  Quando um admin exclui uma conta comum com `DELETE /users/<id>`, a API apaga `userSecondFactor/<uid>`, usando o
  `reference_id` do perfil como uid, depois de apagar `emailVerificationCode/<uid>` e antes de gravar a trilha. A
  resposta continua `204` sem corpo. Sem `AUTH_SECOND_FACTOR_KEY` o documento não existe, e apagar um documento
  ausente não gera erro. O perfil fica arquivado (`deletedAt` preenchido), como antes.

- [x] **Falha ao apagar o segundo fator não derruba o arquivamento**
  Se `userSecondFactorRepository.purgeByUid` rejeitar, a rota responde `204` do mesmo jeito, grava a trilha
  `USER_DELETE` e registra `[auth] admin-user-delete-second-factor-purge-failed` com `requestId` apenas, sem uid,
  e-mail ou a mensagem do erro. Se os dois purges falharem juntos, o segundo ainda é tentado e os dois logs saem.

- [x] **As recusas do `DELETE` não apagam nada**
  Perfil inexistente (`404 USERS_NOT_FOUND`), tentativa de excluir a própria conta, dono de organização com membros
  (`409 USERS_DELETE_ORGANIZATION_HAS_MEMBERS`), falha na cobrança (`503 USERS_DELETE_BILLING_FAILED`) e falha no
  Auth (`503 USERS_DELETE_AUTH_FAILED`) retornam antes de qualquer purge. Nesses casos o documento do segundo fator e
  o do código ficam intactos. A rota segue atrás de `requireAdminApi`, então conta comum e chamada sem sessão nem
  chegam ao handler.

- [x] **A confirmação pelo link apaga o documento do código de confirmação**
  Depois que o Firebase aceita um código `VERIFY_EMAIL` e a trilha é gravada, a rota apaga
  `emailVerificationCode/<uid>`. O uid vem de `applied.localId`, devolvido pelo provedor, nunca do corpo da
  requisição, então outro documento da coleção não é tocado. A resposta continua `200 { data: { confirmed: true } }`.

- [x] **A confirmação pelo link apaga o código mesmo sem perfil**
  Uma conta do Firebase sem perfil no Firestore registra `[audit] subject-not-found`, como antes, e ainda assim tem o
  documento do código apagado, porque ele é chaveado pelo uid e não pelo perfil.

- [x] **Falha ao apagar o código não derruba a confirmação pelo link**
  Se o purge rejeitar, a resposta segue `200 { data: { confirmed: true } }` e sai
  `[auth] verification-code-purge-failed` com `requestId`, sem a mensagem do erro. É o mesmo nome de evento da
  confirmação pelo código, então o operador vê um canal só.

- [x] **Código recusado ou de outro tipo não apaga nada**
  Código rejeitado pelo provedor devolve o `error.code` mapeado pela rota (por exemplo `AUTH_OOB_CODE_INVALID`) e
  código de outro tipo, como troca de e-mail, devolve `400 AUTH_OOB_CODE_INVALID`. Nos dois casos a rota retorna
  antes do purge.

- [x] **A ROPA descreve o que o código faz**
  O registro 1 lista a coleção `userSecondFactor`, os campos guardados, a cifra AES-256-GCM com o uid como dado
  autenticado, os códigos de recuperação como HMAC-SHA256 e quando o documento é apagado (desligar o fator, exclusão
  pela pessoa ou pelo admin). O registro 4 diz que o documento de `emailVerificationCode` some na confirmação pelo
  código e pelo link, e cita a rota do link em "Onde está no código".

- [x] **Nenhum contrato muda para quem consome a API**
  Os status e corpos das duas rotas são os mesmos de antes. Não há DTO, action do SDK, `error.code` ou chave de i18n
  novos, então `apps/app`, `apps/web` e os 3 idiomas não são afetados. Tema, responsivo e impersonação não se
  aplicam: o `DELETE` já recusa a própria conta do admin e a rota do link não usa sessão.
