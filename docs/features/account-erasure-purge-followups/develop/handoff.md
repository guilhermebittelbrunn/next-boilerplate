# Handoff do develop: pendências de expurgo na exclusão e na confirmação do e-mail

Implementei o plano sem desvio. As decisões das "Perguntas em aberto" foram seguidas como estavam; nenhuma estava
errada diante do código.

## Blueprint → arquivos

| item | arquivos |
|------|----------|
| A. `DELETE /users/[id]` apaga `userSecondFactor/{uid}` | `apps/api/app/(routes)/users/[id]/route.ts` (import + `userSecondFactorRepository.purgeByUid` logo depois do purge do código e antes de `recordAuditEvent`; falha registra `[auth] admin-user-delete-second-factor-purge-failed` com `requestId` e a resposta segue `204`) |
| A. testes | `apps/api/__tests__/usersAdminArchiveAccess.test.ts` (mock que grava `purge-second-factor` em `calls`, 3 casos novos, asserção `not.toHaveBeenCalled()` nas 6 recusas que já conferiam `purgeCodeMock`); mock simples do repositório em `mergedUserPayload.test.ts`, `usersAdminAuditTrail.test.ts`, `organizationOwnerExitArchivedMember.test.ts` e `usersAdminDeleteBilling.test.ts` |
| B. confirmação pelo link apaga `emailVerificationCode/{uid}` | `apps/api/app/(routes)/auth/email-verification/confirm/route.ts` (import + purge com `applied.localId` depois de `recordEmailVerified`; falha registra `[auth] verification-code-purge-failed` com `requestId` e a resposta segue `200 { data: { confirmed: true } }`) |
| B. testes | `apps/api/__tests__/authEmailVerification.test.ts` (mock do repositório com `purgeCodeMock` no `vi.hoisted`, `mockResolvedValue` no `beforeEach`, `describe` novo com 5 casos) |
| ROPA | `docs/ROPA.md`, registro 1 (dados, compartilhamento, medidas, armazenamento, finalidade, observações) e registro 4 (armazenamento e observações) |

Nas quatro asserções de ordem que já existiam em `usersAdminArchiveAccess.test.ts` (`expect(calls).toEqual([...])`),
acrescentei `"purge-second-factor"` no fim. Isso deixa a asserção mais estrita, não mais frouxa: agora ela também prova
que o segundo fator é apagado depois do código.

## Contrato

Nenhum DTO nem action do SDK mudou. As respostas das duas rotas são as mesmas de antes. Sem consumidor novo.

## Códigos de erro novos

Nenhum. Só dois eventos de log no canal `auth`: um novo (`admin-user-delete-second-factor-purge-failed`) e um
reaproveitado (`verification-code-purge-failed`, o mesmo da confirmação pelo código). Nenhum dos dois carrega uid,
e-mail ou a mensagem do erro.

## Desvios

Nenhum.

## Decisões em aberto

Nenhuma nova. As cinco do plano continuam valendo, e a hipótese legal do segundo fator segue marcada `[FORK]` na ROPA.

## Validação

| gate | comando | resultado |
|------|---------|-----------|
| testes afetados | `pnpm exec vitest run` nos 6 arquivos (em `apps/api`) | 6 arquivos, 108 testes, todos passaram |
| testes falham sem a mudança | rotas revertidas para `HEAD` com `git show`, mesmos testes de `authEmailVerification` e `usersAdminArchiveAccess` | 10 falharam e 41 passaram; rotas restauradas depois (`git diff --stat` confirmou as 26 linhas de volta) |
| suíte da api | `pnpm --filter api test` | 167 arquivos, 2595 testes, todos passaram |
| typecheck | `pnpm --filter api typecheck` | exit 0 |
| lint | `pnpm check` | 1342 arquivos, "No fixes applied" |
| i18n | não se aplica | sem chave nova |

O `test:emulator` não rodou. Nenhum teste novo depende de emulador.

## A verificar no `/test`

- O documento `userSecondFactor/<uid>` some de fato no Firestore quando o admin arquiva a conta. Repro no emulador:
  ligar o segundo fator de uma conta comum (com `AUTH_SECOND_FACTOR_KEY`), arquivar pelo admin e consultar a coleção.
  O teste unitário só prova a chamada a `purgeByUid` com o uid certo.
- O documento `emailVerificationCode/<uid>` some depois da confirmação pelo link. Repro: pedir o código de confirmação,
  confirmar pelo link do e-mail e consultar a coleção.
- O texto novo da ROPA (registros 1 e 4) bate com o código. Conferi os campos contra
  `user-second-factor.mapper.ts` e `startSetup`/`enable`/`disable` do repositório lendo o arquivo, sem medição em
  runtime.

## Lacunas de teste conhecidas

- Não há teste contra o emulador para os dois purges. O plano considera opcional, porque `purge` é um `doc(id).delete()`
  sem lógica própria.
- A configuração pendente do segundo fator que nunca é concluída continua sem expurgo próprio. Está fora do escopo e a
  ROPA descreve esse comportamento.
