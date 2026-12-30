# Critérios de aceite: convite de usuário pelo admin

Status: ✅ medido nesta etapa, ❌ falhou, 🔒 não verificado. "API" é chamada HTTP contra a `api` com os emuladores.

**Só o admin convida** ✅
Sem sessão, `GET /users/invitations` responde 401. Usuário comum recebe 403 `ADMIN_FORBIDDEN` (API). Admin personificando: 🔒.

**Com e-mail configurado, o admin não define senha** ✅
`POST /users` responde 409 `USER_INVITATION_REQUIRED` e o convite responde 201 com `delivery: "sent"`. O formulário do painel não tem campo de senha e o botão é "Enviar convite".

**Sem e-mail configurado, o cadastro com senha continua** ✅
Com a `api` sem `RESEND_FROM` e `RESEND_TOKEN`, o painel mostra os dois campos de senha, `POST /users` responde 201 e a conta aparece na lista.

**O link abre a tela de senha** ✅
`/pt-br/invite/account?token=…` mostra "Crie sua senha", o e-mail convidado, a validade, dois campos e "Criar senha e entrar".

**O convite vale uma vez** ✅
Dois aceites simultâneos: um 201 e um 400 `USER_INVITATION_INVALID`. O mesmo link depois responde 400. No emulador, 5 consumos paralelos entregam um só.

**Quem aceita consegue entrar** ✅
Depois do aceite na tela, o convidado comum chega em `/pt-br` e o admin em `/pt-br/admin`, já autenticados.

**Reenviar invalida o link anterior** ✅
Antes de 60 s: 429 `USER_INVITATION_RECENTLY_SENT`, com a mensagem traduzida no painel. Depois de 61 s: 201, o link antigo responde 400 e o novo, 200 (API).

**Cancelar vale na hora** ✅
`DELETE` responde 204 e o link passa a responder 400. Pelo teclado no painel, a linha some e o foco vai para a linha vizinha. Cancelar id inexistente responde 404 `USER_INVITATION_NOT_FOUND`.

**Convite vencido não é aceito** ✅ (emulador)
`consumeByTokenHash` devolve `null` para convite vencido.

**E-mail que já tem conta não é convidado** ✅
409 `USERS_AUTH_EMAIL_ALREADY_IN_USE`.

**Senha acima de 1024 caracteres não queima o convite** ✅ (API)
400 `VALIDATION_FAILED`, e o `preview` seguinte responde 200. A mensagem na tela: 🔒.

**Tema e telas estreitas** ✅ com ressalva
Aceite, lista e cadastro vistos em claro e escuro, e em 390 px escuro sem rolagem lateral da página. Lista e cadastro em 390 px claro não foram vistos.

**Três idiomas** ✅ lista e cadastro
Lista, menu e cadastro conferidos em pt-br, en e es. Aceite em pt-br e en; em es, só a paridade de chaves (108 testes).

## Roteiro de teste manual

1. Entre como admin, abra Usuários e cadastre `qa-convite@example.com`. Esperado: sem campo de senha, botão "Enviar convite", linha com o selo de convite.
2. Reenvie antes de 60 s. Esperado: aviso de envio recente.
3. Abra o link do e-mail, troque o idioma. Esperado: o formulário continua e a URL mantém `token`.
4. Crie a senha. Esperado: entrada direta no painel do tipo convidado, sem tela de código.
5. Reabra o link. Esperado: cartão de convite que não vale mais.
6. Convide outro e-mail, cancele pelo teclado e abra o link. Esperado: recusado, com o foco em uma linha vizinha.
7. Logado, abra um convite e use "Sair e aceitar". Esperado: volta ao convite.
8. Reinicie a `api` sem `RESEND_FROM` e `RESEND_TOKEN`. Esperado: o cadastro mostra os campos de senha.
9. Repita 1 e 4 em 390 px, claro e escuro, em pt-br, en e es.
