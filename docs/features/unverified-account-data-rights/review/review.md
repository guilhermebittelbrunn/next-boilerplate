# Revisão: exportar e excluir a conta sem ter confirmado o e-mail

## Branch

- Nome: `feat/unverified-account-data-rights`, criada com `git switch -c` a partir de
  `guilhermebittelbrunn/chore-cycle-backlog-2026` (sem commit próprio além de `origin/main` `cd94753`, sem upstream).
  O working tree veio junto, sem perda.
- A branch anterior não passava no regex do repo (prefixo de usuário, `chore-cycle-...` fora do formato). Não foi
  renomeada, conforme a instrução do `/cycle`; ela continua existindo localmente e pode ser apagada.
- O diff toca `apps/api`, `apps/app` e `packages/internationalization`, então o `project` é omitido.
- Regex de validação: `branch OK: feat/unverified-account-data-rights`.

## Revisão: `apps/api` (guard e rotas de conta), `apps/app` (`/confirm-email`), i18n

### 🔴 Bloqueante

Nenhum.

### 🟡 Atenção

Nenhum.

### 🟢 Sugestão / nit

- `apps/api/app/(routes)/account/deletion/route.ts:88-94`: com o envio de e-mail desligado, `requiresEmailCodeVerification`
  devolve `false` e a conta com `emailVerified: false` ainda varre os convites do endereço. É o comportamento anterior à
  feature (sem provedor de e-mail ninguém confirma nada) e fica fora do corte. Registrado só para quem for mexer em
  convites depois.
- `apps/api/__tests__/commonPanelEmailVerification.test.ts`: o bloco novo não tem o caso "admin personificando faz GET
  pelo guard novo". A recusa da exportação sob personificação fica no handler (`export/route.ts:12-17`) e já tem teste
  de rota; o guard em si não muda nada nesse caminho. Sem ação.

### ✅ OK

- Guard `requireAccountDataRightsApi` (`apps/api/app/(guards)/common-panel.ts:222-228`): reaproveita `guardSubject` com
  `acceptsCommonSubject`, o mesmo predicado do `requireCommonPanelApi`. A única diferença é `requireConfirmedEmail: false`,
  que desliga só o `if` de `common-panel.ts:93-109`. Continuam valendo: token válido (401 `AUTH_INVALID_TOKEN`, linha 122),
  perfil do ator (403, linha 133), `resolveAuthRequestContext`, recusa de escrita sob personificação
  (`assertReadOnlyWhileImpersonating`, linha 149), sujeito só `COMMON` (admin na própria conta recebe
  `COMMON_PANEL_FORBIDDEN`), registro de atividade e de sessão de personificação.
- O padrão `DEFAULT_GUARD_OPTIONS = { requireConfirmedEmail: true }` (linha 61) mantém `requireCommonPanelApi` e
  `requireOwnAccountApi` idênticos ao que eram.
- `git grep requireAccountDataRightsApi`: só `account/export/route.ts:9`, `account/deletion/route.ts:21` e o teste do guard.
  Nenhuma outra rota passou a usar o guard novo.
- Exclusão continua exigindo a senha atual: `deletion/route.ts:60-84` (sem provedor de senha →
  `ACCOUNT_DELETION_REAUTH_UNSUPPORTED`; senha errada → `ACCOUNT_CURRENT_PASSWORD_INVALID` antes de qualquer escrita). A
  checagem `subjectProfile.reference_id !== ctx.user.uid` (linha 25) segue antes de tudo.
- `email: null` no erasure (`deletion/route.ts:88-101`): calculado do `UserRecord` fresco do ator, que é o próprio sujeito
  (linha 25 garante). Em `apps/api/(shared)/lib/account-erasure.ts:149-153`, `email` nulo pula
  `organizationInvitationRepository.purgeByEmail`, e esse é o único uso de `input.email` no erasure (linha 229). O vetor de
  apagar convites endereçados a um e-mail que a conta nunca provou ser dela fica fechado. Convites de organizações que a
  própria conta possui continuam sendo apagados por `purgeByOrganization`, que não depende do e-mail.
- Exportação para conta não confirmada não lê nada por e-mail: `account-export.ts:145-171` busca tudo por `profile.id` ou
  `reference_id`. Não há leitura de convite de terceiro pelo endereço.
- As duas rotas seguem no limite estrito de taxa (`apps/api/proxy.ts:96-97`).
- A página só renderiza a seção quando `sessionUser.emailVerificationRequired` (`confirm-email/page.tsx:55`), o mesmo
  `requiresEmailCodeVerification` que o guard antigo usa (via `user.mapper.ts:94`). UI e API concordam sobre quem está na
  tela.
- `ConfirmEmailDataRights` usa primitivos do design system (`Collapsible`, `Button`, `Card`), texto só do dicionário,
  `AccountPrivacyPanel` reaproveitado sem cópia. O `AuthRequestPanelProvider` está em `[locale]/clientLayout.tsx:25`,
  então `useAuthRequestPanel` funciona fora do grupo `(common)`. O comentário do componente explica uma restrição externa
  (`GET /account` recusa a conta não confirmada), dentro de `.claude/rules/code-comments.md`.
- i18n: `emailVerification.code.dataRights.{toggle,description}` nos três idiomas; nenhum `error.code` novo.
- SDK sem mudança de contrato.

### 👁 Verificar no `/test`

Pré-condição comum: `RESEND_FROM` e `RESEND_TOKEN` preenchidos, conta nova com senha que não confirmou o código.

1. Maior risco. Exclusão real da conta não confirmada não apaga convite de terceiro. Repro: com uma conta A confirmada,
   convidar o e-mail da conta B (não confirmada) para a organização de A; excluir B em `/confirm-email` com a senha certa;
   conferir no Firestore (emulador ou console) que o documento do convite continua em `organizationInvitations`. O teste
   de rota só confere o argumento `email: null`, com `runAccountErasure` mockado.
2. Exclusão de ponta a ponta: senha errada → toast traduzido e foco no campo; senha certa → toast de conta excluída,
   sessão encerrada, volta ao login, e novo login com a mesma senha falha.
3. Exportar em `/confirm-email` baixa o JSON pela API real (a mutation está mockada no teste de componente): toast de
   sucesso e a pessoa continua na tela.
4. Controle de que o guard antigo não afrouxou: a mesma conta recebe `403 AUTH_EMAIL_VERIFICATION_REQUIRED` em
   `GET /account` e em outra rota do painel comum (repro: `curl -i http://localhost:3002/account` com o bearer da sessão).
5. Layout: seção fechada abaixo do cartão do código e acima de "Sair e usar outro e-mail"; aberta, o vermelho da exclusão
   fica só ali dentro e o `Card` não estoura a largura da coluna. Light, dark e 375 px, nos três idiomas.

## Correções aplicadas

Nenhuma. Não encontrei defeito confirmável lendo o código.

## Raio de impacto

- `requireCommonPanelApi` e `requireOwnAccountApi`: assinatura e comportamento iguais (opção com padrão `true`).
- `GET /account/export` e `POST /account/deletion`: passam a aceitar a conta comum não confirmada com o envio de e-mail
  ligado. Consumidores no app: `useAccountDataRights` (página `/account` e agora `/confirm-email`).
- `ConfirmEmailClient`: prop nova opcional `dataRights`; o único chamador é `confirm-email/page.tsx`.
- `packages/sdk` e `packages/design-system`: sem mudança.

## Lacunas de teste

- Página server (`page.tsx`) com o componente real não é renderizada em teste: continua aberta. O encaixe está coberto
  pela prop no `ConfirmEmailClient` e pelo componente isolado; o item 5 acima mede o resto.
- Diálogo de exclusão dentro da seção aberta com `account={undefined}`: continua aberta no nível de componente. Por
  leitura, `lacksPasswordProvider(undefined)` cai no ramo da senha, o mesmo coberto por `accountPrivacyPanel.test.tsx`.
  O item 2 acima mede de ponta a ponta.
- Convite de terceiro preservado depois da exclusão: aberta (só o argumento é testado). Item 1 acima.

## Decisões em aberto

Nenhuma nova. A pergunta 4 do plano (conta não confirmada sem senha recebe `ACCOUNT_DELETION_REAUTH_UNSUPPORTED` por
toast) segue como adotada. Na prática esse caso quase não existe: conta Google ou por link de e-mail já chega confirmada.

## Gates estáticos

| comando | resultado |
|---------|-----------|
| `pnpm check` | `Checked 1335 files`, sem erro |
| `pnpm turbo run typecheck --filter=api --filter=app --filter=@repo/internationalization` | 3 de 3 ok (cache) |
| `pnpm --filter @repo/internationalization test` | 7 arquivos, 67 testes passam |

Suíte de testes não rodada aqui (é do `/test`). O handoff registra `api` 2574 e `app` 1687 testes passando.

## Varredura de segredo

`docs/features/unverified-account-data-rights/` (`STATE.md`, `analyze/plan.md`, `develop/handoff.md`, este arquivo):
nenhuma senha, token, chave ou e-mail real. Os testes usam `qa@example.com` e `re_placeholder`, valores fictícios.

## Plano de commits

Índice vazio antes de começar (`git diff --cached --stat` sem saída).

1. `feat(api): let unconfirmed accounts export and delete their data`
   - `apps/api/app/(guards)/common-panel.ts`
   - `apps/api/app/(routes)/account/export/route.ts`
   - `apps/api/app/(routes)/account/deletion/route.ts`
   - `apps/api/__tests__/commonPanelEmailVerification.test.ts`
   - `apps/api/__tests__/accountExportRoute.test.ts`
   - `apps/api/__tests__/accountDeletionRoute.test.ts`
2. `feat(app): offer data export and account deletion on the confirm email screen`
   - `apps/app/app/[locale]/(authenticated)/confirm-email/(components)/ConfirmEmailClient.tsx`
   - `apps/app/app/[locale]/(authenticated)/confirm-email/(components)/ConfirmEmailDataRights.tsx`
   - `apps/app/app/[locale]/(authenticated)/confirm-email/page.tsx`
   - `apps/app/__tests__/confirmEmailClient.test.tsx`
   - `apps/app/__tests__/confirmEmailDataRights.test.tsx`
3. `feat(internationalization): add data rights copy to the confirm email screen`
   - `packages/internationalization/translations/apps/app/pages/emailVerification/index.ts`
4. `docs(specs): sync backlog after PR #85`
   - `specs/BACKLOG.md`
   - `specs/reference/AUDIT.md`
   - `specs/features/firebase-rules-deploy-ci.md`
   - `specs/features/firestore-data-migrations.md`
   - `specs/features/list-column-sorting.md`
   - `docs/features/organization-event-notifications/spec.md`
   - `docs/features/undo-delete/spec.md`
   - `docs/features/unsaved-changes-guard/spec.md`
   - `docs/features/account-activity-history/spec.md`
   - `docs/features/core-versioning-fork-updates/spec.md`
5. `docs(features): unverified-account-data-rights`
   - `docs/features/unverified-account-data-rights/` (`STATE.md`, `analyze/plan.md`, `develop/handoff.md`,
     `review/review.md`, e os artefatos do `/test` quando existirem)

O commit 2 só passa no typecheck do app depois do 3, porque o componente lê `dataRights` do dicionário. A ordem acima é a
da regra do repo (i18n por último); o estado da branch fica consistente no fim da sequência.

Título de PR sugerido: `feat: let unconfirmed accounts export and delete their data`.

Commits realizados: _(preenchido pelo orquestrador)_
