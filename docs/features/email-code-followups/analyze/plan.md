# Plano: pendências do código de confirmação do e-mail

Tarefa direta, sem spec. Junta os itens 1, 2 e 3 da fila autônoma montada em 2026-12-01 sobre `e0932a1`
(`specs/reference/AUDIT.md`, seção "A fila para uma rodada autônoma", linhas 900 a 902), todos sobre o
documento `emailVerificationCode/{uid}` que a PR #87 ampliou:

| item | slug da fila | o que muda |
|------|--------------|------------|
| A | `admin-delete-purges-email-code` | o `DELETE /users/[id]` do admin apaga o documento do código |
| B | `ropa-email-verification-code` | a ROPA passa a declarar a coleção e o e-mail do código |
| C | `confirm-email-limit-refresh` | o envio recusado por limite atualiza o estado do botão na tela de confirmação |

A ordem importa entre A e B: a ROPA só pode dizer que o documento some na exclusão pelos dois caminhos
depois que o caminho do admin apagar o documento. C é independente.

## Etapa 1: análise

### 1. Contexto, objetivo e corte

**A.** A exclusão pela própria pessoa apaga o documento do código no passo `authAccount`
(`apps/api/(shared)/lib/account-erasure.ts:245`). O `DELETE` do admin (`apps/api/app/(routes)/users/[id]/route.ts:185-252`)
cancela a assinatura, desativa a conta e revoga as sessões (`revokeAccountAccess`, `:226`), arquiva o perfil
(`userRepository.delete`, `:238`) e grava a trilha (`:240`), mas não toca em `emailVerificationCode/{uid}`. Uma conta
arquivada pelo admin fica com o hash SHA-256 do endereço (sem salt, `email-verification-code.ts:55-56`), o hash do
código, o salt e os contadores, sem prazo para sumir. O repositório já tem o método (`purgeByUid`,
`email-verification-code.repository.ts:180-182`). O objetivo é chamá-lo no `DELETE` do admin.

**B.** `grep -c emailVerificationCode docs/ROPA.md` dá 0. O registro 4, "E-mail transacional"
(`docs/ROPA.md:85-97`), lista os links de ação do Firebase e não cita o e-mail com o código de 6 dígitos nem a rota
`auth/email-verification/code`. O objetivo é declarar a coleção, os campos reais do mapper, a retenção e o e-mail do
código.

**C.** No `useEmailVerificationCodeMutations`, o `onError` do envio só mostra o toast
(`apps/app/app/[locale]/(authenticated)/confirm-email/(hooks)/useEmailVerificationCode.ts:67-68`). O do confirmar já
invalida o status nos códigos que encerram o desafio (`:91-93`). Com o teto atingido em outra aba, a tela recebe
`429 EMAIL_VERIFICATION_CODE_SEND_LIMIT`, mostra a mensagem neutra (que desde a PR #87 não traz prazo) e deixa o
botão habilitado. O relato está no "Follow-up" de `docs/features/email-code-daily-cap/test/report.md:126-132`. O
objetivo é invalidar `queryKeys.emailVerification.codeStatus()` nos dois `429` do envio, para o `GET` devolver o
`resendAvailableAt` e o botão passar à contagem sem recarregar.

**Corte de MVP:** as três mudanças acima, cada uma com o teste mais barato que a prova. Nada além.

**Fora de escopo** (registrado como achado, não implementado):

- O `DELETE` do admin também não apaga o segundo fator (`userSecondFactorRepository.purgeByUid`, que a exclusão
  própria chama em `account-erasure.ts:246`). O arquivamento do admin desativa a conta sem apagá-la, e apagar o
  segundo fator mudaria o que acontece se a conta voltar. É decisão de produto, não pendência desta tarefa.
- A confirmação pelo link (`auth/email-verification/confirm/route.ts`) não apaga o documento do código. A ROPA vai
  descrever esse comportamento como ele é.
- A ROPA não tem linha para o segundo fator (`userSecondFactor`). Mesmo tipo de lacuna, outra coleção.

### 1.1 Fontes

`specs/reference/AUDIT.md:858-860` e `:900-902` (fila), `:3272` e `:3295` (achados da PR #87),
`docs/features/email-code-daily-cap/test/report.md:126-132`. Nenhuma referência externa nem card.

### 1.2 Apps, área e modo de produto

- A: `apps/api`, área admin (`requireAdminApi`). Vale nos dois modos de produto.
- B: só `docs/ROPA.md`.
- C: `apps/app`, tela `/confirm-email` (fora dos grupos `(common)`/`(admin)`, sob `(authenticated)`). Existe só com a
  Resend configurada. Vale nos dois modos.

Sem mudança em `packages/*`, no SDK ou nas traduções.

### 2. Dados (Firestore)

Nenhum campo novo. A coleção `emailVerificationCode`, um documento por uid, tem os campos de
`apps/api/(shared)/mappers/email-verification-code.mapper.ts:9-24`: `addressHash`, `codeHash`, `codeSalt`,
`expiresAt`, `failedAttempts`, `lastSentAt`, `sendWindowStartedAt`, `sendsInWindow`, `dailyWindowStartedAt`,
`sendsInDailyWindow`, `createdAt`, `updatedAt` (e `deletedAt`, que o mapper lê mas o repositório nunca grava: o
documento é apagado de vez, `email-verification-code.repository.ts:46-50`). `purgeByUid` apaga o documento pelo id;
com o documento ausente o `purge` do `BaseRepository` não falha. Sem índice, sem consulta nova.

### 3. Contrato `@repo/sdk`

N/A. O `DELETE /users/[id]` continua respondendo `204` sem corpo, e os erros do envio do código não mudam.

### 4. API (item A)

- Rota: `DELETE /users/[id]`, guard `requireAdminApi` sem mudança.
- Onde entra: depois de `userRepository.delete(id)` e antes de `recordAuditEvent`. Fica depois das recusas
  (`USERS_NOT_FOUND`, `USERS_SELF_LOCKOUT_FORBIDDEN`, `USERS_DELETE_ORGANIZATION_HAS_MEMBERS`,
  `USERS_DELETE_BILLING_FAILED`, `USERS_DELETE_AUTH_FAILED`), então uma recusa deixa o documento intacto.
- Falha do purge: não muda a resposta. Segue `204`, a trilha é gravada e um log `auth` /
  `admin-user-delete-code-purge-failed` registra só o `requestId`. É o mesmo tratamento da confirmação
  (`code/confirm/route.ts:96-99`). Motivo: quando o purge roda, a conta já está desativada, as sessões revogadas e o
  perfil arquivado. Responder erro a essa altura faria o admin repetir uma operação já concluída, e a trilha do
  arquivamento deixaria de ser gravada.
- Erros novos: nenhum. `apiErrors` sem mudança.

### 5. Front-end (item C)

- Arquivo: `useEmailVerificationCode.ts`. Um `Set` com `EMAIL_VERIFICATION_CODE_SEND_LIMIT` e
  `EMAIL_VERIFICATION_CODE_RECENTLY_SENT`, no molde de `CHALLENGE_ENDING_CODES` (`:17-20`). O `onError` do envio mostra
  o toast como hoje e, se `apiErrorCodeOf(error)` estiver no conjunto, chama
  `queryClient.invalidateQueries({ queryKey: statusKey })`.
- A decisão é pelo `error.code`, não pelo status HTTP: a API só emite esses dois códigos com `429`
  (`auth/email-verification/code/route.ts:87-96`), e o confirmar já decide assim.
- Efeito na tela: o `GET /auth/email-verification/code` recalcula `resendAvailableAt` por `evaluateIssue`
  (`email-verification-code.ts:276-282`). O `ConfirmEmailClient` passa o botão para a contagem, ou para o rótulo do
  teto por hora ou diário com a mensagem de limite, a partir de `status.resendAvailableAt`
  (`ConfirmEmailClient.tsx:74-75` e `:108-109`). Nenhum componente muda.
- Outros erros (`EMAIL_SEND_FAILED` `503`, rede, `401`) continuam só com o toast.
- i18n: nenhuma chave nova. As mensagens dos dois códigos já existem nos três idiomas
  (`translations/packages/shared/utils.ts:169-171` e equivalentes).

### 6. Autorização e segurança

- A: o guard e a ordem das recusas não mudam. O admin não apaga a própria conta (`:197-199`), então o purge nunca
  atinge o uid de quem age. Personificação: o `requireAdminApi` resolve o admin real; nada muda.
- C: só o cliente. A API continua sendo quem impõe o limite.
- B: a ROPA não pode afirmar o que o código não faz. A retenção descrita tem de bater com os três pontos em que o
  documento some (confirmação por código, exclusão própria, exclusão pelo admin) e com o ponto em que não some
  (confirmação pelo link).

### 7. Testes (Vitest, nível mais barato)

| item | arquivo | nível | o que prova |
|------|---------|-------|-------------|
| A | `apps/api/__tests__/usersAdminArchiveAccess.test.ts` | rota com `vi.mock` do repositório | o purge roda com o uid do alvo, depois do arquivamento (ordem em `calls`); não roda em nenhuma das recusas; rejeitado, a resposta segue `204`, a trilha é gravada e o log tem só `requestId` |
| A | `mergedUserPayload`, `organizationOwnerExitArchivedMember`, `usersAdminAuditTrail`, `usersAdminDeleteBilling` (todos em `apps/api/__tests__/`) | ajuste de mock | importam `users/[id]/route` e mockam `@repo/auth/server` sem `getFirestoreAdmin`. O import novo do repositório chama `getFirestoreAdmin()` ao carregar (`(shared)/infra/database.ts:3`) e quebraria a suíte. Cada um ganha um `vi.mock` do repositório com `purgeByUid` resolvendo |
| C | `apps/app/__tests__/useEmailVerificationCode.test.tsx` (novo) | hook com `renderHook` + `QueryClient` | `SEND_LIMIT` e `RECENTLY_SENT` mostram o toast e invalidam `codeStatus`; `EMAIL_SEND_FAILED` mostra o toast e não invalida |
| B | nenhum | documento | conferido por leitura no `/review` |

Nenhum teste com emulador: nenhum dos itens tem a infra como objeto.

### 8. O que o `/test` vai percorrer

- A e B não têm superfície de runtime. Suíte da `api` inteira e leitura da ROPA contra o código.
- C mexe numa tela da `apps/app`, então pede uma passada de browser (regra de ouro 11). Fluxo:
  1. conta comum recém-cadastrada, não confirmada, com a Resend configurada (ou o emulador com a entrega de e-mail
     do ambiente de dev);
  2. aba 1 em `/confirm-email` no estado sem código, botão "Enviar código" habilitado;
  3. aba 2 na mesma tela, clicar em enviar;
  4. na aba 1, sem recarregar, clicar em enviar: espera-se o toast de `EMAIL_VERIFICATION_CODE_RECENTLY_SENT` e o
     botão passando para "Reenviar em N" desabilitado;
  5. para o teto, levar `sendsInWindow` a 5 no documento do emulador (ou cinco envios espaçados de 60 s) e repetir o
     passo 4: toast de `EMAIL_VERIFICATION_CODE_SEND_LIMIT`, botão com o rótulo do teto e a mensagem de limite.
- Temas light e dark, 390 px e desktop, nos três idiomas, só para a mudança de estado do botão.

### 9. Critérios de aceite

# Critérios de Aceite (Checklist)

- [ ] **Exclusão pelo admin apaga o documento do código**
  Um `DELETE /users/[id]` bem-sucedido chama `emailVerificationCodeRepository.purgeByUid` com o `reference_id` do
  perfil alvo, depois de `userRepository.delete` e antes de `recordAuditEvent`. A resposta continua `204` sem corpo,
  e a trilha `USER_DELETE` é gravada uma vez.

- [ ] **Recusas não tocam no documento**
  Nas recusas `404 USERS_NOT_FOUND`, `403 USERS_SELF_LOCKOUT_FORBIDDEN`, `409 USERS_DELETE_ORGANIZATION_HAS_MEMBERS`,
  `503 USERS_DELETE_BILLING_FAILED` e `503 USERS_DELETE_AUTH_FAILED`, o purge não é chamado. Uma exclusão recusada
  deixa a conta como estava, inclusive o desafio do código em andamento.

- [ ] **Falha do purge não muda a resposta**
  Com `purgeByUid` rejeitando, a rota responde `204`, grava a trilha e registra `auth` /
  `admin-user-delete-code-purge-failed` com só o `requestId`. Nenhum detalhe do erro do Firestore e nenhum dado da
  conta vão para o log. A decisão fica escrita no próprio teste.

- [ ] **Suítes que importam a rota seguem verdes**
  Os cinco arquivos de teste da `api` que importam `users/[id]/route` passam, com o mock novo do repositório. As
  ordens esperadas em `usersAdminArchiveAccess.test.ts` incluem o purge depois de `delete`.

- [ ] **ROPA declara a coleção do código**
  O registro 4 de `docs/ROPA.md` cita a coleção `emailVerificationCode` com os campos do mapper (hash do endereço,
  hash e salt do código, tentativas erradas, prazos, as duas janelas com `sendsInWindow`, `dailyWindowStartedAt` e
  `sendsInDailyWindow`). Diz que o código em texto puro só existe no e-mail e que a coleção só é lida pela service
  account.

- [ ] **ROPA descreve a retenção real**
  O documento some na confirmação por código (`code/confirm/route.ts:97`), na exclusão pela própria pessoa e na
  exclusão pelo admin. Sem TTL: uma conta que nunca confirma, ou confirma pelo link, fica com o documento até a
  exclusão. O texto não promete apagamento que o código não faz.

- [ ] **ROPA cita o e-mail do código na Resend**
  O registro 4 lista o código de 6 dígitos entre os e-mails enviados, os limites que valem sem `ARCJET_KEY` e a rota
  `apps/api/app/(routes)/auth/email-verification/code/route.ts` nas Observações.

- [ ] **Limite atingido em outra aba atualiza o botão**
  Com a tela num estado livre e o envio recusado com `429 EMAIL_VERIFICATION_CODE_RECENTLY_SENT` ou
  `EMAIL_VERIFICATION_CODE_SEND_LIMIT`, o hook mostra o toast e invalida `codeStatus`. A tela refaz o `GET` e o botão
  passa a desabilitado com a contagem, ou com o rótulo do teto e a mensagem de limite, sem recarregar a página.

- [ ] **Outros erros do envio não refazem o status**
  `503 EMAIL_SEND_FAILED`, erro de rede e qualquer outro código mostram o toast traduzido e não invalidam
  `codeStatus`. O teste do hook cobre `EMAIL_SEND_FAILED` com `invalidateQueries` não chamado.

- [ ] **Clique repetido no envio**
  Dois cliques no mesmo quadro continuam gerando uma requisição só (a trava por `ref` de
  `ConfirmEmailClient.tsx:105` não muda). Depois da recusa, o botão desabilitado impede um terceiro envio até a
  contagem zerar.

- [ ] **Tela nos três idiomas, temas e larguras**
  O toast e o rótulo do botão depois da recusa aparecem traduzidos em pt-br, en e es, em light e dark, a 390 px e no
  desktop, sem quebra de layout. Não há chave de tradução nova.

## Etapa 2: blueprint técnico

### 10.1 Item A: `apps/api/app/(routes)/users/[id]/route.ts`

```diff
 import { ownsOrganizationWithMembers } from "@/(shared)/lib/organization-membership";
 import { parseRequestJson } from "@/(shared)/lib/parse-request-json";
+import { emailVerificationCodeRepository } from "@/(shared)/repositories/email-verification-code.repository";
 import { userRepository } from "@/(shared)/repositories/user.repository";
 ...
         await userRepository.delete(id);
 
+        await emailVerificationCodeRepository
+            .purgeByUid(profile.reference_id)
+            .catch(() =>
+                logEvent("auth", "admin-user-delete-code-purge-failed", {
+                    requestId: requestIdFrom(req),
+                })
+            );
+
         await recordAuditEvent({
```

Sem comentário no código: o nome do evento e o `.catch` já dizem o que acontece.

### 10.2 Item A: testes

`usersAdminArchiveAccess.test.ts`:

```ts
// em vi.hoisted
purgeCodeMock: vi.fn(),

vi.mock("@/(shared)/repositories/email-verification-code.repository", () => ({
    emailVerificationCodeRepository: {
        purgeByUid: (...args: unknown[]) => {
            calls.push("purge-code");
            return purgeCodeMock(...args);
        },
    },
}));

// beforeEach: incluir purgeCodeMock no reset e purgeCodeMock.mockResolvedValue(undefined)
```

- Casos existentes: `["disable", "revoke", "delete"]` vira `["disable", "revoke", "delete", "purge-code"]`, e
  `["cancel", "disable", "revoke", "delete"]` ganha o mesmo sufixo. Nos casos de recusa, acrescentar
  `expect(purgeCodeMock).not.toHaveBeenCalled()`.
- Caso novo: `purgeCodeMock.mockRejectedValue(new Error("firestore-detail"))`; espera `204`,
  `recordAuditEventMock` chamado uma vez, log `admin-user-delete-code-purge-failed` com `{ requestId: "req-7" }`, e
  `JSON.stringify(logEventMock.mock.calls)` sem `firestore-detail`.
- Caso novo: `purgeCodeMock` chamado com `TARGET_UID`.

Nos outros quatro arquivos, o mock mínimo:

```ts
vi.mock("@/(shared)/repositories/email-verification-code.repository", () => ({
    emailVerificationCodeRepository: { purgeByUid: () => Promise.resolve() },
}));
```

### 10.3 Item B: `docs/ROPA.md`, registro 4

A coleção entra no registro 4 porque o código só existe com a Resend configurada, a mesma condição do registro
(`Existe só com RESEND_TOKEN e RESEND_FROM`), e a finalidade (verificar o endereço) e a hipótese legal são as dele.
Texto a aplicar por célula (o `/develop` passa o texto final pelo `humanizer`):

- Dados pessoais: acrescentar "código de confirmação de 6 dígitos no corpo do e-mail" e, para a coleção
  `emailVerificationCode` (um documento por uid): hash SHA-256 do endereço normalizado, hash SHA-256 do código com
  salt aleatório e o salt, tentativas erradas, validade, último envio, início e contagem da janela por hora
  (`sendWindowStartedAt`, `sendsInWindow`) e da diária (`dailyWindowStartedAt`, `sendsInDailyWindow`), criação e
  atualização. Endereço e código não ficam legíveis.
- Compartilhamento: "Resend. Google (Cloud Firestore) para `emailVerificationCode`."
- Medidas de segurança: o código vale 10 minutos, aceita 5 tentativas erradas, tem 60 s entre envios, 5 envios por
  hora e 20 em 24 horas, decididos em transação no próprio documento e válidos sem `ARCJET_KEY`; só a service account
  lê a coleção; o código não sai em resposta nem em log (ver `docs/SECURITY.md:216`).
- Período de armazenamento: o documento é apagado na confirmação por código e na exclusão da conta, pela própria
  pessoa e pelo admin. Não tem TTL: sem confirmação, ou com confirmação pelo link, fica até a exclusão.
- Processo e finalidade: acrescentar "confirmar o endereço do cadastro por código".
- Observações: acrescentar `apps/api/app/(routes)/auth/email-verification/code/route.ts`,
  `apps/api/app/(routes)/auth/email-verification/code/confirm/route.ts` e
  `apps/api/(shared)/repositories/email-verification-code.repository.ts`.

Sem renumerar registros e sem criar registro novo.

### 10.4 Item C: `useEmailVerificationCode.ts`

```diff
 const CHALLENGE_ENDING_CODES = new Set([
     "EMAIL_VERIFICATION_CODE_EXPIRED",
     "EMAIL_VERIFICATION_CODE_LOCKED",
 ]);
 
+/** Refusals that mean the stored status is stale: re-reading it shows how long to wait. */
+const SEND_REFUSAL_CODES = new Set([
+    "EMAIL_VERIFICATION_CODE_SEND_LIMIT",
+    "EMAIL_VERIFICATION_CODE_RECENTLY_SENT",
+]);
 ...
-        onError: (error) =>
-            errorAlert(handleClientError(new FormattedError(error, locale))),
+        onError: (error) => {
+            errorAlert(handleClientError(new FormattedError(error, locale)));
+            const code = apiErrorCodeOf(error);
+            if (code && SEND_REFUSAL_CODES.has(code)) {
+                queryClient.invalidateQueries({ queryKey: statusKey });
+            }
+        },
```

O JSDoc do conjunto segue o do `CHALLENGE_ENDING_CODES` e é opcional; o `/review` decide se fica.

### 10.5 Item C: `apps/app/__tests__/useEmailVerificationCode.test.tsx` (novo)

Mocks no molde de `useOrganization.test.tsx:33-70` e `confirmEmailClient.test.tsx:58-90`:

- `@/shared/lib/client` com `authApi.sendEmailVerificationCode` e `confirmEmailVerificationCode`;
- `@/shared/hooks/useAuthorizedQuery` (o módulo importa, os casos não usam);
- `@repo/auth/client` com `reloadCurrentUser`;
- `@repo/design-system/hooks/useAlert` com `errorAlert`/`successAlert`;
- `handleClientError` e `FormattedError` determinísticos.

```ts
function refusal(status: number, code: string) {
    return { response: { status, data: { error: { code } } } };
}

it.each([
    "EMAIL_VERIFICATION_CODE_SEND_LIMIT",
    "EMAIL_VERIFICATION_CODE_RECENTLY_SENT",
])("re-reads the status after %s", async (code) => {
    sendMock.mockRejectedValue(refusal(429, code));
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    const { result } = renderMutations();

    result.current.sendCodeMutation.mutate();

    await waitFor(() => expect(result.current.sendCodeMutation.isError).toBe(true));
    expect(errorAlertMock).toHaveBeenCalledTimes(1);
    expect(invalidate).toHaveBeenCalledWith({
        queryKey: queryKeys.emailVerification.codeStatus(),
    });
});

it("keeps the status when the email could not be sent", async () => {
    sendMock.mockRejectedValue(refusal(503, "EMAIL_SEND_FAILED"));
    // ... errorAlert chamado, invalidate não chamado
});
```

`renderMutations` usa `renderHook(() => useEmailVerificationCodeMutations({ onInvalidCode: vi.fn() }), { wrapper })`
com `QueryClient` de `retry: false`, como em `useEmailVerification.test.tsx:38-60`.

### 10.6 Ordem de implementação e commits

1. `fix(api)`: purge no `DELETE` do admin, com os cinco arquivos de teste.
2. `fix(app)`: invalidação no `onError` do envio, com o teste novo do hook.
3. `docs`: ROPA (depende do 1).
4. `docs(features): email-code-followups`.

Sem SDK e sem i18n.

### 10.7 Env e config

Nenhuma variável, índice ou regra nova.

## 11. Pré-requisitos manuais de infra

Nenhum.

## Perguntas em aberto

Rodada autônoma: as decisões abaixo foram adotadas sem perguntar.

1. **A falha do purge no `DELETE` do admin muda a resposta?**
   Opções: (a) segue `204`, com log e trilha; (b) responde `503` com código novo. Adotada: (a). É o padrão da
   confirmação por código (`code/confirm/route.ts:96-99`), e quando o purge roda a conta já está desativada e
   arquivada; um `503` faria o admin repetir o que já aconteceu e deixaria sem trilha um arquivamento real, além de
   pedir `error.code` novo nos três idiomas.

2. **Em que ponto do `DELETE` entra o purge?**
   Opções: antes de `revokeAccountAccess`, entre ele e o arquivamento, ou depois do arquivamento. Adotada: depois de
   `userRepository.delete` e antes da trilha. Fica depois de todas as recusas, como a fila pede, e o dado só some
   quando o arquivamento já aconteceu.

3. **A ROPA ganha registro próprio para o código ou o código entra no registro 4?**
   Opções: (a) células do registro 4; (b) registro 14 novo. Adotada: (a). O código só existe com a Resend, a condição
   do registro 4, com a mesma finalidade e hipótese; o registro 2 já faz o mesmo com a coleção `session`. Um registro
   novo ficaria depois do 13, que é o modelo `[FORK]` e fecha a lista.

4. **O `onError` decide pelo status `429` ou pelo `error.code`?**
   Adotada: pelo código, como o `onError` do confirmar. Os dois códigos só saem com `429`.

5. **O `DELETE` do admin também apaga o segundo fator?**
   Opções: (a) só o código, como a fila pede; (b) código e segundo fator. Adotada: (a). Arquivar pelo admin não apaga
   a conta, e apagar o segundo fator muda o que a pessoa encontra se a conta for reativada. Fica como achado para o
   backlog, junto da ROPA sem `userSecondFactor` e da confirmação pelo link que não apaga o documento do código.
