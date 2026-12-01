# Revisão: pendências do código de confirmação do e-mail

Escopo: o diff da feature `email-code-followups` (rota `DELETE /users/[id]`, cinco testes da `api`, hook
`useEmailVerificationCode` e teste novo na `app`, registro 4 de `docs/ROPA.md`). As mudanças em
`specs/BACKLOG.md` e `specs/reference/AUDIT.md` são da auditoria do backlog e entram num commit próprio,
sem revisão de conteúdo aqui. Os planos de `app-shell-nav-and-focus`, `docs-and-manifest-hygiene` e
`small-runtime-fixes-2` ficam para as rodadas dessas features.

## Branch

- Antes: `guilhermebittelbrunn/chore-cycle-pending-backlog`, fora do padrão, sem upstream e sem commit à
  frente de `origin/main`.
- Criada `fix/cycle-backlog-2026-12-01` a partir do HEAD atual (`e0932a1`) com `git switch -c`, levando o
  working tree inteiro. A branch antiga continua existindo, sem commit próprio.
- Sem prefixo de projeto porque a rodada leva mais de um app (`api`, `app`, `web`) e pacotes; a regra de
  `.claude/rules/git-commits.md` manda omitir o `project` nesse caso, e as rodadas anteriores do `/cycle`
  seguiram o mesmo formato (`feat/cycle-backlog-2026-11-30`). O tipo é `fix` porque as quatro tarefas
  diretas corrigem pendências.
- Regex do `/review`: `branch OK: fix/cycle-backlog-2026-12-01`.

## Revisão: email-code-followups

### 🔴 Bloqueante

Nenhum.

### 🟡 Atenção

Nenhum.

### 🟢 Sugestão / nit

- `apps/api/app/(routes)/users/[id]/route.ts:241-247`: se o `purgeByUid` falhar, o documento de
  `emailVerificationCode` fica órfão. A rota já respondeu `204` e o perfil foi arquivado, então um segundo
  `DELETE` do admin não refaz o purge, e o documento não tem TTL. O risco é baixo (só hashes e contadores) e
  o log `admin-user-delete-code-purge-failed` com `requestId` permite achar o caso. Fica como está; é a
  decisão do plano e o mesmo tratamento da rota `code/confirm/route.ts:96-100`.
- O `DELETE` do admin continua sem apagar `userSecondFactor`, e a confirmação pelo link continua sem apagar
  o documento do código. Os dois já estão registrados no handoff como achados para o backlog e não são
  objeto desta tarefa.

### ✅ OK

- O purge roda depois de `userRepository.delete(id)` e antes de `recordAuditEvent`; nenhuma das recusas
  (404, conta própria, organização com membros, cobrança, Firebase Auth) chega nele, e os testes conferem
  `not.toHaveBeenCalled` em cada uma.
- O log de falha leva só `requestId`, sem a mensagem do erro; o teste confere que `firestore-detail` não
  aparece em nenhuma chamada de `logEvent`.
- O purge usa `profile.reference_id` (o uid do Firebase), que é a chave do documento
  (`emailVerificationCode/{uid}`). No teste, `reference_id: TARGET_UID` (`usersAdminArchiveAccess.test.ts:127`).
- Contrato inalterado: `DELETE` segue `204` sem corpo, nenhum `error.code` novo, `apiErrors` intocado.
- Hook (`useEmailVerificationCode.ts:23-26`, `73-79`): a invalidação nos dois `429` faz sentido porque o
  `GET /auth/email-verification/code` calcula `resendAvailableAt` com o mesmo `evaluateIssue` que recusa o
  envio (`email-verification-code.ts:261-288`), cobrindo o intervalo de 60 s e os dois tetos. O padrão
  repete o `CHALLENGE_ENDING_CODES` do `confirmCodeMutation`.
- Teste do hook: mocks nas bordas (`@/shared/lib/client`, `useAlert`, `@repo/auth/client`) antes do
  `await import`, sem `toBeInTheDocument`, sem `afterEach(cleanup)`; a mensagem do toast é conferida
  contra o `apiErrors` real.
- ROPA conferida contra o código: TTL de 10 min e 60 s em
  `packages/shared/utils/helpers/emailVerificationCode.ts:2-3`; 5 tentativas, 5 envios por hora e 20 por
  dia em `apps/api/(shared)/lib/email-verification-code.ts:15-17`; hash do endereço normalizado
  (`trim().toLowerCase()`, linha 55); campos iguais aos do mapper
  (`email-verification-code.mapper.ts:11-20`); seção "Código de confirmação do cadastro" existe em
  `docs/SECURITY.md:216`; purge na confirmação pelo código (`code/confirm/route.ts:97`), na exclusão pela
  própria pessoa (`account-erasure.ts:245`) e agora no `DELETE` do admin.
- Comentário novo (`SEND_REFUSAL_CODES`) explica o porquê e não cita artefato do fluxo.

### 👁 Verificar no `/test`

1. Depois de `429 EMAIL_VERIFICATION_CODE_RECENTLY_SENT`, o botão da tela `/confirm-email` passa para
   "Reenviar em N" desabilitado sem recarregar. Repro: duas abas na mesma conta não confirmada; enviar na
   aba 2 e depois na aba 1. É a afirmação que sustenta o item C: o teste do hook prova a invalidação, mas
   a ligação com o `ConfirmEmailClient` só aparece no browser.
2. O mesmo para `429 EMAIL_VERIFICATION_CODE_SEND_LIMIT`: rótulo do teto e mensagem de limite. Repro:
   levar `sendsInWindow` a 5 no documento do emulador e enviar.
3. A invalidação não dispara laço de requisições: um único `GET` de status depois de cada `429` (aba de
   rede).
4. Toast e rótulo nos três idiomas, light e dark, 390 px e desktop.
5. Dois cliques rápidos no botão de envio geram uma requisição só (trava por `ref` do `ConfirmEmailClient`,
   não alterada e não medida no develop).
6. `DELETE /users/[id]` pelo admin numa conta que tem documento em `emailVerificationCode` (emulador):
   resposta `204`, documento apagado, evento `USER_DELETE` na trilha.

## Lacunas de teste

- Transição do botão depois do `invalidateQueries` sem teste de componente: continua aberta, coberta pelo
  item 1 acima.
- Purge contra o Firestore real sem teste com emulador: fora de escopo (o `purge` do `BaseRepository` não
  mudou); o item 6 acima mede o caminho uma vez.

## Correções aplicadas

Nenhuma edição de código. A única mudança desta etapa foi a branch.

## Decisões em aberto

Nenhuma.

## Gates estáticos

| comando | resultado |
|---------|-----------|
| `pnpm check` | 1338 arquivos, sem correção nem erro |
| `pnpm turbo run typecheck --filter=api --filter=app` | 2/2 tasks ok (cache) |
| `pnpm --filter @repo/internationalization test` | 7 arquivos / 67 testes ok; sem chave nova |
| varredura de segredo em `docs/features/email-code-followups/` | nada encontrado |

A suíte de testes não foi rodada aqui; os números do handoff (`api` 2587 testes, `app` 1694) ficam para o
`/test` remedir.

## Plano de commits

Ordem: `api` → `app` → docs → specs → artefato da feature. O índice estava vazio no início da revisão.

1. `fix(api): purge email confirmation code when admin deletes a user`
   - `apps/api/app/(routes)/users/[id]/route.ts`
   - `apps/api/__tests__/usersAdminArchiveAccess.test.ts`
   - `apps/api/__tests__/mergedUserPayload.test.ts`
   - `apps/api/__tests__/organizationOwnerExitArchivedMember.test.ts`
   - `apps/api/__tests__/usersAdminAuditTrail.test.ts`
   - `apps/api/__tests__/usersAdminDeleteBilling.test.ts`
2. `fix(app): refresh confirm email status after send limit refusals`
   - `apps/app/app/[locale]/(authenticated)/confirm-email/(hooks)/useEmailVerificationCode.ts`
   - `apps/app/__tests__/useEmailVerificationCode.test.tsx`
   - `apps/app/__tests__/confirmEmailClient.test.tsx` (caso novo do `/test`: botão desabilitado depois dos
     dois `429`, sem recarregar)
3. `docs: declare email confirmation code in ROPA`
   - `docs/ROPA.md`
4. `docs(specs): audit backlog`
   - `specs/BACKLOG.md`
   - `specs/reference/AUDIT.md`
5. `docs(features): email-code-followups`
   - `docs/features/email-code-followups/`

Fora deste plano: `docs/features/app-shell-nav-and-focus/`, `docs/features/docs-and-manifest-hygiene/` e
`docs/features/small-runtime-fixes-2/`.

Título de PR sugerido: `fix: cycle backlog 2026-12-01`.

### Commits realizados

(preenchido pelo orquestrador)
