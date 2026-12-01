# Critérios de Aceite (Checklist)

Legenda: ✅ aprovado (medido nesta etapa) · ❌ reprovado · 🔒 não verificado.
Resultado: 11 de 11 ✅. O meio de cada medição está entre parênteses no fim do item; o detalhe fica em
`report.md`.

- [x] ✅ **Exclusão pelo admin apaga o documento do código**
  Um `DELETE /users/[id]` bem-sucedido chama `emailVerificationCodeRepository.purgeByUid` com o `reference_id` do
  perfil alvo, depois de `userRepository.delete` e antes de `recordAuditEvent`. A resposta continua `204` sem corpo,
  e a trilha `USER_DELETE` é gravada uma vez.
  (rota com mock em `usersAdminArchiveAccess.test.ts`; e2e contra o emulador: `204` com corpo vazio, documento
  `emailVerificationCode/{uid}` passou de 200 para 404, perfil com `deletedAt`, conta do Auth `disabled`, um evento
  `user.delete` para o perfil)

- [x] ✅ **Recusas não tocam no documento**
  Nas recusas `404 USERS_NOT_FOUND`, `403 USERS_SELF_LOCKOUT_FORBIDDEN`, `409 USERS_DELETE_ORGANIZATION_HAS_MEMBERS`,
  `503 USERS_DELETE_BILLING_FAILED` e `503 USERS_DELETE_AUTH_FAILED`, o purge não é chamado. Uma exclusão recusada
  deixa a conta como estava, inclusive o desafio do código em andamento.
  (rota com mock: `purgeCodeMock` com `not.toHaveBeenCalled` em cada recusa)

- [x] ✅ **Falha do purge não muda a resposta**
  Com `purgeByUid` rejeitando, a rota responde `204`, grava a trilha e registra `auth` /
  `admin-user-delete-code-purge-failed` com só o `requestId`. Nenhum detalhe do erro do Firestore e nenhum dado da
  conta vão para o log.
  (rota com mock: o teste confere o payload `{ requestId }` e a ausência de `firestore-detail` em todo `logEvent`)

- [x] ✅ **Suítes que importam a rota seguem verdes**
  Os cinco arquivos de teste da `api` que importam `users/[id]/route` passam, com o mock novo do repositório. As
  ordens esperadas em `usersAdminArchiveAccess.test.ts` incluem o purge depois de `delete`.
  (`api` 167 arquivos / 2587 testes passando)

- [x] ✅ **ROPA declara a coleção do código**
  O registro 4 de `docs/ROPA.md` cita a coleção `emailVerificationCode` com os campos do mapper (hash do endereço,
  hash e salt do código, tentativas erradas, prazos, as duas janelas com `sendsInWindow`, `dailyWindowStartedAt` e
  `sendsInDailyWindow`). Diz que o código em texto puro só existe no e-mail e que a coleção só é lida pela service
  account.
  (leitura contra `email-verification-code.mapper.ts`; os campos do documento no emulador batem com a lista)

- [x] ✅ **ROPA descreve a retenção real**
  O documento some na confirmação por código, na exclusão pela própria pessoa e na exclusão pelo admin. Sem TTL: uma
  conta que nunca confirma, ou confirma pelo link, fica com o documento até a exclusão. O texto não promete
  apagamento que o código não faz.
  (leitura do diff; a exclusão pelo admin foi medida no emulador)

- [x] ✅ **ROPA cita o e-mail do código na Resend**
  O registro 4 lista o código de 6 dígitos entre os e-mails enviados, os limites que valem sem `ARCJET_KEY` e a rota
  `apps/api/app/(routes)/auth/email-verification/code/route.ts` nas Observações.
  (leitura do diff)

- [x] ✅ **Limite atingido em outra aba atualiza o botão**
  Com a tela num estado livre e o envio recusado com `429 EMAIL_VERIFICATION_CODE_RECENTLY_SENT` ou
  `EMAIL_VERIFICATION_CODE_SEND_LIMIT`, o hook mostra o toast e invalida `codeStatus`. A tela refaz o `GET` e o botão
  passa a desabilitado com a contagem, ou com o rótulo do teto e a mensagem de limite, sem recarregar a página.
  (hook; componente novo em `confirmEmailClient.test.tsx`; e2e: "Reenviar em 58 s" desabilitado e "Reenviar em 50
  min" com "Você pediu códigos demais. Espere para pedir outro.", um `POST` 429 e um `GET` 200 em cada caso)

- [x] ✅ **Outros erros do envio não refazem o status**
  `503 EMAIL_SEND_FAILED`, erro de rede e qualquer outro código mostram o toast traduzido e não invalidam
  `codeStatus`.
  (hook: `invalidateQueries` não chamado para `EMAIL_SEND_FAILED` nem para erro de rede)

- [x] ✅ **Clique repetido no envio**
  Dois cliques no mesmo quadro continuam gerando uma requisição só. Depois da recusa, o botão desabilitado impede um
  terceiro envio até a contagem zerar.
  (e2e: duplo clique gerou um `POST`; a contagem chegou a zero e o botão voltou a "Reenviar código" habilitado sem
  nenhuma requisição extra no intervalo; o teste de componente existente cobre os dois cliques no caminho feliz)

- [x] ✅ **Tela nos três idiomas, temas e larguras**
  O toast e o rótulo do botão depois da recusa aparecem traduzidos em pt-br, en e es, em light e dark, a 390 px e no
  desktop, sem quebra de layout. Não há chave de tradução nova.
  (e2e: pt-br dark ~500 px e light 390 px, en light 1280 px, es dark 390 px; `scrollWidth` igual à largura da
  janela; i18n 67 testes)
