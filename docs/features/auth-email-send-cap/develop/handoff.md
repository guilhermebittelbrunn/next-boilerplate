# Handoff: teto de e-mails de acesso por conta

Redefinição de senha, link de acesso e reenvio da verificação agora contam envios por conta e por tipo: 60 s entre
envios, 5 por hora e 20 em 24 horas. Sem mudança no SDK, em tela, em env ou em índice.

Caminhos sem prefixo partem de `apps/api/`.

## Blueprint e arquivos

| Item do plano | Arquivos |
|---|---|
| 6.1 janelas de envio | `(shared)/lib/send-limits.ts` (novo) |
| 6.2 código de confirmação | `(shared)/lib/email-verification-code.ts` passa a chamar `evaluateSend` |
| 6.3 mapper | `(shared)/mappers/auth-email-send.mapper.ts` (novo) |
| 6.4 repositório | `(shared)/repositories/auth-email-send.repository.ts` (novo) |
| 6.5 busca e geração do link | `(shared)/lib/auth-action-links.ts`: `findAuthActionAccount` e `mintAuthActionLink` substituem `buildAuthActionLink` |
| 6.6 envio comum | `(shared)/lib/auth-action-email.ts` (novo) |
| 6.7 rotas | `app/(routes)/auth/password/reset-request/route.ts`, `auth/sign-in/email-link/request/route.ts`, `auth/email-verification/send/route.ts` |
| 6.8 resposta 429 | `(shared)/lib/too-many-requests.ts` (novo), `auth/email-verification/code/route.ts` |
| 6.9 exclusão | `(shared)/lib/account-erasure.ts` (passo `authAccount`), `app/(routes)/users/[id]/route.ts` |
| i18n | `packages/internationalization/translations/packages/shared/utils.ts` |
| 7 documentação | `docs/ROPA.md`, `docs/SECURITY.md`, `docs/PRE-PRODUCTION.md` |

Testes novos: `__tests__/sendLimits.test.ts`, `authEmailSendMapper.test.ts`, `authActionEmail.test.ts`,
`authEmailSend.emulator.test.ts`. Ajustados: `authActionLinks`, `authPasswordReset`, `authEmailLinkSignInRoute`,
`authEmailVerification`, `accountErasure`, `usersAdminArchiveAccess`, `usersAdminAuditTrail`,
`usersAdminDeleteBilling`, `mergedUserPayload`, `organizationOwnerExitArchivedMember`, `organizationRecordsAccount`.
`emailVerificationCode.test.ts` não mudou.

## Contrato

`packages/sdk` não mudou. `POST /auth/email-verification/send` ganha a resposta `429
AUTH_EMAIL_VERIFICATION_SEND_LIMIT` com `Retry-After`. O código está em `apiErrors` nos 3 idiomas. As duas rotas
públicas respondem como antes.

Coleção nova `authEmailSend/<uid>_<tipo>`, criada no primeiro envio. Não tem campo de validade, então o
`firestoreRetention.test.ts` não pede política nem exceção para ela.

## Desvios em relação ao plano

- Com a `main` mergeada, três testes que não estavam no plano passaram a carregar o repositório novo pela exclusão de
  conta (`mergedUserPayload`, `organizationOwnerExitArchivedMember`, `organizationRecordsAccount`) e ganharam o mock.
- `releaseIntervalQuietly` virou um `.catch` dentro de `sendAuthActionEmail`, sem função própria.
- `authActionLinks.test.ts` mantém as asserções antigas por meio de um helper local que encadeia a busca e a geração.
- O item de medir a validade dos links no `PRE-PRODUCTION.md` ficou no fim da seção 8, para não cortar o texto sobre
  a chave do Arcjet.

## Atalhos deliberados

- `instantOrNull` e `countOf` estão copiados no mapper novo, como nos outros mappers. Centralizar quando alguém for
  mexer em todos.
- `purgeByUid` apaga os três ids conhecidos, sem consulta. Um tipo novo precisa entrar em `AUTH_EMAIL_KINDS`.
- Os limites são constantes no repositório, iguais para os três tipos. Um fork que queira teto diferente por tipo troca
  a constante por um mapa.

## Skills de design

Nenhuma rodou: o diff não toca tela. `hallmark` pelo mesmo motivo. O texto novo é uma mensagem de erro em
`apiErrors`.

## Decisões tomadas sem perguntar

As D1 a D11 do plano foram seguidas. Novas nesta etapa, nenhuma de produto:

| # | Decisão | Regra |
|---|---|---|
| E1 | O comentário do reenvio perdeu a afirmação de que o provedor limita a geração por projeto, que não tinha fonte | `spec` (plano 6.7) |
| E2 | Rodar os testes de emulador deste diff contra o emulador do Firestore que já estava de pé na porta 8080, de outra sessão, com ids aleatórios e limpeza no fim | `least_impact` |

## Pendências

- Infra: medir num projeto Firebase real a validade dos links de redefinição e de acesso e se um pedido novo invalida
  os anteriores (anotado no `PRE-PRODUCTION.md`, seção 8).
- Infra: a cota do Firebase para links gerados pelo Admin SDK continua não confirmada (plano, seção 4).
- Produto, para revisar: D8 (teto diário também na redefinição) e D9 (link enviado a conta excluída pelo admin).
- Fora do escopo e ainda abertos: os três achados da seção 14 do plano.

## Validação

| Comando | Resultado |
|---|---|
| `pnpm --filter api typecheck` | sem erro |
| `pnpm check` | 1970 arquivos, sem erro |
| `pnpm --filter api test` | 248 arquivos, 3511 testes, todos passando |
| `pnpm --filter @repo/internationalization test` | 13 arquivos, 108 testes, todos passando |
| `pnpm --filter api exec vitest run firestoreRetention` | 11 testes, depois da edição da `ROPA.md` |
| `NODE_ENV=test pnpm exec vitest run --config vitest.emulator.config.mts authEmailSend emailVerificationCode` | 2 arquivos, 9 testes, todos passando |

O `pnpm test:emulator` completo não rodou: a porta 8080 já tinha um emulador do Firestore de outra sessão e a 9199
não tinha o de Storage, combinação que o script recusa.

O que o teste de emulador mediu: de dez reservas simultâneas, uma passa e nove recebem `recently-sent`; com 4 envios
na hora, duas simultâneas param em 5; os tipos contam separados; a liberação só age com o instante da própria reserva;
`purgeByUid` apaga os três documentos de uma conta e nenhum de outra.

## A verificar no `/test`

Nada foi exercitado por HTTP nesta etapa. Com emuladores, a API de pé, `RESEND_FROM` e `RESEND_TOKEN` fictícios e
`RESEND_BASE_URL` apontando para um servidor local que imite a Resend:

1. Dez `POST /auth/password/reset-request` seguidos, sem `ARCJET_KEY`: dez respostas iguais, um e-mail, nove linhas
   `[auth-action-link] capped`.
2. O mesmo endereço em `/auth/sign-in/email-link/request`, com a flag ligada: um e-mail, apesar do passo 1.
3. Endereço sem conta: mesma resposta e nenhum documento em `authEmailSend`.
4. Teto por hora e diário, gravando no emulador um documento com 5 e com 20 envios.
5. Conta não confirmada em `/auth/email-verification/send`, duas vezes: `200` e `429` com `Retry-After` de até 60.
6. Servidor falso respondendo erro: o pedido seguinte passa sem esperar os 60 s e a contagem por hora sobe.
7. Excluir uma conta pela pessoa e outra pelo admin: nenhum documento com o uid.

Validade real dos links, efeito de um pedido novo sobre os anteriores e cota do Firebase não dá para observar
localmente.
