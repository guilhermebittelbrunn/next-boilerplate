# Revisão: pendências de expurgo na exclusão e na confirmação do e-mail

Escopo: `apps/api` (duas rotas e seis arquivos de teste) e `docs/ROPA.md` (registros 1 e 4). A auditoria do
backlog que está no mesmo working tree (`specs/BACKLOG.md`, `specs/reference/AUDIT.md`) é outro assunto e vai
num commit próprio.

## Branch

- Nome: `fix/cycle-backlog-2026-12-02`, criada com `git checkout -b` a partir de
  `guilhermebittelbrunn/chore-cycle-backlog-2026-2` (0 commits à frente de `origin/main`, sem upstream). O working
  tree veio junto.
- A branch de origem não segue o padrão `<project>/<type>/<title>`. Esta rodada do `/cycle` vai empacotar várias
  tarefas diretas na mesma branch, então o nome segue o precedente `fix/cycle-backlog-2026-12-01` e omite o
  project, como manda a regra para mais de um app.
- Regex de validação de `.claude/rules/git-commits.md`: `branch OK: fix/cycle-backlog-2026-12-02`.

## Revisão

### 🔴 Bloqueante

Nenhum.

### 🟡 Atenção

Nenhum.

### 🟢 Sugestão / nit

- `docs/ROPA.md`, registro 1, "Medidas de segurança": a remissão para `SECURITY.md` ("Verificação em duas etapas")
  aponta para um item em negrito da lista de `docs/SECURITY.md:14`, não para um título. O registro 4 já faz o mesmo
  com "Código de confirmação do cadastro", então mantive.
- `specs/reference/AUDIT.md` ainda cita `auth/email-verification/confirm/route.ts:96` como "sem `purgeByUid`" nas
  linhas 917, 3357 e 3377. São fotos da auditoria anterior; quem atualiza é o `/spec --close` ou o próximo
  `/spec --sync`. Não mexi.

### ✅ OK

- `apps/api/app/(routes)/users/[id]/route.ts:250-260`: `userSecondFactorRepository.purgeByUid(profile.reference_id)`
  roda depois do purge do código e antes de `recordAuditEvent`, com `catch` próprio. A falha de um purge não impede o
  outro, e a resposta segue `204`. O log `admin-user-delete-second-factor-purge-failed` leva só `requestId`, sem uid,
  e-mail ou mensagem do erro.
- As recusas do `DELETE` (404, a própria conta, dono de organização com membros, falha de cobrança, falha no Auth)
  retornam antes do purge (`:192-238`). Não existe rota de restauração de usuário no admin, então apagar o fator no
  arquivamento não fecha nenhum caminho de volta.
- `apps/api/app/(routes)/auth/email-verification/confirm/route.ts:97-108`: o uid do purge vem de `applied.localId`,
  devolvido pelo provedor, nunca do corpo. Código recusado pelo provedor ou de outro tipo (`requestType` diferente de
  `VERIFY_EMAIL`) retorna antes. O purge roda mesmo sem perfil, porque o documento é chaveado pelo uid.
- Apagar `emailVerificationCode/{uid}` depois do link zera os contadores de envio (janelas de 1 h e 24 h). Isso não
  abre brecha: a conta já confirmada não recebe código novo, porque `auth/email-verification/code/route.ts:39-40`
  responde `required: false` antes de qualquer envio.
- Sem DTO, action do SDK, `error.code` ou chave de i18n novos. Nenhum consumidor fora da `api` é afetado.
- Mocks: os seis arquivos de teste que importam as duas rotas mockam os repositórios novos (`mergedUserPayload`,
  `organizationOwnerExitArchivedMember`, `usersAdminArchiveAccess`, `usersAdminAuditTrail`, `usersAdminDeleteBilling`
  e `authEmailVerification`). Nenhum outro arquivo em `apps/api/__tests__/` importa essas rotas.
- Os testes cobrem chamada com o uid certo, falha tolerada sem vazar a mensagem do erro, as duas falhas juntas, as
  recusas sem purge e a conta sem perfil. As asserções de ordem em `usersAdminArchiveAccess.test.ts` ficaram mais
  estritas com `"purge-second-factor"` no fim.
- ROPA, registro 1, conferido contra o código: campos de `UserSecondFactorRecord`
  (`mappers/user-second-factor.mapper.ts:11-27`); AES-256-GCM com o uid como AAD (`lib/second-factor-key.ts:63-67`);
  HMAC-SHA256 nos códigos de recuperação (`:103`); 10 códigos (`lib/recovery-codes.ts:3`). A configuração vencida não
  apaga o segredo pendente: `enable` só responde `expired` (`user-second-factor.repository.ts:198-203`) e `startSetup`
  sobrescreve o documento (`:158-178`), como o texto diz.
- ROPA, registro 4: o texto novo bate com as três rotas que apagam o documento (código, link e as duas exclusões).
- Comentários: nenhum comentário novo no código.

### 👁 Verificar no `/test`

1. `userSecondFactor/<uid>` some do Firestore quando o admin arquiva a conta. O teste unitário só prova a chamada.
   Repro no emulador: com `AUTH_SECOND_FACTOR_KEY`, ligar o fator de uma conta comum, arquivar pelo admin
   (`DELETE /users/<id>`), consultar a coleção.
2. `emailVerificationCode/<uid>` some depois da confirmação pelo link. Repro: cadastrar, pedir o código
   (`POST /auth/email-verification/code`), confirmar pelo link de verificação (`POST /auth/email-verification/confirm`
   com o `oobCode`), consultar a coleção.
3. A suíte da `api` passa inteira com as mudanças. O handoff mediu 2595/2595, mas a revisão não roda a suíte:
   `pnpm --filter api test` e o `pnpm test` da raiz.

## Correções aplicadas

Nenhuma. O diff não tinha problema a corrigir.

## Raio de impacto

Só as duas rotas da `api`. O contrato das respostas não mudou (`204` no `DELETE`, `200 { data: { confirmed: true } }`
no link). O evento de log `verification-code-purge-failed` agora sai de duas rotas; quem monitora o canal `auth`
continua vendo o mesmo nome, e a ação do operador é a mesma.

## Lacunas de teste

| lacuna do handoff | veredito |
|-------------------|----------|
| Sem teste contra o emulador para os dois purges | continua aberta, por decisão: `purge` é um `doc(id).delete()` sem lógica própria (§6 do checklist, nível mais barato). O item 1 e o item 2 de "Verificar no `/test`" cobrem a medição única. |
| Configuração pendente do segundo fator nunca concluída fica sem expurgo próprio | fora de escopo; a ROPA descreve o comportamento |

## Decisões em aberto

Nenhuma nova. As cinco do plano continuam valendo, e a hipótese legal do segundo fator segue marcada `[FORK]`.

## Gates estáticos

| gate | resultado |
|------|-----------|
| `pnpm --filter api typecheck` | exit 0 |
| `pnpm check` | 1342 arquivos, "No fixes applied" |
| paridade de i18n | não se aplica, nenhuma chave nova |

## Plano de commits

Antes do primeiro commit, `git diff --cached --stat` saiu vazio.

1. `docs(specs): audit backlog after PR #88`
   - `specs/BACKLOG.md`
   - `specs/reference/AUDIT.md`
2. `fix(api): purge the second factor when an admin deletes a user`
   - `apps/api/app/(routes)/users/[id]/route.ts`
   - `apps/api/__tests__/usersAdminArchiveAccess.test.ts`
   - `apps/api/__tests__/mergedUserPayload.test.ts`
   - `apps/api/__tests__/usersAdminAuditTrail.test.ts`
   - `apps/api/__tests__/organizationOwnerExitArchivedMember.test.ts`
   - `apps/api/__tests__/usersAdminDeleteBilling.test.ts`
3. `fix(api): purge the email confirmation code on link confirmation`
   - `apps/api/app/(routes)/auth/email-verification/confirm/route.ts`
   - `apps/api/__tests__/authEmailVerification.test.ts`
4. `docs: record the second factor collection and both code purges in the ROPA`
   - `docs/ROPA.md`
5. `docs(features): account-erasure-purge-followups`
   - `docs/features/account-erasure-purge-followups/` (varrida por segredo: nada encontrado)

Título de PR sugerido para a rodada: `fix: cycle backlog 2026-12-02`.

Commits realizados: (preenchido pelo orquestrador)
