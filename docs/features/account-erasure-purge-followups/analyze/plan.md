# Plano: pendências de expurgo na exclusão e na confirmação do e-mail

Tarefa direta, sem spec. Junta os itens 1 e 2 da fila autônoma de `specs/reference/AUDIT.md` (seção "A fila para uma
rodada autônoma", linhas 916 e 917) e de `specs/BACKLOG.md` ("Tarefas diretas", itens 1 e 2):

| item | slug da fila | o que muda |
|------|--------------|------------|
| A | `admin-delete-purges-second-factor` | o `DELETE /users/[id]` do admin apaga `userSecondFactor/{uid}` |
| B | `email-link-confirm-purges-code` | a confirmação do e-mail pelo link apaga `emailVerificationCode/{uid}` |

Os dois itens mexem no `docs/ROPA.md`, e a fila põe A antes de B. No código eles são independentes (arquivos de rota e
de teste diferentes).

Pré-requisitos manuais de infra: nenhum. Não há env nova, índice, regra do Firestore nem serviço externo.

## Etapa 1: análise

### 1. Contexto, objetivo e corte

**A.** A exclusão pela própria pessoa apaga o documento do segundo fator no passo `authAccount`
(`apps/api/(shared)/lib/account-erasure.ts:246`). O `DELETE` do admin (`apps/api/app/(routes)/users/[id]/route.ts:186-264`)
cancela a assinatura, revoga o acesso (`:226`), arquiva o perfil (`userRepository.delete`, `:239`), apaga o código de
confirmação (`:241-247`) e grava a trilha (`:249`). Não chama `userSecondFactorRepository.purgeByUid`
(`apps/api/(shared)/repositories/user-second-factor.repository.ts:410-412`). A conta arquivada pelo admin fica com o
segredo TOTP cifrado, os hashes dos códigos de recuperação e os contadores de falha sem prazo para sumir. Não existe rota
de restauração de usuário no admin (`grep -i restore apps/api/app/(routes)/users/` vazio), então apagar o fator no
arquivamento não quebra nenhum caminho de volta.

**B.** A confirmação pelo código apaga o documento do código depois de marcar a conta
(`apps/api/app/(routes)/auth/email-verification/code/confirm/route.ts:96-100`; a falha só registra
`[auth] verification-code-purge-failed`). A confirmação pelo link (`apps/api/app/(routes)/auth/email-verification/confirm/route.ts:96`)
aplica o código do Firebase, grava a trilha e responde, sem tocar em `emailVerificationCode/{uid}`. Quem pediu um código
e acabou confirmando pelo link fica com o documento (hash do endereço, hash do código, salt, contadores) até excluir a
conta. O `docs/ROPA.md:95` descreve essa sobra como comportamento.

**Fora de escopo:** TTL na coleção `emailVerificationCode` ou `userSecondFactor`; apagar a configuração pendente do
segundo fator que nunca foi concluída; qualquer mudança no fluxo de exclusão pela própria pessoa; mexer na numeração dos
registros da ROPA.

**Corte de MVP:** as duas chamadas de `purgeByUid`, os testes de rota que provam chamada e falha tolerada, e a ROPA
coerente com o código.

### 2. Apps impactados e modo de produto

Só `apps/api` e `docs/ROPA.md`. Sem SDK, sem `apps/app`, sem `apps/web`, sem i18n. Vale nos dois modos de produto
(`subscription` e `simple`). O segundo fator só existe com `AUTH_SECOND_FACTOR_KEY` (`docs/SECURITY.md:14`); sem a chave
o documento não é criado e `purgeByUid` apaga um documento inexistente, o que o Firestore aceita sem erro
(`base.repository.ts:271-273` faz um `doc(id).delete()`).

### 3. Dados (Firestore)

Nenhum campo novo. As duas coleções já existem:

- `userSecondFactor`, id = `encodeURIComponent(uid)` (`user-second-factor.repository.ts:105-110`). Campos gravados em
  `startSetup` (`:158-178`) e lidos pelo mapper (`apps/api/(shared)/mappers/user-second-factor.mapper.ts:11-27`): `uid`,
  `secret` e `pendingSecret` (AES-256-GCM: `iv`, `tag`, `data`), `pendingCreatedAt`, `enabledAt`, `lastUsedStep`,
  `recoveryCodes` (`hash`, `usedAt`), `recoveryCodesGeneratedAt`, `failedAttempts`, `lastFailedAt`, `createdAt`,
  `updatedAt`, `deletedAt`. O documento some ao desligar o fator (`disable`, `tx.delete`, `:250`), na exclusão pela
  própria pessoa e, depois desta tarefa, no `DELETE` do admin.
- `emailVerificationCode`, um documento por uid, já descrito em `docs/ROPA.md:92`.

Exclusão física (`delete()`), não soft delete, igual aos dois precedentes.

### 4. Contrato `@repo/sdk`

N/A. Nenhuma resposta muda: o `DELETE` segue `204`, a confirmação pelo link segue `200 { data: { confirmed: true } }`.

### 5. API

**A.** No `DELETE` de `users/[id]/route.ts`, logo depois do purge do código (`:241-247`) e antes da trilha:

```ts
await userSecondFactorRepository
    .purgeByUid(profile.reference_id)
    .catch(() =>
        logEvent("auth", "admin-user-delete-second-factor-purge-failed", {
            requestId: requestIdFrom(req),
        })
    );
```

Mesma regra do código: falha registra no log sem o erro e a resposta segue `204`. As duas chamadas têm `catch` próprio,
então a falha de uma não impede a outra. Sem `error.code` novo.

**B.** No `POST` de `auth/email-verification/confirm/route.ts`, depois de `recordEmailVerified` (`:96`):

```ts
const requestId = requestIdFrom(req);
await recordEmailVerified(applied, requestId);

if (applied.localId) {
    await emailVerificationCodeRepository
        .purgeByUid(applied.localId)
        .catch(() =>
            logEvent("auth", "verification-code-purge-failed", { requestId })
        );
}
```

O uid vem da resposta do provedor (`ToolkitApplyOob.localId`, `firebase-identity-toolkit.ts:114-120`), nunca do corpo
da requisição. O purge roda mesmo quando a conta não tem perfil, porque o documento é chaveado pelo uid. O nome do evento
de log é o mesmo da confirmação pelo código, já que o efeito é o mesmo. Sem `error.code` novo.

### 6. Front e i18n

N/A.

### 7. Autorização e segurança

A rota do admin continua atrás de `requireAdminApi`, e as recusas anteriores (404, a própria conta, dono de organização
com membros, falha de cobrança, falha no Auth) retornam antes do purge. A rota do link é pública; o código do Firebase é
a credencial, e o uid usado no purge é o que o provedor devolve. Sob impersonação nada muda: o `DELETE` do admin já
recusa o próprio admin via `isOwnAccount`, e a rota do link não usa sessão. Nenhum log carrega uid, e-mail ou a mensagem
do erro.

### 8. Testes

Todos unitários de rota, com `vi.mock` dos repositórios. Nenhum precisa de emulador.

**A** em `apps/api/__tests__/usersAdminArchiveAccess.test.ts` (já mocka o repositório do código e registra a ordem em
`calls`, `:38-45`):

1. apaga o segundo fator da conta arquivada, com `TARGET_UID`;
2. com o purge do segundo fator falhando, responde `204`, grava a trilha, registra
   `admin-user-delete-second-factor-purge-failed` no canal `auth` com `{ requestId: "req-7" }` e não vaza a mensagem do
   erro;
3. com os dois purges falhando, o segundo fator ainda é chamado e saem os dois logs;
4. nas recusas já cobertas (404, dono de organização com membros, falha de cobrança, falha no Auth), o mock do segundo
   fator não é chamado; basta acrescentar o `expect(...).not.toHaveBeenCalled()` onde o arquivo já confere
   `purgeCodeMock`.

Mock novo obrigatório, ou a suíte quebra: o repositório real importa `infra/database.ts`, que chama
`getFirestoreAdmin()` no import, e os mocks de `@repo/auth/server` desses testes não exportam essa função. Acrescentar
`vi.mock("@/(shared)/repositories/user-second-factor.repository", () => ({ userSecondFactorRepository: { purgeByUid: () => Promise.resolve() } }))`
nos outros quatro arquivos que importam a rota: `mergedUserPayload.test.ts`, `usersAdminAuditTrail.test.ts`,
`organizationOwnerExitArchivedMember.test.ts` e `usersAdminDeleteBilling.test.ts`. Foi o mesmo ajuste feito na PR #88
para o repositório do código.

**B** em `apps/api/__tests__/authEmailVerification.test.ts`, bloco "POST /auth/email-verification/confirm leaves a
trail" ou um `describe` novo. O arquivo não mocka `email-verification-code.repository` hoje, e a rota passa a
importá-lo, então o mock entra no topo com um `purgeCodeMock` no `vi.hoisted`:

1. confirma e apaga o documento do código com `"uid-1"`;
2. com o purge falhando, responde `200 { data: { confirmed: true } }` e o `console.warn` traz
   `[auth] verification-code-purge-failed` sem a mensagem do erro (o arquivo já captura log por `console.warn`,
   `:396-411`);
3. não apaga nada quando o provedor recusa o código nem quando o código é de outro tipo;
4. apaga mesmo quando a conta não tem perfil.

### 9. O que o `/test` vai percorrer

Diff sem superfície de runtime (só rota da API e documento), então nada sobe no browser (`cycle-policy` §3.1). O `/test`
roda a suíte da `apps/api` e o `pnpm test` da raiz. Se quiser medir no emulador, o roteiro é: ligar o segundo fator de
uma conta, arquivar pelo admin e conferir que `userSecondFactor/<uid>` sumiu; pedir um código de confirmação, confirmar
pelo link e conferir que `emailVerificationCode/<uid>` sumiu. É opcional, porque o teste unitário já prova a chamada e o
`delete()` do Firestore não tem lógica própria.

## Etapa 2: blueprint técnico

### Arquivos

```
apps/api/app/(routes)/users/[id]/route.ts                         import + purge do segundo fator
apps/api/app/(routes)/auth/email-verification/confirm/route.ts    imports + purge do código
apps/api/__tests__/usersAdminArchiveAccess.test.ts                mock + 3 casos + asserções nas recusas
apps/api/__tests__/mergedUserPayload.test.ts                      mock do repositório do segundo fator
apps/api/__tests__/usersAdminAuditTrail.test.ts                   idem
apps/api/__tests__/organizationOwnerExitArchivedMember.test.ts    idem
apps/api/__tests__/usersAdminDeleteBilling.test.ts                idem
apps/api/__tests__/authEmailVerification.test.ts                  mock + 4 casos
docs/ROPA.md                                                      registros 1 e 4
```

### Pseudo-diff da rota do admin

```diff
 import { emailVerificationCodeRepository } from "@/(shared)/repositories/email-verification-code.repository";
 import { userRepository } from "@/(shared)/repositories/user.repository";
+import { userSecondFactorRepository } from "@/(shared)/repositories/user-second-factor.repository";
 ...
         await emailVerificationCodeRepository
             .purgeByUid(profile.reference_id)
             .catch(() =>
                 logEvent("auth", "admin-user-delete-code-purge-failed", {
                     requestId: requestIdFrom(req),
                 })
             );
+
+        await userSecondFactorRepository
+            .purgeByUid(profile.reference_id)
+            .catch(() =>
+                logEvent("auth", "admin-user-delete-second-factor-purge-failed", {
+                    requestId: requestIdFrom(req),
+                })
+            );

         await recordAuditEvent({
```

### Pseudo-diff da confirmação pelo link

```diff
 import { parseRequestJson } from "@/(shared)/lib/parse-request-json";
 ...
+import { emailVerificationCodeRepository } from "@/(shared)/repositories/email-verification-code.repository";
 import { userRepository } from "@/(shared)/repositories/user.repository";
 ...
-    await recordEmailVerified(applied, requestIdFrom(req));
+    const requestId = requestIdFrom(req);
+    await recordEmailVerified(applied, requestId);
+
+    if (applied.localId) {
+        await emailVerificationCodeRepository
+            .purgeByUid(applied.localId)
+            .catch(() =>
+                logEvent("auth", "verification-code-purge-failed", { requestId })
+            );
+    }

     return Response.json({ data: { confirmed: true } });
```

Ordem dos imports conforme o Biome (`pnpm fix` resolve).

### `docs/ROPA.md`

**Registro 1, "Cadastro e autenticação"** (`:47-57`). A decisão é estender o registro existente em vez de criar um
registro novo, para não renumerar os registros 2 a 13, que outros documentos citam por número. Mudanças:

- "Dados pessoais": acrescentar que, com a verificação em duas etapas ligada (`AUTH_SECOND_FACTOR_KEY`), a coleção
  `userSecondFactor` guarda um documento por uid com o segredo do autenticador cifrado (ativo e, durante a configuração,
  o pendente, com a data de início), a data em que o fator foi ligado, o último passo aceito (`lastUsedStep`), os 10
  códigos de recuperação como HMAC-SHA256 com a data de uso de cada um e a data de geração, as tentativas erradas
  somadas (`failedAttempts`, `lastFailedAt`), criação e atualização. Nem o segredo nem os códigos ficam legíveis no
  documento.
- "Compartilhamento": Google (Cloud Firestore) já está listado; acrescentar `userSecondFactor` explicitamente.
- "Medidas de segurança": AES-256-GCM com o uid como dado autenticado, HMAC nos códigos, só a service account da API lê
  a coleção, com remissão para `SECURITY.md` ("Verificação em duas etapas").
- "Período de armazenamento": o documento de `userSecondFactor` é apagado quando a pessoa desliga o fator e quando a
  conta é excluída, por ela mesma ou pelo admin. Uma configuração iniciada e nunca concluída mantém o segredo pendente
  cifrado até a pessoa recomeçar, ligar o fator ou excluir a conta.
- "Processo, finalidade e hipótese legal": a finalidade passa a incluir proteger o acesso à conta; a hipótese sugerida
  segue a do registro (execução de contrato, art. 7º, V), com `[FORK]` para confirmar.
- "Observações": acrescentar `apps/api/(shared)/repositories/user-second-factor.repository.ts` e
  `apps/api/app/(routes)/account/second-factor/`.

**Registro 4, "E-mail transacional"**:

- `:95`: o documento de `emailVerificationCode` é apagado quando a pessoa confirma o endereço, pelo código ou pelo link,
  e quando a conta é excluída, por ela mesma ou pelo admin. Não há TTL: a conta que nunca confirma mantém o documento
  até a exclusão.
- `:97` ("Observações"): acrescentar `apps/api/app/(routes)/auth/email-verification/confirm/route.ts`.

### Ordem de implementação e commits

Sem SDK nem i18n. A sugestão para o `/review`:

1. `fix(api): purge the second factor when an admin deletes a user` (rota do admin + os 5 arquivos de teste);
2. `fix(api): purge the email confirmation code on link confirmation` (rota do link + teste);
3. `docs: record the second factor collection and both code purges in the ROPA`;
4. `docs(features): account-erasure-purge-followups`.

Env nova: nenhuma.

## Perguntas em aberto

Rodada autônoma: as decisões abaixo foram tomadas sem perguntar, pela escada fila → padrão do repo → menor raio.

1. **Onde a ROPA registra o segundo fator?** Opções: (a) estender o registro 1, "Cadastro e autenticação"; (b) criar
   um registro novo. Adotada: (a). Criar um registro no meio renumera os seguintes, e um registro 14 depois do
   `[FORK]` 13 quebra a convenção do documento. O segundo fator faz parte da autenticação.
2. **Hipótese legal do segundo fator.** Opções: execução de contrato (art. 7º, V), como o resto do registro 1, ou
   legítimo interesse/segurança (art. 7º, IX e art. 46). Adotada: a do registro, marcada `[FORK]` para confirmar, como
   todas as hipóteses do documento.
3. **Ordem do purge no `DELETE` do admin.** Adotada: depois do purge do código e antes da trilha, que é o ponto que a
   fila indica e o mesmo padrão do código. Não se cria um helper comum para os dois purges: são duas chamadas, e o
   terceiro caso ainda não existe.
4. **Nome do evento de log na confirmação pelo link.** Adotado: reaproveitar `verification-code-purge-failed`, o mesmo
   da confirmação pelo código, em vez de um nome novo. O efeito e a ação do operador são os mesmos.
5. **Ordem do purge na confirmação pelo link.** Adotada: depois da trilha, como pede a fila. A confirmação pelo código
   apaga antes da trilha; a ordem não muda o resultado, porque as duas etapas toleram falha e não dependem uma da outra.
