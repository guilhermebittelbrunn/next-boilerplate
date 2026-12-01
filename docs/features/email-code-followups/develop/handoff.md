# Handoff do develop: pendências do código de confirmação do e-mail

Os três itens do plano estão no working tree, sem commit. Não houve mudança no SDK, em `packages/*` nem nas
traduções.

## Blueprint → arquivos

| item | arquivos |
|------|----------|
| A. purge no `DELETE /users/[id]` | `apps/api/app/(routes)/users/[id]/route.ts` |
| A. testes | `apps/api/__tests__/usersAdminArchiveAccess.test.ts` (mock com ordem em `calls`, 2 casos novos, `not.toHaveBeenCalled` nas 6 recusas); mock mínimo do repositório em `mergedUserPayload.test.ts`, `organizationOwnerExitArchivedMember.test.ts`, `usersAdminAuditTrail.test.ts` e `usersAdminDeleteBilling.test.ts` |
| B. ROPA | `docs/ROPA.md`, registro 4 (células de dados pessoais, compartilhamento, medidas, período, finalidade e observações) |
| C. invalidação no `onError` do envio | `apps/app/app/[locale]/(authenticated)/confirm-email/(hooks)/useEmailVerificationCode.ts` (conjunto `SEND_REFUSAL_CODES`) |
| C. teste | `apps/app/__tests__/useEmailVerificationCode.test.tsx` (novo, 4 casos) |

O purge entra depois de `userRepository.delete(id)` e antes de `recordAuditEvent`. Se rejeitar, a rota loga
`auth` / `admin-user-delete-code-purge-failed` só com `requestId` e segue para a trilha e o `204`.

## Contrato

Nenhum DTO ou action mudou. O `DELETE /users/[id]` continua `204` sem corpo, e os erros do envio do código
são os mesmos.

## Códigos de erro novos

Nenhum. `apiErrors` não mudou.

## Desvios do plano

- O helper `refusal` do teste do hook monta um `AxiosError` real, no molde de `apiError` em
  `confirmEmailClient.test.tsx`. O objeto cru do blueprint não passa pelo `FormattedError`: o toast saía com
  o fallback "Um erro inesperado aconteceu" e a asserção da mensagem traduzida falhava. Com o `AxiosError`, o
  teste confere o texto exato de `apiErrors` para cada código.
- O teste do hook ganhou um quarto caso, erro de rede sem `error.code`, que mostra o toast e não invalida o
  status. O critério "Outros erros do envio não refazem o status" cita o erro de rede, e o blueprint só
  cobria `EMAIL_SEND_FAILED`.
- No `usersAdminArchiveAccess.test.ts`, o caso "archives on the retry" também passou a esperar `purge-code`
  no fim da ordem. O plano listava só os dois casos de caminho feliz, mas esse caso confere a ordem completa.
- A célula de medidas de segurança da ROPA aponta para a seção "Código de confirmação do cadastro" de
  `docs/SECURITY.md` pelo nome, sem número de linha.

Nenhuma decisão do plano estava errada.

## Decisões em aberto

Nenhuma nova. As cinco decisões da rodada autônoma (seção "Perguntas em aberto" do plano) foram seguidas como
estão. O segundo fator no `DELETE` do admin, a confirmação pelo link que não apaga o documento do código e a
ROPA sem `userSecondFactor` continuam como achados para o backlog.

## Validação

| comando | resultado |
|---------|-----------|
| `npx vitest run` nos 5 arquivos da `api` antes do mock nos 4 vizinhos | 4 arquivos falham com `No "getFirestoreAdmin" export is defined on the "@repo/auth/server" mock`, o que confirma a premissa do plano |
| mesmos 5 arquivos depois dos mocks | 5 arquivos, 73 testes passando |
| `npx vitest run __tests__/useEmailVerificationCode.test.tsx` antes da mudança no hook | 2 falhas (os dois `429`), 2 passando |
| mesmo arquivo depois da mudança, junto de `confirmEmailClient.test.tsx` | 2 arquivos, 23 testes passando |
| `pnpm turbo run typecheck test --filter=api --filter=app` | 14 tasks ok; `api` 167 arquivos / 2587 testes; `app` 187 arquivos / 1694 testes |
| `pnpm --filter api typecheck` e `pnpm --filter app typecheck` | sem erro |
| `pnpm check` | 1338 arquivos, sem correção nem erro |
| `pnpm --filter @repo/internationalization test` (pela dependência do turbo) | 7 arquivos / 67 testes; sem chave nova |
| `grep -c emailVerificationCode docs/ROPA.md` | 3 (era 0) |

Os fatos da ROPA foram conferidos no código: TTL de 10 minutos e 60 s de intervalo em
`packages/shared/utils/helpers/emailVerificationCode.ts:2-3`; 5 tentativas, 5 envios por hora e 20 por dia em
`apps/api/(shared)/lib/email-verification-code.ts:15-17`; `purgeByUid` chamado em `code/confirm/route.ts:97`,
`account-erasure.ts:245` e agora em `users/[id]/route.ts`; `grep -c emailVerificationCode` na rota de
confirmação pelo link dá 0.

Não subi nenhum app nem browser: a única mudança com superfície de runtime é o hook, e o teste dele cobre o
comportamento no nível do React Query.

## A verificar no `/test`

- O botão da tela `/confirm-email` passa para "Reenviar em N" desabilitado depois de um
  `429 EMAIL_VERIFICATION_CODE_RECENTLY_SENT`, sem recarregar. Repro: duas abas na mesma conta não confirmada,
  enviar na aba 2, depois enviar na aba 1.
- O mesmo para `429 EMAIL_VERIFICATION_CODE_SEND_LIMIT`: rótulo do teto e mensagem de limite. Repro: levar
  `sendsInWindow` a 5 no documento do emulador e enviar.
- Toast e rótulo nos três idiomas, light e dark, 390 px e desktop.
- Dois cliques no mesmo quadro geram uma requisição só (a trava por `ref` do `ConfirmEmailClient` não mudou;
  não medi).
- A ROPA, lida contra o código.

## Lacunas de teste conhecidas

- Nenhum teste de componente confere a transição do botão depois do `invalidateQueries`. O teste do hook
  prova a invalidação; o `ConfirmEmailClient` já reage a `status.resendAvailableAt` em testes existentes, mas
  a ligação entre os dois só aparece no browser.
- O purge contra o Firestore real não tem teste com emulador. O `purge` do `BaseRepository` não é objeto
  desta tarefa.
