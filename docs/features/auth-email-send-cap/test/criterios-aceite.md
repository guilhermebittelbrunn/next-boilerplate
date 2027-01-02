# Critérios de Aceite (Checklist)

Status: ✅ aprovado, ❌ falhou, 🔒 não verificado. "HTTP" é a rodada contra a API local com emuladores de Auth e
Firestore e um servidor que imita a Resend.

- [x] **Intervalo de 60 segundos entre envios do mesmo tipo** ✅ (unit, emulador, HTTP)
  O segundo pedido para a mesma conta e tipo dentro de 60 s não gera link nem e-mail. Passados os 60 s, o envio volta a
  acontecer.

- [x] **Teto de 5 envios por hora** ✅ (unit, emulador, HTTP nos três tipos)
  Com 4 envios na janela o quinto passa, e com 5 o sexto é recusado mesmo com o intervalo vencido. Passada a hora, a
  contagem recomeça em 1.

- [x] **Teto de 20 envios em 24 horas** ✅ (unit, HTTP nos três tipos)
  Com 19 envios no dia o vigésimo passa, e com 20 o próximo é recusado com a janela por hora livre. No reenvio,
  `Retry-After` vai até o fim da janela diária.

- [x] **Contadores independentes por tipo** ✅ (emulador, HTTP)
  Uma conta no teto de redefinição continua recebendo o link de acesso e a confirmação por link. O código de 6 dígitos
  não cria documento em `authEmailSend`.

- [x] **Limite válido sem `ARCJET_KEY`** ✅ (HTTP)
  A API rodou sem a chave e os pedidos repetidos pararam no teto por conta. O limite por IP fica desligado nesse caso.

- [x] **Pedidos simultâneos não furam o teto** ✅ (emulador, HTTP)
  40 redefinições em paralelo geram 1 e-mail e 30 reenvios em paralelo geram 1 `200` e 29 `429`. Com 4 envios na hora,
  duas reservas simultâneas param em 5.

- [x] **Resposta pública idêntica** ✅ (rota, HTTP)
  As duas rotas públicas respondem `200` com `{"data":{"requested":true}}` para conta existente, inexistente,
  inelegível, desativada e acima do teto. A busca da conta e a transação acontecem depois da resposta.

- [x] **Só conta existente e elegível ganha contador** ✅ (rota, HTTP)
  Endereço sem conta não cria documento. No login por link, conta com e-mail não confirmado também não cria; o caso
  "só Google" fica coberto pelos testes unitários de `findAuthActionAccount`.

- [x] **Reenvio autenticado recusa com código e tempo de espera** ✅ (rota, HTTP)
  Acima do limite a rota responde `429 AUTH_EMAIL_VERIFICATION_SEND_LIMIT` com `Retry-After` maior que zero. O código
  tem texto em pt-br, en e es. Em pedidos simultâneos o cabeçalho chegou a 61 s (ver o relatório).

- [x] **Pedido que não envia por regra não gasta o teto** ✅ (HTTP; `503` só por teste de rota)
  Sessão ausente (`401`), e-mail confirmado (`200`), JSON inválido e idioma inválido (`400 VALIDATION_FAILED`) não criam
  contador. Sem e-mail configurado a rota responde `503 EMAIL_NOT_CONFIGURED` antes da reserva.

- [x] **Falha de envio libera o intervalo e conta no teto** ✅ (unit; HTTP com a Resend recusando)
  Depois da recusa, `lastSentAt` fica `null`, o pedido seguinte passa sem esperar e a contagem por hora vai a 2. No
  reenvio a falha responde `503 EMAIL_SEND_FAILED`. A recusa do link pelo Firebase só foi testada por unit.

- [x] **Todo corte gera uma linha de log** ✅ (unit, HTTP)
  Cada recusa registra `[auth-action-link] capped` com `kind`, `reason` e `requestId`, sem endereço.

- [x] **Contador sem endereço** ✅ (emulador, HTTP)
  Nenhum documento da rodada contém "@". O id leva uid e tipo, e trocar o e-mail da conta não zera o contador.

- [x] **Exclusão remove os contadores** ✅ (HTTP)
  `POST /account/deletion` respondeu `200` e `DELETE /users/[id]` respondeu `204`; os três documentos de cada conta
  sumiram e os de uma terceira ficaram. A falha da própria remoção só foi coberta por teste unitário.

- [x] **Admin não envia pela pessoa** ✅ (HTTP)
  Com o cabeçalho de personificação, o reenvio usou e contou a conta do admin. A pessoa não recebeu e-mail nem ganhou
  contador.

- [x] **Código de confirmação do cadastro inalterado** ✅ (unit, HTTP)
  Dois pedidos seguidos respondem `200` e `429 EMAIL_VERIFICATION_CODE_RECENTLY_SENT` com `Retry-After: 60`.

- [ ] **Validade do link, efeito de um pedido novo e cota do Firebase** 🔒
  Dependem de um projeto Firebase real. O emulador não responde nenhuma das três perguntas.

## Roteiro de teste manual

Ambiente: `pnpm emulators`, API sem `ARCJET_KEY`, `RESEND_FROM` e `RESEND_TOKEN` fictícios, `RESEND_BASE_URL` apontando
para um servidor local, `EMAIL_LINK_SIGN_IN_ENABLED=true`. Use uma conta `qa-cap@example.com`.

| # | Entrada | Resultado esperado |
|---|---|---|
| 1 | `POST /auth/password/reset-request` `{"email":"qa-cap@example.com"}` 10 vezes | 10 respostas `200` iguais, 1 e-mail, 9 linhas `capped` |
| 2 | `POST /auth/sign-in/email-link/request` com o mesmo endereço (e-mail confirmado) | 1 e-mail |
| 3 | Redefinição para `qa-cap-ninguem@example.com` | mesma resposta, nenhum documento em `authEmailSend` |
| 4 | No emulador, gravar `sendsInWindow: 5` no documento e voltar `lastSentAt` 2 min; repetir o passo 1 | nenhum e-mail |
| 5 | Gravar `sendsInDailyWindow: 20` com a janela por hora vencida; repetir | nenhum e-mail |
| 6 | Conta não confirmada, `POST /auth/email-verification/send` com Bearer, 2 vezes | `200`, depois `429 AUTH_EMAIL_VERIFICATION_SEND_LIMIT` e `Retry-After` perto de 60 |
| 7 | Mesmo pedido sem token | `401 AUTH_INVALID_TOKEN` |
| 8 | Servidor falso respondendo 500; reenviar, restaurar e reenviar | `503 EMAIL_SEND_FAILED`, depois `200` sem esperar |
| 9 | Excluir uma conta em `POST /account/deletion` e outra em `DELETE /users/[id]` | nenhum `authEmailSend/<uid>_*` das duas |
